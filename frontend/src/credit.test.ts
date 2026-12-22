import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, compute, fixture, lenderPosition, payoff, recover, submitOffer } from './credit'

test('matches 100 units across three lenders and settles the borrower aggregate', () => {
  const matched = compute(advance(fixture(false), 'Allocating'))
  assert.equal(matched.status, 'Awaiting acceptance')
  assert.deepEqual(matched.allocations, { 'Lender A': 40, 'Lender B': 50, 'Lender C': 10 })
  assert.equal(matched.rate, 456)
  assert.equal(payoff(matched), 104.56)
  const funding = advance(matched, 'Funding')
  const funded = advance(funding, 'Active')
  const overdue = advance(funded, 'Overdue')
  const repaid = advance(overdue, 'Repaid')
  assert.equal(lenderPosition(repaid, 'Lender B').claim, 52.4)
  const claimed = recover(repaid, 'Lender B')
  assert.equal(lenderPosition(claimed, 'Lender B').claim, 0)
  assert.throws(() => recover(claimed, 'Lender B'))
})

test('settles zero and allows refunds when only 95 of 100 units qualify', () => {
  const failed = compute(advance(fixture(true), 'Allocating'))
  assert.equal(failed.status, 'Failed')
  assert.deepEqual(failed.allocations, {})
  assert.equal(lenderPosition(failed, 'Lender C').claim, 5)
  assert.equal(lenderPosition(recover(failed, 'Lender C'), 'Lender C').claim, 0)
})

test('an unused escrow withdrawal leaves a later repayment claim intact', () => {
  const open = submitOffer(fixture(false), 'Lender A', { capacity: 45, rate: 410, exposure: 40, maxTerm: 45 })
  const accepted = advance(compute(advance(open, 'Allocating')), 'Funding')
  const funded = advance(accepted, 'Active')
  assert.equal(lenderPosition(funded, 'Lender A').claim, 5)
  const repaid = advance(recover(funded, 'Lender A'), 'Repaid')
  assert.equal(lenderPosition(repaid, 'Lender A').claim, 41.64)
})

test('checks maturity, exposure and aggregate maximum cost before matching', () => {
  const open = fixture(false)
  const costLimit = { ...open, invoice: { ...open.invoice, maxRate: 455 } }
  assert.equal(compute(advance(costLimit, 'Allocating')).status, 'Failed')
  const shortMaturity = submitOffer(open, 'Lender B', { capacity: 50, rate: 480, exposure: 50, maxTerm: 10 })
  assert.equal(compute(advance(shortMaturity, 'Allocating')).status, 'Failed')
  const lowExposure = submitOffer(open, 'Lender C', { capacity: 10, rate: 520, exposure: 9, maxTerm: 45 })
  assert.equal(compute(advance(lowExposure, 'Allocating')).status, 'Failed')
})

test('expiry releases each offer and rejects later settlement', () => {
  const expired = advance(fixture(false), 'Expired')
  assert.equal(lenderPosition(expired, 'Lender A').claim, 40)
  assert.throws(() => advance(expired, 'Funding'))
})
