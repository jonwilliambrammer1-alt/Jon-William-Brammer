import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  Download,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  CRYPTO_ASSETS,
  CRYPTO_MINER_BOUND_LINE,
  CRYPTO_MINER_GENESIS_HASH,
  CRYPTO_MINER_STATE_STORAGE_KEY,
  calculateBlockReward,
  collectPendingRewards,
  createDefaultCryptoMinerState,
  filterMinedBlocks,
  getCryptoAssetMeta,
  mineNonceBatch,
  normalizeCryptoMinerState,
  summarizeCryptoMiner,
  verifyMinedChain,
  type CryptoAssetSymbol,
  type CryptoMinerPersistedState,
  type MinedBlockRecord,
} from '../utils/cryptoMinerCore';

type BlockFilter = 'all' | 'pending' | 'collected' | CryptoAssetSymbol;

const FILTER_OPTIONS: ReadonlyArray<{ id: BlockFilter; label: string }> = [
  { id: 'all', label: 'All Blocks' },
  { id: 'pending', label: 'Pending' },
  { id: 'collected', label: 'Collected' },
  { id: 'APX', label: 'APX' },
  { id: 'SYN', label: 'SYN' },
  { id: 'QSH', label: 'QSH' },
  { id: 'CPH', label: 'CPH' },
];

export const CryptoMiningCollectorHub: React.FC = () => {
  const [state, setState] = useState<CryptoMinerPersistedState>(() =>
    normalizeCryptoMinerState(
      loadSavedState<Partial<CryptoMinerPersistedState> | null>(
        CRYPTO_MINER_STATE_STORAGE_KEY,
        null
      )
    )
  );
  const [isMining, setIsMining] = useState(false);
  const [hashrate, setHashrate] = useState(0);
  const [hashrateSamples, setHashrateSamples] = useState<number[]>([]);
  const [activeNonce, setActiveNonce] = useState(0);
  const [lastCandidateHash, setLastCandidateHash] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blockFilter, setBlockFilter] = useState<BlockFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmResetArmed, setConfirmResetArmed] = useState(false);
  const [chainCheck, setChainCheck] = useState<{
    valid: boolean;
    reason: string;
  } | null>(null);

  const stateRef = useRef(state);
  const miningRef = useRef(false);
  const nonceRef = useRef(0);
  const blockStartRef = useRef<{
    height: number;
    minedAtIso: string;
    startedMs: number;
    triedInBlock: number;
  } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    stateRef.current = state;
    saveState(CRYPTO_MINER_STATE_STORAGE_KEY, state);
  }, [state]);

  const stopMining = useCallback(() => {
    miningRef.current = false;
    setIsMining(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHashrate(0);
  }, []);

  useEffect(() => {
    return () => {
      miningRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const runMiningStep = useCallback(() => {
    if (!miningRef.current) return;
    const current = stateRef.current;
    const tip = current.blocks[current.blocks.length - 1];
    const nextHeight = tip ? tip.height + 1 : 1;
    const prevHash = tip ? tip.hash : CRYPTO_MINER_GENESIS_HASH;

    if (!blockStartRef.current || blockStartRef.current.height !== nextHeight) {
      blockStartRef.current = {
        height: nextHeight,
        minedAtIso: new Date().toISOString(),
        startedMs: performance.now(),
        triedInBlock: 0,
      };
      nonceRef.current = 0;
    }

    const active = blockStartRef.current;
    const tickStart = performance.now();
    const res = mineNonceBatch({
      height: nextHeight,
      asset: current.selectedAsset,
      difficulty: current.difficulty,
      prevHash,
      boundLine: CRYPTO_MINER_BOUND_LINE,
      minedAtIso: active.minedAtIso,
      startNonce: nonceRef.current,
      batchSize: current.batchSize,
    });
    const elapsedMs = Math.max(1, performance.now() - tickStart);
    const instantRate = Math.round((res.hashesTried / elapsedMs) * 1000);

    active.triedInBlock += res.hashesTried;
    nonceRef.current = res.nextNonce;
    setActiveNonce(res.nonce);
    setLastCandidateHash(res.hash);
    setHashrate(instantRate);
    setHashrateSamples((prev) => [...prev.slice(-23), instantRate]);

    if (res.found) {
      const reward = calculateBlockReward(current.selectedAsset, current.difficulty);
      const totalDurationMs = Math.max(1, Math.round(performance.now() - active.startedMs));
      const newBlock: MinedBlockRecord = {
        id: `BLK-${nextHeight.toString().padStart(4, '0')}-${res.hash.slice(0, 6).toUpperCase()}`,
        height: nextHeight,
        asset: current.selectedAsset,
        difficulty: current.difficulty,
        nonce: res.nonce,
        prevHash,
        hash: res.hash,
        reward,
        hashesTried: active.triedInBlock,
        durationMs: totalDurationMs,
        collected: false,
        collectedAtIso: null,
        minedAtIso: active.minedAtIso,
        boundLine: CRYPTO_MINER_BOUND_LINE,
      };

      blockStartRef.current = null;
      nonceRef.current = 0;

      const updatedState: CryptoMinerPersistedState = {
        ...current,
        totalHashesComputed: current.totalHashesComputed + res.hashesTried,
        blocks: [...current.blocks, newBlock],
        updatedAtIso: new Date().toISOString(),
      };
      stateRef.current = updatedState;
      setState(updatedState);
      setChainCheck(null);
      setStatusNotice(
        `Mined block #${newBlock.height} (${newBlock.reward} ${newBlock.asset}) at nonce ${newBlock.nonce.toLocaleString()}.`
      );
    } else {
      const updatedState: CryptoMinerPersistedState = {
        ...current,
        totalHashesComputed: current.totalHashesComputed + res.hashesTried,
      };
      stateRef.current = updatedState;
      setState(updatedState);
    }

    if (miningRef.current) {
      timerRef.current = setTimeout(runMiningStep, 24);
    }
  }, []);

  const handleToggleMining = () => {
    setErrorMsg(null);
    if (isMining) {
      stopMining();
      setStatusNotice('Mining paused. All mined blocks remain saved locally.');
      return;
    }
    miningRef.current = true;
    setIsMining(true);
    setStatusNotice(
      `Mining ${state.selectedAsset} at difficulty ${state.difficulty} (${'0'.repeat(state.difficulty)}... prefix).`
    );
    timerRef.current = setTimeout(runMiningStep, 16);
  };

  const handleMineSingleBlock = () => {
    if (isMining) return;
    setErrorMsg(null);
    const current = stateRef.current;
    const tip = current.blocks[current.blocks.length - 1];
    const nextHeight = tip ? tip.height + 1 : 1;
    const prevHash = tip ? tip.hash : CRYPTO_MINER_GENESIS_HASH;
    const minedAtIso = new Date().toISOString();
    const startMs = performance.now();

    // Cap single-click search at 300k hashes so difficulty 5 never locks the browser tab
    let foundRes = mineNonceBatch({
      height: nextHeight,
      asset: current.selectedAsset,
      difficulty: current.difficulty,
      prevHash,
      boundLine: CRYPTO_MINER_BOUND_LINE,
      minedAtIso,
      startNonce: 0,
      batchSize: current.difficulty >= 5 ? 250000 : 200000,
    });
    let totalTried = foundRes.hashesTried;
    let cursor = foundRes.nextNonce;

    if (!foundRes.found && current.difficulty <= 4) {
      const retry = mineNonceBatch({
        height: nextHeight,
        asset: current.selectedAsset,
        difficulty: current.difficulty,
        prevHash,
        boundLine: CRYPTO_MINER_BOUND_LINE,
        minedAtIso,
        startNonce: cursor,
        batchSize: 200000,
      });
      foundRes = retry;
      totalTried += retry.hashesTried;
    }

    const durationMs = Math.max(1, Math.round(performance.now() - startMs));
    const rate = Math.round((totalTried / durationMs) * 1000);
    setActiveNonce(foundRes.nonce);
    setLastCandidateHash(foundRes.hash);
    setHashrate(rate);
    setHashrateSamples((prev) => [...prev.slice(-23), rate]);

    if (!foundRes.found) {
      setState((prev) => ({
        ...prev,
        totalHashesComputed: prev.totalHashesComputed + totalTried,
      }));
      setErrorMsg(
        `No valid hash found within ${totalTried.toLocaleString()} tries at difficulty ${current.difficulty}. Use Start Mining to continue searching or lower difficulty.`
      );
      return;
    }

    const reward = calculateBlockReward(current.selectedAsset, current.difficulty);
    const newBlock: MinedBlockRecord = {
      id: `BLK-${nextHeight.toString().padStart(4, '0')}-${foundRes.hash.slice(0, 6).toUpperCase()}`,
      height: nextHeight,
      asset: current.selectedAsset,
      difficulty: current.difficulty,
      nonce: foundRes.nonce,
      prevHash,
      hash: foundRes.hash,
      reward,
      hashesTried: totalTried,
      durationMs,
      collected: false,
      collectedAtIso: null,
      minedAtIso,
      boundLine: CRYPTO_MINER_BOUND_LINE,
    };

    setState((prev) => ({
      ...prev,
      totalHashesComputed: prev.totalHashesComputed + totalTried,
      blocks: [...prev.blocks, newBlock],
      updatedAtIso: new Date().toISOString(),
    }));
    setChainCheck(null);
    setStatusNotice(
      `Found valid PoW block #${newBlock.height} (${newBlock.reward} ${newBlock.asset}) in ${durationMs} ms.`
    );
  };

  const handleCollectRewards = () => {
    setErrorMsg(null);
    const { nextState, receipt } = collectPendingRewards(state);
    if (!receipt) {
      setErrorMsg('No pending block rewards to collect yet. Mine a block first.');
      return;
    }
    setState(nextState);
    const label = state.walletLabel.trim() || `Local Vault · ${CRYPTO_MINER_BOUND_LINE}`;
    setStatusNotice(
      `Collected rewards from ${receipt.blocksCollected} block(s) into ${label} (${receipt.receiptId}).`
    );
  };

  const handleVerifyChain = () => {
    const result = verifyMinedChain(state.blocks);
    setChainCheck({ valid: result.valid, reason: result.reason });
    if (result.valid) {
      setStatusNotice(result.reason);
      setErrorMsg(null);
    } else {
      setErrorMsg(result.reason);
    }
  };

  const handleExportJson = () => {
    const bundle = {
      exportedAtIso: new Date().toISOString(),
      disclaimer:
        'Simulated local SHA-256 Proof-of-Work ledger and token collector. Tokens are not real mainnet cryptocurrency.',
      state,
      summary,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crypto-collector-ledger-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice(`Exported ${state.blocks.length} mined blocks and vault balances to JSON.`);
  };

  const handleResetLedger = () => {
    if (!confirmResetArmed) {
      setConfirmResetArmed(true);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setConfirmResetArmed(false), 5000);
      return;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    stopMining();
    const fresh = createDefaultCryptoMinerState();
    setState(fresh);
    setHashrateSamples([]);
    setActiveNonce(0);
    setLastCandidateHash('');
    setChainCheck(null);
    setConfirmResetArmed(false);
    setStatusNotice('Cleared local mined blocks and vault balances.');
  };

  const summary = useMemo(() => summarizeCryptoMiner(state), [state]);
  const blocksDescending = useMemo(() => [...state.blocks].reverse(), [state.blocks]);
  const filteredBlocks = useMemo(
    () => filterMinedBlocks(blocksDescending, blockFilter, searchQuery),
    [blocksDescending, blockFilter, searchQuery]
  );

  const selectedAssetMeta = getCryptoAssetMeta(state.selectedAsset);
  const nextRewardPreview = calculateBlockReward(state.selectedAsset, state.difficulty);
  const peakHashrate = Math.max(1000, ...hashrateSamples);

  return (
    <div className="space-y-6 text-slate-100 font-sans">
      {/* Header & KPI Band */}
      <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-400">
              <span className={isMining ? 'text-emerald-400 font-semibold' : 'text-slate-300'}>
                {isMining ? 'Miner Running' : 'Miner Idle'}
              </span>
              <span aria-hidden="true">·</span>
              <span>SHA-256 Proof-of-Work</span>
              <span aria-hidden="true">·</span>
              <span>Local Simulation</span>
              <span aria-hidden="true">·</span>
              <span>Bound {CRYPTO_MINER_BOUND_LINE}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5 text-balance">
              <Cpu className="w-6 h-6 text-amber-400 shrink-0" />
              <span>Cryptocurrency Miner &amp; Vault Collector</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              Runs real FIPS 180-4 SHA-256 proof-of-work hashing only while you start the miner,
              chains each discovered block from genesis, and collects earned rewards into your local
              vault. Simulated tokens are strictly local educational/ledger assets — not live
              mainnet cryptocurrency or real-money deposits. Never enter real private keys or seed
              phrases here.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleVerifyChain}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Verify Chain</span>
            </button>
            <button
              type="button"
              onClick={handleCollectRewards}
              disabled={summary.pendingBlocks === 0}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>
                Collect Rewards{summary.pendingBlocks > 0 ? ` (${summary.pendingBlocks})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* 4-Column Flat KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Live Hashrate</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">
              {hashrate.toLocaleString()} H/s
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {state.totalHashesComputed.toLocaleString()} total hashes
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Pending to Collect</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-300">
              {summary.totalPendingUnits.toFixed(2)} units
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.pendingBlocks} uncollected block{summary.pendingBlocks === 1 ? '' : 's'}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Secured Vault Total</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
              {summary.totalCollectedUnits.toFixed(2)} units
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.collectedBlocks} collected · {summary.totalBlocks} mined
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Chain Integrity</div>
            <div
              className={`text-lg font-bold tabular-nums ${
                chainCheck?.valid === false ? 'text-rose-400' : 'text-cyan-300'
              }`}
            >
              {chainCheck === null
                ? 'Ready to Audit'
                : chainCheck.valid
                ? 'Verified Valid'
                : 'Chain Broken'}
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              Target prefix: {'0'.repeat(state.difficulty)}…
            </div>
          </div>
        </div>

        {(statusNotice || errorMsg) && (
          <div className="pt-1">
            {statusNotice && (
              <div
                role="status"
                className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusNotice}</span>
              </div>
            )}
            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Main 2-Column Split: PoW Miner Controls | Collector Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Proof-of-Work Miner */}
        <section
          aria-labelledby="pow-miner-heading"
          className="lg:col-span-6 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-1 border-b border-slate-800 pb-3">
            <h3 id="pow-miner-heading" className="text-base font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              <span>Proof-of-Work Miner Controls</span>
            </h3>
            <p className="text-xs text-slate-400">
              Select a simulated asset and difficulty, then start continuous mining or solve one
              block.
            </p>
          </div>

          {/* Asset Picker */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Select asset to mine">
            {CRYPTO_ASSETS.map((asset) => {
              const selected = state.selectedAsset === asset.symbol;
              return (
                <button
                  key={asset.symbol}
                  type="button"
                  disabled={isMining}
                  aria-pressed={selected}
                  onClick={() => setState((prev) => ({ ...prev, selectedAsset: asset.symbol }))}
                  className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-60 ${
                    selected
                      ? 'bg-slate-900 border-cyan-500 text-white'
                      : 'bg-slate-900/40 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">{asset.symbol}</div>
                  <div className="text-[11px] text-slate-400 truncate">{asset.name}</div>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-400">
            <span className="text-slate-200 font-medium">{selectedAssetMeta.name}:</span>{' '}
            {selectedAssetMeta.description}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs block">
              <div className="flex justify-between">
                <span className="text-slate-300 font-medium">Difficulty (Leading Zeros)</span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  {state.difficulty} · +{nextRewardPreview} {state.selectedAsset}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                disabled={isMining}
                value={state.difficulty}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, difficulty: Number(e.target.value) }))
                }
                className="w-full accent-cyan-500 disabled:opacity-50"
              />
            </label>

            <label className="space-y-1.5 text-xs block">
              <span className="text-slate-300 font-medium block">Hashes Per Tick</span>
              <select
                value={state.batchSize}
                disabled={isMining}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, batchSize: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 disabled:opacity-50"
              >
                <option value={1000}>1,000 hashes (light CPU)</option>
                <option value={2500}>2,500 hashes (balanced)</option>
                <option value={5000}>5,000 hashes (fast)</option>
                <option value={10000}>10,000 hashes (turbo)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMining}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isMining
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isMining ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isMining ? 'Stop Mining' : 'Start Mining'}</span>
            </button>

            <button
              type="button"
              disabled={isMining}
              onClick={handleMineSingleBlock}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              Mine Single Block
            </button>
          </div>

          {/* Active Hash Preview & Sparkline */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <div className="text-xs font-mono space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Current Nonce</span>
                <span className="text-slate-100 tabular-nums">{activeNonce.toLocaleString()}</span>
              </div>
              <div className="text-[11px] text-slate-400 break-all">
                Last hash:{' '}
                <span className="text-cyan-300">
                  {lastCandidateHash || 'Start mining to inspect live SHA-256 digests.'}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Hashrate History</span>
                <span className="font-mono tabular-nums">
                  Peak {peakHashrate.toLocaleString()} H/s
                </span>
              </div>
              <svg
                viewBox="0 0 360 68"
                className="w-full h-16 rounded-lg bg-slate-900 border border-slate-800"
                role="img"
                aria-label="Mining hashrate history chart"
              >
                {hashrateSamples.length > 0 && (
                  <polyline
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth="2"
                    points={hashrateSamples
                      .map((val, idx) => {
                        const x =
                          hashrateSamples.length === 1
                            ? 180
                            : 10 + (idx / (hashrateSamples.length - 1)) * 340;
                        const y = 60 - (val / peakHashrate) * 50;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                )}
              </svg>
            </div>
          </div>
        </section>

        {/* Right: Cryptocurrency Collector & Vault */}
        <section
          aria-labelledby="collector-vault-heading"
          className="lg:col-span-6 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="space-y-1">
              <h3 id="collector-vault-heading" className="text-base font-bold text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-400" />
                <span>Cryptocurrency Collector &amp; Vault</span>
              </h3>
              <p className="text-xs text-slate-400">
                Sweep pending mined rewards into your secured local vault balances.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={handleResetLedger}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  confirmResetArmed
                    ? 'bg-rose-600 border-rose-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{confirmResetArmed ? 'Confirm Reset' : 'Reset'}</span>
              </button>
            </div>
          </div>

          <label className="space-y-1 text-xs block">
            <span className="text-slate-300 font-medium">
              Collector Vault Label (Do not enter private keys or seed phrases)
            </span>
            <input
              type="text"
              value={state.walletLabel}
              onChange={(e) =>
                setState((prev) => ({ ...prev, walletLabel: e.target.value.slice(0, 64) }))
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            />
          </label>

          {/* Per-Asset Vault Breakdown */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">Asset</th>
                  <th className="py-2 pr-3 text-right">Blocks</th>
                  <th className="py-2 pr-3 text-right">Pending</th>
                  <th className="py-2 text-right">Collected Vault</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                {CRYPTO_ASSETS.map((asset) => (
                  <tr key={asset.symbol}>
                    <td className="py-2.5 pr-3 font-sans">
                      <span className="font-semibold text-white">{asset.symbol}</span>{' '}
                      <span className="text-slate-400">{asset.name}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-slate-300">
                      {summary.blocksByAsset[asset.symbol]}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-amber-300">
                      {summary.pendingByAsset[asset.symbol].toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right text-emerald-400 font-semibold">
                      {state.vaultBalances[asset.symbol].toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Recent Collection Receipts */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-slate-300">
              Recent Collection Receipts{' '}
              <span className="text-slate-500 font-mono tabular-nums">
                ({state.receipts.length})
              </span>
            </div>
            {state.receipts.length === 0 ? (
              <p className="text-xs text-slate-500">
                No rewards collected yet. Mine blocks and click Collect Rewards to record a receipt.
              </p>
            ) : (
              <ul className="divide-y divide-slate-800 max-h-36 overflow-y-auto text-xs font-mono">
                {state.receipts.slice(0, 6).map((rcpt) => (
                  <li key={rcpt.receiptId} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0 truncate text-slate-200">
                      <span className="text-amber-300">{rcpt.receiptId}</span>
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span>{rcpt.blocksCollected} blk</span>
                    </div>
                    <div className="text-slate-500 tabular-nums shrink-0">
                      {new Date(rcpt.collectedAtIso).toLocaleTimeString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Full-Width Mined Blocks Ledger */}
      <section
        aria-labelledby="mined-ledger-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <h3 id="mined-ledger-heading" className="text-base font-bold text-white">
            Mined Blocks &amp; Collector Ledger{' '}
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({filteredBlocks.length} of {state.blocks.length})
            </span>
          </h3>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search mined blocks"
              placeholder="Search hash, height, nonce..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-56"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter mined blocks">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={blockFilter === opt.id}
              onClick={() => setBlockFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                blockFilter === opt.id
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {filteredBlocks.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            {state.blocks.length === 0
              ? 'No blocks mined yet. Click Mine Single Block or Start Mining to begin earning simulated rewards.'
              : 'No blocks match the active filter or search query.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3 whitespace-nowrap">Height</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Asset</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">Nonce</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">Diff</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">Reward</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">SHA-256 Block Hash</th>
                  <th className="py-2.5 whitespace-nowrap text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                {filteredBlocks.map((blk) => (
                  <tr key={blk.id} className="hover:bg-slate-900/60 transition-colors">
                    <td className="py-2.5 pr-3 text-slate-300 whitespace-nowrap">#{blk.height}</td>
                    <td className="py-2.5 pr-3 text-white font-semibold whitespace-nowrap">
                      {blk.asset}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-slate-300 whitespace-nowrap">
                      {blk.nonce.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-slate-400 whitespace-nowrap">
                      {blk.difficulty}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-cyan-300 whitespace-nowrap">
                      +{blk.reward.toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 pr-3 whitespace-nowrap font-sans font-medium ${
                        blk.collected ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {blk.collected ? 'Collected' : 'Pending'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">
                      {blk.hash.slice(0, 18)}…
                    </td>
                    <td className="py-2.5 text-right text-slate-500 whitespace-nowrap">
                      {new Date(blk.minedAtIso).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
