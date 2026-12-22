# Person A vault handoff

Scope: completed two-tranche core + custody + strategy integration for testnet 97.
No Person B implementation paths were changed. Real testnet deployment evidence is
written only after the mock-yield E2E succeeds in `deployments/bscTestnet.core.json`.
ABIs: `deployments/abi/*.v2.json`. Shared interface is proposed/unfrozen.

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

Read `openedAt + epochDuration()`. Call `beginClose`, then `advanceClose` until
phase becomes Open. Values: Open=0, Sealed=1, Ready=2, Unwinding=3. Do not assume a
fixed transaction count. `unwindCursor` and `UnwindAttempted` record progress.
Events `DepositSettled`, `RedeemSettled`, `EpochClosed` are authoritative finalized
aggregates, emitted once. Snapshots/prices remain frozen during close. A failed
unwind can reduce fill to partial/zero without stranding queued shares.

The core supplies only from active funds; deposit/refund/claim escrows are separate.
The immutably deployed StrategyBook exposes marked positions versus received cash,
caps/config delays, impairment and recovery. Its address is available through
`strategyBook()`. Asset/share claims never depend on keeper or reporting uptime.

## Demo and remaining owner work

The testnet deployment is verified on BSC testnet chain 97 at
[`0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1`](https://testnet.bscscan.com/address/0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1)
(manifest: `deployments/bscTestnet.core.json`, source commit
`995ace988be5d999109754a3d9966b7004816021`, verification block `149990542`, 41/41
receipts confirmed, `0.0024464832` tBNB total gas fee, zero mismatches in
independent read-only chain verification).

It uses mock asset/markets/yield and the clearly named `TestnetEphirumVault`
30-second epoch fixture; canonical `EphirumVault` remains weekly (7 days).
Mock batchers are plaintext test doubles, not Zama wrappers. Testnet-only guards
reject every chain except 97 and local 31337. No mainnet configuration is supplied.

Person B owns wrappers, dual-rate confidential batchers, two-leg router, SDK/relayer
verification, keeper, indexer and UI. Preserve returned actual encrypted input,
1e12 dust separation, euint128 products and one-time entitlements. The pre-burn
zero-rate/low-output admission policy still needs joint consumer tests; zero-NAV
redemptions currently return shares untouched. Do not freeze the shared interface
or advertise a complete confidential flow before those checks.

Production governance/audit and off-chain reporting are not implied by a successful
mock-yield demo. No report generation is required for any vault release path.
