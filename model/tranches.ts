/** All amounts are 18-decimal base units; rates are basis points. */
export const BPS = 10_000n
export const YEAR = 365n * 24n * 60n * 60n
export const order = ['Alpha', 'Core', 'Prime'] as const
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
  elapsedSeconds: bigint; primeRateBps: bigint; coreRateBps: bigint; feeBps: bigint
}) {
  const { ledger, grossAssets, unpaidFees, elapsedSeconds } = input
  validate(ledger)
  nonnegative(grossAssets, unpaidFees, elapsedSeconds, input.lossCarryforward)
  for (const value of [input.primeRateBps, input.coreRateBps, input.feeBps]) rate(value)
  if (!order.some(t => ledger[t].shares > 0n)) throw new Error('Empty pool requires terminal reconciliation')
  const assets = { Alpha: ledger.Alpha.assets, Core: ledger.Core.assets, Prime: ledger.Prime.assets }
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
    for (const [t, targetRate] of [['Prime', input.primeRateBps], ['Core', input.coreRateBps]] as const) {
      const target = ledger[t].assets * targetRate * elapsedSeconds / (BPS * YEAR)
      const allocated = ledger[t].shares > 0n ? min(gain, target) : 0n
      assets[t] += allocated
      gain -= allocated
    }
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
