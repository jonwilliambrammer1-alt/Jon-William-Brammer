import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BrainCircuit,
  Database,
  Download,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  StepForward,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  DEFAULT_INTENT_SAMPLES,
  predictNaiveBayes,
  trainNaiveBayes,
  type MlPoint,
  type TextTrainingSample,
} from '../utils/machineLearningEngine';
import {
  countDeepMlpParameters,
  createDeepMlpModel,
  evaluateDeepMlp,
  evaluateNaiveBayesLeaveOneOut,
  exportDeepMlpJson,
  findSemanticMatches,
  generateExtendedDataset,
  parseDeepMlpJson,
  predictDeepMlp,
  runAutoHyperparameterSweep,
  splitStratifiedDataset,
  trainDeepMlpBatch,
  type AutoTuneResult,
  type DeepActivation,
  type DeepMlpModel,
  type DeepTrainingPoint,
  type ExtendedDatasetId,
  type MlOptimizerId,
} from '../utils/mlCoreEngine';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  DeepDecisionCanvas,
  DualLearningCurveCanvas,
  NetworkTopologyCanvas,
  RocCurveCanvas,
} from './MlEvaluationCharts';
import {
  KMeansAnomalyLab,
  RidgeRegressionLab,
} from './MlClusteringAndRegressionLabs';

const ML_INTENT_STORAGE_KEY = 'apex_ml_intent_samples_v1';
const ML_CHECKPOINTS_STORAGE_KEY = 'apex_ml_core_checkpoints_v1';

type CoreMode = 'deep-mlp' | 'clustering' | 'regression' | 'nlp' | 'registry';

interface SavedCheckpoint {
  id: string;
  name: string;
  datasetId: ExtendedDatasetId;
  epoch: number;
  valAccuracy: number;
  valLoss: number;
  f1: number;
  auc: number;
  architecture: string;
  optimizer: MlOptimizerId;
  modelJson: string;
  savedAt: string;
}

const DATASET_META: Record<ExtendedDatasetId, { name: string; desc: string }> = {
  circles: { name: 'Circles', desc: 'Concentric rings' },
  moons: { name: 'Two Moons', desc: 'Interlocking arcs' },
  xor: { name: 'XOR Grid', desc: 'Diagonal quadrants' },
  spiral: { name: 'Spirals', desc: 'Curved manifolds' },
  linear: { name: 'Linear', desc: 'Diagonal baseline' },
};

const QUICK_INTENT_PROMPTS = [
  'Train a deep neural network with Adam optimizer and inspect ROC-AUC',
  'Rotate AES-256 encryption keys and verify zero trust firewall audit',
  'Write a Python backup script and deploy Firestore security rules',
  'Plan salmon dinner recipe with weekly grocery list',
];

const INTENT_COLORS: Record<string, string> = {
  security: 'bg-emerald-500',
  'machine-learning': 'bg-cyan-500',
  automation: 'bg-indigo-500',
  culinary: 'bg-amber-500',
};

export const MachineLearningStudio: React.FC = () => {
  const [mode, setMode] = useState<CoreMode>('deep-mlp');

  // Deep MLP state
  const [datasetId, setDatasetId] = useState<ExtendedDatasetId>('moons');
  const [datasetNoise, setDatasetNoise] = useState<number>(0.07);
  const [trainSplit, setTrainSplit] = useState<number>(0.8);
  const [numHiddenLayers, setNumHiddenLayers] = useState<1 | 2>(2);
  const [hidden1, setHidden1] = useState<number>(8);
  const [hidden2, setHidden2] = useState<number>(6);
  const [activation, setActivation] = useState<DeepActivation>('tanh');
  const [optimizer, setOptimizer] = useState<MlOptimizerId>('adam');
  const [learningRate, setLearningRate] = useState<number>(0.06);
  const [l2Reg, setL2Reg] = useState<number>(0.001);
  const [threshold, setThreshold] = useState<number>(0.5);
  const [clickLabel, setClickLabel] = useState<0 | 1>(1);
  const [probeX1, setProbeX1] = useState<number>(0);
  const [probeX2, setProbeX2] = useState<number>(0);
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [isSweeping, setIsSweeping] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [sweepResults, setSweepResults] = useState<AutoTuneResult[]>([]);

  const [fullDataset, setFullDataset] = useState<MlPoint[]>(() =>
    generateExtendedDataset('moons', 52, 0.07, 1337)
  );
  const splitData = useMemo(
    () => splitStratifiedDataset(fullDataset, trainSplit, 2026),
    [fullDataset, trainSplit]
  );

  const [model, setModel] = useState<DeepMlpModel>(() =>
    createDeepMlpModel([8, 6], 'tanh', 42)
  );
  const [history, setHistory] = useState<DeepTrainingPoint[]>(() => {
    const initM = createDeepMlpModel([8, 6], 'tanh', 42);
    const initD = splitStratifiedDataset(generateExtendedDataset('moons', 52, 0.07, 1337), 0.8, 2026);
    const t = evaluateDeepMlp(initM, initD.train);
    const v = evaluateDeepMlp(initM, initD.val);
    return [{ epoch: 0, trainLoss: t.loss, valLoss: v.loss, trainAcc: t.accuracy, valAcc: v.accuracy }];
  });

  const [checkpoints, setCheckpoints] = useState<SavedCheckpoint[]>(() =>
    loadSavedState<SavedCheckpoint[]>(ML_CHECKPOINTS_STORAGE_KEY, [])
  );

  useEffect(() => {
    saveState(ML_CHECKPOINTS_STORAGE_KEY, checkpoints);
  }, [checkpoints]);

  const modelRef = useRef(model);
  const splitRef = useRef(splitData);
  const optRef = useRef(optimizer);
  const lrRef = useRef(learningRate);
  const l2Ref = useRef(l2Reg);
  modelRef.current = model;
  splitRef.current = splitData;
  optRef.current = optimizer;
  lrRef.current = learningRate;
  l2Ref.current = l2Reg;

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // NLP Intent state
  const [intentSamples, setIntentSamples] = useState<TextTrainingSample[]>(() =>
    loadSavedState<TextTrainingSample[]>(ML_INTENT_STORAGE_KEY, DEFAULT_INTENT_SAMPLES)
  );
  const [intentInput, setIntentInput] = useState<string>(
    'Train a deep neural network with Adam optimizer and inspect ROC-AUC'
  );
  const [newSampleText, setNewSampleText] = useState<string>('');
  const [newSampleLabel, setNewSampleLabel] = useState<string>('machine-learning');

  useEffect(() => {
    saveState(ML_INTENT_STORAGE_KEY, intentSamples);
  }, [intentSamples]);

  // Derived metrics
  const valMetrics = useMemo(
    () => evaluateDeepMlp(model, splitData.val, threshold),
    [model, splitData.val, threshold]
  );
  const trainMetrics = useMemo(
    () => evaluateDeepMlp(model, splitData.train, threshold),
    [model, splitData.train, threshold]
  );
  const paramCount = useMemo(() => countDeepMlpParameters(model), [model]);
  const probeProb = useMemo(
    () => predictDeepMlp(model, probeX1, probeX2),
    [model, probeX1, probeX2]
  );

  const nbModel = useMemo(() => trainNaiveBayes(intentSamples), [intentSamples]);
  const nbPrediction = useMemo(
    () => predictNaiveBayes(nbModel, intentInput),
    [nbModel, intentInput]
  );
  const semanticMatches = useMemo(
    () => findSemanticMatches(intentInput, intentSamples, 3),
    [intentInput, intentSamples]
  );
  const looMetrics = useMemo(
    () => evaluateNaiveBayesLeaveOneOut(intentSamples, trainNaiveBayes, predictNaiveBayes),
    [intentSamples]
  );

  const runTrainingBatch = useCallback((epochs: number) => {
    const res = trainDeepMlpBatch(
      modelRef.current,
      splitRef.current.train,
      splitRef.current.val,
      epochs,
      {
        optimizer: optRef.current,
        learningRate: lrRef.current,
        l2Regularization: l2Ref.current,
      }
    );
    setModel(res.model);
    setHistory((prev) => {
      const merged = [...prev, ...res.history];
      return merged.length > 260 ? merged.slice(merged.length - 260) : merged;
    });
  }, []);

  useEffect(() => {
    if (!isTraining || mode !== 'deep-mlp') return;
    const timer = setInterval(() => {
      runTrainingBatch(3);
    }, 60);
    return () => clearInterval(timer);
  }, [isTraining, mode, runTrainingBatch]);

  const rebuildModel = useCallback(
    (
      layers: number[],
      act: DeepActivation,
      nextSplit: { train: MlPoint[]; val: MlPoint[] },
      seed = Math.floor(Math.random() * 10000) + 1
    ) => {
      setIsTraining(false);
      const fresh = createDeepMlpModel(layers, act, seed);
      setModel(fresh);
      const t = evaluateDeepMlp(fresh, nextSplit.train);
      const v = evaluateDeepMlp(fresh, nextSplit.val);
      setHistory([{ epoch: 0, trainLoss: t.loss, valLoss: v.loss, trainAcc: t.accuracy, valAcc: v.accuracy }]);
      setStatusNotice(`Initialized [${fresh.layerSizes.join('→')}] ${act} model (${countDeepMlpParameters(fresh)} params).`);
    },
    []
  );

  const activeHiddenArray = numHiddenLayers === 2 ? [hidden1, hidden2] : [hidden1];

  const handleDatasetChange = (id: ExtendedDatasetId) => {
    setDatasetId(id);
    const nextData = generateExtendedDataset(id, 52, datasetNoise, 1337);
    setFullDataset(nextData);
    rebuildModel(activeHiddenArray, activation, splitStratifiedDataset(nextData, trainSplit, 2026));
  };

  const handleAutoTune = () => {
    setIsTraining(false);
    setIsSweeping(true);
    setTimeout(() => {
      const ranked = runAutoHyperparameterSweep(splitData.train, splitData.val, 110);
      setSweepResults(ranked);
      if (ranked[0]) {
        const best = ranked[0];
        setModel(best.model);
        setActivation(best.activation);
        setOptimizer(best.optimizer);
        setLearningRate(best.learningRate);
        setNumHiddenLayers(best.hiddenLayers.length === 2 ? 2 : 1);
        setHidden1(best.hiddenLayers[0]);
        if (best.hiddenLayers[1]) setHidden2(best.hiddenLayers[1]);
        const t = evaluateDeepMlp(best.model, splitData.train);
        const v = evaluateDeepMlp(best.model, splitData.val);
        setHistory([
          { epoch: best.model.epoch, trainLoss: t.loss, valLoss: v.loss, trainAcc: t.accuracy, valAcc: v.accuracy },
        ]);
        setStatusNotice(
          `Auto-Tune complete! Best: ${best.label} · Val Acc ${(best.valAccuracy * 100).toFixed(1)}% · AUC ${best.auc.toFixed(3)}`
        );
      }
      setIsSweeping(false);
    }, 20);
  };

  const handleSaveCheckpoint = () => {
    const entry: SavedCheckpoint = {
      id: `ckpt-${Date.now()}`,
      name: `${DATASET_META[datasetId].name} · [${model.layerSizes.join('-')}]`,
      datasetId,
      epoch: model.epoch,
      valAccuracy: valMetrics.accuracy,
      valLoss: valMetrics.loss,
      f1: valMetrics.f1,
      auc: valMetrics.auc,
      architecture: `[${model.layerSizes.join('→')}] ${model.activation}`,
      optimizer,
      modelJson: exportDeepMlpJson(model),
      savedAt: new Date().toLocaleTimeString(),
    };
    setCheckpoints((prev) => [entry, ...prev.slice(0, 14)]);
    setStatusNotice(`Saved checkpoint "${entry.name}" (Val ${(entry.valAccuracy * 100).toFixed(1)}%).`);
  };

  const handleLoadCheckpoint = (ckpt: SavedCheckpoint) => {
    const restored = parseDeepMlpJson(ckpt.modelJson);
    if (!restored) {
      setStatusNotice('Checkpoint data was invalid and could not be restored.');
      return;
    }
    setIsTraining(false);
    setModel(restored);
    setActivation(restored.activation);
    setOptimizer(ckpt.optimizer);
    setDatasetId(ckpt.datasetId);
    const hidden = restored.layerSizes.slice(1, -1);
    setNumHiddenLayers(hidden.length === 2 ? 2 : 1);
    setHidden1(hidden[0] || 8);
    if (hidden[1]) setHidden2(hidden[1]);
    setMode('deep-mlp');
    setStatusNotice(`Restored checkpoint "${ckpt.name}" (epoch ${restored.epoch}).`);
  };

  const handleExportJson = () => {
    const raw = exportDeepMlpJson(model);
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `apex-ml-core-${datasetId}-epoch-${model.epoch}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusNotice(`Exported Deep MLP weights JSON (epoch ${model.epoch}).`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const restored = parseDeepMlpJson(raw);
      if (!restored) {
        setStatusNotice('Import failed: invalid APEX Deep MLP JSON schema.');
        return;
      }
      setModel(restored);
      setActivation(restored.activation);
      const hidden = restored.layerSizes.slice(1, -1);
      setNumHiddenLayers(hidden.length === 2 ? 2 : 1);
      setHidden1(hidden[0] || 8);
      if (hidden[1]) setHidden2(hidden[1]);
      setStatusNotice(`Imported model [${restored.layerSizes.join('→')}] at epoch ${restored.epoch}.`);
    } catch {
      setStatusNotice('Import failed: unable to read JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddIntentSample = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newSampleText.trim();
    if (!text) return;
    setIntentSamples((prev) => [
      { id: `ml-s-${Date.now()}`, text, label: newSampleLabel },
      ...prev,
    ]);
    setNewSampleText('');
    setIntentInput(text);
    setStatusNotice(`Retrained NLP engine with new "${newSampleLabel}" example.`);
  };

  const coreTabs: Array<{ id: CoreMode; label: string; icon: React.ReactNode }> = [
    { id: 'deep-mlp', label: 'Deep Neural Core', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'clustering', label: 'K-Means++ & Anomaly', icon: <Target className="w-3.5 h-3.5" /> },
    { id: 'regression', label: 'Ridge Regression', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: 'nlp', label: 'NLP Intelligence', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'registry', label: `Registry (${checkpoints.length + sweepResults.length})`, icon: <Database className="w-3.5 h-3.5" /> },
  ];

  return (
    <section
      data-testid="ml-studio-panel"
      className="scroll-mt-24 bg-slate-950 border border-indigo-500/40 rounded-3xl p-5 sm:p-7 text-white shadow-2xl shadow-indigo-950/50 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 text-xs font-mono font-bold">
              <BrainCircuit className="w-3.5 h-3.5 shrink-0" />
              <span>AUTONOMOUS CLIENT-SIDE ML ENGINE • 5 LIVE SUBSYSTEMS</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Machine Learning Intelligence Core
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              Full local ML workbench with a 2-layer Deep Neural Network (Adam / Momentum / SGD), Auto-Hyperparameter Sweep, ROC-AUC &amp; Confusion Matrix, K-Means++ Clustering &amp; Anomaly Detection, Exact Polynomial Ridge Regression, and TF-IDF + Naive Bayes NLP Intelligence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px] font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-cyan-300">
              [{model.layerSizes.join('→')}]
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-emerald-300 uppercase">
              {optimizer}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-indigo-300">
              {paramCount} params
            </span>
          </div>
        </div>

        {/* Subsystem Tabs */}
        <div className="flex flex-wrap gap-2">
          {coreTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`ml-core-tab-${tab.id}`}
              onClick={() => {
                if (tab.id !== 'deep-mlp') setIsTraining(false);
                setMode(tab.id);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                mode === tab.id
                  ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-lg shadow-cyan-900/40'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Mode 1: Deep Neural Core */}
      {mode === 'deep-mlp' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Metrics, Decision Boundary, Topology */}
          <div className="xl:col-span-7 space-y-4 min-w-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 font-mono">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Epoch</div>
                <div data-testid="ml-epoch-value" className="text-base font-bold text-white mt-0.5">
                  {model.epoch}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Train Acc</div>
                <div className="text-base font-bold text-emerald-300 mt-0.5">
                  {(trainMetrics.accuracy * 100).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Val Acc</div>
                <div data-testid="ml-accuracy-value" className="text-base font-bold text-sky-300 mt-0.5">
                  {(valMetrics.accuracy * 100).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Val Loss</div>
                <div data-testid="ml-loss-value" className="text-base font-bold text-rose-300 mt-0.5">
                  {valMetrics.loss.toFixed(3)}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">F1 Score</div>
                <div className="text-base font-bold text-amber-300 mt-0.5">
                  {valMetrics.f1.toFixed(3)}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">ROC-AUC</div>
                <div data-testid="ml-auc-value" className="text-base font-bold text-cyan-300 mt-0.5">
                  {valMetrics.auc.toFixed(3)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  Decision Boundary ({DATASET_META[datasetId].name}) · Train {splitData.train.length} / Val {splitData.val.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setClickLabel(1)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                      clickLabel === 1
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    + Class 1
                  </button>
                  <button
                    type="button"
                    onClick={() => setClickLabel(0)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                      clickLabel === 0
                        ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    + Class 0
                  </button>
                </div>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-slate-950 aspect-square max-w-[420px] w-full mx-auto">
                <DeepDecisionCanvas
                  model={model}
                  trainSet={splitData.train}
                  valSet={splitData.val}
                  probeX1={probeX1}
                  probeX2={probeX2}
                  onCanvasClick={(x1, x2) => {
                    setFullDataset((prev) => [...prev, { x1, x2, label: clickLabel }]);
                    setProbeX1(Number(x1.toFixed(2)));
                    setProbeX2(Number(x2.toFixed(2)));
                    setStatusNotice(`Injected Class ${clickLabel} sample at (${x1.toFixed(2)}, ${x2.toFixed(2)}).`);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                <span>Solid = train • White diamond = validation • Click to inject</span>
                <span className="text-amber-300">
                  Probe ({probeX1.toFixed(2)}, {probeX2.toFixed(2)}): {(probeProb * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Live Network Topology & Weight Heatmap */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="font-bold text-slate-200">
                  Live Topology &amp; Weight Heatmap [{model.layerSizes.join('→')}]
                </span>
                <span className="text-slate-400">Green = +weight · Indigo = −weight</span>
              </div>
              <NetworkTopologyCanvas model={model} />
            </div>
          </div>

          {/* Right: Controls, Hyperparameters, Curves, Evaluation Suite */}
          <div className="xl:col-span-5 space-y-4 min-w-0">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="ml-train-toggle"
                  onClick={() => setIsTraining((prev) => !prev)}
                  className={`flex-1 min-w-[110px] px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                    isTraining
                      ? 'bg-amber-600 hover:bg-amber-500 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {isTraining ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isTraining ? 'Pause' : 'Train'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsTraining(false);
                    runTrainingBatch(20);
                  }}
                  className="px-3 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <StepForward className="w-4 h-4" />
                  <span>+20</span>
                </button>
                <button
                  type="button"
                  data-testid="ml-autotune-btn"
                  disabled={isSweeping}
                  onClick={handleAutoTune}
                  className="px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Wand2 className={`w-3.5 h-3.5 ${isSweeping ? 'animate-spin' : ''}`} />
                  <span>{isSweeping ? 'Tuning...' : 'Auto-Tune'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => rebuildModel(activeHiddenArray, activation, splitData)}
                  className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                  aria-label="Reset model weights"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Save / Export / Import row */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSaveCheckpoint}
                  className="flex-1 min-w-[100px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Save Ckpt</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex-1 min-w-[90px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 min-w-[90px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Import</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </div>

              {/* Dataset selector */}
              <div className="grid grid-cols-3 sm:grid-cols-5 xl:grid-cols-3 gap-1.5">
                {(Object.keys(DATASET_META) as ExtendedDatasetId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleDatasetChange(id)}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      datasetId === id
                        ? 'bg-indigo-600/30 border-indigo-400/60 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {DATASET_META[id].name}
                  </button>
                ))}
              </div>

              {/* Architecture + Optimizer Controls */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="ml-opt-select" className="text-slate-300 font-semibold block">
                    Optimizer
                  </label>
                  <select
                    id="ml-opt-select"
                    value={optimizer}
                    onChange={(e) => {
                      const next = e.target.value as MlOptimizerId;
                      setOptimizer(next);
                      setLearningRate(next === 'adam' ? 0.06 : next === 'momentum' ? 0.16 : 0.35);
                    }}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="adam">Adam</option>
                    <option value="momentum">SGD + Momentum</option>
                    <option value="sgd">SGD</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="ml-act-select" className="text-slate-300 font-semibold block">
                    Activation
                  </label>
                  <select
                    id="ml-act-select"
                    value={activation}
                    onChange={(e) => {
                      const next = e.target.value as DeepActivation;
                      setActivation(next);
                      rebuildModel(activeHiddenArray, next, splitData);
                    }}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="tanh">tanh</option>
                    <option value="gelu">GELU</option>
                    <option value="relu">Leaky ReLU</option>
                    <option value="sigmoid">Sigmoid</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-300 font-semibold">Hidden Depth</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextDepth: 1 | 2 = numHiddenLayers === 2 ? 1 : 2;
                        setNumHiddenLayers(nextDepth);
                        rebuildModel(
                          nextDepth === 2 ? [hidden1, hidden2] : [hidden1],
                          activation,
                          splitData
                        );
                      }}
                      className="text-cyan-300 font-mono underline cursor-pointer"
                    >
                      {numHiddenLayers} layer{numHiddenLayers === 2 ? 's' : ''}
                    </button>
                  </div>
                  <input
                    type="range"
                    aria-label="Layer 1 neurons"
                    min={2}
                    max={16}
                    step={1}
                    value={hidden1}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setHidden1(v);
                      rebuildModel(numHiddenLayers === 2 ? [v, hidden2] : [v], activation, splitData);
                    }}
                    className="w-full accent-cyan-500"
                  />
                  <div className="text-[10px] font-mono text-slate-400">L1: {hidden1} neurons</div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-300 font-semibold">
                      {numHiddenLayers === 2 ? 'Layer 2' : 'Train Split'}
                    </span>
                    <span className="font-mono text-indigo-300">
                      {numHiddenLayers === 2 ? `${hidden2}n` : `${Math.round(trainSplit * 100)}%`}
                    </span>
                  </div>
                  {numHiddenLayers === 2 ? (
                    <input
                      type="range"
                      aria-label="Layer 2 neurons"
                      min={2}
                      max={16}
                      step={1}
                      value={hidden2}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setHidden2(v);
                        rebuildModel([hidden1, v], activation, splitData);
                      }}
                      className="w-full accent-indigo-500"
                    />
                  ) : (
                    <input
                      type="range"
                      aria-label="Train split ratio"
                      min={0.6}
                      max={0.9}
                      step={0.05}
                      value={trainSplit}
                      onChange={(e) => setTrainSplit(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-300 font-semibold">Learning Rate</span>
                    <span className="font-mono text-emerald-300">{learningRate.toFixed(3)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.005}
                    max={0.45}
                    step={0.005}
                    value={learningRate}
                    onChange={(e) => setLearningRate(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-300 font-semibold">Noise</span>
                    <span className="font-mono text-amber-300">{datasetNoise.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.22}
                    step={0.01}
                    value={datasetNoise}
                    onChange={(e) => {
                      const nextNoise = Number(e.target.value);
                      setDatasetNoise(nextNoise);
                      const nextData = generateExtendedDataset(datasetId, 52, nextNoise, 1337);
                      setFullDataset(nextData);
                    }}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-300 font-semibold">L2 Penalty</span>
                    <span className="font-mono text-slate-300">{l2Reg.toFixed(4)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.02}
                    step={0.001}
                    value={l2Reg}
                    onChange={(e) => setL2Reg(Number(e.target.value))}
                    className="w-full accent-slate-400"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-300 font-semibold">Threshold</span>
                    <span className="font-mono text-sky-300">{threshold.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </div>
            </div>

            {/* Dual Train/Val Curves */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="font-bold text-slate-200">Train vs Validation Curves</span>
                <div className="flex flex-wrap gap-2">
                  <span className="text-rose-300">─ T.Loss</span>
                  <span className="text-orange-300">┈ V.Loss</span>
                  <span className="text-emerald-300">─ T.Acc</span>
                  <span className="text-sky-300">┈ V.Acc</span>
                </div>
              </div>
              <DualLearningCurveCanvas history={history} />
            </div>

            {/* Confusion Matrix & ROC Curve */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-200">
                  Validation Confusion Matrix
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-center text-xs">
                  <div className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 p-2.5">
                    <div className="text-[10px] text-emerald-300">TP</div>
                    <div className="text-base font-bold text-white">{valMetrics.confusion.tp}</div>
                  </div>
                  <div className="rounded-lg bg-rose-500/15 border border-rose-400/35 p-2.5">
                    <div className="text-[10px] text-rose-300">FP</div>
                    <div className="text-base font-bold text-white">{valMetrics.confusion.fp}</div>
                  </div>
                  <div className="rounded-lg bg-amber-500/15 border border-amber-400/35 p-2.5">
                    <div className="text-[10px] text-amber-300">FN</div>
                    <div className="text-base font-bold text-white">{valMetrics.confusion.fn}</div>
                  </div>
                  <div className="rounded-lg bg-indigo-500/20 border border-indigo-400/40 p-2.5">
                    <div className="text-[10px] text-indigo-300">TN</div>
                    <div className="text-base font-bold text-white">{valMetrics.confusion.tn}</div>
                  </div>
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  Prec {(valMetrics.precision * 100).toFixed(0)}% • Rec {(valMetrics.recall * 100).toFixed(0)}%
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-200">Validation ROC Curve</div>
                <RocCurveCanvas rocCurve={valMetrics.rocCurve} auc={valMetrics.auc} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Clustering & Anomaly */}
      {mode === 'clustering' && <KMeansAnomalyLab />}

      {/* Mode 3: Polynomial Ridge Regression */}
      {mode === 'regression' && <RidgeRegressionLab />}

      {/* Mode 4: NLP Intelligence */}
      {mode === 'nlp' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 space-y-4 min-w-0">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <div className="space-y-1">
                <label htmlFor="ml-intent-input" className="text-xs font-bold text-slate-200 block">
                  Prompt Classification &amp; Semantic Retrieval
                </label>
                <textarea
                  id="ml-intent-input"
                  rows={3}
                  value={intentInput}
                  onChange={(e) => setIntentInput(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_INTENT_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setIntentInput(prompt)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 cursor-pointer text-left"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-400 font-mono">Naive Bayes Intent Prediction</span>
                  <span
                    data-testid="ml-intent-prediction"
                    className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 font-mono text-xs font-bold uppercase"
                  >
                    {nbPrediction.predictedClass}
                  </span>
                </div>

                <div className="space-y-2">
                  {nbPrediction.probabilities.map((entry) => (
                    <div key={entry.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-slate-300">{entry.label}</span>
                        <span className="text-slate-400">{(entry.probability * 100).toFixed(1)}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${INTENT_COLORS[entry.label] || 'bg-cyan-500'}`}
                          style={{ width: `${Math.max(2, entry.probability * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {nbPrediction.topTokens.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Top Influential Tokens (Log-Likelihood Ratio)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {nbPrediction.topTokens.map((t) => (
                        <span
                          key={t.token}
                          className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 font-mono text-[11px] text-cyan-300"
                        >
                          {t.token} ({t.weight >= 0 ? '+' : ''}{t.weight.toFixed(2)})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* TF-IDF Nearest Neighbors */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2.5">
                <div className="text-xs font-bold text-slate-200">
                  TF-IDF Cosine Semantic Matches
                </div>
                {semanticMatches.length === 0 ? (
                  <p className="text-xs text-slate-500 font-mono">No overlapping vocabulary tokens found.</p>
                ) : (
                  semanticMatches.map((m) => (
                    <div
                      key={m.sample.id}
                      className="flex items-start justify-between gap-3 rounded-lg bg-slate-900 border border-slate-800 p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase text-cyan-300 font-bold">
                          {m.sample.label}
                        </span>
                        <p className="text-slate-300 text-[11px] mt-0.5 break-words">{m.sample.text}</p>
                      </div>
                      <span className="font-mono text-emerald-300 font-bold shrink-0">
                        {(m.similarity * 100).toFixed(0)}%
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-4 min-w-0">
            <div className="grid grid-cols-3 gap-2 font-mono text-center">
              <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] text-slate-400 uppercase">Samples</div>
                <div className="text-base font-bold text-white mt-0.5">{nbModel.totalDocs}</div>
              </div>
              <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] text-slate-400 uppercase">Vocab</div>
                <div className="text-base font-bold text-cyan-300 mt-0.5">{nbModel.vocabulary.length}</div>
              </div>
              <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                <div className="text-[10px] text-slate-400 uppercase">LOO-CV</div>
                <div className="text-base font-bold text-emerald-300 mt-0.5">
                  {(looMetrics.accuracy * 100).toFixed(0)}%
                </div>
              </div>
            </div>

            <form
              onSubmit={handleAddIntentSample}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-slate-200">Add Training Example (Live Retrain)</div>
              <input
                type="text"
                value={newSampleText}
                onChange={(e) => setNewSampleText(e.target.value)}
                placeholder="Example: Evaluate precision recall F1 score..."
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <div className="flex flex-wrap gap-2">
                <select
                  value={newSampleLabel}
                  onChange={(e) => setNewSampleLabel(e.target.value)}
                  className="flex-1 min-w-[140px] rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                >
                  <option value="machine-learning">machine-learning</option>
                  <option value="security">security</option>
                  <option value="automation">automation</option>
                  <option value="culinary">culinary</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Train</span>
                </button>
              </div>
            </form>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">Labeled Corpus</span>
                <button
                  type="button"
                  onClick={() => setIntentSamples(DEFAULT_INTENT_SAMPLES)}
                  className="text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                >
                  Reset defaults
                </button>
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {intentSamples.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-start justify-between gap-2 rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono uppercase text-cyan-300 font-bold">{s.label}</span>
                      <p className="text-slate-300 text-[11px] mt-0.5 break-words">{s.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIntentSamples((prev) => prev.filter((item) => item.id !== s.id))}
                      aria-label={`Remove sample ${s.id}`}
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode 5: Model Registry & Auto-Tune Leaderboard */}
      {mode === 'registry' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Auto-Tune Sweep Leaderboard</h3>
              <button
                type="button"
                onClick={handleAutoTune}
                disabled={isSweeping}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Run Sweep</span>
              </button>
            </div>
            {sweepResults.length === 0 ? (
              <p className="text-xs text-slate-400 font-mono">
                No sweep run yet. Click Auto-Tune or Run Sweep to benchmark 6 neural architectures across Adam, Momentum, GELU, ReLU, tanh, and Sigmoid.
              </p>
            ) : (
              <div className="space-y-2">
                {sweepResults.map((r, i) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white">
                        #{i + 1} · {r.label}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                        Val {(r.valAccuracy * 100).toFixed(1)}% · Loss {r.valLoss.toFixed(3)} · F1 {r.f1.toFixed(3)} · AUC {r.auc.toFixed(3)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setModel(r.model);
                        setActivation(r.activation);
                        setOptimizer(r.optimizer);
                        setLearningRate(r.learningRate);
                        setMode('deep-mlp');
                        setStatusNotice(`Loaded sweep candidate #${i + 1}: ${r.label}.`);
                      }}
                      className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Load
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Saved Model Checkpoints</h3>
            {checkpoints.length === 0 ? (
              <p className="text-xs text-slate-400 font-mono">
                No saved checkpoints yet. Train a model and click Save Ckpt to store a snapshot locally.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {checkpoints.map((ckpt) => (
                  <div
                    key={ckpt.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{ckpt.name}</div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                        {ckpt.architecture} · Ep {ckpt.epoch} · Val {(ckpt.valAccuracy * 100).toFixed(1)}% · AUC {ckpt.auc.toFixed(3)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleLoadCheckpoint(ckpt)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete checkpoint ${ckpt.name}`}
                        onClick={() => setCheckpoints((prev) => prev.filter((c) => c.id !== ckpt.id))}
                        className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="rounded-xl bg-slate-900 border border-cyan-500/30 px-3.5 py-2 text-[11px] font-mono text-cyan-200"
        >
          &gt; {statusNotice}
        </div>
      )}
    </section>
  );
};
