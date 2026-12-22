# Person B — Zama Confidentiality Layer, Router, Keeper, Indexer & Frontend

Ephirum v2 two-tranche engineering specification. Target: BNB Smart Chain Testnet, chain ID **97**. Person A owns core/math/adapters/reporting and coordinates shared integration. Person B works in a separate branch and checkout/worktree. This document describes targets, not implemented or verified deployments. Read `AGENTS.md` and the refreshed `graphify-out/GRAPH_REPORT.md` first.

> User-approved revision: only Alpha and Prime, with a 50% Alpha backing floor. This updates the shared specification; Person B still owns and must migrate its code. No consumer compatibility is implied.

## 1. Mission & Scope

Build Zama Protocol **FHEVM / ERC-7984** wrappers `cUSDC`, `cAlpha`, `cPrime`; two `EphirumDepositBatcher` contracts; two custom dual-rate `EphirumRedeemBatcher` contracts supporting partial fills, `f == 0` cancellation/re-wrap and `1e12` dust tracking; and `VaultBatcherConfidentialRouter` with ordered `[Alpha, Prime]` encrypted-zero decoy legs.

Build the TypeScript/`viem` keeper, finality-aware PostgreSQL indexer (optional Goldsky `zama.decrypted_transfers`), and React + `wagmi` + `@zama-fhe/react-sdk/vaults` UI. Use maintained Zama/OpenZeppelin components with pinned, verified imports. The keeper orchestrates; Person A's vault owns economic decisions. Reporting is Person A's independent service.

## 2. Strict File Ownership (Zero Overlap Rule)

**OWNED — allowed to create/edit:**

- `contracts/src/zama/`: `EphirumDepositBatcher.sol`, `EphirumRedeemBatcher.sol`, `TrancheWrappers.sol`, router integration
- `contracts/test/zama/`: mock-vault batcher tests and BSC Testnet integration tests
- `services/keeper/`: TypeScript + `viem` + `@zama-fhe/sdk/node`
- `services/indexer/`: finality-aware PostgreSQL indexer, optional Goldsky configuration
- `apps/web/`: React + `wagmi` + `@zama-fhe/react-sdk/vaults`
- `deployments/bscTestnet.zama.json`: Person B's verified wrapper/batcher/router deployment manifest

**READ-ONLY — import/read only, never edit:**

- `contracts/src/interfaces/IEphirumVault.sol`
- `deployments/bscTestnet.core.json` (written by Person A)
- Root/shared configuration, manifests, lockfiles, docs and canonical Graphify outputs: request changes from Person A. Package/config files wholly inside B-owned directories belong to B.

**FORBIDDEN — never create/edit or generate output inside:**

- `model/`
- `contracts/src/EphirumVault.sol`
- `contracts/src/TrancheShare.sol`
- `contracts/src/escrows/`
- `contracts/src/adapters/`
- `contracts/test/core/`
- `services/reporting/`
- `tools/report-verify/`

Legacy `frontend/`, `contracts/src/ConfidentialAsset.sol`, `contracts/test/vault.cjs` and `contracts/src/test/` are frozen during parallel work. Request an integration migration; do not alter or duplicate them as an unreviewed replacement. Keep mocks inside `contracts/test/zama/`; request shared compiler source-path support if needed.

Use a separate branch/worktree, local Graphify cache, generated output paths, service ports, chain instance and test database. No shared working directory with Person A. Graphify indexes ownership; it does not enforce access. Do not stage A-owned files or generated graphs in a B implementation commit. Person A regenerates canonical graph artifacts after sequential integration.

## 3. Locked Handoff Dependency (`IEphirumVault.sol`)

Proposed ABI v2; freeze with Person A on Day 1. Constants: `ALPHA = 0`, `PRIME = 1`, all plaintext amounts 18 decimals, `SCALE_F = 1e9`, `BPS = 10_000`, `YEAR = 365 days`. The implementation exposes constants; no Solidity interface state variables.

Batchers ONLY request/pull through this agreed interface and consume its authoritative settlement events:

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

`setBatcher` is governance-only, not a batcher/keeper call. Person A authorizes the four batchers through coordinated deployment configuration. Person A must freeze one deposit and one redeem batcher per tranche/epoch so the above events identify a unique batch. No multiple submissions for one tranche/direction/epoch. No next submission before previous deliveries are fully pulled because pull calls have no epoch parameter. Revocation must preserve existing credits.

`requestDeposit` requires underlying allowance, moves public aggregate USDC to deposit custody, and uses an absolute aggregate `minShares`. `requestRedeem` requires share allowance and queues aggregate shares; it does not immediately burn. Pulls consume only the calling batcher's credits, transfer to its nonzero recipient and cannot be replayed. Zero decoys stay confidential and do not submit zero plaintext requests. Never infer confidential deposits from originally requested rather than actually transferred ERC-7984 amounts.

**Day 1 blockers to resolve jointly:** newly minted share delivery, rejected deposit refund/cancellation, overdue request recovery, and keeper phase reads/close progression are absent from the listed ABI. Do not invent selectors or access core storage directly. Agree an additive versioned interface before implementing those paths. The strategy-integrated vault implements the base requests and settlement plus additive draft delivery/recovery APIs. Prime moved from index 2 to 1; the former intermediate slot is removed. Validate ABI_VERSION and the two-element constructor/config arrays; existing three-slot consumers require an owner-led migration. The ABI is unfrozen; do not wire production consumers to it. During close, phase 3 is resumable Unwinding (Aave then Venus); advance until phase 0, not a fixed transaction count. Read the mock/test-only metadata in the core manifest.

In Sprint 2 implement lightweight `MockEphirumVault` inside `contracts/test/zama/` against the shared interface. Model funded credits, one-time pulls and partial/zero fills faithfully; do not reproduce the real waterfall in the mock. Swap in Person A's address from `deployments/bscTestnet.core.json` only after validating chain, asset, share addresses, deployed code and ABI version. A mock pass is not live acceptance.

## 4. Zama Technical Constraints & Hardening Rules

### Network

Target BSC Testnet **97**, LayerZero EID **40102**. Requested integration uses deployed Zama `USDCMock`, `cUSDCMock` and the shared testnet relayer without an API key. Treat these as **unverified requirements**, not supplied deployment facts: verify official registry entries, underlying/decimals, chain bytecode, SDK `bscTestnet` preset, relayer endpoint/auth and public-decryption support before proceeding.

The currently pinned `@fhevm/solidity` 0.11.1 `ZamaEthereumConfig` only handles chain IDs 1, 11155111 and 31337; it rejects 97. Never point Ethereum host addresses at BSC or invent a network configuration. If support cannot be verified, continue local mock tests and report BSC integration blocked. Do not silently change the target chain. Verify actual package exports for `@zama-fhe/react-sdk/vaults`, `@zama-fhe/sdk/node` and upstream batcher/router classes before importing; API names may differ by pinned version. Sources: https://www.zama.org/confidential-vaults , https://www.npmjs.com/package/@zama-fhe/react-sdk , and the installed pinned package source.

### Decimal scaling

`WRAPPER_RATE = 10**12`: 18-decimal underlying or shares become six-decimal encrypted `euint64` ERC-7984 units. Check actual token decimals before wrapping. Keep `amount % 1e12` in explicit per-batcher/per-asset `dustReserve` and per-batch reconciliation. Spendable balance must exclude all earlier dust and other batches' delivery reserves. Never sweep unrelated `balanceOf` into the next batch. Underlying and share dust are different token quantities.

### Dual-rate partial fills (`EphirumRedeemBatcher`)

For actual nonzero confidential input units `unwrappedIn`, after verified settlement, pull funded USDC and unfilled shares exactly once. Wrap only deliverable multiples of `1e12`; reserve remainders. Freeze:

```text
payoutRate   = floor(wrappedUSDCOut * 1e9 / unwrappedIn)
unfilledRate = floor(wrappedUnfilledSharesOut * 1e9 / unwrappedIn)
payout      = floor(encryptedInput * payoutRate / 1e9)
returned    = floor(encryptedInput * unfilledRate / 1e9)
```

Rates are nine-decimal scaling integers, **not** basis points or APR. Validate their uint64 bounds explicitly. Widen encrypted input to `euint128` BEFORE multiplying by the public rate and dividing by `1e9`. Safely bound/downcast the result to `euint64` using the installed supported APIs. Retain necessary contract/user ACL permissions for stored handles and outputs. Claims must consume individual entitlements once and keep rate-rounding remainder reserved until an agreed dust policy reconciles it.

### `f == 0` & zero-rate guard

If `fundedUSDC == 0` or `wrappedOut * 1e9 < unwrappedIn`, require a safe cancellation/re-wrap path rather than an irreversible revert. **Cancellation means untouched shares only.** At true zero fill, verify zero shares burned, pull all unfilled shares, re-wrap them and enter `Cancel` with no USDC entitlement.

If a partial fill has ALREADY burned shares, they cannot be re-created or re-wrapped. In that case preserve funded USDC plus only the actual unfilled-share entitlement; never label the operation a full refund. Coordinate a pre-burn zero-rate admission guard with Person A, or a versioned funded-dust distribution policy, before shipping. Zero-NAV burns and nonzero payouts rounding to zero rates require explicit jointly tested policy. This is a release blocker, not permission to strand claims or discard value.

### Router decoy invariant

Always push and exit through exactly **[Alpha, Prime]**, including encrypted-zero legs for unchosen tranches. Apply the same ordering to joins, quits, claims, cancellation and decryption scheduling. Never expose a single-tranche fast-exit button. Keep operators scoped and expiring; zero/expired/revoked operator paths must be tested. Do not log selected tranche, encrypted input plaintext or wallet decryption material to analytics/backends. Decoy routing does not prove anonymity: timing, public shielding, aggregates and small batches can leak information.

### Batcher safety

Guard `type(uint64).max` wrapper supply headroom including pending wraps/reserved balances. Mark external join/claim entry wrappers `nonReentrant` where supported by their actual parent contracts; avoid nested use of the same reentrancy guard. Never assume ERC-7984 reverts on insufficient balance: it can clamp the transferred amount to zero. Account from the returned actual encrypted amount, never the requested amount.

Seal/dispatch each batch once; open a separate next intake without reusing frozen totals. Verify decryption proofs against the stored batch aggregate handle and its actual token/chain context; reject replay and wrong-stage callbacks. Never accept a caller-selected replacement handle. Reject unauthorized ACL access. Permissionless orchestration must not allow modifying beneficiaries, fee rates or frozen settlement prices. Resume funded states idempotently after keeper failure.

## 5. Sprint Checklist & Verification Gates

### Sprint 1 — SDK and network proof

- Scaffold `apps/web/` with React/wagmi and the verified SDK vault entry point and `bscTestnet` preset if exported by the chosen version.
- Verify `USDCMock`/`cUSDCMock` addresses, underlying, decimals, registry provenance, deployed bytecode and relayer access on chain 97. Record blockers rather than using fabricated addresses or presets.
- Coordinate shared package/config changes with Person A; no root lockfile edits from this track.

### Sprint 2 — wrappers and batchers

- Build `cAlpha`, `cPrime`, two deposit batchers and two dual-rate redeem batchers against `MockEphirumVault`.
- Cover encrypted-zero legs, actual zero transfers, invalid/wrong-contract proofs, unauthorized decryption, operator expiry, euint128 multiplication/scaling, uint64 headroom, full/partial/zero fills, zero-rate behavior, one-time claims and exactly isolated `1e12` dust.
- Confirm both ABI copies match the shared interface; shared-interface updates require Person A coordination and a version bump after freeze.

### Sprint 3 — router, keeper and indexing

- Integrate verified `VaultBatcherConfidentialRouter` APIs with invariant ordering; do not invent missing imports.
- Keeper progresses `dispatchBatch` → `dispatchBatchCallback` → agreed vault close progression → output wrapping/freeze → claim readiness. Treat these names as target operations until verified against pinned dependencies and the agreed close API.
- Simulate transactions, wait for confirmations, persist cursors, retry idempotently, and resume after a crash at each boundary. Distinguish pending/mined/finalized/failed; never collect/report an unfunded entitlement.
- Index finalized block/hash/log-index identities, rollback reorganizations, reconcile events with direct contract reads and deduplicate replay. Never index confidential user data into public tables. Optional Goldsky `zama.decrypted_transfers` requires verified schema/availability and appropriate disclosure policy; it is not a liveness dependency.

### Sprint 4 — integrated user flow and deployment

- Validate Person A's real `deployments/bscTestnet.core.json`; finish **Shield → Join → Decrypt → Claim** and refund/cancel/unfilled-share flows with visible pending/finalized states.
- Support EIP-5792 `wallet_sendCalls` for exit approvals when the wallet advertises support; use an explicit sequential transaction fallback otherwise. Test chain switching, rejection, partial submission and retries.
- Display low-anonymity batch and public shield/unshield amount warnings without logging selected tranche. Decrypt client-side only after explicit user authorization. Preserve two-leg exit invariants.
- Test actual supported browser wallet/viewport and a real integrated testnet round trip when network support exists. Record receipts separately from mock tests.
- Write only verified wrapper/batcher/router addresses, chain ID 97, asset/core references, ABI version, block/hash, source commit and receipts to `deployments/bscTestnet.zama.json`; no secrets or invented entries.

## 6. Agent Execution Rules

Never touch Person A's directories; never rewrite `EphirumVault` waterfall math in FHE. Import the frozen interface only. Never log selected tranches client-side or in backend analytics. Always test `f == 0`, partial fills, zero rates and `1e12` dust before handoff, plus proof binding, ACL isolation, replay and overflow boundaries.

Use only verified installed imports/APIs. Do not publish unsupported BSC configuration as working. Run the scoped Zama/service/frontend checks applicable to changed owned files; report exact commands and failures. No unrelated code generation into another track's tree.

Refresh the local graph after pulling and after source edits. Submit source commits and graph-refresh results to Person A; do not commit canonical graph artifacts from this track. Person A regenerates the shared graph after sequential integration. Handoff includes commit, owned changed paths, ABI version, checks, deployment evidence, graph warnings and blockers.
