import assert from 'node:assert/strict'
import test from 'node:test'
import { nextAction } from './plan.ts'
import type { Batch } from './plan.ts'

const base: Batch = {
  address: '0x0000000000000000000000000000000000000001',
  id: 1n, stage: 0, pending: 0n, dispatchedIn: 1n, submittedIn: 0n, deadline: 120n, unwrapRequest: '0x00',
}
const clock = { phase: 0, epoch: 2n, timestamp: 80n, dispatchAt: 60n, markAt: 90n }

test('resumes an unwind and settles previously funded batches before dispatch', () => {
  const funded = { ...base, stage: 3, pending: 1n, submittedIn: 1n }
  const directions = [[funded, base], [base, base]] as const
  assert.deepEqual(nextAction({ ...clock, phase: 3, directions }), { kind: 'advanceClose' })
  assert.deepEqual(nextAction({ ...clock, directions }), { kind: 'settle', batch: funded })
})

test('cancels an expired pair in order and never cancels a funded prior epoch', () => {
  const ready = { ...base, stage: 2, pending: 1n, deadline: 80n }
  const decoy = { ...base, stage: 4 }
  assert.deepEqual(nextAction({ ...clock, directions: [[ready, decoy], [decoy, decoy]] }), {
    kind: 'cancelExpired', redeem: false, id: 1n,
  })
  const submitted = { ...ready, stage: 3, submittedIn: 2n }
  const later = { ...submitted, deadline: 90n }
  const current = { ...decoy, dispatchedIn: 2n }
  assert.equal(nextAction({ ...clock, directions: [[submitted, later], [current, current]] }), undefined)
  const funded = { ...submitted, submittedIn: 1n }
  assert.deepEqual(nextAction({ ...clock, directions: [[funded, decoy], [decoy, decoy]] }), {
    kind: 'settle', batch: funded,
  })
  assert.deepEqual(nextAction({
    ...clock, timestamp: 90n, directions: [[{ ...submitted, dispatchedIn: 2n }, current], [current, current]],
  }), { kind: 'beginClose' })
})

test('requires both proofs and waits for a current NAV mark before closing', () => {
  const unwrapping = { ...base, stage: 1, pending: 1n, dispatchedIn: 2n }
  const ready = { ...unwrapping, stage: 2 }
  const decoy = { ...ready, stage: 4, pending: 0n }
  const submitted = { ...ready, stage: 3, submittedIn: 2n }
  assert.deepEqual(nextAction({ ...clock, directions: [[unwrapping, decoy], [base, base]] }), {
    kind: 'prove', batch: unwrapping,
  })
  assert.deepEqual(nextAction({ ...clock, directions: [[ready, decoy], [base, base]] }), { kind: 'submit', redeem: false })
  const directions = [[submitted, decoy], [decoy, decoy]] as const
  assert.equal(nextAction({ ...clock, directions }), undefined)
  assert.deepEqual(nextAction({ ...clock, timestamp: 90n, directions }), { kind: 'beginClose' })
})
