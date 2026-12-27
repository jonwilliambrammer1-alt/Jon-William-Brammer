export type InstallPlatformId =
  | 'ios-safari'
  | 'ios-other'
  | 'android-chromium'
  | 'desktop-chromium'
  | 'desktop-safari'
  | 'desktop-firefox'
  | 'other';

export interface InstallPlatformInfo {
  id: InstallPlatformId;
  deviceType: 'mobile' | 'desktop';
  label: string;
  supportsNativePrompt: boolean;
  steps: string[];
  note: string;
}

export interface InstallGuideTab {
  id: 'mobile' | 'desktop';
  label: string;
  sections: Array<{
    title: string;
    subtitle: string;
    steps: string[];
  }>;
}

export function detectInstallPlatform(
  userAgent: string,
  maxTouchPoints = 0
): InstallPlatformId {
  const ua = (userAgent || '').toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && maxTouchPoints > 1);

  if (isIOS) {
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|opios/.test(ua);
    return isSafari ? 'ios-safari' : 'ios-other';
  }

  if (/android/.test(ua)) {
    return 'android-chromium';
  }

  if (/edg\/|chrome\/|chromium\/|brave/.test(ua)) {
    return 'desktop-chromium';
  }

  if (/safari/.test(ua) && !/chrome|chromium|android/.test(ua)) {
    return 'desktop-safari';
  }

  if (/firefox/.test(ua)) {
    return 'desktop-firefox';
  }

  return 'other';
}

export function isStandaloneDisplayMode(params: {
  matchMediaStandalone?: boolean;
  navigatorStandalone?: boolean;
  referrer?: string;
}): boolean {
  if (params.matchMediaStandalone) return true;
  if (params.navigatorStandalone) return true;
  if (typeof params.referrer === 'string' && params.referrer.startsWith('android-app://')) {
    return true;
  }
  return false;
}

export function getInstallPlatformInfo(platformId: InstallPlatformId): InstallPlatformInfo {
  switch (platformId) {
    case 'ios-safari':
      return {
        id: platformId,
        deviceType: 'mobile',
        label: 'iPhone / iPad (Safari)',
        supportsNativePrompt: false,
        steps: [
          'Tap the Share button (square with upward arrow) in the Safari toolbar.',
          'Scroll down and choose "Add to Home Screen".',
          'Confirm the name "APEX-SYNAPSE" and tap "Add".',
        ],
        note: 'Launches full-screen with its own home screen icon and cached offline shell.',
      };
    case 'ios-other':
      return {
        id: platformId,
        deviceType: 'mobile',
        label: 'iPhone / iPad (Open in Safari)',
        supportsNativePrompt: false,
        steps: [
          'Copy the app URL below and open it in Safari on your device.',
          'Tap the Share button in Safari, then choose "Add to Home Screen".',
          'Tap "Add" to install APEX-SYNAPSE on your home screen.',
        ],
        note: 'iOS requires Safari to install Progressive Web Apps to the home screen.',
      };
    case 'android-chromium':
      return {
        id: platformId,
        deviceType: 'mobile',
        label: 'Android (Chrome / Edge)',
        supportsNativePrompt: true,
        steps: [
          'Tap the "Install Now" button above when available for 1-tap installation.',
          'Or open the browser menu (three dots) in the top-right corner.',
          'Tap "Install app" or "Add to Home screen" and confirm.',
        ],
        note: 'Includes home screen shortcuts for Live Burn Notice, Tactical Grid, and AI Core.',
      };
    case 'desktop-chromium':
      return {
        id: platformId,
        deviceType: 'desktop',
        label: 'Desktop (Chrome / Edge / Brave)',
        supportsNativePrompt: true,
        steps: [
          'Click the "Install Now" button above if the browser prompt is ready.',
          'Or click the install icon on the right side of the browser address bar.',
          'Click "Install" to launch APEX-SYNAPSE in its own standalone desktop window.',
        ],
        note: 'Pins to your taskbar, dock, or Start menu with offline shell caching and live notifications.',
      };
    case 'desktop-safari':
      return {
        id: platformId,
        deviceType: 'desktop',
        label: 'macOS (Safari)',
        supportsNativePrompt: false,
        steps: [
          'Click "File" in the macOS Safari menu bar.',
          'Choose "Add to Dock…".',
          'Confirm the name "APEX-SYNAPSE" and click "Add".',
        ],
        note: 'Adds a dedicated app icon directly to your macOS Dock (Safari 17+).',
      };
    case 'desktop-firefox':
      return {
        id: platformId,
        deviceType: 'desktop',
        label: 'Desktop (Firefox)',
        supportsNativePrompt: false,
        steps: [
          'Copy the app URL below and open it in Chrome, Edge, or Brave for full window installation.',
          'Or bookmark this page and pin the tab inside Firefox for instant startup.',
        ],
        note: 'Desktop Firefox supports the cached offline service worker, while Chromium browsers provide native app window install.',
      };
    default:
      return {
        id: platformId,
        deviceType: 'desktop',
        label: 'Mobile or Desktop Browser',
        supportsNativePrompt: false,
        steps: [
          'Use the browser menu and select "Install app" or "Add to Home screen".',
          'On iPhone/iPad, open in Safari → Share → "Add to Home Screen".',
          'On Desktop Chrome or Edge, click the install icon in the address bar.',
        ],
        note: 'Works offline with cached shell assets once installed.',
      };
  }
}

export function getInstallGuideTabs(): InstallGuideTab[] {
  return [
    {
      id: 'mobile',
      label: 'Mobile Install',
      sections: [
        {
          title: 'iPhone & iPad (Safari)',
          subtitle: 'iOS Home Screen App',
          steps: [
            'Open this app in Safari (not inside an embedded viewer).',
            'Tap the Share button at the bottom or top toolbar.',
            'Scroll down and select "Add to Home Screen", then tap "Add".',
          ],
        },
        {
          title: 'Android (Chrome / Edge / Samsung Internet)',
          subtitle: 'Native WebAPK Install',
          steps: [
            'Tap "Install Now" if shown, or tap the browser menu (⋮).',
            'Select "Install app" or "Add to Home screen".',
            'Confirm to add APEX-SYNAPSE and its quick-launch shortcuts to your launcher.',
          ],
        },
      ],
    },
    {
      id: 'desktop',
      label: 'Desktop Install',
      sections: [
        {
          title: 'Windows / macOS / Linux (Chrome, Edge, Brave)',
          subtitle: 'Standalone Desktop Window',
          steps: [
            'Click "Install Now" in this dialog when prompted by your browser.',
            'Or click the Install App icon on the right side of the address bar.',
            'Confirm to launch APEX-SYNAPSE in its own window with taskbar/dock pin.',
          ],
        },
        {
          title: 'macOS (Safari 17+)',
          subtitle: 'Dock Web App',
          steps: [
            'Open this URL in Safari on macOS.',
            'Click File → "Add to Dock…" in the top menu bar.',
            'Click "Add" to create a dedicated Dock icon.',
          ],
        },
      ],
    },
  ];
}

export function getDefaultGuideTab(platformId: InstallPlatformId): 'mobile' | 'desktop' {
  return getInstallPlatformInfo(platformId).deviceType;
}

export function resolveInstallButtonState(params: {
  isInstalled: boolean;
  hasDeferredPrompt: boolean;
}): 'hidden-installed' | 'native-prompt' | 'guided-modal' {
  if (params.isInstalled) return 'hidden-installed';
  if (params.hasDeferredPrompt) return 'native-prompt';
  return 'guided-modal';
}
