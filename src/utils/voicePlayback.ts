import { CallOverrideEvent } from './voiceOverride';

export function speakWithBrowserSpeech(
  text: string,
  callbacks?: { onStart?: () => void; onEnd?: () => void }
) {
  let finished = false;
  let safetyTimer: ReturnType<typeof setTimeout> | null = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    if (safetyTimer !== null) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    callbacks?.onEnd?.();
  };

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.96;
      utterance.pitch = 0.92;
      utterance.onstart = () => callbacks?.onStart?.();
      utterance.onend = finish;
      utterance.onerror = finish;
      const maxWaitMs = Math.min(9000, Math.max(2500, text.length * 65));
      safetyTimer = setTimeout(finish, maxWaitMs);
      window.speechSynthesis.speak(utterance);
      return;
    } catch {
      finish();
      return;
    }
  }
  finish();
}

export async function playVoiceOverrideAudio(params: {
  audioBase64?: string | null;
  mimeType?: string;
  announcementText: string;
  audioRef?: { current: HTMLAudioElement | null };
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<CallOverrideEvent['audioSource']> {
  const { audioBase64, mimeType = 'audio/wav', announcementText, audioRef, onStart, onEnd } = params;

  if (audioBase64) {
    try {
      if (audioRef?.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      if (audioRef) {
        audioRef.current = audio;
      }
      audio.onended = () => onEnd?.();
      audio.onerror = () => {
        speakWithBrowserSpeech(announcementText, { onStart, onEnd });
      };
      onStart?.();
      await audio.play();
      return 'Gemini 3.8 TTS (Fenrir/Custom)';
    } catch {
      speakWithBrowserSpeech(announcementText, { onStart, onEnd });
      return 'Web Speech Synthesis';
    }
  }

  speakWithBrowserSpeech(announcementText, { onStart, onEnd });
  return 'Web Speech Synthesis';
}
