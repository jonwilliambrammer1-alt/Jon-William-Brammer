import { useEffect, useState } from 'react';
import {
  detectInstallPlatform,
  getInstallPlatformInfo,
  isStandaloneDisplayMode,
  type InstallPlatformId,
} from './pwaInstallCore';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [platformId, setPlatformId] = useState<InstallPlatformId>('other');
  const [serviceWorkerReady, setServiceWorkerReady] = useState(false);
  const [manifestLinked, setManifestLinked] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<'accepted' | 'dismissed' | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone = isStandaloneDisplayMode({
      matchMediaStandalone: window.matchMedia?.('(display-mode: standalone)').matches,
      navigatorStandalone: (window.navigator as unknown as { standalone?: boolean }).standalone === true,
      referrer: document.referrer,
    });
    setIsInstalled(standalone);

    const detected = detectInstallPlatform(
      window.navigator.userAgent,
      window.navigator.maxTouchPoints || 0
    );
    setPlatformId(detected);

    setManifestLinked(Boolean(document.querySelector('link[rel="manifest"]')));

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          setServiceWorkerReady(Boolean(reg));
        })
        .catch(() => {});

      navigator.serviceWorker.ready
        .then(() => setServiceWorkerReady(true))
        .catch(() => {});
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setLastOutcome('accepted');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setLastOutcome(outcome);
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return outcome;
    } catch {
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    platformId,
    platformInfo: getInstallPlatformInfo(platformId),
    serviceWorkerReady,
    manifestLinked,
    lastOutcome,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
