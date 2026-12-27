import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  BrainCircuit,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  History,
  Loader2,
  Play,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  HYPER_ML_LEDGER_KEY,
  HYPER_ML_PRESETS,
  predictWithTrainedState,
  runHyperMlEngine,
  type GeminiHyperMlSynthesis,
  type HyperMlExperimentEntry,
  type HyperMlRunReport,
  type HyperMlTask,
} from '../utils/hyperMlEngineCore';
import type { SuperThinkingLevel } from '../utils/geminiSuperIntelCore';

export const HyperMlCoreHub: React.FC = () => {
  const defaultPreset = HYPER_ML_PRESETS[0];
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [datasetName, setDatasetName] = useState<string>(defaultPreset.name);
  const [csvDraft, setCsvDraft] = useState<string>(defaultPreset.csv);
  const [task, setTask] = useState<HyperMlTask>(defaultPreset.task);
  const [targetColumn, setTargetColumn] = useState<string>(defaultPreset.targetColumn);
  const [testRatio, setTestRatio] = useState<number>(0.25);
  const [ridgeLambda, setRidgeLambda] = useState<number>(0.5);
  const [kNeighbors, setKNeighbors] = useState<number>(3);
  const [anomalyZThreshold, setAnomalyZThreshold] = useState<number>(2.0);
  const [seed, setSeed] = useState<number>(42);

  const [engineError, setEngineError] = useState<string | null>(null);
  const [report, setReport] = useState<HyperMlRunReport | null>(() => {
    const res = runHyperMlEngine(
      defaultPreset.csv,
      {
        task: defaultPreset.task,
        targetColumn: defaultPreset.targetColumn,
        testRatio: 0.25,
        ridgeLambda: 0.5,
        kNeighbors: 3,
        anomalyZThreshold: 2.0,
        seed: 42,
      },
      defaultPreset.name
    );
    return res.ok ? res.report : null;
  });

  // Live Prediction Playground
  const [playInputs, setPlayInputs] = useState<Record<string, number>>({});

  // Gemini Meta-Core Synthesis
  const [thinkingLevel, setThinkingLevel] = useState<SuperThinkingLevel>('medium');
  const [apiStatus, setApiStatus] = useState<{ model: string; apiReady: boolean }>({
    model: 'gemini-helium',
    apiReady: false,
  });
  const [synthLoading, setSynthLoading] = useState(false);
  const [synthError, setSynthError] = useState<string | null>(null);
  const [synthesis, setSynthesis] = useState<GeminiHyperMlSynthesis | null>(null);
  const [synthMeta, setSynthMeta] = useState<{ modelUsed: string; latencyMs: number } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Grounded Diagnostic Q&A
  const [diagQuestion, setDiagQuestion] = useState('');
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);
  const [diagHistory, setDiagHistory] = useState<Array<{ q: string; a: string; latencyMs: number }>>([]);

  // Local Experiment Ledger
  const [ledger, setLedger] = useState<HyperMlExperimentEntry[]>(() => {
    const saved = loadSavedState<HyperMlExperimentEntry[]>(HYPER_ML_LEDGER_KEY, []);
    return Array.isArray(saved) ? saved.slice(0, 20) : [];
  });

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/gemini-super-intel/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setApiStatus({
          model: typeof d.model === 'string' ? d.model : 'gemini-helium',
          apiReady: Boolean(d.apiReady),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Initialize live playground inputs whenever a new report finishes training
  useEffect(() => {
    if (!report) return;
    const defaults: Record<string, number> = {};
    for (const col of report.featureColumns) {
      defaults[col] = report.featureRanges[col]?.mean ?? 0;
    }
    setPlayInputs(defaults);
  }, [report?.id]);

  const parsedHeaders = useMemo(() => {
    const firstLine = csvDraft.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '';
    return firstLine
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [csvDraft]);

  const livePrediction = useMemo(() => {
    if (!report) return null;
    return predictWithTrainedState(report.predictor, playInputs);
  }, [report, playInputs]);

  const executeTournament = (override?: {
    csv?: string;
    name?: string;
    task?: HyperMlTask;
    target?: string;
    testRatio?: number;
    ridgeLambda?: number;
    kNeighbors?: number;
    anomalyZThreshold?: number;
    seed?: number;
  }) => {
    const nextCsv = override?.csv ?? csvDraft;
    const nextName = override?.name ?? datasetName;
    const nextTask = override?.task ?? task;
    const nextTarget = override?.target ?? targetColumn;
    const res = runHyperMlEngine(
      nextCsv,
      {
        task: nextTask,
        targetColumn: nextTask === 'anomaly' ? null : nextTarget,
        testRatio: override?.testRatio ?? testRatio,
        ridgeLambda: override?.ridgeLambda ?? ridgeLambda,
        kNeighbors: override?.kNeighbors ?? kNeighbors,
        anomalyZThreshold: override?.anomalyZThreshold ?? anomalyZThreshold,
        seed: override?.seed ?? seed,
      },
      nextName
    );
    if (!res.ok) {
      setEngineError(res.error);
      return;
    }
    setEngineError(null);
    setReport(res.report);
    setSynthesis(null);
    setSynthError(null);
    setDiagHistory([]);
  };

  const handleSelectPreset = (presetId: string) => {
    const p = HYPER_ML_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setSelectedPresetId(p.id);
    setDatasetName(p.name);
    setCsvDraft(p.csv);
    setTask(p.task);
    setTargetColumn(p.targetColumn);
    executeTournament({
      csv: p.csv,
      name: p.name,
      task: p.task,
      target: p.targetColumn,
    });
  };

  const handleUploadCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.trim()) {
        setSelectedPresetId('custom');
        setDatasetName(file.name.replace(/\.csv$/i, '') || 'Uploaded CSV');
        setCsvDraft(content);
        executeTournament({ csv: content, name: file.name });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveSnapshot = () => {
    if (!report) return;
    const entry: HyperMlExperimentEntry = {
      id: report.id,
      datasetName: report.datasetName,
      task: report.task,
      winnerName: report.winner.name,
      primaryMetricLabel: report.winner.primaryMetricLabel,
      primaryDisplay: report.winner.primaryDisplay,
      secondaryDisplay: report.winner.secondaryDisplay,
      rowCount: report.totalRows,
      testRatio: report.config.testRatio,
      ridgeLambda: report.config.ridgeLambda,
      kNeighbors: report.config.kNeighbors,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...ledger.filter((x) => x.id !== entry.id)].slice(0, 20);
    setLedger(next);
    saveState(HYPER_ML_LEDGER_KEY, next);
  };

  const handleSynthesize = async () => {
    if (!report) return;
    setSynthLoading(true);
    setSynthError(null);
    try {
      const res = await fetch('/api/hyper-ml/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          datasetName: report.datasetName,
          task: report.task,
          targetColumn: report.targetColumn,
          totalRows: report.totalRows,
          trainRows: report.trainRows,
          testRows: report.testRows,
          leaderboard: report.leaderboard,
          featureImportances: report.featureImportances,
          confusionMatrix: report.confusionMatrix,
          consensusAnomalyCount: report.consensusAnomalyCount,
          thinkingLevel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.synthesis) {
        setSynthError(data?.error || `Gemini synthesis failed (HTTP ${res.status}).`);
        return;
      }
      setSynthesis(data.synthesis);
      setSynthMeta({
        modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : apiStatus.model,
        latencyMs: Number(data.latencyMs) || 0,
      });
    } catch (err: any) {
      setSynthError(err?.message || 'Unable to reach Gemini Meta-Core service.');
    } finally {
      setSynthLoading(false);
    }
  };

  const handleDiagnoseAsk = async (presetQ?: string) => {
    if (!report) return;
    const q = (presetQ ?? diagQuestion).trim();
    if (q.length < 4) {
      setDiagError('Enter a question of at least 4 characters.');
      return;
    }
    setDiagLoading(true);
    setDiagError(null);
    try {
      const res = await fetch('/api/hyper-ml/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          context: {
            datasetName: report.datasetName,
            task: report.task,
            winner: report.winner,
            leaderboard: report.leaderboard,
            featureImportances: report.featureImportances.slice(0, 6),
            confusionMatrix: report.confusionMatrix,
            consensusAnomalyCount: report.consensusAnomalyCount,
            trainRows: report.trainRows,
            testRows: report.testRows,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.answer) {
        setDiagError(data?.error || `Diagnostics request failed (HTTP ${res.status}).`);
        return;
      }
      setDiagHistory((prev) => [{ q, a: data.answer, latencyMs: Number(data.latencyMs) || 0 }, ...prev].slice(0, 6));
      if (!presetQ) setDiagQuestion('');
    } catch (err: any) {
      setDiagError(err?.message || 'Unable to reach diagnostics service.');
    } finally {
      setDiagLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!synthesis?.pythonTrainingCode) return;
    try {
      await navigator.clipboard.writeText(synthesis.pythonTrainingCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {}
  };

  // SVG Scatter geometry for regression Actual vs Predicted
  const regChart = useMemo(() => {
    if (!report || report.task !== 'regression' || report.regressionPoints.length === 0) return null;
    const pts = report.regressionPoints;
    const vals = pts.flatMap((p) => [p.actual, p.predicted]);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const pad = Math.max((maxV - minV) * 0.08, 1);
    const lo = minV - pad;
    const hi = maxV + pad;
    const span = Math.max(hi - lo, 1e-6);
    const mapX = (v: number) => 42 + ((v - lo) / span) * 268;
    const mapY = (v: number) => 176 - ((v - lo) / span) * 148;
    return { pts, lo, hi, mapX, mapY };
  }, [report]);

  // SVG Loss curve geometry for classification
  const lossChart = useMemo(() => {
    if (!report || report.task !== 'classification' || report.lossCurve.length < 2) return null;
    const pts = report.lossCurve;
    const maxLoss = Math.max(...pts.map((p) => p.loss), 0.1);
    const minLoss = Math.min(...pts.map((p) => p.loss), 0);
    const spanL = Math.max(maxLoss - minLoss, 0.05);
    const maxEp = pts[pts.length - 1].epoch;
    const polyline = pts
      .map((p) => {
        const x = 40 + (p.epoch / maxEp) * 270;
        const y = 172 - ((p.loss - minLoss) / spanL) * 140;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { pts, maxLoss, minLoss, maxEp, polyline };
  }, [report]);

  return (
    <section
      id="hyper-ml-core-hub"
      className="scroll-mt-24 [color-scheme:dark] bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 p-5 sm:p-8 space-y-7 shadow-2xl"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-emerald-300 uppercase">
            <BrainCircuit className="w-4 h-4" />
            <span>Multi-Model AutoML Tournament & Gemini Meta-Core</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Hyper-Intelligent ML Core & Engine
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Train and benchmark real competing models on zero-leakage train/test splits, inspect
            permutation feature importance, run live what-if predictions, and synthesize upgrades
            with <span className="font-mono text-slate-200">{apiStatus.model}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl bg-slate-900 border border-slate-800 px-3.5 py-2 text-xs font-medium"
          >
            <span className={`h-2 w-2 rounded-full ${apiStatus.apiReady ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            <span className="font-mono text-slate-200">{apiStatus.model}</span>
            <span className="text-slate-500">·</span>
            <span className={apiStatus.apiReady ? 'text-emerald-300' : 'text-amber-300'}>
              {apiStatus.apiReady ? 'Meta-Core Ready' : 'Key Standby'}
            </span>
          </div>
          {report && (
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-cyan-300" />
              <span>Save Run</span>
            </button>
          )}
        </div>
      </div>

      {/* Top KPI Strip */}
      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-slate-900 border border-emerald-500/35 p-4">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-emerald-300">
              <Award className="w-3.5 h-3.5" />
              <span>Winning Model</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-1.5 leading-snug">
              {report.winner.name}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              {report.winner.primaryMetricLabel}
            </div>
            <div className="text-2xl font-bold text-cyan-300 mt-1 tabular-nums">
              {report.winner.primaryDisplay}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {report.winner.secondaryMetricLabel}: {report.winner.secondaryDisplay}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Dataset Split
            </div>
            <div className="text-2xl font-bold text-white mt-1 tabular-nums">
              {report.task === 'anomaly'
                ? `${report.totalRows} rows`
                : `${report.trainRows} / ${report.testRows}`}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {report.task === 'anomaly'
                ? 'Unsupervised consensus scoring'
                : 'Train / Test rows (zero-leakage scaler)'}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Engine Runtime
            </div>
            <div className="text-2xl font-bold text-indigo-300 mt-1 tabular-nums">
              {report.runtimeMs} ms
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {report.leaderboard.length} models benchmarked
            </div>
          </div>
        </div>
      )}

      {/* Dataset & Hyperparameter Engine */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">1. Data Pipeline & Engine Controls</h3>
            <p className="text-xs text-slate-400">
              Configure split ratio, L2 regularization, neighbor count, or upload any numeric CSV.
            </p>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleUploadCsv}
              className="hidden"
              aria-label="Upload CSV for Hyper-ML Core"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {HYPER_ML_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(p.id)}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                selectedPresetId === p.id
                  ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-xs font-semibold">{p.name}</div>
              <div className="text-[11px] text-slate-400 mt-1">{p.description}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="hml-task" className="block text-xs font-medium text-slate-300">
              Task Type
            </label>
            <select
              id="hml-task"
              value={task}
              onChange={(e) => setTask(e.target.value as HyperMlTask)}
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100"
            >
              <option value="regression">Regression</option>
              <option value="classification">Classification (Binary)</option>
              <option value="anomaly">Anomaly Consensus</option>
            </select>
          </div>

          {task !== 'anomaly' && (
            <div className="space-y-1.5">
              <label htmlFor="hml-target" className="block text-xs font-medium text-slate-300">
                Target Column
              </label>
              <select
                id="hml-target"
                value={targetColumn}
                onChange={(e) => setTargetColumn(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100"
              >
                {parsedHeaders.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="hml-split" className="flex justify-between text-xs font-medium text-slate-300">
              <span>Test Split</span>
              <span className="font-mono text-cyan-300">{Math.round(testRatio * 100)}%</span>
            </label>
            <input
              id="hml-split"
              type="range"
              min={0.2}
              max={0.4}
              step={0.05}
              value={testRatio}
              onChange={(e) => setTestRatio(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="hml-lambda" className="flex justify-between text-xs font-medium text-slate-300">
              <span>L2 Lambda (λ)</span>
              <span className="font-mono text-cyan-300">{ridgeLambda}</span>
            </label>
            <input
              id="hml-lambda"
              type="range"
              min={0.1}
              max={5}
              step={0.1}
              value={ridgeLambda}
              onChange={(e) => setRidgeLambda(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </div>

          {task === 'anomaly' ? (
            <div className="space-y-1.5">
              <label htmlFor="hml-z" className="flex justify-between text-xs font-medium text-slate-300">
                <span>Z-Threshold</span>
                <span className="font-mono text-amber-300">{anomalyZThreshold.toFixed(1)}</span>
              </label>
              <input
                id="hml-z"
                type="range"
                min={1.5}
                max={3.5}
                step={0.1}
                value={anomalyZThreshold}
                onChange={(e) => setAnomalyZThreshold(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="hml-k" className="flex justify-between text-xs font-medium text-slate-300">
                <span>k-NN Neighbors</span>
                <span className="font-mono text-indigo-300">k={kNeighbors}</span>
              </label>
              <input
                id="hml-k"
                type="range"
                min={2}
                max={7}
                step={1}
                value={kNeighbors}
                onChange={(e) => setKNeighbors(Number(e.target.value))}
                className="w-full accent-indigo-400"
              />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <label htmlFor="hml-csv" className="font-medium text-slate-300">
              Training CSV Buffer
            </label>
            <div className="flex items-center gap-2">
              <label htmlFor="hml-seed">Seed:</label>
              <input
                id="hml-seed"
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 42)}
                className="w-16 rounded-lg bg-slate-950 border border-slate-700 px-2 py-0.5 text-xs font-mono text-slate-200"
              />
            </div>
          </div>
          <textarea
            id="hml-csv"
            rows={5}
            spellCheck={false}
            value={csvDraft}
            onChange={(e) => setCsvDraft(e.target.value)}
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {engineError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-950/60 border border-rose-700/60 p-3 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{engineError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => executeTournament()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Run Hyper-ML Tournament</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <label htmlFor="hml-think" className="text-xs text-slate-400">
              Meta-Core Depth:
            </label>
            <select
              id="hml-think"
              value={thinkingLevel}
              onChange={(e) => setThinkingLevel(e.target.value as SuperThinkingLevel)}
              className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <button
              type="button"
              onClick={handleSynthesize}
              disabled={synthLoading || !report}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              {synthLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Synthesize with Gemini</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Tournament Leaderboard + Feature Importance */}
      {report && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">2. Model Tournament Leaderboard</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Ranked on held-out test performance (or consensus outlier detections for anomaly mode).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Model</th>
                    <th className="py-2 px-3 font-medium text-right">{report.winner.primaryMetricLabel}</th>
                    <th className="py-2 px-3 font-medium text-right">{report.winner.secondaryMetricLabel}</th>
                    <th className="py-2 px-3 font-medium text-right">Train</th>
                    <th className="py-2 pl-3 font-medium text-right">Gap</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {report.leaderboard.map((m, idx) => (
                    <tr key={m.id} className={idx === 0 ? 'bg-emerald-500/10' : ''}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          {idx === 0 && <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          <span>{m.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{m.family} · {m.notes}</div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-cyan-300 tabular-nums">
                        {m.primaryDisplay}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums">
                        {m.secondaryDisplay}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-400 tabular-nums">
                        {m.trainScoreDisplay}
                      </td>
                      <td
                        className={`py-3 pl-3 text-right font-mono tabular-nums ${
                          Math.abs(m.overfitGap) > 0.15 ? 'text-amber-300' : 'text-emerald-300'
                        }`}
                      >
                        {report.task === 'anomaly' ? '—' : m.overfitGap > 0 ? `+${m.overfitGap}` : m.overfitGap}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Feature Importance */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">Feature Importance</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {report.importanceSource === 'anomaly-z'
                  ? 'Mean absolute z-score contribution on flagged rows.'
                  : report.importanceSource === 'model-weight'
                  ? 'Normalized standardized coefficient strength (collinear split had zero single-feature drop).'
                  : 'Score drop when each column is shuffled on the test split.'}
              </p>
            </div>
            <div className="space-y-3">
              {report.featureImportances.map((f) => (
                <div key={f.feature} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-mono text-slate-200 truncate">{f.feature}</span>
                    <span className="font-mono text-emerald-300 tabular-nums shrink-0">
                      {f.importance.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                      style={{ width: `${Math.max(f.importance, 4)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Diagnostics Visualization + Live What-If Predictor */}
      {report && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Task-Specific Chart */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-300" />
              <h3 className="text-base font-semibold text-white">
                {report.task === 'regression'
                  ? '3. Actual vs Predicted (Test Split)'
                  : report.task === 'classification'
                  ? '3. Loss Curve & Confusion Matrix'
                  : '3. Top Consensus Anomaly Rows'}
              </h3>
            </div>

            {regChart && (
              <svg viewBox="0 0 340 205" className="w-full h-56 rounded-xl bg-slate-950 border border-slate-800">
                <line
                  x1={regChart.mapX(regChart.lo)}
                  y1={regChart.mapY(regChart.lo)}
                  x2={regChart.mapX(regChart.hi)}
                  y2={regChart.mapY(regChart.hi)}
                  stroke="#334155"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
                {regChart.pts.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={regChart.mapX(p.actual)}
                    cy={regChart.mapY(p.predicted)}
                    r="5"
                    fill="#22d3ee"
                    fillOpacity="0.88"
                    stroke="#0f172a"
                    strokeWidth="1"
                  >
                    <title>{`Actual: ${p.actual}, Predicted: ${p.predicted}`}</title>
                  </circle>
                ))}
                <text x="175" y="196" fill="#94a3b8" fontSize="10" textAnchor="middle">
                  Actual ({report.targetColumn})
                </text>
                <text x="14" y="105" fill="#94a3b8" fontSize="10" transform="rotate(-90 14 105)" textAnchor="middle">
                  Predicted
                </text>
              </svg>
            )}

            {report.task === 'classification' && (
              <div className="space-y-4">
                {lossChart && (
                  <svg viewBox="0 0 340 195" className="w-full h-44 rounded-xl bg-slate-950 border border-slate-800">
                    <polyline
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2.5"
                      points={lossChart.polyline}
                    />
                    <text x="175" y="188" fill="#94a3b8" fontSize="10" textAnchor="middle">
                      Gradient Descent Epochs (1 → {lossChart.maxEp})
                    </text>
                    <text x="12" y="100" fill="#94a3b8" fontSize="10" transform="rotate(-90 12 100)" textAnchor="middle">
                      Log Loss
                    </text>
                    <text x="44" y="24" fill="#cbd5e1" fontSize="10">
                      {lossChart.pts[0].loss.toFixed(3)} → {lossChart.pts[lossChart.pts.length - 1].loss.toFixed(3)}
                    </text>
                  </svg>
                )}

                {report.confusionMatrix && (
                  <div className="grid grid-cols-2 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-emerald-950/50 border border-emerald-700/50 p-3">
                      <div className="text-emerald-300 font-semibold">True Positive</div>
                      <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                        {report.confusionMatrix.tp}
                      </div>
                    </div>
                    <div className="rounded-xl bg-rose-950/40 border border-rose-700/40 p-3">
                      <div className="text-rose-300 font-semibold">False Positive</div>
                      <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                        {report.confusionMatrix.fp}
                      </div>
                    </div>
                    <div className="rounded-xl bg-amber-950/40 border border-amber-700/40 p-3">
                      <div className="text-amber-300 font-semibold">False Negative</div>
                      <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                        {report.confusionMatrix.fn}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                      <div className="text-slate-300 font-semibold">True Negative</div>
                      <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                        {report.confusionMatrix.tn}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {report.task === 'anomaly' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-2">Row</th>
                      <th className="py-2 px-2 text-right">Score</th>
                      <th className="py-2 px-2 text-right">Votes</th>
                      <th className="py-2 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 font-mono">
                    {report.anomalyRows.slice(0, 6).map((row) => (
                      <tr key={row.rowIndex}>
                        <td className="py-2 pr-2 text-slate-200">#{row.rowIndex}</td>
                        <td className="py-2 px-2 text-right tabular-nums text-cyan-300">
                          {row.compositeScore}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums text-slate-200">
                          {row.votes}/3
                        </td>
                        <td className="py-2 pl-2 text-right font-sans">
                          <span
                            className={`text-[11px] font-semibold ${
                              row.isConsensusAnomaly ? 'text-rose-300' : 'text-emerald-300'
                            }`}
                          >
                            {row.isConsensusAnomaly ? 'Anomaly' : 'Normal'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Live What-If Predictor Playground */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-300" />
              <h3 className="text-base font-semibold text-white">4. Live What-If Inference Engine</h3>
            </div>
            <p className="text-xs text-slate-400">
              Adjust any feature below to execute <span className="text-slate-200 font-medium">{report.winner.name}</span> live in your browser.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {report.featureColumns.map((col) => {
                const range = report.featureRanges[col];
                return (
                  <div key={col} className="space-y-1">
                    <label htmlFor={`hml-play-${col}`} className="flex justify-between text-xs text-slate-300">
                      <span className="font-mono">{col}</span>
                      <span className="text-slate-500 font-mono">
                        [{range?.min ?? 0}–{range?.max ?? 100}]
                      </span>
                    </label>
                    <input
                      id={`hml-play-${col}`}
                      type="number"
                      step="any"
                      value={playInputs[col] ?? 0}
                      onChange={(e) =>
                        setPlayInputs((prev) => ({
                          ...prev,
                          [col]: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-1.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                );
              })}
            </div>

            {livePrediction && (
              <div className="rounded-xl bg-slate-950 border border-emerald-500/40 p-4 space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-emerald-300">
                  Live Engine Prediction
                </div>
                <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">
                  {livePrediction.label}
                  {livePrediction.confidence !== null && (
                    <span className="text-sm font-mono font-normal text-cyan-300 ml-2">
                      ({livePrediction.confidence}% confidence)
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400">{livePrediction.detail}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Gemini Hyper-ML Meta-Core Synthesis Output */}
      {synthError && (
        <div role="alert" className="flex items-start gap-2.5 rounded-2xl bg-rose-950/60 border border-rose-700/60 p-4 text-sm text-rose-200">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
          <div>
            <div className="font-semibold">Gemini Meta-Core synthesis unavailable</div>
            <div className="text-xs mt-0.5">{synthError}</div>
          </div>
        </div>
      )}

      {synthesis && (
        <div className="rounded-2xl bg-slate-900 border border-cyan-500/40 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Gemini Meta-Core Synthesis</span>
              </div>
              <h3 className="text-lg font-bold text-white mt-1">Champion Diagnosis</h3>
              <p className="text-sm text-slate-200 mt-1 leading-relaxed">
                {synthesis.championDiagnosis}
              </p>
            </div>
            {synthMeta && (
              <div className="text-[11px] font-mono text-slate-400 shrink-0">
                {synthMeta.modelUsed} · {synthMeta.latencyMs}ms
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
              <div className="font-semibold text-white">Next-Gen Ensemble</div>
              <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                {synthesis.nextGenEnsemblePlan.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
              <div className="font-semibold text-white">Hyperparameter Grid</div>
              <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                {synthesis.hyperparameterGrid.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
              <div className="font-semibold text-white">Data Quality Actions</div>
              <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                {synthesis.dataQualityActions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
              <div className="font-semibold text-white">Deployment Checks</div>
              <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                {synthesis.productionDeploymentChecklist.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          {synthesis.pythonTrainingCode && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Production Scikit-Learn Pipeline
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Python</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="rounded-xl bg-slate-950 border border-slate-800 p-4 overflow-x-auto text-xs font-mono text-emerald-100 leading-relaxed">
                {synthesis.pythonTrainingCode}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Grounded Diagnostics Q&A + Experiment Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">5. Ask the Hyper-ML Core</h3>
            <p className="text-xs text-slate-400">
              Ask Gemini diagnostic questions grounded in the exact metrics from this tournament run.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              'Why did the winning model beat the runner-up?',
              'Is there any overfitting risk on this split?',
              'Which feature should I engineer next?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleDiagnoseAsk(q)}
                disabled={diagLoading || !report}
                className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-cyan-200 cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={diagQuestion}
              onChange={(e) => setDiagQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleDiagnoseAsk();
              }}
              placeholder="Ask about errors, bias/variance, or feature importance..."
              aria-label="Diagnostic question"
              className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() => handleDiagnoseAsk()}
              disabled={diagLoading || !report}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {diagLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>Ask</span>
            </button>
          </div>
          {diagError && (
            <div role="alert" className="text-xs text-rose-300">
              {diagError}
            </div>
          )}
          {diagHistory.length > 0 && (
            <div className="space-y-3 pt-1">
              {diagHistory.map((item, idx) => (
                <div key={idx} className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-1.5 text-xs">
                  <div className="font-semibold text-cyan-300 flex justify-between gap-2">
                    <span>{item.q}</span>
                    <span className="font-mono text-slate-500 shrink-0">{item.latencyMs}ms</span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 self-start">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-300" />
              <h3 className="text-base font-semibold text-white">Experiment Ledger</h3>
            </div>
            {ledger.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLedger([]);
                  saveState(HYPER_ML_LEDGER_KEY, []);
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
          {ledger.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Click <span className="text-slate-200">Save Run</span> above to record tournament
              winners and track metric improvements across splits and regularization tuning.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {ledger.map((item) => (
                <div key={item.id} className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-1 text-xs">
                  <div className="flex justify-between gap-2 text-emerald-300 font-semibold">
                    <span className="truncate">{item.winnerName}</span>
                    <span className="font-mono shrink-0">{item.primaryDisplay}</span>
                  </div>
                  <div className="text-slate-300 truncate">{item.datasetName}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {item.task} · {item.rowCount} rows · λ={item.ridgeLambda} · k={item.kNeighbors}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
