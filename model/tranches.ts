/** All amounts are 18-decimal base units; rates are basis points. */
export const BPS = 10_000n
export const YEAR = 365n * 24n * 60n * 60n
export const order = ['Alpha', 'Prime'] as const
export type Tranche = typeof order[number]
export type Ledger = Record<Tranche, { assets: bigint; shares: bigint }>
const min = (a: bigint, b: bigint) => a < b ? a : b
function nonnegative(...values: bigint[]) {
  if (values.some(value => value < 0n)) throw new Error('Negative accounting input')
}
function rate(value: bigint) {
  nonnegative(value)
  if (value > BPS) throw new Error('Rate exceeds 100%')
}
function validate(ledger: Ledger) {
  for (const t of order) {
    nonnegative(ledger[t].assets, ledger[t].shares)
    if (ledger[t].shares === 0n && ledger[t].assets !== 0n) throw new Error('Assets without holders require cleanup')
  }
}
export function markTranches(input: {
  ledger: Ledger; grossAssets: bigint; unpaidFees: bigint; lossCarryforward: bigint
  elapsedSeconds: bigint; primeRateBps: bigint; feeBps: bigint
}) {
  const { ledger, grossAssets, unpaidFees, elapsedSeconds } = input
  validate(ledger)
  nonnegative(grossAssets, unpaidFees, elapsedSeconds, input.lossCarryforward)
  for (const value of [input.primeRateBps, input.feeBps]) rate(value)
  if (!order.some(t => ledger[t].shares > 0n)) throw new Error('Empty pool requires terminal reconciliation')
  const assets = { Alpha: ledger.Alpha.assets, Prime: ledger.Prime.assets }
  const baseline = order.reduce((sum, t) => sum + assets[t], 0n)
  const effectiveFees = min(grossAssets, unpaidFees)
  const pnl = grossAssets - effectiveFees - baseline
  let lossCarryforward = input.lossCarryforward
  let newFee = 0n
  if (pnl < 0n) {
    let loss = -pnl
    lossCarryforward += loss
    for (const t of order) {
      const absorbed = min(loss, assets[t])
      assets[t] -= absorbed
      loss -= absorbed
    }
  } else {
    const recovered = min(pnl, lossCarryforward)
    lossCarryforward -= recovered
    newFee = (pnl - recovered) * input.feeBps / BPS
    let gain = pnl - newFee
    const target = ledger.Prime.assets * input.primeRateBps * elapsedSeconds / (BPS * YEAR)
    const allocated = ledger.Prime.shares > 0n ? min(gain, target) : 0n
    assets.Prime += allocated
    gain -= allocated
    const junior = order.find(t => ledger[t].shares > 0n)!
    assets[junior] += gain
  }
  return { assets, pnl, newFee, unpaidFees: effectiveFees + newFee,
    waivedFees: unpaidFees - effectiveFees, lossCarryforward,
    preFlowNet: grossAssets - effectiveFees - newFee }
}
export function mintShares(deposit: bigint, assets: bigint, shares: bigint) {
  nonnegative(deposit, assets, shares)
  if (assets === 0n && shares === 0n) return deposit
  if (assets === 0n || shares === 0n) throw new Error('Tranche cannot accept deposits')
  const minted = deposit * shares / assets
  if (deposit > 0n && minted === 0n) throw new Error('Deposit rounds to zero shares')
  return minted
}
export function redeemShares(burn: bigint, assets: bigint, shares: bigint) {
  nonnegative(burn, assets, shares)
  if (burn > shares) throw new Error('Burn exceeds supply')
  if (shares === 0n) {
    if (assets !== 0n) throw new Error('Assets without holders require cleanup')
    return 0n
  }
  return burn * assets / shares
}

/** Phase 1: Continuous index-based 2-tranche model with dynamic utilization curve and hurdle fee. */
export const DEFAULT_MIN_MARK_INTERVAL = 60n
export type RateCurve = {
  baseRateBps: bigint
  slope1Bps: bigint
  slope2Bps: bigint
  kinkBps: bigint
}
export const defaultCurve: RateCurve = {
  baseRateBps: 300n,
  slope1Bps: 100n,
  slope2Bps: 600n,
  kinkBps: 5000n,
}

export function dynamicPrimeRateBps(
  alphaAssets: bigint,
  primeAssets: bigint,
  curve: RateCurve = defaultCurve,
) {
  nonnegative(alphaAssets, primeAssets)
  for (const v of [curve.baseRateBps, curve.slope1Bps, curve.slope2Bps, curve.kinkBps]) rate(v)
  if (curve.kinkBps === 0n || curve.kinkBps >= BPS) throw new Error('Kink must be strictly between 0 and 100%')
  const total = alphaAssets + primeAssets
  if (total === 0n) return curve.baseRateBps
  const u = primeAssets * BPS / total
  const raw = u <= curve.kinkBps
    ? curve.baseRateBps + u * curve.slope1Bps / curve.kinkBps
    : curve.baseRateBps + curve.slope1Bps + (u - curve.kinkBps) * curve.slope2Bps / (BPS - curve.kinkBps)
  return raw > BPS ? BPS : raw
}

export function markTranchesContinuous(input: {
  ledger: Ledger; grossAssets: bigint; unpaidFees: bigint; lossCarryforward: bigint
  elapsedSeconds: bigint; feeBps: bigint
  curve?: RateCurve; minMarkInterval?: bigint
}) {
  const { ledger, grossAssets, unpaidFees, elapsedSeconds } = input
  const minInterval = input.minMarkInterval ?? DEFAULT_MIN_MARK_INTERVAL
  const curve = input.curve ?? defaultCurve
  validate(ledger)
  nonnegative(grossAssets, unpaidFees, elapsedSeconds, input.lossCarryforward, minInterval)
  rate(input.feeBps)
  if (!order.some(t => ledger[t].shares > 0n)) throw new Error('Empty pool requires terminal reconciliation')

  const primeRateBps = dynamicPrimeRateBps(ledger.Alpha.assets, ledger.Prime.assets, curve)
  const assets = { Alpha: ledger.Alpha.assets, Prime: ledger.Prime.assets }

  // Skip dust-interval marks so short elapsed times accumulate instead of truncating Prime yield to 0.
  if (elapsedSeconds < minInterval) {
    const baseline = assets.Alpha + assets.Prime
    return {
      marked: false,
      assets,
      primeRateBps,
      pnl: 0n,
      newFee: 0n,
      unpaidFees,
      waivedFees: 0n,
      lossCarryforward: input.lossCarryforward,
      preFlowNet: baseline,
    }
  }

  const baseline = assets.Alpha + assets.Prime
  const effectiveFees = min(grossAssets, unpaidFees)
  const pnl = grossAssets - effectiveFees - baseline
  let lossCarryforward = input.lossCarryforward
  let newFee = 0n

  if (pnl < 0n) {
    let loss = -pnl
    lossCarryforward += loss
    for (const t of order) {
      const absorbed = min(loss, assets[t])
      assets[t] -= absorbed
      loss -= absorbed
    }
  } else {
    const recovered = min(pnl, lossCarryforward)
    lossCarryforward -= recovered
    const target = ledger.Prime.assets * primeRateBps * elapsedSeconds / (BPS * YEAR)
    const primeGain = ledger.Prime.shares > 0n ? min(pnl, target) : 0n
    assets.Prime += primeGain
    const excess = pnl > recovered + primeGain ? pnl - recovered - primeGain : 0n
    newFee = excess * input.feeBps / BPS
    const junior = order.find(t => ledger[t].shares > 0n)!
    assets[junior] += pnl - primeGain - newFee
  }

  return {
    marked: true,
    assets,
    primeRateBps,
    pnl,
    newFee,
    unpaidFees: effectiveFees + newFee,
    waivedFees: unpaidFees - effectiveFees,
    lossCarryforward,
    preFlowNet: grossAssets - effectiveFees - newFee,
  }
}
