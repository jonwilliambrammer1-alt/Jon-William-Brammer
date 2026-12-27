import React, { useEffect, useRef } from 'react';
import {
  sampleDeepDecisionBoundary,
  type DeepMlpModel,
  type DeepTrainingPoint,
} from '../utils/mlCoreEngine';
import type { MlPoint } from '../utils/machineLearningEngine';

export const DeepDecisionCanvas: React.FC<{
  model: DeepMlpModel;
  trainSet: ReadonlyArray<MlPoint>;
  valSet: ReadonlyArray<MlPoint>;
  probeX1: number;
  probeX2: number;
  onCanvasClick: (x1: number, x2: number) => void;
}> = ({ model, trainSet, valSet, probeX1, probeX2, onCanvasClick }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const res = 36;
    const grid = sampleDeepDecisionBoundary(model, res);
    const cellW = width / res;
    const cellH = height / res;

    let idx = 0;
    for (let row = 0; row < res; row++) {
      for (let col = 0; col < res; col++) {
        const p = grid.values[idx++];
        const r = Math.round(99 * (1 - p) + 16 * p);
        const g = Math.round(102 * (1 - p) + 185 * p);
        const b = Math.round(241 * (1 - p) + 129 * p);
        const conf = Math.abs(p - 0.5) * 2;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.14 + conf * 0.48).toFixed(3)})`;
        ctx.fillRect(col * cellW, row * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }

    // Coordinate axes
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    const toX = (x1: number) => ((x1 + 1) / 2) * width;
    const toY = (x2: number) => ((1 - x2) / 2) * height;

    // Training points (solid circles)
    for (const pt of trainSet) {
      ctx.beginPath();
      ctx.arc(toX(pt.x1), toY(pt.x2), 4.2, 0, Math.PI * 2);
      ctx.fillStyle = pt.label === 1 ? '#10b981' : '#818cf8';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#020617';
      ctx.stroke();
    }

    // Validation points (hollow crisp white-rimmed diamonds)
    for (const pt of valSet) {
      const cx = toX(pt.x1);
      const cy = toY(pt.x2);
      const d = 5.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - d);
      ctx.lineTo(cx + d, cy);
      ctx.lineTo(cx, cy + d);
      ctx.lineTo(cx - d, cy);
      ctx.closePath();
      ctx.fillStyle = pt.label === 1 ? '#34d399' : '#a5b4fc';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#f8fafc';
      ctx.stroke();
    }

    // Probe crosshair
    const px = toX(probeX1);
    const py = toY(probeX2);
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
  }, [model, trainSet, valSet, probeX1, probeX2]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x1 = Math.max(-0.95, Math.min(0.95, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const x2 = Math.max(-0.95, Math.min(0.95, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    onCanvasClick(x1, x2);
  };

  return (
    <canvas
      ref={ref}
      width={420}
      height={420}
      onClick={handleClick}
      aria-label="Deep neural network decision boundary canvas. Solid circles are training points, white diamonds are validation points."
      className="w-full h-full block cursor-crosshair"
    />
  );
};

export const DualLearningCurveCanvas: React.FC<{
  history: ReadonlyArray<DeepTrainingPoint>;
}> = ({ history }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (history.length < 2) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.font = '12px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText('Press Train or Auto-Tune to plot train/validation curves', 12, h / 2);
      return;
    }

    const maxLoss = Math.max(0.8, ...history.map((p) => Math.max(p.trainLoss, p.valLoss)));
    const padX = 8;
    const padY = 10;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;
    const xFor = (i: number) => padX + (i / (history.length - 1)) * plotW;

    const drawSeries = (vals: number[], maxVal: number, color: string, dashed = false) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = dashed ? 1.8 : 2.1;
      if (dashed) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      vals.forEach((v, i) => {
        const y = padY + plotH - Math.min(1, Math.max(0, v / maxVal)) * plotH;
        if (i === 0) ctx.moveTo(xFor(i), y);
        else ctx.lineTo(xFor(i), y);
      });
      ctx.stroke();
      ctx.restore();
    };

    drawSeries(history.map((p) => p.trainLoss), maxLoss, '#fb7185', false);
    drawSeries(history.map((p) => p.valLoss), maxLoss, '#fdba74', true);
    drawSeries(history.map((p) => p.trainAcc), 1, '#34d399', false);
    drawSeries(history.map((p) => p.valAcc), 1, '#38bdf8', true);
  }, [history]);

  return (
    <canvas
      ref={ref}
      width={460}
      height={145}
      aria-label="Train and validation loss and accuracy curves"
      className="w-full h-[145px] rounded-xl bg-slate-950 border border-slate-800 block"
    />
  );
};

export const RocCurveCanvas: React.FC<{
  rocCurve: ReadonlyArray<{ fpr: number; tpr: number }>;
  auc: number;
}> = ({ rocCurve, auc }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const pad = 16;
    const pw = w - pad * 2;
    const ph = h - pad * 2;

    ctx.clearRect(0, 0, w, h);

    // Random classifier baseline
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad, h - pad);
    ctx.lineTo(w - pad, pad);
    ctx.stroke();
    ctx.restore();

    // Area under curve fill
    ctx.beginPath();
    ctx.moveTo(pad, h - pad);
    for (const pt of rocCurve) {
      ctx.lineTo(pad + pt.fpr * pw, h - pad - pt.tpr * ph);
    }
    ctx.lineTo(w - pad, h - pad);
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fill();

    // ROC stroke
    ctx.beginPath();
    rocCurve.forEach((pt, i) => {
      const x = pad + pt.fpr * pw;
      const y = h - pad - pt.tpr * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`AUC: ${auc.toFixed(3)}`, pad + 6, pad + 14);
  }, [rocCurve, auc]);

  return (
    <canvas
      ref={ref}
      width={220}
      height={138}
      aria-label="Receiver Operating Characteristic curve"
      className="w-full h-[138px] rounded-xl bg-slate-950 border border-slate-800 block"
    />
  );
};

export const NetworkTopologyCanvas: React.FC<{
  model: DeepMlpModel;
}> = ({ model }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const numCols = model.layerSizes.length;
    const padX = 36;
    const colSpacing = numCols > 1 ? (w - padX * 2) / (numCols - 1) : 0;

    const positions: Array<Array<{ x: number; y: number }>> = model.layerSizes.map((count, l) => {
      const x = padX + l * colSpacing;
      const maxSpan = h - 34;
      const stepY = count > 1 ? maxSpan / (count - 1) : 0;
      const startY = count > 1 ? 17 : h / 2;
      return Array.from({ length: count }, (_, i) => ({ x, y: startY + i * stepY }));
    });

    // Find max weight magnitude for normalization
    let maxW = 0.5;
    for (const layer of model.layers) {
      for (const row of layer.weights) {
        for (const v of row) {
          maxW = Math.max(maxW, Math.abs(v));
        }
      }
    }

    // Draw weighted edges
    for (let l = 0; l < model.layers.length; l++) {
      const layer = model.layers[l];
      for (let o = 0; o < layer.weights.length; o++) {
        for (let i = 0; i < layer.weights[o].length; i++) {
          const weight = layer.weights[o][i];
          const norm = Math.min(1, Math.abs(weight) / maxW);
          const from = positions[l][i];
          const to = positions[l + 1][o];
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.lineWidth = 0.6 + norm * 2.2;
          ctx.strokeStyle =
            weight >= 0
              ? `rgba(16, 185, 129, ${(0.18 + norm * 0.72).toFixed(2)})`
              : `rgba(129, 140, 248, ${(0.18 + norm * 0.72).toFixed(2)})`;
          ctx.stroke();
        }
      }
    }

    // Draw neuron nodes
    positions.forEach((col, l) => {
      col.forEach((pos, idx) => {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, l === 0 || l === numCols - 1 ? 6.5 : 4.8, 0, Math.PI * 2);
        ctx.fillStyle =
          l === 0 ? '#38bdf8' : l === numCols - 1 ? '#fbbf24' : '#e2e8f0';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        if (l === 0) {
          ctx.fillStyle = '#bae6fd';
          ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(idx === 0 ? 'x1' : 'x2', pos.x - 24, pos.y + 3);
        } else if (l === numCols - 1) {
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText('ŷ', pos.x + 11, pos.y + 3);
        }
      });
    });
  }, [model]);

  return (
    <canvas
      ref={ref}
      width={460}
      height={155}
      aria-label="Live neural network topology and learned weight heatmap"
      className="w-full h-[155px] rounded-xl bg-slate-950 border border-slate-800 block"
    />
  );
};
