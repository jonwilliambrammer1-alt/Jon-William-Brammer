export const CRYPTO_MINER_STATE_STORAGE_KEY = 'apex_5125684013_crypto_miner_state';
export const CRYPTO_MINER_GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';
export const CRYPTO_MINER_BOUND_LINE = '512-568-4013';

export type CryptoAssetSymbol = 'APX' | 'SYN' | 'QSH' | 'CPH';

export interface CryptoAssetMeta {
  symbol: CryptoAssetSymbol;
  name: string;
  baseReward: number;
  accentHex: string;
  description: string;
}

export const CRYPTO_ASSETS: ReadonlyArray<CryptoAssetMeta> = [
  {
    symbol: 'APX',
    name: 'ApexCoin',
    baseReward: 2.5,
    accentHex: '#06b6d4',
    description: 'Primary simulated PoW ledger token bound to your local workstation.',
  },
  {
    symbol: 'SYN',
    name: 'SynapseHash',
    baseReward: 6.0,
    accentHex: '#10b981',
    description: 'High-throughput simulated reward token for lower-difficulty test runs.',
  },
  {
    symbol: 'QSH',
    name: 'QuantumShard',
    baseReward: 1.25,
    accentHex: '#f59e0b',
    description: 'Scarce simulated asset scaled sharply at higher leading-zero difficulties.',
  },
  {
    symbol: 'CPH',
    name: 'CipherUnit',
    baseReward: 4.0,
    accentHex: '#818cf8',
    description: 'Simulated utility unit representing verified chained proof hashes.',
  },
];

export interface MinedBlockRecord {
  id: string;
  height: number;
  asset: CryptoAssetSymbol;
  difficulty: number;
  nonce: number;
  prevHash: string;
  hash: string;
  reward: number;
  hashesTried: number;
  durationMs: number;
  collected: boolean;
  collectedAtIso: string | null;
  minedAtIso: string;
  boundLine: string;
}

export interface CollectionReceipt {
  receiptId: string;
  blocksCollected: number;
  totalsByAsset: Record<CryptoAssetSymbol, number>;
  collectedAtIso: string;
  note: string;
}

export interface CryptoMinerPersistedState {
  selectedAsset: CryptoAssetSymbol;
  difficulty: number; // leading hex zeros (1..5)
  batchSize: number;
  totalHashesComputed: number;
  walletLabel: string;
  blocks: MinedBlockRecord[]; // ascending by height
  vaultBalances: Record<CryptoAssetSymbol, number>;
  receipts: CollectionReceipt[];
  updatedAtIso: string;
}

export function createInitialVaultBalances(): Record<CryptoAssetSymbol, number> {
  return { APX: 0, SYN: 0, QSH: 0, CPH: 0 };
}

export function createDefaultCryptoMinerState(): CryptoMinerPersistedState {
  return {
    selectedAsset: 'APX',
    difficulty: 3,
    batchSize: 2500,
    totalHashesComputed: 0,
    walletLabel: 'Local Vault · 512-568-4013',
    blocks: [],
    vaultBalances: createInitialVaultBalances(),
    receipts: [],
    updatedAtIso: new Date().toISOString(),
  };
}

export function getCryptoAssetMeta(symbol: CryptoAssetSymbol): CryptoAssetMeta {
  return CRYPTO_ASSETS.find((a) => a.symbol === symbol) || CRYPTO_ASSETS[0];
}

export function calculateBlockReward(asset: CryptoAssetSymbol, difficulty: number): number {
  const safeDiff = Math.max(1, Math.min(5, Math.floor(difficulty)));
  const meta = getCryptoAssetMeta(asset);
  const multiplier = Math.pow(1.65, safeDiff - 1);
  return Number((meta.baseReward * multiplier).toFixed(4));
}

// Pure synchronous FIPS 180-4 SHA-256 (UTF-8 input -> lowercase 64-char hex).
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

export function buildBlockHeaderString(params: {
  height: number;
  asset: CryptoAssetSymbol;
  difficulty: number;
  prevHash: string;
  boundLine: string;
  minedAtIso: string;
  nonce: number;
}): string {
  return [
    params.height,
    params.asset,
    params.difficulty,
    params.prevHash,
    params.boundLine,
    params.minedAtIso,
    params.nonce,
  ].join('|');
}

export function meetsDifficulty(hashHex: string, difficulty: number): boolean {
  const safeDiff = Math.max(1, Math.min(5, Math.floor(difficulty)));
  return hashHex.startsWith('0'.repeat(safeDiff));
}

export function mineNonceBatch(params: {
  height: number;
  asset: CryptoAssetSymbol;
  difficulty: number;
  prevHash: string;
  boundLine?: string;
  minedAtIso: string;
  startNonce: number;
  batchSize: number;
}): {
  found: boolean;
  nonce: number;
  nextNonce: number;
  hash: string;
  hashesTried: number;
} {
  const boundLine = params.boundLine || CRYPTO_MINER_BOUND_LINE;
  const safeDiff = Math.max(1, Math.min(5, Math.floor(params.difficulty)));
  const targetPrefix = '0'.repeat(safeDiff);
  const count = Math.max(1, Math.min(250000, Math.floor(params.batchSize)));

  let lastHash = '';
  for (let i = 0; i < count; i += 1) {
    const nonce = params.startNonce + i;
    const header = buildBlockHeaderString({
      height: params.height,
      asset: params.asset,
      difficulty: safeDiff,
      prevHash: params.prevHash,
      boundLine,
      minedAtIso: params.minedAtIso,
      nonce,
    });
    const hash = sha256HexSync(header);
    lastHash = hash;
    if (hash.startsWith(targetPrefix)) {
      return {
        found: true,
        nonce,
        nextNonce: nonce + 1,
        hash,
        hashesTried: i + 1,
      };
    }
  }

  return {
    found: false,
    nonce: params.startNonce + count - 1,
    nextNonce: params.startNonce + count,
    hash: lastHash,
    hashesTried: count,
  };
}

export function verifyMinedChain(blocksAscending: ReadonlyArray<MinedBlockRecord>): {
  valid: boolean;
  checkedCount: number;
  brokenAtHeight: number | null;
  reason: string;
  tipHash: string;
} {
  if (blocksAscending.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtHeight: null,
      reason: 'Genesis ready — no blocks mined yet.',
      tipHash: CRYPTO_MINER_GENESIS_HASH,
    };
  }

  let expectedPrev = CRYPTO_MINER_GENESIS_HASH;
  let expectedHeight = 1;

  for (const blk of blocksAscending) {
    if (blk.height !== expectedHeight) {
      return {
        valid: false,
        checkedCount: expectedHeight - 1,
        brokenAtHeight: blk.height,
        reason: `Height mismatch: expected #${expectedHeight}, found #${blk.height}.`,
        tipHash: expectedPrev,
      };
    }
    if (blk.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: expectedHeight - 1,
        brokenAtHeight: blk.height,
        reason: `Previous hash link broken at block #${blk.height}.`,
        tipHash: expectedPrev,
      };
    }
    const recomputed = sha256HexSync(
      buildBlockHeaderString({
        height: blk.height,
        asset: blk.asset,
        difficulty: blk.difficulty,
        prevHash: blk.prevHash,
        boundLine: blk.boundLine,
        minedAtIso: blk.minedAtIso,
        nonce: blk.nonce,
      })
    );
    if (recomputed !== blk.hash) {
      return {
        valid: false,
        checkedCount: expectedHeight - 1,
        brokenAtHeight: blk.height,
        reason: `SHA-256 hash mismatch at block #${blk.height}.`,
        tipHash: expectedPrev,
      };
    }
    if (!meetsDifficulty(blk.hash, blk.difficulty)) {
      return {
        valid: false,
        checkedCount: expectedHeight - 1,
        brokenAtHeight: blk.height,
        reason: `Block #${blk.height} does not satisfy difficulty ${blk.difficulty}.`,
        tipHash: expectedPrev,
      };
    }
    expectedPrev = blk.hash;
    expectedHeight += 1;
  }

  return {
    valid: true,
    checkedCount: blocksAscending.length,
    brokenAtHeight: null,
    reason: `All ${blocksAscending.length} mined block(s) passed SHA-256 PoW and chain verification.`,
    tipHash: expectedPrev,
  };
}

export function getPendingRewardsByAsset(
  blocks: ReadonlyArray<MinedBlockRecord>
): Record<CryptoAssetSymbol, number> {
  const totals = createInitialVaultBalances();
  for (const blk of blocks) {
    if (!blk.collected) {
      totals[blk.asset] = Number((totals[blk.asset] + blk.reward).toFixed(4));
    }
  }
  return totals;
}

export function collectPendingRewards(
  state: CryptoMinerPersistedState,
  note = ''
): {
  nextState: CryptoMinerPersistedState;
  receipt: CollectionReceipt | null;
} {
  const pending = state.blocks.filter((b) => !b.collected);
  if (pending.length === 0) {
    return { nextState: state, receipt: null };
  }

  const collectedAtIso = new Date().toISOString();
  const totalsByAsset = createInitialVaultBalances();
  const nextBalances: Record<CryptoAssetSymbol, number> = { ...state.vaultBalances };

  const nextBlocks = state.blocks.map((blk) => {
    if (blk.collected) return blk;
    totalsByAsset[blk.asset] = Number((totalsByAsset[blk.asset] + blk.reward).toFixed(4));
    nextBalances[blk.asset] = Number((nextBalances[blk.asset] + blk.reward).toFixed(4));
    return {
      ...blk,
      collected: true,
      collectedAtIso,
    };
  });

  const receipt: CollectionReceipt = {
    receiptId: `COL-${Date.now().toString(36).toUpperCase()}-${pending.length}`,
    blocksCollected: pending.length,
    totalsByAsset,
    collectedAtIso,
    note: note.trim() || `Collected ${pending.length} mined block reward(s) into ${state.walletLabel}.`,
  };

  return {
    nextState: {
      ...state,
      blocks: nextBlocks,
      vaultBalances: nextBalances,
      receipts: [receipt, ...state.receipts].slice(0, 30),
      updatedAtIso: collectedAtIso,
    },
    receipt,
  };
}

export function summarizeCryptoMiner(state: CryptoMinerPersistedState): {
  totalBlocks: number;
  pendingBlocks: number;
  collectedBlocks: number;
  pendingByAsset: Record<CryptoAssetSymbol, number>;
  totalPendingUnits: number;
  totalCollectedUnits: number;
  blocksByAsset: Record<CryptoAssetSymbol, number>;
} {
  const pendingByAsset = getPendingRewardsByAsset(state.blocks);
  const blocksByAsset = createInitialVaultBalances();
  let pendingBlocks = 0;
  let collectedBlocks = 0;

  for (const blk of state.blocks) {
    blocksByAsset[blk.asset] += 1;
    if (blk.collected) collectedBlocks += 1;
    else pendingBlocks += 1;
  }

  const totalPendingUnits = Number(
    Object.values(pendingByAsset)
      .reduce((sum, v) => sum + v, 0)
      .toFixed(4)
  );
  const totalCollectedUnits = Number(
    Object.values(state.vaultBalances)
      .reduce((sum, v) => sum + v, 0)
      .toFixed(4)
  );

  return {
    totalBlocks: state.blocks.length,
    pendingBlocks,
    collectedBlocks,
    pendingByAsset,
    totalPendingUnits,
    totalCollectedUnits,
    blocksByAsset,
  };
}

export function filterMinedBlocks(
  blocksDescending: ReadonlyArray<MinedBlockRecord>,
  filter: 'all' | 'pending' | 'collected' | CryptoAssetSymbol,
  searchQuery: string
): MinedBlockRecord[] {
  const q = searchQuery.trim().toLowerCase();
  return blocksDescending.filter((blk) => {
    if (filter === 'pending' && blk.collected) return false;
    if (filter === 'collected' && !blk.collected) return false;
    if (
      (filter === 'APX' || filter === 'SYN' || filter === 'QSH' || filter === 'CPH') &&
      blk.asset !== filter
    ) {
      return false;
    }
    if (!q) return true;
    return (
      blk.id.toLowerCase().includes(q) ||
      blk.asset.toLowerCase().includes(q) ||
      blk.hash.toLowerCase().includes(q) ||
      String(blk.height).includes(q) ||
      String(blk.nonce).includes(q)
    );
  });
}

export function normalizeCryptoMinerState(
  raw?: Partial<CryptoMinerPersistedState> | null
): CryptoMinerPersistedState {
  const defaults = createDefaultCryptoMinerState();
  if (!raw || typeof raw !== 'object') return defaults;
  const asset: CryptoAssetSymbol =
    raw.selectedAsset === 'APX' ||
    raw.selectedAsset === 'SYN' ||
    raw.selectedAsset === 'QSH' ||
    raw.selectedAsset === 'CPH'
      ? raw.selectedAsset
      : defaults.selectedAsset;
  const difficulty =
    typeof raw.difficulty === 'number' && Number.isFinite(raw.difficulty)
      ? Math.max(1, Math.min(5, Math.floor(raw.difficulty)))
      : defaults.difficulty;
  const batchSize =
    typeof raw.batchSize === 'number' && Number.isFinite(raw.batchSize)
      ? Math.max(250, Math.min(20000, Math.floor(raw.batchSize)))
      : defaults.batchSize;

  return {
    selectedAsset: asset,
    difficulty,
    batchSize,
    totalHashesComputed:
      typeof raw.totalHashesComputed === 'number' && Number.isFinite(raw.totalHashesComputed)
        ? Math.max(0, Math.floor(raw.totalHashesComputed))
        : 0,
    walletLabel:
      typeof raw.walletLabel === 'string' && raw.walletLabel.trim()
        ? raw.walletLabel.trim().slice(0, 64)
        : defaults.walletLabel,
    blocks: Array.isArray(raw.blocks) ? raw.blocks : [],
    vaultBalances: {
      APX: Number(raw.vaultBalances?.APX) || 0,
      SYN: Number(raw.vaultBalances?.SYN) || 0,
      QSH: Number(raw.vaultBalances?.QSH) || 0,
      CPH: Number(raw.vaultBalances?.CPH) || 0,
    },
    receipts: Array.isArray(raw.receipts) ? raw.receipts : [],
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.trim()
        ? raw.updatedAtIso
        : defaults.updatedAtIso,
  };
}
