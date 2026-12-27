import React, { useEffect, useRef, useState } from 'react';
import { PhoneCall, PhoneIncoming, Radio, ShieldCheck, Volume2, X } from 'lucide-react';
import {
  OVERRIDE_ALERT_EVENT,
  OverrideAlertPayload,
  getAlertVisualMeta,
} from '../utils/overrideAlerts';

export const FortressAlertFlashOverlay: React.FC = () => {
  const [activeAlert, setActiveAlert] = useState<OverrideAlertPayload | null>(null);
  const [flashPulseCount, setFlashPulseCount] = useState(0);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleAlert = (event: Event) => {
      const custom = event as CustomEvent<OverrideAlertPayload>;
      if (!custom.detail) return;
      setActiveAlert(custom.detail);
      setFlashPulseCount((prev) => prev + 1);

      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      const displayDuration = custom.detail.phase === 'verified' ? 4200 : 5500;
      hideTimerRef.current = window.setTimeout(() => {
        setActiveAlert(null);
      }, displayDuration);
    };

    window.addEventListener(OVERRIDE_ALERT_EVENT, handleAlert);
    return () => {
      window.removeEventListener(OVERRIDE_ALERT_EVENT, handleAlert);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  if (!activeAlert) return null;

  const meta = getAlertVisualMeta(activeAlert.direction, activeAlert.phase);
  const isAmber = meta.accentTone === 'amber';

  return (
    <>
      {/* Full-Viewport Perimeter Strobe Alert Flash */}
      <div
        data-testid="fortress-alert-flash-perimeter"
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-50 border-[6px] animate-fortress-flash ${
          isAmber
            ? 'border-amber-400/90 bg-amber-500/5'
            : 'border-emerald-400/90 bg-emerald-500/5'
        }`}
      />

      {/* Top-Center Live Auto-Override Flash Alert Banner */}
      <div
        role="status"
        aria-live="assertive"
        data-testid="fortress-alert-flash-overlay"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,42rem)] px-2"
      >
        <div
          className={`rounded-2xl border-2 p-4 shadow-2xl backdrop-blur-xl font-mono text-white flex items-start justify-between gap-3 transition-all ${
            isAmber
              ? 'bg-slate-950/95 border-amber-400 shadow-amber-500/40'
              : 'bg-slate-950/95 border-emerald-400 shadow-emerald-500/40'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 animate-pulse ${
                isAmber
                  ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                  : 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
              }`}
            >
              {activeAlert.direction === 'incoming' ? (
                <PhoneIncoming className="w-5 h-5" />
              ) : (
                <PhoneCall className="w-5 h-5" />
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                <span
                  className={`px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                    isAmber
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                      : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  }`}
                >
                  <Radio className="w-3 h-3 animate-ping" />
                  <span>{meta.directionBadge}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 flex items-center gap-1">
                  <Volume2 className="w-3 h-3 text-amber-300" />
                  <span>AUDIO + VISUAL FLASH #{flashPulseCount}</span>
                </span>
              </div>

              <div className="text-xs sm:text-sm font-bold tracking-tight text-white">
                {meta.headline}
              </div>

              <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Line {activeAlert.phoneNumber}</span>
                </span>
                {activeAlert.sessionKeyId && (
                  <span className="text-cyan-300 truncate">Key: {activeAlert.sessionKeyId}</span>
                )}
                {activeAlert.message && (
                  <span className="text-slate-400 truncate max-w-full">{activeAlert.message}</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveAlert(null)}
            aria-label="Dismiss 512-568-4013 override alert"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
};
