/** Foundry FFI oracle: decimal inputs in, ABI-encoded independent BigInt results out. */
import { AbiCoder } from 'ethers'
import { markTranchesContinuous, settleEpoch, pilot, order, type Ledger } from '../../../model/reference'
const U = 10n ** 18n
const initial = [60000n * U, 40000n * U]
const [gross, elapsed, a, p] = process.argv.slice(2).map(BigInt)
if ([gross, elapsed, a, p].some(v => v === undefined)) throw new Error('Expected gross, elapsed and two redeem amounts')
const ledger = Object.fromEntries(order.map((t, i) => [t, { assets: initial[i], shares: initial[i] }])) as Ledger
const mark = markTranchesContinuous({ ledger, grossAssets: gross, elapsedSeconds: elapsed,
  unpaidFees: 0n, lossCarryforward: 0n, feeBps: pilot.feeBps })
const frozen = Object.fromEntries(order.map(t => [t, { ...ledger[t], assets: mark.assets[t] }])) as Ledger
const result = settleEpoch({ ledger: frozen, idleCash: gross, unpaidFees: mark.unpaidFees,
  coverage: pilot, recovery: mark.assets.Alpha * 10000n < mark.preFlowNet * 5000n,
  redeems: { Alpha: a, Prime: p }, deposits: {
    Alpha: { amount: 0n, minShares: 0n }, Prime: { amount: 0n, minShares: 0n },
  } })
const vector = [result.nextBaseline, mark.unpaidFees, mark.lossCarryforward, result.fillFraction,
  ...order.map(t => result.assets[t]), ...order.map(t => result.supply[t]), ...order.map(t => result.payouts[t])]
process.stdout.write(AbiCoder.defaultAbiCoder().encode(['uint256[10]'], [vector]))
