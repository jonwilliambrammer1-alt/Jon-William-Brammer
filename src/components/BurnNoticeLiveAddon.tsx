import React from 'react';
import {
  Activity,
  Bell,
  BellOff,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  getLiveEventTypeLabel,
  type BurnNoticeLiveConnectionStatus,
  type BurnNoticeLiveEventPayload,
  type BurnNoticeLivePreferences,
} from '../utils/burnNoticeLiveCore';
import type { BurnNoticeSeverity } from '../utils/burnNoticeCore';

interface BurnNoticeLiveAddonProps {
  connectionStatus: BurnNoticeLiveConnectionStatus;
  activeWatchers: number;
  lastHeartbeatIso: string | null;
  nowMs: number;
  liveEvents: BurnNoticeLiveEventPayload[];
  prefs: BurnNoticeLivePreferences;
  notificationPermission: NotificationPermission | 'unsupported';
  isSyncing: boolean;
  isPulsing: boolean;
  activeBanner: BurnNoticeLiveEventPayload | null;
  onDismissBanner: () => void;
  onTogglePause: () => void;
  onSyncNow: () => void;
  onSendTestPulse: () => void;
  onUpdatePrefs: (patch: Partial<BurnNoticeLivePreferences>) => void;
  onRequestNotifications: () => void;
  onSelectNotice: (noticeId: string) => void;
}

function statusMeta(status: BurnNoticeLiveConnectionStatus): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  switch (status) {
    case 'live':
      return {
        label: 'Live Stream Connected',
        dotClass: 'bg-emerald-400 animate-pulse',
        textClass: 'text-emerald-300',
      };
    case 'connecting':
      return {
        label: 'Connecting Stream…',
        dotClass: 'bg-cyan-400 animate-pulse',
        textClass: 'text-cyan-300',
      };
    case 'reconnecting':
      return {
        label: 'Reconnecting…',
        dotClass: 'bg-amber-400 animate-pulse',
        textClass: 'text-amber-300',
      };
    case 'paused':
      return {
        label: 'Live Stream Paused',
        dotClass: 'bg-slate-400',
        textClass: 'text-slate-300',
      };
    case 'offline':
      return {
        label: 'Offline Local Mode',
        dotClass: 'bg-rose-400',
        textClass: 'text-rose-300',
      };
  }
}

function eventAccentClass(type: BurnNoticeLiveEventPayload['type']): string {
  switch (type) {
    case 'notice-issued':
      return 'text-rose-400';
    case 'test-pulse':
      return 'text-amber-300';
    case 'notice-transitioned':
      return 'text-cyan-300';
    case 'checklist-updated':
      return 'text-emerald-400';
    case 'chain-verified':
    case 'ledger-synced':
      return 'text-indigo-300';
    case 'ledger-cleared':
      return 'text-rose-300';
    default:
      return 'text-slate-300';
  }
}

export const BurnNoticeLiveAddon: React.FC<BurnNoticeLiveAddonProps> = ({
  connectionStatus,
  activeWatchers,
  lastHeartbeatIso,
  nowMs,
  liveEvents,
  prefs,
  notificationPermission,
  isSyncing,
  isPulsing,
  activeBanner,
  onDismissBanner,
  onTogglePause,
  onSyncNow,
  onSendTestPulse,
  onUpdatePrefs,
  onRequestNotifications,
  onSelectNotice,
}) => {
  const status = statusMeta(connectionStatus);
  const liveClock = new Date(nowMs).toLocaleTimeString();

  return (
    <section
      aria-labelledby="burn-live-addon-heading"
      className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
    >
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${status.textClass}`}>
              <span className={`w-2 h-2 rounded-full ${status.dotClass}`} aria-hidden="true" />
              {status.label}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-300 tabular-nums">
              {activeWatchers} watcher{activeWatchers === 1 ? '' : 's'}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400 tabular-nums">{liveClock}</span>
            {lastHeartbeatIso && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-500 tabular-nums">
                  Pulse {new Date(lastHeartbeatIso).toLocaleTimeString()}
                </span>
              </>
            )}
          </div>
          <h3
            id="burn-live-addon-heading"
            className="text-base font-bold text-white flex items-center gap-2"
          >
            <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Live Burn Noticer Add-On</span>
          </h3>
          <p className="text-xs text-slate-400">
            Real-time event stream syncing Burn Notices across open desktop and mobile sessions,
            with live SLA countdowns, chime alerts, and optional browser notifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSendTestPulse}
            disabled={isPulsing || connectionStatus === 'offline'}
            className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isPulsing ? 'Sending…' : 'Send Test Pulse'}</span>
          </button>

          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing…' : 'Sync Ledger'}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {connectionStatus === 'paused' ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>Resume Stream</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-slate-400" />
                <span>Pause Stream</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Incoming Alert Banner */}
      {activeBanner && (
        <div
          role="alert"
          aria-live="assertive"
          className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 ${
            activeBanner.severity === 'critical' || activeBanner.type === 'notice-issued'
              ? 'bg-rose-950/60 border-rose-500/60 text-rose-100'
              : 'bg-amber-950/50 border-amber-500/50 text-amber-100'
          }`}
        >
          <div className="space-y-0.5 min-w-0 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono">
              <span className="font-bold uppercase tracking-wide">
                Live {getLiveEventTypeLabel(activeBanner.type)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeBanner.severity.toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span className="opacity-80">
                {new Date(activeBanner.timestampIso).toLocaleTimeString()}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-medium break-words">{activeBanner.summary}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {activeBanner.noticeId && (
              <button
                type="button"
                onClick={() => onSelectNotice(activeBanner.noticeId!)}
                className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer"
              >
                Inspect
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss live alert"
              onClick={onDismissBanner}
              className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Alert Controls + Live Feed Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Alert Preferences */}
        <div className="lg:col-span-5 space-y-3 rounded-xl bg-slate-900/60 border border-slate-800 p-4">
          <div className="text-xs font-semibold text-slate-200">Live Alert Controls</div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={prefs.soundEnabled}
              onClick={() => onUpdatePrefs({ soundEnabled: !prefs.soundEnabled })}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                prefs.soundEnabled
                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {prefs.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>{prefs.soundEnabled ? 'Chime On' : 'Chime Off'}</span>
            </button>

            <button
              type="button"
              aria-pressed={prefs.browserNotificationsEnabled}
              onClick={() => {
                if (prefs.browserNotificationsEnabled) {
                  onUpdatePrefs({ browserNotificationsEnabled: false });
                } else {
                  onRequestNotifications();
                }
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                prefs.browserNotificationsEnabled
                  ? 'bg-cyan-950/70 border-cyan-500/50 text-cyan-300'
                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {prefs.browserNotificationsEnabled ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span>
                {prefs.browserNotificationsEnabled ? 'Device Alerts On' : 'Enable Device Alerts'}
              </span>
            </button>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400">Alert Minimum Severity</span>
            <select
              value={prefs.minSeverity}
              onChange={(e) =>
                onUpdatePrefs({ minSeverity: e.target.value as BurnNoticeSeverity | 'all' })
              }
              className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <option value="all">All Events</option>
              <option value="low">Low &amp; Above</option>
              <option value="elevated">Elevated &amp; Above</option>
              <option value="high">High &amp; Critical Only</option>
              <option value="critical">Critical Only</option>
            </select>
          </label>

          {notificationPermission === 'denied' && (
            <p className="text-[11px] text-amber-300 leading-relaxed">
              Browser notifications are blocked in site settings. Enable them in your browser to
              receive lock-screen alerts when minimized.
            </p>
          )}
          {notificationPermission === 'unsupported' && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              This browser context does not expose system notifications. In-app banners and audio
              chimes remain active.
            </p>
          )}
        </div>

        {/* Live Event Stream Feed */}
        <div className="lg:col-span-7 space-y-2.5 rounded-xl bg-slate-900/60 border border-slate-800 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>Live Activity Feed</span>
              <span className="font-mono text-slate-400 tabular-nums">
                ({liveEvents.length})
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              SSE + Cross-Tab Sync
            </span>
          </div>

          {liveEvents.length === 0 ? (
            <div className="py-5 text-center text-xs text-slate-400">
              Waiting for live Burn Notice events. Click &ldquo;Send Test Pulse&rdquo; or issue a
              notice to see real-time updates here.
            </div>
          ) : (
            <ul
              aria-label="Live burn notice events"
              className="max-h-44 overflow-y-auto divide-y divide-slate-800/80 pr-1"
            >
              {liveEvents.map((evt) => (
                <li
                  key={evt.eventId}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 font-mono text-[11px]">
                      <span className={`font-semibold ${eventAccentClass(evt.type)}`}>
                        {getLiveEventTypeLabel(evt.type)}
                      </span>
                      {evt.noticeId && (
                        <button
                          type="button"
                          onClick={() => onSelectNotice(evt.noticeId!)}
                          className="text-cyan-300 hover:underline cursor-pointer"
                        >
                          {evt.noticeId}
                        </button>
                      )}
                      <span className="text-slate-500">{evt.actor}</span>
                    </div>
                    <div className="text-slate-300 break-words">{evt.summary}</div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                    {new Date(evt.timestampIso).toLocaleTimeString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
