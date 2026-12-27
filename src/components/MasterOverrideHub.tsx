import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UploadCloud,
  Volume2,
} from 'lucide-react';
import { loadSavedState, saveEntireBuildToVault, saveState } from '../utils/buildPersistence';
import { dispatchFortressOverrideAlert } from '../utils/alertAudio';
import { playVoiceOverrideAudio } from '../utils/voicePlayback';
import {
  CALL_LOGS_STORAGE_KEY,
  CALL_LOGS_UPDATED_EVENT,
  FORTRESS_PHONE_DISPLAY,
  type CallOverrideEvent,
} from '../utils/voiceOverride';
import {
  MASTER_SHUTDOWN_UPDATED_EVENT,
  SECURE_COMMS_MESSAGES_KEY,
} from '../utils/masterShutdown';
import {
  DEFAULT_VOICE_CONFIRMATION_PHRASE,
  MASTER_OVERRIDE_CONVERSATIONS_KEY,
  MASTER_OVERRIDE_LOGS_STORAGE_KEY,
  MASTER_OVERRIDE_STORAGE_KEY,
  MASTER_OVERRIDE_UPDATED_EVENT,
  applyConversationMasterOverride,
  createDefaultConversations,
  createInitialMasterOverrideState,
  detectActiveConversations,
  verifyVoiceConfirmationPhrase,
  type ActiveConversationSession,
  type ConversationChannel,
  type MasterOverrideControlState,
  type MasterOverrideEvent,
  type MasterOverrideTriggerScope,
} from '../utils/masterOverride';
import {
  MasterVoiceOverrideModal,
  type MasterVoiceOverrideConfirmPayload,
} from './MasterVoiceOverrideModal';

export const MasterOverrideHub: React.FC = () => {
  const [controlState, setControlState] = useState<MasterOverrideControlState>(() => {
    const saved = loadSavedState<MasterOverrideControlState | null>(
      MASTER_OVERRIDE_STORAGE_KEY,
      null
    );
    return saved && typeof saved.armed === 'boolean'
      ? {
          ...createInitialMasterOverrideState(),
          ...saved,
          requireBiometricConfirmation:
            typeof saved.requireBiometricConfirmation === 'boolean'
              ? saved.requireBiometricConfirmation
              : true,
        }
      : createInitialMasterOverrideState();
  });

  const [conversations, setConversations] = useState<ActiveConversationSession[]>(() => {
    const saved = loadSavedState<ActiveConversationSession[]>(
      MASTER_OVERRIDE_CONVERSATIONS_KEY,
      []
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : createDefaultConversations();
  });

  const [overrideLogs, setOverrideLogs] = useState<MasterOverrideEvent[]>(() => {
    const saved = loadSavedState<MasterOverrideEvent[]>(MASTER_OVERRIDE_LOGS_STORAGE_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [voicePhrase, setVoicePhrase] = useState<string>(DEFAULT_VOICE_CONFIRMATION_PHRASE);
  const [directiveInput, setDirectiveInput] = useState<string>(
    'Sovereign Master Override active on 512-568-4013. Take command authority across active voice call and text messaging threads with maximum encryption.'
  );
  const [conversationInput, setConversationInput] = useState<string>('');
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSavingBuild, setIsSavingBuild] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [modalRequest, setModalRequest] = useState<{
    targetChannels: ConversationChannel[];
    scope: MasterOverrideTriggerScope;
    scopeLabel: string;
  } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    saveState(MASTER_OVERRIDE_STORAGE_KEY, controlState);
  }, [controlState]);

  useEffect(() => {
    saveState(MASTER_OVERRIDE_CONVERSATIONS_KEY, conversations);
  }, [conversations]);

  useEffect(() => {
    saveState(MASTER_OVERRIDE_LOGS_STORAGE_KEY, overrideLogs);
  }, [overrideLogs]);

  // Listen for Master Shutdown or external Master Override updates
  useEffect(() => {
    const syncFromStorage = () => {
      const latestLogs = loadSavedState<MasterOverrideEvent[]>(
        MASTER_OVERRIDE_LOGS_STORAGE_KEY,
        []
      );
      const latestConvs = loadSavedState<ActiveConversationSession[]>(
        MASTER_OVERRIDE_CONVERSATIONS_KEY,
        []
      );
      const latestState = loadSavedState<MasterOverrideControlState | null>(
        MASTER_OVERRIDE_STORAGE_KEY,
        null
      );
      if (Array.isArray(latestLogs)) setOverrideLogs(latestLogs);
      if (Array.isArray(latestConvs) && latestConvs.length > 0) setConversations(latestConvs);
      if (latestState && typeof latestState.armed === 'boolean') setControlState(latestState);
    };

    const handleMasterShutdown = () => {
      setOverrideLogs([]);
      setConversations(createDefaultConversations());
      setControlState(createInitialMasterOverrideState());
      setStatusNotice(
        'Master Shutdown executed: Master Override audit logs wiped and conversations restored to baseline.'
      );
    };

    window.addEventListener(MASTER_OVERRIDE_UPDATED_EVENT, syncFromStorage);
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    return () => {
      window.removeEventListener(MASTER_OVERRIDE_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current && typeof recognitionRef.current.stop === 'function') {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const voiceVerification = useMemo(
    () => verifyVoiceConfirmationPhrase(voicePhrase),
    [voicePhrase]
  );

  const conversationSummary = useMemo(
    () => detectActiveConversations(conversations),
    [conversations]
  );

  const handleToggleMicListening = () => {
    if (isListeningMic && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListeningMic(false);
      return;
    }

    const win = window as any;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorNotice(
        'Live browser microphone speech recognition is unavailable here. Type or use the preset confirmation phrase below.'
      );
      return;
    }

    try {
      setErrorNotice(null);
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListeningMic(true);
      recognition.onend = () => setIsListeningMic(false);
      recognition.onerror = (evt: any) => {
        setIsListeningMic(false);
        setErrorNotice(
          `Microphone capture paused (${evt?.error || 'permission required'}). You may type or confirm using the phrase input.`
        );
      };
      recognition.onresult = (evt: any) => {
        const transcript = evt?.results?.[0]?.[0]?.transcript;
        if (typeof transcript === 'string' && transcript.trim()) {
          setVoicePhrase(transcript.trim());
          setStatusNotice(`Captured spoken voice confirmation: "${transcript.trim()}".`);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListeningMic(false);
      setErrorNotice(
        'Unable to access microphone speech capture. Enter or select the voice confirmation phrase manually.'
      );
    }
  };

  const openOverrideConfirmationModal = useCallback(
    (options?: {
      targetChannels?: ConversationChannel[];
      explicitScope?: MasterOverrideTriggerScope;
    }) => {
      if (isExecuting) return;

      if (!controlState.armed) {
        setErrorNotice('Master Override is currently paused. Arm Master Override before executing.');
        return;
      }

      const targetChannels: ConversationChannel[] = options?.targetChannels
        ? options.targetChannels
        : [
            ...(controlState.autoInterceptActiveCalls ? (['phone-call'] as const) : []),
            ...(controlState.autoInterceptActiveTexts ? (['text-messaging'] as const) : []),
          ];

      const effectiveScope: MasterOverrideTriggerScope =
        options?.explicitScope ||
        (targetChannels.includes('phone-call') &&
        targetChannels.includes('text-messaging') &&
        conversationSummary.liveCalls.length > 0 &&
        conversationSummary.liveTexts.length > 0
          ? 'dual-conversation'
          : targetChannels.includes('phone-call') && conversationSummary.liveCalls.length > 0
          ? 'phone-call-conversation'
          : targetChannels.includes('text-messaging') &&
            conversationSummary.liveTexts.length > 0
          ? 'text-messaging-conversation'
          : controlState.requireVoiceConfirmation
          ? 'voice-confirmation'
          : 'line-512-568-4013');

      const scopeLabel =
        effectiveScope === 'dual-conversation'
          ? 'Active Call + Text Conversations'
          : effectiveScope === 'phone-call-conversation'
          ? 'Active Phone Call Conversation'
          : effectiveScope === 'text-messaging-conversation'
          ? 'Active Text Messaging Thread'
          : 'Master Voice Override';

      setErrorNotice(null);
      setModalRequest({
        targetChannels,
        scope: effectiveScope,
        scopeLabel,
      });
    },
    [
      controlState.armed,
      controlState.autoInterceptActiveCalls,
      controlState.autoInterceptActiveTexts,
      controlState.requireVoiceConfirmation,
      conversationSummary.liveCalls.length,
      conversationSummary.liveTexts.length,
      isExecuting,
    ]
  );

  const handleConfirmMasterOverride = useCallback(
    async (payload: MasterVoiceOverrideConfirmPayload) => {
      if (isExecuting || !modalRequest) return;

      const { targetChannels, scope: effectiveScope } = modalRequest;
      const previewCandidates = conversations.filter(
        (c) => targetChannels.includes(c.channel) && c.status === 'live'
      );

      setIsExecuting(true);
      setErrorNotice(null);
      setStatusNotice(null);

      dispatchFortressOverrideAlert({
        phoneNumber: FORTRESS_PHONE_DISPLAY,
        direction: 'incoming',
        phase: 'engaging',
        message: 'Master Override engaging with voice & biometric confirmation',
      });

      try {
        const res = await fetch('/api/master-override/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneLine: FORTRESS_PHONE_DISPLAY,
            scope: effectiveScope,
            requireVoiceConfirmation: controlState.requireVoiceConfirmation,
            requireBiometricConfirmation: controlState.requireBiometricConfirmation,
            biometricAttestation: payload.biometricAttestation,
            voicePhrase: payload.voicePhrase,
            voice: payload.selectedVoice,
            directive: payload.directive.trim() || directiveInput.trim(),
            interceptedConversations: previewCandidates.map((c) => ({
              id: c.id,
              channel: c.channel,
              participant: c.participant,
              previousSummary: c.lastActivityText,
            })),
          }),
        });

        const data = await res.json();
        if (!res.ok || !data?.overrideEvent) {
          throw new Error(data?.error || 'Master Override execution failed.');
        }

        setVoicePhrase(payload.voicePhrase);
        setDirectiveInput(payload.directive.trim() || directiveInput);

        const serverEvent = data.overrideEvent as MasterOverrideEvent;

        const targetChannelsCopy = targetChannels;
        // Play Voice Confirmation audio
        let spokenSource = serverEvent.audioSource;
        if (controlState.requireVoiceConfirmation) {
          spokenSource = await playVoiceOverrideAudio({
            audioBase64: data.audioBase64,
            mimeType: data.mimeType || 'audio/wav',
            announcementText: serverEvent.spokenConfirmationText,
            audioRef,
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
          });
        }

        const finalizedEvent: MasterOverrideEvent = {
          ...serverEvent,
          audioSource: spokenSource,
        };

        // Transition overridden conversations cleanly
        const { updatedConversations, intercepted } = applyConversationMasterOverride(
          conversations,
          targetChannelsCopy,
          {
            overrideId: finalizedEvent.id,
            directive: finalizedEvent.directiveInjected,
            timestamp: finalizedEvent.timestamp,
          }
        );

        setConversations(updatedConversations);
        saveState(MASTER_OVERRIDE_CONVERSATIONS_KEY, updatedConversations);

        const nextLogs = [finalizedEvent, ...overrideLogs].slice(0, 80);
        setOverrideLogs(nextLogs);
        saveState(MASTER_OVERRIDE_LOGS_STORAGE_KEY, nextLogs);

        const nextControl: MasterOverrideControlState = {
          ...controlState,
          selectedVoice: payload.selectedVoice,
          lastOverrideAt: finalizedEvent.timestamp,
          totalOverrides: controlState.totalOverrides + 1,
        };
        setControlState(nextControl);
        saveState(MASTER_OVERRIDE_STORAGE_KEY, nextControl);

        // Mirror phone call override to CallOverrideLogViewer storage
        if (targetChannelsCopy.includes('phone-call') && data.cryptoEnvelope) {
          const existingCalls = loadSavedState<CallOverrideEvent[]>(CALL_LOGS_STORAGE_KEY, []);
          const callLogEntry: CallOverrideEvent = {
            id: `call-movr-${Date.now()}`,
            direction: 'incoming',
            line: FORTRESS_PHONE_DISPLAY,
            timestamp: new Date().toLocaleTimeString(),
            createdAtIso: finalizedEvent.timestamp,
            voice: payload.selectedVoice,
            announcementText: finalizedEvent.spokenConfirmationText,
            audioSource: spokenSource,
            cryptoEnvelope: data.cryptoEnvelope,
          };
          const mergedCalls = [
            callLogEntry,
            ...(Array.isArray(existingCalls) ? existingCalls : []),
          ].slice(0, 50);
          saveState(CALL_LOGS_STORAGE_KEY, mergedCalls);
          window.dispatchEvent(new CustomEvent(CALL_LOGS_UPDATED_EVENT, { detail: mergedCalls }));
        }

        // Mirror text messaging override to SecureCommsHub message feed
        if (targetChannelsCopy.includes('text-messaging')) {
          const existingComms = loadSavedState<any[]>(SECURE_COMMS_MESSAGES_KEY, []);
          const smsOverrideEntry = {
            id: `com-movr-${Date.now()}`,
            sender: 'MASTER OVERRIDE · 512-568-4013',
            line: `${FORTRESS_PHONE_DISPLAY} (Voice + Biometrics Verified · Signal #${finalizedEvent.signalMessageNumber})`,
            text: `[MASTER OVERRIDE ${finalizedEvent.id} · ACTIVE SMS THREAD]: ${finalizedEvent.directiveInjected}`,
            time: new Date().toLocaleTimeString(),
            clearance: 'OMEGA MAX',
          };
          saveState(
            SECURE_COMMS_MESSAGES_KEY,
            [smsOverrideEntry, ...(Array.isArray(existingComms) ? existingComms : [])].slice(0, 80)
          );
        }

        dispatchFortressOverrideAlert({
          phoneNumber: FORTRESS_PHONE_DISPLAY,
          direction: 'incoming',
          phase: 'verified',
          sessionKeyId: finalizedEvent.sessionKeyId,
          message: `Master Override ${finalizedEvent.id} verified (Voice + Fingerprint + Facial)`,
        });

        window.dispatchEvent(new CustomEvent(MASTER_OVERRIDE_UPDATED_EVENT));

        const channelNote =
          intercepted.length > 0
            ? `overrode ${intercepted.length} active conversation${
                intercepted.length === 1 ? '' : 's'
              } (${intercepted.map((i) => (i.channel === 'phone-call' ? 'Phone Call' : 'Text Thread')).join(' + ')})`
            : `locked command authority on ${FORTRESS_PHONE_DISPLAY}`;

        setStatusNotice(
          `Master Override ${finalizedEvent.id} confirmed with Voice, Fingerprint & Facial verification — ${channelNote} (${finalizedEvent.sessionKeyId}).`
        );
        setModalRequest(null);
      } catch (err: any) {
        setErrorNotice(err?.message || 'Unable to execute Master Override.');
      } finally {
        setIsExecuting(false);
      }
    },
    [controlState, conversations, directiveInput, isExecuting, modalRequest, overrideLogs]
  );

  const handleOpenOrUpdateConversation = (channel: ConversationChannel) => {
    const trimmed = conversationInput.trim();
    const nowIso = new Date().toISOString();
    const defaultText =
      channel === 'phone-call'
        ? `Live incoming/outgoing voice call conversation active on ${FORTRESS_PHONE_DISPLAY}.`
        : `Live SMS text message exchange active on ${FORTRESS_PHONE_DISPLAY}.`;
    const nextMessage = trimmed || defaultText;

    setConversations((prev) => {
      const targetId =
        channel === 'phone-call' ? 'conv-call-5125684013' : 'conv-sms-5125684013';
      const exists = prev.some((c) => c.id === targetId);
      if (!exists) {
        return [
          {
            id: targetId,
            channel,
            phoneLine: FORTRESS_PHONE_DISPLAY,
            participant:
              channel === 'phone-call'
                ? 'Encrypted Voice Bridge · 512-568-4013'
                : 'Encrypted SMS Thread · 512-568-4013',
            status: 'live',
            startedAt: nowIso,
            lastActivityText: nextMessage,
            messageCount: 1,
          },
          ...prev,
        ];
      }
      return prev.map((c) =>
        c.id === targetId
          ? {
              ...c,
              status: 'live',
              lastActivityText: nextMessage,
              messageCount: c.messageCount + 1,
            }
          : c
      );
    });

    if (trimmed) setConversationInput('');
    setStatusNotice(
      channel === 'phone-call'
        ? `Live phone call conversation armed on ${FORTRESS_PHONE_DISPLAY} — ready for Master Override.`
        : `Live text messaging conversation updated on ${FORTRESS_PHONE_DISPLAY} — ready for Master Override.`
    );
  };

  const handleSaveBuild = async () => {
    setIsSavingBuild(true);
    setErrorNotice(null);
    try {
      const saved = await saveEntireBuildToVault();
      setStatusNotice(
        `Saved ${saved.keyCount} records including Master Override logs (${saved.sha256.slice(0, 12)}).`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Failed to save build snapshot.');
    } finally {
      setIsSavingBuild(false);
    }
  };

  const primaryCall = conversations.find((c) => c.channel === 'phone-call');
  const primaryText = conversations.find((c) => c.channel === 'text-messaging');

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header Panel */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-emerald-400 font-semibold">Line {FORTRESS_PHONE_DISPLAY}</span>
            <span>·</span>
            <span>Voice Confirmation Required</span>
            <span>·</span>
            <span>Active Call &amp; Text Interception</span>
            <span>·</span>
            <span>EIN 43-3387304</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight text-white">
            512-568-4013 Master Override &amp; Voice Confirmation
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Executes verified voice-confirmed Master Override across{' '}
            <span className="text-slate-200 font-mono">{FORTRESS_PHONE_DISPLAY}</span> and
            immediately takes command whenever a live phone call or text messaging conversation is
            in progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => openOverrideConfirmationModal()}
            disabled={isExecuting}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center space-x-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isExecuting ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>
              {isExecuting ? 'Confirming Override...' : 'Execute Master Override'}
            </span>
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
        <div className="bg-rose-950/60 border border-rose-700/60 text-rose-200 rounded-xl px-4 py-3 text-xs font-mono flex items-center space-x-2">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5">
          <div className="text-xs text-slate-400">Protected Command Line</div>
          <div className="text-2xl font-mono font-bold text-emerald-400 tabular-nums">
            {FORTRESS_PHONE_DISPLAY}
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            {controlState.armed ? 'Master Override Armed' : 'Master Override Paused'}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5">
          <div className="text-xs text-slate-400">Phone Call Conversation</div>
          <div
            className={`text-xl font-mono font-bold ${
              primaryCall?.status === 'overridden'
                ? 'text-amber-300'
                : primaryCall?.status === 'live'
                ? 'text-cyan-400'
                : 'text-slate-400'
            }`}
          >
            {primaryCall?.status === 'overridden'
              ? 'Master Overridden'
              : primaryCall?.status === 'live'
              ? 'Live Call Active'
              : 'Standby'}
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate">
            {primaryCall?.participant || 'No call bridge registered'}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5">
          <div className="text-xs text-slate-400">Text Messaging Thread</div>
          <div
            className={`text-xl font-mono font-bold ${
              primaryText?.status === 'overridden'
                ? 'text-amber-300'
                : primaryText?.status === 'live'
                ? 'text-cyan-400'
                : 'text-slate-400'
            }`}
          >
            {primaryText?.status === 'overridden'
              ? 'Master Overridden'
              : primaryText?.status === 'live'
              ? 'Live Text Active'
              : 'Standby'}
          </div>
          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
            {primaryText ? `${primaryText.messageCount} messages in thread` : 'No text thread'}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5 min-w-0">
          <div className="text-xs text-slate-400">Verified Master Overrides</div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            {controlState.totalOverrides}
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
            {overrideLogs[0]?.sessionKeyId || 'Awaiting override execution'}
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Voice Confirmation & Override Controls */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Volume2 className={`w-4 h-4 ${isSpeaking ? 'text-amber-400' : 'text-emerald-400'}`} />
              <h3 className="text-base font-semibold text-white">
                Voice Confirmation &amp; Override Guards
              </h3>
            </div>
            <span className="text-xs font-mono text-emerald-400">
              {voiceVerification.verified ? 'VOICE VERIFIED' : 'AWAITING PHRASE'}
            </span>
          </div>

          {/* Toggle Matrix */}
          <div className="space-y-2.5">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">Master Override Armed</div>
                <div className="text-[11px] text-slate-400">
                  Authorizes instant override control over {FORTRESS_PHONE_DISPLAY}.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={controlState.armed}
                aria-label="Toggle Master Override Armed"
                onClick={() =>
                  setControlState((prev) => ({ ...prev, armed: !prev.armed }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  controlState.armed
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {controlState.armed ? 'Armed' : 'Paused'}
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">Require Voice Confirmation</div>
                <div className="text-[11px] text-slate-400">
                  Verifies authorization phrase &amp; plays spoken confirmation audio.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={controlState.requireVoiceConfirmation}
                aria-label="Toggle Require Voice Confirmation"
                onClick={() =>
                  setControlState((prev) => ({
                    ...prev,
                    requireVoiceConfirmation: !prev.requireVoiceConfirmation,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  controlState.requireVoiceConfirmation
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {controlState.requireVoiceConfirmation ? 'Required' : 'Bypassed'}
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">
                  Require Fingerprint &amp; Facial Recognition
                </div>
                <div className="text-[11px] text-slate-400">
                  Enforces biometric fingerprint &amp; face match before Master Override executes.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={controlState.requireBiometricConfirmation}
                aria-label="Toggle Require Biometric Confirmation"
                onClick={() =>
                  setControlState((prev) => ({
                    ...prev,
                    requireBiometricConfirmation: !prev.requireBiometricConfirmation,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  controlState.requireBiometricConfirmation
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {controlState.requireBiometricConfirmation ? 'Enforced' : 'Bypassed'}
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">
                  Intercept Ongoing Phone Calls
                </div>
                <div className="text-[11px] text-slate-400">
                  Overrides live two-way voice conversations on {FORTRESS_PHONE_DISPLAY}.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={controlState.autoInterceptActiveCalls}
                aria-label="Toggle Intercept Ongoing Phone Calls"
                onClick={() =>
                  setControlState((prev) => ({
                    ...prev,
                    autoInterceptActiveCalls: !prev.autoInterceptActiveCalls,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  controlState.autoInterceptActiveCalls
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {controlState.autoInterceptActiveCalls ? 'Included' : 'Excluded'}
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">
                  Intercept Ongoing Text Threads
                </div>
                <div className="text-[11px] text-slate-400">
                  Takes command of live SMS messaging conversations on {FORTRESS_PHONE_DISPLAY}.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={controlState.autoInterceptActiveTexts}
                aria-label="Toggle Intercept Ongoing Text Threads"
                onClick={() =>
                  setControlState((prev) => ({
                    ...prev,
                    autoInterceptActiveTexts: !prev.autoInterceptActiveTexts,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  controlState.autoInterceptActiveTexts
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {controlState.autoInterceptActiveTexts ? 'Included' : 'Excluded'}
              </button>
            </div>
          </div>

          {/* Voice Confirmation Passphrase */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="master-override-voice-phrase"
                className="text-xs font-medium text-slate-300"
              >
                Voice Confirmation Passphrase
              </label>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  voiceVerification.verified ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {voiceVerification.verified
                  ? `Match ${voiceVerification.confidence}%`
                  : 'Needs Authorization'}
              </span>
            </div>

            <input
              id="master-override-voice-phrase"
              type="text"
              value={voicePhrase}
              onChange={(e) => setVoicePhrase(e.target.value)}
              placeholder={DEFAULT_VOICE_CONFIRMATION_PHRASE}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMicListening}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center space-x-1.5 cursor-pointer whitespace-nowrap ${
                  isListeningMic
                    ? 'bg-rose-600 border-rose-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-600'
                }`}
              >
                {isListeningMic ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>{isListeningMic ? 'Stop Listening' : 'Speak Confirmation'}</span>
              </button>

              <button
                type="button"
                onClick={() => setVoicePhrase(DEFAULT_VOICE_CONFIRMATION_PHRASE)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer whitespace-nowrap"
              >
                Reset Phrase
              </button>

              <select
                aria-label="Master Override confirmation voice"
                value={controlState.selectedVoice}
                onChange={(e) =>
                  setControlState((prev) => ({
                    ...prev,
                    selectedVoice: e.target.value as MasterOverrideControlState['selectedVoice'],
                  }))
                }
                className="ml-auto px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="Fenrir">Voice: Fenrir</option>
                <option value="Charon">Voice: Charon</option>
                <option value="Kore">Voice: Kore</option>
                <option value="Puck">Voice: Puck</option>
                <option value="Zephyr">Voice: Zephyr</option>
              </select>
            </div>
          </div>

          {/* Override Directive */}
          <div className="space-y-2">
            <label
              htmlFor="master-override-directive"
              className="block text-xs font-medium text-slate-300"
            >
              Override Directive to Inject into 512-568-4013 Conversations
            </label>
            <textarea
              id="master-override-directive"
              rows={3}
              value={directiveInput}
              onChange={(e) => setDirectiveInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Targeted Channel Trigger Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={isExecuting}
              onClick={() =>
                openOverrideConfirmationModal({
                  targetChannels: ['phone-call'],
                  explicitScope: 'phone-call-conversation',
                })
              }
              className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Override Active Call</span>
            </button>

            <button
              type="button"
              disabled={isExecuting}
              onClick={() =>
                openOverrideConfirmationModal({
                  targetChannels: ['text-messaging'],
                  explicitScope: 'text-messaging-conversation',
                })
              }
              className="px-3.5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Override Active Text</span>
            </button>
          </div>
        </div>

        {/* Right: Active Conversations Monitor + Audit Log */}
        <div className="lg:col-span-7 space-y-6">
          {/* Active Call & Text Conversations */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Lock className="w-4 h-4 text-cyan-400" />
                <h3 className="text-base font-semibold text-white">
                  Active Phone Call &amp; Text Messaging Conversations
                </h3>
              </div>
              <span className="text-xs font-mono text-cyan-300 tabular-nums">
                {conversationSummary.totalLive} live · {conversations.length} tracked
              </span>
            </div>

            {/* Simulator / Re-arm Bar for testing ongoing conversations */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                aria-label="Simulate live call speech or text message content"
                value={conversationInput}
                onChange={(e) => setConversationInput(e.target.value)}
                placeholder="Type live phone call speech or text message on 512-568-4013..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <button
                type="button"
                onClick={() => handleOpenOrUpdateConversation('phone-call')}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-indigo-300 flex items-center justify-center space-x-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start Live Call</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenOrUpdateConversation('text-messaging')}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 flex items-center justify-center space-x-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Send Live Text</span>
              </button>
            </div>

            {/* Conversation Rows */}
            <div className="space-y-3">
              {conversations.map((session) => {
                const isCall = session.channel === 'phone-call';
                const isOverridden = session.status === 'overridden';
                return (
                  <div
                    key={session.id}
                    className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 text-xs font-mono">
                        {isCall ? (
                          <PhoneCall className="w-3.5 h-3.5 text-indigo-400" />
                        ) : (
                          <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                        )}
                        <span className="font-semibold text-white">
                          {isCall ? 'Phone Call Conversation' : 'Text Messaging Thread'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-300">{session.participant}</span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] font-mono">
                        <span
                          className={
                            isOverridden
                              ? 'text-amber-300 font-semibold'
                              : 'text-emerald-400 font-semibold'
                          }
                        >
                          {isOverridden ? `MASTER OVERRIDDEN (${session.overrideId})` : 'LIVE CONVERSATION'}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          · {session.messageCount} msgs
                        </span>
                      </div>
                    </div>

                    <p className="text-xs font-mono text-slate-300 leading-relaxed bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                      {session.lastActivityText}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        Line {session.phoneLine} · Started{' '}
                        {new Date(session.startedAt).toLocaleTimeString()}
                      </span>

                      <div className="flex items-center gap-2">
                        {isOverridden && (
                          <button
                            type="button"
                            onClick={() => handleOpenOrUpdateConversation(session.channel)}
                            className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-300 flex items-center space-x-1 cursor-pointer whitespace-nowrap"
                          >
                            <Unlock className="w-3 h-3" />
                            <span>Re-Open Live</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isExecuting || isOverridden}
                          onClick={() =>
                            openOverrideConfirmationModal({
                              targetChannels: [session.channel],
                              explicitScope: isCall
                                ? 'phone-call-conversation'
                                : 'text-messaging-conversation',
                            })
                          }
                          className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
                        >
                          {isCall ? 'Override This Call' : 'Override This Text'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Master Override Verification Audit Table */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-semibold text-white">
                  Master Override &amp; Voice Verification Log
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {overrideLogs.length} verified records
              </span>
            </div>

            {overrideLogs.length === 0 ? (
              <div className="py-8 text-center text-xs font-mono text-slate-400">
                No Master Overrides executed yet in this session. Confirm your voice phrase and
                click <span className="text-amber-300">Execute Master Override</span> to verify and
                take control of 512-568-4013 calls and texts.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                <table className="w-full text-left text-xs font-mono border-collapse">
                  <thead className="text-slate-400 border-b border-slate-800 sticky top-0 bg-slate-950">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Override ID</th>
                      <th className="py-2 pr-3 font-medium">Time</th>
                      <th className="py-2 pr-3 font-medium">Scope</th>
                      <th className="py-2 pr-3 font-medium">Voice Confirm</th>
                      <th className="py-2 pr-3 font-medium">Channels</th>
                      <th className="py-2 font-medium">Key / SHA-256</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {overrideLogs.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-900/60">
                        <td className="py-2.5 pr-3 text-amber-300 font-semibold tabular-nums whitespace-nowrap">
                          {entry.id}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 pr-3 text-white whitespace-nowrap">{entry.scope}</td>
                        <td className="py-2.5 pr-3 text-emerald-400 whitespace-nowrap">
                          {entry.biometricConfirmation?.fingerprintVerified &&
                          entry.biometricConfirmation?.facialVerified
                            ? 'Voice + Fingerprint + Face'
                            : entry.voiceConfirmationVerified
                            ? 'Voice Verified'
                            : 'Bypassed'}
                        </td>
                        <td className="py-2.5 pr-3 text-cyan-300 whitespace-nowrap">
                          {entry.interceptedConversations.length > 0
                            ? entry.interceptedConversations
                                .map((c) => (c.channel === 'phone-call' ? 'Call' : 'Text'))
                                .join(' + ')
                            : '512-568-4013 Core'}
                        </td>
                        <td className="py-2.5 text-slate-400 tabular-nums whitespace-nowrap">
                          <div>{entry.sessionKeyId}</div>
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

      <MasterVoiceOverrideModal
        isOpen={Boolean(modalRequest)}
        onClose={() => setModalRequest(null)}
        phoneLine={FORTRESS_PHONE_DISPLAY}
        scope={modalRequest?.scope || 'line-512-568-4013'}
        scopeLabel={modalRequest?.scopeLabel || 'Master Voice Override'}
        initialVoicePhrase={voicePhrase}
        initialVoice={controlState.selectedVoice}
        initialDirective={directiveInput}
        requireVoiceConfirmation={controlState.requireVoiceConfirmation}
        requireBiometricConfirmation={controlState.requireBiometricConfirmation}
        isSubmitting={isExecuting}
        externalError={errorNotice}
        onConfirmOverride={handleConfirmMasterOverride}
      />
    </div>
  );
};
