import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_INTENT_SAMPLES,
  predictNaiveBayes,
  trainNaiveBayes,
} from './machineLearningEngine.ts';
import {
  computeRocAndAuc,
  countDeepMlpParameters,
  createDeepMlpModel,
  evaluateDeepMlp,
  evaluateNaiveBayesLeaveOneOut,
  exportDeepMlpJson,
  findSemanticMatches,
  fitPolynomialRidge,
  generateClusterDataset,
  generateExtendedDataset,
  generateRegressionDataset,
  initKMeansPlusPlus,
  parseDeepMlpJson,
  predictPolynomial,
  runAutoHyperparameterSweep,
  splitStratifiedDataset,
  stepKMeans,
  trainDeepMlpBatch,
} from './mlCoreEngine.ts';

test('Deep MLP with Adam optimizer solves concentric circles and achieves high ROC-AUC & F1', () => {
  const raw = generateExtendedDataset('circles', 44, 0.05, 1337);
  const { train, val } = splitStratifiedDataset(raw, 0.8, 2026);
  assert.ok(train.length >= 68 && val.length >= 16);

  const initial = createDeepMlpModel([8, 6], 'tanh', 42);
  assert.equal(countDeepMlpParameters(initial), 2 * 8 + 8 + 8 * 6 + 6 + 6 * 1 + 1);

  const { model: trained, history } = trainDeepMlpBatch(initial, train, val, 160, {
    optimizer: 'adam',
    learningRate: 0.07,
    l2Regularization: 0.001,
  });
  assert.equal(history.length, 160);

  const evalVal = evaluateDeepMlp(trained, val);
  assert.ok(evalVal.accuracy >= 0.88, `Expected val accuracy >= 0.88, got ${evalVal.accuracy}`);
  assert.ok(evalVal.auc >= 0.92, `Expected ROC-AUC >= 0.92, got ${evalVal.auc}`);
  assert.ok(evalVal.f1 >= 0.85, `Expected F1 >= 0.85, got ${evalVal.f1}`);

  // Serialization round-trip
  const json = exportDeepMlpJson(trained);
  const restored = parseDeepMlpJson(json);
  assert.ok(restored);
  assert.deepEqual(restored.layerSizes, trained.layerSizes);
  assert.equal(restored.epoch, trained.epoch);
  assert.equal(parseDeepMlpJson('{"format":"bad"}'), null);
});

test('Auto-hyperparameter sweep ranks real trained candidates cleanly', () => {
  const raw = generateExtendedDataset('moons', 36, 0.07, 42);
  const { train, val } = splitStratifiedDataset(raw, 0.78, 99);
  const results = runAutoHyperparameterSweep(train, val, 90);
  assert.equal(results.length, 6);
  assert.ok(results[0].valAccuracy >= results[results.length - 1].valAccuracy);
  assert.ok(results[0].valAccuracy >= 0.85, `Expected best sweep accuracy >= 0.85, got ${results[0].valAccuracy}`);
});

test('computeRocAndAuc returns 1.0 for perfect separation and 0.5 for single class', () => {
  const perfect = computeRocAndAuc([
    { prob: 0.9, label: 1 },
    { prob: 0.8, label: 1 },
    { prob: 0.2, label: 0 },
    { prob: 0.1, label: 0 },
  ]);
  assert.equal(perfect.auc, 1);

  const degenerate = computeRocAndAuc([
    { prob: 0.9, label: 1 },
    { prob: 0.3, label: 1 },
  ]);
  assert.equal(degenerate.auc, 0.5);
});

test('K-Means++ converges on 4 blobs with high silhouette score and detects anomalies', () => {
  const points = generateClusterDataset(20, 404);
  let state = initKMeansPlusPlus(points, 4, 77);
  const initialInertia = state.inertia;

  for (let i = 0; i < 20 && !state.converged; i++) {
    state = stepKMeans(state);
  }
  assert.ok(state.inertia <= initialInertia + 1e-6);
  assert.ok(state.silhouette > 0.55, `Expected strong cluster separation, got ${state.silhouette}`);
  assert.ok(state.anomalyIndices.length >= 1);
});

test('Polynomial Ridge Regression fits quadratic and sine accurately with exact normal equations', () => {
  const quad = generateRegressionDataset('quadratic', 25, 0.02, 10);
  const fit = fitPolynomialRidge(quad, 2, 0.0001);
  assert.ok(fit.r2 > 0.98, `Expected quadratic R2 > 0.98, got ${fit.r2}`);
  assert.ok(fit.mse < 0.01);
  assert.ok(Math.abs(predictPolynomial(fit.weights, 0) - -0.25) < 0.08);

  const sine = generateRegressionDataset('sine', 30, 0.05, 11);
  const deg1 = fitPolynomialRidge(sine, 1, 0);
  const deg5 = fitPolynomialRidge(sine, 5, 0.001);
  assert.ok(deg5.r2 > deg1.r2);
});

test('TF-IDF semantic search and leave-one-out CV evaluate intent corpus accurately', () => {
  const matches = findSemanticMatches('AES-256 encryption firewall compliance', DEFAULT_INTENT_SAMPLES, 3);
  assert.ok(matches.length >= 2);
  assert.equal(matches[0].sample.label, 'security');
  assert.ok(matches[0].similarity >= matches[1].similarity);

  const loo = evaluateNaiveBayesLeaveOneOut(
    DEFAULT_INTENT_SAMPLES,
    trainNaiveBayes,
    predictNaiveBayes
  );
  assert.equal(loo.total, DEFAULT_INTENT_SAMPLES.length);
  assert.ok(loo.accuracy >= 0.6, `Expected LOO accuracy >= 0.6, got ${loo.accuracy}`);
});
