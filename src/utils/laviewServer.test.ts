import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LaViewVaultServer } from './laviewServer';

function createTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'laview-vault-test-'));
}

test('setup, login, wrong-password rejection, profile CRUD, checklist, and logout flow', async () => {
  const dir = createTempDir();
  try {
    const server = new LaViewVaultServer(dir);

    assert.equal(server.getStatus(undefined).configured, false);
    assert.equal(server.getStatus(undefined).authenticated, false);

    // Reject unauthenticated profile creation
    const unauthAdd = server.addProfile(undefined, {
      name: 'Gate Cam',
      deviceType: 'nvr-local',
      region: 'us',
      hostOrP2p: '192.168.1.80',
      port: 80,
    });
    assert.equal(unauthAdd.ok, false);
    assert.equal(unauthAdd.status, 401);

    // First-run setup
    const setup = await server.setupAccount({
      email: 'owner@example.com',
      password: 'CorrectHorsePassword1!',
      region: 'us',
    });
    assert.equal(setup.ok, true);
    if (!setup.ok) return;

    const authHeader = `Bearer ${setup.token}`;

    // Second setup attempt must be blocked
    const dupSetup = await server.setupAccount({
      email: 'attacker@example.com',
      password: 'AnotherPassword123',
      region: 'us',
    });
    assert.equal(dupSetup.ok, false);
    assert.equal(dupSetup.status, 409);

    // Password is never stored in plaintext on disk
    const rawDisk = fs.readFileSync(path.join(dir, 'laview_vault.json'), 'utf-8');
    assert.equal(rawDisk.includes('CorrectHorsePassword1!'), false);

    // Add & delete device profile while authenticated
    const added = server.addProfile(authHeader, {
      name: 'Front Porch NVR',
      deviceType: 'nvr-local',
      region: 'us',
      hostOrP2p: '192.168.1.120',
      port: 80,
      username: 'admin',
    });
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(added.profiles.length, 1);

    const toggled = server.toggleChecklistStep(authHeader, 'open-portal');
    assert.equal(toggled.ok, true);
    if (toggled.ok) {
      assert.deepEqual(toggled.completedSteps, ['open-portal']);
    }

    // Wrong password rejected
    const badLogin = await server.login(
      { email: 'owner@example.com', password: 'WrongPassword!' },
      'test-client'
    );
    assert.equal(badLogin.ok, false);
    assert.equal(badLogin.status, 401);

    // Logout revokes token
    server.logout(authHeader);
    assert.equal(server.getStatus(authHeader).authenticated, false);

    // Re-login succeeds and preserves profile + checklist
    const login = await server.login(
      { email: 'owner@example.com', password: 'CorrectHorsePassword1!', region: 'eu' },
      'test-client'
    );
    assert.equal(login.ok, true);
    if (!login.ok) return;
    assert.equal(login.account.region, 'eu');
    assert.equal(login.profiles.length, 1);
    assert.deepEqual(login.completedSteps, ['open-portal']);

    const newAuth = `Bearer ${login.token}`;
    const deleted = server.deleteProfile(newAuth, added.profile.id);
    assert.equal(deleted.ok, true);
    if (deleted.ok) assert.equal(deleted.profiles.length, 0);

    // Password rotation invalidates old token
    const rotated = await server.changePassword(newAuth, {
      currentPassword: 'CorrectHorsePassword1!',
      newPassword: 'BrandNewStrongPassword9!',
    });
    assert.equal(rotated.ok, true);
    assert.equal(server.getStatus(newAuth).authenticated, false);
    if (rotated.ok) {
      assert.equal(server.getStatus(`Bearer ${rotated.token}`).authenticated, true);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('login rate limiting locks out repeated failed attempts', async () => {
  const dir = createTempDir();
  try {
    const server = new LaViewVaultServer(dir);
    await server.setupAccount({
      email: 'owner@example.com',
      password: 'ValidPassword123!',
      region: 'us',
    });

    for (let i = 0; i < 8; i += 1) {
      const fail = await server.login(
        { email: 'owner@example.com', password: 'nope' },
        'brute-force-client'
      );
      assert.equal(fail.status, 401);
    }

    const blocked = await server.login(
      { email: 'owner@example.com', password: 'ValidPassword123!' },
      'brute-force-client'
    );
    assert.equal(blocked.ok, false);
    assert.equal(blocked.status, 429);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
