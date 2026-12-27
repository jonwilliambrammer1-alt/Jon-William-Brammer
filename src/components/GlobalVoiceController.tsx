import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X } from 'lucide-react';
import {
  DEFAULT_WAKE_WORD,
  VOICE_COMMAND_EVENT,
  VOICE_COMMAND_STORAGE_KEY,
  VOICE_SAVE_BUILD_EVENT,
  VOICE_SETTINGS_STORAGE_KEY,
  matchVoiceCommand,
  shouldDebounceVoiceMatch,
  type VoiceCommandLogEntry,
  type VoiceCommandMatch,
} from '../utils/voiceCommands';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import { auth, saveVoiceCommandToFirestore } from '../firebase';

interface BrowserSpeechRecognitionResultItem {
  transcript: string;
  confidence?: number;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: BrowserSpeechRecognitionResultItem;
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface GlobalVoiceControllerProps {
  onNavigateMainTab: (tab: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef') => void;
  onOpenBadgeModal: () => void;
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

function speakConfirmation(text: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.04;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore synthesis errors in restricted environments
  }
}

export function dispatchVoiceCommand(
  match: VoiceCommandMatch,
  source: 'mic' | 'simulated',
  onNavigateMainTab?: (tab: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef') => void,
  onOpenBadgeModal?: () => void
): void {
  const { spec } = match;
  if (spec.targetMainTab && onNavigateMainTab) {
    onNavigateMainTab(spec.targetMainTab);
  }
  if (spec.id === 'open-badge' && onOpenBadgeModal) {
    onOpenBadgeModal();
  }
  if (spec.id === 'save-build') {
    window.dispatchEvent(new CustomEvent(VOICE_SAVE_BUILD_EVENT));
  }
  window.dispatchEvent(
    new CustomEvent(VOICE_COMMAND_EVENT, {
      detail: { match, source },
    })
  );

  // Append to shared persistent command log
  const existing = loadSavedState<VoiceCommandLogEntry[]>(VOICE_COMMAND_STORAGE_KEY, []);
  const entry: VoiceCommandLogEntry = {
    id: `vc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toLocaleTimeString(),
    transcript: match.normalizedTranscript,
    commandMatched: spec.label,
    commandId: spec.id,
    source,
    confidence: match.confidence,
  };
  saveState(VOICE_COMMAND_STORAGE_KEY, [entry, ...(Array.isArray(existing) ? existing.slice(0, 39) : [])]);

  // Persist voice command audit entry to Firestore when authenticated
  if (auth.currentUser) {
    void saveVoiceCommandToFirestore({
      id: entry.id,
      transcript: entry.transcript,
      commandMatched: entry.commandMatched,
      commandId: entry.commandId,
      source: entry.source,
      confidence: entry.confidence,
    }).catch(() => {
      // Handled gracefully without interrupting hands-free voice control
    });
  }
}

export function useGlobalVoiceRecognition({
  onNavigateMainTab,
  onOpenBadgeModal,
}: GlobalVoiceControllerProps) {
  const [isSupported, setIsSupported] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lastBanner, setLastBanner] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const wantListeningRef = useRef(false);
  const lastMatchRef = useRef<{ key: string | null; at: number }>({ key: null, at: 0 });
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onNavigateRef = useRef(onNavigateMainTab);
  const onBadgeRef = useRef(onOpenBadgeModal);

  onNavigateRef.current = onNavigateMainTab;
  onBadgeRef.current = onOpenBadgeModal;

  const stopListening = useCallback(() => {
    wantListeningRef.current = false;
    setIsListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
  }, []);

  const showTransientBanner = useCallback((message: string) => {
    setLastBanner(message);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setLastBanner(null), 4500);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setIsSupported(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setVoiceError(null);
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let final = '';
        let confidence: number | undefined;
        for (let i = event.resultIndex; i < event.results.length; i++) {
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

        const settings = loadSavedState<StoredVoiceSettings>(
          VOICE_SETTINGS_STORAGE_KEY,
          DEFAULT_SETTINGS
        );
        const match = matchVoiceCommand(spoken, {
          requireWakeWord: settings.requireWakeWord,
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

        if (match.spec.id === 'stop-listening') {
          showTransientBanner('Voice control standing down.');
          if (settings.spokenFeedback) speakConfirmation(match.spec.spokenConfirmation);
          stopListening();
          return;
        }

        dispatchVoiceCommand(match, 'mic', onNavigateRef.current, onBadgeRef.current);
        showTransientBanner(`Voice: "${match.matchedPhrase}" → ${match.spec.label}`);
        if (settings.spokenFeedback) {
          speakConfirmation(match.spec.spokenConfirmation);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'aborted' || event.error === 'no-speech') return;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          wantListeningRef.current = false;
          setIsListening(false);
          setVoiceError('Microphone access blocked. Allow microphone permission in your browser to use hands-free commands.');
          return;
        }
        setVoiceError(`Voice recognition notice: ${event.error}`);
      };

      recognition.onend = () => {
        const settings = loadSavedState<StoredVoiceSettings>(
          VOICE_SETTINGS_STORAGE_KEY,
          DEFAULT_SETTINGS
        );
        if (wantListeningRef.current && settings.autoRestart) {
          try {
            recognition.start();
            return;
          } catch {
            // Fall through and mark stopped
          }
        }
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    } catch {
      setIsSupported(false);
    }

    return () => {
      wantListeningRef.current = false;
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, [showTransientBanner, stopListening]);

  const toggleListening = useCallback(() => {
    setVoiceError(null);
    if (!isSupported || !recognitionRef.current) {
      setVoiceError('Web Speech API is unavailable in this browser. Open Voice Command Hub to test commands.');
      onNavigateRef.current('enterprise');
      window.dispatchEvent(
        new CustomEvent(VOICE_COMMAND_EVENT, {
          detail: {
            match: matchVoiceCommand('voice commands'),
            source: 'simulated',
          },
        })
      );
      return;
    }

    if (isListening || wantListeningRef.current) {
      stopListening();
      return;
    }

    wantListeningRef.current = true;
    try {
      recognitionRef.current.start();
      showTransientBanner('Hands-free voice control active. Say "open hydra", "show badge", or "diagnostics".');
    } catch {
      wantListeningRef.current = false;
      setIsListening(false);
      setVoiceError('Could not start microphone listening. Check browser permissions and try again.');
    }
  }, [isListening, isSupported, showTransientBanner, stopListening]);

  return {
    isSupported,
    isListening,
    transcript,
    lastBanner,
    voiceError,
    toggleListening,
    stopListening,
    clearBanner: () => {
      setLastBanner(null);
      setVoiceError(null);
    },
  };
}

export const GlobalVoiceStatusBar: React.FC<{
  isListening: boolean;
  transcript: string;
  lastBanner: string | null;
  voiceError: string | null;
  onStop: () => void;
  onDismiss: () => void;
}> = ({ isListening, transcript, lastBanner, voiceError, onStop, onDismiss }) => {
  if (!isListening && !lastBanner && !voiceError) return null;

  return (
    <div
      role={voiceError ? 'alert' : 'status'}
      aria-live="polite"
      className={`border-b text-xs font-mono px-3 sm:px-6 py-2 flex items-center justify-between gap-3 ${
        voiceError
          ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
          : isListening
          ? 'bg-cyan-950/95 border-cyan-500/40 text-cyan-100'
          : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isListening ? (
          <Mic className="w-4 h-4 text-cyan-300 animate-pulse shrink-0" />
        ) : voiceError ? (
          <MicOff className="w-4 h-4 text-rose-300 shrink-0" />
        ) : (
          <Volume2 className="w-4 h-4 text-emerald-300 shrink-0" />
        )}
        <span className="truncate">
          {voiceError
            ? voiceError
            : isListening && transcript
            ? `Listening: "${transcript}"`
            : lastBanner || 'Hands-free voice control listening...'}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {isListening && (
          <button
            type="button"
            onClick={onStop}
            className="px-2.5 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white font-bold text-[11px] cursor-pointer"
          >
            Stop
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss voice status banner"
          className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
