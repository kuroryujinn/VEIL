import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { settleEpoch, markTranches, pilot, YEAR, SCALE_F, order, type Amounts, type Ledger } from './reference'
const amounts = (Alpha = 0n, Prime = 0n): Amounts => ({ Alpha, Prime })
const sum = (a: Amounts) => Object.values(a).reduce((a, b) => a + b, 0n)
const ledger: Ledger = { Alpha: { assets: 60000n, shares: 60000n }, Prime: { assets: 40000n, shares: 40000n } }
const deposits = () => ({ Alpha: { amount: 0n, minShares: 0n }, Prime: { amount: 0n, minShares: 0n } })
const base = () => ({ ledger, idleCash: 100000n, unpaidFees: 0n, coverage: pilot, redeems: amounts(), deposits: deposits() })
const mark = { ledger, grossAssets: 104000n, unpaidFees: 0n, lossCarryforward: 0n, elapsedSeconds: YEAR, ...pilot }
test('two-tranche decimal-string legacy fixture and pilot remain independent', () => {
  const f = JSON.parse(readFileSync(new URL('./fixtures/settlement.json', import.meta.url), 'utf8'))
  const legacy = markTranches({ ...mark, primeRateBps: BigInt(f.legacyAnnual.primeRateBps) })
  assert.equal(legacy.preFlowNet, BigInt(f.legacyAnnual.net)); assert.equal(legacy.newFee, BigInt(f.legacyAnnual.newFee))
  assert.deepEqual(markTranches(mark).assets, amounts(62140n, 41460n))
  assert.equal(pilot.minAlphaWeightBps, 5000n)
})
test('cash-only common fill is 600,000,000; pending deposits cannot finance exits', () => {
  const f = JSON.parse(readFileSync(new URL('./fixtures/settlement.json', import.meta.url), 'utf8')).cashLimited
  const r = settleEpoch({ ...base(), idleCash: BigInt(f.idleCash), redeems: amounts(...f.redeems.map(BigInt) as [bigint, bigint]) })
  assert.equal(r.fillFraction, BigInt(f.fillFraction)); assert.equal(sum(r.payouts), BigInt(f.payout))
  const d = deposits(); d.Alpha.amount = 20000n
  assert.equal(settleEpoch({ ...base(), idleCash: 0n, redeems: amounts(12000n), deposits: d }).fillFraction, 0n)
})
test('reserves fees and conserves actual burns plus unfilled deliveries', () => {
  const r = settleEpoch({ ...base(), idleCash: 12000n, unpaidFees: 2000n, redeems: amounts(12000n, 8000n) })
  assert.equal(r.fillFraction, 500000000n); assert.equal(sum(r.payouts), 10000n)
  assert.deepEqual(r.unfilled, amounts(6000n, 4000n))
})
test('50% Alpha cushion restricts withdrawals; recovery preserves exact breached ratios', () => {
  const r = settleEpoch({ ...base(), redeems: amounts(60000n) })
  assert.ok(r.assets.Alpha * 10000n >= r.nextBaseline * 5000n); assert.ok(r.fillFraction < SCALE_F)
  const breached = { ...ledger, Alpha: { assets: 1000n, shares: 1000n } }
  const d = deposits(); d.Alpha.amount = 10000n
  const recovery = settleEpoch({ ...base(), ledger: breached, recovery: true, deposits: d, redeems: amounts(1000n) })
  assert.equal(recovery.fillFraction, 0n); assert.equal(recovery.refunded.Alpha, 10000n)
  assert.equal(settleEpoch({ ...base(), ledger: breached, recovery: true, redeems: amounts(0n, 1000n) }).payouts.Prime, 1000n)
})
test('ordered admission, absolute minimum and terminal custody', () => {
  const d = deposits(); d.Alpha = { amount: 10n, minShares: 11n }
  assert.equal(settleEpoch({ ...base(), deposits: d }).refunded.Alpha, 10n)
  const emptyLedger: Ledger = { Alpha: { assets: 0n, shares: 0n }, Prime: { assets: 0n, shares: 0n } }
  const seed = deposits(); for (const t of order) seed[t].amount = ledger[t].assets
  assert.deepEqual(settleEpoch({ ...base(), ledger: emptyLedger, deposits: seed }).accepted, amounts(60000n, 40000n))
  const all = settleEpoch({ ...base(), redeems: amounts(60000n, 40000n), deposits: seed })
  assert.equal(all.nextBaseline, 0n); assert.deepEqual(all.refunded, amounts(60000n, 40000n))
})
test('zero NAV preserves shares; invalid aggregate and orphan assets reject', () => {
  const r = settleEpoch({ ...base(), ledger: { ...ledger, Alpha: { assets: 0n, shares: 15n } }, redeems: amounts(15n) })
  assert.equal(r.burned.Alpha, 0n); assert.equal(r.unfilled.Alpha, 15n)
  assert.throws(() => settleEpoch({ ...base(), redeems: amounts(-1n) }))
  assert.throws(() => settleEpoch({ ...base(), redeems: amounts(60001n) }))
  assert.throws(() => settleEpoch({ ...base(), coverage: { minAlphaWeightBps: 10001n } }))
  assert.throws(() => settleEpoch({ ...base(), ledger: { ...ledger, Alpha: { assets: 1n, shares: 0n } } }))
})
test('asymmetric rounding retries half once before zero', () => {
  const l: Ledger = { Alpha: { assets: 2n, shares: 2n }, Prime: { assets: 2n, shares: 1n } }
  const r = settleEpoch({ ...base(), ledger: l, idleCash: 2n, redeems: amounts(2n, 1n) })
  assert.equal(r.fillFraction, 250000000n); assert.equal(sum(r.payouts), 0n)
})
test('small-integer enumeration conserves assets/shares and cash under rounding', () => {
  for (let a = 1n; a <= 8n; a++) for (let p = 1n; p <= 8n; p++) for (let cash = 0n; cash <= 8n; cash++) {
    const l: Ledger = { Alpha: { assets: a, shares: a + 1n }, Prime: { assets: p, shares: p + 2n } }
    const r = settleEpoch({ ...base(), ledger: l, idleCash: cash, coverage: { minAlphaWeightBps: 0n }, redeems: amounts(a, p) })
    assert.ok(r.fillFraction >= 0n && r.fillFraction <= SCALE_F); assert.ok(sum(r.payouts) + sum(r.swept) <= cash)
    assert.equal(sum(r.assets), r.nextBaseline); assert.equal(sum(r.assets) + sum(r.payouts) + sum(r.swept), a + p)
    for (const t of order) {
      assert.equal(r.unfilled[t] + r.burned[t], amounts(a, p)[t]); assert.equal(r.supply[t] + r.burned[t], l[t].shares)
      assert.ok(r.assets[t] >= 0n)
    }
  }
})
test('50% coverage survives asymmetric burn rounding across small ledgers', () => {
  for (let a = 1n; a <= 8n; a++) for (let p = 1n; p <= a; p++) for (const cash of [0n, 1n, 3n, 10n]) {
    const l: Ledger = { Alpha: { assets: a, shares: a + 2n }, Prime: { assets: p, shares: p + 3n } }
    const r = settleEpoch({ ...base(), ledger: l, idleCash: cash, redeems: amounts(a + 2n, p + 2n) })
    assert.ok(r.assets.Alpha * 10000n >= r.nextBaseline * 5000n); assert.ok(sum(r.payouts) <= cash)
  }
})
