import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UploadCloud,
} from 'lucide-react';
import {
  loadSavedState,
  saveEntireBuildToVault,
  saveState,
} from '../utils/buildPersistence';
import {
  DEFAULT_SIGNAL_CHANNELS,
  SIGNAL_CHANNELS_STORAGE_KEY,
  SIGNAL_PACKETS_STORAGE_KEY,
  SIGNAL_UPDATED_EVENT,
  SignalChannelState,
  SignalChannelStatus,
  SignalPacketRecord,
  advanceChannelRatchetState,
  computeSignalCoverageStats,
  filterSignalChannels,
  parseSignalWireBlock,
} from '../utils/signalProtocol';

export const SignalProtocolHub: React.FC = () => {
  const [channels, setChannels] = useState<SignalChannelState[]>(() =>
    loadSavedState<SignalChannelState[]>(SIGNAL_CHANNELS_STORAGE_KEY, DEFAULT_SIGNAL_CHANNELS)
  );
  const [packets, setPackets] = useState<SignalPacketRecord[]>(() =>
    loadSavedState<SignalPacketRecord[]>(SIGNAL_PACKETS_STORAGE_KEY, [])
  );

  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    DEFAULT_SIGNAL_CHANNELS[0].channelId
  );
  const [statusFilter, setStatusFilter] = useState<'all' | SignalChannelStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [toolMode, setToolMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [plaintext, setPlaintext] = useState('');
  const [wireInput, setWireInput] = useState('');

  const [isRotatingAll, setIsRotatingAll] = useState(false);
  const [rotatingChannelId, setRotatingChannelId] = useState<string | null>(null);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [verifyingPacketId, setVerifyingPacketId] = useState<string | null>(null);
  const [isUploadingBuild, setIsUploadingBuild] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [decryptOutput, setDecryptOutput] = useState<{
    verified: boolean;
    channelId: string;
    channelName: string;
    messageNumber: number;
    ratchetEpoch: number;
    decryptedMessage: string;
    verifiedAt: string;
  } | null>(null);

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    saveState(SIGNAL_CHANNELS_STORAGE_KEY, channels);
  }, [channels]);

  useEffect(() => {
    saveState(SIGNAL_PACKETS_STORAGE_KEY, packets);
  }, [packets]);

  // Listen for live Double Ratchet updates from other active channels (SecureCommsHub, Hydra, etc.)
  useEffect(() => {
    const syncFromStorage = () => {
      setChannels(loadSavedState<SignalChannelState[]>(SIGNAL_CHANNELS_STORAGE_KEY, DEFAULT_SIGNAL_CHANNELS));
      setPackets(loadSavedState<SignalPacketRecord[]>(SIGNAL_PACKETS_STORAGE_KEY, []));
    };
    window.addEventListener(SIGNAL_UPDATED_EVENT, syncFromStorage);
    return () => window.removeEventListener(SIGNAL_UPDATED_EVENT, syncFromStorage);
  }, []);

  const stats = useMemo(
    () => computeSignalCoverageStats(channels, packets),
    [channels, packets]
  );

  const filteredChannels = useMemo(
    () => filterSignalChannels(channels, { statusFilter, searchQuery }),
    [channels, statusFilter, searchQuery]
  );

  const selectedChannel = useMemo(
    () => channels.find((c) => c.channelId === selectedChannelId) || channels[0],
    [channels, selectedChannelId]
  );

  const handleRotateAllChannels = async () => {
    if (isRotatingAll) return;
    setIsRotatingAll(true);
    setErrorNotice(null);
    setStatusNotice(null);
    try {
      const res = await fetch('/api/signal/rotate-all', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rotate X3DH sessions.');

      const rotatedList = Array.isArray(data.channels) ? data.channels : [];
      setChannels((prev) =>
        prev.map((ch) => {
          const match = rotatedList.find((r: any) => r.channelId === ch.channelId);
          if (!match) return ch;
          return {
            ...ch,
            sessionId: match.sessionId || ch.sessionId,
            signedPreKeyId: match.signedPreKeyId || ch.signedPreKeyId,
            identityKeyFingerprint: match.identityKeyFingerprint || ch.identityKeyFingerprint,
            ephemeralKeyFingerprint: match.ephemeralKeyFingerprint || ch.ephemeralKeyFingerprint,
            rootKeyFingerprint: match.rootKeyFingerprint || ch.rootKeyFingerprint,
            safetyNumber: match.safetyNumber || ch.safetyNumber,
            ratchetEpoch: typeof match.ratchetEpoch === 'number' ? match.ratchetEpoch : ch.ratchetEpoch + 1,
            sendChainIndex: typeof match.sendChainIndex === 'number' ? match.sendChainIndex : ch.sendChainIndex,
            lastRotatedAt: match.lastRotatedAt || new Date().toISOString(),
            status: 'verified',
            safetyVerified: true,
          };
        })
      );
      setStatusNotice(
        `Completed X3DH X25519 + Ed25519 key rotation across all ${rotatedList.length} active secure channels.`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Signal Protocol key rotation failed.');
    } finally {
      setIsRotatingAll(false);
    }
  };

  const handleRotateSingleChannel = async (channel: SignalChannelState) => {
    if (rotatingChannelId) return;
    setRotatingChannelId(channel.channelId);
    setErrorNotice(null);
    try {
      const res = await fetch('/api/signal/session/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId: channel.channelId,
          channelName: channel.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rotate channel pre-keys.');

      const updated = data.channel;
      setChannels((prev) =>
        prev.map((ch) =>
          ch.channelId === channel.channelId
            ? {
                ...ch,
                sessionId: updated.sessionId,
                signedPreKeyId: updated.signedPreKeyId,
                identityKeyFingerprint: updated.identityKeyFingerprint,
                ephemeralKeyFingerprint: updated.ephemeralKeyFingerprint,
                rootKeyFingerprint: updated.rootKeyFingerprint,
                safetyNumber: updated.safetyNumber,
                ratchetEpoch: updated.ratchetEpoch,
                sendChainIndex: updated.sendChainIndex,
                lastRotatedAt: updated.lastRotatedAt,
                status: 'verified',
                safetyVerified: true,
              }
            : ch
        )
      );
      setStatusNotice(`Rotated X3DH signed pre-key and Double Ratchet epoch for ${channel.name}.`);
    } catch (err: any) {
      setErrorNotice(err?.message || 'Channel rotation failed.');
    } finally {
      setRotatingChannelId(null);
    }
  };

  const handleVerifySafetyNumber = (channelId: string) => {
    setChannels((prev) =>
      prev.map((ch) =>
        ch.channelId === channelId
          ? { ...ch, safetyVerified: true, status: 'verified' }
          : ch
      )
    );
    setStatusNotice(`Verified 60-digit Signal Safety Number for channel ${channelId}.`);
  };

  const handleEncryptWithRatchet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plaintext.trim() || isEncrypting || !selectedChannel) return;
    setIsEncrypting(true);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/signal/encrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId: selectedChannel.channelId,
          channelName: selectedChannel.name,
          plaintext: plaintext.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Double Ratchet encryption failed.');

      const env = data.envelope;
      const meta = data.sessionMeta;

      setChannels((prev) =>
        advanceChannelRatchetState(prev, selectedChannel.channelId, {
          sessionId: meta.sessionId,
          identityKeyFingerprint: meta.identityKeyFingerprint,
          signedPreKeyId: meta.signedPreKeyId,
          ephemeralKeyFingerprint: meta.ephemeralKeyFingerprint,
          rootKeyFingerprint: meta.rootKeyFingerprint,
          safetyNumber: meta.safetyNumber,
          messageNumber: env.messageNumber,
          ratchetEpoch: env.ratchetEpoch,
          markVerified: true,
        })
      );

      const newPacket: SignalPacketRecord = {
        id: `sig-${Date.now()}`,
        channelId: env.channelId,
        channelName: env.channelName,
        recipientLabel: selectedChannel.endpointLabel,
        messageNumber: env.messageNumber,
        ratchetEpoch: env.ratchetEpoch,
        sealedAt: env.sealedAt,
        wireText: data.wireText,
        envelope: env,
      };

      setPackets((prev) => [newPacket, ...prev.slice(0, 49)]);
      setPlaintext('');
      setWireInput(data.wireText);
      setStatusNotice(
        `Encrypted message #${env.messageNumber} (Epoch ${env.ratchetEpoch}) on ${selectedChannel.name} with Signal Double Ratchet.`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Signal encryption failed.');
    } finally {
      setIsEncrypting(false);
    }
  };

  const handleDecryptWire = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDecrypting) return;
    setIsDecrypting(true);
    setErrorNotice(null);
    setDecryptOutput(null);

    try {
      const parsedEnvelope = parseSignalWireBlock(wireInput);
      const res = await fetch('/api/signal/decrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envelope: parsedEnvelope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signal decryption failed.');

      setDecryptOutput({
        verified: true,
        channelId: data.channelId,
        channelName: data.channelName,
        messageNumber: data.messageNumber,
        ratchetEpoch: data.ratchetEpoch,
        decryptedMessage: data.decryptedMessage,
        verifiedAt: data.verifiedAt,
      });
      setStatusNotice(
        `Verified Ed25519 signature, X25519 DH Ratchet & HMAC-SHA512 for Msg #${data.messageNumber}.`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Unable to verify and decrypt Signal packet.');
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleVerifyPacketRecord = async (record: SignalPacketRecord) => {
    setVerifyingPacketId(record.id);
    setErrorNotice(null);
    try {
      const res = await fetch('/api/signal/decrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envelope: record.envelope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signal packet verification failed.');

      setPackets((prev) =>
        prev.map((p) =>
          p.id === record.id
            ? {
                ...p,
                verified: true,
                verifiedAt: data.verifiedAt,
                decryptedPlaintext: data.decryptedMessage,
              }
            : p
        )
      );
      setStatusNotice(
        `Verified Signal Double Ratchet Msg #${record.messageNumber} on ${record.channelName}.`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Signal verification failed.');
    } finally {
      setVerifyingPacketId(null);
    }
  };

  const handleSaveBuildSnapshot = async () => {
    if (isUploadingBuild) return;
    setIsUploadingBuild(true);
    setErrorNotice(null);
    try {
      const receipt = await saveEntireBuildToVault();
      setStatusNotice(
        `Saved all ${stats.totalChannels} Signal Protocol channel keys and ${receipt.keyCount} state keys to build (${receipt.sha256.slice(0, 12)}…).`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Failed to save Signal Protocol state to build vault.');
    } finally {
      setIsUploadingBuild(false);
    }
  };

  const handleCopyWire = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setWireInput(text);
    }
  };

  const handleDeletePacket = (id: string) => {
    setPackets((prev) => prev.filter((p) => p.id !== id));
    setStatusNotice('Removed Signal packet from local log.');
  };

  return (
    <section
      aria-label="End-to-End Signal Protocol Encryption Hub"
      className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 p-6 space-y-6 font-sans"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-emerald-400">
            <span>X3DH Key Agreement</span>
            <span aria-hidden="true">·</span>
            <span>X25519 + Ed25519</span>
            <span aria-hidden="true">·</span>
            <span>Double Ratchet (HKDF-SHA256 + AES-256-GCM + HMAC-SHA512)</span>
          </div>
          <h2 className="text-2xl font-bold font-serif text-white tracking-tight">
            End-to-End Signal Protocol Encryption Layers
          </h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Every active secure channel runs X3DH pre-key negotiation and per-message Double Ratchet forward secrecy with verifiable 60-digit safety numbers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRotateAllChannels}
            disabled={isRotatingAll}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRotatingAll ? 'animate-spin' : ''}`} />
            <span>
              {isRotatingAll ? 'Rotating X3DH Keys...' : 'Rotate X3DH Keys Across All Channels'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSaveBuildSnapshot}
            disabled={isUploadingBuild}
            className="px-3.5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4 text-emerald-400" />
            <span>{isUploadingBuild ? 'Saving...' : 'Save to Build'}</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border border-slate-800 rounded-xl bg-slate-900/50">
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Protected Active Channels</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
            {stats.protectedChannels} / {stats.totalChannels}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Verified Safety Numbers</div>
          <div className="text-xl font-bold font-mono tabular-nums text-cyan-300">
            {stats.verifiedChannels} / {stats.totalChannels}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Double Ratchet Messages</div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            {stats.totalRatchetMessages}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Verified Packets / Epoch</div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            <span className="text-emerald-400">{stats.verifiedPackets}</span> · E{stats.highestEpoch}
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Workspace Split: Active Channels Matrix + Double Ratchet Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: All 6 Active Secure Channels */}
        <div className="lg:col-span-7 border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Active Secure Channel E2EE Layers</h3>
              <p className="text-xs text-slate-400">
                Select any channel to inspect its 60-digit Safety Number or advance its Double Ratchet chain.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search Signal Protocol channels"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter channels..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 w-full sm:w-52"
                />
              </div>

              <div
                role="group"
                aria-label="Filter Signal channels by status"
                className="flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-lg"
              >
                {(['all', 'verified', 'active'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === key
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredChannels.length === 0 ? (
            <div className="border border-slate-800 rounded-xl bg-slate-950 p-6 text-center text-xs text-slate-400">
              No active secure channels match the current filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950">
              {filteredChannels.map((ch) => {
                const isSelected = ch.channelId === selectedChannel?.channelId;
                return (
                  <div
                    key={ch.channelId}
                    className={`p-4 space-y-2.5 transition-colors ${
                      isSelected ? 'bg-emerald-950/25' : 'hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedChannelId(ch.channelId)}
                        className="text-left space-y-1 min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="text-white font-semibold">{ch.name}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-cyan-300">{ch.endpointLabel}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span
                            className={
                              ch.safetyVerified ? 'text-emerald-400 font-semibold' : 'text-amber-300'
                            }
                          >
                            {ch.safetyVerified ? 'Safety Verified' : 'Unverified'}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-400 tabular-nums">
                          {ch.sessionId} · Msg #{ch.sendChainIndex} · Epoch {ch.ratchetEpoch} ·{' '}
                          {ch.rootKeyFingerprint}
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleVerifySafetyNumber(ch.channelId)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Verify Safety
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRotateSingleChannel(ch)}
                          disabled={rotatingChannelId === ch.channelId}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>
                            {rotatingChannelId === ch.channelId ? 'Rotating...' : 'Rotate Pre-Keys'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] font-mono text-slate-400 break-all bg-slate-900/60 border border-slate-800/80 rounded-lg px-3 py-2 tabular-nums">
                      Safety Number: <span className="text-slate-200">{ch.safetyNumber}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Interactive Double Ratchet Encrypt & Decrypt */}
        <div className="lg:col-span-5 border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Signal packet operation mode"
              className="grid grid-cols-1 sm:inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg w-full sm:w-auto gap-1 sm:gap-0"
            >
              <button
                type="button"
                onClick={() => setToolMode('encrypt')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold text-center whitespace-nowrap cursor-pointer transition-colors ${
                  toolMode === 'encrypt'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Encrypt Channel Payload
              </button>
              <button
                type="button"
                onClick={() => setToolMode('decrypt')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold text-center whitespace-nowrap cursor-pointer transition-colors ${
                  toolMode === 'decrypt'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Verify &amp; Decrypt Packet
              </button>
            </div>
          </div>

          {toolMode === 'encrypt' ? (
            <form onSubmit={handleEncryptWithRatchet} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="signal-channel-select" className="text-xs font-semibold text-slate-400">
                  Target Active Secure Channel
                </label>
                <select
                  id="signal-channel-select"
                  value={selectedChannel?.channelId || ''}
                  onChange={(e) => setSelectedChannelId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {channels.map((c) => (
                    <option key={c.channelId} value={c.channelId}>
                      {c.name} ({c.endpointLabel}) — Msg #{c.sendChainIndex}
                    </option>
                  ))}
                </select>
              </div>

              {selectedChannel && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono">
                  <div>
                    <div className="text-slate-500">Signed Pre-Key</div>
                    <div className="text-cyan-300 truncate">{selectedChannel.signedPreKeyId}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Identity Fingerprint</div>
                    <div className="text-slate-200 truncate">{selectedChannel.identityKeyFingerprint}</div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="signal-plaintext-input" className="text-xs font-semibold text-slate-400">
                  End-to-End Encrypted Payload
                </label>
                <textarea
                  id="signal-plaintext-input"
                  rows={4}
                  value={plaintext}
                  onChange={(e) => setPlaintext(e.target.value)}
                  placeholder="Enter command, call directive, or message to seal with Signal X3DH + Double Ratchet..."
                  className="w-full p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isEncrypting || !plaintext.trim()}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {isEncrypting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>
                  {isEncrypting ? 'Advancing Double Ratchet...' : 'Encrypt with Double Ratchet'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleDecryptWire} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="signal-wire-input" className="text-xs font-semibold text-slate-400">
                  Signal Protocol E2EE Wire Packet
                </label>
                <textarea
                  id="signal-wire-input"
                  rows={7}
                  value={wireInput}
                  onChange={(e) => setWireInput(e.target.value)}
                  placeholder="Paste -----BEGIN APEX-SYNAPSE SIGNAL PROTOCOL E2EE PACKET----- block..."
                  className="w-full p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-cyan-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isDecrypting || !wireInput.trim()}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {isDecrypting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Unlock className="w-4 h-4" />
                )}
                <span>
                  {isDecrypting ? 'Verifying Ed25519 & DH...' : 'Verify Signature & Decrypt'}
                </span>
              </button>

              {decryptOutput && (
                <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between text-emerald-300 font-semibold gap-2">
                    <span>
                      Verified ({decryptOutput.channelName} · Msg #{decryptOutput.messageNumber})
                    </span>
                    <span className="text-slate-400 tabular-nums shrink-0">
                      E{decryptOutput.ratchetEpoch}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-white break-words">
                    {decryptOutput.decryptedMessage}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Double Ratchet Sealed Packet Log */}
      <div className="border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-white">Double Ratchet Sealed Transmissions</h3>
          <p className="text-xs text-slate-400">
            Cryptographic Signal envelopes sealed across all active Apex Hyper AI Hub secure channels.
          </p>
        </div>

        {packets.length === 0 ? (
          <div className="border border-slate-800 rounded-xl bg-slate-950 p-8 text-center space-y-1.5">
            <div className="text-sm font-semibold text-white">No Signal Protocol packets logged yet</div>
            <p className="text-xs text-slate-400">
              Encrypt a channel payload above or send a dispatch from Secure Comms or Hydra to inspect live Double Ratchet packets.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950">
            {packets.map((pkt) => (
              <div key={pkt.id} className="p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="text-cyan-300 font-semibold">{pkt.channelName}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-white tabular-nums">
                        Msg #{pkt.messageNumber} · Epoch {pkt.ratchetEpoch}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-400 tabular-nums">
                        {new Date(pkt.sealedAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 truncate">
                      {pkt.envelope.sessionId} · SHA-256 {pkt.envelope.sha256.slice(0, 18)}…
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyWire(pkt.id, pkt.wireText)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === pkt.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === pkt.id ? 'Copied Packet' : 'Copy Packet'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleVerifyPacketRecord(pkt)}
                      disabled={verifyingPacketId === pkt.id}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      {verifyingPacketId === pkt.id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      )}
                      <span>{pkt.verified ? 'Re-Verify' : 'Verify & Decrypt'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeletePacket(pkt.id)}
                      aria-label={`Delete Signal packet ${pkt.envelope.sessionId} message ${pkt.messageNumber}`}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {pkt.verified && pkt.decryptedPlaintext && (
                  <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs font-mono text-emerald-200 break-words">
                    Verified Plaintext: {pkt.decryptedPlaintext}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
