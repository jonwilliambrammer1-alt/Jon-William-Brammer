import {
  parseCsvNumericDataset,
  type SuperMlTask,
  type SuperThinkingLevel,
} from './geminiSuperIntelCore.ts';

export type HyperMlTask = SuperMlTask;

export interface HyperMlDatasetPreset {
  id: string;
  name: string;
  task: HyperMlTask;
  description: string;
  targetColumn: string;
  csv: string;
}

export interface HyperMlConfig {
  task: HyperMlTask;
  targetColumn: string | null;
  testRatio: number; // 0.2 to 0.4
  ridgeLambda: number; // 0.01 to 10
  kNeighbors: number; // 2 to 7
  anomalyZThreshold: number; // 1.5 to 3.5
  seed: number;
}

export interface Standardizer {
  features: string[];
  means: number[];
  stds: number[];
}

export interface TournamentModelResult {
  id: string;
  name: string;
  family: string;
  primaryMetricLabel: string;
  primaryScore: number; // higher is better (for ranking)
  primaryDisplay: string;
  secondaryMetricLabel: string;
  secondaryDisplay: string;
  trainScoreDisplay: string;
  overfitGap: number;
  notes: string;
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number; // normalized 0..100 for display
  rawDrop: number;
}

export interface LossPoint {
  epoch: number;
  loss: number;
}

export interface PredictionPoint {
  actual: number;
  predicted: number;
}

export interface AnomalyRowScore {
  rowIndex: number;
  zMax: number;
  l2Dist: number;
  knnDist: number;
  compositeScore: number;
  votes: number;
  isConsensusAnomaly: boolean;
  values: Record<string, number>;
}

export interface TrainedPredictorState {
  modelId: string;
  modelName: string;
  task: HyperMlTask;
  targetColumn: string | null;
  features: string[];
  standardizer: Standardizer;
  // Regression / Classification linear params
  weights?: number[];
  bias?: number;
  // Poly degree-2 ridge params
  polyPairs?: Array<[number, number]>;
  // k-NN reference data (standardized)
  trainX?: number[][];
  trainY?: number[];
  kNeighbors?: number;
  // Centroid params
  posCentroid?: number[];
  negCentroid?: number[];
  // Baseline constant
  constantPred?: number;
  // Anomaly threshold
  anomalyZThreshold?: number;
  l2Threshold?: number;
  knnThreshold?: number;
}

export interface HyperMlRunReport {
  id: string;
  datasetName: string;
  task: HyperMlTask;
  targetColumn: string | null;
  featureColumns: string[];
  totalRows: number;
  skippedRows: number;
  trainRows: number;
  testRows: number;
  winner: TournamentModelResult;
  leaderboard: TournamentModelResult[];
  featureImportances: FeatureImportanceItem[];
  importanceSource: 'permutation' | 'model-weight' | 'anomaly-z';
  confusionMatrix: ConfusionMatrix | null;
  lossCurve: LossPoint[];
  regressionPoints: PredictionPoint[];
  anomalyRows: AnomalyRowScore[];
  consensusAnomalyCount: number;
  runtimeMs: number;
  config: HyperMlConfig;
  predictor: TrainedPredictorState;
  featureRanges: Record<string, { min: number; max: number; mean: number }>;
  createdAt: string;
}

export interface GeminiHyperMlSynthesis {
  championDiagnosis: string;
  nextGenEnsemblePlan: string[];
  hyperparameterGrid: string[];
  dataQualityActions: string[];
  productionDeploymentChecklist: string[];
  pythonTrainingCode: string;
}

export interface HyperMlExperimentEntry {
  id: string;
  datasetName: string;
  task: HyperMlTask;
  winnerName: string;
  primaryMetricLabel: string;
  primaryDisplay: string;
  secondaryDisplay: string;
  rowCount: number;
  testRatio: number;
  ridgeLambda: number;
  kNeighbors: number;
  createdAt: string;
}

export const HYPER_ML_LEDGER_KEY = 'apex_hyper_ml_experiment_ledger_v1';

export const HYPER_ML_PRESETS: readonly HyperMlDatasetPreset[] = [
  {
    id: 'cloud-throughput-reg',
    name: 'Cloud Latency & Throughput (Regression)',
    task: 'regression',
    description:
      'Predict cluster throughput (RPS) from CPU, memory, queue depth, active workers, and RTT.',
    targetColumn: 'throughput_rps',
    csv: `cpu_pct,mem_pct,queue_depth,workers,rtt_ms,throughput_rps
24,38,4,4,14,420
31,42,6,4,16,495
38,47,9,6,18,640
45,53,12,6,21,710
52,58,15,8,24,845
58,63,18,8,27,910
64,69,22,10,32,1015
71,74,28,10,38,1060
78,80,35,12,46,1120
84,86,44,12,57,1085
28,40,5,4,15,465
35,45,7,6,17,595
42,50,11,6,20,680
49,56,14,8,23,805
55,61,16,8,25,885
62,67,20,10,30,985
68,72,25,10,35,1045
75,78,31,12,42,1110
82,84,40,12,52,1095
26,39,4,4,14,445
33,44,7,5,17,540
40,49,10,6,19,665
47,54,13,7,22,760
54,60,15,8,25,865
60,65,19,9,28,945
66,71,24,10,34,1025
73,76,29,11,40,1080
80,82,38,12,49,1105`,
  },
  {
    id: 'incident-risk-clf',
    name: 'Service Incident Risk (Classification)',
    task: 'classification',
    description:
      'Predict whether a node enters outage risk (0=Stable, 1=Incident) from telemetry signals.',
    targetColumn: 'incident_risk',
    csv: `cpu_pct,mem_pct,disk_io_ms,error_rate_pct,queue_depth,incident_risk
22,36,5,0.1,2,0
29,42,7,0.2,4,0
34,47,8,0.3,5,0
41,51,10,0.4,7,0
48,58,13,0.6,10,0
54,62,15,0.8,12,0
68,76,24,2.1,22,1
74,82,30,3.2,28,1
79,86,36,4.1,34,1
85,91,45,5.4,42,1
91,94,58,6.8,51,1
26,39,6,0.1,3,0
32,45,8,0.2,5,0
39,49,9,0.3,6,0
46,55,12,0.5,9,0
52,60,14,0.7,11,0
65,73,21,1.9,19,1
72,80,28,2.9,26,1
77,85,34,3.8,31,1
83,89,42,4.9,39,1
88,92,51,6.1,47,1
36,48,9,0.4,6,0
57,66,17,1.2,15,0
63,71,20,1.7,18,1
70,78,26,2.5,24,1
44,53,11,0.5,8,0`,
  },
  {
    id: 'security-telemetry-anom',
    name: 'Network Intrusion Telemetry (Anomaly)',
    task: 'anomaly',
    description:
      'Detect stealth bursts and packet anomalies using multi-detector consensus scoring.',
    targetColumn: 'packet_loss_pct',
    csv: `latency_ms,packet_loss_pct,req_per_sec,failed_auth,outbound_mb
18,0.1,310,0,12
20,0.2,325,1,14
19,0.1,305,0,11
22,0.2,340,1,15
21,0.1,318,0,13
17,0.1,298,0,10
23,0.3,352,1,16
142,4.8,980,28,145
20,0.2,330,1,13
19,0.1,315,0,12
21,0.2,322,0,14
18,0.1,308,1,11
168,6.2,1240,42,210
22,0.2,335,0,15
20,0.1,312,0,12
19,0.2,328,1,13
95,2.1,640,16,88
21,0.1,320,0,14
18,0.2,302,0,11
23,0.2,345,1,16
20,0.1,316,0,12
19,0.1,309,0,13`,
  },
];

function createSeededRng(seed: number): () => number {
  let state = (seed | 0) || 42;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, decimals = 4): number {
  if (!Number.isFinite(v)) return 0;
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

export function fitStandardizer(rows: number[][], features: string[]): Standardizer {
  const cols = features.length;
  const n = Math.max(rows.length, 1);
  const means = new Array<number>(cols).fill(0);
  const stds = new Array<number>(cols).fill(1);

  for (let c = 0; c < cols; c++) {
    let sum = 0;
    for (let r = 0; r < rows.length; r++) sum += rows[r][c];
    const mean = sum / n;
    means[c] = mean;
    let varSum = 0;
    for (let r = 0; r < rows.length; r++) {
      const d = rows[r][c] - mean;
      varSum += d * d;
    }
    const sd = Math.sqrt(varSum / n);
    stds[c] = sd > 1e-8 ? sd : 1;
  }
  return { features: [...features], means, stds };
}

export function transformMatrix(rows: number[][], std: Standardizer): number[][] {
  return rows.map((row) => row.map((v, c) => (v - std.means[c]) / std.stds[c]));
}

export function transformVector(row: number[], std: Standardizer): number[] {
  return row.map((v, c) => (v - std.means[c]) / std.stds[c]);
}

function solveLinearSystem(matrixA: number[][], vectorB: number[]): number[] {
  const n = vectorB.length;
  const A = matrixA.map((row, i) => [...row, vectorB[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(A[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
    }
    const pivot = Math.abs(A[col][col]) > 1e-12 ? A[col][col] : 1e-12;
    for (let j = col; j <= n; j++) A[col][j] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let j = col; j <= n; j++) {
        A[r][j] -= factor * A[col][j];
      }
    }
  }
  return A.map((row) => row[n]);
}

function fitRidgeRegression(X: number[][], y: number[], lambda: number): { bias: number; weights: number[] } {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const p = d + 1; // index 0 = bias (not regularized)
  const XtX = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const Xty = new Array<number>(p).fill(0);

  for (let i = 0; i < n; i++) {
    const row = [1, ...X[i]];
    for (let a = 0; a < p; a++) {
      Xty[a] += row[a] * y[i];
      for (let b = 0; b < p; b++) {
        XtX[a][b] += row[a] * row[b];
      }
    }
  }
  for (let a = 1; a < p; a++) {
    XtX[a][a] += Math.max(1e-4, lambda);
  }
  const solved = solveLinearSystem(XtX, Xty);
  return { bias: solved[0] ?? 0, weights: solved.slice(1) };
}

function buildPolyPairs(d: number): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < d; i++) {
    pairs.push([i, i]); // square term
  }
  const maxInteractions = Math.min(d, 5);
  for (let i = 0; i < maxInteractions; i++) {
    for (let j = i + 1; j < maxInteractions; j++) {
      pairs.push([i, j]);
    }
  }
  return pairs;
}

function expandPoly(row: number[], pairs: Array<[number, number]>): number[] {
  return [...row, ...pairs.map(([a, b]) => row[a] * row[b])];
}

function euclidean(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

function predictKnnReg(trainX: number[][], trainY: number[], x: number[], k: number): number {
  const dists = trainX
    .map((tx, idx) => ({ dist: euclidean(tx, x), y: trainY[idx] }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, Math.min(k, trainX.length));
  let wSum = 0;
  let wySum = 0;
  for (const d of dists) {
    const w = 1 / (d.dist + 1e-4);
    wSum += w;
    wySum += w * d.y;
  }
  return wSum > 0 ? wySum / wSum : 0;
}

function predictKnnClfProb(trainX: number[][], trainY: number[], x: number[], k: number): number {
  const dists = trainX
    .map((tx, idx) => ({ dist: euclidean(tx, x), y: trainY[idx] }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, Math.min(k, trainX.length));
  let wSum = 0;
  let wySum = 0;
  for (const d of dists) {
    const w = 1 / (d.dist + 1e-4);
    wSum += w;
    wySum += w * d.y;
  }
  return wSum > 0 ? wySum / wSum : 0.5;
}

function sigmoid(z: number): number {
  const c = clamp(z, -24, 24);
  return 1 / (1 + Math.exp(-c));
}

function fitLogisticRegression(
  X: number[][],
  y: number[],
  lambda: number,
  epochs = 160,
  lr = 0.18
): { weights: number[]; bias: number; lossCurve: LossPoint[] } {
  const n = Math.max(X.length, 1);
  const d = X[0]?.length ?? 0;
  const weights = new Array<number>(d).fill(0);
  let bias = 0;
  const lossCurve: LossPoint[] = [];

  for (let epoch = 1; epoch <= epochs; epoch++) {
    const gradW = new Array<number>(d).fill(0);
    let gradB = 0;
    let lossSum = 0;

    for (let i = 0; i < X.length; i++) {
      let z = bias;
      for (let j = 0; j < d; j++) z += weights[j] * X[i][j];
      const p = sigmoid(z);
      const err = p - y[i];
      gradB += err;
      for (let j = 0; j < d; j++) gradW[j] += err * X[i][j];

      const pSafe = clamp(p, 1e-7, 1 - 1e-7);
      lossSum += -(y[i] * Math.log(pSafe) + (1 - y[i]) * Math.log(1 - pSafe));
    }

    const regPenalty = (lambda / (2 * n)) * weights.reduce((acc, w) => acc + w * w, 0);
    if (epoch === 1 || epoch % 10 === 0 || epoch === epochs) {
      lossCurve.push({ epoch, loss: round(lossSum / n + regPenalty, 4) });
    }

    bias -= lr * (gradB / n);
    for (let j = 0; j < d; j++) {
      weights[j] -= lr * (gradW[j] / n + (lambda / n) * weights[j]);
    }
  }

  return { weights, bias, lossCurve };
}

function computeRegMetrics(actual: number[], predicted: number[]): { r2: number; rmse: number; mae: number } {
  const n = Math.max(actual.length, 1);
  const mean = actual.reduce((a, b) => a + b, 0) / n;
  let ssRes = 0;
  let ssTot = 0;
  let absErr = 0;
  for (let i = 0; i < actual.length; i++) {
    const diff = actual[i] - predicted[i];
    ssRes += diff * diff;
    ssTot += (actual[i] - mean) ** 2;
    absErr += Math.abs(diff);
  }
  const r2 = ssTot > 1e-12 ? 1 - ssRes / ssTot : 1;
  return { r2, rmse: Math.sqrt(ssRes / n), mae: absErr / n };
}

function computeClfMetrics(actual: number[], probs: number[]): {
  accuracy: number;
  f1: number;
  matrix: ConfusionMatrix;
} {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (let i = 0; i < actual.length; i++) {
    const pred = probs[i] >= 0.5 ? 1 : 0;
    const act = actual[i] >= 0.5 ? 1 : 0;
    if (pred === 1 && act === 1) tp++;
    else if (pred === 1 && act === 0) fp++;
    else if (pred === 0 && act === 1) fn++;
    else tn++;
  }
  const total = Math.max(actual.length, 1);
  const accuracy = (tp + tn) / total;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return {
    accuracy,
    f1,
    matrix: {
      tp,
      fp,
      fn,
      tn,
      precision: round(precision, 3),
      recall: round(recall, 3),
    },
  };
}

export function predictWithTrainedState(
  predictor: TrainedPredictorState,
  featureValues: Record<string, number>
): { rawOutput: number; label: string; confidence: number | null; detail: string } {
  const rawVec = predictor.features.map((f) =>
    Number.isFinite(featureValues[f]) ? featureValues[f] : 0
  );
  const zVec = transformVector(rawVec, predictor.standardizer);

  if (predictor.task === 'anomaly') {
    const zMax = Math.max(...zVec.map((v) => Math.abs(v)));
    const l2Dist = Math.sqrt(zVec.reduce((a, v) => a + v * v, 0));
    const tx = predictor.trainX ?? [];
    const k = Math.min(predictor.kNeighbors ?? 3, Math.max(tx.length, 1));
    const knnDist = tx.length
      ? tx
          .map((row) => euclidean(row, zVec))
          .sort((a, b) => a - b)
          .slice(0, k)
          .reduce((a, b) => a + b, 0) / k
      : 0;
    let votes = 0;
    if (zMax >= (predictor.anomalyZThreshold ?? 2.0)) votes++;
    if (l2Dist >= (predictor.l2Threshold ?? 2.8)) votes++;
    if (knnDist >= (predictor.knnThreshold ?? 2.2)) votes++;
    const isAnomaly = votes >= 2;
    return {
      rawOutput: round(l2Dist, 3),
      label: isAnomaly ? 'Anomaly Detected' : 'Normal Telemetry',
      confidence: round((votes / 3) * 100, 1),
      detail: `${votes}/3 detectors triggered (max |z|=${round(zMax, 2)}, L2=${round(l2Dist, 2)}, k-NN=${round(knnDist, 2)})`,
    };
  }

  let pred = predictor.constantPred ?? 0;
  if (predictor.modelId === 'ridge-linear' && predictor.weights) {
    pred = (predictor.bias ?? 0) + zVec.reduce((a, v, i) => a + v * (predictor.weights?.[i] ?? 0), 0);
  } else if (predictor.modelId === 'ridge-poly' && predictor.weights && predictor.polyPairs) {
    const exp = expandPoly(zVec, predictor.polyPairs);
    pred = (predictor.bias ?? 0) + exp.reduce((a, v, i) => a + v * (predictor.weights?.[i] ?? 0), 0);
  } else if (predictor.modelId === 'knn-reg' && predictor.trainX && predictor.trainY) {
    pred = predictKnnReg(predictor.trainX, predictor.trainY, zVec, predictor.kNeighbors ?? 3);
  } else if (predictor.modelId === 'logistic-reg' && predictor.weights) {
    const z = (predictor.bias ?? 0) + zVec.reduce((a, v, i) => a + v * (predictor.weights?.[i] ?? 0), 0);
    pred = sigmoid(z);
  } else if (predictor.modelId === 'knn-clf' && predictor.trainX && predictor.trainY) {
    pred = predictKnnClfProb(predictor.trainX, predictor.trainY, zVec, predictor.kNeighbors ?? 3);
  } else if (predictor.modelId === 'centroid-clf' && predictor.posCentroid && predictor.negCentroid) {
    const dPos = euclidean(zVec, predictor.posCentroid);
    const dNeg = euclidean(zVec, predictor.negCentroid);
    pred = sigmoid((dNeg - dPos) * 1.4);
  }

  if (predictor.task === 'classification') {
    const prob = clamp(pred, 0, 1);
    const positive = prob >= 0.5;
    return {
      rawOutput: round(prob, 4),
      label: positive ? 'Class 1 (Positive / Risk)' : 'Class 0 (Negative / Healthy)',
      confidence: round((positive ? prob : 1 - prob) * 100, 1),
      detail: `Predicted probability P(y=1) = ${(prob * 100).toFixed(1)}% using ${predictor.modelName}`,
    };
  }

  return {
    rawOutput: round(pred, 3),
    label: `${round(pred, 2)}`,
    confidence: null,
    detail: `Predicted "${predictor.targetColumn}" using ${predictor.modelName}`,
  };
}

export function runHyperMlEngine(
  csvText: string,
  config: HyperMlConfig,
  datasetName = 'Custom Dataset'
): { ok: true; report: HyperMlRunReport } | { ok: false; error: string } {
  const startedAt = Date.now();
  const parsed = parseCsvNumericDataset(csvText);
  if (parsed.error) {
    return { ok: false, error: parsed.error };
  }
  if (parsed.rows.length < 6) {
    return {
      ok: false,
      error: 'Provide at least 6 valid numeric rows to run a train/test multi-model tournament.',
    };
  }

  const task = config.task;
  const testRatio = clamp(config.testRatio, 0.2, 0.45);
  const ridgeLambda = clamp(config.ridgeLambda, 0.01, 20);
  const kNeighbors = Math.max(2, Math.min(7, Math.floor(config.kNeighbors)));
  const anomalyZThreshold = clamp(config.anomalyZThreshold, 1.5, 4.0);

  const effectiveTarget =
    task === 'anomaly'
      ? null
      : config.targetColumn && parsed.numericColumns.includes(config.targetColumn)
      ? config.targetColumn
      : parsed.numericColumns[parsed.numericColumns.length - 1];

  const featureColumns =
    task === 'anomaly'
      ? parsed.numericColumns
      : parsed.numericColumns.filter((c) => c !== effectiveTarget);

  if (featureColumns.length < 1) {
    return { ok: false, error: 'At least 1 feature column is required.' };
  }

  // Feature ranges for the live prediction playground
  const featureRanges: Record<string, { min: number; max: number; mean: number }> = {};
  for (const col of featureColumns) {
    const vals = parsed.rows.map((r) => r[col]);
    featureRanges[col] = {
      min: round(Math.min(...vals), 3),
      max: round(Math.max(...vals), 3),
      mean: round(vals.reduce((a, b) => a + b, 0) / vals.length, 3),
    };
  }

  // ANOMALY DETECTION BRANCH (3-detector consensus engine)
  if (task === 'anomaly') {
    const rawX = parsed.rows.map((row) => featureColumns.map((c) => row[c]));
    const std = fitStandardizer(rawX, featureColumns);
    const Z = transformMatrix(rawX, std);
    const k = Math.min(kNeighbors, Math.max(Z.length - 1, 1));

    const zMaxArr = Z.map((row) => Math.max(...row.map((v) => Math.abs(v))));
    const l2Arr = Z.map((row) => Math.sqrt(row.reduce((a, v) => a + v * v, 0)));
    const knnArr = Z.map((row, idx) => {
      const dists = Z.filter((_, j) => j !== idx)
        .map((other) => euclidean(row, other))
        .sort((a, b) => a - b)
        .slice(0, k);
      return dists.length ? dists.reduce((a, b) => a + b, 0) / dists.length : 0;
    });

    const meanL2 = l2Arr.reduce((a, b) => a + b, 0) / l2Arr.length;
    const stdL2 = Math.sqrt(l2Arr.reduce((a, v) => a + (v - meanL2) ** 2, 0) / l2Arr.length) || 1;
    const l2Threshold = meanL2 + 1.5 * stdL2;

    const meanKnn = knnArr.reduce((a, b) => a + b, 0) / knnArr.length;
    const stdKnn = Math.sqrt(knnArr.reduce((a, v) => a + (v - meanKnn) ** 2, 0) / knnArr.length) || 1;
    const knnThreshold = meanKnn + 1.5 * stdKnn;

    const zFlagCount = zMaxArr.filter((v) => v >= anomalyZThreshold).length;
    const l2FlagCount = l2Arr.filter((v) => v >= l2Threshold).length;
    const knnFlagCount = knnArr.filter((v) => v >= knnThreshold).length;

    const anomalyRows: AnomalyRowScore[] = parsed.rows
      .map((values, idx) => {
        const votes =
          (zMaxArr[idx] >= anomalyZThreshold ? 1 : 0) +
          (l2Arr[idx] >= l2Threshold ? 1 : 0) +
          (knnArr[idx] >= knnThreshold ? 1 : 0);
        const compositeScore = round(
          0.35 * (zMaxArr[idx] / anomalyZThreshold) +
            0.35 * (l2Arr[idx] / Math.max(l2Threshold, 1e-6)) +
            0.3 * (knnArr[idx] / Math.max(knnThreshold, 1e-6)),
          3
        );
        return {
          rowIndex: idx + 1,
          zMax: round(zMaxArr[idx], 3),
          l2Dist: round(l2Arr[idx], 3),
          knnDist: round(knnArr[idx], 3),
          compositeScore,
          votes,
          isConsensusAnomaly: votes >= 2,
          values,
        };
      })
      .sort((a, b) => b.compositeScore - a.compositeScore);

    const consensusCount = anomalyRows.filter((r) => r.isConsensusAnomaly).length;

    const leaderboard: TournamentModelResult[] = [
      {
        id: 'consensus-ensemble',
        name: '3-Detector Consensus Ensemble',
        family: 'Ensemble Outlier Engine',
        primaryMetricLabel: 'Consensus Anomalies',
        primaryScore: consensusCount,
        primaryDisplay: `${consensusCount} / ${parsed.rows.length}`,
        secondaryMetricLabel: 'Anomaly Rate',
        secondaryDisplay: `${((consensusCount / parsed.rows.length) * 100).toFixed(1)}%`,
        trainScoreDisplay: 'Unsupervised',
        overfitGap: 0,
        notes: 'Flags rows where at least 2 of 3 independent detectors agree.',
      },
      {
        id: 'zscore-detector',
        name: 'Peak Z-Score Detector',
        family: 'Statistical Bound',
        primaryMetricLabel: 'Flagged Rows',
        primaryScore: zFlagCount,
        primaryDisplay: `${zFlagCount} / ${parsed.rows.length}`,
        secondaryMetricLabel: 'Threshold',
        secondaryDisplay: `|z| ≥ ${anomalyZThreshold.toFixed(1)}`,
        trainScoreDisplay: 'Unsupervised',
        overfitGap: 0,
        notes: 'Catches sharp single-feature spikes.',
      },
      {
        id: 'l2-mahalanobis',
        name: 'Diagonal Mahalanobis L2',
        family: 'Multivariate Distance',
        primaryMetricLabel: 'Flagged Rows',
        primaryScore: l2FlagCount,
        primaryDisplay: `${l2FlagCount} / ${parsed.rows.length}`,
        secondaryMetricLabel: 'Threshold',
        secondaryDisplay: `L2 ≥ ${round(l2Threshold, 2)}`,
        trainScoreDisplay: 'Unsupervised',
        overfitGap: 0,
        notes: 'Captures combined multi-feature drift.',
      },
      {
        id: 'knn-density',
        name: `k-NN Local Density (k=${k})`,
        family: 'Neighborhood Isolation',
        primaryMetricLabel: 'Flagged Rows',
        primaryScore: knnFlagCount,
        primaryDisplay: `${knnFlagCount} / ${parsed.rows.length}`,
        secondaryMetricLabel: 'Threshold',
        secondaryDisplay: `d ≥ ${round(knnThreshold, 2)}`,
        trainScoreDisplay: 'Unsupervised',
        overfitGap: 0,
        notes: 'Isolates points far from local peer clusters.',
      },
    ];

    // Feature variance contribution to anomaly score
    const rawContribs = featureColumns.map((feature, cIdx) => {
      const anomMeanAbsZ =
        consensusCount > 0
          ? anomalyRows
              .filter((r) => r.isConsensusAnomaly)
              .reduce((a, r) => a + Math.abs((r.values[feature] - std.means[cIdx]) / std.stds[cIdx]), 0) /
            consensusCount
          : Z.reduce((a, row) => a + Math.abs(row[cIdx]), 0) / Z.length;
      return { feature, rawDrop: round(anomMeanAbsZ, 3) };
    });
    const maxC = Math.max(...rawContribs.map((x) => x.rawDrop), 1e-6);
    const featureImportances = rawContribs
      .map((x) => ({
        feature: x.feature,
        rawDrop: x.rawDrop,
        importance: round((x.rawDrop / maxC) * 100, 1),
      }))
      .sort((a, b) => b.importance - a.importance);

    return {
      ok: true,
      report: {
        id: `hml-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        datasetName,
        task,
        targetColumn: null,
        featureColumns,
        totalRows: parsed.rows.length,
        skippedRows: parsed.skippedRows,
        trainRows: parsed.rows.length,
        testRows: 0,
        winner: leaderboard[0],
        leaderboard,
        featureImportances,
        importanceSource: 'anomaly-z',
        confusionMatrix: null,
        lossCurve: [],
        regressionPoints: [],
        anomalyRows,
        consensusAnomalyCount: consensusCount,
        runtimeMs: Date.now() - startedAt,
        config: { ...config, targetColumn: null, testRatio, ridgeLambda, kNeighbors: k, anomalyZThreshold },
        predictor: {
          modelId: 'consensus-ensemble',
          modelName: '3-Detector Consensus Ensemble',
          task: 'anomaly',
          targetColumn: null,
          features: featureColumns,
          standardizer: std,
          trainX: Z,
          kNeighbors: k,
          anomalyZThreshold,
          l2Threshold,
          knnThreshold,
        },
        featureRanges,
        createdAt: new Date().toISOString(),
      },
    };
  }

  // Deterministic train/test split (zero leakage!)
  const rng = createSeededRng(config.seed);
  const indices = parsed.rows.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const testCount = Math.max(2, Math.floor(indices.length * testRatio));
  const testIdx = indices.slice(0, testCount);
  const trainIdx = indices.slice(testCount);

  const rawTrainX = trainIdx.map((i) => featureColumns.map((c) => parsed.rows[i][c]));
  const rawTestX = testIdx.map((i) => featureColumns.map((c) => parsed.rows[i][c]));
  const trainY = trainIdx.map((i) => parsed.rows[i][effectiveTarget!]);
  const testY = testIdx.map((i) => parsed.rows[i][effectiveTarget!]);

  const std = fitStandardizer(rawTrainX, featureColumns);
  const trainX = transformMatrix(rawTrainX, std);
  const testX = transformMatrix(rawTestX, std);

  // REGRESSION BRANCH
  if (task === 'regression') {
    const meanY = trainY.reduce((a, b) => a + b, 0) / trainY.length;
    const baseTest = computeRegMetrics(testY, testY.map(() => meanY));

    const ridge = fitRidgeRegression(trainX, trainY, ridgeLambda);
    const ridgeTrainPred = trainX.map(
      (r) => ridge.bias + r.reduce((a, v, i) => a + v * ridge.weights[i], 0)
    );
    const ridgeTestPred = testX.map(
      (r) => ridge.bias + r.reduce((a, v, i) => a + v * ridge.weights[i], 0)
    );
    const ridgeTrainM = computeRegMetrics(trainY, ridgeTrainPred);
    const ridgeTestM = computeRegMetrics(testY, ridgeTestPred);

    const polyPairs = buildPolyPairs(featureColumns.length);
    const trainPoly = trainX.map((r) => expandPoly(r, polyPairs));
    const testPoly = testX.map((r) => expandPoly(r, polyPairs));
    const polyRidge = fitRidgeRegression(trainPoly, trainY, Math.max(ridgeLambda, 0.5));
    const polyTrainPred = trainPoly.map(
      (r) => polyRidge.bias + r.reduce((a, v, i) => a + v * polyRidge.weights[i], 0)
    );
    const polyTestPred = testPoly.map(
      (r) => polyRidge.bias + r.reduce((a, v, i) => a + v * polyRidge.weights[i], 0)
    );
    const polyTrainM = computeRegMetrics(trainY, polyTrainPred);
    const polyTestM = computeRegMetrics(testY, polyTestPred);

    const kEff = Math.min(kNeighbors, Math.max(trainX.length - 1, 1));
    const knnTrainPred = trainX.map((r) => predictKnnReg(trainX, trainY, r, kEff));
    const knnTestPred = testX.map((r) => predictKnnReg(trainX, trainY, r, kEff));
    const knnTrainM = computeRegMetrics(trainY, knnTrainPred);
    const knnTestM = computeRegMetrics(testY, knnTestPred);

    const entries: Array<{
      result: TournamentModelResult;
      preds: number[];
      evalFn: (matrix: number[][]) => number[];
      predictor: TrainedPredictorState;
    }> = [
      {
        result: {
          id: 'ridge-linear',
          name: `Ridge Linear Regression (λ=${ridgeLambda})`,
          family: 'L2 Regularized Linear',
          primaryMetricLabel: 'Test R²',
          primaryScore: ridgeTestM.r2,
          primaryDisplay: ridgeTestM.r2.toFixed(3),
          secondaryMetricLabel: 'Test RMSE',
          secondaryDisplay: ridgeTestM.rmse.toFixed(3),
          trainScoreDisplay: ridgeTrainM.r2.toFixed(3),
          overfitGap: round(ridgeTrainM.r2 - ridgeTestM.r2, 3),
          notes: 'Closed-form multivariate solver on standardized train split.',
        },
        preds: ridgeTestPred,
        evalFn: (m) => m.map((r) => ridge.bias + r.reduce((a, v, i) => a + v * ridge.weights[i], 0)),
        predictor: {
          modelId: 'ridge-linear',
          modelName: `Ridge Linear Regression (λ=${ridgeLambda})`,
          task: 'regression',
          targetColumn: effectiveTarget,
          features: featureColumns,
          standardizer: std,
          weights: ridge.weights,
          bias: ridge.bias,
        },
      },
      {
        result: {
          id: 'ridge-poly',
          name: 'Polynomial Degree-2 Ridge',
          family: 'Non-Linear Interaction Basis',
          primaryMetricLabel: 'Test R²',
          primaryScore: polyTestM.r2,
          primaryDisplay: polyTestM.r2.toFixed(3),
          secondaryMetricLabel: 'Test RMSE',
          secondaryDisplay: polyTestM.rmse.toFixed(3),
          trainScoreDisplay: polyTrainM.r2.toFixed(3),
          overfitGap: round(polyTrainM.r2 - polyTestM.r2, 3),
          notes: 'Adds quadratic and pairwise interaction features with L2 regularization.',
        },
        preds: polyTestPred,
        evalFn: (m) =>
          m.map((r) => {
            const e = expandPoly(r, polyPairs);
            return polyRidge.bias + e.reduce((a, v, i) => a + v * polyRidge.weights[i], 0);
          }),
        predictor: {
          modelId: 'ridge-poly',
          modelName: 'Polynomial Degree-2 Ridge',
          task: 'regression',
          targetColumn: effectiveTarget,
          features: featureColumns,
          standardizer: std,
          weights: polyRidge.weights,
          bias: polyRidge.bias,
          polyPairs,
        },
      },
      {
        result: {
          id: 'knn-reg',
          name: `Distance-Weighted k-NN (k=${kEff})`,
          family: 'Instance-Based Kernel',
          primaryMetricLabel: 'Test R²',
          primaryScore: knnTestM.r2,
          primaryDisplay: knnTestM.r2.toFixed(3),
          secondaryMetricLabel: 'Test RMSE',
          secondaryDisplay: knnTestM.rmse.toFixed(3),
          trainScoreDisplay: knnTrainM.r2.toFixed(3),
          overfitGap: round(knnTrainM.r2 - knnTestM.r2, 3),
          notes: 'Non-parametric inverse-distance interpolation.',
        },
        preds: knnTestPred,
        evalFn: (m) => m.map((r) => predictKnnReg(trainX, trainY, r, kEff)),
        predictor: {
          modelId: 'knn-reg',
          modelName: `Distance-Weighted k-NN (k=${kEff})`,
          task: 'regression',
          targetColumn: effectiveTarget,
          features: featureColumns,
          standardizer: std,
          trainX,
          trainY,
          kNeighbors: kEff,
        },
      },
      {
        result: {
          id: 'mean-baseline',
          name: 'Training Mean Baseline',
          family: 'Reference Floor',
          primaryMetricLabel: 'Test R²',
          primaryScore: baseTest.r2,
          primaryDisplay: baseTest.r2.toFixed(3),
          secondaryMetricLabel: 'Test RMSE',
          secondaryDisplay: baseTest.rmse.toFixed(3),
          trainScoreDisplay: '0.000',
          overfitGap: 0,
          notes: 'Predicts constant training average for sanity benchmarking.',
        },
        preds: testY.map(() => meanY),
        evalFn: (m) => m.map(() => meanY),
        predictor: {
          modelId: 'mean-baseline',
          modelName: 'Training Mean Baseline',
          task: 'regression',
          targetColumn: effectiveTarget,
          features: featureColumns,
          standardizer: std,
          constantPred: meanY,
        },
      },
    ];

    entries.sort((a, b) => b.result.primaryScore - a.result.primaryScore);
    const best = entries[0];

    // Permutation importance on test set for winning model
    const baseR2 = best.result.primaryScore;
    const rawImps = featureColumns.map((feature, colIdx) => {
      const permuted = testX.map((row) => [...row]);
      const colVals = permuted.map((r) => r[colIdx]);
      for (let i = colVals.length - 1; i > 0; i--) {
        const j = (i + 1) % colVals.length;
        [colVals[i], colVals[j]] = [colVals[j], colVals[i]];
      }
      permuted.forEach((r, i) => {
        r[colIdx] = colVals[i];
      });
      const permM = computeRegMetrics(testY, best.evalFn(permuted));
      return { feature, rawDrop: round(Math.max(0, baseR2 - permM.r2), 4) };
    });
    const rawMaxDrop = Math.max(...rawImps.map((x) => x.rawDrop), 0);
    let importanceSource: 'permutation' | 'model-weight' = 'permutation';
    let featureImportances: FeatureImportanceItem[];
    if (rawMaxDrop > 1e-6) {
      featureImportances = rawImps
        .map((x) => ({
          feature: x.feature,
          rawDrop: x.rawDrop,
          importance: round((x.rawDrop / rawMaxDrop) * 100, 1),
        }))
        .sort((a, b) => b.importance - a.importance);
    } else {
      importanceSource = 'model-weight';
      const fallback = featureColumns.map((feature, idx) => {
        const w =
          best.predictor.weights && idx < best.predictor.weights.length
            ? Math.abs(best.predictor.weights[idx])
            : Math.abs(
                trainX.reduce((acc, r, rIdx) => acc + r[idx] * (trainY[rIdx] - meanY), 0) /
                  Math.max(trainX.length, 1)
              );
        return { feature, rawDrop: round(w, 4) };
      });
      const maxW = Math.max(...fallback.map((x) => x.rawDrop), 1e-6);
      featureImportances = fallback
        .map((x) => ({
          feature: x.feature,
          rawDrop: x.rawDrop,
          importance: round((x.rawDrop / maxW) * 100, 1),
        }))
        .sort((a, b) => b.importance - a.importance);
    }

    return {
      ok: true,
      report: {
        id: `hml-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        datasetName,
        task,
        targetColumn: effectiveTarget,
        featureColumns,
        totalRows: parsed.rows.length,
        skippedRows: parsed.skippedRows,
        trainRows: trainX.length,
        testRows: testX.length,
        winner: best.result,
        leaderboard: entries.map((e) => e.result),
        featureImportances,
        importanceSource,
        confusionMatrix: null,
        lossCurve: [],
        regressionPoints: testY.map((actual, i) => ({
          actual: round(actual, 2),
          predicted: round(best.preds[i], 2),
        })),
        anomalyRows: [],
        consensusAnomalyCount: 0,
        runtimeMs: Date.now() - startedAt,
        config: { ...config, targetColumn: effectiveTarget, testRatio, ridgeLambda, kNeighbors: kEff },
        predictor: best.predictor,
        featureRanges,
        createdAt: new Date().toISOString(),
      },
    };
  }

  // CLASSIFICATION BRANCH (binary thresholded on midpoint if non-0/1)
  const yMin = Math.min(...parsed.rows.map((r) => r[effectiveTarget!]));
  const yMax = Math.max(...parsed.rows.map((r) => r[effectiveTarget!]));
  const yMid = (yMin + yMax) / 2;
  const binTrainY = trainY.map((v) => (v >= yMid ? 1 : 0));
  const binTestY = testY.map((v) => (v >= yMid ? 1 : 0));

  const posCount = binTrainY.reduce((a: number, b) => a + b, 0);
  const majorityClass = posCount >= binTrainY.length / 2 ? 1 : 0;
  const baseEval = computeClfMetrics(binTestY, binTestY.map(() => majorityClass));

  const logReg = fitLogisticRegression(trainX, binTrainY, ridgeLambda, 160, 0.22);
  const logTrainProbs = trainX.map((r) =>
    sigmoid(logReg.bias + r.reduce((a, v, i) => a + v * logReg.weights[i], 0))
  );
  const logTestProbs = testX.map((r) =>
    sigmoid(logReg.bias + r.reduce((a, v, i) => a + v * logReg.weights[i], 0))
  );
  const logTrainM = computeClfMetrics(binTrainY, logTrainProbs);
  const logTestM = computeClfMetrics(binTestY, logTestProbs);

  const kEff = Math.min(kNeighbors, Math.max(trainX.length - 1, 1));
  const knnTrainProbs = trainX.map((r) => predictKnnClfProb(trainX, binTrainY, r, kEff));
  const knnTestProbs = testX.map((r) => predictKnnClfProb(trainX, binTrainY, r, kEff));
  const knnTrainM = computeClfMetrics(binTrainY, knnTrainProbs);
  const knnTestM = computeClfMetrics(binTestY, knnTestProbs);

  // Nearest centroid classifier
  const d = featureColumns.length;
  const posRows = trainX.filter((_, i) => binTrainY[i] === 1);
  const negRows = trainX.filter((_, i) => binTrainY[i] === 0);
  const posCentroid = new Array<number>(d).fill(0);
  const negCentroid = new Array<number>(d).fill(0);
  if (posRows.length) {
    posRows.forEach((r) => r.forEach((v, j) => (posCentroid[j] += v / posRows.length)));
  }
  if (negRows.length) {
    negRows.forEach((r) => r.forEach((v, j) => (negCentroid[j] += v / negRows.length)));
  }
  const centTrainProbs = trainX.map((r) =>
    sigmoid((euclidean(r, negCentroid) - euclidean(r, posCentroid)) * 1.4)
  );
  const centTestProbs = testX.map((r) =>
    sigmoid((euclidean(r, negCentroid) - euclidean(r, posCentroid)) * 1.4)
  );
  const centTrainM = computeClfMetrics(binTrainY, centTrainProbs);
  const centTestM = computeClfMetrics(binTestY, centTestProbs);

  const clfEntries: Array<{
    result: TournamentModelResult;
    matrix: ConfusionMatrix;
    evalFn: (m: number[][]) => number[];
    predictor: TrainedPredictorState;
  }> = [
    {
      result: {
        id: 'logistic-reg',
        name: `L2 Logistic Regression (λ=${ridgeLambda})`,
        family: 'Gradient Descent Linear',
        primaryMetricLabel: 'Test F1 Score',
        primaryScore: logTestM.f1,
        primaryDisplay: logTestM.f1.toFixed(3),
        secondaryMetricLabel: 'Test Accuracy',
        secondaryDisplay: `${(logTestM.accuracy * 100).toFixed(1)}%`,
        trainScoreDisplay: logTrainM.f1.toFixed(3),
        overfitGap: round(logTrainM.f1 - logTestM.f1, 3),
        notes: 'Trained via 160 epochs of L2-regularized batch gradient descent.',
      },
      matrix: logTestM.matrix,
      evalFn: (m) =>
        m.map((r) => sigmoid(logReg.bias + r.reduce((a, v, i) => a + v * logReg.weights[i], 0))),
      predictor: {
        modelId: 'logistic-reg',
        modelName: `L2 Logistic Regression (λ=${ridgeLambda})`,
        task: 'classification',
        targetColumn: effectiveTarget,
        features: featureColumns,
        standardizer: std,
        weights: logReg.weights,
        bias: logReg.bias,
      },
    },
    {
      result: {
        id: 'knn-clf',
        name: `Distance-Weighted k-NN (k=${kEff})`,
        family: 'Non-Parametric Kernel',
        primaryMetricLabel: 'Test F1 Score',
        primaryScore: knnTestM.f1,
        primaryDisplay: knnTestM.f1.toFixed(3),
        secondaryMetricLabel: 'Test Accuracy',
        secondaryDisplay: `${(knnTestM.accuracy * 100).toFixed(1)}%`,
        trainScoreDisplay: knnTrainM.f1.toFixed(3),
        overfitGap: round(knnTrainM.f1 - knnTestM.f1, 3),
        notes: 'Inverse-distance probability voting across nearest training neighbors.',
      },
      matrix: knnTestM.matrix,
      evalFn: (m) => m.map((r) => predictKnnClfProb(trainX, binTrainY, r, kEff)),
      predictor: {
        modelId: 'knn-clf',
        modelName: `Distance-Weighted k-NN (k=${kEff})`,
        task: 'classification',
        targetColumn: effectiveTarget,
        features: featureColumns,
        standardizer: std,
        trainX,
        trainY: binTrainY,
        kNeighbors: kEff,
      },
    },
    {
      result: {
        id: 'centroid-clf',
        name: 'Nearest Centroid Prototype',
        family: 'Geometric Metric Classifier',
        primaryMetricLabel: 'Test F1 Score',
        primaryScore: centTestM.f1,
        primaryDisplay: centTestM.f1.toFixed(3),
        secondaryMetricLabel: 'Test Accuracy',
        secondaryDisplay: `${(centTestM.accuracy * 100).toFixed(1)}%`,
        trainScoreDisplay: centTrainM.f1.toFixed(3),
        overfitGap: round(centTrainM.f1 - centTestM.f1, 3),
        notes: 'Fast prototype boundary minimizing distance to class centroids.',
      },
      matrix: centTestM.matrix,
      evalFn: (m) =>
        m.map((r) => sigmoid((euclidean(r, negCentroid) - euclidean(r, posCentroid)) * 1.4)),
      predictor: {
        modelId: 'centroid-clf',
        modelName: 'Nearest Centroid Prototype',
        task: 'classification',
        targetColumn: effectiveTarget,
        features: featureColumns,
        standardizer: std,
        posCentroid,
        negCentroid,
      },
    },
    {
      result: {
        id: 'majority-baseline',
        name: 'Majority Class Baseline',
        family: 'Reference Floor',
        primaryMetricLabel: 'Test F1 Score',
        primaryScore: baseEval.f1,
        primaryDisplay: baseEval.f1.toFixed(3),
        secondaryMetricLabel: 'Test Accuracy',
        secondaryDisplay: `${(baseEval.accuracy * 100).toFixed(1)}%`,
        trainScoreDisplay: 'Baseline',
        overfitGap: 0,
        notes: 'Always predicts the most frequent class in the training split.',
      },
      matrix: baseEval.matrix,
      evalFn: (m) => m.map(() => majorityClass),
      predictor: {
        modelId: 'majority-baseline',
        modelName: 'Majority Class Baseline',
        task: 'classification',
        targetColumn: effectiveTarget,
        features: featureColumns,
        standardizer: std,
        constantPred: majorityClass,
      },
    },
  ];

  clfEntries.sort((a, b) => b.result.primaryScore - a.result.primaryScore);
  const bestClf = clfEntries[0];

  const baseF1 = bestClf.result.primaryScore;
  const rawClfImps = featureColumns.map((feature, colIdx) => {
    const permuted = testX.map((row) => [...row]);
    const colVals = permuted.map((r) => r[colIdx]);
    for (let i = colVals.length - 1; i > 0; i--) {
      const j = (i + 1) % colVals.length;
      [colVals[i], colVals[j]] = [colVals[j], colVals[i]];
    }
    permuted.forEach((r, i) => {
      r[colIdx] = colVals[i];
    });
    const permM = computeClfMetrics(binTestY, bestClf.evalFn(permuted));
    return { feature, rawDrop: round(Math.max(0, baseF1 - permM.f1), 4) };
  });
  const rawClfMaxDrop = Math.max(...rawClfImps.map((x) => x.rawDrop), 0);
  let clfImportanceSource: 'permutation' | 'model-weight' = 'permutation';
  let featureImportances: FeatureImportanceItem[];
  if (rawClfMaxDrop > 1e-6) {
    featureImportances = rawClfImps
      .map((x) => ({
        feature: x.feature,
        rawDrop: x.rawDrop,
        importance: round((x.rawDrop / rawClfMaxDrop) * 100, 1),
      }))
      .sort((a, b) => b.importance - a.importance);
  } else {
    clfImportanceSource = 'model-weight';
    const fallback = featureColumns.map((feature, idx) => {
      const score =
        bestClf.predictor.weights && idx < bestClf.predictor.weights.length
          ? Math.abs(bestClf.predictor.weights[idx])
          : Math.abs(posCentroid[idx] - negCentroid[idx]);
      return { feature, rawDrop: round(score, 4) };
    });
    const maxW = Math.max(...fallback.map((x) => x.rawDrop), 1e-6);
    featureImportances = fallback
      .map((x) => ({
        feature: x.feature,
        rawDrop: x.rawDrop,
        importance: round((x.rawDrop / maxW) * 100, 1),
      }))
      .sort((a, b) => b.importance - a.importance);
  }

  return {
    ok: true,
    report: {
      id: `hml-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      datasetName,
      task,
      targetColumn: effectiveTarget,
      featureColumns,
      totalRows: parsed.rows.length,
      skippedRows: parsed.skippedRows,
      trainRows: trainX.length,
      testRows: testX.length,
      winner: bestClf.result,
      leaderboard: clfEntries.map((e) => e.result),
      featureImportances,
      importanceSource: clfImportanceSource,
      confusionMatrix: bestClf.matrix,
      lossCurve: logReg.lossCurve,
      regressionPoints: [],
      anomalyRows: [],
      consensusAnomalyCount: 0,
      runtimeMs: Date.now() - startedAt,
      config: { ...config, targetColumn: effectiveTarget, testRatio, ridgeLambda, kNeighbors: kEff },
      predictor: bestClf.predictor,
      featureRanges,
      createdAt: new Date().toISOString(),
    },
  };
}

export function normalizeGeminiHyperMlSynthesis(raw: unknown): GeminiHyperMlSynthesis | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const championDiagnosis =
    typeof obj.championDiagnosis === 'string' ? obj.championDiagnosis.trim() : '';
  if (!championDiagnosis) return null;

  const list = (v: unknown, max = 6) =>
    Array.isArray(v)
      ? v
          .map((item) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean)
          .slice(0, max)
      : [];

  return {
    championDiagnosis,
    nextGenEnsemblePlan: list(obj.nextGenEnsemblePlan, 6),
    hyperparameterGrid: list(obj.hyperparameterGrid, 6),
    dataQualityActions: list(obj.dataQualityActions, 6),
    productionDeploymentChecklist: list(obj.productionDeploymentChecklist, 6),
    pythonTrainingCode:
      typeof obj.pythonTrainingCode === 'string' ? obj.pythonTrainingCode.trim() : '',
  };
}

export function normalizeHyperMlThinkingLevel(value: unknown): SuperThinkingLevel {
  if (value === 'low' || value === 'medium' || value === 'high') return value;
  return 'medium';
}
