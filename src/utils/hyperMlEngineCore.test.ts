import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HYPER_ML_PRESETS,
  normalizeGeminiHyperMlSynthesis,
  predictWithTrainedState,
  runHyperMlEngine,
} from './hyperMlEngineCore.ts';

test('regression tournament trains Ridge, Poly Ridge, k-NN and beats baseline', () => {
  const preset = HYPER_ML_PRESETS.find((p) => p.task === 'regression')!;
  const res = runHyperMlEngine(
    preset.csv,
    {
      task: 'regression',
      targetColumn: preset.targetColumn,
      testRatio: 0.25,
      ridgeLambda: 0.5,
      kNeighbors: 3,
      anomalyZThreshold: 2.0,
      seed: 42,
    },
    preset.name
  );

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.report.leaderboard.length, 4);
  assert.ok(res.report.winner.primaryScore > 0.85, `Expected strong R^2, got ${res.report.winner.primaryScore}`);
  assert.notEqual(res.report.winner.id, 'mean-baseline');
  assert.equal(res.report.regressionPoints.length, res.report.testRows);
  assert.equal(res.report.featureImportances.length, res.report.featureColumns.length);

  // Live predictor returns realistic throughput
  const pred = predictWithTrainedState(res.report.predictor, {
    cpu_pct: 55,
    mem_pct: 61,
    queue_depth: 16,
    workers: 8,
    rtt_ms: 25,
  });
  assert.ok(pred.rawOutput > 500 && pred.rawOutput < 1400, `Unexpected prediction: ${pred.rawOutput}`);
});

test('classification tournament trains Logistic, k-NN, Centroid with loss curve and confusion matrix', () => {
  const preset = HYPER_ML_PRESETS.find((p) => p.task === 'classification')!;
  const res = runHyperMlEngine(
    preset.csv,
    {
      task: 'classification',
      targetColumn: preset.targetColumn,
      testRatio: 0.3,
      ridgeLambda: 0.5,
      kNeighbors: 3,
      anomalyZThreshold: 2.0,
      seed: 17,
    },
    preset.name
  );

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.report.leaderboard.length, 4);
  assert.ok(res.report.lossCurve.length >= 10);
  // Loss should decrease across gradient descent epochs
  assert.ok(res.report.lossCurve[res.report.lossCurve.length - 1].loss < res.report.lossCurve[0].loss);
  assert.ok(res.report.confusionMatrix !== null);
  assert.ok(res.report.winner.primaryScore >= 0.8, `Expected strong F1, got ${res.report.winner.primaryScore}`);
  assert.ok(res.report.featureImportances[0].importance > 0, 'Expected non-zero feature importance ranking');
  assert.ok(res.report.importanceSource === 'permutation' || res.report.importanceSource === 'model-weight');

  const highRisk = predictWithTrainedState(res.report.predictor, {
    cpu_pct: 90,
    mem_pct: 93,
    disk_io_ms: 52,
    error_rate_pct: 6.0,
    queue_depth: 48,
  });
  assert.ok(highRisk.rawOutput > 0.65, `Expected high risk prob, got ${highRisk.rawOutput}`);
});

test('anomaly engine detects consensus outliers across 3 independent detectors', () => {
  const preset = HYPER_ML_PRESETS.find((p) => p.task === 'anomaly')!;
  const res = runHyperMlEngine(
    preset.csv,
    {
      task: 'anomaly',
      targetColumn: null,
      testRatio: 0.25,
      ridgeLambda: 1.0,
      kNeighbors: 3,
      anomalyZThreshold: 2.0,
      seed: 42,
    },
    preset.name
  );

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(res.report.consensusAnomalyCount >= 2, 'Expected consensus detection of planted burst rows');
  assert.equal(res.report.anomalyRows[0].isConsensusAnomaly, true);
  assert.equal(res.report.leaderboard.length, 4);
});

test('engine rejects too few rows and normalizer validates Gemini synthesis payload', () => {
  const shortRes = runHyperMlEngine(
    'a,b\n1,2\n3,4\n5,6',
    {
      task: 'regression',
      targetColumn: 'b',
      testRatio: 0.3,
      ridgeLambda: 1,
      kNeighbors: 3,
      anomalyZThreshold: 2,
      seed: 42,
    }
  );
  assert.equal(shortRes.ok, false);

  assert.equal(normalizeGeminiHyperMlSynthesis(null), null);
  assert.equal(normalizeGeminiHyperMlSynthesis({}), null);
  const valid = normalizeGeminiHyperMlSynthesis({
    championDiagnosis: '  Ridge generalized best with minimal overfitting gap. ',
    nextGenEnsemblePlan: ['Blend Ridge + k-NN', ''],
    hyperparameterGrid: ['alpha in [0.1, 1.0, 5.0]'],
    dataQualityActions: ['Monitor outlier spikes'],
    productionDeploymentChecklist: ['Track drift weekly'],
    pythonTrainingCode: 'from sklearn.linear_model import Ridge',
  });
  assert.ok(valid !== null);
  assert.equal(valid!.nextGenEnsemblePlan.length, 1);
  assert.equal(valid!.championDiagnosis, 'Ridge generalized best with minimal overfitting gap.');
});
