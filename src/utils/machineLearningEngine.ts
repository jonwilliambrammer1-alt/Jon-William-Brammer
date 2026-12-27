export type MlActivation = 'tanh' | 'relu' | 'sigmoid';
export type MlDatasetId = 'circles' | 'xor' | 'spiral' | 'linear';

export interface MlPoint {
  x1: number;
  x2: number;
  label: 0 | 1;
}

export interface MlpModel {
  inputSize: 2;
  hiddenSize: number;
  activation: MlActivation;
  w1: number[][]; // [hiddenSize][2]
  b1: number[]; // [hiddenSize]
  w2: number[]; // [hiddenSize]
  b2: number;
  epoch: number;
}

export interface MlpMetrics {
  epoch: number;
  loss: number;
  accuracy: number;
}

export interface MlpTrainingOptions {
  learningRate: number;
  l2Regularization?: number;
}

export interface MlpForwardResult {
  hiddenPre: number[];
  hiddenAct: number[];
  outputLogit: number;
  probability: number;
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampProbability(p: number): number {
  const eps = 1e-7;
  if (!Number.isFinite(p)) return 0.5;
  return Math.min(1 - eps, Math.max(eps, p));
}

export function sigmoid(z: number): number {
  if (z >= 35) return 1;
  if (z <= -35) return 0;
  return 1 / (1 + Math.exp(-z));
}

export function activate(z: number, fn: MlActivation): number {
  if (fn === 'tanh') return Math.tanh(z);
  if (fn === 'relu') return z > 0 ? z : 0.01 * z; // leaky ReLU avoids dead neurons
  return sigmoid(z);
}

export function activateDerivative(z: number, actOut: number, fn: MlActivation): number {
  if (fn === 'tanh') return 1 - actOut * actOut;
  if (fn === 'relu') return z > 0 ? 1 : 0.01;
  return actOut * (1 - actOut);
}

export function createMlpModel(
  hiddenSize = 6,
  activation: MlActivation = 'tanh',
  seed = 42
): MlpModel {
  const safeHidden = Math.max(2, Math.min(16, Math.round(hiddenSize)));
  const rng = createSeededRng(seed);
  const scale1 = Math.sqrt(2 / (2 + safeHidden)) * 1.4;
  const scale2 = Math.sqrt(2 / (safeHidden + 1)) * 1.4;

  const w1: number[][] = [];
  const b1: number[] = [];
  const w2: number[] = [];
  for (let h = 0; h < safeHidden; h++) {
    w1.push([
      (rng() * 2 - 1) * scale1,
      (rng() * 2 - 1) * scale1,
    ]);
    b1.push((rng() * 2 - 1) * 0.15);
    w2.push((rng() * 2 - 1) * scale2);
  }

  return {
    inputSize: 2,
    hiddenSize: safeHidden,
    activation,
    w1,
    b1,
    w2,
    b2: 0,
    epoch: 0,
  };
}

export function forwardMlp(model: MlpModel, x1: number, x2: number): MlpForwardResult {
  const hiddenPre: number[] = new Array(model.hiddenSize);
  const hiddenAct: number[] = new Array(model.hiddenSize);
  let outputLogit = model.b2;

  for (let h = 0; h < model.hiddenSize; h++) {
    const z = model.w1[h][0] * x1 + model.w1[h][1] * x2 + model.b1[h];
    const a = activate(z, model.activation);
    hiddenPre[h] = z;
    hiddenAct[h] = a;
    outputLogit += model.w2[h] * a;
  }

  return {
    hiddenPre,
    hiddenAct,
    outputLogit,
    probability: sigmoid(outputLogit),
  };
}

export function predictMlpPoint(model: MlpModel, x1: number, x2: number): number {
  return forwardMlp(model, x1, x2).probability;
}

export function countMlpParameters(model: MlpModel): number {
  // w1 (hidden*2) + b1 (hidden) + w2 (hidden) + b2 (1)
  return model.hiddenSize * 4 + 1;
}

export function evaluateMlp(model: MlpModel, dataset: ReadonlyArray<MlPoint>): MlpMetrics {
  if (dataset.length === 0) {
    return { epoch: model.epoch, loss: 0, accuracy: 0 };
  }
  let totalLoss = 0;
  let correct = 0;

  for (const pt of dataset) {
    const p = clampProbability(predictMlpPoint(model, pt.x1, pt.x2));
    totalLoss += -(pt.label * Math.log(p) + (1 - pt.label) * Math.log(1 - p));
    const pred: 0 | 1 = p >= 0.5 ? 1 : 0;
    if (pred === pt.label) correct += 1;
  }

  return {
    epoch: model.epoch,
    loss: totalLoss / dataset.length,
    accuracy: correct / dataset.length,
  };
}

export function trainMlpEpoch(
  model: MlpModel,
  dataset: ReadonlyArray<MlPoint>,
  options: MlpTrainingOptions
): { model: MlpModel; metrics: MlpMetrics } {
  const n = dataset.length;
  if (n === 0) {
    return { model, metrics: { epoch: model.epoch, loss: 0, accuracy: 0 } };
  }

  const lr = Math.max(0.001, Math.min(2, options.learningRate));
  const l2 = Math.max(0, Math.min(0.1, options.l2Regularization ?? 0));
  const hCount = model.hiddenSize;

  const gradW1: number[][] = Array.from({ length: hCount }, () => [0, 0]);
  const gradB1: number[] = new Array(hCount).fill(0);
  const gradW2: number[] = new Array(hCount).fill(0);
  let gradB2 = 0;

  let totalLoss = 0;
  let correct = 0;

  for (const pt of dataset) {
    const fwd = forwardMlp(model, pt.x1, pt.x2);
    const p = clampProbability(fwd.probability);
    totalLoss += -(pt.label * Math.log(p) + (1 - pt.label) * Math.log(1 - p));
    if ((p >= 0.5 ? 1 : 0) === pt.label) correct += 1;

    // dLoss/dLogit for binary cross-entropy with sigmoid
    const dLogit = fwd.probability - pt.label;
    gradB2 += dLogit;

    for (let h = 0; h < hCount; h++) {
      gradW2[h] += dLogit * fwd.hiddenAct[h];
      const dAct = dLogit * model.w2[h];
      const dPre = dAct * activateDerivative(fwd.hiddenPre[h], fwd.hiddenAct[h], model.activation);
      gradB1[h] += dPre;
      gradW1[h][0] += dPre * pt.x1;
      gradW1[h][1] += dPre * pt.x2;
    }
  }

  const invN = 1 / n;
  const nextW1: number[][] = model.w1.map((row, h) => [
    row[0] - lr * (gradW1[h][0] * invN + l2 * row[0]),
    row[1] - lr * (gradW1[h][1] * invN + l2 * row[1]),
  ]);
  const nextB1: number[] = model.b1.map((b, h) => b - lr * gradB1[h] * invN);
  const nextW2: number[] = model.w2.map((w, h) => w - lr * (gradW2[h] * invN + l2 * w));
  const nextB2 = model.b2 - lr * gradB2 * invN;

  const nextModel: MlpModel = {
    ...model,
    w1: nextW1,
    b1: nextB1,
    w2: nextW2,
    b2: nextB2,
    epoch: model.epoch + 1,
  };

  return {
    model: nextModel,
    metrics: {
      epoch: nextModel.epoch,
      loss: totalLoss * invN,
      accuracy: correct * invN,
    },
  };
}

export function trainMlpEpochs(
  initialModel: MlpModel,
  dataset: ReadonlyArray<MlPoint>,
  epochs: number,
  options: MlpTrainingOptions
): { model: MlpModel; history: MlpMetrics[] } {
  const safeEpochs = Math.max(0, Math.min(2000, Math.round(epochs)));
  let model = initialModel;
  const history: MlpMetrics[] = [];

  for (let i = 0; i < safeEpochs; i++) {
    const step = trainMlpEpoch(model, dataset, options);
    model = step.model;
    history.push(step.metrics);
  }

  return { model, history };
}

export function sampleDecisionBoundary(
  model: MlpModel,
  resolution = 28
): { resolution: number; values: number[] } {
  const res = Math.max(8, Math.min(64, Math.round(resolution)));
  const values: number[] = new Array(res * res);
  let idx = 0;

  for (let row = 0; row < res; row++) {
    // Top row is x2 = +1, bottom row is x2 = -1
    const x2 = 1 - (2 * (row + 0.5)) / res;
    for (let col = 0; col < res; col++) {
      const x1 = -1 + (2 * (col + 0.5)) / res;
      values[idx++] = predictMlpPoint(model, x1, x2);
    }
  }

  return { resolution: res, values };
}

export function generateMlDataset(
  datasetId: MlDatasetId,
  countPerClass = 48,
  noise = 0.08,
  seed = 1337
): MlPoint[] {
  const n = Math.max(8, Math.min(200, Math.round(countPerClass)));
  const rng = createSeededRng(seed);
  const randNoise = () => (rng() * 2 - 1) * noise;
  const clampCoord = (v: number) => Math.max(-0.98, Math.min(0.98, v));
  const points: MlPoint[] = [];

  if (datasetId === 'circles') {
    for (let i = 0; i < n; i++) {
      const rIn = 0.08 + rng() * 0.34;
      const aIn = rng() * Math.PI * 2;
      points.push({
        x1: clampCoord(Math.cos(aIn) * rIn + randNoise()),
        x2: clampCoord(Math.sin(aIn) * rIn + randNoise()),
        label: 1,
      });

      const rOut = 0.58 + rng() * 0.3;
      const aOut = rng() * Math.PI * 2;
      points.push({
        x1: clampCoord(Math.cos(aOut) * rOut + randNoise()),
        x2: clampCoord(Math.sin(aOut) * rOut + randNoise()),
        label: 0,
      });
    }
    return points;
  }

  if (datasetId === 'xor') {
    for (let i = 0; i < n; i++) {
      const q1 = rng() < 0.5 ? 1 : -1;
      points.push({
        x1: clampCoord(q1 * (0.2 + rng() * 0.65) + randNoise()),
        x2: clampCoord(q1 * (0.2 + rng() * 0.65) + randNoise()),
        label: 1,
      });

      const q0 = rng() < 0.5 ? 1 : -1;
      points.push({
        x1: clampCoord(q0 * (0.2 + rng() * 0.65) + randNoise()),
        x2: clampCoord(-q0 * (0.2 + rng() * 0.65) + randNoise()),
        label: 0,
      });
    }
    return points;
  }

  if (datasetId === 'spiral') {
    for (let i = 0; i < n; i++) {
      const r = (i / Math.max(1, n - 1)) * 0.85 + 0.06;
      const theta1 = (1.75 * i / n) * 2 * Math.PI;
      points.push({
        x1: clampCoord(Math.cos(theta1) * r + randNoise() * 0.6),
        x2: clampCoord(Math.sin(theta1) * r + randNoise() * 0.6),
        label: 1,
      });
      const theta0 = theta1 + Math.PI;
      points.push({
        x1: clampCoord(Math.cos(theta0) * r + randNoise() * 0.6),
        x2: clampCoord(Math.sin(theta0) * r + randNoise() * 0.6),
        label: 0,
      });
    }
    return points;
  }

  // linear
  for (let i = 0; i < n; i++) {
    const x1a = rng() * 1.6 - 0.8;
    const x2a = x1a + 0.25 + rng() * 0.65 + randNoise();
    points.push({
      x1: clampCoord(x1a),
      x2: clampCoord(x2a),
      label: 1,
    });

    const x1b = rng() * 1.6 - 0.8;
    const x2b = x1b - 0.25 - rng() * 0.65 + randNoise();
    points.push({
      x1: clampCoord(x1b),
      x2: clampCoord(x2b),
      label: 0,
    });
  }
  return points;
}

export function exportMlpModelJson(model: MlpModel): string {
  return JSON.stringify(model, null, 2);
}

export function parseMlpModelJson(raw: string): MlpModel | null {
  try {
    const parsed = JSON.parse(raw) as Partial<MlpModel>;
    if (
      parsed.inputSize !== 2 ||
      typeof parsed.hiddenSize !== 'number' ||
      parsed.hiddenSize < 2 ||
      parsed.hiddenSize > 16 ||
      !['tanh', 'relu', 'sigmoid'].includes(String(parsed.activation)) ||
      !Array.isArray(parsed.w1) ||
      !Array.isArray(parsed.b1) ||
      !Array.isArray(parsed.w2) ||
      typeof parsed.b2 !== 'number' ||
      !Number.isFinite(parsed.b2) ||
      typeof parsed.epoch !== 'number' ||
      !Number.isFinite(parsed.epoch)
    ) {
      return null;
    }
    if (
      parsed.w1.length !== parsed.hiddenSize ||
      parsed.b1.length !== parsed.hiddenSize ||
      parsed.w2.length !== parsed.hiddenSize
    ) {
      return null;
    }
    for (let h = 0; h < parsed.hiddenSize; h++) {
      const row = parsed.w1[h];
      if (
        !Array.isArray(row) ||
        row.length !== 2 ||
        !Number.isFinite(row[0]) ||
        !Number.isFinite(row[1]) ||
        !Number.isFinite(parsed.b1[h]) ||
        !Number.isFinite(parsed.w2[h])
      ) {
        return null;
      }
    }
    return {
      inputSize: 2,
      hiddenSize: parsed.hiddenSize,
      activation: parsed.activation as MlActivation,
      w1: parsed.w1.map((r) => [r[0], r[1]]),
      b1: [...parsed.b1],
      w2: [...parsed.w2],
      b2: parsed.b2,
      epoch: Math.max(0, Math.floor(parsed.epoch)),
    };
  } catch {
    return null;
  }
}

/* ============================================================================
 * Multinomial Naive Bayes Text Intent Classifier (Laplace Smoothed)
 * ============================================================================ */

export interface TextTrainingSample {
  id: string;
  text: string;
  label: string;
}

export interface NaiveBayesModel {
  classes: string[];
  classDocCounts: Record<string, number>;
  classTokenTotals: Record<string, number>;
  tokenCounts: Record<string, Record<string, number>>;
  vocabulary: string[];
  totalDocs: number;
}

export interface NaiveBayesPrediction {
  predictedClass: string;
  probabilities: Array<{ label: string; probability: number }>;
  topTokens: Array<{ token: string; weight: number }>;
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'for', 'on', 'with', 'at', 'is', 'are', 'be', 'it', 'this', 'that', 'my', 'me', 'please',
]);

export function tokenizeMlText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

export function trainNaiveBayes(samples: ReadonlyArray<TextTrainingSample>): NaiveBayesModel {
  const classDocCounts: Record<string, number> = {};
  const classTokenTotals: Record<string, number> = {};
  const tokenCounts: Record<string, Record<string, number>> = {};
  const vocabSet = new Set<string>();

  for (const sample of samples) {
    const label = sample.label.trim();
    if (!label) continue;
    classDocCounts[label] = (classDocCounts[label] || 0) + 1;
    if (!tokenCounts[label]) {
      tokenCounts[label] = {};
      classTokenTotals[label] = 0;
    }

    const tokens = tokenizeMlText(sample.text);
    for (const token of tokens) {
      vocabSet.add(token);
      tokenCounts[label][token] = (tokenCounts[label][token] || 0) + 1;
      classTokenTotals[label] += 1;
    }
  }

  const classes = Object.keys(classDocCounts).sort();
  return {
    classes,
    classDocCounts,
    classTokenTotals,
    tokenCounts,
    vocabulary: Array.from(vocabSet).sort(),
    totalDocs: samples.filter((s) => s.label.trim()).length,
  };
}

export function predictNaiveBayes(
  model: NaiveBayesModel,
  text: string
): NaiveBayesPrediction {
  if (model.classes.length === 0 || model.totalDocs === 0) {
    return {
      predictedClass: 'unknown',
      probabilities: [],
      topTokens: [],
    };
  }

  const tokens = tokenizeMlText(text);
  const vocabSize = Math.max(1, model.vocabulary.length);
  const logScores: Record<string, number> = {};

  for (const cls of model.classes) {
    const prior = (model.classDocCounts[cls] + 1) / (model.totalDocs + model.classes.length);
    let score = Math.log(prior);
    const denom = model.classTokenTotals[cls] + vocabSize;
    const clsTokens = model.tokenCounts[cls] || {};

    for (const tok of tokens) {
      const count = clsTokens[tok] || 0;
      score += Math.log((count + 1) / denom);
    }
    logScores[cls] = score;
  }

  // Numerically stable softmax over log-scores
  const maxLog = Math.max(...model.classes.map((c) => logScores[c]));
  const expEntries = model.classes.map((c) => ({
    label: c,
    exp: Math.exp(logScores[c] - maxLog),
  }));
  const expSum = expEntries.reduce((acc, e) => acc + e.exp, 0) || 1;

  const probabilities = expEntries
    .map((e) => ({ label: e.label, probability: e.exp / expSum }))
    .sort((a, b) => b.probability - a.probability);

  const predictedClass = probabilities[0]?.label || 'unknown';
  const denomBest = (model.classTokenTotals[predictedClass] || 0) + vocabSize;
  const bestMap = model.tokenCounts[predictedClass] || {};

  // Deduplicate tokens and rank by log-likelihood ratio against average other class
  const seen = new Set<string>();
  const topTokens: Array<{ token: string; weight: number }> = [];
  for (const tok of tokens) {
    if (seen.has(tok)) continue;
    seen.add(tok);
    const pBest = ((bestMap[tok] || 0) + 1) / denomBest;
    let avgOther = 0;
    const otherClasses = model.classes.filter((c) => c !== predictedClass);
    if (otherClasses.length > 0) {
      for (const oc of otherClasses) {
        avgOther += ((model.tokenCounts[oc]?.[tok] || 0) + 1) / ((model.classTokenTotals[oc] || 0) + vocabSize);
      }
      avgOther /= otherClasses.length;
    } else {
      avgOther = 1 / vocabSize;
    }
    topTokens.push({ token: tok, weight: Math.log(pBest / avgOther) });
  }
  topTokens.sort((a, b) => b.weight - a.weight);

  return {
    predictedClass,
    probabilities,
    topTokens: topTokens.slice(0, 6),
  };
}

export const DEFAULT_INTENT_SAMPLES: TextTrainingSample[] = [
  { id: 'i-1', text: 'Audit encryption keys and verify AES-256 security compliance', label: 'security' },
  { id: 'i-2', text: 'Inspect firewall rules and zero trust certificate rotation', label: 'security' },
  { id: 'i-3', text: 'Check commander security badge hash and HIPAA safety logs', label: 'security' },
  { id: 'i-4', text: 'Detect anomalous login attempts and isolate unauthorized access', label: 'security' },
  { id: 'i-5', text: 'Train a neural network with gradient descent and backpropagation', label: 'machine-learning' },
  { id: 'i-6', text: 'Evaluate validation loss accuracy and adjust learning rate hyperparameters', label: 'machine-learning' },
  { id: 'i-7', text: 'Classify unlabeled vectors using softmax probabilities and regularization', label: 'machine-learning' },
  { id: 'i-8', text: 'Compare random forest decision trees against perceptron weights', label: 'machine-learning' },
  { id: 'i-9', text: 'Generate a Python script to parse CSV telemetry and export JSON', label: 'automation' },
  { id: 'i-10', text: 'Schedule nightly backups sync records to Firestore and deploy rules', label: 'automation' },
  { id: 'i-11', text: 'Run diagnostics check workflow pipelines and fix TypeScript build errors', label: 'automation' },
  { id: 'i-12', text: 'Build automated voice command triggers for hands-free control', label: 'automation' },
  { id: 'i-13', text: 'Plan high protein breakfast recipes and build weekly grocery list', label: 'culinary' },
  { id: 'i-14', text: 'Prepare garlic butter salmon dinner with asparagus for four servings', label: 'culinary' },
  { id: 'i-15', text: 'Calculate meal prep calories macros and ingredient substitutions', label: 'culinary' },
  { id: 'i-16', text: 'Organize lunch salad ingredients and check pantry spices', label: 'culinary' },
];
