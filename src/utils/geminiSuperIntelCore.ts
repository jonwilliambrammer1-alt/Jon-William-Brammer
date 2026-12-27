export type SuperMlTask = 'classification' | 'regression' | 'anomaly';

export type SuperAiMode = 'reasoning' | 'architecture' | 'strategy' | 'research';

export type SuperThinkingLevel = 'low' | 'medium' | 'high';

export interface MlDatasetPreset {
  id: string;
  name: string;
  task: SuperMlTask;
  description: string;
  targetColumn: string;
  csv: string;
}

export interface ParsedMlDataset {
  headers: string[];
  numericColumns: string[];
  rows: Array<Record<string, number>>;
  skippedRows: number;
  error: string | null;
}

export interface FeatureStat {
  column: string;
  count: number;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  outlierCount: number;
}

export interface FeatureCorrelation {
  colA: string;
  colB: string;
  r: number;
}

export interface BaselineEvaluation {
  task: SuperMlTask;
  targetColumn: string | null;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  secondaryMetricLabel: string;
  secondaryMetricValue: string;
  summary: string;
}

export interface GeminiMlAdvice {
  recommendedModel: string;
  architectureSummary: string;
  hyperparameters: string[];
  featureEngineering: string[];
  validationChecklist: string[];
  pythonSnippet: string;
}

export interface GeminiAiStructuredReply {
  executiveSummary: string;
  reasoningSteps: string[];
  actionPlan: string[];
  risksAndChecks: string[];
}

export interface SuperAiHistoryItem {
  id: string;
  mode: SuperAiMode;
  thinkingLevel: SuperThinkingLevel;
  prompt: string;
  reply: GeminiAiStructuredReply;
  modelUsed: string;
  latencyMs: number;
  createdAt: string;
}

export const SUPER_INTEL_HISTORY_STORAGE_KEY = 'apex_gemini_super_intel_history_v1';

export const SUPER_AI_MODES: ReadonlyArray<{
  id: SuperAiMode;
  label: string;
  description: string;
  starterPrompt: string;
}> = [
  {
    id: 'reasoning',
    label: 'Deep Reasoning',
    description: 'Break down complex technical, math, or root-cause questions step by step.',
    starterPrompt:
      'Design a reliable evaluation strategy to detect overfitting and data leakage in a production tabular ML pipeline.',
  },
  {
    id: 'architecture',
    label: 'System & Code',
    description: 'Plan scalable software systems, API contracts, and clean TypeScript/Python designs.',
    starterPrompt:
      'Architect a lightweight real-time anomaly detection service combining streaming metrics with scheduled batch retraining.',
  },
  {
    id: 'strategy',
    label: 'Strategic Planning',
    description: 'Compare trade-offs, prioritize execution phases, and define measurable milestones.',
    starterPrompt:
      'Create a 3-phase rollout plan for adding Gemini-assisted model monitoring and automated data quality checks.',
  },
  {
    id: 'research',
    label: 'Research Synthesis',
    description: 'Structure hypotheses, experiment matrices, and validation criteria.',
    starterPrompt:
      'Compare gradient boosted trees, regularized linear models, and compact MLPs for small-to-medium tabular datasets.',
  },
];

export const ML_DATASET_PRESETS: readonly MlDatasetPreset[] = [
  {
    id: 'network-anomaly',
    name: 'Network Latency & Anomalies',
    task: 'anomaly',
    description: 'Packet latency, error rate, throughput, and retry burst observations.',
    targetColumn: 'error_rate',
    csv: `latency_ms,error_rate,throughput_mbps,retries
18.2,0.01,940,0
21.5,0.02,925,1
19.8,0.01,952,0
23.1,0.02,910,1
20.4,0.01,945,0
22.0,0.02,930,1
145.6,0.34,420,9
19.2,0.01,948,0
24.3,0.03,902,1
21.0,0.01,936,0
168.4,0.41,385,12
20.1,0.02,940,0
22.7,0.02,918,1
19.5,0.01,950,0`,
  },
  {
    id: 'energy-forecast',
    name: 'Power Load Regression',
    task: 'regression',
    description: 'Ambient temperature, server load, humidity, and predicted power draw (kW).',
    targetColumn: 'power_kw',
    csv: `temp_c,cpu_pct,humidity_pct,power_kw
18,32,45,112
20,40,48,128
22,55,50,156
25,68,52,184
27,76,55,205
29,82,58,224
19,35,44,119
23,58,51,164
26,71,54,193
28,79,57,214
21,47,49,141
24,63,53,174`,
  },
  {
    id: 'health-classifier',
    name: 'Service Health Classification',
    task: 'classification',
    description: 'CPU, memory pressure, and queue depth mapped to binary status (0=Healthy, 1=At Risk).',
    targetColumn: 'at_risk',
    csv: `cpu_pct,mem_pct,queue_depth,at_risk
28,42,3,0
34,48,5,0
41,51,6,0
78,84,26,1
86,91,34,1
31,45,4,0
72,79,22,1
29,40,2,0
83,88,31,1
45,56,8,0
76,82,25,1
38,49,5,0`,
  },
];

export function parseCsvNumericDataset(csvText: string): ParsedMlDataset {
  const cleaned = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (cleaned.length < 3) {
    return {
      headers: [],
      numericColumns: [],
      rows: [],
      skippedRows: 0,
      error: 'Provide a header row and at least 2 numeric data rows.',
    };
  }

  const headers = cleaned[0].split(',').map((h) => h.trim()).filter(Boolean);
  if (headers.length < 2) {
    return {
      headers,
      numericColumns: [],
      rows: [],
      skippedRows: 0,
      error: 'Include at least 2 comma-separated columns.',
    };
  }

  const rawRows: Array<Record<string, number>> = [];
  let skippedRows = 0;

  for (let i = 1; i < cleaned.length; i++) {
    const parts = cleaned[i].split(',').map((v) => v.trim());
    if (parts.length !== headers.length) {
      skippedRows++;
      continue;
    }
    const row: Record<string, number> = {};
    let allValid = true;
    for (let c = 0; c < headers.length; c++) {
      const val = Number(parts[c]);
      if (!Number.isFinite(val)) {
        allValid = false;
        break;
      }
      row[headers[c]] = val;
    }
    if (allValid) {
      rawRows.push(row);
    } else {
      skippedRows++;
    }
  }

  if (rawRows.length < 2) {
    return {
      headers,
      numericColumns: [],
      rows: [],
      skippedRows,
      error: 'At least 2 valid numeric rows are required to run ML analysis.',
    };
  }

  return {
    headers,
    numericColumns: headers,
    rows: rawRows.slice(0, 500),
    skippedRows,
    error: null,
  };
}

export function computeFeatureStats(
  rows: Array<Record<string, number>>,
  columns: readonly string[]
): FeatureStat[] {
  return columns.map((column) => {
    const values = rows.map((r) => r[column]).filter((v) => Number.isFinite(v));
    const count = values.length;
    if (count === 0) {
      return { column, count: 0, mean: 0, stdDev: 0, min: 0, max: 0, outlierCount: 0 };
    }
    const mean = values.reduce((acc, v) => acc + v, 0) / count;
    const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / count;
    const stdDev = Math.sqrt(variance);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const outlierCount =
      stdDev > 1e-9 ? values.filter((v) => Math.abs((v - mean) / stdDev) >= 2.0).length : 0;

    return {
      column,
      count,
      mean: Number(mean.toFixed(3)),
      stdDev: Number(stdDev.toFixed(3)),
      min: Number(min.toFixed(3)),
      max: Number(max.toFixed(3)),
      outlierCount,
    };
  });
}

export function pearsonCorrelation(xs: readonly number[], ys: readonly number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  const denom = Math.sqrt(varX * varY);
  if (denom < 1e-12) return 0;
  return Number((cov / denom).toFixed(3));
}

export function computeTopCorrelations(
  rows: Array<Record<string, number>>,
  columns: readonly string[],
  limit = 6
): FeatureCorrelation[] {
  const pairs: FeatureCorrelation[] = [];
  for (let i = 0; i < columns.length; i++) {
    for (let j = i + 1; j < columns.length; j++) {
      const colA = columns[i];
      const colB = columns[j];
      const r = pearsonCorrelation(
        rows.map((row) => row[colA]),
        rows.map((row) => row[colB])
      );
      pairs.push({ colA, colB, r });
    }
  }
  return pairs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, limit);
}

export function evaluateBaselineModel(
  rows: Array<Record<string, number>>,
  columns: readonly string[],
  task: SuperMlTask,
  targetColumn: string | null,
  stats: readonly FeatureStat[]
): BaselineEvaluation {
  if (rows.length < 2 || columns.length < 2) {
    return {
      task,
      targetColumn,
      primaryMetricLabel: 'Status',
      primaryMetricValue: 'N/A',
      secondaryMetricLabel: 'Rows',
      secondaryMetricValue: String(rows.length),
      summary: 'Add more valid rows and columns to compute baseline metrics.',
    };
  }

  const effectiveTarget =
    targetColumn && columns.includes(targetColumn) ? targetColumn : columns[columns.length - 1];
  const featureCols = columns.filter((c) => c !== effectiveTarget);

  if (task === 'anomaly') {
    const outlierRows = rows.filter((row) =>
      stats.some((s) => s.stdDev > 1e-9 && Math.abs((row[s.column] - s.mean) / s.stdDev) >= 2.0)
    );
    const rate = ((outlierRows.length / rows.length) * 100).toFixed(1);
    return {
      task,
      targetColumn: null,
      primaryMetricLabel: 'Anomaly Rows (|z| ≥ 2.0)',
      primaryMetricValue: `${outlierRows.length} / ${rows.length}`,
      secondaryMetricLabel: 'Anomaly Rate',
      secondaryMetricValue: `${rate}%`,
      summary:
        outlierRows.length > 0
          ? `Detected ${outlierRows.length} anomalous observation(s) exceeding 2 standard deviations from feature means.`
          : 'No observations exceeded the 2.0 standard-deviation anomaly threshold.',
    };
  }

  // Pick single strongest correlated feature for fast, transparent baseline
  const targetVals = rows.map((r) => r[effectiveTarget]);
  let bestFeature = featureCols[0];
  let bestR = 0;
  for (const fc of featureCols) {
    const r = pearsonCorrelation(
      rows.map((row) => row[fc]),
      targetVals
    );
    if (Math.abs(r) >= Math.abs(bestR)) {
      bestR = r;
      bestFeature = fc;
    }
  }

  const xs = rows.map((r) => r[bestFeature]);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = targetVals.reduce((a, b) => a + b, 0) / targetVals.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - meanX) * (targetVals[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den > 1e-12 ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const preds = xs.map((x) => slope * x + intercept);

  if (task === 'classification') {
    const threshold = (Math.min(...targetVals) + Math.max(...targetVals)) / 2;
    let correct = 0;
    let tp = 0;
    let fp = 0;
    let fn = 0;
    for (let i = 0; i < targetVals.length; i++) {
      const actual = targetVals[i] >= threshold ? 1 : 0;
      const pred = preds[i] >= threshold ? 1 : 0;
      if (actual === pred) correct++;
      if (pred === 1 && actual === 1) tp++;
      if (pred === 1 && actual === 0) fp++;
      if (pred === 0 && actual === 1) fn++;
    }
    const accuracy = ((correct / targetVals.length) * 100).toFixed(1);
    const f1Den = 2 * tp + fp + fn;
    const f1 = f1Den > 0 ? ((2 * tp) / f1Den).toFixed(3) : '0.000';
    return {
      task,
      targetColumn: effectiveTarget,
      primaryMetricLabel: 'Baseline Accuracy',
      primaryMetricValue: `${accuracy}%`,
      secondaryMetricLabel: 'F1 Score',
      secondaryMetricValue: f1,
      summary: `Linear threshold baseline on top predictor "${bestFeature}" (r = ${bestR}) against "${effectiveTarget}".`,
    };
  }

  // Regression: R^2 and RMSE
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < targetVals.length; i++) {
    ssRes += (targetVals[i] - preds[i]) ** 2;
    ssTot += (targetVals[i] - meanY) ** 2;
  }
  const r2 = ssTot > 1e-12 ? 1 - ssRes / ssTot : 1;
  const rmse = Math.sqrt(ssRes / targetVals.length);

  return {
    task,
    targetColumn: effectiveTarget,
    primaryMetricLabel: 'Baseline R²',
    primaryMetricValue: r2.toFixed(3),
    secondaryMetricLabel: 'RMSE',
    secondaryMetricValue: rmse.toFixed(3),
    summary: `Ordinary least-squares fit using "${bestFeature}" (r = ${bestR}) to predict "${effectiveTarget}".`,
  };
}

export function normalizeStringList(value: unknown, maxItems = 8): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function normalizeGeminiMlAdvice(raw: unknown): GeminiMlAdvice | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const recommendedModel =
    typeof obj.recommendedModel === 'string' ? obj.recommendedModel.trim() : '';
  const architectureSummary =
    typeof obj.architectureSummary === 'string' ? obj.architectureSummary.trim() : '';
  if (!recommendedModel || !architectureSummary) return null;

  return {
    recommendedModel,
    architectureSummary,
    hyperparameters: normalizeStringList(obj.hyperparameters, 6),
    featureEngineering: normalizeStringList(obj.featureEngineering, 6),
    validationChecklist: normalizeStringList(obj.validationChecklist, 6),
    pythonSnippet: typeof obj.pythonSnippet === 'string' ? obj.pythonSnippet.trim() : '',
  };
}

export function normalizeGeminiAiReply(raw: unknown): GeminiAiStructuredReply | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const executiveSummary =
    typeof obj.executiveSummary === 'string' ? obj.executiveSummary.trim() : '';
  if (!executiveSummary) return null;

  return {
    executiveSummary,
    reasoningSteps: normalizeStringList(obj.reasoningSteps, 8),
    actionPlan: normalizeStringList(obj.actionPlan, 8),
    risksAndChecks: normalizeStringList(obj.risksAndChecks, 6),
  };
}

export function isSuperMlTask(value: unknown): value is SuperMlTask {
  return value === 'classification' || value === 'regression' || value === 'anomaly';
}

export function isSuperAiMode(value: unknown): value is SuperAiMode {
  return (
    value === 'reasoning' ||
    value === 'architecture' ||
    value === 'strategy' ||
    value === 'research'
  );
}

export function isSuperThinkingLevel(value: unknown): value is SuperThinkingLevel {
  return value === 'low' || value === 'medium' || value === 'high';
}
