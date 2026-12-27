import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Globe,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UploadCloud,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { loadSavedState, saveEntireBuildToVault, saveState } from '../utils/buildPersistence';
import {
  VPN_GATEWAY_REGIONS,
  VPN_HOP_HISTORY_STORAGE_KEY,
  VPN_TUNNEL_STATE_STORAGE_KEY,
  VPN_UPDATED_EVENT,
  computeSecondsUntilNextMinute,
  createInitialVpnState,
  formatMinuteCountdown,
  getWallMinuteEpoch,
  shouldRotateVpnForMinute,
  type VpnHopLogEntry,
  type VpnTunnelState,
} from '../utils/fortressVpn';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import { FORTRESS_PHONE_DISPLAY } from '../utils/voiceOverride';

export const FortressVpnHub: React.FC = () => {
  const [tunnel, setTunnel] = useState<VpnTunnelState>(() => {
    const saved = loadSavedState<VpnTunnelState | null>(VPN_TUNNEL_STATE_STORAGE_KEY, null);
    return saved && saved.tunnelId ? saved : createInitialVpnState();
  });

  const [hopLogs, setHopLogs] = useState<VpnHopLogEntry[]>(() => {
    const saved = loadSavedState<VpnHopLogEntry[]>(VPN_HOP_HISTORY_STORAGE_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isRotating, setIsRotating] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isSavingBuild, setIsSavingBuild] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const rotateInFlightRef = useRef(false);
  const lastAutoEpochRef = useRef<number>(-1);

  const persistVpnBundle = useCallback(
    (nextTunnel: VpnTunnelState, nextLogs?: VpnHopLogEntry[], broadcast = true) => {
      setTunnel(nextTunnel);
      saveState(VPN_TUNNEL_STATE_STORAGE_KEY, nextTunnel);
      if (nextLogs) {
        setHopLogs(nextLogs);
        saveState(VPN_HOP_HISTORY_STORAGE_KEY, nextLogs);
      }
      if (broadcast && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(VPN_UPDATED_EVENT));
      }
    },
    []
  );

  // Sync live state from server X25519 VPN controller on mount
  useEffect(() => {
    let cancelled = false;

    const syncStatus = async () => {
      try {
        const res = await fetch(
          `/api/vpn/status?phoneLine=${encodeURIComponent(FORTRESS_PHONE_DISPLAY)}`
        );
        const data = await res.json();
        if (!res.ok || !data?.state || cancelled) return;

        const serverState = data.state as VpnTunnelState;
        const serverLogs = Array.isArray(data.logs) ? (data.logs as VpnHopLogEntry[]) : [];

        setTunnel(serverState);
        saveState(VPN_TUNNEL_STATE_STORAGE_KEY, serverState);

        setHopLogs((prev) => {
          const merged = new Map<string, VpnHopLogEntry>();
          for (const item of serverLogs) merged.set(item.id, item);
          for (const item of prev) {
            if (!merged.has(item.id)) merged.set(item.id, item);
          }
          const combined = Array.from(merged.values())
            .sort((a, b) => b.hopNumber - a.hopNumber)
            .slice(0, 120);
          saveState(VPN_HOP_HISTORY_STORAGE_KEY, combined);
          return combined;
        });
      } catch {
        // Retain local cached tunnel state gracefully if transient fetch fails
      }
    };

    void syncStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen to cross-hub VPN updates (safe-flush, background minute watcher, or Master Shutdown)
  useEffect(() => {
    const handleVpnUpdated = () => {
      const latestTunnel = loadSavedState<VpnTunnelState | null>(
        VPN_TUNNEL_STATE_STORAGE_KEY,
        null
      );
      const latestLogs = loadSavedState<VpnHopLogEntry[]>(VPN_HOP_HISTORY_STORAGE_KEY, []);
      if (latestTunnel && latestTunnel.tunnelId) {
        setTunnel(latestTunnel);
      }
      if (Array.isArray(latestLogs)) {
        setHopLogs(latestLogs);
      }
    };

    const handleMasterShutdown = () => {
      const baseline = createInitialVpnState();
      setTunnel(baseline);
      setHopLogs([]);
      setStatusNotice(
        'Master Shutdown executed: ephemeral X25519 VPN keys wiped and hop logs reset.'
      );
    };

    window.addEventListener(VPN_UPDATED_EVENT, handleVpnUpdated);
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    return () => {
      window.removeEventListener(VPN_UPDATED_EVENT, handleVpnUpdated);
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    };
  }, []);

  const triggerRotateVpn = useCallback(
    async (options: {
      trigger: 'minute-boundary' | 'manual-rotate';
      preferredGatewayId?: string;
    }) => {
      if (rotateInFlightRef.current) return;
      rotateInFlightRef.current = true;
      setIsRotating(true);
      if (options.trigger === 'manual-rotate') {
        setErrorNotice(null);
      }

      try {
        const res = await fetch('/api/vpn/rotate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneLine: FORTRESS_PHONE_DISPLAY,
            trigger: options.trigger,
            preferredGatewayId: options.preferredGatewayId,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.state) {
          throw new Error(data?.error || 'Failed to rotate 512-568-4013 VPN tunnel.');
        }

        const nextState = data.state as VpnTunnelState;
        const hopEntry = data.hopEntry as VpnHopLogEntry | undefined;

        const nextLogs = hopEntry
          ? [hopEntry, ...hopLogs.filter((entry) => entry.id !== hopEntry.id)].slice(0, 120)
          : hopLogs;

        persistVpnBundle(nextState, nextLogs, true);
        setNowMs(Date.now());
        setStatusNotice(
          options.trigger === 'minute-boundary'
            ? `60s Minute Hop #${nextState.hopCount}: shifted ${FORTRESS_PHONE_DISPLAY} to ${nextState.gateway.city} (${nextState.virtualTunnelIp}).`
            : `Rotated ${FORTRESS_PHONE_DISPLAY} VPN to ${nextState.gateway.city} (${nextState.virtualTunnelIp}) with fresh X25519 keys.`
        );
      } catch (err: any) {
        setErrorNotice(err?.message || 'Unable to execute VPN rotation.');
      } finally {
        rotateInFlightRef.current = false;
        setIsRotating(false);
      }
    },
    [hopLogs, persistVpnBundle]
  );

  // 1-second live countdown clock & automatic :00 minute-boundary rotation
  useEffect(() => {
    const timer = window.setInterval(() => {
      const tick = Date.now();
      setNowMs(tick);
      const wallEpoch = getWallMinuteEpoch(tick);
      if (
        shouldRotateVpnForMinute(tunnel, tick) &&
        !rotateInFlightRef.current &&
        lastAutoEpochRef.current !== wallEpoch
      ) {
        lastAutoEpochRef.current = wallEpoch;
        void triggerRotateVpn({ trigger: 'minute-boundary' });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [tunnel, triggerRotateVpn]);

  const handleToggleControl = async (
    patch: Partial<Pick<VpnTunnelState, 'active' | 'autoRotateOnMinute' | 'killSwitchArmed'>>
  ) => {
    if (isToggling) return;
    setIsToggling(true);
    setErrorNotice(null);

    try {
      const res = await fetch('/api/vpn/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneLine: FORTRESS_PHONE_DISPLAY,
          ...patch,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.state) {
        throw new Error(data?.error || 'Unable to update VPN controls.');
      }

      const nextState = data.state as VpnTunnelState;
      persistVpnBundle(nextState, undefined, true);

      if (typeof patch.active === 'boolean') {
        setStatusNotice(
          patch.active
            ? `VPN tunnel re-engaged for ${FORTRESS_PHONE_DISPLAY} via ${nextState.gateway.city}.`
            : `VPN tunnel paused for ${FORTRESS_PHONE_DISPLAY}; Kill Switch remains ${
                nextState.killSwitchArmed ? 'armed' : 'disarmed'
              }.`
        );
      } else if (typeof patch.autoRotateOnMinute === 'boolean') {
        setStatusNotice(
          patch.autoRotateOnMinute
            ? 'Constant 60-second minute-boundary VPN rotation armed.'
            : 'Automatic 60-second minute rotation paused (manual rotation still active).'
        );
      } else if (typeof patch.killSwitchArmed === 'boolean') {
        setStatusNotice(
          patch.killSwitchArmed
            ? 'Fail-closed VPN Kill Switch armed on 512-568-4013.'
            : 'Fail-closed VPN Kill Switch disarmed.'
        );
      }
    } catch (err: any) {
      setErrorNotice(err?.message || 'Failed to update VPN configuration.');
    } finally {
      setIsToggling(false);
    }
  };

  const handleSaveBuild = async () => {
    setIsSavingBuild(true);
    setErrorNotice(null);
    try {
      const saved = await saveEntireBuildToVault();
      setStatusNotice(
        `Saved ${saved.keyCount} records including 512-568-4013 VPN hop history (${saved.sha256.slice(0, 12)}).`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Failed to save build snapshot.');
    } finally {
      setIsSavingBuild(false);
    }
  };

  const secondsLeft = computeSecondsUntilNextMinute(nowMs);
  const countdownDisplay = formatMinuteCountdown(secondsLeft);
  const minuteProgressPercent = Math.max(2, Math.min(100, Math.round(((60 - secondsLeft) / 60) * 100)));

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header Panel */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-emerald-400 font-semibold">Line {FORTRESS_PHONE_DISPLAY}</span>
            <span>·</span>
            <span>X25519 + ChaCha20-Poly1305</span>
            <span>·</span>
            <span>60s Minute-Boundary Hopping</span>
            <span>·</span>
            <span>EIN 43-3387304</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight text-white">
            512-568-4013 Minute-Rotating Fortress VPN
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Automatically rotates ephemeral X25519 keypairs, sovereign exit gateways, virtual
            tunnel IPv4 addresses, and encrypted DNS routes for{' '}
            <span className="text-slate-200 font-mono">{FORTRESS_PHONE_DISPLAY}</span> every
            wall-clock minute while zeroizing previous tunnel keys in RAM.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void triggerRotateVpn({ trigger: 'manual-rotate' })}
            disabled={isRotating}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center space-x-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${isRotating ? 'animate-spin' : ''}`} />
            <span>{isRotating ? 'Rotating Tunnel...' : 'Rotate VPN Now'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveBuild()}
            disabled={isSavingBuild}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm flex items-center space-x-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <UploadCloud className="w-4 h-4 text-cyan-400" />
            <span>{isSavingBuild ? 'Saving...' : 'Save to Build'}</span>
          </button>
        </div>
      </div>

      {/* Notices */}
      {statusNotice && (
        <div className="bg-slate-900 border border-emerald-700/50 text-emerald-300 rounded-xl px-4 py-3 text-xs font-mono flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="bg-rose-950/60 border border-rose-700/60 text-rose-200 rounded-xl px-4 py-3 text-xs font-mono">
          {errorNotice}
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Current Exit Gateway</span>
            <span className="font-mono text-emerald-400">{tunnel.gateway.countryCode}</span>
          </div>
          <div className="text-xl font-bold text-white truncate">{tunnel.gateway.city}</div>
          <div className="text-[11px] font-mono text-slate-400 truncate">
            {tunnel.gateway.protocolEndpoint}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Next Minute Hop</span>
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-2xl font-mono font-bold text-cyan-400 tabular-nums">
            {tunnel.active && tunnel.autoRotateOnMinute ? countdownDisplay : 'PAUSED'}
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all duration-500"
              style={{ width: `${tunnel.active && tunnel.autoRotateOnMinute ? minuteProgressPercent : 0}%` }}
            />
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5 min-w-0">
          <div className="text-xs text-slate-400">Active Virtual Tunnel IP</div>
          <div className="text-lg font-mono font-bold text-emerald-400 tabular-nums truncate">
            {tunnel.virtualTunnelIp}
          </div>
          <div className="text-[11px] font-mono text-slate-400 tabular-nums truncate">
            Relay {tunnel.publicRelayIp} · MTU {tunnel.mtu}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5 min-w-0">
          <div className="text-xs text-slate-400">Total Minute Hops</div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            #{tunnel.hopCount}
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
            Epoch {tunnel.minuteEpoch}
          </div>
        </div>
      </div>

      {/* Controls & Cryptographic Tunnel Posture */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Switch Matrix & Gateway Target Selector */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">
                512-568-4013 Tunnel &amp; Kill Switch Controls
              </h3>
            </div>
            <span className="text-xs font-mono text-emerald-400">
              {tunnel.active ? 'TUNNEL UP' : 'STANDBY'}
            </span>
          </div>

          <div className="space-y-3">
            {/* Tunnel Active Switch */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start space-x-2.5">
                {tunnel.active ? (
                  <Wifi className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <WifiOff className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-semibold text-white">Encrypted VPN Tunnel</div>
                  <div className="text-[11px] text-slate-400">
                    Routes calls, texts, and telemetry over ephemeral X25519 peers.
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={tunnel.active}
                aria-label="Toggle Encrypted VPN Tunnel"
                disabled={isToggling}
                onClick={() => void handleToggleControl({ active: !tunnel.active })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  tunnel.active
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {tunnel.active ? 'Active' : 'Paused'}
              </button>
            </div>

            {/* Auto-Rotate Every Minute Switch */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start space-x-2.5">
                <Clock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-white">
                    Auto-Rotate Every Minute (60s)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Forces automatic exit gateway &amp; IP hop on every :00 minute boundary.
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={tunnel.autoRotateOnMinute}
                aria-label="Toggle Auto-Rotate Every Minute"
                disabled={isToggling}
                onClick={() =>
                  void handleToggleControl({ autoRotateOnMinute: !tunnel.autoRotateOnMinute })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  tunnel.autoRotateOnMinute
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {tunnel.autoRotateOnMinute ? 'Armed (60s)' : 'Manual'}
              </button>
            </div>

            {/* Kill Switch Armed Switch */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start space-x-2.5">
                {tunnel.killSwitchArmed ? (
                  <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <Unlock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-semibold text-white">Fail-Closed Kill Switch</div>
                  <div className="text-[11px] text-slate-400">
                    Blocks unencrypted leak traffic on {FORTRESS_PHONE_DISPLAY} between hops.
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={tunnel.killSwitchArmed}
                aria-label="Toggle Fail-Closed Kill Switch"
                disabled={isToggling}
                onClick={() =>
                  void handleToggleControl({ killSwitchArmed: !tunnel.killSwitchArmed })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  tunnel.killSwitchArmed
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {tunnel.killSwitchArmed ? 'Armed' : 'Disarmed'}
              </button>
            </div>
          </div>

          {/* Sovereign Gateway Target Matrix */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200 flex items-center space-x-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
                <span>Select Next Sovereign Hop Target</span>
              </span>
              <span className="font-mono text-slate-400">{VPN_GATEWAY_REGIONS.length} nodes</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {VPN_GATEWAY_REGIONS.map((region) => {
                const isCurrent = tunnel.gateway.id === region.id;
                return (
                  <button
                    key={region.id}
                    type="button"
                    disabled={isRotating}
                    onClick={() =>
                      void triggerRotateVpn({
                        trigger: 'manual-rotate',
                        preferredGatewayId: region.id,
                      })
                    }
                    className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                      isCurrent
                        ? 'bg-emerald-950/60 border-emerald-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                      <span className="truncate">{region.city}</span>
                      <span className="font-mono text-[10px] text-emerald-400 shrink-0">
                        {region.countryCode}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                      {region.relayPrefix}.x
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Cryptographic Proof + Minute-by-Minute Audit Log */}
        <div className="lg:col-span-7 space-y-6">
          {/* Ephemeral X25519 Session Card */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <KeyRound className="w-4 h-4 text-cyan-400" />
                <h3 className="text-base font-semibold text-white">
                  Ephemeral X25519 Tunnel &amp; Zeroization Proof
                </h3>
              </div>
              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                {tunnel.sessionKeyId}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1">
                <div className="text-slate-400">X25519 Public Key Fingerprint</div>
                <div className="text-cyan-300 font-semibold break-all tabular-nums">
                  {tunnel.x25519PublicFingerprint}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1">
                <div className="text-slate-400">Encrypted DNS &amp; Cipher Stack</div>
                <div className="text-white font-semibold">{tunnel.dnsServer}</div>
                <div className="text-[11px] text-slate-400">{tunnel.cipherSuite}</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1">
                <div className="text-slate-400">Bound Fortress Line</div>
                <div className="text-emerald-400 font-semibold tabular-nums">
                  {tunnel.phoneLine} · {tunnel.tunnelId}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1">
                <div className="text-slate-400">Rotation Proof SHA-256</div>
                <div className="text-amber-300 font-semibold tabular-nums truncate">
                  {tunnel.sha256}
                </div>
              </div>
            </div>

            {!tunnel.active && tunnel.killSwitchArmed && (
              <div className="bg-amber-950/50 border border-amber-700/60 rounded-xl px-4 py-2.5 text-xs font-mono text-amber-200 flex items-center space-x-2">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Kill Switch active while tunnel is paused: unencrypted outbound packets on{' '}
                  {FORTRESS_PHONE_DISPLAY} remain blocked.
                </span>
              </div>
            )}
          </div>

          {/* Minute-by-Minute Hop Audit Log Table */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-semibold text-white">
                  Minute-by-Minute VPN Hop Audit Log
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {hopLogs.length} recorded hops
              </span>
            </div>

            {hopLogs.length === 0 ? (
              <div className="py-8 text-center text-xs font-mono text-slate-400">
                No VPN hops recorded yet. Click <span className="text-emerald-400">Rotate VPN Now</span>{' '}
                or wait for the next 60-second minute boundary.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                <table className="w-full text-left text-xs font-mono border-collapse">
                  <thead className="text-slate-400 border-b border-slate-800 sticky top-0 bg-slate-950">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Hop</th>
                      <th className="py-2 pr-3 font-medium">Time</th>
                      <th className="py-2 pr-3 font-medium">Gateway</th>
                      <th className="py-2 pr-3 font-medium">Virtual / Relay IP</th>
                      <th className="py-2 pr-3 font-medium">Trigger</th>
                      <th className="py-2 font-medium">X25519 / Proof</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {hopLogs.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-900/60">
                        <td className="py-2.5 pr-3 text-white font-semibold tabular-nums whitespace-nowrap">
                          #{entry.hopNumber}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 pr-3 text-emerald-300 whitespace-nowrap">
                          {entry.gatewayLabel}
                        </td>
                        <td className="py-2.5 pr-3 text-cyan-300 tabular-nums whitespace-nowrap">
                          <div>{entry.virtualTunnelIp}</div>
                          <div className="text-[11px] text-slate-400">{entry.publicRelayIp}</div>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-md border ${
                              entry.trigger === 'minute-boundary'
                                ? 'bg-cyan-950/70 border-cyan-700/60 text-cyan-300'
                                : entry.trigger === 'safe-flush-rotate'
                                ? 'bg-amber-950/70 border-amber-700/60 text-amber-300'
                                : 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                            }`}
                          >
                            {entry.trigger}
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-400 tabular-nums whitespace-nowrap">
                          <div>{entry.x25519PublicFingerprint.slice(0, 22)}</div>
                          <div className="text-[11px] text-slate-500">
                            {entry.sha256.slice(0, 12)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
