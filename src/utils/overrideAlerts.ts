import { isFortressLine5125684013, normalizeCallDirection } from './voiceOverride';

export const OVERRIDE_ALERT_EVENT = 'apex-5125684013-override-alert';
export const ALERT_FLASH_ENABLED_KEY = 'apex_5125684013_alert_flash_enabled';

export type OverrideAlertPhase = 'ringing' | 'engaging' | 'verified';

export interface OverrideAlertPayload {
  id: string;
  phoneNumber: string;
  direction: 'outgoing' | 'incoming';
  phase: OverrideAlertPhase;
  sessionKeyId?: string;
  message?: string;
  triggeredAt: string;
}

export interface AlertToneStep {
  frequencyHz: number;
  durationMs: number;
  delayMs: number;
  waveform: 'sine' | 'triangle';
}

export function shouldTriggerFortressAlert(phoneNumber: string): boolean {
  return isFortressLine5125684013(phoneNumber);
}

export function createOverrideAlertPayload(params: {
  phoneNumber: string;
  direction?: string;
  phase: OverrideAlertPhase;
  sessionKeyId?: string;
  message?: string;
}): OverrideAlertPayload {
  return {
    id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    phoneNumber: params.phoneNumber,
    direction: normalizeCallDirection(params.direction),
    phase: params.phase,
    sessionKeyId: params.sessionKeyId,
    message: params.message,
    triggeredAt: new Date().toISOString(),
  };
}

export function getAlertToneSequence(
  direction: 'outgoing' | 'incoming',
  phase: OverrideAlertPhase
): AlertToneStep[] {
  if (phase === 'verified') {
    return [
      { frequencyHz: 880, durationMs: 110, delayMs: 0, waveform: 'sine' },
      { frequencyHz: 1174.66, durationMs: 160, delayMs: 115, waveform: 'sine' },
    ];
  }

  if (direction === 'incoming') {
    // Distinct urgent double-pulse incoming/receiving override chime
    return [
      { frequencyHz: 783.99, durationMs: 130, delayMs: 0, waveform: 'triangle' },
      { frequencyHz: 1046.5, durationMs: 130, delayMs: 150, waveform: 'triangle' },
      { frequencyHz: 783.99, durationMs: 130, delayMs: 320, waveform: 'triangle' },
      { frequencyHz: 1046.5, durationMs: 190, delayMs: 470, waveform: 'sine' },
    ];
  }

  // Outgoing fortress command lock tone
  return [
    { frequencyHz: 659.25, durationMs: 120, delayMs: 0, waveform: 'sine' },
    { frequencyHz: 987.77, durationMs: 180, delayMs: 130, waveform: 'sine' },
  ];
}

export function getAlertVisualMeta(
  direction: 'outgoing' | 'incoming',
  phase: OverrideAlertPhase
): {
  headline: string;
  directionBadge: string;
  accentTone: 'emerald' | 'amber';
} {
  const directionBadge =
    direction === 'incoming' ? 'RECEIVING / INCOMING CALL' : 'OUTGOING FORTRESS CALL';

  if (phase === 'ringing') {
    return {
      headline: '512-568-4013 INCOMING RING — AUTO-OVERRIDE ENGAGING',
      directionBadge,
      accentTone: 'amber',
    };
  }
  if (phase === 'verified') {
    return {
      headline: '512-568-4013 AUTO-OVERRIDE & VOICE LOCK VERIFIED',
      directionBadge,
      accentTone: direction === 'incoming' ? 'amber' : 'emerald',
    };
  }
  return {
    headline: '512-568-4013 AUTO-OVERRIDE & VOICE OVERRIDE TRIGGERED',
    directionBadge,
    accentTone: direction === 'incoming' ? 'amber' : 'emerald',
  };
}
