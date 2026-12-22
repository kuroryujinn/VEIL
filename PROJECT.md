# Ephirum v2 — Confidential Two-Tranche Yield Vault on BNB Chain

> Confidential user positions on top of an auditable two-tranche lending vault using Zama FHEVM / ERC-7984, Aave V3, and Venus Core.

This document records the proposed design and roadmap. Network availability, protocol interfaces, deployment addresses, and standards references below are supplied planning assumptions, not verified deployment evidence.

## 1. Executive summary

`EphirumVault` pools stablecoins in one accounting vault with supply-only Aave V3 and Venus Core strategies. Two transferable, 18-decimal ERC-20 share classes allocate return and loss:

| Tranche | Yield priority | Loss priority |
| --- | --- | --- |
| Prime | First, up to period target | Last |
| Alpha | Uncapped residual | First |

Alpha absorbs the entire loss until its NAV is zero; only subsequent losses reach Prime. The 50% Alpha cushion restricts flows, not the loss waterfall. Prime receives a 3.65% annual target from actual available gains, not a guaranteed debt; Alpha receives the residual after the 10% performance fee.

The hybrid confidential-batch / plaintext-ledger design follows Zama's Confidential Vault pattern. Individual balances and request amounts use encrypted `euint64` ERC-7984 tokens. Two ordered router legs with encrypted-zero decoys aim to conceal tranche choice. Each weekly tranche batch publicly decrypts only its aggregate through Gateway/KMS and settles against the plaintext vault. Wallet addresses, aggregate solvency, and settlement remain public. Selective disclosure is intended through Zama ACL permissions; time-limited access requires explicit implementation and review.

Included: vault, two share tokens, three custody escrows, two adapters, three confidential wrappers, one router, two deposit batchers, two custom redeem batchers, keeper, finalized indexer, frontend, and off-chain PQ reporting. Deferred: on-chain PQ wallet verification, PQ governance multisig, account abstraction, leverage, bridges, AMM LP positions, and discretionary reward sales.

## 2. Architecture and responsibilities

```mermaid
flowchart LR
    U[Wallet and Zama SDK] --> CW[cUSDC wrapper]
    U --> R[Ownerless stateless two-leg router]
    R --> DB[Two deposit batchers]
    R --> RB[Two redeem batchers]
    K[Gateway / KMS aggregate decryption] <--> DB
    K <--> RB
    DB --> V[EphirumVault]
    RB --> V
    V --> T[Two TrancheShare tokens and wrappers]
    V --> E[Deposit / queued-share / claim escrows]
    V --> A[Aave V3 adapter]
    V --> B[Venus Core adapter]
    G[Timelocked governance] --> V
    V --> I[Finalized indexer]
    DB --> I
    RB --> I
    I --> UI[React / wagmi / Zama SDK]
    I --> PQ[Off-chain PQ reporting]
```

| Component | Count | Responsibility |
| --- | --- | --- |
| cUSDC | 1 | ERC7984ERC20Wrapper: 18-decimal USDC to 6-decimal encrypted units, rate `1e12` |
| cAlpha / cPrime | 2 | Wrap 18-decimal tranche shares at rate `1e12` |
| VaultBatcherConfidentialRouter | 1 | Stateless ownerless fan-out across `[Alpha, Prime]`, including encrypted-zero legs |
| EphirumDepositBatcher | 2 | Extend DepositVaultBatcherConfidential; sum encrypted joins, unwrap aggregate, request deposit, wrap minted shares, encrypted claims |
| EphirumRedeemBatcher | 2 | Extend AsyncRedeemVaultBatcherConfidential with dual-rate partial fills, cancellation and dust reserves |
| EphirumVault | 1 | Immutable ledger, epoch close engine, assets `A[t]`, request IDs, caps, fees, loss carryforward, settlement; allowlisted batcher requests only |
| TrancheShare | 2 | ERC-20; vault is sole minter/burner |
| Custody escrows | 3 | Pending deposits/refunds; queued shares/delivery balances; funded claims isolated from pool losses |
| AaveV3Adapter / VenusCoreAdapter | 2 | Vault-only supply wrappers; unwind idle cash → Aave → Venus |
| Keeper / indexer / frontend | Off-chain | TypeScript + viem; finality-aware PostgreSQL, optional Goldsky; React + wagmi + Zama SDK |
| PQ reporting / verifier | Off-chain | ML-DSA-65 signed manifests and ML-KEM-768 CMS encrypted reports, independent of close liveness |

## 3. Privacy boundary

| Encrypted on-chain | Public on-chain |
| --- | --- |
| Individual confidential token balances | Addresses and timestamps |
| Individual deposits and redemptions | Epoch/batch ID and direction |
| Tranche selection through decoy routing, subject to metadata leakage | Decrypted aggregate per tranche per epoch |
| Individual claims and unfilled amounts | Frozen `(A[t], S[t])`, fill fraction and batch rates |
| Confidential transfer amounts | Wrap/unwrap amounts, strategy positions, fees, coverage |

Insufficient confidential balances may clamp transfers to zero. Low-participant batches can reveal individual values through their aggregates. Shield ahead of requests to reduce timing correlation; do not log tranche selection in analytics.

## 4. Network and asset pinning

- Development target: BNB Smart Chain testnet, chain ID `97`, LayerZero EID `40102`; proposed Zama USDCMock/cUSDCMock and testnet relayer.
- Mainnet target: Q1 2027, chain ID `56`, LayerZero EID `30102`; proposed 18-decimal Binance-Peg USDC `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`, Aave Pool/aUSDC, Venus Comptroller/vUSDC. Pin verified addresses before promotion.
- Confidential wrappers use 6-decimal `euint64` units. Track every `amount % 1e12` in explicit batcher `dustReserve`, never the next batch's spendable balance.

## 5. Accounting and close math

Use exact base-unit integer arithmetic. After unwinds, mark gross active assets `G`. Let `N0` be the prior finalized net baseline and `L` accrued unpaid fees:

```text
effectiveL = min(G, L)
P = G - effectiveL - N0
```

Permanently waive unpaid fees above `G`. Negative `P` increases pooled loss carryforward and cascades Alpha → Prime. Positive `P` consumes carryforward before charging the configured performance fee on the remainder. Allocate `P - newFee` to Prime target, then Alpha residual. Targets use prior post-settlement assets and `elapsedSeconds / 365 days`; shortfalls expire. If Alpha has no shares, residual goes to the most junior live tranche.

```text
preFlowNet = G - effectiveL - newFee
N1 = preFlowNet - fundedExitUSDC - sweptRoundingDust + acceptedUSDC
```

For positive NAV, mint `floor(deposit * S / A)` and pay `floor(burn * A / S)`. An empty tranche (`S == 0 && A == 0`) opens at 1 USDC/share. Keep rounding dust in live tranches; after the final share burns, sweep residual outside active assets without charging a fee.

Coverage floors, enforced with exact cross multiplication:

```text
Alpha / total >= 50%
```

Use a common fill fraction `f` on a 9-decimal grid, capped at one, available cash divided by requested payouts, and each linear coverage bound:

```text
R - f * X[R] >= b * (total - f * sum(X))
```

Validate rounded payouts, final-share dust, actual cash and coverage. If the candidate fails, try `f / 2` once; otherwise commit zero and carry requests forward. A policy breach enters recovery: stop deployments and ordinary deposits; breached ratios use their current value as the floor, compliant ratios retain configured floors.

## 6. Weekly epoch lifecycle

| Phase | Confidential layer | Vault / caller |
| --- | --- | --- |
| 1. Intake | Shield ahead of time; ordered two-leg joins/exits; time-bound operators; quit all legs while Pending | Requests remain encrypted; accounting reads remain open; user |
| 2. Dispatch/seal | At weekly UTC cutoff/minBatchAge, dispatch locks batch, opens next intake, starts aggregate unwrap | Seal eligibility; block supply/fee collection; unwind idle → Aave → Venus; permissionless dispatch/seal, allocator unwind |
| 3. Decrypt/submit | Callback verifies decryption proof, scales aggregate by `1e12` | Up to two deposit and two redeem requests; permissionless |
| 4. Close | Batchers wait Dispatched | Mark → plan → commit funded claims → apply exits → deposits Alpha/Prime → finalize; permissionless |
| 5. Wrap/freeze | Pull tokens; reserve dust; wrap proceeds/unfilled shares; freeze 9-decimal payout/unfilled rates; emit finalized/canceled | Clear epoch escrows; advance baseline; permissionless |
| 6. Claim/audit | Two-leg claims, compute with encrypted `euint128` before safe downcast | Independent PQ worker signs/encrypts finalized evidence; permissionless claims/recovery |

### Dual-rate redeem sketch

```solidity
struct EpochRedeemRates {
    uint64 payoutRate;   // cUSDC per input cShare, scaled 1e9
    uint64 unfilledRate; // returned cShare per input cShare, scaled 1e9
    uint256 dustUSDC;
    uint256 dustShares;
    bool finalized;
}
```

Callback submits `uint256(cleartextShares) * 1e12` to `requestRedeem`. After vault finalization, pull funded USDC and unfilled shares. A zero-fill path cancels and rewraps all shares. Otherwise reserve sub-`1e12` dust, wrap deliverable amounts, and guard zero-output/rate paths before freezing rates. Claims compute encrypted input times each rate in `euint128`, divide by `1e9`, safely downcast, then confidentially transfer both outputs.

## 7. Controls

- Timelocked multisig: bounded policies, adapter allowlisting, scoped expiring impairment marks with public events, wind-down; no arbitrary user-credit transfers.
- Emergency role: pause deposits/supplies while preserving custody unwinds and claim pulls.
- Liveness: permissionless abort of overdue unfunded closes with refunds/share release; funded closes resume from persisted state.
- Batchers: guard uint64 wrapper capacity, explicit cancellation paths, dust isolation, external-flow reentrancy, and identical ordered legs for joins/exits/quits/decryption.
- Reporting: decoupled ML-DSA-65 (FIPS 204) signatures and CMS AuthEnvelopedData using ML-KEM-768 (FIPS 203; supplied references RFC 9629/RFC 9936). Verify library interoperability and exact standards before implementation.

## 8. Proposed repository layout

```text
ephirum/
├── model/                 # Integer reference model and shared fixtures
├── contracts/
│   ├── src/
│   │   ├── EphirumVault.sol
│   │   ├── TrancheShare.sol
│   │   ├── escrows/
│   │   ├── adapters/
│   │   └── zama/
│   └── test/              # Foundry, differential fuzz, BSC forks
├── services/
│   ├── keeper/
│   ├── indexer/
│   └── reporting/
├── tools/report-verify/
└── apps/web/
```

This is the intended layout; the current repository may use different paths.

## 9. Roadmap and verification gates

| Milestone | Deliverable | Gate |
| --- | --- | --- |
| 1. Reference model | Integer accounting and shared fixtures | 103,600 / 400 fee; 18,000 loss to 82,000; carryforward; 12,000 / 20,000 partial fill; fee waiver; zero NAV; dust |
| 2. Core | Vault, shares, escrows, mock adapters, batcher gating | Differential fuzz; backing; one-time pulls; final-share dust bounds |
| 3. Zama testnet | Wrappers, deposit/redeem batchers, router | Encrypted joins, aggregate proofs, euint128 claims, zero-fill rewrap, dust isolation |
| 4. App/services | UI, keeper, indexer | Mid-close restart; EIP-5792 wallet_sendCalls approvals; direct-read reconciliation |
| 5. PQ reporting | Worker and verifier CLI | Multi-recipient decrypt; corrupted ciphertext/context rejection; key rotation; close with reporting offline |
| 6. Mainnet promotion | Pinned forks, audit, capped pilot | Gas sizing; pause/stale-mark/outage/wind-down drills; verified Zama BSC mainnet availability |
