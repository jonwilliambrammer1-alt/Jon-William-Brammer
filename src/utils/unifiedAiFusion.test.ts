import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnifiedAiRegistry,
  buildUnifiedConsensusInput,
  filterRegistryEngines,
  selectEnginesForSynthesis,
} from './unifiedAiFusion';

test('buildUnifiedAiRegistry marks only engines with configured env keys as live and keeps unconfigured vendors on standby', () => {
  const snapshot = buildUnifiedAiRegistry(
    {
      GEMINI_API_KEY: 'live-gemini-key',
      OPENAI_API_KEY: 'live-openai-key',
      ANTHROPIC_API_KEY: '',
    },
    '2026-12-18T03:00:00.000Z'
  );

  assert.equal(snapshot.masterStatus, 'online');
  const geminiH = snapshot.engines.find((e) => e.id === 'google-gemini-hydrogen');
  const openai = snapshot.engines.find((e) => e.id === 'openai-live');
  const anthropic = snapshot.engines.find((e) => e.id === 'anthropic-live');
  const hydra = snapshot.engines.find((e) => e.id === 'apex-hydra-fusion');

  assert.equal(geminiH?.status, 'live');
  assert.equal(openai?.status, 'live');
  assert.equal(anthropic?.status, 'standby');
  assert.equal(hydra?.status, 'live');
  assert.equal(snapshot.standbyEngineCount, 4); // anthropic, xai, deepseek, mistral
});

test('buildUnifiedAiRegistry sets masterStatus offline when GEMINI_API_KEY is absent', () => {
  const snapshot = buildUnifiedAiRegistry({});
  assert.equal(snapshot.masterStatus, 'offline');
  assert.equal(snapshot.liveEngineCount, 0);
  assert.equal(snapshot.standbyEngineCount, snapshot.totalRegisteredEngines);
});

test('selectEnginesForSynthesis skips standby providers even when requested and scopes correctly by mode', () => {
  const registry = buildUnifiedAiRegistry({
    GEMINI_API_KEY: 'live-gemini',
    DEEPSEEK_API_KEY: 'live-deepseek',
  });

  const selectedWithStandbyRequest = selectEnginesForSynthesis({
    registry,
    mode: 'all-active-sync',
    requestedEngineIds: ['google-gemini-hydrogen', 'openai-live', 'deepseek-live'],
  });
  assert.deepEqual(
    selectedWithStandbyRequest.map((e) => e.id),
    ['google-gemini-hydrogen', 'deepseek-live']
  );

  const cloudOnly = selectEnginesForSynthesis({
    registry,
    mode: 'cloud-providers-consensus',
  });
  assert.ok(cloudOnly.every((e) => e.category === 'external-developer'));
  assert.ok(cloudOnly.some((e) => e.id === 'deepseek-live'));

  const securityComms = selectEnginesForSynthesis({
    registry,
    mode: 'security-comms-defense',
  });
  assert.ok(securityComms.some((e) => e.id === 'apex-comms-rf-line'));
  assert.ok(securityComms.some((e) => e.id === 'apex-firstnet-neurogov'));
  assert.ok(!securityComms.some((e) => e.id === 'apex-python-cs'));
});

test('filterRegistryEngines filters by status and search text across developer, model, and specialty', () => {
  const registry = buildUnifiedAiRegistry({
    GEMINI_API_KEY: 'live-gemini',
    XAI_API_KEY: 'live-xai',
  });

  const xaiResults = filterRegistryEngines(registry.engines, 'xai', 'live');
  assert.equal(xaiResults.length, 1);
  assert.equal(xaiResults[0].id, 'xai-live');

  const standbyAnthropic = filterRegistryEngines(registry.engines, 'claude', 'standby');
  assert.equal(standbyAnthropic.length, 1);
  assert.equal(standbyAnthropic[0].developer, 'Anthropic');
});

test('buildUnifiedConsensusInput formats fulfilled developer contributions and excludes error entries', () => {
  const prompt = buildUnifiedConsensusInput({
    directive: 'Unify RF transponder telemetry with Python autonomous watchdog.',
    mode: 'coding-architecture',
    contributions: [
      {
        engineId: 'google-gemini-hydrogen',
        engineName: 'Gemini 4 Hydrogen',
        developer: 'Google DeepMind',
        category: 'external-developer',
        modelUsed: 'gemini-4-hydrogen',
        status: 'ok',
        latencyMs: 320,
        summary: 'Validated Gemini synthesis output.',
        sha256: 'abc',
      },
      {
        engineId: 'openai-live',
        engineName: 'OpenAI GPT Core',
        developer: 'OpenAI',
        category: 'external-developer',
        modelUsed: 'gpt-4.1-mini',
        status: 'error',
        latencyMs: 1200,
        summary: '',
        sha256: '',
        errorMessage: 'Upstream HTTP 429',
      },
    ],
  });

  assert.match(prompt, /Google DeepMind — Gemini 4 Hydrogen/);
  assert.match(prompt, /ACTIVE CONTRIBUTIONS \(1\)/);
  assert.doesNotMatch(prompt, /OpenAI GPT Core/);
});
