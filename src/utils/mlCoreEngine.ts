import {
  createSeededRng,
  type MlDatasetId,
  type MlPoint,
  type TextTrainingSample,
  tokenizeMlText,
} from './machineLearningEngine';

/* ============================================================================
 * 1. Deep Multi-Layer Perceptron (1-2 Hidden Layers, Adam / Momentum / SGD)
 * ============================================================================ */

export type DeepActivation = 'tanh' | 'relu' | 'gelu' | 'sigmoid';
export type MlOptimizerId = 'adam' | 'momentum' | 'sgd';
export type ExtendedDatasetId = MlDatasetId | 'moons';

export interface DeepMlpLayer {
  weights: number[][]; // [out][in]
  biases: number[]; // [out]
}

export interface OptimizerMomentLayer {
  mW: number[][];
  vW: number[][];
  mB: number[];
  vB: number[];
}

export interface DeepMlpModel {
  layerSizes: number[]; // e.g. [2, 8, 6, 1]
  activation: DeepActivation;
  layers: DeepMlpLayer[];
  optimizerState: {
    step: number;
    moments: OptimizerMomentLayer[];
  };
  epoch: number;
}

export interface DeepMlpConfig {
  hiddenLayers: number[]; // length 1 or 2, each 2..16
  activation: DeepActivation;
  optimizer: MlOptimizerId;
  learningRate: number;
  l2Regularization: number;
  momentum?: number;
}

export interface BinaryEvalMetrics {
  epoch: number;
  loss: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  auc: number;
  confusion: {
    tp: number;
    fp: number;
    fn: number;
    tn: number;
  };
  rocCurve: Array<{ fpr: number; tpr: number }>;
}

export interface DeepTrainingPoint {
  epoch: number;
  trainLoss: number;
  valLoss: number;
  trainAcc: number;
  valAcc: number;
}

export interface AutoTuneResult {
  id: string;
  label: string;
  hiddenLayers: number[];
  activation: DeepActivation;
  optimizer: MlOptimizerId;
  learningRate: number;
  valAccuracy: number;
  valLoss: number;
  f1: number;
  auc: number;
  model: DeepMlpModel;
}

function clampProb(p: number): number {
  if (!Number.isFinite(p)) return 0.5;
  return Math.min(1 - 1e-7, Math.max(1e-7, p));
}

function sigmoid(z: number): number {
  if (z >= 35) return 1;
  if (z <= -35) return 0;
  return 1 / (1 + Math.exp(-z));
}

const SQRT_2_OVER_PI = Math.sqrt(2 / Math.PI);

function gelu(x: number): number {
  const c = 0.044715;
  const inner = SQRT_2_OVER_PI * (x + c * x * x * x);
  return 0.5 * x * (1 + Math.tanh(inner));
}

function geluDerivative(x: number): number {
  const c = 0.044715;
  const u = SQRT_2_OVER_PI * (x + c * x * x * x);
  const t = Math.tanh(u);
  const sech2 = 1 - t * t;
  const du = SQRT_2_OVER_PI * (1 + 3 * c * x * x);
  return 0.5 * (1 + t) + 0.5 * x * sech2 * du;
}

function activate(z: number, fn: DeepActivation): number {
  if (fn === 'tanh') return Math.tanh(z);
  if (fn === 'relu') return z > 0 ? z : 0.01 * z;
  if (fn === 'gelu') return gelu(z);
  return sigmoid(z);
}

function activateDeriv(z: number, a: number, fn: DeepActivation): number {
  if (fn === 'tanh') return 1 - a * a;
  if (fn === 'relu') return z > 0 ? 1 : 0.01;
  if (fn === 'gelu') return geluDerivative(z);
  return a * (1 - a);
}

function createZeroMoments(layerSizes: number[]): OptimizerMomentLayer[] {
  const moments: OptimizerMomentLayer[] = [];
  for (let l = 0; l < layerSizes.length - 1; l++) {
    const out = layerSizes[l + 1];
    const inp = layerSizes[l];
    moments.push({
      mW: Array.from({ length: out }, () => new Array(inp).fill(0)),
      vW: Array.from({ length: out }, () => new Array(inp).fill(0)),
      mB: new Array(out).fill(0),
      vB: new Array(out).fill(0),
    });
  }
  return moments;
}

export function createDeepMlpModel(
  hiddenLayers: ReadonlyArray<number>,
  activation: DeepActivation = 'tanh',
  seed = 42
): DeepMlpModel {
  const cleanHidden = hiddenLayers
    .slice(0, 2)
    .map((n) => Math.max(2, Math.min(16, Math.round(n))));
  if (cleanHidden.length === 0) cleanHidden.push(8);

  const layerSizes = [2, ...cleanHidden, 1];
  const rng = createSeededRng(seed);
  const layers: DeepMlpLayer[] = [];

  for (let l = 0; l < layerSizes.length - 1; l++) {
    const inp = layerSizes[l];
    const out = layerSizes[l + 1];
    const scale =
      activation === 'relu' || activation === 'gelu'
        ? Math.sqrt(2 / inp)
        : Math.sqrt(2 / (inp + out)) * 1.35;

    const weights: number[][] = [];
    const biases: number[] = [];
    for (let o = 0; o < out; o++) {
      const row: number[] = [];
      for (let i = 0; i < inp; i++) {
        // Box-Muller approximate normal from uniform
        const u1 = Math.max(1e-6, rng());
        const u2 = rng();
        const gauss = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        row.push(gauss * scale);
      }
      weights.push(row);
      biases.push(0);
    }
    layers.push({ weights, biases });
  }

  return {
    layerSizes,
    activation,
    layers,
    optimizerState: {
      step: 0,
      moments: createZeroMoments(layerSizes),
    },
    epoch: 0,
  };
}

export function countDeepMlpParameters(model: DeepMlpModel): number {
  let total = 0;
  for (const layer of model.layers) {
    total += layer.biases.length;
    for (const row of layer.weights) {
      total += row.length;
    }
  }
  return total;
}

interface DeepForwardCache {
  activations: number[][]; // includes input at index 0
  preActivations: number[][]; // aligned with layers index
  probability: number;
}

function forwardDeep(model: DeepMlpModel, x1: number, x2: number): DeepForwardCache {
  const activations: number[][] = [[x1, x2]];
  const preActivations: number[][] = [];
  let current = [x1, x2];

  for (let l = 0; l < model.layers.length; l++) {
    const layer = model.layers[l];
    const isOutput = l === model.layers.length - 1;
    const pre: number[] = new Array(layer.biases.length);
    const act: number[] = new Array(layer.biases.length);

    for (let o = 0; o < layer.biases.length; o++) {
      let sum = layer.biases[o];
      const wRow = layer.weights[o];
      for (let i = 0; i < wRow.length; i++) {
        sum += wRow[i] * current[i];
      }
      pre[o] = sum;
      act[o] = isOutput ? sigmoid(sum) : activate(sum, model.activation);
    }
    preActivations.push(pre);
    activations.push(act);
    current = act;
  }

  return {
    activations,
    preActivations,
    probability: current[0],
  };
}

export function predictDeepMlp(model: DeepMlpModel, x1: number, x2: number): number {
  return forwardDeep(model, x1, x2).probability;
}

export function computeRocAndAuc(
  scores: ReadonlyArray<{ prob: number; label: 0 | 1 }>
): { rocCurve: Array<{ fpr: number; tpr: number }>; auc: number } {
  const totalPos = scores.reduce((acc, s) => acc + (s.label === 1 ? 1 : 0), 0);
  const totalNeg = scores.length - totalPos;
  if (totalPos === 0 || totalNeg === 0) {
    return {
      rocCurve: [
        { fpr: 0, tpr: 0 },
        { fpr: 1, tpr: 1 },
      ],
      auc: 0.5,
    };
  }

  const sorted = [...scores].sort((a, b) => b.prob - a.prob);
  const rocCurve: Array<{ fpr: number; tpr: number }> = [{ fpr: 0, tpr: 0 }];
  let tp = 0;
  let fp = 0;
  let auc = 0;
  let prevFpr = 0;
  let prevTpr = 0;

  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].label === 1) tp += 1;
    else fp += 1;
    const isLastOrThresholdBreak =
      i === sorted.length - 1 || sorted[i + 1].prob !== sorted[i].prob;
    if (isLastOrThresholdBreak) {
      const fpr = fp / totalNeg;
      const tpr = tp / totalPos;
      auc += (fpr - prevFpr) * (tpr + prevTpr) * 0.5;
      rocCurve.push({ fpr, tpr });
      prevFpr = fpr;
      prevTpr = tpr;
    }
  }

  return { rocCurve, auc: Math.max(0, Math.min(1, auc)) };
}

export function evaluateDeepMlp(
  model: DeepMlpModel,
  dataset: ReadonlyArray<MlPoint>,
  threshold = 0.5
): BinaryEvalMetrics {
  if (dataset.length === 0) {
    return {
      epoch: model.epoch,
      loss: 0,
      accuracy: 0,
      precision: 0,
      recall: 0,
      f1: 0,
      auc: 0.5,
      confusion: { tp: 0, fp: 0, fn: 0, tn: 0 },
      rocCurve: [
        { fpr: 0, tpr: 0 },
        { fpr: 1, tpr: 1 },
      ],
    };
  }

  let totalLoss = 0;
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  const scores: Array<{ prob: number; label: 0 | 1 }> = [];

  for (const pt of dataset) {
    const p = clampProb(predictDeepMlp(model, pt.x1, pt.x2));
    scores.push({ prob: p, label: pt.label });
    totalLoss += -(pt.label * Math.log(p) + (1 - pt.label) * Math.log(1 - p));
    const pred: 0 | 1 = p >= threshold ? 1 : 0;
    if (pred === 1 && pt.label === 1) tp += 1;
    else if (pred === 1 && pt.label === 0) fp += 1;
    else if (pred === 0 && pt.label === 1) fn += 1;
    else tn += 1;
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = (tp + tn) / dataset.length;
  const { rocCurve, auc } = computeRocAndAuc(scores);

  return {
    epoch: model.epoch,
    loss: totalLoss / dataset.length,
    accuracy,
    precision,
    recall,
    f1,
    auc,
    confusion: { tp, fp, fn, tn },
    rocCurve,
  };
}

export function trainDeepMlpEpoch(
  model: DeepMlpModel,
  trainSet: ReadonlyArray<MlPoint>,
  config: Pick<DeepMlpConfig, 'optimizer' | 'learningRate' | 'l2Regularization' | 'momentum'>
): DeepMlpModel {
  const n = trainSet.length;
  if (n === 0) return model;

  const numLayers = model.layers.length;
  const gradW: number[][][] = model.layers.map((layer) =>
    layer.weights.map((row) => new Array(row.length).fill(0))
  );
  const gradB: number[][] = model.layers.map((layer) => new Array(layer.biases.length).fill(0));

  for (const pt of trainSet) {
    const cache = forwardDeep(model, pt.x1, pt.x2);
    // Output delta for sigmoid + binary cross-entropy
    let delta: number[] = [cache.probability - pt.label];

    for (let l = numLayers - 1; l >= 0; l--) {
      const layer = model.layers[l];
      const prevAct = cache.activations[l];

      for (let o = 0; o < layer.biases.length; o++) {
        gradB[l][o] += delta[o];
        for (let i = 0; i < prevAct.length; i++) {
          gradW[l][o][i] += delta[o] * prevAct[i];
        }
      }

      if (l > 0) {
        const prevSize = layer.weights[0].length;
        const prevDelta: number[] = new Array(prevSize).fill(0);
        const prevPre = cache.preActivations[l - 1];
        const prevLayerAct = cache.activations[l];

        for (let i = 0; i < prevSize; i++) {
          let sum = 0;
          for (let o = 0; o < layer.biases.length; o++) {
            sum += layer.weights[o][i] * delta[o];
          }
          prevDelta[i] = sum * activateDeriv(prevPre[i], prevLayerAct[i], model.activation);
        }
        delta = prevDelta;
      }
    }
  }

  const invN = 1 / n;
  const lr = Math.max(0.001, Math.min(2, config.learningRate));
  const l2 = Math.max(0, Math.min(0.1, config.l2Regularization));
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-8;
  const momentumBeta = config.momentum ?? 0.9;
  const nextStep = model.optimizerState.step + 1;
  const biasCorr1 = 1 - Math.pow(beta1, nextStep);
  const biasCorr2 = 1 - Math.pow(beta2, nextStep);

  const nextMoments: OptimizerMomentLayer[] = [];
  const nextLayers: DeepMlpLayer[] = [];

  for (let l = 0; l < numLayers; l++) {
    const layer = model.layers[l];
    const mom = model.optimizerState.moments[l];
    const out = layer.biases.length;
    const inp = layer.weights[0].length;

    const newW: number[][] = Array.from({ length: out }, () => new Array(inp));
    const newB: number[] = new Array(out);
    const newMW: number[][] = Array.from({ length: out }, () => new Array(inp));
    const newVW: number[][] = Array.from({ length: out }, () => new Array(inp));
    const newMB: number[] = new Array(out);
    const newVB: number[] = new Array(out);

    for (let o = 0; o < out; o++) {
      for (let i = 0; i < inp; i++) {
        const g = gradW[l][o][i] * invN + l2 * layer.weights[o][i];
        if (config.optimizer === 'adam') {
          const m = beta1 * mom.mW[o][i] + (1 - beta1) * g;
          const v = beta2 * mom.vW[o][i] + (1 - beta2) * g * g;
          const mHat = m / biasCorr1;
          const vHat = v / biasCorr2;
          newMW[o][i] = m;
          newVW[o][i] = v;
          newW[o][i] = layer.weights[o][i] - (lr * mHat) / (Math.sqrt(vHat) + eps);
        } else if (config.optimizer === 'momentum') {
          const m = momentumBeta * mom.mW[o][i] + g;
          newMW[o][i] = m;
          newVW[o][i] = 0;
          newW[o][i] = layer.weights[o][i] - lr * m;
        } else {
          newMW[o][i] = 0;
          newVW[o][i] = 0;
          newW[o][i] = layer.weights[o][i] - lr * g;
        }
      }

      const gb = gradB[l][o] * invN;
      if (config.optimizer === 'adam') {
        const m = beta1 * mom.mB[o] + (1 - beta1) * gb;
        const v = beta2 * mom.vB[o] + (1 - beta2) * gb * gb;
        const mHat = m / biasCorr1;
        const vHat = v / biasCorr2;
        newMB[o] = m;
        newVB[o] = v;
        newB[o] = layer.biases[o] - (lr * mHat) / (Math.sqrt(vHat) + eps);
      } else if (config.optimizer === 'momentum') {
        const m = momentumBeta * mom.mB[o] + gb;
        newMB[o] = m;
        newVB[o] = 0;
        newB[o] = layer.biases[o] - lr * m;
      } else {
        newMB[o] = 0;
        newVB[o] = 0;
        newB[o] = layer.biases[o] - lr * gb;
      }
    }

    nextLayers.push({ weights: newW, biases: newB });
    nextMoments.push({ mW: newMW, vW: newVW, mB: newMB, vB: newVB });
  }

  return {
    ...model,
    layers: nextLayers,
    optimizerState: {
      step: nextStep,
      moments: nextMoments,
    },
    epoch: model.epoch + 1,
  };
}

export function trainDeepMlpBatch(
  initialModel: DeepMlpModel,
  trainSet: ReadonlyArray<MlPoint>,
  valSet: ReadonlyArray<MlPoint>,
  epochs: number,
  config: Pick<DeepMlpConfig, 'optimizer' | 'learningRate' | 'l2Regularization' | 'momentum'>
): { model: DeepMlpModel; history: DeepTrainingPoint[] } {
  const safeEpochs = Math.max(0, Math.min(1000, Math.round(epochs)));
  let model = initialModel;
  const history: DeepTrainingPoint[] = [];

  for (let i = 0; i < safeEpochs; i++) {
    model = trainDeepMlpEpoch(model, trainSet, config);
    // Record metrics on every step (or lightweight)
    const trainEval = evaluateDeepMlp(model, trainSet);
    const valEval = valSet.length > 0 ? evaluateDeepMlp(model, valSet) : trainEval;
    history.push({
      epoch: model.epoch,
      trainLoss: trainEval.loss,
      valLoss: valEval.loss,
      trainAcc: trainEval.accuracy,
      valAcc: valEval.accuracy,
    });
  }

  return { model, history };
}

export function sampleDeepDecisionBoundary(
  model: DeepMlpModel,
  resolution = 34
): { resolution: number; values: number[] } {
  const res = Math.max(8, Math.min(64, Math.round(resolution)));
  const values: number[] = new Array(res * res);
  let idx = 0;
  for (let row = 0; row < res; row++) {
    const x2 = 1 - (2 * (row + 0.5)) / res;
    for (let col = 0; col < res; col++) {
      const x1 = -1 + (2 * (col + 0.5)) / res;
      values[idx++] = predictDeepMlp(model, x1, x2);
    }
  }
  return { resolution: res, values };
}

export function generateExtendedDataset(
  datasetId: ExtendedDatasetId,
  countPerClass = 55,
  noise = 0.08,
  seed = 1337
): MlPoint[] {
  const n = Math.max(10, Math.min(220, Math.round(countPerClass)));
  const rng = createSeededRng(seed);
  const randNoise = () => (rng() * 2 - 1) * noise;
  const clamp = (v: number) => Math.max(-0.96, Math.min(0.96, v));
  const points: MlPoint[] = [];

  if (datasetId === 'moons') {
    for (let i = 0; i < n; i++) {
      const t = (i / Math.max(1, n - 1)) * Math.PI;
      points.push({
        x1: clamp(Math.cos(t) * 0.62 - 0.16 + randNoise()),
        x2: clamp(Math.sin(t) * 0.62 - 0.06 + randNoise()),
        label: 1,
      });
      points.push({
        x1: clamp(0.62 - Math.cos(t) * 0.62 - 0.44 + randNoise()),
        x2: clamp(0.1 - Math.sin(t) * 0.62 + randNoise()),
        label: 0,
      });
    }
    return points;
  }

  if (datasetId === 'circles') {
    for (let i = 0; i < n; i++) {
      const rIn = 0.08 + rng() * 0.34;
      const aIn = rng() * Math.PI * 2;
      points.push({
        x1: clamp(Math.cos(aIn) * rIn + randNoise()),
        x2: clamp(Math.sin(aIn) * rIn + randNoise()),
        label: 1,
      });
      const rOut = 0.58 + rng() * 0.3;
      const aOut = rng() * Math.PI * 2;
      points.push({
        x1: clamp(Math.cos(aOut) * rOut + randNoise()),
        x2: clamp(Math.sin(aOut) * rOut + randNoise()),
        label: 0,
      });
    }
    return points;
  }

  if (datasetId === 'xor') {
    for (let i = 0; i < n; i++) {
      const q1 = rng() < 0.5 ? 1 : -1;
      points.push({
        x1: clamp(q1 * (0.2 + rng() * 0.65) + randNoise()),
        x2: clamp(q1 * (0.2 + rng() * 0.65) + randNoise()),
        label: 1,
      });
      const q0 = rng() < 0.5 ? 1 : -1;
      points.push({
        x1: clamp(q0 * (0.2 + rng() * 0.65) + randNoise()),
        x2: clamp(-q0 * (0.2 + rng() * 0.65) + randNoise()),
        label: 0,
      });
    }
    return points;
  }

  if (datasetId === 'spiral') {
    for (let i = 0; i < n; i++) {
      const r = (i / Math.max(1, n - 1)) * 0.85 + 0.08;
      const theta1 = (1.65 * i / n) * 2 * Math.PI;
      points.push({
        x1: clamp(Math.cos(theta1) * r + randNoise() * 0.5),
        x2: clamp(Math.sin(theta1) * r + randNoise() * 0.5),
        label: 1,
      });
      const theta0 = theta1 + Math.PI;
      points.push({
        x1: clamp(Math.cos(theta0) * r + randNoise() * 0.5),
        x2: clamp(Math.sin(theta0) * r + randNoise() * 0.5),
        label: 0,
      });
    }
    return points;
  }

  // linear
  for (let i = 0; i < n; i++) {
    const x1a = rng() * 1.5 - 0.75;
    points.push({
      x1: clamp(x1a),
      x2: clamp(x1a + 0.25 + rng() * 0.55 + randNoise()),
      label: 1,
    });
    const x1b = rng() * 1.5 - 0.75;
    points.push({
      x1: clamp(x1b),
      x2: clamp(x1b - 0.25 - rng() * 0.55 + randNoise()),
      label: 0,
    });
  }
  return points;
}

export function splitStratifiedDataset(
  dataset: ReadonlyArray<MlPoint>,
  trainRatio = 0.8,
  seed = 2026
): { train: MlPoint[]; val: MlPoint[] } {
  const ratio = Math.max(0.5, Math.min(0.95, trainRatio));
  const rng = createSeededRng(seed);
  const shuffle = (arr: MlPoint[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const cls0 = shuffle(dataset.filter((p) => p.label === 0));
  const cls1 = shuffle(dataset.filter((p) => p.label === 1));
  const cut0 = Math.max(1, Math.min(cls0.length - 1, Math.round(cls0.length * ratio)));
  const cut1 = Math.max(1, Math.min(cls1.length - 1, Math.round(cls1.length * ratio)));

  return {
    train: [...cls0.slice(0, cut0), ...cls1.slice(0, cut1)],
    val: [...cls0.slice(cut0), ...cls1.slice(cut1)],
  };
}

export function runAutoHyperparameterSweep(
  trainSet: ReadonlyArray<MlPoint>,
  valSet: ReadonlyArray<MlPoint>,
  epochsPerCandidate = 140
): AutoTuneResult[] {
  const candidates: Array<{
    hiddenLayers: number[];
    activation: DeepActivation;
    optimizer: MlOptimizerId;
    learningRate: number;
    label: string;
  }> = [
    { hiddenLayers: [8], activation: 'tanh', optimizer: 'adam', learningRate: 0.08, label: '[8] tanh · Adam (0.08)' },
    { hiddenLayers: [8, 6], activation: 'tanh', optimizer: 'adam', learningRate: 0.06, label: '[8,6] tanh · Adam (0.06)' },
    { hiddenLayers: [10, 6], activation: 'gelu', optimizer: 'adam', learningRate: 0.05, label: '[10,6] GELU · Adam (0.05)' },
    { hiddenLayers: [10, 8], activation: 'relu', optimizer: 'adam', learningRate: 0.05, label: '[10,8] ReLU · Adam (0.05)' },
    { hiddenLayers: [8, 6], activation: 'tanh', optimizer: 'momentum', learningRate: 0.18, label: '[8,6] tanh · Mom (0.18)' },
    { hiddenLayers: [6], activation: 'sigmoid', optimizer: 'adam', learningRate: 0.12, label: '[6] Sigmoid · Adam (0.12)' },
  ];

  const evalSet = valSet.length > 0 ? valSet : trainSet;
  return candidates
    .map((cand, idx) => {
      let model = createDeepMlpModel(cand.hiddenLayers, cand.activation, 100 + idx * 17);
      for (let e = 0; e < epochsPerCandidate; e++) {
        model = trainDeepMlpEpoch(model, trainSet, {
          optimizer: cand.optimizer,
          learningRate: cand.learningRate,
          l2Regularization: 0.001,
        });
      }
      const metrics = evaluateDeepMlp(model, evalSet);
      return {
        id: `sweep-${idx}`,
        label: cand.label,
        hiddenLayers: cand.hiddenLayers,
        activation: cand.activation,
        optimizer: cand.optimizer,
        learningRate: cand.learningRate,
        valAccuracy: metrics.accuracy,
        valLoss: metrics.loss,
        f1: metrics.f1,
        auc: metrics.auc,
        model,
      };
    })
    .sort((a, b) => {
      if (Math.abs(b.valAccuracy - a.valAccuracy) > 1e-4) {
        return b.valAccuracy - a.valAccuracy;
      }
      return a.valLoss - b.valLoss;
    });
}

export function exportDeepMlpJson(model: DeepMlpModel): string {
  return JSON.stringify(
    {
      format: 'apex-deep-mlp-v1',
      layerSizes: model.layerSizes,
      activation: model.activation,
      epoch: model.epoch,
      layers: model.layers,
    },
    null,
    2
  );
}

export function parseDeepMlpJson(raw: string): DeepMlpModel | null {
  try {
    const parsed = JSON.parse(raw) as {
      format?: string;
      layerSizes?: unknown;
      activation?: unknown;
      epoch?: unknown;
      layers?: unknown;
    };
    if (
      parsed.format !== 'apex-deep-mlp-v1' ||
      !Array.isArray(parsed.layerSizes) ||
      parsed.layerSizes.length < 3 ||
      parsed.layerSizes.length > 4 ||
      parsed.layerSizes[0] !== 2 ||
      parsed.layerSizes[parsed.layerSizes.length - 1] !== 1 ||
      !['tanh', 'relu', 'gelu', 'sigmoid'].includes(String(parsed.activation)) ||
      !Array.isArray(parsed.layers) ||
      parsed.layers.length !== parsed.layerSizes.length - 1
    ) {
      return null;
    }

    const sizes = parsed.layerSizes.map((s) => Number(s));
    if (sizes.some((s) => !Number.isInteger(s) || s < 1 || s > 16)) return null;

    const layers: DeepMlpLayer[] = [];
    for (let l = 0; l < parsed.layers.length; l++) {
      const layer = parsed.layers[l] as Partial<DeepMlpLayer>;
      const expOut = sizes[l + 1];
      const expIn = sizes[l];
      if (
        !Array.isArray(layer?.weights) ||
        !Array.isArray(layer?.biases) ||
        layer.weights.length !== expOut ||
        layer.biases.length !== expOut
      ) {
        return null;
      }
      for (let o = 0; o < expOut; o++) {
        const row = layer.weights[o];
        if (!Array.isArray(row) || row.length !== expIn) return null;
        if (row.some((v) => !Number.isFinite(v)) || !Number.isFinite(layer.biases[o])) {
          return null;
        }
      }
      layers.push({
        weights: layer.weights.map((r) => [...r]),
        biases: [...layer.biases],
      });
    }

    return {
      layerSizes: sizes,
      activation: parsed.activation as DeepActivation,
      layers,
      optimizerState: { step: 0, moments: createZeroMoments(sizes) },
      epoch: typeof parsed.epoch === 'number' && Number.isFinite(parsed.epoch) ? Math.max(0, Math.floor(parsed.epoch)) : 0,
    };
  } catch {
    return null;
  }
}

/* ============================================================================
 * 2. K-Means++ Clustering & Distance Anomaly Core
 * ============================================================================ */

export interface ClusterPoint {
  x: number;
  y: number;
}

export interface KMeansState {
  k: number;
  points: ClusterPoint[];
  centroids: ClusterPoint[];
  assignments: number[];
  iteration: number;
  converged: boolean;
  inertia: number;
  silhouette: number;
  anomalyIndices: number[];
}

function sqDist(a: ClusterPoint, b: ClusterPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function generateClusterDataset(countPerBlob = 22, seed = 404): ClusterPoint[] {
  const rng = createSeededRng(seed);
  const centers: ClusterPoint[] = [
    { x: -0.55, y: 0.48 },
    { x: 0.56, y: 0.44 },
    { x: -0.45, y: -0.5 },
    { x: 0.52, y: -0.45 },
  ];
  const clamp = (v: number) => Math.max(-0.94, Math.min(0.94, v));
  const points: ClusterPoint[] = [];

  for (const c of centers) {
    for (let i = 0; i < countPerBlob; i++) {
      const u1 = Math.max(1e-6, rng());
      const u2 = rng();
      const mag = Math.sqrt(-2 * Math.log(u1)) * 0.14;
      const angle = 2 * Math.PI * u2;
      points.push({
        x: clamp(c.x + Math.cos(angle) * mag),
        y: clamp(c.y + Math.sin(angle) * mag),
      });
    }
  }
  // Add 3 deliberate anomalies
  points.push({ x: 0.0, y: 0.88 }, { x: -0.9, y: -0.02 }, { x: 0.05, y: -0.88 });
  return points;
}

export function initKMeansPlusPlus(
  points: ReadonlyArray<ClusterPoint>,
  k: number,
  seed = 77
): KMeansState {
  const safeK = Math.max(2, Math.min(6, Math.min(points.length, Math.round(k))));
  const rng = createSeededRng(seed);
  const centroids: ClusterPoint[] = [];

  if (points.length > 0) {
    centroids.push({ ...points[Math.floor(rng() * points.length)] });
    while (centroids.length < safeK) {
      const dists = points.map((p) =>
        Math.min(...centroids.map((c) => sqDist(p, c)))
      );
      const sumD = dists.reduce((acc, d) => acc + d, 0);
      if (sumD <= 1e-12) {
        centroids.push({ ...points[centroids.length % points.length] });
        continue;
      }
      let target = rng() * sumD;
      let chosen = points[points.length - 1];
      for (let i = 0; i < points.length; i++) {
        target -= dists[i];
        if (target <= 0) {
          chosen = points[i];
          break;
        }
      }
      centroids.push({ ...chosen });
    }
  }

  return evaluateKMeansState([...points], centroids, 0, false);
}

function evaluateKMeansState(
  points: ClusterPoint[],
  centroids: ClusterPoint[],
  iteration: number,
  converged: boolean
): KMeansState {
  const k = centroids.length;
  const assignments: number[] = [];
  const distances: number[] = [];
  let inertia = 0;

  for (const p of points) {
    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < k; c++) {
      const d = sqDist(p, centroids[c]);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    assignments.push(bestC);
    distances.push(Math.sqrt(bestD));
    inertia += bestD;
  }

  // Average Silhouette Score
  let silSum = 0;
  for (let i = 0; i < points.length; i++) {
    const ci = assignments[i];
    let aSum = 0;
    let aCount = 0;
    const bSums = new Array(k).fill(0);
    const bCounts = new Array(k).fill(0);
    for (let j = 0; j < points.length; j++) {
      if (i === j) continue;
      const dist = Math.sqrt(sqDist(points[i], points[j]));
      if (assignments[j] === ci) {
        aSum += dist;
        aCount += 1;
      } else {
        bSums[assignments[j]] += dist;
        bCounts[assignments[j]] += 1;
      }
    }
    const a = aCount > 0 ? aSum / aCount : 0;
    let b = Infinity;
    for (let c = 0; c < k; c++) {
      if (c !== ci && bCounts[c] > 0) {
        b = Math.min(b, bSums[c] / bCounts[c]);
      }
    }
    const denom = Math.max(a, b);
    const s = Number.isFinite(denom) && denom > 1e-12 ? (b - a) / denom : 0;
    silSum += s;
  }
  const silhouette = points.length > 0 ? silSum / points.length : 0;

  // Anomaly detection: points > mean + 1.8 * std distance from assigned centroid
  const meanD = distances.reduce((acc, d) => acc + d, 0) / Math.max(1, distances.length);
  const variance =
    distances.reduce((acc, d) => acc + (d - meanD) * (d - meanD), 0) /
    Math.max(1, distances.length);
  const threshold = meanD + 1.8 * Math.sqrt(variance);
  const anomalyIndices = distances
    .map((d, idx) => (d > threshold && d > 0.25 ? idx : -1))
    .filter((idx) => idx >= 0);

  return {
    k,
    points,
    centroids,
    assignments,
    iteration,
    converged,
    inertia,
    silhouette,
    anomalyIndices,
  };
}

export function stepKMeans(state: KMeansState): KMeansState {
  if (state.points.length === 0 || state.k === 0) return state;
  const sums = Array.from({ length: state.k }, () => ({ x: 0, y: 0, count: 0 }));

  for (let i = 0; i < state.points.length; i++) {
    const c = state.assignments[i];
    sums[c].x += state.points[i].x;
    sums[c].y += state.points[i].y;
    sums[c].count += 1;
  }

  let maxShift = 0;
  const nextCentroids = state.centroids.map((old, c) => {
    if (sums[c].count === 0) return { ...old };
    const next = {
      x: sums[c].x / sums[c].count,
      y: sums[c].y / sums[c].count,
    };
    maxShift = Math.max(maxShift, Math.sqrt(sqDist(old, next)));
    return next;
  });

  return evaluateKMeansState(
    state.points,
    nextCentroids,
    state.iteration + 1,
    maxShift < 1e-4
  );
}

/* ============================================================================
 * 3. Polynomial Ridge Regression (Exact Normal Equations via Gaussian Elim)
 * ============================================================================ */

export type RegressionDatasetId = 'sine' | 'quadratic' | 'step' | 'damped';

export interface RegressionPoint {
  x: number;
  y: number;
}

export interface RegressionFit {
  degree: number;
  lambda: number;
  weights: number[]; // w[0] + w[1]*x + ... + w[d]*x^d
  mse: number;
  r2: number;
}

export function generateRegressionDataset(
  id: RegressionDatasetId,
  count = 28,
  noise = 0.14,
  seed = 909
): RegressionPoint[] {
  const n = Math.max(10, Math.min(100, Math.round(count)));
  const rng = createSeededRng(seed);
  const points: RegressionPoint[] = [];

  for (let i = 0; i < n; i++) {
    const x = -1 + (2 * i) / (n - 1);
    let y = 0;
    if (id === 'sine') y = Math.sin(x * Math.PI) * 0.72;
    else if (id === 'quadratic') y = 0.9 * x * x - 0.35 * x - 0.25;
    else if (id === 'step') y = x < 0 ? -0.55 : 0.55;
    else y = Math.cos(x * Math.PI * 1.5) * Math.exp(-Math.abs(x) * 1.2) * 0.85;

    const jitter = (rng() * 2 - 1) * noise;
    points.push({ x, y: Math.max(-1.1, Math.min(1.1, y + jitter)) });
  }
  return points;
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const m = b.length;
  const aug = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < m; col++) {
    // Partial pivoting
    let pivotRow = col;
    for (let r = col + 1; r < m; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) {
        pivotRow = r;
      }
    }
    [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    const pivot = Math.abs(aug[col][col]) < 1e-12 ? 1e-12 : aug[col][col];

    for (let c = col; c <= m; c++) {
      aug[col][c] /= pivot;
    }
    for (let r = 0; r < m; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = col; c <= m; c++) {
        aug[r][c] -= factor * aug[col][c];
      }
    }
  }

  return aug.map((row) => (Number.isFinite(row[m]) ? row[m] : 0));
}

export function predictPolynomial(weights: ReadonlyArray<number>, x: number): number {
  let y = 0;
  let xp = 1;
  for (let i = 0; i < weights.length; i++) {
    y += weights[i] * xp;
    xp *= x;
  }
  return y;
}

export function fitPolynomialRidge(
  points: ReadonlyArray<RegressionPoint>,
  degree: number,
  lambda = 0.001
): RegressionFit {
  const d = Math.max(1, Math.min(9, Math.round(degree)));
  const m = d + 1;
  const safeLambda = Math.max(0, Math.min(10, lambda));

  if (points.length === 0) {
    return { degree: d, lambda: safeLambda, weights: new Array(m).fill(0), mse: 0, r2: 0 };
  }

  const xtx = Array.from({ length: m }, () => new Array(m).fill(0));
  const xty = new Array(m).fill(0);

  for (const pt of points) {
    const phi: number[] = new Array(m);
    phi[0] = 1;
    for (let p = 1; p < m; p++) phi[p] = phi[p - 1] * pt.x;
    for (let r = 0; r < m; r++) {
      xty[r] += phi[r] * pt.y;
      for (let c = 0; c < m; c++) {
        xtx[r][c] += phi[r] * phi[c];
      }
    }
  }

  // Regularize non-bias terms
  for (let i = 1; i < m; i++) {
    xtx[i][i] += safeLambda;
  }
  // Tiny diagonal stabilization for numerical safety
  xtx[0][0] += 1e-10;

  const weights = solveLinearSystem(xtx, xty);
  const meanY = points.reduce((acc, p) => acc + p.y, 0) / points.length;
  let ssRes = 0;
  let ssTot = 0;
  for (const pt of points) {
    const pred = predictPolynomial(weights, pt.x);
    ssRes += (pt.y - pred) * (pt.y - pred);
    ssTot += (pt.y - meanY) * (pt.y - meanY);
  }
  const mse = ssRes / points.length;
  const r2 = ssTot > 1e-12 ? Math.max(-2, 1 - ssRes / ssTot) : 1;

  return { degree: d, lambda: safeLambda, weights, mse, r2 };
}

/* ============================================================================
 * 4. TF-IDF Semantic Retrieval & Leave-One-Out Cross-Validation for NLP
 * ============================================================================ */

export interface SemanticMatch {
  sample: TextTrainingSample;
  similarity: number;
}

export function findSemanticMatches(
  queryText: string,
  corpus: ReadonlyArray<TextTrainingSample>,
  topK = 3
): SemanticMatch[] {
  const qTokens = tokenizeMlText(queryText);
  if (qTokens.length === 0 || corpus.length === 0) return [];

  const docTokensList = corpus.map((s) => tokenizeMlText(s.text));
  const df: Record<string, number> = {};
  for (const toks of docTokensList) {
    const unique = new Set(toks);
    for (const t of unique) df[t] = (df[t] || 0) + 1;
  }

  const N = corpus.length;
  const idf = (term: string) => Math.log((N + 1) / ((df[term] || 0) + 1)) + 1;

  const toVector = (tokens: string[]) => {
    const tf: Record<string, number> = {};
    for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
    const vec: Record<string, number> = {};
    let normSq = 0;
    for (const [term, count] of Object.entries(tf)) {
      const w = (count / Math.max(1, tokens.length)) * idf(term);
      vec[term] = w;
      normSq += w * w;
    }
    return { vec, norm: Math.sqrt(normSq) || 1 };
  };

  const qVec = toVector(qTokens);
  return corpus
    .map((sample, idx) => {
      const dVec = toVector(docTokensList[idx]);
      let dot = 0;
      for (const [term, w] of Object.entries(qVec.vec)) {
        if (dVec.vec[term]) dot += w * dVec.vec[term];
      }
      return {
        sample,
        similarity: Math.max(0, Math.min(1, dot / (qVec.norm * dVec.norm))),
      };
    })
    .filter((m) => m.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}

export function evaluateNaiveBayesLeaveOneOut(
  samples: ReadonlyArray<TextTrainingSample>,
  trainFn: (subset: ReadonlyArray<TextTrainingSample>) => unknown,
  predictFn: (model: any, text: string) => { predictedClass: string }
): { accuracy: number; correct: number; total: number } {
  if (samples.length < 2) return { accuracy: 0, correct: 0, total: samples.length };
  let correct = 0;
  for (let i = 0; i < samples.length; i++) {
    const subset = samples.filter((_, idx) => idx !== i);
    const model = trainFn(subset);
    const pred = predictFn(model, samples[i].text);
    if (pred.predictedClass === samples[i].label) correct += 1;
  }
  return {
    accuracy: correct / samples.length,
    correct,
    total: samples.length,
  };
}
