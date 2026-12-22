import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markTranches, mintShares, redeemShares, YEAR, type Ledger } from './tranches'
const unit = 10n ** 18n
const ledger: Ledger = {
  Alpha: { assets: 15_000n * unit, shares: 15_000n * unit },
  Core: { assets: 45_000n * unit, shares: 45_000n * unit },
  Prime: { assets: 40_000n * unit, shares: 40_000n * unit },
}
const defaults = { ledger, grossAssets: 104_000n * unit, unpaidFees: 0n,
  lossCarryforward: 0n, elapsedSeconds: YEAR, primeRateBps: 400n, coreRateBps: 600n, feeBps: 1000n }
test('annual gain: 103,600 net and 400 fee; Prime then Core targets', () => {
  const result = markTranches(defaults)
  assert.equal(result.newFee, 400n * unit)
  assert.equal(result.preFlowNet, 103_600n * unit)
  assert.deepEqual(result.assets, { Prime: 41_600n * unit, Core: 47_000n * unit, Alpha: 15_000n * unit })
  assert.equal(ledger.Prime.assets, 40_000n * unit)
})
test('18,000 loss consumes Alpha then Core; recovery is fee free', () => {
  const loss = markTranches({ ...defaults, grossAssets: 82_000n * unit })
  assert.deepEqual(loss.assets, { Alpha: 0n, Core: 42_000n * unit, Prime: 40_000n * unit })
  assert.equal(loss.lossCarryforward, 18_000n * unit)
  const nextLedger = Object.fromEntries(Object.entries(ledger).map(([t, v]) => [t, { ...v, assets: loss.assets[t as keyof Ledger] }])) as Ledger
  const recovery = markTranches({ ...defaults, ledger: nextLedger, grossAssets: 102_000n * unit, lossCarryforward: loss.lossCarryforward })
  assert.equal(recovery.newFee, 200n * unit)
  assert.equal(recovery.lossCarryforward, 0n)
})
test('waives insolvent unpaid fees and preserves exact conservation', () => {
  for (const grossAssets of [0n, 1n, 80_000n * unit, 110_000n * unit]) {
    const result = markTranches({ ...defaults, grossAssets, unpaidFees: 2n * unit })
    assert.equal(Object.values(result.assets).reduce((a, b) => a + b), result.preFlowNet)
    assert.equal(result.preFlowNet + result.unpaidFees, grossAssets)
    assert.equal(result.waivedFees, grossAssets < 2n * unit ? 2n * unit - grossAssets : 0n)
  }
})
test('residual goes to most junior live tranche and targets prorate', () => {
  const result = markTranches({ ...defaults, ledger: { ...ledger, Alpha: { assets: 0n, shares: 0n } }, grossAssets: 89_000n * unit, elapsedSeconds: YEAR / 2n })
  assert.deepEqual(result.assets, { Alpha: 0n, Prime: 40_800n * unit, Core: 47_800n * unit })
})
test('pricing uses floor division and rejects zero NAV dilution and invalid input', () => {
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
