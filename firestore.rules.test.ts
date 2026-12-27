import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesPath = fs.existsSync('firestore.rules') ? 'firestore.rules' : 'DRAFT_firestore.rules';
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('rules start with rules_version 2 and default-deny safety net', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('every blueprint collection has a matching security rule block', () => {
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const pattern = collectionPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      rulesText,
      new RegExp(`match\\s+${pattern}\\s*\\{`),
      `Missing match block for ${collectionPath}`
    );
  }
});

test('rules enforce verified email, ownerId immutability, server timestamps, and strict keys', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /keys\(\)\.hasAll\(/);
  assert.match(rulesText, /keys\(\)\.hasOnly\(/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesText, /allow list: if isOwner\(userId\) && existing\(\)\.ownerId == request\.auth\.uid;/);
});

test('Dirty Dozen attack invariants are blocked structurally in rules', () => {
  // #1 unauth read, #2 unverified email, #3 cross-user profile PII read
  assert.match(rulesText, /match \/users\/\{userId\}\/profile\/\{docId\}[\s\S]*?allow get: if isOwner\(userId\) && isValidId\(docId\) && docId == 'info';/);
  assert.match(rulesText, /match \/users\/\{userId\}\/profile\/\{docId\}[\s\S]*?allow list: if false;/);
  // #4-#6 identity spoofing / shadow keys / owner reassignment
  assert.match(rulesText, /data\.ownerId == request\.auth\.uid/);
  // #8 immutable voice command logs
  assert.match(rulesText, /match \/users\/\{userId\}\/voiceCommands\/\{logId\}[\s\S]*?allow update: if false;/);
  // #9 ID poisoning guard
  assert.match(rulesText, /id\.size\(\) <= 128 && id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  // #10 bounded title length matching blueprint maxLength=160
  const titleMax = blueprint.entities.RecipeRecord.properties.title.maxLength;
  assert.match(rulesText, new RegExp(`isNonEmptyString\\(data\\.title,\\s*${titleMax}\\)`));
  // #11 enum validation matching blueprint activeMainTab
  const validTabs = blueprint.entities.WorkspaceMeta.properties.activeMainTab.enum;
  for (const tab of validTabs) {
    assert.ok(rulesText.includes(`'${tab}'`), `Missing tab enum ${tab}`);
  }
});
