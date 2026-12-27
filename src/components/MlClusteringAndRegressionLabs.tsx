import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Play,
  RotateCcw,
  StepForward,
  TrendingUp,
} from 'lucide-react';
import {
  fitPolynomialRidge,
  generateClusterDataset,
  generateRegressionDataset,
  initKMeansPlusPlus,
  predictPolynomial,
  stepKMeans,
  type ClusterPoint,
  type KMeansState,
  type RegressionDatasetId,
  type RegressionPoint,
} from '../utils/mlCoreEngine';

const CLUSTER_COLORS = ['#10b981', '#38bdf8', '#a78bfa', '#fbbf24', '#fb7185', '#2dd4bf'];
const CLUSTER_RGB: Array<[number, number, number]> = [
  [16, 185, 129],
  [56, 189, 248],
  [167, 139, 250],
  [251, 191, 36],
  [251, 113, 133],
  [45, 212, 191],
];

export const KMeansAnomalyLab: React.FC = () => {
  const [k, setK] = useState<number>(4);
  const [points, setPoints] = useState<ClusterPoint[]>(() => generateClusterDataset(22, 404));
  const [kmState, setKmState] = useState<KMeansState>(() =>
    initKMeansPlusPlus(generateClusterDataset(22, 404), 4, 77)
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const res = 40;
    const cellW = w / res;
    const cellH = h / res;

    // Draw Voronoi cluster territories
    for (let row = 0; row < res; row++) {
      const y = 1 - (2 * (row + 0.5)) / res;
      for (let col = 0; col < res; col++) {
        const x = -1 + (2 * (col + 0.5)) / res;
        let best = 0;
        let bestD = Infinity;
        for (let c = 0; c < kmState.centroids.length; c++) {
          const dx = x - kmState.centroids[c].x;
          const dy = y - kmState.centroids[c].y;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        const [r, g, b] = CLUSTER_RGB[best % CLUSTER_RGB.length];
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.14)`;
        ctx.fillRect(col * cellW, row * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }

    const toX = (x: number) => ((x + 1) / 2) * w;
    const toY = (y: number) => ((1 - y) / 2) * h;
    const anomalySet = new Set(kmState.anomalyIndices);

    // Draw points
    kmState.points.forEach((pt, idx) => {
      const isAnomaly = anomalySet.has(idx);
      const color = CLUSTER_COLORS[kmState.assignments[idx] % CLUSTER_COLORS.length];
      ctx.beginPath();
      ctx.arc(toX(pt.x), toY(pt.y), isAnomaly ? 6.2 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = isAnomaly ? '#f43f5e' : color;
      ctx.fill();
      ctx.lineWidth = isAnomaly ? 2 : 1.3;
      ctx.strokeStyle = isAnomaly ? '#fef08a' : '#020617';
      ctx.stroke();
    });

    // Draw centroids
    kmState.centroids.forEach((c, idx) => {
      const cx = toX(c.x);
      const cy = toY(c.y);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.strokeStyle = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }, [kmState]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(-0.95, Math.min(0.95, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const y = Math.max(-0.95, Math.min(0.95, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    const nextPoints = [...points, { x, y }];
    setPoints(nextPoints);
    setKmState(initKMeansPlusPlus(nextPoints, k, 77));
  };

  const handleRunConverge = () => {
    let cur = kmState;
    for (let i = 0; i < 20 && !cur.converged; i++) {
      cur = stepKMeans(cur);
    }
    setKmState(cur);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <div className="xl:col-span-7 space-y-4 min-w-0">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Iteration</div>
            <div className="text-lg font-bold text-white mt-0.5">{kmState.iteration}</div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Inertia (WCSS)</div>
            <div className="text-lg font-bold text-cyan-300 mt-0.5">{kmState.inertia.toFixed(2)}</div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Silhouette</div>
            <div className="text-lg font-bold text-emerald-300 mt-0.5">{kmState.silhouette.toFixed(3)}</div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Anomalies</div>
            <div className="text-lg font-bold text-rose-300 mt-0.5">{kmState.anomalyIndices.length}</div>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-200">K-Means++ Voronoi Territories</span>
            <span className="font-mono text-[11px] text-rose-300 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              Red-ringed points = statistical outliers
            </span>
          </div>
          <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-slate-950 aspect-square max-w-[420px] w-full mx-auto">
            <canvas
              ref={canvasRef}
              width={420}
              height={420}
              onClick={handleCanvasClick}
              aria-label="K-Means++ clustering and anomaly detection canvas"
              className="w-full h-full block cursor-crosshair"
            />
          </div>
          <p className="text-[11px] font-mono text-slate-400">
            Click anywhere on the canvas to inject a new data point or outlier ({points.length} total points).
          </p>
        </div>
      </div>

      <div className="xl:col-span-5 space-y-4 min-w-0">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setKmState((prev) => stepKMeans(prev))}
              className="px-3.5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <StepForward className="w-4 h-4" />
              <span>Step Centroids</span>
            </button>
            <button
              type="button"
              data-testid="ml-kmeans-converge"
              onClick={handleRunConverge}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Converge</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const fresh = generateClusterDataset(22, Math.floor(Math.random() * 9999) + 1);
                setPoints(fresh);
                setKmState(initKMeansPlusPlus(fresh, k, Math.floor(Math.random() * 999) + 1));
              }}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New Data</span>
            </button>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <label htmlFor="kmeans-k-slider" className="text-slate-300 font-semibold">
                Clusters (K)
              </label>
              <span className="font-mono text-cyan-300">{k}</span>
            </div>
            <input
              id="kmeans-k-slider"
              type="range"
              min={2}
              max={6}
              step={1}
              value={k}
              onChange={(e) => {
                const nextK = Number(e.target.value);
                setK(nextK);
                setKmState(initKMeansPlusPlus(points, nextK, 77));
              }}
              className="w-full accent-cyan-500"
            />
          </div>

          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs space-y-1.5 font-mono">
            <div className="text-slate-400">
              Status:{' '}
              <span className={kmState.converged ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                {kmState.converged ? 'CONVERGED' : 'ITERATING'}
              </span>
            </div>
            <div className="text-slate-400">
              Silhouette Score ranges from -1 (overlapping) to +1 (tight, well-separated clusters).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RidgeRegressionLab: React.FC = () => {
  const [datasetId, setDatasetId] = useState<RegressionDatasetId>('sine');
  const [degree, setDegree] = useState<number>(5);
  const [lambda, setLambda] = useState<number>(0.005);
  const [noise, setNoise] = useState<number>(0.12);
  const [points, setPoints] = useState<RegressionPoint[]>(() =>
    generateRegressionDataset('sine', 28, 0.12, 909)
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const fit = useMemo(() => fitPolynomialRidge(points, degree, lambda), [points, degree, lambda]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const toX = (x: number) => ((x + 1) / 2) * w;
    const toY = (y: number) => ((1.2 - y) / 2.4) * h;

    // Axes grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, toY(0));
    ctx.lineTo(w, toY(0));
    ctx.moveTo(toX(0), 0);
    ctx.lineTo(toX(0), h);
    ctx.stroke();

    // Fitted curve
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const x = -1 + (2 * i) / 140;
      const y = predictPolynomial(fit.weights, x);
      const px = toX(x);
      const py = toY(Math.max(-1.4, Math.min(1.4, y)));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Residual lines + data points
    for (const pt of points) {
      const predY = predictPolynomial(fit.weights, pt.x);
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(toX(pt.x), toY(pt.y));
      ctx.lineTo(toX(pt.x), toY(Math.max(-1.4, Math.min(1.4, predY))));
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(toX(pt.x), toY(pt.y), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#020617';
      ctx.stroke();
    }
  }, [points, fit]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(-0.98, Math.min(0.98, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const y = Math.max(-1.05, Math.min(1.05, 1.2 - ((e.clientY - rect.top) / rect.height) * 2.4));
    setPoints((prev) => [...prev, { x, y }]);
  };

  const formulaPreview = fit.weights
    .slice(0, 5)
    .map((w, i) => (i === 0 ? `${w.toFixed(2)}` : `${w >= 0 ? '+' : ''}${w.toFixed(2)}x${i === 1 ? '' : `^${i}`}`))
    .join(' ');

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <div className="xl:col-span-7 space-y-4 min-w-0">
        <div className="grid grid-cols-3 gap-3 font-mono">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">R² Score</div>
            <div data-testid="ml-reg-r2" className="text-lg font-bold text-emerald-300 mt-0.5">
              {fit.r2.toFixed(3)}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">MSE Error</div>
            <div className="text-lg font-bold text-rose-300 mt-0.5">{fit.mse.toFixed(4)}</div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Degree / λ</div>
            <div className="text-lg font-bold text-cyan-300 mt-0.5">
              d={degree}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              Exact Polynomial Ridge Fit (Closed-Form Normal Equations)
            </span>
          </div>
          <canvas
            ref={canvasRef}
            width={560}
            height={320}
            onClick={handleCanvasClick}
            aria-label="Polynomial Ridge Regression interactive curve canvas"
            className="w-full h-[300px] sm:h-[320px] rounded-xl bg-slate-950 border border-slate-800 block cursor-crosshair"
          />
          <div className="text-[11px] font-mono text-slate-400 truncate">
            ŷ(x) ≈ {formulaPreview} {fit.weights.length > 5 ? '…' : ''}
          </div>
        </div>
      </div>

      <div className="xl:col-span-5 space-y-4 min-w-0">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {(['sine', 'quadratic', 'step', 'damped'] as RegressionDatasetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setDatasetId(id);
                  setPoints(generateRegressionDataset(id, 28, noise, 909));
                }}
                className={`px-3 py-2 rounded-xl border font-bold capitalize cursor-pointer ${
                  datasetId === id
                    ? 'bg-cyan-600/25 border-cyan-400/60 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {id}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <label htmlFor="reg-degree-slider" className="text-slate-300 font-semibold">
                Polynomial Degree (Bias–Variance)
              </label>
              <span className="font-mono text-cyan-300">{degree}</span>
            </div>
            <input
              id="reg-degree-slider"
              type="range"
              min={1}
              max={9}
              step={1}
              value={degree}
              onChange={(e) => setDegree(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <label htmlFor="reg-lambda-slider" className="text-slate-300 font-semibold">
                L2 Ridge Penalty (λ)
              </label>
              <span className="font-mono text-indigo-300">{lambda.toFixed(4)}</span>
            </div>
            <input
              id="reg-lambda-slider"
              type="range"
              min={0}
              max={0.5}
              step={0.002}
              value={lambda}
              onChange={(e) => setLambda(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <label htmlFor="reg-noise-slider" className="text-slate-300 font-semibold">
                Sample Noise
              </label>
              <span className="font-mono text-amber-300">{noise.toFixed(2)}</span>
            </div>
            <input
              id="reg-noise-slider"
              type="range"
              min={0}
              max={0.35}
              step={0.02}
              value={noise}
              onChange={(e) => {
                const n = Number(e.target.value);
                setNoise(n);
                setPoints(generateRegressionDataset(datasetId, 28, n, 909));
              }}
              className="w-full accent-amber-400"
            />
          </div>

          <p className="text-[11px] font-mono text-slate-400">
            Click the chart to add custom observations. Red vertical lines show prediction residuals.
          </p>
        </div>
      </div>
    </div>
  );
};
