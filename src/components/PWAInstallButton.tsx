import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Monitor,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../utils/usePWAInstall';
import {
  getDefaultGuideTab,
  getInstallGuideTabs,
  resolveInstallButtonState,
} from '../utils/pwaInstallCore';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-xl border border-amber-300"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached shell active</span>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    platformId,
    platformInfo,
    serviceWorkerReady,
    manifestLinked,
    lastOutcome,
    install,
  } = usePWAInstall();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'mobile' | 'desktop'>('desktop');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(getDefaultGuideTab(platformId));
  }, [platformId]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const buttonState = resolveInstallButtonState({
    isInstalled,
    hasDeferredPrompt: isInstallable,
  });

  // Hide install button automatically when running as an installed standalone PWA
  if (buttonState === 'hidden-installed') {
    return null;
  }

  const handlePrimaryInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        setInstallFeedback('App installed. Launch APEX-SYNAPSE anytime from your home screen or desktop.');
      } else if (outcome === 'dismissed') {
        setInstallFeedback('Install prompt dismissed. You can install anytime using the steps below.');
        setIsModalOpen(true);
      } else {
        setIsModalOpen(true);
      }
      return;
    }
    setIsModalOpen(true);
  };

  const handleCopyUrl = () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (!url) return;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const guideTabs = getInstallGuideTabs();
  const currentTabContent = guideTabs.find((t) => t.id === activeTab) || guideTabs[0];

  return (
    <>
      <button
        type="button"
        onClick={handlePrimaryInstallClick}
        aria-label={isInstallable ? 'Install APEX-SYNAPSE App' : 'Install App on Mobile or Desktop'}
        title="Install APEX-SYNAPSE on mobile or desktop"
        className="flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-xl bg-cyan-950/90 hover:bg-cyan-900 text-cyan-200 font-bold text-xs shadow-lg transition-all border border-cyan-500/50 cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4 text-cyan-300 shrink-0" />
        <span className="hidden sm:inline">{isInstallable ? 'Install App' : 'Install'}</span>
      </button>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-modal-title"
            className="w-full max-w-xl rounded-2xl bg-slate-950 border border-slate-700 shadow-2xl text-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="APEX-SYNAPSE app icon"
                  className="w-12 h-12 rounded-xl border border-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <h2
                    id="pwa-install-modal-title"
                    className="text-base sm:text-lg font-bold text-white leading-tight"
                  >
                    Install APEX-SYNAPSE
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Add as a standalone app on mobile or desktop with offline shell support.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install dialog"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Detected Device & Direct Prompt */}
              <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                    {platformInfo.deviceType === 'mobile' ? (
                      <Smartphone className="w-4 h-4 shrink-0" />
                    ) : (
                      <Monitor className="w-4 h-4 shrink-0" />
                    )}
                    <span>Detected: {platformInfo.label}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {isInstallable ? '1-click prompt ready' : 'Browser guide available'}
                  </span>
                </div>

                {isInstallable ? (
                  <button
                    type="button"
                    onClick={handlePrimaryInstallClick}
                    className="w-full py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Now on {platformInfo.deviceType === 'mobile' ? 'Mobile' : 'Desktop'}</span>
                  </button>
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed">{platformInfo.note}</p>
                )}

                {installFeedback && (
                  <div role="status" className="text-xs text-emerald-300 flex items-center gap-2 pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{installFeedback}</span>
                  </div>
                )}

                {lastOutcome === 'accepted' && !installFeedback && (
                  <div role="status" className="text-xs text-emerald-300 flex items-center gap-2 pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Installation accepted.</span>
                  </div>
                )}
              </div>

              {/* Mobile / Desktop Guide Tabs */}
              <div className="space-y-3">
                <div
                  role="tablist"
                  aria-label="Choose device type for install instructions"
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800"
                >
                  {guideTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        activeTab === tab.id
                          ? 'bg-slate-800 text-white border border-slate-700'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.id === 'mobile' ? (
                        <Smartphone className="w-3.5 h-3.5" />
                      ) : (
                        <Monitor className="w-3.5 h-3.5" />
                      )}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                <div role="tabpanel" className="space-y-3">
                  {currentTabContent.sections.map((section) => (
                    <div
                      key={section.title}
                      className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-1">
                        <h3 className="text-xs font-bold text-white">{section.title}</h3>
                        <span className="text-[11px] text-slate-400">{section.subtitle}</span>
                      </div>
                      <ol className="space-y-1.5 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
                        {section.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </div>

              {/* Readiness Checklist & Copy App Link */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-800 pt-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${manifestLinked ? 'text-emerald-400' : 'text-slate-600'}`}
                    />
                    Manifest {manifestLinked ? 'ready' : 'missing'}
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${serviceWorkerReady ? 'text-emerald-400' : 'text-amber-400'}`}
                    />
                    Offline SW {serviceWorkerReady ? 'active' : 'registering'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedUrl ? (
                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedUrl ? 'Link Copied' : 'Copy App Link'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
