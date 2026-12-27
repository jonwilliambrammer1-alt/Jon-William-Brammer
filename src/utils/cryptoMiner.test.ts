import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRYPTO_MINER_BOUND_LINE,
  CRYPTO_MINER_GENESIS_HASH,
  calculateBlockReward,
  collectPendingRewards,
  createDefaultCryptoMinerState,
  filterMinedBlocks,
  meetsDifficulty,
  mineNonceBatch,
  sha256HexSync,
  summarizeCryptoMiner,
  verifyMinedChain,
  type MinedBlockRecord,
} from './cryptoMinerCore';

test('sha256HexSync matches standard FIPS 180-4 test vectors', () => {
  assert.equal(
    sha256HexSync(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    sha256HexSync('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  assert.equal(
    sha256HexSync('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
  );
});

test('mineNonceBatch discovers valid proof-of-work nonces and verifyMinedChain detects tampering', () => {
  const ts1 = '2026-12-22T04:00:00.000Z';
  const m1 = mineNonceBatch({
    height: 1,
    asset: 'APX',
    difficulty: 2,
    prevHash: CRYPTO_MINER_GENESIS_HASH,
    boundLine: CRYPTO_MINER_BOUND_LINE,
    minedAtIso: ts1,
    startNonce: 0,
    batchSize: 50000,
  });
  assert.equal(m1.found, true);
  assert.equal(meetsDifficulty(m1.hash, 2), true);

  const block1: MinedBlockRecord = {
    id: 'BLK-0001',
    height: 1,
    asset: 'APX',
    difficulty: 2,
    nonce: m1.nonce,
    prevHash: CRYPTO_MINER_GENESIS_HASH,
    hash: m1.hash,
    reward: calculateBlockReward('APX', 2),
    hashesTried: m1.hashesTried,
    durationMs: 12,
    collected: false,
    collectedAtIso: null,
    minedAtIso: ts1,
    boundLine: CRYPTO_MINER_BOUND_LINE,
  };

  const ts2 = '2026-12-22T04:00:05.000Z';
  const m2 = mineNonceBatch({
    height: 2,
    asset: 'QSH',
    difficulty: 2,
    prevHash: block1.hash,
    boundLine: CRYPTO_MINER_BOUND_LINE,
    minedAtIso: ts2,
    startNonce: 0,
    batchSize: 50000,
  });
  assert.equal(m2.found, true);

  const block2: MinedBlockRecord = {
    id: 'BLK-0002',
    height: 2,
    asset: 'QSH',
    difficulty: 2,
    nonce: m2.nonce,
    prevHash: block1.hash,
    hash: m2.hash,
    reward: calculateBlockReward('QSH', 2),
    hashesTried: m2.hashesTried,
    durationMs: 15,
    collected: false,
    collectedAtIso: null,
    minedAtIso: ts2,
    boundLine: CRYPTO_MINER_BOUND_LINE,
  };

  const validAudit = verifyMinedChain([block1, block2]);
  assert.equal(validAudit.valid, true);
  assert.equal(validAudit.checkedCount, 2);
  assert.equal(validAudit.tipHash, block2.hash);

  const tamperedAudit = verifyMinedChain([{ ...block1, nonce: block1.nonce + 1 }, block2]);
  assert.equal(tamperedAudit.valid, false);
  assert.equal(tamperedAudit.brokenAtHeight, 1);
});

test('collectPendingRewards moves pending rewards to vault balances and updates filters and summaries', () => {
  const base = createDefaultCryptoMinerState();
  const b1: MinedBlockRecord = {
    id: 'BLK-0001',
    height: 1,
    asset: 'APX',
    difficulty: 1,
    nonce: 42,
    prevHash: CRYPTO_MINER_GENESIS_HASH,
    hash: '0' + 'a'.repeat(63),
    reward: 2.5,
    hashesTried: 43,
    durationMs: 4,
    collected: false,
    collectedAtIso: null,
    minedAtIso: '2026-12-22T04:00:00.000Z',
    boundLine: CRYPTO_MINER_BOUND_LINE,
  };
  const b2: MinedBlockRecord = {
    id: 'BLK-0002',
    height: 2,
    asset: 'SYN',
    difficulty: 2,
    nonce: 99,
    prevHash: b1.hash,
    hash: '00' + 'b'.repeat(62),
    reward: calculateBlockReward('SYN', 2),
    hashesTried: 100,
    durationMs: 8,
    collected: false,
    collectedAtIso: null,
    minedAtIso: '2026-12-22T04:00:02.000Z',
    boundLine: CRYPTO_MINER_BOUND_LINE,
  };

  const stateWithPending = { ...base, blocks: [b1, b2] };
  const preSummary = summarizeCryptoMiner(stateWithPending);
  assert.equal(preSummary.pendingBlocks, 2);
  assert.equal(preSummary.collectedBlocks, 0);
  assert.equal(preSummary.pendingByAsset.APX, 2.5);
  assert.equal(preSummary.pendingByAsset.SYN, 9.9);
  assert.equal(filterMinedBlocks([b2, b1], 'pending', '').length, 2);
  assert.equal(filterMinedBlocks([b2, b1], 'APX', '').length, 1);

  const { nextState, receipt } = collectPendingRewards(stateWithPending, 'Morning sweep');
  assert.ok(receipt);
  assert.equal(receipt.blocksCollected, 2);
  assert.equal(nextState.vaultBalances.APX, 2.5);
  assert.equal(nextState.vaultBalances.SYN, 9.9);

  const postSummary = summarizeCryptoMiner(nextState);
  assert.equal(postSummary.pendingBlocks, 0);
  assert.equal(postSummary.collectedBlocks, 2);
  assert.equal(postSummary.totalCollectedUnits, 12.4);

  // Collecting again when empty returns null receipt
  const second = collectPendingRewards(nextState);
  assert.equal(second.receipt, null);
});
