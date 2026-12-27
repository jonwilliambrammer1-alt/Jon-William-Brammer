import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  History,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  ML_DATASET_PRESETS,
  SUPER_AI_MODES,
  SUPER_INTEL_HISTORY_STORAGE_KEY,
  computeFeatureStats,
  computeTopCorrelations,
  evaluateBaselineModel,
  parseCsvNumericDataset,
  type GeminiAiStructuredReply,
  type GeminiMlAdvice,
  type SuperAiHistoryItem,
  type SuperAiMode,
  type SuperMlTask,
  type SuperThinkingLevel,
} from '../utils/geminiSuperIntelCore';

type PillarTab = 'ml' | 'ai';

interface ApiStatusState {
  loading: boolean;
  model: string;
  apiReady: boolean;
}

const THINKING_LEVELS: ReadonlyArray<{ id: SuperThinkingLevel; label: string; hint: string }> = [
  { id: 'low', label: 'Low', hint: 'Fastest' },
  { id: 'medium', label: 'Medium', hint: 'Balanced' },
  { id: 'high', label: 'High', hint: 'Deepest' },
];

export const GeminiSuperIntelHub: React.FC = () => {
  const [pillar, setPillar] = useState<PillarTab>('ml');
  const [apiStatus, setApiStatus] = useState<ApiStatusState>({
    loading: true,
    model: 'gemini-helium',
    apiReady: false,
  });

  // ML Engine state
  const defaultPreset = ML_DATASET_PRESETS[0];
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [mlTask, setMlTask] = useState<SuperMlTask>(defaultPreset.task);
  const [targetColumn, setTargetColumn] = useState<string>(defaultPreset.targetColumn);
  const [csvDraft, setCsvDraft] = useState<string>(defaultPreset.csv);
  const [committedCsv, setCommittedCsv] = useState<string>(defaultPreset.csv);
  const [mlThinkingLevel, setMlThinkingLevel] = useState<SuperThinkingLevel>('medium');
  const [mlLoading, setMlLoading] = useState(false);
  const [mlError, setMlError] = useState<string | null>(null);
  const [mlAdvice, setMlAdvice] = useState<GeminiMlAdvice | null>(null);
  const [mlMeta, setMlMeta] = useState<{ modelUsed: string; latencyMs: number } | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Core state
  const [aiMode, setAiMode] = useState<SuperAiMode>('reasoning');
  const [aiThinkingLevel, setAiThinkingLevel] = useState<SuperThinkingLevel>('medium');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [activeReply, setActiveReply] = useState<{
    prompt: string;
    mode: SuperAiMode;
    thinkingLevel: SuperThinkingLevel;
    reply: GeminiAiStructuredReply;
    modelUsed: string;
    latencyMs: number;
    createdAt: string;
  } | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);
  const [history, setHistory] = useState<SuperAiHistoryItem[]>(() => {
    const saved = loadSavedState<SuperAiHistoryItem[]>(SUPER_INTEL_HISTORY_STORAGE_KEY, []);
    return Array.isArray(saved) ? saved.slice(0, 20) : [];
  });

  useEffect(() => {
    let active = true;
    fetch('/api/gemini-super-intel/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setApiStatus({
          loading: false,
          model: typeof data.model === 'string' ? data.model : 'gemini-helium',
          apiReady: Boolean(data.apiReady),
        });
      })
      .catch(() => {
        if (!active) return;
        setApiStatus((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      active = false;
    };
  }, []);

  const parsedDataset = useMemo(() => parseCsvNumericDataset(committedCsv), [committedCsv]);

  const effectiveTarget = useMemo(() => {
    if (mlTask === 'anomaly') return null;
    if (targetColumn && parsedDataset.numericColumns.includes(targetColumn)) {
      return targetColumn;
    }
    return parsedDataset.numericColumns[parsedDataset.numericColumns.length - 1] ?? null;
  }, [mlTask, targetColumn, parsedDataset.numericColumns]);

  const featureStats = useMemo(
    () =>
      parsedDataset.error
        ? []
        : computeFeatureStats(parsedDataset.rows, parsedDataset.numericColumns),
    [parsedDataset]
  );

  const topCorrelations = useMemo(
    () =>
      parsedDataset.error
        ? []
        : computeTopCorrelations(parsedDataset.rows, parsedDataset.numericColumns, 6),
    [parsedDataset]
  );

  const baseline = useMemo(
    () =>
      evaluateBaselineModel(
        parsedDataset.rows,
        parsedDataset.numericColumns,
        mlTask,
        effectiveTarget,
        featureStats
      ),
    [parsedDataset, mlTask, effectiveTarget, featureStats]
  );

  const activeModeSpec = useMemo(
    () => SUPER_AI_MODES.find((m) => m.id === aiMode) ?? SUPER_AI_MODES[0],
    [aiMode]
  );

  const handleSelectPreset = (presetId: string) => {
    const preset = ML_DATASET_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setMlTask(preset.task);
    setTargetColumn(preset.targetColumn);
    setCsvDraft(preset.csv);
    setCommittedCsv(preset.csv);
    setMlAdvice(null);
    setMlMeta(null);
    setMlError(null);
  };

  const handleRunMlAnalysis = () => {
    setCommittedCsv(csvDraft);
    setMlAdvice(null);
    setMlMeta(null);
    setMlError(null);
  };

  const handleUploadCsv = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.trim()) {
        setSelectedPresetId('custom');
        setCsvDraft(content);
        setCommittedCsv(content);
        setMlAdvice(null);
        setMlMeta(null);
        setMlError(null);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleAskGeminiMl = async () => {
    if (parsedDataset.error || featureStats.length < 2) {
      setMlError('Fix the CSV dataset errors and run ML analysis before requesting Gemini advice.');
      return;
    }
    setMlLoading(true);
    setMlError(null);
    try {
      const response = await fetch('/api/gemini-super-intel/ml-advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: mlTask,
          targetColumn: effectiveTarget,
          thinkingLevel: mlThinkingLevel,
          rowCount: parsedDataset.rows.length,
          skippedRows: parsedDataset.skippedRows,
          featureStats,
          topCorrelations,
          baseline,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ok || !data?.advice) {
        setMlError(data?.error || `Gemini optimization failed (HTTP ${response.status}).`);
        return;
      }
      setMlAdvice(data.advice);
      setMlMeta({
        modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : apiStatus.model,
        latencyMs: Number.isFinite(Number(data.latencyMs)) ? Number(data.latencyMs) : 0,
      });
    } catch (err: any) {
      setMlError(err?.message || 'Unable to reach Gemini optimization service.');
    } finally {
      setMlLoading(false);
    }
  };

  const handleCopySnippet = async () => {
    if (!mlAdvice?.pythonSnippet) return;
    try {
      await navigator.clipboard.writeText(mlAdvice.pythonSnippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      setCopiedSnippet(false);
    }
  };

  const handleRunAiReasoning = async () => {
    const trimmed = aiPrompt.trim();
    if (trimmed.length < 5) {
      setAiError('Enter at least 5 characters to run Gemini reasoning.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const recentContext = history.slice(0, 2).map((item) => ({
        prompt: item.prompt,
        summary: item.reply.executiveSummary,
      }));
      const response = await fetch('/api/gemini-super-intel/ai-reason', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: aiMode,
          thinkingLevel: aiThinkingLevel,
          prompt: trimmed,
          history: recentContext,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ok || !data?.reply) {
        setAiError(data?.error || `Gemini reasoning failed (HTTP ${response.status}).`);
        return;
      }
      const createdAt = new Date().toISOString();
      const modelUsed = typeof data.modelUsed === 'string' ? data.modelUsed : apiStatus.model;
      const latencyMs = Number.isFinite(Number(data.latencyMs)) ? Number(data.latencyMs) : 0;

      const entry: SuperAiHistoryItem = {
        id: `gsi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        mode: aiMode,
        thinkingLevel: aiThinkingLevel,
        prompt: trimmed,
        reply: data.reply,
        modelUsed,
        latencyMs,
        createdAt,
      };
      setActiveReply({
        prompt: trimmed,
        mode: aiMode,
        thinkingLevel: aiThinkingLevel,
        reply: data.reply,
        modelUsed,
        latencyMs,
        createdAt,
      });
      const nextHistory = [entry, ...history].slice(0, 20);
      setHistory(nextHistory);
      saveState(SUPER_INTEL_HISTORY_STORAGE_KEY, nextHistory);
    } catch (err: any) {
      setAiError(err?.message || 'Unable to reach Gemini reasoning service.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyReply = async () => {
    if (!activeReply) return;
    const text = [
      `Executive Summary:\n${activeReply.reply.executiveSummary}`,
      activeReply.reply.reasoningSteps.length
        ? `\nReasoning Steps:\n${activeReply.reply.reasoningSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`
        : '',
      activeReply.reply.actionPlan.length
        ? `\nAction Plan:\n${activeReply.reply.actionPlan.map((s) => `- ${s}`).join('\n')}`
        : '',
      activeReply.reply.risksAndChecks.length
        ? `\nRisks & Verification Checks:\n${activeReply.reply.risksAndChecks.map((s) => `- ${s}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReply(true);
      setTimeout(() => setCopiedReply(false), 1800);
    } catch {
      setCopiedReply(false);
    }
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveState(SUPER_INTEL_HISTORY_STORAGE_KEY, []);
  };

  const strongestCorr = topCorrelations[0] ?? null;

  return (
    <section
      id="gemini-super-intel-hub"
      className="scroll-mt-24 [color-scheme:dark] bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 p-5 sm:p-8 space-y-7 shadow-2xl"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium tracking-wide text-cyan-300 uppercase">
            <Sparkles className="w-4 h-4" />
            <span>Dual-Pillar Intelligence Workspace</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Gemini Super-Intelligence
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Combine deterministic tabular machine learning diagnostics with structured multi-mode
            Gemini reasoning using server-side <span className="text-slate-200 font-mono">{apiStatus.model}</span>.
          </p>
        </div>

        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl bg-slate-900 border border-slate-800 px-4 py-2.5 text-xs font-medium shrink-0 self-start lg:self-auto"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              apiStatus.loading
                ? 'bg-slate-400'
                : apiStatus.apiReady
                ? 'bg-emerald-400'
                : 'bg-amber-400'
            }`}
          />
          <span className="text-slate-200 font-mono">{apiStatus.model}</span>
          <span className="text-slate-500">·</span>
          <span
            className={
              apiStatus.loading
                ? 'text-slate-400'
                : apiStatus.apiReady
                ? 'text-emerald-300'
                : 'text-amber-300'
            }
          >
            {apiStatus.loading
              ? 'Checking API'
              : apiStatus.apiReady
              ? 'Live API Ready'
              : 'API Key Standby'}
          </span>
        </div>
      </div>

      {/* Pillar Switcher */}
      <div
        role="tablist"
        aria-label="Gemini Super-Intelligence pillars"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={pillar === 'ml'}
          onClick={() => setPillar('ml')}
          className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
            pillar === 'ml'
              ? 'bg-cyan-500/15 border-cyan-500/60 text-white'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-900/80 hover:border-slate-700'
          }`}
        >
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              pillar === 'ml' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-cyan-300'
            }`}
          >
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm sm:text-base">Machine Learning Engine</div>
            <div className="text-xs text-slate-400">
              Dataset stats, anomaly checks, baselines & Gemini model optimization
            </div>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={pillar === 'ai'}
          onClick={() => setPillar('ai')}
          className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
            pillar === 'ai'
              ? 'bg-indigo-500/15 border-indigo-400/60 text-white'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-900/80 hover:border-slate-700'
          }`}
        >
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              pillar === 'ai' ? 'bg-indigo-400 text-slate-950' : 'bg-slate-800 text-indigo-300'
            }`}
          >
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm sm:text-base">Artificial Intelligence Core</div>
            <div className="text-xs text-slate-400">
              Multi-mode deep reasoning, architecture specs & saved run history
            </div>
          </div>
        </button>
      </div>

      {/* MACHINE LEARNING PILLAR */}
      {pillar === 'ml' && (
        <div role="tabpanel" aria-label="Machine Learning Engine" className="space-y-6">
          {/* Dataset Presets & Controls */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">1. Dataset & ML Task</h3>
                <p className="text-xs text-slate-400">
                  Choose a preset dataset, edit rows directly, or upload a numeric CSV file.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleUploadCsv}
                  className="hidden"
                  aria-label="Upload CSV dataset"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload CSV</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {ML_DATASET_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    selectedPresetId === preset.id
                      ? 'bg-cyan-500/15 border-cyan-500/60 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold">{preset.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                    {preset.description}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="gsi-ml-task" className="block text-xs font-medium text-slate-300">
                  ML Task
                </label>
                <select
                  id="gsi-ml-task"
                  value={mlTask}
                  onChange={(e) => {
                    setMlTask(e.target.value as SuperMlTask);
                    setMlAdvice(null);
                    setMlError(null);
                  }}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="anomaly">Anomaly Detection</option>
                  <option value="regression">Regression</option>
                  <option value="classification">Classification</option>
                </select>
              </div>

              {mlTask !== 'anomaly' && (
                <div className="space-y-1.5">
                  <label htmlFor="gsi-ml-target" className="block text-xs font-medium text-slate-300">
                    Target Column
                  </label>
                  <select
                    id="gsi-ml-target"
                    value={effectiveTarget ?? ''}
                    onChange={(e) => {
                      setTargetColumn(e.target.value);
                      setMlAdvice(null);
                    }}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {parsedDataset.numericColumns.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="gsi-ml-thinking"
                  className="block text-xs font-medium text-slate-300"
                >
                  Gemini Thinking Depth
                </label>
                <select
                  id="gsi-ml-thinking"
                  value={mlThinkingLevel}
                  onChange={(e) => setMlThinkingLevel(e.target.value as SuperThinkingLevel)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  {THINKING_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label} — {lvl.hint}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="gsi-csv-input" className="text-xs font-medium text-slate-300">
                  Numeric CSV Input
                </label>
                {parsedDataset.skippedRows > 0 && (
                  <span className="text-[11px] text-amber-300">
                    Skipped {parsedDataset.skippedRows} non-numeric/malformed row(s)
                  </span>
                )}
              </div>
              <textarea
                id="gsi-csv-input"
                value={csvDraft}
                onChange={(e) => setCsvDraft(e.target.value)}
                rows={6}
                spellCheck={false}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {parsedDataset.error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-rose-950/60 border border-rose-700/60 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{parsedDataset.error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRunMlAnalysis}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs sm:text-sm font-semibold text-white cursor-pointer"
              >
                Run ML Analysis
              </button>
              <button
                type="button"
                onClick={handleAskGeminiMl}
                disabled={mlLoading || Boolean(parsedDataset.error)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                {mlLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Optimizing with Gemini...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Ask Gemini to Optimize Model</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* KPI Summary Cards */}
          {!parsedDataset.error && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  {baseline.primaryMetricLabel}
                </div>
                <div className="text-2xl font-bold text-cyan-300 mt-1 tabular-nums">
                  {baseline.primaryMetricValue}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  {baseline.secondaryMetricLabel}
                </div>
                <div className="text-2xl font-bold text-white mt-1 tabular-nums">
                  {baseline.secondaryMetricValue}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Valid Rows Analyzed
                </div>
                <div className="text-2xl font-bold text-emerald-300 mt-1 tabular-nums">
                  {parsedDataset.rows.length}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Strongest Correlation
                </div>
                <div className="text-2xl font-bold text-indigo-300 mt-1 tabular-nums">
                  {strongestCorr ? `r = ${strongestCorr.r}` : 'N/A'}
                </div>
                {strongestCorr && (
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {strongestCorr.colA} ↔ {strongestCorr.colB}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Baseline Summary & Tables */}
          {!parsedDataset.error && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              <div className="xl:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-white">2. Feature Diagnostics</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{baseline.summary}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-3 font-medium">Column</th>
                        <th className="py-2 px-3 font-medium text-right">Mean</th>
                        <th className="py-2 px-3 font-medium text-right">Std Dev</th>
                        <th className="py-2 px-3 font-medium text-right">Min</th>
                        <th className="py-2 px-3 font-medium text-right">Max</th>
                        <th className="py-2 pl-3 font-medium text-right">Outliers</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono text-xs">
                      {featureStats.map((stat) => (
                        <tr key={stat.column} className="text-slate-200">
                          <td className="py-2.5 pr-3 font-sans font-medium text-white">
                            {stat.column}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{stat.mean}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{stat.stdDev}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{stat.min}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{stat.max}</td>
                          <td
                            className={`py-2.5 pl-3 text-right tabular-nums ${
                              stat.outlierCount > 0 ? 'text-amber-300 font-semibold' : 'text-slate-400'
                            }`}
                          >
                            {stat.outlierCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-white">Top Pairwise Correlations</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Ranked by absolute Pearson coefficient (|r|).
                  </p>
                </div>
                <div className="space-y-3">
                  {topCorrelations.map((pair) => {
                    const widthPct = Math.round(Math.abs(pair.r) * 100);
                    return (
                      <div key={`${pair.colA}-${pair.colB}`} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-200 truncate">
                            {pair.colA} ↔ {pair.colB}
                          </span>
                          <span
                            className={`font-mono font-semibold tabular-nums shrink-0 ${
                              pair.r >= 0 ? 'text-cyan-300' : 'text-rose-300'
                            }`}
                          >
                            {pair.r > 0 ? `+${pair.r}` : pair.r}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pair.r >= 0 ? 'bg-cyan-500' : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.max(widthPct, 4)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Gemini ML Optimization Output */}
          {mlError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-rose-950/60 border border-rose-700/60 p-4 text-sm text-rose-200"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
              <div>
                <div className="font-semibold">Gemini ML optimization unavailable</div>
                <div className="text-xs text-rose-200/90 mt-0.5">{mlError}</div>
              </div>
            </div>
          )}

          {mlAdvice && (
            <div className="rounded-2xl bg-slate-900 border border-cyan-500/40 p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Gemini Recommended Model</span>
                  </div>
                  <h3 className="text-xl font-bold text-white mt-1">
                    {mlAdvice.recommendedModel}
                  </h3>
                  <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                    {mlAdvice.architectureSummary}
                  </p>
                </div>
                {mlMeta && (
                  <div className="text-[11px] font-mono text-slate-400 shrink-0">
                    {mlMeta.modelUsed} · {mlMeta.latencyMs}ms
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                  <div className="font-semibold text-white">Hyperparameters</div>
                  <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                    {mlAdvice.hyperparameters.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                  <div className="font-semibold text-white">Feature Engineering</div>
                  <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                    {mlAdvice.featureEngineering.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                  <div className="font-semibold text-white">Validation Checklist</div>
                  <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                    {mlAdvice.validationChecklist.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {mlAdvice.pythonSnippet && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">
                      Recommended Python Pipeline
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySnippet}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                      {copiedSnippet ? (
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
                  <pre className="rounded-xl bg-slate-950 border border-slate-800 p-4 overflow-x-auto text-xs font-mono text-cyan-100 leading-relaxed">
                    {mlAdvice.pythonSnippet}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ARTIFICIAL INTELLIGENCE PILLAR */}
      {pillar === 'ai' && (
        <div role="tabpanel" aria-label="Artificial Intelligence Core" className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Composer & Modes */}
            <div className="xl:col-span-2 space-y-5">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-5">
                <div>
                  <h3 className="text-base font-semibold text-white">Reasoning Mode</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Select a structured intelligence profile and thinking depth for Gemini.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUPER_AI_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setAiMode(mode.id)}
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        aiMode === mode.id
                          ? 'bg-indigo-500/15 border-indigo-400/60 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-sm font-semibold">{mode.label}</div>
                      <div className="text-xs text-slate-400 mt-1">{mode.description}</div>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="gsi-ai-thinking"
                      className="text-xs font-medium text-slate-300"
                    >
                      Thinking Depth:
                    </label>
                    <select
                      id="gsi-ai-thinking"
                      value={aiThinkingLevel}
                      onChange={(e) => setAiThinkingLevel(e.target.value as SuperThinkingLevel)}
                      className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-400"
                    >
                      {THINKING_LEVELS.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          {lvl.label} ({lvl.hint})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAiPrompt(activeModeSpec.starterPrompt);
                      setAiError(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-indigo-200 cursor-pointer"
                  >
                    Load Starter Prompt
                  </button>
                </div>

                <div className="space-y-2">
                  <label htmlFor="gsi-ai-prompt" className="block text-xs font-medium text-slate-300">
                    Problem Statement or Technical Goal
                  </label>
                  <textarea
                    id="gsi-ai-prompt"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    rows={5}
                    placeholder="Ask Gemini to reason through an architecture, ML experiment, or strategic decision..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>

                {aiError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl bg-rose-950/60 border border-rose-700/60 p-3 text-xs text-rose-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{aiError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500">
                    {aiPrompt.length} / 4000 characters
                  </span>
                  <button
                    type="button"
                    onClick={handleRunAiReasoning}
                    disabled={aiLoading}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Reasoning...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Run Gemini Reasoning</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Active Structured Reply */}
              {activeReply && (
                <div className="rounded-2xl bg-slate-900 border border-indigo-400/40 p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-indigo-300 capitalize">
                        {activeReply.mode} · Thinking: {activeReply.thinkingLevel}
                      </div>
                      <h3 className="text-lg font-bold text-white">Executive Summary</h3>
                      <p className="text-sm text-slate-200 leading-relaxed">
                        {activeReply.reply.executiveSummary}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono text-slate-400">
                        {activeReply.modelUsed} · {activeReply.latencyMs}ms
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyReply}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                      >
                        {copiedReply ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                      <div className="font-semibold text-white">Reasoning Steps</div>
                      <ol className="space-y-1.5 text-slate-300 list-decimal pl-4">
                        {activeReply.reply.reasoningSteps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                      <div className="font-semibold text-white">Action Plan</div>
                      <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                        {activeReply.reply.actionPlan.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                      <div className="font-semibold text-white">Risks & Checks</div>
                      <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                        {activeReply.reply.risksAndChecks.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Saved History Sidebar */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 self-start">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-indigo-300" />
                  <h3 className="text-base font-semibold text-white">Run History</h3>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Completed reasoning runs are saved locally in this browser so you can revisit
                  summaries and action plans anytime.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setActiveReply({
                          prompt: item.prompt,
                          mode: item.mode,
                          thinkingLevel: item.thinkingLevel,
                          reply: item.reply,
                          modelUsed: item.modelUsed,
                          latencyMs: item.latencyMs,
                          createdAt: item.createdAt,
                        })
                      }
                      className="w-full rounded-xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 p-3 text-left transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-indigo-300 capitalize">
                        <span>{item.mode}</span>
                        <span className="text-slate-500 font-mono">
                          {new Date(item.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-200 line-clamp-2">
                        {item.prompt}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
