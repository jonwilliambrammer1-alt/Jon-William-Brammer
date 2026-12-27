import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_INTENT_SAMPLES,
  countMlpParameters,
  createMlpModel,
  evaluateMlp,
  exportMlpModelJson,
  generateMlDataset,
  parseMlpModelJson,
  predictMlpPoint,
  predictNaiveBayes,
  sampleDecisionBoundary,
  tokenizeMlText,
  trainMlpEpochs,
  trainNaiveBayes,
} from './machineLearningEngine.ts';

test('MLP learns non-linear XOR dataset and significantly reduces loss', () => {
  const dataset = generateMlDataset('xor', 40, 0.05, 77);
  const initial = createMlpModel(8, 'tanh', 42);
  const before = evaluateMlp(initial, dataset);

  const { model: trained, history } = trainMlpEpochs(initial, dataset, 280, {
    learningRate: 0.25,
    l2Regularization: 0.001,
  });
  const after = evaluateMlp(trained, dataset);

  assert.equal(history.length, 280);
  assert.equal(trained.epoch, 280);
  assert.equal(countMlpParameters(initial), 33);
  assert.ok(after.loss < before.loss * 0.5, `Expected loss drop: ${before.loss} -> ${after.loss}`);
  assert.ok(after.accuracy >= 0.9, `Expected high XOR accuracy, got ${after.accuracy}`);
});

test('MLP learns concentric circles dataset with non-linear boundary', () => {
  const dataset = generateMlDataset('circles', 36, 0.04, 123);
  const initial = createMlpModel(8, 'tanh', 99);
  const { model: trained } = trainMlpEpochs(initial, dataset, 450, {
    learningRate: 0.45,
  });
  const metrics = evaluateMlp(trained, dataset);
  assert.ok(metrics.accuracy >= 0.9, `Expected high circles accuracy, got ${metrics.accuracy}`);

  const grid = sampleDecisionBoundary(trained, 16);
  assert.equal(grid.resolution, 16);
  assert.equal(grid.values.length, 256);
  assert.ok(grid.values.every((v) => Number.isFinite(v) && v >= 0 && v <= 1));

  // Center should be classified closer to 1 (inner circle) than far corner (outer ring)
  assert.ok(predictMlpPoint(trained, 0, 0) > predictMlpPoint(trained, 0.85, 0.85));
});

test('MLP supports relu and sigmoid activations and handles serialization safely', () => {
  const dataset = generateMlDataset('linear', 24, 0.05, 55);
  for (const activation of ['relu', 'sigmoid'] as const) {
    const initial = createMlpModel(5, activation, 11);
    const { model: trained } = trainMlpEpochs(initial, dataset, 260, {
      learningRate: activation === 'sigmoid' ? 0.8 : 0.25,
    });
    const metrics = evaluateMlp(trained, dataset);
    assert.ok(metrics.accuracy >= 0.85, `Expected linear accuracy for ${activation}, got ${metrics.accuracy}`);

    const raw = exportMlpModelJson(trained);
    const restored = parseMlpModelJson(raw);
    assert.ok(restored);
    assert.deepEqual(restored, trained);
  }

  assert.equal(parseMlpModelJson('{not-json'), null);
  assert.equal(parseMlpModelJson(JSON.stringify({ hiddenSize: 99 })), null);
});

test('Naive Bayes intent classifier tokenizes and classifies accurately with normalized probabilities', () => {
  assert.deepEqual(tokenizeMlText('Please train the neural network!!'), ['train', 'neural', 'network']);

  const model = trainNaiveBayes(DEFAULT_INTENT_SAMPLES);
  assert.equal(model.classes.length, 4);
  assert.equal(model.totalDocs, DEFAULT_INTENT_SAMPLES.length);

  const mlPred = predictNaiveBayes(model, 'optimize backpropagation gradient descent loss');
  assert.equal(mlPred.predictedClass, 'machine-learning');
  const probSum = mlPred.probabilities.reduce((acc, p) => acc + p.probability, 0);
  assert.ok(Math.abs(probSum - 1) < 1e-6);
  assert.ok(mlPred.topTokens.length > 0);

  const secPred = predictNaiveBayes(model, 'verify AES-256 encryption firewall audit');
  assert.equal(secPred.predictedClass, 'security');

  const foodPred = predictNaiveBayes(model, 'cook salmon recipe grocery ingredients');
  assert.equal(foodPred.predictedClass, 'culinary');

  const autoPred = predictNaiveBayes(model, 'deploy firestore backup script diagnostics');
  assert.equal(autoPred.predictedClass, 'automation');
});
