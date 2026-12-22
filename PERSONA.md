# Person A — Core Vault, Math, Lending Adapters & PQ Reporting

Ephirum v2 two-tranche engineering specification. Target: BNB Smart Chain Testnet, chain ID **97**. This checkout's user is **Person A**. Person B owns the confidentiality, keeper, indexer and UI track. This document defines intended behavior, not evidence that it is implemented or deployed. Read `AGENTS.md` and the refreshed `graphify-out/GRAPH_REPORT.md` first.

## 1. Mission & Scope

Build the plaintext exact-integer accounting engine `EphirumVault`; two transferable, 18-decimal ERC-20 `TrancheShare` tokens (`eALPHA`, `ePRIME`); segregated `DepositEscrow`, `QueuedShareEscrow` and `ClaimEscrow`; supply-only `AaveV3Adapter` and `VenusCoreAdapter` with local/testnet mocks; the BigInt reference model; and a decoupled off-chain reporting worker using established implementations of **ML-DSA-65** signatures and **ML-KEM-768 CMS** encryption, plus an offline verification CLI.

The vault accepts only public batch aggregates from authorized batchers. It never accepts or reconstructs individual confidential positions. Wallet addresses, aggregate solvency, fees and settlement remain public. Reporting failure must never block close, unwind, refunds or claims.

## 2. Strict File Ownership (Zero Overlap Rule)

**OWNED — allowed to create/edit:**

- `model/`: `reference.ts`, `reference.test.ts`, `fixtures/*.json`; preserve and reuse existing `tranches.ts` and tests during migration.
- `contracts/src/EphirumVault.sol`
- `contracts/src/TrancheShare.sol`
- `contracts/src/interfaces/IEphirumVault.sol`: Person A authors the Day 1 interface; **READ-ONLY shared contract after Day 1 freeze**. Subsequent changes require a coordinated version bump.
- `contracts/src/escrows/`: `DepositEscrow.sol`, `QueuedShareEscrow.sol`, `ClaimEscrow.sol`
- `contracts/src/adapters/`: `AaveV3Adapter.sol`, `VenusCoreAdapter.sol`, mocks
- `contracts/test/core/`: Foundry unit, differential fuzz and BSC fork tests
- `services/reporting/`: off-chain reporting worker
- `tools/report-verify/`: offline auditor CLI
- `deployments/bscTestnet.core.json`: core deployment manifest, written only after verified deployment; never populate invented addresses.

**FORBIDDEN — never create/edit or generate output inside:**

- `contracts/src/zama/`
- `contracts/test/zama/`
- `services/keeper/`
- `services/indexer/`
- `apps/web/`

Person A is also the integration owner for root `AGENTS.md`, `PERSONA.md`, `PERSONB.md`, `PROJECT.md`, README, shared manifests/lockfiles, build configuration and canonical `graphify-out/` outputs. Person B requests shared changes rather than editing these files. Track-local package/config files under each owner's directory belong to that owner. Existing `frontend/`, `contracts/src/ConfidentialAsset.sol`, `contracts/test/vault.cjs` and `contracts/src/test/` are legacy shared/integration paths: freeze them during parallel work; relocation requires a separately agreed integration change. Do not silently move or rewrite Person B's legacy wrapper.

Use a unique branch and checkout/worktree for each person. Record owned paths and checks before work. Graphify is a navigation index, not a file lock. Integration is sequential; never manually combine conflicting generated graphs.

## 3. Locked Handoff Interface (`IEphirumVault.sol`)

**Proposed ABI v2 — freeze after both people approve Day 1.** The strategy-integrated core implements this base ABI plus additive draft delivery, cancellation and close APIs in `contracts/src/interfaces/IEphirumVault.sol`. Local core tests pass; the additive interface remains **unfrozen** pending joint approval and Person B consumer integration. See `contracts/README.md` for current scope and verification limits.

Close phases: Open=0, Sealed=1, Ready=2, Unwinding=3. The keeper advances until Open; it must not assume exactly two transactions.

Constants: `ALPHA = 0`, `PRIME = 1`; all assets/shares are 18-decimal base units, `SCALE_F = 1e9`, `BPS = 10_000`, `YEAR = 365 days`. Expose these as public constants on the implementation; Solidity interfaces cannot declare state constants. For the handoff, requests and pulls return no value; successful receipts and events establish completion.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IEphirumVault {
    function setBatcher(address batcher, bool allowed) external;
    function requestDeposit(uint8 tranche, uint256 amount18, uint256 minShares) external;
    function requestRedeem(uint8 tranche, uint256 shareAmount18) external;
    function claimUSDC(address recipient) external;
    function claimUnfilledShares(uint8 tranche, address recipient) external;

    event EpochClosed(
        uint256 indexed epoch, uint256 grossAssets, uint256 newFee,
        uint256 fillFraction, uint256 nextBaseline
    );
    event DepositSettled(
        uint256 indexed epoch, uint8 indexed tranche,
        uint256 acceptedUSDC, uint256 mintedShares
    );
    event RedeemSettled(
        uint256 indexed epoch, uint8 indexed tranche,
        uint256 burnedShares, uint256 payoutUSDC, uint256 unfilledShares
    );
}
```

`setBatcher` is governance-only, never a user/batcher permission escalation. Governance is bounded and timelocked for deployment. Requests are batcher-only, reject invalid tranches, reject zero aggregates at the plaintext boundary, and use allowance-based transfers with verified balance deltas. Encrypted-zero decoy legs terminate in Person B's layer; do not submit four zero plaintext requests. Revoking intake authorization must not strand already funded claims or refunds.

To make the epoch/tranche events unambiguous without adding a batcher field, freeze exactly one deposit batcher and one redeem batcher per tranche for each epoch; prevent multiple submissions per direction/tranche/epoch. `setBatcher` alone does not encode that mapping: Person A must design and coordinate registration/configuration before Day 1 freeze. Freeze batcher assignments before intake and apply rotations only to later epochs. No caller may overwrite another batcher's request.

`requestDeposit` moves assets into `DepositEscrow`, outside active NAV, records `minShares` as an absolute aggregate share minimum, and queues the next eligible close. A rejected request remains refundable to its submitting batcher. `requestRedeem` transfers shares to `QueuedShareEscrow`; shares stay in total supply until actually burned.

`claimUSDC(recipient)` consumes only `msg.sender`'s funded USDC credit in `ClaimEscrow`, then transfers it to a nonzero recipient. `claimUnfilledShares` similarly consumes only the caller's tranche share credit and returns unburned shares when `f < 1e9`. Both are reentrancy-safe, effects-before-interactions, one-time pulls. A caller cannot choose another batcher's credit. This ABI has no epoch argument: only one unsettled epoch per batcher/direction is allowed; block the next submission until previous deliveries are pulled and acknowledged by the batcher's state machine.

**Additional Day 1 release gates:** the listed ABI does not specify how deposit batchers pull newly minted shares, how they reclaim rejected deposits, how overdue requests cancel, or how the keeper reads/advances close phases. Agree a versioned additive delivery/recovery/close API with Person B before calling the handoff frozen. Do not improvise private selectors or treat events as authorization. Minted shares must stay in accounted delivery custody until the agreed pull; USDC refunds must be distinct from active NAV and funded redeem claims.

Events emit exactly once per finalized epoch/tranche/direction, after funded settlement is committed; zero-fill redeem emits zero burn/payout and the full unfilled amount. Events report authoritative totals, not user-level confidential amounts.

## 4. Exact Accounting & Waterfall Rules

Use BigInt/Solidity integers only; full-precision `mulDiv` where products may overflow uint256. Define `G` as gross active marked assets **excluding pending deposits and funded claims**, `N0` as prior finalized net baseline and `unpaidFee` as accrued unpaid fees.

```text
effectiveL = min(G, unpaidFee)
waivedFee = unpaidFee - effectiveL  // permanently waive the excess
P = G - effectiveL - N0
```

For `P < 0`, increase `lossCarryforward` by `-P` and consume tranche assets in **Alpha → Prime** order. Never drive a tranche negative. Alpha must reach zero before any loss touches Prime, even after the 50% coverage floor is breached. For `P > 0`, consume pooled carryforward first, charge `newFee = floor((P - recoveredLoss) * feeBps / BPS)` only on the remainder, then allocate `P - newFee` to **Prime target → Alpha residual**. Targets use prior post-settlement assets and elapsed seconds: `floor(priorAssets * aprBps * elapsed / (BPS * YEAR))`. Shortfalls expire; do not compound promised targets. If Alpha has no shares, give residual to the most junior live tranche. For `P == 0`, no new fee or allocation. Updated fee liability is `effectiveL + newFee`.

Freeze marked `(A[t], S[t])` before flows. For positive NAV, mint `floor(deposit * S / A)` and payout `floor(burn * A / S)`. An empty tranche `A == S == 0` starts at one underlying unit per share unit. A live zero-NAV tranche rejects deposits; zero-NAV redemptions may burn for zero only under explicitly agreed policy. Never dilute existing holders through reseeding. Reject positive deposits that round to zero shares. Validate `minShares` against actual accepted output. Terminal-share residual is explicitly swept outside active NAV, not silently assigned to the next depositor.

Let `X[t]` be full-request payouts at frozen prices. Choose one common `f` on the integer grid `[0, SCALE_F]`, capped by `floor(idleCash * SCALE_F / sum(X))` and all coverage bounds. If `sum(X) == 0`, avoid division and use the explicit zero-payout policy. Enforce:

```text
Alpha * BPS >= minAlphaWeightBps * total

(R * SCALE_F - f * X_R) * BPS
    >= floorBps * (total * SCALE_F - f * sum(X))
```

The cash budget excludes pending deposits, funded claims and unpaid fees. Derive every linear bound with the correct inequality direction; a nonpositive coefficient may impose no upper bound or make the starting state infeasible. Burn `floor(requestedShares * f / SCALE_F)`, price payouts from actual burns and validate rounded outcomes, final-share dust, cash backing and coverage together. If the candidate fails, try `floor(f / 2)` once; if that fails, commit `f = 0`. Unburned shares become caller-specific delivery credits. Never burn before funding is secured.

In recovery mode stop new deployments and ordinary deposits. The Alpha coverage ratio, when breached by losses, uses its current pre-flow value as the floor (exact rational cross multiplication); compliant ratios keep their configured floors. Zero total assets needs an explicit terminal case. A policy/impairment change cannot retroactively alter frozen close prices.

After exits, admit deposits in **Alpha → Prime** order at frozen `(A[t], S[t])`, checking coverage after each accepted request. Do not use deposit cash to satisfy the earlier exit fill budget. Keep rounding dust in live tranches. Final baseline:

```text
preFlowNet = G - effectiveL - newFee
nextBaseline = preFlowNet - fundedExitUSDC - sweptRoundingDust + acceptedUSDC
```

Default pilot parameters (subject to governance/deployment approval): `feeBps = 1000`, `primeAprBps = 365`, `minAlphaWeightBps = 5000`. Unwind **idle cash → Aave V3 → Venus Core**. Mark value and available liquidity separately; never substitute a quoted withdrawal for cash actually received.

Each escrow has one immutable vault, narrowly scoped transfers, caller-specific credits and no arbitrary administrator sweep of user assets. Freeze/seal must prevent fee collection and strategy supply while closing. Persist close phase/cursors for safe resumption; abort only unfunded closes and preserve funded claims. Pause intake/supply without pausing rightful refunds, unwinds or claim pulls.

## 5. Sprint Checklist & Verification Gates

### Sprint 1 — exact-integer model

- Implement `model/reference.ts`, `reference.test.ts`, decimal-string JSON fixtures and Vitest coverage; preserve source-versus-new fixture provenance.
- Fixtures: 103,600 net / 400 new fee; 18,000 loss; fee-free recovery; 12,000 cash / 20,000 requested payout giving `f = 600_000_000` when coverage permits; fee waiver; zero NAV; final-share dust; no-live-Alpha residual; coverage rounding and fallback.
- The two-tranche 103,600 / 400 fixture derives from the inherited legacy example: retain 4% Prime and 10% fee, remove the former intermediate target and give the rest to Alpha. Label its provenance; the current Prime pilot is 3.65%, tested independently.
- Assert conservation, nonnegative balances, bounds on fill, no fee on recovered losses, and exact share/cash rounding.

### Sprint 2 — core and custody

- Build core, shares, escrows and adapter mocks; finalize the Day 1 ABI and missing delivery/close APIs with Person B.
- Foundry differential fuzz must match BigInt down to the wei using shared fixtures; fuzz arithmetic, zero denominators, request ordering, coverage and loss/recovery sequences.
- Mock batcher integration covers allowance/custody, access control, `minShares` rejection/refund, zero/partial/full fills, no double claims, no cross-batcher theft, revocation without stranded credit and restart/abort safety.

### Sprint 3 — adapters and testnet

- This release is **BSC testnet chain 97 only**. No mainnet RPCs, deployed market addresses or fork tests are used. Deploy explicitly labelled mock markets/yield until a real chain-97 market is verified. The core rejects all chains except 97 and local test chain 31337.
- Verify Aave Pool/aToken and Venus Comptroller/vToken addresses, code, underlying, decimals, proxy implementation, market status, supply caps and liquidity. Venus checks return codes and accrues before exchange-rate marking; both verify actual token deltas.
- Run mock Aave/Venus/Pancake integration, partial/outage unwind, pause, recovery, fee-waiver, stale/impairment mark and wind-down drills; then verify the deployed mock-yield flow on chain 97 with actual receipts.
- Only after a real deployment, export chain ID, block/hash, deployer, asset/decimals, vault, two shares, escrows, adapters, ABI version, source commit and deployment receipts to `deployments/bscTestnet.core.json`. No keys, RPC secrets or placeholder addresses.

### Sprint 4 — decoupled reporting

- Consume finalized evidence; canonicalize epoch/chain/vault/block/policy context; sign with ML-DSA-65 and encrypt via a maintained interoperable ML-KEM-768 CMS implementation. Pin the actual library and supported encoding/profile; do not invent an envelope or implement primitives.
- Separate signing/encryption keys and identities from fund management; authorized multi-recipient access, key rotation and retention follow explicit policy. Persist finalized evidence and retry reports idempotently.
- `report-verify` verifies signature, context and independently reconciled on-chain evidence offline from a supplied finalized snapshot. Test interoperable round trips, multiple recipients, wrong keys, tampered context/ciphertext/signature, truncation and rotation.
- Demonstrate close succeeds while reporting is offline. Report generation/decryption must never be a condition for custody release.

## 6. Agent Execution Rules

Never invent Zama imports or touch Person B's folders. Do not rewrite confidential accounting; Person A's engine stays plaintext. Never modify `IEphirumVault.sol` after freeze without a coordinated version bump with Person B and simultaneous mock/consumer updates.

After model edits run `npx vitest run` from the model's configured package; after core edits run `forge test` from its configured Foundry project. For coupled edits run both. These runners are target gates: this repository currently uses Node/tsx model tests and Hardhat contract tests, so do not claim Vitest/Foundry passed before their shared configuration is explicitly integrated by the shared owner. Run current regression tests as well. Documentation-only edits require scope/link/content checks, not unrelated test installs.

Before editing, inspect status and read the other track's contract assumptions without changing its code. Keep package/lockfile changes under the shared owner's control. Test in the assigned worktree with unique generated paths, ports, databases and local chains; code generators may not write into forbidden directories. Stage explicit files only.

Refresh Graphify after pulling and after source changes. Person A integrates the canonical graph after sequential source integration; Person B keeps generated graph refreshes local and reports them for regeneration. Do not manually merge graph conflicts. Handoff lists commit, changed paths, ABI version, test commands/results, deployment evidence, graph warnings and blockers.
