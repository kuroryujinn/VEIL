import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  markTranches, markTranchesContinuous, dynamicPrimeRateBps, defaultCurve,
  DEFAULT_MIN_MARK_INTERVAL, mintShares, redeemShares, YEAR, order, type Ledger,
} from './tranches'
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

test('dynamicPrimeRateBps follows kinked utilization curve', () => {
  assert.equal(dynamicPrimeRateBps(0n, 0n), defaultCurve.baseRateBps)
  assert.equal(dynamicPrimeRateBps(100n * unit, 0n), 300n)
  assert.equal(dynamicPrimeRateBps(75n * unit, 25n * unit), 350n)
  assert.equal(dynamicPrimeRateBps(50n * unit, 50n * unit), 400n)
  assert.equal(dynamicPrimeRateBps(25n * unit, 75n * unit), 700n)
  assert.equal(dynamicPrimeRateBps(0n, 100n * unit), 1000n)
  assert.throws(() => dynamicPrimeRateBps(50n * unit, 50n * unit, { ...defaultCurve, kinkBps: 0n }))
  assert.throws(() => dynamicPrimeRateBps(50n * unit, 50n * unit, { ...defaultCurve, kinkBps: 10_000n }))
})

test('markTranchesContinuous enforces minMarkInterval to avoid dust truncation', () => {
  assert.equal(DEFAULT_MIN_MARK_INTERVAL, 60n)
  const skipped = markTranchesContinuous({ ...defaults, elapsedSeconds: 59n })
  assert.equal(skipped.marked, false)
  assert.equal(skipped.pnl, 0n)
  assert.equal(skipped.newFee, 0n)
  assert.deepEqual(skipped.assets, { Alpha: 60_000n * unit, Prime: 40_000n * unit })
  const executed = markTranchesContinuous({ ...defaults, elapsedSeconds: 60n })
  assert.equal(executed.marked, true)
  assert.ok(executed.assets.Prime > 40_000n * unit)
})

test('markTranchesContinuous charges hurdle fee only on excess above recovery and Prime target', () => {
  // 60k Alpha / 40k Prime => u = 40% => rate = 300 + (4000 * 100 / 5000) = 380 bps
  // Annual Prime target = 40,000 * 3.8% = 1,520
  const r = markTranchesContinuous({
    ledger, grossAssets: 104_000n * unit, unpaidFees: 0n, lossCarryforward: 0n,
    elapsedSeconds: YEAR, feeBps: 1000n,
  })
  assert.equal(r.marked, true)
  assert.equal(r.primeRateBps, 380n)
  assert.equal(r.assets.Prime, 41_520n * unit)
  // Excess = 4,000 - 1,520 = 2,480; Fee = 10% = 248
  assert.equal(r.newFee, 248n * unit)
  assert.equal(r.assets.Alpha, 62_232n * unit)
  assert.equal(r.assets.Alpha + r.assets.Prime + r.unpaidFees, 104_000n * unit)

  // Recovery case: PnL <= LCF + Prime target => 0 fee
  const lossLedger: Ledger = { Alpha: { assets: 58_000n * unit, shares: 60_000n * unit }, Prime: ledger.Prime }
  const rec = markTranchesContinuous({
    ledger: lossLedger, grossAssets: 101_000n * unit, unpaidFees: 0n, lossCarryforward: 2_000n * unit,
    elapsedSeconds: YEAR, feeBps: 1000n,
  })
  assert.equal(rec.lossCarryforward, 0n)
  assert.equal(rec.newFee, 0n)
  assert.equal(rec.assets.Alpha + rec.assets.Prime + rec.unpaidFees, 101_000n * unit)
})

test('markTranchesContinuous conserves value across 7-day mixed P&L', () => {
  const DAY = 86_400n
  let cur: Ledger = {
    Alpha: { assets: 50_000n * unit, shares: 50_000n * unit },
    Prime: { assets: 50_000n * unit, shares: 50_000n * unit },
  }
  let unpaidFees = 0n
  let lcf = 0n
  const deltas = [1_000n, 10n, -500n, 300n, 400n, 1_200n, -60_000n].map(x => x * unit)
  for (const delta of deltas) {
    const gross = cur.Alpha.assets + cur.Prime.assets + unpaidFees + delta
    const m = markTranchesContinuous({
      ledger: cur, grossAssets: gross, unpaidFees, lossCarryforward: lcf,
      elapsedSeconds: DAY, feeBps: 1000n,
    })
    assert.equal(m.marked, true)
    assert.equal(m.assets.Alpha + m.assets.Prime + m.unpaidFees, gross)
    cur = {
      Alpha: { assets: m.assets.Alpha, shares: cur.Alpha.shares },
      Prime: { assets: m.assets.Prime, shares: cur.Prime.shares },
    }
    unpaidFees = m.unpaidFees
    lcf = m.lossCarryforward
  }
  assert.equal(cur.Alpha.assets, 0n)
  assert.ok(cur.Prime.assets < 50_000n * unit)
})
