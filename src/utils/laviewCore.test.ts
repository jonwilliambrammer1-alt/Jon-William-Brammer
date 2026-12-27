import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeviceAccessUrl,
  computeChecklistProgress,
  getPortalLinks,
  isSafeHostOrP2p,
  parseDevicePort,
  validateDeviceInput,
  validateLaViewEmail,
  validateLaViewPassword,
} from './laviewCore';

test('email validation accepts valid addresses and rejects invalid input', () => {
  assert.equal(validateLaViewEmail('user@example.com'), null);
  assert.equal(validateLaViewEmail('  Owner@LaView.NET  '), null);
  assert.notEqual(validateLaViewEmail('not-an-email'), null);
  assert.notEqual(validateLaViewEmail(''), null);
});

test('password validation enforces length on setup only', () => {
  assert.equal(validateLaViewPassword('strongPass123', 'setup'), null);
  assert.notEqual(validateLaViewPassword('short', 'setup'), null);
  assert.equal(validateLaViewPassword('short', 'login'), null);
  assert.notEqual(validateLaViewPassword('', 'login'), null);
});

test('port parsing validates numeric bounds', () => {
  assert.deepEqual(parseDevicePort(''), { port: undefined, error: null });
  assert.deepEqual(parseDevicePort('80'), { port: 80, error: null });
  assert.deepEqual(parseDevicePort(8443), { port: 8443, error: null });
  assert.notEqual(parseDevicePort('0').error, null);
  assert.notEqual(parseDevicePort('70000').error, null);
  assert.notEqual(parseDevicePort('abc').error, null);
});

test('host validation blocks schemes, slashes, and whitespace', () => {
  assert.equal(isSafeHostOrP2p('192.168.1.120'), true);
  assert.equal(isSafeHostOrP2p('nvr.home.local'), true);
  assert.equal(isSafeHostOrP2p('LV-P2P-994821'), true);
  assert.equal(isSafeHostOrP2p('javascript:alert(1)'), false);
  assert.equal(isSafeHostOrP2p('javascript:void'), false);
  assert.equal(isSafeHostOrP2p('http://192.168.1.1'), false);
  assert.equal(isSafeHostOrP2p('192.168.1.1/admin'), false);
  assert.equal(isSafeHostOrP2p('bad host'), false);
});

test('device URL builder returns only safe http/https URLs', () => {
  assert.equal(
    buildDeviceAccessUrl({
      deviceType: 'wifi-cloud',
      region: 'us',
      hostOrP2p: 'front-cam',
    }),
    'https://ipc-us.ismartlife.me'
  );
  assert.equal(
    buildDeviceAccessUrl({
      deviceType: 'nvr-local',
      region: 'us',
      hostOrP2p: '192.168.1.120',
      port: 80,
    }),
    'http://192.168.1.120/'
  );
  assert.equal(
    buildDeviceAccessUrl({
      deviceType: 'nvr-local',
      region: 'us',
      hostOrP2p: '192.168.1.120',
      port: 8443,
    }),
    'https://192.168.1.120:8443/'
  );
  assert.equal(
    buildDeviceAccessUrl({
      deviceType: 'nvms-p2p',
      region: 'us',
      hostOrP2p: 'P2P-12345',
    }),
    null
  );
  assert.equal(
    buildDeviceAccessUrl({
      deviceType: 'nvr-local',
      region: 'us',
      hostOrP2p: 'javascript:alert(1)',
    }),
    null
  );
});

test('validateDeviceInput normalizes valid profile and rejects invalid port', () => {
  const valid = validateDeviceInput({
    name: '  Driveway NVR  ',
    deviceType: 'nvr-local',
    region: 'us',
    hostOrP2p: '192.168.1.50',
    port: '8080',
    username: 'admin',
  });
  assert.equal(valid.error, null);
  assert.equal(valid.normalized?.name, 'Driveway NVR');
  assert.equal(valid.normalized?.port, 8080);

  const invalid = validateDeviceInput({
    name: 'Bad Port Cam',
    deviceType: 'nvr-local',
    region: 'us',
    hostOrP2p: '192.168.1.50',
    port: '99999',
  });
  assert.notEqual(invalid.error, null);
});

test('portal links and checklist progress match regional configuration', () => {
  const euLinks = getPortalLinks('eu');
  assert.equal(euLinks[0]?.url, 'https://ipc-eu.ismartlife.me');
  assert.deepEqual(computeChecklistProgress(['open-portal', 'open-portal', 'unknown']), {
    completed: 1,
    total: 4,
    percent: 25,
  });
});
