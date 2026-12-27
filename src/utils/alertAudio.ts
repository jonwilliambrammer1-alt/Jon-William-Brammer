import {
  ALERT_FLASH_ENABLED_KEY,
  OVERRIDE_ALERT_EVENT,
  OverrideAlertPayload,
  OverrideAlertPhase,
  createOverrideAlertPayload,
  getAlertToneSequence,
  shouldTriggerFortressAlert,
} from './overrideAlerts';
import { loadSavedState } from './buildPersistence';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playFortressAlertTone(
  direction: 'outgoing' | 'incoming',
  phase: OverrideAlertPhase
) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const steps = getAlertToneSequence(direction, phase);
    const baseTime = ctx.currentTime;

    for (const step of steps) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startSec = baseTime + step.delayMs / 1000;
      const durSec = step.durationMs / 1000;

      osc.type = step.waveform;
      osc.frequency.setValueAtTime(step.frequencyHz, startSec);

      gain.gain.setValueAtTime(0.0001, startSec);
      gain.gain.exponentialRampToValueAtTime(0.14, startSec + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startSec + durSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startSec);
      osc.stop(startSec + durSec + 0.02);
    }
  } catch {
    // Ignore Web Audio autoplay/hardware unavailability safely
  }
}

export function dispatchFortressOverrideAlert(params: {
  phoneNumber: string;
  direction?: string;
  phase: OverrideAlertPhase;
  sessionKeyId?: string;
  message?: string;
}): OverrideAlertPayload | null {
  if (!shouldTriggerFortressAlert(params.phoneNumber)) {
    return null;
  }

  const enabled = loadSavedState<boolean>(ALERT_FLASH_ENABLED_KEY, true);
  if (!enabled) {
    return null;
  }

  const payload = createOverrideAlertPayload(params);
  playFortressAlertTone(payload.direction, payload.phase);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<OverrideAlertPayload>(OVERRIDE_ALERT_EVENT, { detail: payload })
    );
  }

  return payload;
}
