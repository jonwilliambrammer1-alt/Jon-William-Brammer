import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  Radio,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  DEFAULT_WAKE_WORD,
  VOICE_COMMAND_EVENT,
  VOICE_COMMAND_SPECS,
  VOICE_COMMAND_STORAGE_KEY,
  VOICE_SAVE_BUILD_EVENT,
  VOICE_SETTINGS_STORAGE_KEY,
  filterVoiceCommandsByCategory,
  matchVoiceCommand,
  shouldDebounceVoiceMatch,
  type VoiceCommandCategory,
  type VoiceCommandLogEntry,
  type VoiceCommandMatch,
} from '../utils/voiceCommands';

interface SpeechRecognitionResultItem {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    [index: number]: {
      [index: number]: SpeechRecognitionResultItem;
      isFinal: boolean;
    };
    length: number;
  };
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

interface StoredVoiceSettings {
  requireWakeWord: boolean;
  autoRestart: boolean;
  spokenFeedback: boolean;
}

const DEFAULT_SETTINGS: StoredVoiceSettings = {
  requireWakeWord: false,
  autoRestart: true,
  spokenFeedback: true,
};

interface VoiceCommandHubProps {
  onTriggerOverride: () => void;
  onOpenKillSwitch: () => void;
  onToggleStrobe: () => void;
  onOpenYouTube?: () => void;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ id: 'all' | VoiceCommandCategory; label: string }> = [
  { id: 'all', label: 'All Triggers' },
  { id: 'ai-core', label: 'AI Core' },
  { id: 'operations', label: 'Operations' },
  { id: 'security', label: 'Security' },
  { id: 'workspace', label: 'Workspace' },
];

function speakConfirmation(text: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.04;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

export const VoiceCommandHub: React.FC<VoiceCommandHubProps> = ({
  onTriggerOverride,
  onOpenKillSwitch,
  onToggleStrobe,
  onOpenYouTube,
}) => {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [lastMatched, setLastMatched] = useState<string>('Ready for hands-free voice triggers...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | VoiceCommandCategory>('all');
  const [settings, setSettings] = useState<StoredVoiceSettings>(() =>
    loadSavedState<StoredVoiceSettings>(VOICE_SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS)
  );
  const [commandLogs, setCommandLogs] = useState<VoiceCommandLogEntry[]>(() =>
    loadSavedState<VoiceCommandLogEntry[]>(VOICE_COMMAND_STORAGE_KEY, [
      {
        id: 'vc-init',
        timestamp: new Date().toLocaleTimeString(),
        transcript: 'system initialized',
        commandMatched: 'Awaiting Commander Voice Trigger',
        commandId: 'verify-commander',
        source: 'simulated',
        confidence: '100.0%',
      },
    ])
  );
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const wantListeningRef = useRef<boolean>(false);
  const lastMatchRef = useRef<{ key: string | null; at: number }>({ key: null, at: 0 });
  const settingsRef = useRef<StoredVoiceSettings>(settings);
  const callbacksRef = useRef({
    onTriggerOverride,
    onOpenKillSwitch,
    onToggleStrobe,
    onOpenYouTube,
  });

  settingsRef.current = settings;
  callbacksRef.current = {
    onTriggerOverride,
    onOpenKillSwitch,
    onToggleStrobe,
    onOpenYouTube,
  };

  useEffect(() => {
    saveState(VOICE_SETTINGS_STORAGE_KEY, settings);
  }, [settings]);

  useEffect(() => {
    saveState(VOICE_COMMAND_STORAGE_KEY, commandLogs);
  }, [commandLogs]);

  // Sync logs when commands are triggered via the global header mic
  useEffect(() => {
    const handleGlobalCommand = (evt: Event) => {
      const detail = (evt as CustomEvent<{ match?: VoiceCommandMatch; source?: 'mic' | 'simulated' }>).detail;
      if (!detail?.match) return;
      const { match, source } = detail;
      setTranscript(match.normalizedTranscript);
      setLastMatched(`Matched: "${match.matchedPhrase}" → ${match.spec.label}`);
      setCommandLogs((prev) => {
        if (prev[0] && prev[0].commandId === match.spec.id && prev[0].transcript === match.normalizedTranscript) {
          return prev;
        }
        return [
          {
            id: `vc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            timestamp: new Date().toLocaleTimeString(),
            transcript: match.normalizedTranscript,
            commandMatched: match.spec.label,
            commandId: match.spec.id,
            source: source || 'mic',
            confidence: match.confidence,
          },
          ...prev.slice(0, 39),
        ];
      });
    };
    window.addEventListener(VOICE_COMMAND_EVENT, handleGlobalCommand);
    return () => window.removeEventListener(VOICE_COMMAND_EVENT, handleGlobalCommand);
  }, []);

  const executeMatch = (match: VoiceCommandMatch, source: 'mic' | 'simulated') => {
    const { spec } = match;
    setLastMatched(`Matched: "${match.matchedPhrase}" → ${spec.label}`);
    setCommandLogs((prev) => [
      {
        id: `vc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toLocaleTimeString(),
        transcript: match.normalizedTranscript,
        commandMatched: spec.label,
        commandId: spec.id,
        source,
        confidence: match.confidence,
      },
      ...prev.slice(0, 39),
    ]);

    if (settingsRef.current.spokenFeedback) {
      speakConfirmation(spec.spokenConfirmation);
    }

    if (spec.id === 'stop-listening') {
      wantListeningRef.current = false;
      setIsListening(false);
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      return;
    }

    const cb = callbacksRef.current;
    if (spec.id === 'open-voice-override') {
      cb.onTriggerOverride();
    } else if (spec.id === 'open-kill-switch') {
      cb.onOpenKillSwitch();
    } else if (spec.id === 'toggle-strobe') {
      cb.onToggleStrobe();
    } else if (spec.id === 'open-youtube') {
      cb.onOpenYouTube?.();
    } else if (spec.id === 'save-build') {
      window.dispatchEvent(new CustomEvent(VOICE_SAVE_BUILD_EVENT));
    }

    window.dispatchEvent(
      new CustomEvent(VOICE_COMMAND_EVENT, {
        detail: { match, source },
      })
    );
  };

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setErrorMsg(null);
        setIsListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interim = '';
        let final = '';
        let confidence: number | undefined;

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i][0];
          if (event.results[i].isFinal) {
            final += ` ${item.transcript}`;
            confidence = item.confidence;
          } else {
            interim += ` ${item.transcript}`;
          }
        }

        const spoken = (final || interim).trim();
        if (!spoken) return;
        setTranscript(spoken);

        const match = matchVoiceCommand(spoken, {
          requireWakeWord: settingsRef.current.requireWakeWord,
          wakeWord: DEFAULT_WAKE_WORD,
          reportedConfidence: confidence,
        });
        if (!match) return;

        const now = Date.now();
        if (
          shouldDebounceVoiceMatch(
            lastMatchRef.current.key,
            lastMatchRef.current.at,
            match.spec.id,
            now
          )
        ) {
          return;
        }
        lastMatchRef.current = { key: match.spec.id, at: now };
        executeMatch(match, 'mic');
      };

      recognition.onerror = (event: { error: string }) => {
        if (event.error === 'aborted' || event.error === 'no-speech') return;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          wantListeningRef.current = false;
          setIsListening(false);
          setErrorMsg('Microphone permission denied. Allow microphone access in browser settings or use the quick trigger buttons below.');
          return;
        }
        setErrorMsg(`Speech recognition notice: ${event.error}`);
      };

      recognition.onend = () => {
        if (wantListeningRef.current && settingsRef.current.autoRestart) {
          try {
            recognition.start();
            return;
          } catch {
            // Fall through to stopped state
          }
        }
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    } catch {
      setSpeechSupported(false);
    }

    return () => {
      wantListeningRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const toggleListening = () => {
    setErrorMsg(null);
    if (!speechSupported || !recognitionRef.current) {
      setErrorMsg('Web Speech API is unavailable in this browser. Use the quick voice trigger buttons below to test hands-free actions.');
      return;
    }

    if (isListening || wantListeningRef.current) {
      wantListeningRef.current = false;
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
    } else {
      wantListeningRef.current = true;
      try {
        recognitionRef.current.start();
      } catch {
        wantListeningRef.current = false;
        setIsListening(false);
        setErrorMsg('Could not start microphone recognition. Check microphone permissions and try again.');
      }
    }
  };

  const simulatePhrase = (phrase: string) => {
    setErrorMsg(null);
    setTranscript(phrase);
    const match = matchVoiceCommand(phrase, { requireWakeWord: false });
    if (match) {
      executeMatch(match, 'simulated');
    }
  };

  const filteredSpecs = useMemo(
    () => filterVoiceCommandsByCategory(VOICE_COMMAND_SPECS, categoryFilter),
    [categoryFilter]
  );

  return (
    <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-7 border border-cyan-500/40 shadow-2xl space-y-5 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-start space-x-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isListening
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-400 animate-pulse'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            <Mic className={`w-6 h-6 ${isListening ? 'text-cyan-300' : ''}`} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 uppercase tracking-widest">
                Web Speech API Engine
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isListening
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {isListening ? 'LISTENING LIVE' : 'MIC STANDBY'}
              </span>
            </div>
            <h3 className="text-xl font-bold font-serif text-white tracking-tight mt-1">
              Commander Hands-Free Voice Command Center
            </h3>
            <p className="text-xs text-slate-300 font-mono mt-0.5">
              Speak commands like <span className="text-cyan-300 font-semibold">"open hydra"</span>,{' '}
              <span className="text-indigo-300 font-semibold">"show badge"</span>,{' '}
              <span className="text-emerald-300 font-semibold">"system diagnostics"</span>, or{' '}
              <span className="text-rose-300 font-semibold">"kill switch"</span>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleListening}
          className={`px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shrink-0 ${
            isListening
              ? 'bg-rose-600 hover:bg-rose-500 text-white border border-rose-400/50'
              : 'bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-400/50 shadow-cyan-600/30'
          }`}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span>{isListening ? 'Stop Listening' : 'Start Hands-Free Mic'}</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Hands-Free Configuration Switches */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={settings.requireWakeWord}
          onClick={() => setSettings((prev) => ({ ...prev, requireWakeWord: !prev.requireWakeWord }))}
          className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
            settings.requireWakeWord
              ? 'bg-indigo-950/80 border-indigo-400/60 text-indigo-100'
              : 'bg-slate-900/80 border-slate-800 text-slate-300'
          }`}
        >
          <div className="text-xs font-bold flex items-center justify-between">
            <span>Wake Word ("Apex")</span>
            <span className={settings.requireWakeWord ? 'text-emerald-300' : 'text-slate-500'}>
              {settings.requireWakeWord ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Require saying "Apex" before a command trigger.
          </p>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={settings.autoRestart}
          onClick={() => setSettings((prev) => ({ ...prev, autoRestart: !prev.autoRestart }))}
          className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
            settings.autoRestart
              ? 'bg-cyan-950/70 border-cyan-400/60 text-cyan-100'
              : 'bg-slate-900/80 border-slate-800 text-slate-300'
          }`}
        >
          <div className="text-xs font-bold flex items-center justify-between">
            <span>Continuous Auto-Restart</span>
            <span className={settings.autoRestart ? 'text-emerald-300' : 'text-slate-500'}>
              {settings.autoRestart ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Keep listening automatically across silence timeouts.
          </p>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={settings.spokenFeedback}
          onClick={() => setSettings((prev) => ({ ...prev, spokenFeedback: !prev.spokenFeedback }))}
          className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
            settings.spokenFeedback
              ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-100'
              : 'bg-slate-900/80 border-slate-800 text-slate-300'
          }`}
        >
          <div className="text-xs font-bold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              {settings.spokenFeedback ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>Spoken Feedback</span>
            </span>
            <span className={settings.spokenFeedback ? 'text-emerald-300' : 'text-slate-500'}>
              {settings.spokenFeedback ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Confirm matched voice commands aloud with TTS.
          </p>
        </button>
      </div>

      {/* Live Transcript & Feedback Bar */}
      <div className="bg-black/60 border border-cyan-500/30 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-cyan-300 font-semibold flex items-center space-x-1.5">
            <Radio className="w-4 h-4 text-cyan-400" />
            <span>Live Voice Stream &amp; Transcript</span>
          </span>
          <span className="text-slate-400 text-[11px]">
            {speechSupported ? 'Web Speech API Ready' : 'Browser Mic Unavailable — Test Mode'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-sm font-mono text-white min-h-[44px] flex items-center">
          {transcript ? (
            <span className="text-cyan-200">"{transcript}"</span>
          ) : (
            <span className="text-slate-500 italic">
              {settings.requireWakeWord
                ? 'Waiting for "Apex ..." command...'
                : 'Waiting for commander speech (e.g., "open hydra", "show badge", "diagnostics")...'}
            </span>
          )}
        </div>

        <div className="text-xs text-amber-300 font-semibold flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{lastMatched}</span>
        </div>
      </div>

      {/* Voice Command Trigger Registry */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-200 uppercase tracking-wider">
            Registered Voice Command Triggers ({filteredSpecs.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategoryFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  categoryFilter === opt.id
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
          {filteredSpecs.map((spec) => (
            <button
              key={spec.id}
              type="button"
              onClick={() => simulatePhrase(spec.phrases[0])}
              className="p-3 rounded-xl bg-black/45 hover:bg-slate-800/90 border border-slate-800 hover:border-cyan-500/40 text-left transition-all cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white truncate">{spec.label}</span>
                <span className="text-[10px] uppercase text-cyan-400 shrink-0">{spec.category}</span>
              </div>
              <div className="text-[11px] text-amber-300 font-semibold">"{spec.phrases[0]}"</div>
              <div className="text-[11px] text-slate-400 line-clamp-2">{spec.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Recognized Voice Command Logs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Recent Recognized Voice Command Logs ({commandLogs.length})
          </div>
          {commandLogs.length > 0 && (
            <button
              type="button"
              onClick={() => setCommandLogs([])}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
        {commandLogs.length === 0 ? (
          <div className="p-4 rounded-xl bg-black/35 border border-slate-800 text-xs text-slate-500 text-center">
            No voice commands logged yet. Click a trigger or speak into your microphone.
          </div>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {commandLogs.map((log) => (
              <div
                key={log.id}
                className="bg-black/45 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-white font-semibold truncate">"{log.transcript}"</div>
                  <div className="text-cyan-300 text-[11px] truncate">{log.commandMatched}</div>
                </div>
                <div className="flex items-center gap-3 text-slate-400 shrink-0 text-[11px]">
                  <span className="uppercase text-[10px] text-slate-500">{log.source}</span>
                  <span className="text-emerald-400 font-bold">{log.confidence}</span>
                  <span>{log.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
