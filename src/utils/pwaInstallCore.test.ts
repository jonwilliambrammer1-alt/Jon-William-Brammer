import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectInstallPlatform,
  getDefaultGuideTab,
  getInstallGuideTabs,
  getInstallPlatformInfo,
  isStandaloneDisplayMode,
  resolveInstallButtonState,
} from './pwaInstallCore';

test('detectInstallPlatform identifies mobile and desktop browsers accurately', () => {
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    ),
    'ios-safari'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      5
    ),
    'ios-safari'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1'
    ),
    'ios-other'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'
    ),
    'android-chromium'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'
    ),
    'desktop-chromium'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      0
    ),
    'desktop-safari'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0'
    ),
    'desktop-firefox'
  );
});

test('isStandaloneDisplayMode checks media query, iOS standalone flag, and TWA referrer', () => {
  assert.equal(isStandaloneDisplayMode({}), false);
  assert.equal(isStandaloneDisplayMode({ matchMediaStandalone: true }), true);
  assert.equal(isStandaloneDisplayMode({ navigatorStandalone: true }), true);
  assert.equal(
    isStandaloneDisplayMode({ referrer: 'android-app://com.google.android.apps.chrome' }),
    true
  );
});

test('install button state and guide tabs expose both mobile and desktop options', () => {
  assert.equal(
    resolveInstallButtonState({ isInstalled: true, hasDeferredPrompt: true }),
    'hidden-installed'
  );
  assert.equal(
    resolveInstallButtonState({ isInstalled: false, hasDeferredPrompt: true }),
    'native-prompt'
  );
  assert.equal(
    resolveInstallButtonState({ isInstalled: false, hasDeferredPrompt: false }),
    'guided-modal'
  );

  assert.equal(getDefaultGuideTab('ios-safari'), 'mobile');
  assert.equal(getDefaultGuideTab('android-chromium'), 'mobile');
  assert.equal(getDefaultGuideTab('desktop-chromium'), 'desktop');
  assert.equal(getDefaultGuideTab('desktop-safari'), 'desktop');

  const tabs = getInstallGuideTabs();
  assert.equal(tabs.length, 2);
  assert.ok(tabs.some((t) => t.id === 'mobile' && t.sections.length >= 2));
  assert.ok(tabs.some((t) => t.id === 'desktop' && t.sections.length >= 2));

  const iosInfo = getInstallPlatformInfo('ios-safari');
  assert.equal(iosInfo.supportsNativePrompt, false);
  assert.ok(iosInfo.steps.length >= 3);
});
