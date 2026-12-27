import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GeminiModelRouter,
  isRateLimitError,
  isTransientError,
  parseRetryAfterMs,
} from './geminiRouter';

test('isRateLimitError detects 429 status and quota messages', () => {
  assert.equal(isRateLimitError({ status: 429 }), true);
  assert.equal(
    isRateLimitError(
      new Error(
        '429 Rate limit exceeded for model gemini-4-hydrogen (limit: 5 requests per minute on Free Tier). Please retry in 40s'
      )
    ),
    true
  );
  assert.equal(isRateLimitError(new Error('RESOURCE_EXHAUSTED')), true);
  assert.equal(isRateLimitError(new Error('Invalid prompt argument')), false);
});

test('isTransientError identifies 503 and timeout errors as transient', () => {
  assert.equal(isTransientError({ status: 503 }), true);
  assert.equal(isTransientError(new Error('Service temporarily unavailable')), true);
  assert.equal(isTransientError(new Error('Invalid JSON schema')), false);
});

test('parseRetryAfterMs extracts seconds/minutes from Gemini 429 errors', () => {
  const err40s = new Error(
    '429 Rate limit exceeded for model gemini-4-hydrogen. Please retry in 40s or upgrade.'
  );
  assert.equal(parseRetryAfterMs(err40s), 41_000);

  const err2m = new Error('Please retry in 1.5m');
  assert.equal(parseRetryAfterMs(err2m), 91_000);

  const errUnknown = new Error('Unknown error');
  assert.equal(parseRetryAfterMs(errUnknown, 55_000), 55_000);
});

test('GeminiModelRouter enforces soft RPM cap and recovers after window expires', () => {
  let now = 1_000_000;
  const router = new GeminiModelRouter({
    hydrogenRpmLimit: 4,
    windowMs: 60_000,
    clock: { now: () => now },
  });

  // First 4 calls allow gemini-4-hydrogen first
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(router.selectModels(), ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
    router.recordAttempt('gemini-4-hydrogen');
    now += 1000;
  }

  // 5th call within 60s overflows cleanly to flash-lite without hitting gemini-4-hydrogen
  assert.deepEqual(router.selectModels(), ['gemini-3.5-flash-lite']);

  // Advance past the 60s window
  now += 61_000;
  assert.deepEqual(router.selectModels(), ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
});

test('GeminiModelRouter enters cooldown on 429 and avoids repeating failed calls', () => {
  let now = 2_000_000;
  const router = new GeminiModelRouter({
    hydrogenRpmLimit: 4,
    windowMs: 60_000,
    clock: { now: () => now },
  });

  router.recordAttempt('gemini-4-hydrogen');
  router.recordRateLimit(
    'gemini-4-hydrogen',
    new Error('429 Rate limit exceeded for model gemini-4-hydrogen. Please retry in 40s.')
  );

  // Immediately after 429, hydrogen is skipped for ~41s
  assert.deepEqual(router.selectModels(), ['gemini-3.5-flash-lite']);
  assert.ok(router.getRemainingCooldownMs('gemini-4-hydrogen') >= 40_000);

  // Halfway through cooldown, still skipped
  now += 20_000;
  assert.deepEqual(router.selectModels(), ['gemini-3.5-flash-lite']);

  // After cooldown expires, hydrogen becomes eligible again
  now += 22_000;
  assert.equal(router.getRemainingCooldownMs('gemini-4-hydrogen'), 0);
  assert.deepEqual(router.selectModels(), ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
});

test('GeminiModelRouter routes secondary parallel Hydra heads to flash-lite', () => {
  const router = new GeminiModelRouter();
  assert.deepEqual(router.selectModels({ slotIndex: 0 }), ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
  assert.deepEqual(router.selectModels({ slotIndex: 1 }), ['gemini-3.5-flash-lite']);
  assert.deepEqual(router.selectModels({ slotIndex: 2 }), ['gemini-3.5-flash-lite']);
  assert.deepEqual(router.selectModels({ slotIndex: 3 }), ['gemini-3.5-flash-lite']);
});

test('GeminiModelRouter prioritizes gemini-helium when requested and falls back on cooldown', () => {
  let now = 5_000_000;
  const router = new GeminiModelRouter({ clock: { now: () => now } });
  assert.deepEqual(router.selectModels({ preferredModel: 'gemini-helium' }), [
    'gemini-helium',
    'gemini-3.5-flash-lite',
  ]);
  router.recordRateLimit(
    'gemini-helium',
    new Error('429 Rate limit exceeded. Please retry in 20s.')
  );
  assert.deepEqual(router.selectModels({ preferredModel: 'gemini-helium' }), [
    'gemini-3.5-flash-lite',
  ]);
  now += 22_000;
  assert.deepEqual(router.selectModels({ preferredModel: 'gemini-helium' }), [
    'gemini-helium',
    'gemini-3.5-flash-lite',
  ]);
});
