import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markTranches, mintShares, redeemShares, YEAR, order, type Ledger } from './tranches'
const unit = 10n ** 18n
const ledger: Ledger = {
  Alpha: { assets: 60_000n * unit, shares: 60_000n * unit },
  Prime: { assets: 40_000n * unit, shares: 40_000n * unit },
}
const defaults = { ledger, grossAssets: 104_000n * unit, unpaidFees: 0n,
  lossCarryforward: 0n, elapsedSeconds: YEAR, primeRateBps: 400n, feeBps: 1000n }
test('exactly two tranches: legacy 4% Prime target first, Alpha receives the remainder', () => {
  assert.deepEqual(order, ['Alpha', 'Prime'])
  const result = markTranches(defaults)
  assert.equal(result.newFee, 400n * unit)
  assert.equal(result.preFlowNet, 103_600n * unit)
  assert.deepEqual(result.assets, { Prime: 41_600n * unit, Alpha: 62_000n * unit })
  assert.equal(ledger.Prime.assets, 40_000n * unit)
})
test('18,000 loss hits only Alpha; losses beyond Alpha then hit Prime', () => {
  const loss = markTranches({ ...defaults, grossAssets: 82_000n * unit })
  assert.deepEqual(loss.assets, { Alpha: 42_000n * unit, Prime: 40_000n * unit })
  assert.equal(loss.lossCarryforward, 18_000n * unit)
  assert.deepEqual(markTranches({ ...defaults, grossAssets: 30_000n * unit }).assets,
    { Alpha: 0n, Prime: 30_000n * unit })
})
test('recovered losses are fee free; fees apply only to profits beyond recovery', () => {
  const nextLedger: Ledger = { Alpha: { ...ledger.Alpha, assets: 42_000n * unit }, Prime: ledger.Prime }
  const recovery = { ...defaults, ledger: nextLedger, lossCarryforward: 18_000n * unit }
  assert.equal(markTranches({ ...recovery, grossAssets: 100_000n * unit }).newFee, 0n)
  const excess = markTranches({ ...recovery, grossAssets: 102_000n * unit })
  assert.equal(excess.newFee, 200n * unit)
  assert.equal(excess.lossCarryforward, 0n)
})
test('Prime APR is a target, not a debt: insufficient income and no profit do not pay a guarantee', () => {
  const small = markTranches({ ...defaults, grossAssets: 100_100n * unit })
  assert.deepEqual(small.assets, { Alpha: 60_000n * unit, Prime: 40_090n * unit })
  assert.deepEqual(markTranches({ ...defaults, grossAssets: 100_000n * unit }).assets,
    { Alpha: 60_000n * unit, Prime: 40_000n * unit })
})
test('waives insolvent unpaid fees and preserves exact conservation', () => {
  for (const grossAssets of [0n, 1n, 80_000n * unit, 110_000n * unit]) {
    const result = markTranches({ ...defaults, grossAssets, unpaidFees: 2n * unit })
    assert.equal(Object.values(result.assets).reduce((a, b) => a + b), result.preFlowNet)
    assert.equal(result.preFlowNet + result.unpaidFees, grossAssets)
    assert.equal(result.waivedFees, grossAssets < 2n * unit ? 2n * unit - grossAssets : 0n)
  }
})
test('a sole live Prime receives residual; targets prorate when Alpha is live', () => {
  const result = markTranches({ ...defaults, ledger: { ...ledger, Alpha: { assets: 0n, shares: 0n } }, grossAssets: 44_000n * unit, elapsedSeconds: YEAR / 2n })
  assert.deepEqual(result.assets, { Alpha: 0n, Prime: 43_600n * unit })
  assert.deepEqual(markTranches({ ...defaults, elapsedSeconds: YEAR / 2n }).assets,
    { Alpha: 62_800n * unit, Prime: 40_800n * unit })
})
test('pricing floors, rejects zero NAV dilution, overflow-free bigint and invalid inputs', () => {
  assert.equal(mintShares(10n, 0n, 0n), 10n)
  assert.equal(mintShares(10n, 3n, 2n), 6n)
  assert.equal(redeemShares(2n, 10n, 3n), 6n)
  assert.equal(redeemShares(3n, 10n, 3n), 10n)
  assert.throws(() => mintShares(10n, 0n, 1n))
  assert.throws(() => mintShares(1n, 10n, 1n))
  assert.throws(() => redeemShares(4n, 10n, 3n))
  assert.throws(() => markTranches({ ...defaults, feeBps: 10_001n }))
  assert.throws(() => markTranches({ ...defaults, grossAssets: -1n }))
})
