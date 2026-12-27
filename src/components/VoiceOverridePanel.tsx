import React, { useState, useEffect, useRef } from 'react';
import { PhoneCall, PhoneIncoming, Volume2, ShieldCheck, Lock, Radio, CheckCircle2, RefreshCw, AlertCircle, Sliders, Bell } from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  CALL_LOGS_STORAGE_KEY,
  CALL_LOGS_UPDATED_EVENT,
  CallOverrideEvent,
  FORTRESS_PHONE_DISPLAY,
  formatOverrideStatusBanner,
  isFortressLine5125684013,
  shouldAutoVoiceOverride,
} from '../utils/voiceOverride';
import { ALERT_FLASH_ENABLED_KEY } from '../utils/overrideAlerts';
import { dispatchFortressOverrideAlert } from '../utils/alertAudio';
import { playVoiceOverrideAudio } from '../utils/voicePlayback';
import { CallOverrideLogViewer } from './CallOverrideLogViewer';
import { ScramblerControlCard } from './ScramblerControlCard';
import type { ScramblerPacket } from '../utils/voiceScrambler';
import { sealChannelPayloadWithSignal } from '../utils/signalClientBridge';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import {
  DEFAULT_VOICE_CONFIRMATION_PHRASE,
  MASTER_OVERRIDE_LOGS_STORAGE_KEY,
  MASTER_OVERRIDE_UPDATED_EVENT,
  MASTER_OVERRIDE_CONVERSATIONS_KEY,
  createDefaultConversations,
  applyConversationMasterOverride,
  type MasterOverrideEvent,
  type ActiveConversationSession,
} from '../utils/masterOverride';
import {
  MasterVoiceOverrideModal,
  type MasterVoiceOverrideConfirmPayload,
} from './MasterVoiceOverrideModal';

interface VoiceOverridePanelProps {
  externalTrigger?: {
    direction: 'outgoing' | 'incoming';
    phoneNumber: string;
    nonce: number;
  } | null;
}

export const VoiceOverridePanel: React.FC<VoiceOverridePanelProps> = ({ externalTrigger }) => {
  const [autoOverrideArmed, setAutoOverrideArmed] = useState<boolean>(() =>
    loadSavedState('apex_5125684013_auto_override', true)
  );
  const [receiveAutoOverrideArmed, setReceiveAutoOverrideArmed] = useState<boolean>(() =>
    loadSavedState('apex_5125684013_receive_auto_override', true)
  );
  const [alertFlashEnabled, setAlertFlashEnabled] = useState<boolean>(() =>
    loadSavedState(ALERT_FLASH_ENABLED_KEY, true)
  );
  const [selectedVoice, setSelectedVoice] = useState<'Fenrir' | 'Charon' | 'Kore' | 'Puck' | 'Zephyr'>(() =>
    loadSavedState('apex_5125684013_override_voice', 'Fenrir')
  );
  const [outgoingScript, setOutgoingScript] = useState<string>(() =>
    loadSavedState(
      'apex_5125684013_outgoing_script',
      'Automatic Override Engaged. Placing maximum-security encrypted call to line 512-568-4013. Post-quantum AES-256-GCM, ChaCha20-Poly1305, and HMAC-SHA512 shield verified.'
    )
  );
  const [incomingScript, setIncomingScript] = useState<string>(() =>
    loadSavedState(
      'apex_5125684013_incoming_script',
      'Automatic Override Engaged. Incoming call detected on fortress line 512-568-4013. Commander Jon William Brammer sovereign encryption active.'
    )
  );
  const [dialTargetState, setDialTarget] = useState<string>(FORTRESS_PHONE_DISPLAY);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isRingingIncoming, setIsRingingIncoming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeBanner, setActiveBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMasterOverrideModalOpen, setIsMasterOverrideModalOpen] = useState(false);
  const [callLogs, setCallLogs] = useState<CallOverrideEvent[]>(() =>
    loadSavedState(CALL_LOGS_STORAGE_KEY, [])
  );
  const [conversations, setConversations] = useState<ActiveConversationSession[]>(() =>
    loadSavedState(MASTER_OVERRIDE_CONVERSATIONS_KEY, createDefaultConversations())
  );
  const [interceptCallsActive, setInterceptCallsActive] = useState<boolean>(() =>
    loadSavedState('apex_5125684013_intercept_calls_active', true)
  );
  const [interceptTextsActive, setInterceptTextsActive] = useState<boolean>(() =>
    loadSavedState('apex_5125684013_intercept_texts_active', true)
  );
  const [latestScramblerPacket, setLatestScramblerPacket] = useState<ScramblerPacket | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    saveState('apex_5125684013_auto_override', autoOverrideArmed);
  }, [autoOverrideArmed]);

  useEffect(() => {
    saveState('apex_5125684013_receive_auto_override', receiveAutoOverrideArmed);
  }, [receiveAutoOverrideArmed]);

  useEffect(() => {
    saveState(ALERT_FLASH_ENABLED_KEY, alertFlashEnabled);
  }, [alertFlashEnabled]);

  useEffect(() => {
    saveState('apex_5125684013_override_voice', selectedVoice);
  }, [selectedVoice]);

  useEffect(() => {
    saveState('apex_5125684013_outgoing_script', outgoingScript);
  }, [outgoingScript]);

  useEffect(() => {
    saveState('apex_5125684013_incoming_script', incomingScript);
  }, [incomingScript]);

  useEffect(() => {
    saveState(CALL_LOGS_STORAGE_KEY, callLogs);
    window.dispatchEvent(new CustomEvent(CALL_LOGS_UPDATED_EVENT, { detail: callLogs }));
  }, [callLogs]);

  useEffect(() => {
    saveState(MASTER_OVERRIDE_CONVERSATIONS_KEY, conversations);
  }, [conversations]);

  useEffect(() => {
    saveState('apex_5125684013_intercept_calls_active', interceptCallsActive);
  }, [interceptCallsActive]);

  useEffect(() => {
    saveState('apex_5125684013_intercept_texts_active', interceptTextsActive);
  }, [interceptTextsActive]);

  const dialTarget = dialTargetState;
  const triggerCallRef = useRef<(direction: 'outgoing' | 'incoming', targetNumber: string) => Promise<void>>(
    async () => {}
  );

  useEffect(() => {
    if (externalTrigger && externalTrigger.nonce > 0) {
      setDialTarget(externalTrigger.phoneNumber);
      triggerCallRef.current(externalTrigger.direction, externalTrigger.phoneNumber);
    }
  }, [externalTrigger]);

  // Listen for live incoming/receiving call events dispatched anywhere in the workspace
  useEffect(() => {
    const handleIncomingCallEvent = (event: Event) => {
      const custom = event as CustomEvent<{ phoneNumber?: string }>;
      const target = custom.detail?.phoneNumber || dialTarget || FORTRESS_PHONE_DISPLAY;
      triggerCallRef.current('incoming', target);
    };
    window.addEventListener('apex-incoming-call', handleIncomingCallEvent);
    const handleMasterShutdown = () => setCallLogs([]);
    const handleMasterOverrideSync = () => {
      const updated = loadSavedState<CallOverrideEvent[]>(CALL_LOGS_STORAGE_KEY, []);
      if (Array.isArray(updated)) {
        setCallLogs(updated);
      }
    };
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    window.addEventListener(MASTER_OVERRIDE_UPDATED_EVENT, handleMasterOverrideSync);
    return () => {
      window.removeEventListener('apex-incoming-call', handleIncomingCallEvent);
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
      window.removeEventListener(MASTER_OVERRIDE_UPDATED_EVENT, handleMasterOverrideSync);
    };
  }, [dialTarget]);

  const triggerCallWithVoiceOverride = async (direction: 'outgoing' | 'incoming', targetNumber: string) => {
    if (isTriggering) return;
    const isFortressLine = isFortressLine5125684013(targetNumber);

    setIsTriggering(true);
    setErrorMsg(null);
    setActiveBanner(
      formatOverrideStatusBanner({
        phase: 'engaging',
        direction,
        phoneNumber: targetNumber,
      })
    );

    if (isFortressLine) {
      dispatchFortressOverrideAlert({
        phoneNumber: targetNumber,
        direction,
        phase: 'engaging',
      });
    }

    try {
      const customAnnouncement = direction === 'incoming' ? incomingScript : outgoingScript;
      const res = await fetch('/api/voice-override/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction,
          phoneNumber: targetNumber,
          voice: selectedVoice,
          customAnnouncement: isFortressLine ? customAnnouncement : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice override failed.');
      }

      let audioSource: CallOverrideEvent['audioSource'] = 'Web Speech Synthesis';
      const voiceEnabled = shouldAutoVoiceOverride({
        direction,
        autoOverrideArmed,
        receiveAutoOverrideArmed,
      });

      if (voiceEnabled) {
        audioSource = await playVoiceOverrideAudio({
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
          announcementText: data.announcementText,
          audioRef,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }

      const scramblerPacket = (data.scramblerPacket as ScramblerPacket | null) || undefined;
      if (scramblerPacket) {
        setLatestScramblerPacket(scramblerPacket);
      }

      const event: CallOverrideEvent = {
        id: `call-${Date.now()}`,
        direction,
        line: data.line,
        timestamp: new Date().toLocaleTimeString(),
        createdAtIso: new Date().toISOString(),
        voice: selectedVoice,
        announcementText: data.announcementText,
        audioSource,
        cryptoEnvelope: data.cryptoEnvelope,
        scrambler: scramblerPacket,
      };

      setCallLogs((prev) => [event, ...prev.slice(0, 49)]);
      const scramblerTag = scramblerPacket
        ? ` + ${scramblerPacket.modeLabel.toUpperCase()} [E${scramblerPacket.epoch} ${scramblerPacket.locked ? 'LOCKED' : 'ATTACHED'}]`
        : '';
      setActiveBanner(
        `${formatOverrideStatusBanner({
          phase: 'verified',
          direction,
          phoneNumber: data.line,
          sessionKeyId: data.cryptoEnvelope.sessionKeyId,
        })}${scramblerTag}`
      );

      if (isFortressLine5125684013(data.line)) {
        dispatchFortressOverrideAlert({
          phoneNumber: data.line,
          direction,
          phase: 'verified',
          sessionKeyId: data.cryptoEnvelope.sessionKeyId,
        });
      }

      const signalChannelId = isFortressLine5125684013(data.line)
        ? 'fortress-512-568-4013'
        : 'quantum-512-527-4086';
      void sealChannelPayloadWithSignal({
        channelId: signalChannelId,
        channelName: isFortressLine5125684013(data.line)
          ? 'Fortress Primary Voice & Override'
          : 'Secondary AES-256 Direct Line',
        endpointLabel: data.line,
        plaintext: `[${direction.toUpperCase()} CALL OVERRIDE] ${data.announcementText}`,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to activate call override.');
      setActiveBanner(null);
    } finally {
      setIsTriggering(false);
      setIsRingingIncoming(false);
    }
  };

  const handleMasterOverrideWithVoiceConfirm = async (
    payload: MasterVoiceOverrideConfirmPayload
  ) => {
    if (isTriggering || isRingingIncoming) return;
    setIsTriggering(true);
    setErrorMsg(null);
    setActiveBanner(
      `EXECUTING MASTER OVERRIDE WITH VOICE + BIOMETRIC CONFIRMATION ON ${dialTarget || FORTRESS_PHONE_DISPLAY}...`
    );

    dispatchFortressOverrideAlert({
      phoneNumber: dialTarget || FORTRESS_PHONE_DISPLAY,
      direction: 'incoming',
      phase: 'engaging',
      message: 'Master Override + Voice + Fingerprint + Facial engaging',
    });

    try {
      const res = await fetch('/api/master-override/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneLine: dialTarget || FORTRESS_PHONE_DISPLAY,
          scope: 'phone-call-conversation',
          requireVoiceConfirmation: true,
          requireBiometricConfirmation: true,
          biometricAttestation: payload.biometricAttestation,
          voicePhrase: payload.voicePhrase,
          voice: payload.selectedVoice,
          directive:
            payload.directive.trim() ||
            `Voice + Biometric confirmed Master Override during live call on ${dialTarget || FORTRESS_PHONE_DISPLAY}.`,
          interceptedConversations: [
            {
              id: 'conv-call-5125684013',
              channel: 'phone-call',
              participant: `Live Call Bridge · ${dialTarget || FORTRESS_PHONE_DISPLAY}`,
              previousSummary: 'Active call intercepted from Voice Override Panel',
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.overrideEvent) {
        throw new Error(data?.error || 'Master Override voice & biometric confirmation failed.');
      }

      const ev = data.overrideEvent as MasterOverrideEvent;
      const audioSource = await playVoiceOverrideAudio({
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        announcementText: ev.spokenConfirmationText,
        audioRef,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });

      const callLogEntry: CallOverrideEvent = {
        id: `call-movr-${Date.now()}`,
        direction: 'incoming',
        line: ev.phoneLine,
        timestamp: new Date().toLocaleTimeString(),
        createdAtIso: ev.timestamp,
        voice: payload.selectedVoice,
        announcementText: ev.spokenConfirmationText,
        audioSource,
        cryptoEnvelope: data.cryptoEnvelope,
      };
      setCallLogs((prev) => [callLogEntry, ...prev.slice(0, 49)]);

      const existingOverrides = loadSavedState<MasterOverrideEvent[]>(
        MASTER_OVERRIDE_LOGS_STORAGE_KEY,
        []
      );
      saveState(MASTER_OVERRIDE_LOGS_STORAGE_KEY, [
        { ...ev, audioSource },
        ...(Array.isArray(existingOverrides) ? existingOverrides : []),
      ].slice(0, 80));

      setActiveBanner(
        `MASTER OVERRIDE ${ev.id} CONFIRMED WITH VOICE + FINGERPRINT + FACIAL VERIFICATION [${ev.sessionKeyId}]`
      );
      dispatchFortressOverrideAlert({
        phoneNumber: ev.phoneLine,
        direction: 'incoming',
        phase: 'verified',
        sessionKeyId: ev.sessionKeyId,
      });
      window.dispatchEvent(new CustomEvent(MASTER_OVERRIDE_UPDATED_EVENT));
      setIsMasterOverrideModalOpen(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to execute Master Override.');
      setActiveBanner(null);
    } finally {
      setIsTriggering(false);
    }
  };

  const handleSimulateIncomingAutoAnswer = () => {
    if (isTriggering || isRingingIncoming) return;
    setIsRingingIncoming(true);
    setErrorMsg(null);
    setActiveBanner(`INCOMING RING DETECTED ON ${dialTarget} — AUTO-OVERRIDE ENGAGING IN PROGRESS...`);
    dispatchFortressOverrideAlert({
      phoneNumber: dialTarget,
      direction: 'incoming',
      phase: 'ringing',
      message: 'Incoming ring detected — auto-override arming',
    });
    setTimeout(() => {
      triggerCallRef.current('incoming', dialTarget);
    }, 650);
  };

  triggerCallRef.current = triggerCallWithVoiceOverride;

  const isFlashingHere =
    alertFlashEnabled && isFortressLine5125684013(dialTarget) && (isTriggering || isRingingIncoming);

  return (
    <div
      className={`bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white rounded-3xl border-2 p-6 sm:p-8 shadow-2xl space-y-6 font-mono transition-all ${
        isFlashingHere
          ? isRingingIncoming
            ? 'border-amber-400 ring-4 ring-amber-400/80 shadow-amber-500/30'
            : 'border-emerald-400 ring-4 ring-emerald-400/80 shadow-emerald-500/30'
          : 'border-emerald-500/50'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex items-center space-x-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>FORTRESS LINE 512-568-4013 • MAX CRYPTO STACK</span>
            </span>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40 flex items-center space-x-1.5">
              <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? 'animate-bounce text-amber-300' : ''}`} />
              <span>{autoOverrideArmed ? 'OUTGOING VOICE OVERRIDE: ARMED' : 'OUTGOING VOICE OVERRIDE: PAUSED'}</span>
            </span>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/40 flex items-center space-x-1.5">
              <PhoneIncoming className={`w-3.5 h-3.5 ${isRingingIncoming ? 'animate-bounce text-indigo-300' : ''}`} />
              <span>
                {receiveAutoOverrideArmed
                  ? 'RECEIVING CALLS AUTO + VOICE OVERRIDE: ARMED'
                  : 'RECEIVING CALLS AUTO OVERRIDE: PAUSED'}
              </span>
            </span>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-200 border border-rose-400/40 flex items-center space-x-1.5">
              <Bell className={`w-3.5 h-3.5 ${isFlashingHere ? 'animate-bounce text-amber-300' : ''}`} />
              <span>{alertFlashEnabled ? 'AUDIO/VISUAL FLASHES: ARMED' : 'AUDIO/VISUAL FLASHES: MUTED'}</span>
            </span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-serif font-bold text-white">
            512-568-4013 Automatic Override Voice &amp; Quantum Shield
          </h3>
          <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
            Secured with <strong className="text-emerald-300">PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512</strong>. Both calling and receiving incoming calls automatically trigger the live Auto Override + Voice Override announcement and rotate a post-quantum session key.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoOverrideArmed(!autoOverrideArmed)}
            className={`px-4 py-2.5 rounded-2xl font-bold text-xs transition-all border shrink-0 cursor-pointer ${
              autoOverrideArmed
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/50 shadow-lg shadow-emerald-600/30'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-600'
            }`}
          >
            {autoOverrideArmed ? 'Auto Voice Override: ON' : 'Auto Voice Override: OFF'}
          </button>

          <button
            type="button"
            onClick={() => setReceiveAutoOverrideArmed(!receiveAutoOverrideArmed)}
            className={`px-4 py-2.5 rounded-2xl font-bold text-xs transition-all border shrink-0 cursor-pointer ${
              receiveAutoOverrideArmed
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400/50 shadow-lg shadow-indigo-600/30'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-600'
            }`}
          >
            {receiveAutoOverrideArmed ? 'Receive Auto + Voice: ON' : 'Receive Auto + Voice: OFF'}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !alertFlashEnabled;
              saveState(ALERT_FLASH_ENABLED_KEY, next);
              setAlertFlashEnabled(next);
            }}
            className={`px-4 py-2.5 rounded-2xl font-bold text-xs transition-all border shrink-0 cursor-pointer flex items-center gap-1.5 ${
              alertFlashEnabled
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-600'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{alertFlashEnabled ? 'Audio/Visual Flashes: ON' : 'Audio/Visual Flashes: OFF'}</span>
          </button>
        </div>
      </div>

      {/* Cryptographic Suite Specs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-4 rounded-2xl bg-white/5 border border-emerald-500/30 space-y-1">
          <div className="text-[10px] text-slate-400 uppercase">Primary Protected Line</div>
          <div className="text-base font-bold text-emerald-300">512-568-4013</div>
          <div className="text-[10px] text-emerald-400">Highest Encryption Tier</div>
        </div>
        <div className="p-4 rounded-2xl bg-white/5 border border-indigo-500/30 space-y-1">
          <div className="text-[10px] text-slate-400 uppercase">Nested Cipher Layers</div>
          <div className="text-xs font-bold text-indigo-300">AES-256-GCM + ChaCha20</div>
          <div className="text-[10px] text-slate-400">Dual-Layer Authenticated</div>
        </div>
        <div className="p-4 rounded-2xl bg-white/5 border border-cyan-500/30 space-y-1">
          <div className="text-[10px] text-slate-400 uppercase">Post-Quantum &amp; MAC</div>
          <div className="text-xs font-bold text-cyan-300">ML-KEM-1024 + HMAC-SHA512</div>
          <div className="text-[10px] text-slate-400">Zero-Trust Key Rotation</div>
        </div>
        <div className="p-4 rounded-2xl bg-white/5 border border-amber-500/30 space-y-1">
          <div className="text-[10px] text-slate-400 uppercase">Voice Override Engine</div>
          <div className="text-xs font-bold text-amber-300">Gemini 3.8 TTS ({selectedVoice})</div>
          <div className="text-[10px] text-slate-400">Calling + Receiving Auto-Trigger</div>
        </div>
      </div>

      {/* Attached, Merged & Locked Scrambler Technique for 512-568-4013 */}
      <ScramblerControlCard
        latestCallPacket={latestScramblerPacket}
        defaultTestText={outgoingScript}
      />

      {/* Call Trigger Controls & Dialer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-4">
          <div className="text-xs font-bold text-emerald-300 flex items-center space-x-2">
            <Radio className="w-4 h-4 animate-pulse" />
            <span>Trigger Outgoing or Receiving Call Auto + Voice Override</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              aria-label="Target phone line for voice override"
              value={dialTarget}
              onChange={(e) => setDialTarget(e.target.value)}
              placeholder={FORTRESS_PHONE_DISPLAY}
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <select
              aria-label="Select override voice"
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value as any)}
              className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-amber-300 text-xs outline-none"
            >
              <option value="Fenrir">Voice: Fenrir (Command)</option>
              <option value="Charon">Voice: Charon (Deep)</option>
              <option value="Kore">Voice: Kore (Clear)</option>
              <option value="Puck">Voice: Puck</option>
              <option value="Zephyr">Voice: Zephyr</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => triggerCallWithVoiceOverride('outgoing', dialTarget)}
              disabled={isTriggering || isRingingIncoming}
              className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {isTriggering ? <RefreshCw className="w-4 h-4 animate-spin" /> : <PhoneCall className="w-4 h-4" />}
              <span>Call {dialTarget} (Auto + Voice Override)</span>
            </button>

            <button
              type="button"
              onClick={() => triggerCallWithVoiceOverride('incoming', dialTarget)}
              disabled={isTriggering || isRingingIncoming}
              className="px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {isTriggering ? <RefreshCw className="w-4 h-4 animate-spin" /> : <PhoneIncoming className="w-4 h-4" />}
              <span>Receive Call from {dialTarget} (Auto + Voice Override)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSimulateIncomingAutoAnswer}
            disabled={isTriggering || isRingingIncoming}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-xs font-bold flex items-center justify-center space-x-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <PhoneIncoming className={`w-4 h-4 text-amber-300 ${isRingingIncoming ? 'animate-bounce' : ''}`} />
            <span>
              {isRingingIncoming
                ? `Incoming Ring Detected on ${dialTarget} — Auto-Overriding...`
                : `Simulate Incoming Ring on ${dialTarget} (Auto-Answer + Voice Override)`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsMasterOverrideModalOpen(true)}
            disabled={isTriggering || isRingingIncoming}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center space-x-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-slate-950" />
            <span>Master Override 512-568-4013 + Voice Confirmation</span>
          </button>

          <a
            href="tel:5125684013"
            onClick={() => {
              if (autoOverrideArmed) {
                triggerCallWithVoiceOverride('outgoing', '512-568-4013');
              }
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-cyan-300 text-xs font-bold flex items-center justify-center space-x-2 transition-all"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Launch Native Device Dialer (tel:512-568-4013) + Override Voice</span>
          </a>

          {activeBanner && (
            <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{activeBanner}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Override Voice Scripts */}
        <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-3">
          <div className="text-xs font-bold text-amber-300 flex items-center space-x-2">
            <Sliders className="w-4 h-4" />
            <span>Automatic Override Voice Announcements</span>
          </div>
          <div className="space-y-1">
            <label htmlFor="override-outgoing-script" className="text-[10px] text-slate-400 uppercase">
              When Calling 512-568-4013 (Outgoing Auto + Voice Override)
            </label>
            <textarea
              id="override-outgoing-script"
              rows={3}
              value={outgoingScript}
              onChange={(e) => setOutgoingScript(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-xs outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="override-incoming-script" className="text-[10px] text-slate-400 uppercase">
              When Receiving Call from 512-568-4013 (Incoming Auto + Voice Override)
            </label>
            <textarea
              id="override-incoming-script"
              rows={3}
              value={incomingScript}
              onChange={(e) => setIncomingScript(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-xs outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
        </div>
      </div>

      {/* Ongoing Phone Calls & Text Threads Interception Manager */}
      <div className="p-6 rounded-3xl bg-black/60 border border-indigo-500/40 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-base text-white flex items-center space-x-2">
              <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
              <span>Ongoing Phone Calls &amp; Text Threads Interception Manager</span>
            </h4>
            <p className="text-xs text-slate-300 mt-0.5">
              Sovereign control for 512-568-4013: Arm and activate real-time interception on ongoing call bridges and active text threads.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInterceptCallsActive(!interceptCallsActive)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                interceptCallsActive
                  ? 'bg-emerald-600 text-white border-emerald-400/50 shadow-md'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              Intercept Calls: {interceptCallsActive ? 'ARMED' : 'PAUSED'}
            </button>
            <button
              type="button"
              onClick={() => setInterceptTextsActive(!interceptTextsActive)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                interceptTextsActive
                  ? 'bg-cyan-600 text-white border-cyan-400/50 shadow-md'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              Intercept Texts: {interceptTextsActive ? 'ARMED' : 'PAUSED'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {conversations.map((conv) => {
            const isCall = conv.channel === 'phone-call';
            const isArmed = isCall ? interceptCallsActive : interceptTextsActive;
            const isOverridden = conv.status === 'overridden';
            return (
              <div
                key={conv.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 ${
                  isOverridden
                    ? 'bg-amber-950/20 border-amber-500/40 text-amber-200'
                    : isArmed
                    ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-200'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-white">
                      {isCall ? 'Ongoing Phone Call' : 'Active Text Thread'}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isOverridden ? 'bg-amber-500/20 text-amber-300' : isArmed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                      {isOverridden ? 'OVERRIDDEN & SEIZED' : isArmed ? 'LIVE INTERCEPTION ARMED' : 'STANDBY'}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-100">{conv.participant}</div>
                  <p className="text-[11px] text-slate-300 font-mono leading-relaxed">{conv.lastActivityText}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                  <span className="text-[10px] text-slate-400">Line: {conv.phoneLine}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const channelsToSeize = [conv.channel];
                      const result = applyConversationMasterOverride(conversations, channelsToSeize, {
                        overrideId: `MO-SEIZE-${Date.now().toString().slice(-4)}`,
                        directive: `Master override seized ${conv.channel} on 512-568-4013 with sovereign voice authorization.`,
                        timestamp: new Date().toLocaleTimeString(),
                      });
                      setConversations(result.updatedConversations);
                      saveState(MASTER_OVERRIDE_CONVERSATIONS_KEY, result.updatedConversations);
                      setActiveBanner(`Successfully seized and intercepted ${conv.channel} on ${conv.phoneLine}!`);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] shadow-md transition-all cursor-pointer"
                  >
                    Execute Seizure &amp; Intercept
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive 512-568-4013 Call & Voice Override Log Viewer */}
      <CallOverrideLogViewer
        logs={callLogs}
        onLogsChange={setCallLogs}
        onTriggerCall={triggerCallWithVoiceOverride}
        isTriggeringExternal={isTriggering}
      />

      <MasterVoiceOverrideModal
        isOpen={isMasterOverrideModalOpen}
        onClose={() => setIsMasterOverrideModalOpen(false)}
        phoneLine={dialTarget || FORTRESS_PHONE_DISPLAY}
        scope="phone-call-conversation"
        scopeLabel="Master Voice Override · Fingerprint & Facial Gate"
        initialVoicePhrase={DEFAULT_VOICE_CONFIRMATION_PHRASE}
        initialVoice={selectedVoice}
        initialDirective={`Voice + Biometric confirmed Master Override on ${dialTarget || FORTRESS_PHONE_DISPLAY}.`}
        requireVoiceConfirmation={true}
        requireBiometricConfirmation={true}
        isSubmitting={isTriggering}
        externalError={errorMsg}
        onConfirmOverride={handleMasterOverrideWithVoiceConfirm}
      />
    </div>
  );
};
