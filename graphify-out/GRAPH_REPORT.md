# Graph Report - person-a-core  (2026-12-22)

## Corpus Check
- 48 files · ~34,857 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .toml 1, .lock 1)

## Summary
- 653 nodes · 1184 edges · 25 communities (24 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `633fddc5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- frontend/package.json
- ClaimEscrow
- Landing.tsx
- Ephirum v1 architecture and system design
- App.tsx
- compilerOptions
- reference.ts
- CoreFuzzTest
- IEphirumVault
- contracts/package.json
- CoreTestAsset
- Ephirum v1 — Confidential Three-Tranche Yield Vault on BNB Chain
- EphirumVault
- Person A — Core Vault, Math, Lending Adapters & PQ Reporting
- DepositEscrow
- QueuedShareEscrow
- InvalidState
- InvalidRequest
- _finalize
- Snapshot
- Unauthorized
- TrancheShare
- Deposit
- Redeem
- CORE_WORK.md

## God Nodes (most connected - your core abstractions)
1. `EphirumVault` - 104 edges
2. `ClaimEscrow` - 23 edges
3. `DepositEscrow` - 21 edges
4. `QueuedShareEscrow` - 21 edges
5. `_finalize()` - 20 edges
6. `IEphirumVault` - 20 edges
7. `CreditApp()` - 17 edges
8. `Borrower()` - 16 edges
9. `CoreTestAsset` - 15 edges
10. `AggregateBatcher` - 15 edges

## Surprising Connections (you probably didn't know these)
- `Accounting and policy` --references--> `quarantineTerminalSurplus()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `Lifecycle` --references--> `scheduleBatchers()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `Policy and integration limits` --references--> `markTranches()`  [INFERRED]
  model/README.md → model/tranches.ts
- `_finalize()` --calls--> `DepositSettled`  [EXTRACTED]
  contracts/src/EphirumVault.sol → contracts/src/interfaces/IEphirumVault.sol
- `_finalize()` --calls--> `RedeemSettled`  [EXTRACTED]
  contracts/src/EphirumVault.sol → contracts/src/interfaces/IEphirumVault.sol

## Import Cycles
- None detected.

## Communities (25 total, 1 thin omitted)

### Community 0 - "frontend/package.json"
Cohesion: 0.08
Nodes (34): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.1, tsx@^4.23.16, @types/node@^26.6.12, @types/react@^19.3.4 (+26 more)

### Community 1 - "ClaimEscrow"
Cohesion: 0.08
Nodes (40): _ackDeposit(), _ackRedeem(), claimDepositRefund(), claimDepositShares(), claimUnfilledShares(), claimUSDC(), ClaimEscrow, constructor() (+32 more)

### Community 2 - "Landing.tsx"
Cohesion: 0.07
Nodes (51): dependencies, @fontsource/anton@^5.3.1, @fontsource-variable/inter@^5.3.2, gsap@^3.15.1, lucide-react@^1.95.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8 (+43 more)

### Community 3 - "Ephirum v1 architecture and system design"
Cohesion: 0.10
Nodes (18): Accounting and policy, Core vault and custody, Handoff and remaining gates, Run verification, Application, indexing and private reporting, Asset and strategy integration, Build sequence and release gates, Components and trust boundaries (+10 more)

### Community 4 - "App.tsx"
Cohesion: 0.12
Nodes (48): Action(), Borrower(), submit(), CreditApp(), loadScenario(), update(), CreditView, Dashboard() (+40 more)

### Community 5 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, jsx, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+5 more)

### Community 6 - "reference.ts"
Cohesion: 0.06
Nodes (57): assert, { ethers }, assert, assert, { ethers }, frozen, [gross, elapsed, a, c, p], initial (+49 more)

### Community 7 - "CoreFuzzTest"
Cohesion: 0.17
Nodes (24): DepositRequested, requestDeposit(), burn(), mint(), CoreFuzzTest, _close(), setUp(), testFuzzConservation() (+16 more)

### Community 8 - "IEphirumVault"
Cohesion: 0.10
Nodes (7): IEphirumVault, Phase, Open, Ready, Sealed, DepositSettled, RedeemSettled

### Community 9 - "contracts/package.json"
Cohesion: 0.05
Nodes (38): { subtask }, { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS }, dependencies, @fhevm/solidity@0.11.1, @openzeppelin/confidential-contracts@0.5.3, @openzeppelin/contracts@5.6.1, devDependencies, chai@4.5.0 (+30 more)

### Community 10 - "CoreTestAsset"
Cohesion: 0.05
Nodes (11): ConfidentialAsset, MockUSDC, CoreTestAsset, callbackData, callbackSucceeded, callbackTarget, failTransfer, feeOnTransfer (+3 more)

### Community 11 - "Ephirum v1 — Confidential Three-Tranche Yield Vault on BNB Chain"
Cohesion: 0.17
Nodes (11): 1. Executive summary, 2. Architecture and responsibilities, 3. Privacy boundary, 4. Network and asset pinning, 5. Accounting and close math, 6. Weekly epoch lifecycle, 7. Controls, 8. Proposed repository layout (+3 more)

### Community 12 - "EphirumVault"
Cohesion: 0.04
Nodes (48): EphirumVault, ABI_VERSION, allowedBatcher, ALPHA, asset, baseline, BPS, claimEscrow (+40 more)

### Community 13 - "Person A — Core Vault, Math, Lending Adapters & PQ Reporting"
Cohesion: 0.06
Nodes (33): Graphify, Mandatory skills, Multiple agents and worktree isolation, Project guidance, Two-person track ownership (mandatory), 1. Mission & Scope, 2. Strict File Ownership (Zero Overlap Rule), 3. Locked Handoff Interface (`IEphirumVault.sol`) (+25 more)

### Community 14 - "DepositEscrow"
Cohesion: 0.19
Nodes (20): DepositEscrow, constructor(), InsufficientLocked, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord, ZeroAddress (+12 more)

### Community 15 - "QueuedShareEscrow"
Cohesion: 0.21
Nodes (20): QueuedShareEscrow, constructor(), InsufficientQueued, InvalidTranche, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord (+12 more)

### Community 16 - "InvalidState"
Cohesion: 0.19
Nodes (15): AccountingLimit, InvalidState, CloseAborted, CloseSealed, FeesCollected, RedeemRequested, TerminalSurplusQuarantined, abortClose() (+7 more)

### Community 17 - "InvalidRequest"
Cohesion: 0.19
Nodes (13): Lifecycle, constructor(), InvalidRequest, BatcherAuthorization, BatchersScheduled, GovernanceProposed, IntakePaused, _checkBatchers() (+5 more)

### Community 18 - "_finalize"
Cohesion: 0.33
Nodes (10): advanceClose(), _bound(), _compliant(), _covered(), _finalize(), _floor(), _plan(), _quote() (+2 more)

### Community 19 - "Snapshot"
Cohesion: 0.20
Nodes (10): Snapshot, assets, fees, gross, loss, markedAt, net, newFee (+2 more)

### Community 20 - "Unauthorized"
Cohesion: 0.40
Nodes (6): Unauthorized, GovernanceAccepted, RequestCanceled, acceptGovernance(), cancelDeposit(), cancelRedeem()

### Community 21 - "TrancheShare"
Cohesion: 0.47
Nodes (5): TrancheShare, OnlyVault, burn(), mint(), vault

### Community 22 - "Deposit"
Cohesion: 0.40
Nodes (5): Deposit, amount, batcher, minShares, submitted

### Community 23 - "Redeem"
Cohesion: 0.50
Nodes (4): Redeem, amount, batcher, submitted

## Knowledge Gaps
- **3 isolated node(s):** `Open`, `Sealed`, `Ready`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 279 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `EphirumVault` connect `EphirumVault` to `ClaimEscrow`, `CoreFuzzTest`, `IEphirumVault`, `CoreTestAsset`, `InvalidState`, `InvalidRequest`, `_finalize`, `Snapshot`, `Unauthorized`, `Deposit`, `Redeem`?**
  _High betweenness centrality (0.157) - this node is a cross-community bridge._
- **What connects `Open`, `Sealed`, `Ready` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07777777777777778 - nodes in this community are weakly interconnected._
- **Why does `hardhat` connect `contracts/package.json` to `reference.ts`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `ClaimEscrow` be split into smaller, more focused modules?**
  _Cohesion score 0.08362369337979095 - nodes in this community are weakly interconnected._
- **Why does `IEphirumVault` connect `IEphirumVault` to `CoreTestAsset`, `_finalize`, `EphirumVault`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `Landing.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06502816180235535 - nodes in this community are weakly interconnected._