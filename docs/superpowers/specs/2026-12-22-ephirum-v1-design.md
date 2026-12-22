# Ephirum v1 architecture and system design

> Historical three-tranche design. The user-approved two-tranche revision in [PROJECT.md](../../../PROJECT.md) and [contracts/README.md](../../../contracts/README.md) supersedes its tranche counts and economics.

## Decision summary

Ephirum pools Binance-Peg USDC on BNB Smart Chain in one vault with three transferable share classes. Prime receives income first, Core second, and Alpha receives the residual. Losses consume Alpha, then Core, then Prime. A weekly close prices the pool once and settles eligible withdrawals at a common fill fraction. Aave V3 and Venus Core are the two supply-only strategies. A separate service protects and authenticates private operational reports.

**Status.** Proposed greenfield design based on the supplied v1 specification. Contract boundaries, close mechanics and recovery defaults below are design choices. The numerical examples are fixtures. Launch settings require the decisions and evidence listed in the release gates.

| Approach | Trade-off |
| --- | --- |
| **Pooled ledger, separate custody escrows, on-chain close** | One authority for accounting and share supply. Escrows make cash segregation explicit. Bounded planning and application require multiple transactions. **Recommended.** |
| Separate vault for each tranche plus a portfolio coordinator | Allows isolated deployment per share class. A shared coordinator still has to reconcile cross-tranche losses, redemptions and market ownership, creating more distributed state. |
| Off-chain settlement with posted allocations | Reduces on-chain computation but introduces trust in the settlement publisher and complicates dispute handling. A capped pilot can compute allocations on-chain. |

## Components and trust boundaries

```mermaid
flowchart LR
    U[Wallet] --> V[EphirumVault]
    UI[Dashboard] --> U
    V --> S[Three ERC-20 share contracts]
    V --> D[Deposit escrow]
    V --> W[Queued-share escrow]
    V --> C[Withdrawal claim escrow]
    V --> A[Aave V3 adapter]
    V --> B[Venus Core adapter]
    A --> AP[Aave V3 BSC]
    B --> VP[Venus Core BSC]
    K[Keeper] --> V
    G[Timelocked governance] --> V
    V --> I[Finalized chain indexer]
    I --> UI
    I --> R[Private reporting service]
    R --> O[Access-controlled ciphertext storage]
    O --> P[Auditor verification tool]
```

| Unit | Responsibility |
| --- | --- |
| `EphirumVault` | Holds deployed and idle capital through adapters and vault custody. Owns tranche accounting, epoch state, request records, roles, allocation caps, fee liabilities and settlement transitions. |
| `TrancheShare` | Three ERC-20 instances with 18 share decimals. Vault is sole issuer and burner. Withdrawal requests transfer shares to custody where they remain outstanding. |
| Custody escrows | Deposit escrow holds pending USDC and pull refunds. Share escrow holds queued shares and delivery balances. Claim escrow holds exact funded USDC credits. Each escrow permits only its defined vault and owner actions. |
| `AaveV3Adapter`, `VenusCoreAdapter` | Each holds one pinned market position. Vault-only supply and withdrawal. Recover underlying to the vault and expose marked value and estimated immediate liquidity separately. |
| Keeper | Prepares cash, simulates permitted transactions, submits close calls and resumes cursors. Contracts enforce the economics. |
| Indexer and dashboard | Rebuild public views from BSC logs and pinned reads. The wallet submits user transactions. Direct contract reads expose authoritative request and claim status. |
| Reporting service and verifier | Reconcile finalized epochs, sign and encrypt evidence, and let authorized reviewers verify it against BSC. Separate infrastructure identities and keys from funds operations. |

**Proposed stack.** Solidity, Foundry and pinned OpenZeppelin components for contracts. TypeScript with viem for the keeper and indexer, PostgreSQL for the indexed read model, React with wagmi for wallet flows. A separately deployed worker and reviewer CLI integrate a maintained CMS implementation selected through an interoperability test.

**Deployment shape.** One immutable accounting core for the pilot, with explicitly replaceable allowlisted adapters. A migration requires a controlled unwind and a new deployment. Versioned, timelocked policy changes take effect at a specified epoch and cannot change an in-progress close. Publish the deployment manifest, source verification, policy versions and contract addresses.

## Asset and strategy integration

Pin chain ID `56` and the 18-decimal underlying `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`. Pin the Aave Pool and aUSDC, and the Venus Core Comptroller and vUSDC. Before deployment, confirm addresses from the registries against a pinned mainnet block, including proxy implementations, underlying, decimals, protocol status, supply caps and actual redeemability. Both markets retain exposure to the same chain and underlying. [BNB Chain RPC documentation](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) · [Aave BNB address book](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3BNB.sol) · [Venus markets](https://docs-v4.venus.io/deployed-contracts/markets)

| Adapter | Mark and liquidity |
| --- | --- |
| Aave V3 | Supply underlying to the configured Pool. Mark using the adapter's aUSDC balance in underlying units. Withdraw through the Pool to the vault. Treat reserve status and cash as quote inputs and actual USDC received as settlement cash. [Aave V3 Pool documentation](https://aave.com/docs/aave-v3/concepts/liquidity-pool) |
| Venus Core | Accrue in the snapshot transaction and calculate the mark from the held vUSDC balance and current exchange-rate mantissa, using verified market math and decimals. Inspect the pinned implementation for any redemption fee and account for it once. Check protocol return codes and actual balance deltas for mint, accrual and redemption. Market cash is an estimate of redeemability. [Venus Core vToken reference](https://docs-v4.venus.io/technical-reference/reference-core-pool/vtoken) · [Venus protocol math](https://docs-v4.venus.io/guides/protocol-math) |

Use idle cash first, then Aave, then Venus in the pilot. Skip or reduce a failing unwind through a fresh bounded transaction. Value the remaining positions after successful unwinds. Keep a configurable cash buffer when deploying capital and allow it to fund redemptions. Enforce absolute and relative exposure caps, a global TVL cap, and a fixed maximum number of adapters. An over-cap position caused by market moves permits unwinds and blocks additional supply. Keep custody routes fixed, constrain approvals to the specified contracts and amounts, and retain an adapter in the ledger until its position is actually discharged. Pilot positions earn lending interest. The pilot excludes leverage, cross-chain movement, AMM positions and discretionary reward sales.

## Ledger and pricing

Use USDC base units and full-precision integer arithmetic. Each tranche stores booked assets `A[t]` and reads total outstanding shares `S[t]`, including escrowed shares and minted shares pending delivery. Store the frozen pair `(A[t], S[t])` and derive display NAV from it. For a live positive-NAV tranche, mint `floor(deposit × S / A)` and price burned shares at `floor(burn × A / S)`. A tranche with zero supply and zero assets opens at one USDC per share. Reject amounts below the configured minimum or a deposit's `minShares`. A fill yielding zero USDC leaves the request queued.

| Balance | Treatment |
| --- | --- |
| Booked active idle USDC and strategy marks | Gross assets. Record actual supported transfers and market deltas. Unsolicited token transfers stay uncredited pending an explicit policy disposition. |
| Pending/returnable deposits and funded claims | Segregated escrow balances with matching obligations. Excluded from gross active assets. |
| Accrued treasury fees | Active liability. Payment reduces gross assets and liability by equal amounts. Fees may be collected in Open only when the withdrawal queue is empty and the configured buffer survives payment. |
| Closing snapshot | Stores marks, valuations and policy at a fixed block, frozen NAV pairs, prior starting assets, gain/loss, fee and carryforward changes, and separately committed settlement totals. |

**Close calculation**

1. Mark both positions after unwind, and calculate gross active assets `G`. Use previous finalized booked net assets `N0` as the baseline. The contract admits external capital flows only through settlement. Rebalancing and funded-claim payouts have no investment P&L. Pilot gas and operating costs are paid externally. Market costs borne by the portfolio enter through cash and the marks once.
2. Let `L` be already-accrued, unpaid fees, and permanently waive the portion above `G` if necessary. Set `effectiveL = min(G, L)` and `P = G - effectiveL - N0`. This makes unpaid accrued fees subordinate to solvency and prevents a negative shareholder NAV. Emit any waiver separately.
3. If `P < 0`, increase pooled loss carryforward by `-P` and cascade the loss through Alpha, Core, Prime. If `P > 0`, consume carryforward first and accrue the configured fee only on the remainder. Allocate `P - newFee` through Prime and Core up to each period target and then Alpha. A positive result that reduces carryforward still belongs to holders after the fee calculation. Carryforward survives ordinary subscriptions and redemptions.
4. Compute targets from prior post-settlement tranche assets and elapsed seconds between economic snapshots divided by `365 days`. Shortfalls expire. If Alpha has no shares, credit the residual to the most junior tranche with outstanding shares. If the vault has no shares, it can start pricing at par only after assets, positions and fee balances have been reconciled to the empty state.
5. At the end of the close, the next baseline is `preFlowNet - fundedExitUSDC - sweptRoundingDust + acceptedUSDC`, where `preFlowNet = G - effectiveL - newFee`. Persist booked tranche assets and reconcile their sum to the baseline. Interest and losses after the economic snapshot belong to the next mark even if this close takes multiple transactions.

Rounding from mints and burns stays with the relevant tranche while it has shares. When its last share is burned, any residual from payout flooring is measured and transferred to a dedicated rounding balance outside active assets as part of settlement. No fee is charged on this transfer. Verify the dust bound from the number of rounded payouts and expose the amount in the close event.

## Epochs and transaction flow

Use a configured weekly UTC cutoff. Treat the cutoff as an eligibility deadline and the actual on-chain mark as the valuation time. Keep one closing epoch and one next intake window. Requests submitted after cutoff enter the next intake. If settlement stays open past that next cutoff, close intake until settlement completes, carrying the waiting requests into the next scheduled intake with an announced effective cutoff. Do not create retroactive backdated closes. Users can cancel unfrozen requests before their effective cutoff. A frozen rollover becomes cancellable when it re-enters an open intake.

| Phase | State and custody |
| --- | --- |
| **Open** | Accept pending USDC or queue shares. Escrow exact amounts. Stable request IDs bind owner, tranche, target intake ID, original and remaining amount, and `minShares` for deposits. Lock epoch policy at intake open. |
| **Prepare** | Seal eligible request ranges at cutoff, including carried shares. Block new supply and fee collection for this close. Give the allocator a fixed preparation window measured from the cutoff to withdraw to vault custody. Marking becomes permissionless at the end of that window so a caller cannot cut preparation short or block the close. Refunds and funded claims from earlier epochs remain available. |
| **Mark and plan** | Checkpoint both strategies and record a valuation in one transaction. Block normal capital movement until completion. Compute NAV pairs, count eligible amounts in bounded batches and derive a candidate fill. Calculate the exact per-request burns and payouts and sum them through bounded cursors. Validate post-exit coverage and reserve requirements using those totals. |
| **Commit and apply exits** | Commit the fill once and move the exact claim funding and any last-share rounding dust to their custody accounts. Process each planned burn and grant its owner a pull claim in the same transaction. Reduce the unassigned escrow budget by that claim amount. Unfilled shares remain in custody and carry forward. |
| **Apply deposits** | Use the same frozen NAV pairs. Process Alpha, then Core, then Prime, by request ID within a tranche. Admit requests that satisfy the quoted minimum shares, coverage and caps. Move accepted USDC into active custody atomically with minting delivery shares. A rejected request or failed transfer leaves funds in deposit escrow as an owner pull refund and processing advances. |
| **Finalize** | Verify cursors, supply, exact reserve totals and tranche reconciliation. Publish the marking block, settled and carried amounts, account totals and policy version. Resume permitted allocation and the next close schedule. |

**Withdrawal fill.** Compute the on-chain cash limit from active idle cash after unwinds. Pending cash and earlier claim reserves are excluded. Unpaid fees already reduce tranche entitlements, and fee collection waits for the queue to clear. For each request with remaining shares `Q`, burn `floor(Q × f)` and pay `floor(burn × A / S)` at the frozen price. Let `X[t]` be the aggregate value of eligible shares in tranche `t` at full fill. Cap the common fraction at one, at `cash / sum(X)` when `sum(X) > 0`, and at each binding coverage bound. For a coverage numerator `R` and floor `b`, require `R - f × X[R] >= b × (total - f × sum(X))`. Solve the linear inequality using full-precision arithmetic and round the candidate fraction down to the fixed-point grid. Test exact rounded outcomes, including last-share dust, against actual cash and coverage. If the candidate fails, test half the candidate once using the same frozen data. If neither fits, commit zero and carry the requests. Emit the binding limit or rounding failure. Repeated rounding-related zero fills trigger a governance review of the minimum request size, coverage settings, or wind-down.

**Coverage.** Proposed normal-mode constraints are `(Core + Alpha) / total >= minPrimeSupport` and `Alpha / total >= minAlphaWeight` when total is positive. Use exact cross-multiplication. Check coverage at planned post-exit values and after each admitted deposit. If a mark already breaches policy, enter recovery. Stop new strategy deployment and ordinary deposit admissions. Use the current value as the lower bound for each breached ratio and keep the configured floor for compliant ratios. A full exit that discharges all shareholder assets satisfies coverage. Governed wind-down can remove the live coverage floors. Junior recapitalization, if needed, requires a separately published process with explicit terms and fresh review.

**Liveness.** Use monotonic IDs, per-tranche queues, per-phase cursors and an immutable eligible snapshot. Cap live requests and require minimum request amounts. Reserve rollover capacity before opening new slots. Batch entry points accept a maximum bounded by hard contract limits and process only the next eligible IDs. Request owners can see queue saturation and cancel when their intake is open. Before funding, a stale mark can restart under a new plan version within a fixed funding deadline measured from cutoff. At that deadline anyone can abort an unfunded close, make frozen deposits refundable, and release queued shares for cancellation or carry. Discard the provisional mark and keep the previous booked baseline so executed unwind costs still feed into the next successful close. Once funded, a close resumes permissionlessly from stored state at the committed prices. Unassigned prefunding plus claimable USDC equals the escrow's booked reserve throughout application. During application, reconcile staged budget and booked assets explicitly as settlement in transit. Require credits, burns and cursor advances to succeed or roll back together. A token-wide transfer halt can delay physical payouts and refunds while leaving credits recorded and deterministic exit application available.

**Zero NAV and wind-down.** A zero-valued tranche with live shares stays outstanding. Reject new mints and carry earlier withdrawal shares until the tranche again has value or holders can release them through cancellation. Later gains follow the waterfall and may restore that tranche without dilution. Timelocked wind-down pauses new deployments and deposits, returns pending subscriptions, prioritizes unwind, and applies the common cash fill without live coverage floors once declared. Do not extinguish worthless shares or reset loss carryforward while recovery rights or any strategy positions remain. Under permanent closure, settle remaining rights under a published terminal plan, then retire the deployment and its carryforward. A fresh deployment starts a fresh ledger.

**No-holder cleanup.** If a previously funded pool reaches zero outstanding shares in all tranches, refund that close's pending deposits and block admissions. Redeem remaining receipts, pay remaining accrued fees up to actual recovery and waive any shortfall. After clearing residual positions and liabilities, book any post-snapshot surplus to a predeclared terminal reconciliation beneficiary, with separate events. Old claim escrows stay funded and independently claimable. A routine restart at par requires clean active custody and preserves pooled loss carryforward. Permanent closure retires the ledger.

### Entry points and persisted records

Names are proposed for implementation. Keep user entry points distinct from close and governance calls.

| Caller | Interface | Data required to resume or verify |
| --- | --- | --- |
| Shareholder | `requestDeposit(tranche, assets, minShares)`, `requestRedeem(tranche, shares)`, `cancelRequest(requestId)`, `claim(requestId, kind)` | Owner, request kind and tranche, intake, escrow amount remaining, latest processed epoch, refundable asset credit, share delivery credit and accumulated USDC claim credit. Each credit is cleared independently on a successful pull. |
| Close caller | `seal(epochId)`, `mark(epochId)`, `plan(epochId, maxItems)`, `commit(epochId)`, `applyExits(epochId, maxItems)`, `applyDeposits(epochId, maxItems)`, `finalize(epochId)` | Phase, frozen policy and request boundaries, epoch/plan version, snapshot and tranche pairs, per-phase cursor, aggregate burn/payout/dust totals and remaining settlement reserve. Reject old phase or epoch calls and retain completed request history. |
| Allocator | `supply(adapterId, assets)`, `unwind(adapterId, assets)` | Approved market, position, cap and buffer data, actual USDC received, and current pause/phase state. |
| Reader | `getEpoch(epochId)`, `getRequest(requestId)`, `getTranche(tranche)`, `getStrategy(adapterId)` | Show booked and frozen valuation context, marked and immediately withdrawable amounts, source block, and claim status. |

## Contract and operating controls

| Actor or failure | Authority and response |
| --- | --- |
| Governance multisig through timelock | Sets bounded policy, allows adapters, controls treasury and authorizes documented impairment marks or wind-down. No arbitrary execution or user credit transfer. Require exact adapter, haircut, scope, expiry, supporting reference and public event for a fallback mark. |
| Emergency role | Immediately stops new deposits and strategy supplies. Continues safe withdrawals to vault custody and owner pulls from claim escrow. Reopening requires governance. |
| Keeper or public caller | Anybody can advance deterministic cutoff, mark, funded close and claim operations subject to contract checks. The operator allocator alone sends bounded supply and chosen unwind instructions. Takeover keepers resume from committed state. |
| Unavailable mark or stale plan | Retry underlying calls or use an authorized, scoped fallback mark under the impairment policy. After the preparation timeout, enable cancellation/refunds for unfunded requests if pricing remains unavailable. Once a reserve is committed, finish from that snapshot. |
| Illiquid market, readable value | Close with lower actual cash and carry unfilled shares. Maintain the documented lending mark until there is separate impairment evidence. |
| Market upgrade, peg event or token transfer failure | Alert on market code/config changes, liquidity gaps or external price deviation. Stop new deposits or deployment as appropriate. Cash payouts stay denominated in the pinned token. A failed transfer leaves the owner's claim credit intact. |

Key invariants include one-time credits and pulls, full escrow backing, a single set of prices and fill fraction per committed epoch, nonnegative tranche assets, and equality of token supply changes and mint/burn records. Guard external token and strategy calls against reentrancy and distinguish accounted cash from physical balances. Publish events for request and cancellation, per-request settlement, claims, marking, committed budget, fee changes, configuration and lifecycle controls.

## Application, indexing and private reporting

The dashboard shows the last finalized NAV by tranche, provisional status for an active close, supply, booked assets, allocation and estimated withdrawable market cash, USDC peg reference, fee accrual and payment, junior coverage and cutoff. Request pages show pending, eligible, partially filled, carried, refundable and claimable amounts backed by contract reads. Wallet actions use chain and address checks and simulate before approval, submission and confirmation.

Run the indexer against BSC finality-aware RPC. Store event identifiers by chain, block hash, transaction hash and log index. Keep checkpointed cursors and reconcile materialized balances with contract reads at the same block. Surface indexing lag and keep pending wallet receipts provisional. Keep keeper and reporting jobs idempotent by deployment and epoch. Monitor recent strategy upgrades, peg and liquidity, coverage, reserve reconciliation, close age and keeper gas. [BSC finality API](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/bsc-api-list/)

The reporting worker consumes finalized close events and reconstructs evidence from the mark block and settlement receipts. Sign canonical manifest bytes using ML-DSA-65. The versioned manifest binds chain ID, vault, epoch, reference block number and hash, finalized close transaction, type, publisher key ID, revision and report digest. Encrypt the signed package for authorized recipients using CMS AuthEnvelopedData with ML-KEM-768 KEMRecipientInfo. Pin an interoperable CMS/AEAD profile after the library and custody spike. Use authenticated publisher and recipient enrollment, distinct signing and decryption keys, audited access, rotation and tested archive recovery. Keep private evidence and recipient details off-chain. [NIST FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) · [NIST FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) · [RFC 9629](https://www.rfc-editor.org/rfc/rfc9629.html) · [RFC 9936](https://www.rfc-editor.org/rfc/rfc9936.html)

An authorized reviewer retrieves ciphertext, decrypts locally, checks issuer trust and signature, verifies the digest and compares the manifest to the expected finalized record. Reject incorrect recipient, issuer, digest or deployment/epoch context. Retry or reissue failed report jobs by revision. The pilot uses an off-chain artifact registry. A later optional on-chain ciphertext commitment can anchor a report without granting it authority over settlement. BSC wallet and governance transactions use the network's existing signing mechanism.

## Build sequence and release gates

| Milestone | Deliverable and verification |
| --- | --- |
| 1. Reference model and shared fixtures | Build exact-integer accounting and close model. Reproduce the full-year `103,600` net assets and `400` fee fixture, `18,000` loss leaving `82,000` in assets, the subsequent carryforward recovery, and the `12,000 / 20,000` partial fill. Include delayed marks, zero NAV, coverage threshold rounding, no-holder cleanup and fee waiver. |
| 2. Vault, escrow and close contracts | Implement roles, shares, custody, phases and cursors using mock markets. Compare differential fuzz results to the reference model. Exercise duplicate calls, disjoint activity across epochs, resumed batches, unsolicited balances, cutoff edge timing, and withdrawals whose final burn creates dust. Prove claim funding and ledger reconciliation at each phase. |
| 3. Aave and Venus fork integration | Pin a BSC mainnet block and test supply, market accrual, partial and full unwind, stalled redemption, protocol error handling and cap changes. Verify gross mark against on-chain position data and actual USDC settlement deltas. Measure worst-case batch and accrual gas and size the pilot queue accordingly. |
| 4. Keeper, indexer and dashboard | Exercise deposit and redemption lifecycle through wallet entry points. Stop and restart the keeper mid-close. Replay events and recover from provider interruption. Reconcile indexed requests and claims with direct reads. |
| 5. Report service and reviewer CLI | Independently decrypt and verify the report with the pinned profile. Exercise multiple recipients, identity/context failures, corrupted ciphertext, rotation and archive recovery. Run a complete close and funded claim with reporting offline. Can proceed in parallel with work on the public application once event and manifest contracts are stable. |
| 6. Capped pilot | Complete independent review of accounting, funds authority and reporting integration. Run a fork rehearsal and then a small-cap deployment with both supply paths and actual claims. Drill emergency deposit pause, stale marking, keeper outage and a simulated wind-down before raising caps. |

Suggested layout when implementation begins is `contracts/src` and `contracts/test` for Foundry sources and tests, `model` for the integer reference and fixtures, `services/keeper`, `services/indexer`, `services/reporting`, `apps/web` and `tools/report-verify`. Share versioned events/ABIs and deployment manifests across services. Share canonical report fixtures between worker and verifier.

### Decisions to ratify before mainnet

| Decision | Gate |
| --- | --- |
| Epoch settings and customer terms | Publish weekly cutoff, cancellation and delay rules, stale-plan and abort timeouts, request limits, expected settlement cadence and recovery treatment. |
| Markets and capital limits | Verify live market addresses, implementations, permissions, caps and liquidity at launch. Set TVL, supply caps, exposure targets, idle buffer, coverage floors, minimum request sizes and gas-based batch sizes from the rehearsal. The specification's 15/45/40 weights are illustrative. |
| Economics and governance | Ratify target rates, fee rate and hard cap, fee treasury, rounding balance destination and maximum dust, governance signers and delay, fallback impairment limits, fee waiver, residual distribution, terminal reconciliation beneficiary and permanent closure rules. |
| Reporting operations | Pin interoperable library versions and exact CMS/AEAD profile. Select key custody, publisher trust roots, recipient enrollment, retention and recovery policy. |
| Operational readiness | Validate provider finality, alerts and operating roles. Complete the keeper, claims, emergency pause and wind-down drills and record independent review findings before opening mainnet deposits. |
