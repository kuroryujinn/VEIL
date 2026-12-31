# Person A vault handoff

Scope: completed two-tranche core + custody + strategy integration for testnet 97.
Testnet deployment evidence is recorded in `deployments/bscTestnet.core.json`.
The compiled v2 ABIs are in `deployments/abi/`. The shared interface remains draft.

## Consumer contract

- Alpha=0; Prime=1; no Core or third slot. Verify chain, asset decimals18, share
  addresses, deployed code, ABI_VERSION and mock/test-only metadata before binding.
- One deposit and one redeem batcher per tranche/epoch. Governance authorizes intake
  separately; assignment rotations take effect next epoch. Revocation never removes
  funded credits. One submission per direction/tranche/epoch, even after cancel.
- Deposit: approve underlying, `requestDeposit(tranche,amount,minShares)`. `minShares`
  is an absolute total. The vault queues custody outside NAV; close either accepts
  and credits minted shares or credits a segregated refund.
- Redeem: approve tranche shares, `requestRedeem(tranche,amount)`. Shares stay in
  total supply until actual funded burning. Never infer payout from requested size.
- Pull minted shares: `claimDepositShares(tranche,recipient)`.
- Pull rejected/canceled deposit assets: `claimDepositRefund(recipient)`.
- Pull funded redemption cash: `claimUSDC(recipient)`.
- Pull unburned shares: `claimUnfilledShares(tranche,recipient)`.
- Every pull consumes only the calling batcher's credit. No next request in that
  direction until all deliveries are pulled. Funded cash and unfilled shares are
  separate entitlements; partial fill does not mean full refund.
- Pre-close cancellation: `cancelDeposit(tranche)` / `cancelRedeem(tranche)`;
  cancellation creates a pull credit and does not reopen that epoch's request slot.

## Keeper progression

Use `openedAt + epochDuration()` for confidential batch dispatch. The local
core permits closes within the mark interval only while net NAV is unchanged.
The existing chain-97 deployment predates this guard. The keeper waits for
`lastMarkedAt() + minMarkInterval()` before starting a close so it can mark NAV.
Resume an in-progress close with `advanceClose` until phase returns to Open.
Values are Open=0, Sealed=1, Ready=2, Unwinding=3. `unwindCursor` and
`UnwindAttempted` record progress.
Events `DepositSettled`, `RedeemSettled`, `EpochClosed` are authoritative finalized
aggregates, emitted once. Snapshots/prices remain frozen during close. A failed
unwind can reduce fill to partial/zero without stranding queued shares.

The core supplies only from active funds; deposit/refund/claim escrows are separate.
The immutably deployed StrategyBook exposes marked positions versus received cash,
caps/config delays, impairment and recovery. Its address is available through
`strategyBook()`. Asset/share claims never depend on keeper or reporting uptime.

## Demo and remaining owner work

The testnet deployment is verified on BSC testnet chain 97 at
[`0xf9bDC9c9201d1af2f8D2E33241d09Ae14cA624eE`](https://testnet.bscscan.com/address/0xf9bDC9c9201d1af2f8D2E33241d09Ae14cA624eE).
The manifest records verification block `149997450`. Read-only verification also
matched the deployed code hash, ABI version, asset and both shares, and read a
60-second minimum mark interval.

It uses mock asset, markets, and yield. `epochDuration()` advertises 30 seconds in
the fixture and seven days in canonical `EphirumVault`. The deployed batchers are
plaintext test doubles. The integration demo uses an Ephirum `CUSDC` backed by
the exact 18-decimal asset in the core manifest. The official six-decimal
`cUSDCMock` pair is used for independent Zama network checks.

Person B owns wrappers, dual-rate confidential batchers, two-leg router, SDK/relayer
verification, keeper, indexer and UI. Preserve returned actual encrypted input,
1e12 dust separation, euint128 products and one-time entitlements. Redemption
precision policy: all cash and shares remain user property. The core does not burn
shares when their funded payout rounds to zero; it returns them as unfilled. Cash
or shares below wrapper precision, and per-user claims that round to zero, must stay
in user-owned dust carry and become deliverable when that user's carry reaches one
wrapper unit. They must never become protocol revenue or be assigned to a later
user. Person B's batchers still need the per-user carry/recovery path and joint
consumer tests for true zero fill, partial fill, and funded sub-wrapper payouts.
Zero-NAV redemptions continue returning shares untouched. Do not freeze the shared
interface or advertise a complete confidential flow before those checks.

Production governance/audit and off-chain reporting are not implied by a successful
mock-yield demo. No report generation is required for any vault release path.
