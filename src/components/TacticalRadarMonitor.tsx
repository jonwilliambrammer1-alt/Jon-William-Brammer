import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Pause,
  PhoneIncoming,
  Play,
  Radar,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  CALL_LOGS_STORAGE_KEY,
  CALL_LOGS_UPDATED_EVENT,
  CallOverrideEvent,
  FORTRESS_PHONE_DISPLAY,
  isFortressLine5125684013,
  shouldAutoVoiceOverride,
} from '../utils/voiceOverride';
import { OVERRIDE_ALERT_EVENT, OverrideAlertPayload } from '../utils/overrideAlerts';
import { dispatchFortressOverrideAlert } from '../utils/alertAudio';
import { playVoiceOverrideAudio } from '../utils/voicePlayback';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import {
  RadarContact,
  RadarContactStatus,
  RadarFilterMode,
  SECONDARY_AES_LINE,
  SEED_RADAR_CONTACTS,
  computeBlipIntensity,
  computeRadarStats,
  createSimulatedIncomingProbe,
  filterRadarContacts,
  mergeRadarContacts,
  polarToCartesian,
} from '../utils/tacticalRadar';

const RADAR_PROBES_KEY = 'apex_tactical_radar_probes';
const RADAR_QUARANTINE_KEY = 'apex_tactical_radar_quarantine';
const RADAR_VERIFIED_PROBES_KEY = 'apex_tactical_radar_verified_probes';

interface TacticalRadarMonitorProps {
  onOpenLogViewer?: () => void;
  onOpenVoiceOverride?: () => void;
}

function getStatusTextClass(status: RadarContactStatus): string {
  switch (status) {
    case 'incoming':
      return 'text-amber-300';
    case 'verified':
      return 'text-emerald-300';
    case 'quarantined':
      return 'text-rose-300';
    case 'locked':
    default:
      return 'text-cyan-300';
  }
}

function getStatusLabel(status: RadarContactStatus): string {
  switch (status) {
    case 'incoming':
      return 'Incoming Handshake';
    case 'verified':
      return 'Verified Lock';
    case 'quarantined':
      return 'Quarantined';
    case 'locked':
    default:
      return 'Active AES-256';
  }
}

export const TacticalRadarMonitor: React.FC<TacticalRadarMonitorProps> = ({
  onOpenLogViewer,
  onOpenVoiceOverride,
}) => {
  const [callLogs, setCallLogs] = useState<CallOverrideEvent[]>(() =>
    loadSavedState<CallOverrideEvent[]>(CALL_LOGS_STORAGE_KEY, [])
  );
  const [simulatedProbes, setSimulatedProbes] = useState<RadarContact[]>(() =>
    loadSavedState<RadarContact[]>(RADAR_PROBES_KEY, [])
  );
  const [quarantinedIds, setQuarantinedIds] = useState<Record<string, boolean>>(() =>
    loadSavedState<Record<string, boolean>>(RADAR_QUARANTINE_KEY, {})
  );
  const [verifiedProbeIds, setVerifiedProbeIds] = useState<Record<string, boolean>>(() =>
    loadSavedState<Record<string, boolean>>(RADAR_VERIFIED_PROBES_KEY, {})
  );

  const [filterMode, setFilterMode] = useState<RadarFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [sweepSpeed, setSweepSpeed] = useState<1 | 2>(1);
  const [displaySweepDeg, setDisplaySweepDeg] = useState(0);
  const [isTriggeringOverride, setIsTriggeringOverride] = useState(false);
  const [isVerifyingContact, setIsVerifyingContact] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sweepDegRef = useRef<number>(42);
  const alertPulseRef = useRef<number>(0);

  useEffect(() => {
    saveState(RADAR_PROBES_KEY, simulatedProbes);
  }, [simulatedProbes]);

  useEffect(() => {
    saveState(RADAR_QUARANTINE_KEY, quarantinedIds);
  }, [quarantinedIds]);

  useEffect(() => {
    saveState(RADAR_VERIFIED_PROBES_KEY, verifiedProbeIds);
  }, [verifiedProbeIds]);

  // Sync live call override transmissions from localStorage / custom events
  useEffect(() => {
    const syncLogs = (e: Event) => {
      const custom = e as CustomEvent<CallOverrideEvent[]>;
      if (Array.isArray(custom.detail)) {
        setCallLogs(custom.detail);
      } else {
        setCallLogs(loadSavedState<CallOverrideEvent[]>(CALL_LOGS_STORAGE_KEY, []));
      }
    };
    const handleAlertFlash = (e: Event) => {
      const custom = e as CustomEvent<OverrideAlertPayload>;
      if (custom.detail) {
        alertPulseRef.current = 1;
        setStatusNotice(
          `Incoming AES-256 alert detected on ${custom.detail.phoneNumber} (${custom.detail.phase}).`
        );
      }
    };
    const handleMasterShutdown = () => {
      setCallLogs([]);
      setSimulatedProbes([]);
      setQuarantinedIds({});
      setVerifiedProbeIds({});
      setStatusNotice('Master Shutdown executed: active radar communication logs cleared.');
    };
    window.addEventListener(CALL_LOGS_UPDATED_EVENT, syncLogs);
    window.addEventListener('storage', syncLogs);
    window.addEventListener(OVERRIDE_ALERT_EVENT, handleAlertFlash);
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    return () => {
      window.removeEventListener(CALL_LOGS_UPDATED_EVENT, syncLogs);
      window.removeEventListener('storage', syncLogs);
      window.removeEventListener(OVERRIDE_ALERT_EVENT, handleAlertFlash);
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    };
  }, []);

  const allContacts = useMemo(() => {
    const manualWithVerified = [...simulatedProbes, ...SEED_RADAR_CONTACTS].map((c) =>
      verifiedProbeIds[c.id] && c.status !== 'quarantined'
        ? { ...c, status: 'verified' as const }
        : c
    );
    return mergeRadarContacts(manualWithVerified, callLogs, quarantinedIds);
  }, [simulatedProbes, verifiedProbeIds, callLogs, quarantinedIds]);

  const stats = useMemo(() => computeRadarStats(allContacts), [allContacts]);

  const filteredContacts = useMemo(
    () => filterRadarContacts(allContacts, { filterMode, searchQuery }),
    [allContacts, filterMode, searchQuery]
  );

  const selectedContact = useMemo(() => {
    if (filteredContacts.length === 0) return allContacts[0] || null;
    const match = filteredContacts.find((c) => c.id === selectedId);
    return match || filteredContacts[0];
  }, [filteredContacts, allContacts, selectedId]);

  useEffect(() => {
    if (selectedContact && selectedContact.id !== selectedId) {
      setSelectedId(selectedContact.id);
    }
  }, [selectedContact, selectedId]);

  // Keep latest contacts and selected ID in refs so the canvas render loop never tears down
  const visibleContactsRef = useRef<RadarContact[]>(filteredContacts);
  visibleContactsRef.current = filteredContacts;
  const selectedIdRef = useRef<string | null>(selectedContact?.id || null);
  selectedIdRef.current = selectedContact?.id || null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animationFrameId = 0;
    let lastTs = performance.now();
    let lastHudSync = performance.now();

    const drawRadar = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (!isPaused && !prefersReducedMotion) {
        const degPerSec = sweepSpeed === 2 ? 96 : 48;
        sweepDegRef.current = (sweepDegRef.current + degPerSec * dtSec) % 360;
      }

      if (alertPulseRef.current > 0) {
        alertPulseRef.current = Math.max(0, alertPulseRef.current - dtSec * 0.7);
      }

      if (now - lastHudSync > 240) {
        lastHudSync = now;
        setDisplaySweepDeg(Math.round(sweepDegRef.current));
      }

      const cssWidth = canvas.clientWidth || 460;
      const cssHeight = canvas.clientHeight || 460;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.round(cssWidth * dpr) || canvas.height !== Math.round(cssHeight * dpr)) {
        canvas.width = Math.round(cssWidth * dpr);
        canvas.height = Math.round(cssHeight * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      const cx = cssWidth / 2;
      const cy = cssHeight / 2;
      const radius = Math.max(84, Math.min(cx, cy) - 52);

      // Deep tactical background disc
      const bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.06, cx, cy, radius);
      bgGrad.addColorStop(0, '#071B19');
      bgGrad.addColorStop(0.6, '#051115');
      bgGrad.addColorStop(1, '#02060A');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Concentric AES-256 defense rings
      const rings = [
        { frac: 0.25, label: 'ML-KEM' },
        { frac: 0.5, label: 'AES-256' },
        { frac: 0.75, label: 'CHACHA20' },
        { frac: 1.0, label: 'PERIMETER' },
      ];

      ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';

      for (const ring of rings) {
        const r = radius * ring.frac;
        ctx.strokeStyle = ring.frac === 1 ? 'rgba(16, 185, 129, 0.45)' : 'rgba(16, 185, 129, 0.18)';
        ctx.lineWidth = ring.frac === 1 ? 1.5 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // Place ring range labels neatly along upper 000° axis away from lower-left contacts
        const labelY = cy - r + 12;
        ctx.fillStyle = 'rgba(2, 6, 10, 0.82)';
        ctx.fillRect(cx - 28, labelY - 9, 56, 11);
        ctx.fillStyle = 'rgba(110, 231, 183, 0.72)';
        ctx.fillText(ring.label, cx, labelY);
      }

      // Azimuth crosshairs & degree ticks every 30 degrees
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (let deg = 0; deg < 360; deg += 30) {
        const rad = ((deg - 90) * Math.PI) / 180;
        const innerR = deg % 90 === 0 ? 0 : radius * 0.92;
        ctx.strokeStyle = deg % 90 === 0 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
        ctx.lineTo(cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius);
        ctx.stroke();

        const labelR = radius + (deg % 180 === 0 ? 12 : 8);
        const lx = cx + Math.cos(rad) * labelR;
        const ly = cy + Math.sin(rad) * labelR + 3;
        ctx.fillStyle = deg % 90 === 0 ? 'rgba(226, 232, 240, 0.92)' : 'rgba(148, 163, 184, 0.85)';
        ctx.textAlign = deg === 90 || deg === 60 || deg === 120 ? 'left' : deg === 270 || deg === 240 || deg === 300 ? 'right' : 'center';
        const cardinal =
          deg === 0 ? '000° N' : deg === 90 ? '090° E' : deg === 180 ? '180° S' : deg === 270 ? '270° W' : `${String(deg).padStart(3, '0')}°`;
        ctx.fillText(cardinal, lx, ly);
      }

      // Sweep wedge phosphor trail
      const sweepRad = ((sweepDegRef.current - 90) * Math.PI) / 180;
      const trailAngle = (72 * Math.PI) / 180;
      const steps = 18;
      for (let i = 0; i < steps; i += 1) {
        const frac0 = i / steps;
        const frac1 = (i + 1) / steps;
        const a0 = sweepRad - trailAngle * frac1;
        const a1 = sweepRad - trailAngle * frac0;
        const alpha = (1 - frac0) * 0.22;
        ctx.fillStyle = `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      // Leading sweep beam line
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepRad) * radius, cy + Math.sin(sweepRad) * radius);
      ctx.stroke();

      // Incoming alert expansion wave when triggered
      if (alertPulseRef.current > 0) {
        const waveR = radius * (1 - alertPulseRef.current * 0.85);
        ctx.strokeStyle = `rgba(245, 158, 11, ${(alertPulseRef.current * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw each contact blip
      const contacts = visibleContactsRef.current;
      const activeId = selectedIdRef.current;

      for (const contact of contacts) {
        const pos = polarToCartesian(cx, cy, radius, contact.bearingDeg, contact.rangeNorm);
        const intensity = computeBlipIntensity(sweepDegRef.current, contact.bearingDeg, 90);
        const isSelected = contact.id === activeId;

        let colorRgb = '6, 182, 212'; // cyan locked
        if (contact.status === 'incoming') colorRgb = '245, 158, 11'; // amber
        if (contact.status === 'verified') colorRgb = '16, 185, 129'; // emerald
        if (contact.status === 'quarantined') colorRgb = '239, 68, 68'; // crimson

        // Subtle connecting vector if selected
        if (isSelected) {
          ctx.strokeStyle = `rgba(${colorRgb}, 0.5)`;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(pos.x, pos.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Outer persistence halo
        ctx.fillStyle = `rgba(${colorRgb}, ${(intensity * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, isSelected ? 14 : 10, 0, Math.PI * 2);
        ctx.fill();

        // Blip core geometry (differentiated by status for accessibility)
        ctx.fillStyle = `rgba(${colorRgb}, ${Math.min(1, intensity + 0.15).toFixed(3)})`;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = isSelected ? 2 : 1;

        if (contact.status === 'incoming') {
          // Diamond marker for incoming connections
          ctx.beginPath();
          ctx.moveTo(pos.x, pos.y - 6);
          ctx.lineTo(pos.x + 6, pos.y);
          ctx.lineTo(pos.x, pos.y + 6);
          ctx.lineTo(pos.x - 6, pos.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (contact.status === 'quarantined') {
          // Crossed box for quarantined lines
          ctx.fillRect(pos.x - 4.5, pos.y - 4.5, 9, 9);
          ctx.strokeRect(pos.x - 4.5, pos.y - 4.5, 9, 9);
        } else {
          // Circle for verified / active locked nodes
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Selection target reticle brackets
        if (isSelected) {
          const b = 11;
          ctx.strokeStyle = `rgba(${colorRgb}, 0.95)`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(pos.x - b, pos.y - b + 4);
          ctx.lineTo(pos.x - b, pos.y - b);
          ctx.lineTo(pos.x - b + 4, pos.y - b);
          ctx.moveTo(pos.x + b - 4, pos.y - b);
          ctx.lineTo(pos.x + b, pos.y - b);
          ctx.lineTo(pos.x + b, pos.y - b + 4);
          ctx.moveTo(pos.x - b, pos.y + b - 4);
          ctx.lineTo(pos.x - b, pos.y + b);
          ctx.lineTo(pos.x - b + 4, pos.y + b);
          ctx.moveTo(pos.x + b - 4, pos.y + b);
          ctx.lineTo(pos.x + b, pos.y + b);
          ctx.lineTo(pos.x + b, pos.y + b - 4);
          ctx.stroke();
        }

        // Compact callsign label with dark backing so radar lines never cut across digits
        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        const labelW = ctx.measureText(contact.line).width + 6;
        ctx.fillStyle = 'rgba(2, 6, 10, 0.86)';
        ctx.fillRect(pos.x + 8, pos.y - 7, labelW, 13);
        ctx.fillStyle = isSelected ? '#FFFFFF' : 'rgba(226, 232, 240, 0.9)';
        ctx.fillText(contact.line, pos.x + 11, pos.y + 3);
      }

      // Center commander beacon
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      if (!isPaused && !prefersReducedMotion) {
        animationFrameId = window.requestAnimationFrame(drawRadar);
      }
    };

    animationFrameId = window.requestAnimationFrame(drawRadar);
    return () => {
      if (animationFrameId) window.cancelAnimationFrame(animationFrameId);
    };
  }, [isPaused, sweepSpeed, filteredContacts, selectedContact]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const radius = Math.max(84, Math.min(cx, cy) - 52);

    let closest: { id: string; dist: number } | null = null;
    for (const contact of filteredContacts) {
      const pos = polarToCartesian(cx, cy, radius, contact.bearingDeg, contact.rangeNorm);
      const dist = Math.hypot(pos.x - clickX, pos.y - clickY);
      if (dist <= 24 && (!closest || dist < closest.dist)) {
        closest = { id: contact.id, dist };
      }
    }

    if (closest) {
      setSelectedId(closest.id);
      setErrorNotice(null);
      setStatusNotice(`Locked radar reticle onto ${closest.id.replace(/^radar-seed-/, '')}.`);
    }
  };

  const handleSimulateIncomingProbe = (line: string) => {
    setErrorNotice(null);
    const newProbe = createSimulatedIncomingProbe(line, simulatedProbes.length + 1);
    setSimulatedProbes((prev) => [newProbe, ...prev.slice(0, 15)]);
    setSelectedId(newProbe.id);
    alertPulseRef.current = 1;
    setStatusNotice(`Incoming AES-256 connection detected on ${newProbe.line} (${newProbe.bearingDeg}°).`);

    if (isFortressLine5125684013(line)) {
      dispatchFortressOverrideAlert({
        phoneNumber: line,
        direction: 'incoming',
        phase: 'ringing',
        sessionKeyId: newProbe.sessionKeyId,
        message: 'Tactical radar detected incoming encrypted call probe',
      });
    }
  };

  const handleEngageOverrideForSelected = async () => {
    if (!selectedContact || isTriggeringOverride) return;
    setIsTriggeringOverride(true);
    setErrorNotice(null);

    const direction: 'incoming' | 'outgoing' =
      selectedContact.direction === 'outgoing' ? 'outgoing' : 'incoming';
    const targetLine = selectedContact.line;
    const isFortress = isFortressLine5125684013(targetLine);

    if (isFortress) {
      dispatchFortressOverrideAlert({
        phoneNumber: targetLine,
        direction,
        phase: 'engaging',
      });
    }

    try {
      const selectedVoice = loadSavedState<'Fenrir' | 'Charon' | 'Kore' | 'Puck' | 'Zephyr'>(
        'apex_5125684013_override_voice',
        'Fenrir'
      );
      const autoOverrideArmed = loadSavedState('apex_5125684013_auto_override', true);
      const receiveAutoOverrideArmed = loadSavedState('apex_5125684013_receive_auto_override', true);
      const customAnnouncement = isFortress
        ? direction === 'incoming'
          ? loadSavedState<string | undefined>('apex_5125684013_incoming_script', undefined)
          : loadSavedState<string | undefined>('apex_5125684013_outgoing_script', undefined)
        : undefined;

      const res = await fetch('/api/voice-override/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction,
          phoneNumber: targetLine,
          voice: selectedVoice,
          customAnnouncement,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Override request failed.');

      let audioSource: CallOverrideEvent['audioSource'] = 'Web Speech Synthesis';
      if (
        shouldAutoVoiceOverride({
          direction,
          autoOverrideArmed,
          receiveAutoOverrideArmed,
        })
      ) {
        audioSource = await playVoiceOverrideAudio({
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
          announcementText: data.announcementText,
          audioRef,
        });
      }

      const newEvent: CallOverrideEvent = {
        id: `call-${Date.now()}`,
        direction,
        line: data.line,
        timestamp: new Date().toLocaleTimeString(),
        createdAtIso: new Date().toISOString(),
        voice: selectedVoice,
        announcementText: data.announcementText,
        audioSource,
        cryptoEnvelope: data.cryptoEnvelope,
      };

      const nextLogs = [newEvent, ...callLogs.slice(0, 49)];
      setCallLogs(nextLogs);
      saveState(CALL_LOGS_STORAGE_KEY, nextLogs);
      window.dispatchEvent(new CustomEvent(CALL_LOGS_UPDATED_EVENT, { detail: nextLogs }));

      if (selectedContact.id.startsWith('probe-') || selectedContact.id.startsWith('radar-seed-')) {
        setVerifiedProbeIds((prev) => ({ ...prev, [selectedContact.id]: true }));
      }
      setSelectedId(`log-${newEvent.id}`);
      alertPulseRef.current = 1;
      setStatusNotice(
        `Auto + Voice Override engaged for ${data.line} (${data.cryptoEnvelope.sessionKeyId}).`
      );

      if (isFortressLine5125684013(data.line)) {
        dispatchFortressOverrideAlert({
          phoneNumber: data.line,
          direction,
          phase: 'verified',
          sessionKeyId: data.cryptoEnvelope.sessionKeyId,
        });
      }
    } catch (err: any) {
      setErrorNotice(err?.message || 'Unable to engage override on selected contact.');
    } finally {
      setIsTriggeringOverride(false);
    }
  };

  const handleVerifySelectedContact = async () => {
    if (!selectedContact || isVerifyingContact) return;
    setIsVerifyingContact(true);
    setErrorNotice(null);

    try {
      const linkedLog = selectedContact.logEventId
        ? callLogs.find((item) => item.id === selectedContact.logEventId)
        : undefined;

      if (linkedLog) {
        const res = await fetch('/api/voice-override/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cryptoEnvelope: linkedLog.cryptoEnvelope }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Verification failed.');

        const nextLogs = callLogs.map((item) =>
          item.id === linkedLog.id
            ? {
                ...item,
                verification: {
                  verified: true,
                  decryptedPayload: data.decryptedPayload,
                  checks: data.checks,
                  verifiedAt: data.verifiedAt,
                },
              }
            : item
        );
        setCallLogs(nextLogs);
        saveState(CALL_LOGS_STORAGE_KEY, nextLogs);
        window.dispatchEvent(new CustomEvent(CALL_LOGS_UPDATED_EVENT, { detail: nextLogs }));
        setStatusNotice(
          `AES-256 & HMAC-SHA512 verified for ${linkedLog.cryptoEnvelope.sessionKeyId}.`
        );
      } else {
        setVerifiedProbeIds((prev) => ({ ...prev, [selectedContact.id]: true }));
        setQuarantinedIds((prev) => {
          const copy = { ...prev };
          delete copy[selectedContact.id];
          return copy;
        });
        setStatusNotice(`AES-256 cipher lock verified for ${selectedContact.callsign}.`);
      }
      alertPulseRef.current = 0.8;
    } catch (err: any) {
      setErrorNotice(err?.message || 'Failed to verify radar contact.');
    } finally {
      setIsVerifyingContact(false);
    }
  };

  const handleToggleQuarantine = () => {
    if (!selectedContact) return;
    const isCurrentlyQuarantined = selectedContact.status === 'quarantined';
    setQuarantinedIds((prev) => {
      const next = { ...prev };
      if (isCurrentlyQuarantined) {
        delete next[selectedContact.id];
      } else {
        next[selectedContact.id] = true;
      }
      return next;
    });
    setStatusNotice(
      isCurrentlyQuarantined
        ? `Restored ${selectedContact.callsign} to active radar tracking.`
        : `Quarantined ${selectedContact.callsign} on perimeter watch.`
    );
  };

  const handleClearSimulatedProbes = () => {
    setSimulatedProbes([]);
    setStatusNotice('Cleared simulated incoming probes; live call logs and baseline uplinks retained.');
  };

  return (
    <section
      aria-label="Tactical AES-256 Secure Line Radar"
      className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 p-6 space-y-6 font-sans"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-emerald-400">
            <span>512-568-4013</span>
            <span aria-hidden="true">·</span>
            <span>512-527-4086</span>
            <span aria-hidden="true">·</span>
            <span>AES-256-GCM + ML-KEM-1024</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Bearing {String(displaySweepDeg).padStart(3, '0')}°</span>
          </div>
          <h2 className="text-2xl font-bold font-serif text-white tracking-tight">
            Tactical AES-256 Secure Line Radar
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Real-time polar perimeter sweep monitoring incoming AES-256 connections, fortress line handshakes, and post-quantum session rotations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSimulateIncomingProbe(FORTRESS_PHONE_DISPLAY)}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PhoneIncoming className="w-3.5 h-3.5" />
            <span>Simulate Incoming (512-568-4013)</span>
          </button>

          <button
            type="button"
            onClick={() => handleSimulateIncomingProbe(SECONDARY_AES_LINE)}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Radar className="w-3.5 h-3.5 text-cyan-400" />
            <span>Simulate Incoming (512-527-4086)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-300" />}
            <span>{isPaused ? 'Resume Sweep' : 'Pause Sweep'}</span>
          </button>

          <div
            role="group"
            aria-label="Radar sweep speed"
            className="flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
          >
            {([1, 2] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setSweepSpeed(speed)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  sweepSpeed === speed
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border border-slate-800 rounded-xl bg-slate-900/50">
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Tracked AES-256 Links</div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">{stats.total}</div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Incoming Connections</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-300">{stats.incomingCount}</div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">512-568-4013 Contacts</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">{stats.fortressCount}</div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Verified / Quarantined</div>
          <div className="text-xl font-bold font-mono tabular-nums text-cyan-300">
            {stats.verifiedCount} / <span className="text-rose-400">{stats.quarantinedCount}</span>
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          {onOpenLogViewer && (
            <button
              type="button"
              onClick={onOpenLogViewer}
              className="text-xs font-semibold text-emerald-300 hover:text-white underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Log Viewer
            </button>
          )}
        </div>
      )}

      {errorNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Main Split Workspace: Polar Radar Canvas (Left) + Target Inspector & Roster (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Polar Radar Scope */}
        <div className="lg:col-span-7 border border-slate-800 rounded-xl bg-slate-900/40 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono">
            <span>Click any blip on scope to lock target reticle</span>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-amber-300">◆ Incoming</span>
              <span className="text-emerald-300">● Verified</span>
              <span className="text-cyan-300">● Active AES-256</span>
              <span className="text-rose-300">■ Quarantined</span>
            </div>
          </div>

          <div className="flex items-center justify-center">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              data-testid="tactical-radar-canvas"
              data-sweep-deg={displaySweepDeg}
              data-contact-count={filteredContacts.length}
              data-incoming-count={stats.incomingCount}
              data-paused={isPaused ? 'true' : 'false'}
              aria-label="Real-time AES-256 tactical radar scope"
              className="w-full max-w-[480px] aspect-square cursor-crosshair rounded-xl"
            />
          </div>
        </div>

        {/* Right: Target Inspector & Connection Roster */}
        <div className="lg:col-span-5 space-y-5">
          {/* Selected Contact Target Inspector */}
          {selectedContact && (
            <div className="border border-slate-800 rounded-xl bg-slate-900/60 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className={`font-semibold ${getStatusTextClass(selectedContact.status)}`}>
                      {getStatusLabel(selectedContact.status)}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400 tabular-nums">{selectedContact.bearingDeg}°</span>
                  </div>
                  <h3 className="text-base font-bold font-mono text-white truncate">
                    {selectedContact.callsign}
                  </h3>
                  <div className="text-xs font-mono text-emerald-400">{selectedContact.line}</div>
                </div>

                {onOpenVoiceOverride && (
                  <button
                    type="button"
                    onClick={onOpenVoiceOverride}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Voice Console
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-mono">
                <div>
                  <div className="text-slate-500">Direction</div>
                  <div className="text-slate-200 capitalize">{selectedContact.direction}</div>
                </div>
                <div>
                  <div className="text-slate-500">Signal / Latency</div>
                  <div className="text-slate-200 tabular-nums">
                    {selectedContact.signalDbm} dBm · {selectedContact.latencyMs} ms
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-slate-500">Cipher Suite</div>
                  <div className="text-cyan-300 break-words">{selectedContact.cipherSuite}</div>
                </div>
                {selectedContact.sessionKeyId && (
                  <div className="col-span-2">
                    <div className="text-slate-500">Session Key ID</div>
                    <div className="text-slate-200 tabular-nums truncate">
                      {selectedContact.sessionKeyId}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleEngageOverrideForSelected}
                  disabled={isTriggeringOverride}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isTriggeringOverride ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isTriggeringOverride ? 'Engaging...' : 'Trigger Auto + Voice Override'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleVerifySelectedContact}
                  disabled={isVerifyingContact}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isVerifyingContact ? 'Verifying...' : 'Verify Lock'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleQuarantine}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-700 text-slate-200 hover:text-rose-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  <span>{selectedContact.status === 'quarantined' ? 'Restore' : 'Quarantine'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Filter & Connection Roster */}
          <div className="border border-slate-800 rounded-xl bg-slate-900/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Incoming &amp; Active Connections
              </h4>
              {simulatedProbes.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearSimulatedProbes}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear Probes
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Filter radar contacts"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search callsign, line, or key ID..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div
              role="group"
              aria-label="Filter radar connections"
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'incoming', label: 'Incoming' },
                  { id: 'fortress', label: '512-568-4013' },
                  { id: 'verified', label: 'Verified' },
                  { id: 'quarantined', label: 'Quarantined' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    filterMode === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filteredContacts.length === 0 ? (
              <div className="py-6 text-center space-y-2 text-xs text-slate-400">
                <div>No AES-256 connections match the current filter.</div>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('all');
                    setSearchQuery('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800 max-h-[260px] overflow-y-auto border border-slate-800 rounded-lg bg-slate-950">
                {filteredContacts.map((contact) => {
                  const isSelected = selectedContact?.id === contact.id;
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => setSelectedId(contact.id)}
                      aria-pressed={isSelected}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected ? 'bg-emerald-950/60' : 'hover:bg-slate-900'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-mono font-semibold text-white truncate">
                          {contact.callsign}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                          <span>{contact.line}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{contact.bearingDeg}°</span>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${getStatusTextClass(
                          contact.status
                        )}`}
                      >
                        {getStatusLabel(contact.status)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
