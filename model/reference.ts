/** Plaintext settlement reference; amounts are bigint 18-decimal base units. */
import { BPS, order, markTranches, mintShares, redeemShares, type Ledger, type Tranche } from './tranches'
export { BPS, YEAR, order, markTranches, mintShares, redeemShares } from './tranches'
export type { Ledger, Tranche } from './tranches'
export const SCALE_F = 1_000_000_000n
export const pilot = { feeBps: 1000n, primeRateBps: 365n, coreRateBps: 730n,
  minPrimeSupportBps: 5000n, minAlphaWeightBps: 1200n } as const
export type Amounts = Record<Tranche, bigint>
export type Coverage = { minPrimeSupportBps: bigint; minAlphaWeightBps: bigint }
const empty = (): Amounts => ({ Alpha: 0n, Core: 0n, Prime: 0n })
const total = (a: Amounts) => order.reduce((sum, t) => sum + a[t], 0n)
const min = (a: bigint, b: bigint) => a < b ? a : b
function nonnegative(...values: bigint[]) {
  if (values.some(v => v < 0n)) throw new Error('Negative accounting input')
}
function validate(ledger: Ledger, coverage: Coverage) {
  for (const t of order) {
    nonnegative(ledger[t].assets, ledger[t].shares)
    if (ledger[t].shares === 0n && ledger[t].assets !== 0n) throw new Error('Assets without holders require cleanup')
  }
  for (const bps of [coverage.minPrimeSupportBps, coverage.minAlphaWeightBps]) {
    nonnegative(bps)
    if (bps > BPS) throw new Error('Coverage exceeds 100%')
  }
}
function ratios(a: Amounts) { return [a.Alpha + a.Core, a.Alpha] }
function floors(a: Amounts, coverage: Coverage, recovery: boolean) {
  const sum = total(a)
  const configured = [coverage.minPrimeSupportBps, coverage.minAlphaWeightBps]
  return ratios(a).map((r, i) => recovery && sum > 0n && r * BPS < configured[i] * sum
    ? { numerator: r, denominator: sum }
    : { numerator: configured[i], denominator: BPS })
}
/** Assets and supply are frozen after marking, before either direction of flow. */
export function settleEpoch(input: {
  ledger: Ledger; idleCash: bigint; unpaidFees: bigint; coverage: Coverage
  redeems: Amounts; deposits: Record<Tranche, { amount: bigint; minShares: bigint }>
  recovery?: boolean
}) {
  const { ledger, coverage, redeems, deposits } = input
  validate(ledger, coverage)
  nonnegative(input.idleCash, input.unpaidFees)
  const frozen: Amounts = Object.fromEntries(order.map(t => [t, ledger[t].assets])) as Amounts
  const supply: Amounts = Object.fromEntries(order.map(t => [t, ledger[t].shares])) as Amounts
  const assets = { ...frozen }
  const limits = floors(frozen, coverage, !!input.recovery)
  const covered = (a: Amounts) => ratios(a).every((r, i) =>
    r * limits[i].denominator >= limits[i].numerator * total(a))
  const cash = input.idleCash > input.unpaidFees ? input.idleCash - input.unpaidFees : 0n
  const full = empty()
  for (const t of order) {
    nonnegative(redeems[t], deposits[t].amount, deposits[t].minShares)
    if (redeems[t] > supply[t]) throw new Error('Redeem exceeds supply')
    // Zero-NAV burns await a jointly agreed policy; preserve all queued shares.
    full[t] = frozen[t] === 0n ? 0n : redeemShares(redeems[t], frozen[t], supply[t])
  }
  const requested = total(full)
  let candidate = requested === 0n ? 0n : min(SCALE_F, cash * SCALE_F / requested)
  const fullRatios = ratios(full)
  for (const [i, r] of ratios(frozen).entries()) {
    const floor = limits[i]
    const slack = r * floor.denominator - floor.numerator * total(frozen)
    const coefficient = fullRatios[i] * floor.denominator - floor.numerator * requested
    if (slack < 0n) { candidate = 0n; break }
    if (coefficient > 0n) candidate = min(candidate, slack * SCALE_F / coefficient)
  }
  function quote(f: bigint) {
    const burned = empty(), payouts = empty(), swept = empty(), remaining = { ...frozen }
    for (const t of order) {
      burned[t] = frozen[t] === 0n ? 0n : redeems[t] * f / SCALE_F
      payouts[t] = redeemShares(burned[t], frozen[t], supply[t])
      remaining[t] -= payouts[t]
      if (supply[t] > 0n && burned[t] === supply[t]) {
        swept[t] = remaining[t]
        remaining[t] = 0n
      }
    }
    return { burned, payouts, swept, remaining,
      valid: total(payouts) + total(swept) <= cash && covered(remaining) }
  }
  let settlement = quote(candidate)
  if (!settlement.valid) {
    candidate /= 2n
    settlement = quote(candidate)
    if (!settlement.valid) { candidate = 0n; settlement = quote(0n) }
  }
  const unfilled = empty(), minted = empty(), accepted = empty(), refunded = empty()
  for (const t of order) {
    assets[t] = settlement.remaining[t]
    supply[t] -= settlement.burned[t]
    unfilled[t] = redeems[t] - settlement.burned[t]
  }
  for (const t of order) {
    const { amount, minShares } = deposits[t]
    refunded[t] = amount
    if (amount === 0n || input.recovery) continue
    // A terminal redemption is not reseeded at its obsolete frozen price.
    if (supply[t] === 0n && ledger[t].shares > 0n) continue
    if (ledger[t].shares > 0n && frozen[t] === 0n) continue
    const shares = ledger[t].shares === 0n ? amount : amount * ledger[t].shares / frozen[t]
    if (shares === 0n || shares < minShares) continue
    const proposed = { ...assets, [t]: assets[t] + amount }
    if (!covered(proposed)) continue
    assets[t] += amount
    supply[t] += shares
    minted[t] = shares
    accepted[t] = amount
    refunded[t] = 0n
  }
  return { fillFraction: candidate, assets, supply, burned: settlement.burned,
    payouts: settlement.payouts, swept: settlement.swept, unfilled, minted, accepted, refunded,
    nextBaseline: total(frozen) - total(settlement.payouts) - total(settlement.swept) + total(accepted) }
}
