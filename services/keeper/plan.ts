import type { Address, Hex } from 'viem'

export type Batch = {
  address: Address
  id: bigint
  stage: number
  pending: bigint
  dispatchedIn: bigint
  submittedIn: bigint
  deadline: bigint
  unwrapRequest: Hex
}

export type Action =
  | { kind: 'dispatch' | 'submit'; redeem: boolean }
  | { kind: 'prove'; batch: Batch }
  | { kind: 'settle'; batch: Batch }
  | { kind: 'cancelExpired'; redeem: boolean; id: bigint }
  | { kind: 'beginClose' | 'advanceClose' }

export function nextAction(state: {
  phase: number
  epoch: bigint
  timestamp: bigint
  dispatchAt: bigint
  markAt: bigint
  directions: readonly (readonly [Batch, Batch])[]
}): Action | undefined {
  if (state.phase !== 0) return { kind: 'advanceClose' }
  for (const pair of state.directions) {
    for (const batch of pair) {
      if (batch.stage === 3 && batch.submittedIn < state.epoch) return { kind: 'settle', batch }
      if (batch.stage === 1) return { kind: 'prove', batch }
    }
  }

  if (
    state.timestamp >= state.markAt &&
    state.directions.every(pair => pair.every(batch =>
      batch.dispatchedIn === state.epoch && (batch.stage === 3 || batch.stage === 4),
    ))
  ) return { kind: 'beginClose' }

  const isExpired = (batch: Batch) =>
    (batch.stage === 2 || (batch.stage === 3 && batch.submittedIn === state.epoch)) &&
    state.timestamp >= batch.deadline
  for (const [direction, pair] of state.directions.entries()) {
    if (pair[0].id === pair[1].id && pair.some(isExpired) &&
        pair.every(batch => batch.stage === 4 || isExpired(batch))) {
      return { kind: 'cancelExpired', redeem: direction === 1, id: pair[0].id }
    }
  }
  for (const [direction, pair] of state.directions.entries()) {
    const redeem = direction === 1
    if (
      state.timestamp >= state.dispatchAt &&
      pair.every(batch => batch.pending === 0n && batch.dispatchedIn < state.epoch)
    ) return { kind: 'dispatch', redeem }
    if (pair.some(batch => batch.stage === 2) && pair.every(batch => batch.stage === 2 || batch.stage === 4)) {
      return { kind: 'submit', redeem }
    }
  }

}
