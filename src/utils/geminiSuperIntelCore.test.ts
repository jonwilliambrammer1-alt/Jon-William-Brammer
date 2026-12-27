import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ML_DATASET_PRESETS,
  computeFeatureStats,
  computeTopCorrelations,
  evaluateBaselineModel,
  normalizeGeminiAiReply,
  normalizeGeminiMlAdvice,
  parseCsvNumericDataset,
  pearsonCorrelation,
} from './geminiSuperIntelCore';

test('parseCsvNumericDataset parses valid presets and skips malformed rows', () => {
  const preset = ML_DATASET_PRESETS[0];
  const parsed = parseCsvNumericDataset(preset.csv);
  assert.equal(parsed.error, null);
  assert.equal(parsed.numericColumns.length, 4);
  assert.equal(parsed.rows.length, 14);
  assert.equal(parsed.skippedRows, 0);

  const messy = parseCsvNumericDataset('a,b\n1,2\nbad,row\n3,4');
  assert.equal(messy.error, null);
  assert.equal(messy.rows.length, 2);
  assert.equal(messy.skippedRows, 1);

  const tooShort = parseCsvNumericDataset('a,b\n1,2');
  assert.notEqual(tooShort.error, null);
});

test('feature statistics and anomaly counts compute accurately', () => {
  const parsed = parseCsvNumericDataset(ML_DATASET_PRESETS[0].csv);
  const stats = computeFeatureStats(parsed.rows, parsed.numericColumns);
  const latencyStat = stats.find((s) => s.column === 'latency_ms');
  assert.ok(latencyStat);
  assert.equal(latencyStat.count, 14);
  assert.ok(latencyStat.outlierCount >= 1);
  assert.ok(latencyStat.max > latencyStat.mean);
});

test('pearson correlation and top pair ranking match expected relationships', () => {
  assert.equal(pearsonCorrelation([1, 2, 3, 4], [2, 4, 6, 8]), 1);
  assert.equal(pearsonCorrelation([1, 2, 3, 4], [8, 6, 4, 2]), -1);

  const parsed = parseCsvNumericDataset(ML_DATASET_PRESETS[1].csv);
  const top = computeTopCorrelations(parsed.rows, parsed.numericColumns, 3);
  assert.equal(top.length, 3);
  assert.ok(Math.abs(top[0].r) > 0.95);
});

test('baseline evaluation covers regression, classification, and anomaly modes', () => {
  const anomalyData = parseCsvNumericDataset(ML_DATASET_PRESETS[0].csv);
  const anomalyStats = computeFeatureStats(anomalyData.rows, anomalyData.numericColumns);
  const anomalyEval = evaluateBaselineModel(
    anomalyData.rows,
    anomalyData.numericColumns,
    'anomaly',
    null,
    anomalyStats
  );
  assert.ok(anomalyEval.primaryMetricValue.includes('/ 14'));

  const regData = parseCsvNumericDataset(ML_DATASET_PRESETS[1].csv);
  const regStats = computeFeatureStats(regData.rows, regData.numericColumns);
  const regEval = evaluateBaselineModel(
    regData.rows,
    regData.numericColumns,
    'regression',
    'power_kw',
    regStats
  );
  assert.ok(Number(regEval.primaryMetricValue) > 0.95);

  const clsData = parseCsvNumericDataset(ML_DATASET_PRESETS[2].csv);
  const clsStats = computeFeatureStats(clsData.rows, clsData.numericColumns);
  const clsEval = evaluateBaselineModel(
    clsData.rows,
    clsData.numericColumns,
    'classification',
    'at_risk',
    clsStats
  );
  assert.equal(clsEval.primaryMetricValue, '100.0%');
});

test('Gemini response normalizers validate required fields safely', () => {
  assert.equal(normalizeGeminiMlAdvice({}), null);
  const ml = normalizeGeminiMlAdvice({
    recommendedModel: 'Gradient Boosted Trees',
    architectureSummary: 'Use shallow trees with L2 regularization.',
    hyperparameters: ['learning_rate=0.05', 42, 'max_depth=4'],
    featureEngineering: ['Log-transform latency'],
    validationChecklist: ['Stratified k-fold CV'],
    pythonSnippet: 'print("ok")',
  });
  assert.ok(ml);
  assert.deepEqual(ml.hyperparameters, ['learning_rate=0.05', 'max_depth=4']);

  assert.equal(normalizeGeminiAiReply({ reasoningSteps: [] }), null);
  const ai = normalizeGeminiAiReply({
    executiveSummary: 'Use layered validation.',
    reasoningSteps: ['Step 1', 'Step 2'],
    actionPlan: ['Build baseline'],
    risksAndChecks: ['Watch for leakage'],
  });
  assert.ok(ai);
  assert.equal(ai.reasoningSteps.length, 2);
});
