# Graph Report - person-a-core  (2026-12-22)

## Corpus Check
- 49 files · ~35,524 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .toml 1, .lock 1)

## Summary
- 659 nodes · 1195 edges · 25 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b705e494`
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
- Differential.cjs
- EphirumVault
- Person A — Core Vault, Math, Lending Adapters & PQ Reporting
- DepositEscrow
- QueuedShareEscrow
- InvalidState
- InvalidRequest
- _finalize
- Snapshot
- Unauthorized
- landingMotion.ts
- Deposit
- Redeem
- Person A two-tranche implementation task

## God Nodes (most connected - your core abstractions)
1. `EphirumVault` - 101 edges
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
- `EphirumVault` --inherits--> `IEphirumVault`  [EXTRACTED]
  contracts/src/EphirumVault.sol → contracts/src/interfaces/IEphirumVault.sol
- `testFuzzMinSharesRefund()` --calls--> `setBatcher()`  [EXTRACTED]
  contracts/test/core/Core.t.sol → contracts/src/EphirumVault.sol

## Import Cycles
- None detected.

## Communities (25 total, 0 thin omitted)

### Community 0 - "frontend/package.json"
Cohesion: 0.08
Nodes (34): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.1, tsx@^4.23.16, @types/node@^26.6.12, @types/react@^19.3.4 (+26 more)

### Community 1 - "ClaimEscrow"
Cohesion: 0.08
Nodes (41): _ackDeposit(), _ackRedeem(), claimDepositRefund(), claimDepositShares(), claimUnfilledShares(), claimUSDC(), ClaimEscrow, constructor() (+33 more)

### Community 2 - "Landing.tsx"
Cohesion: 0.08
Nodes (39): dependencies, @fontsource/anton@^5.3.1, @fontsource-variable/inter@^5.3.2, lucide-react@^1.95.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8, Illustration() (+31 more)

### Community 3 - "Ephirum v1 architecture and system design"
Cohesion: 0.06
Nodes (29): Accounting and policy, Core vault and custody, Handoff and remaining gates, Run verification, Application, indexing and private reporting, Asset and strategy integration, Build sequence and release gates, Components and trust boundaries (+21 more)

### Community 4 - "App.tsx"
Cohesion: 0.12
Nodes (48): Action(), Borrower(), submit(), CreditApp(), loadScenario(), update(), CreditView, Dashboard() (+40 more)

### Community 5 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, jsx, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+5 more)

### Community 6 - "reference.ts"
Cohesion: 0.08
Nodes (41): frozen, [gross, elapsed, a, p], initial, ledger, mark, result, vector, Policy and integration limits (+33 more)

### Community 7 - "CoreFuzzTest"
Cohesion: 0.10
Nodes (30): CoreTestAsset, burn(), mint(), callbackData, callbackSucceeded, callbackTarget, failTransfer, feeOnTransfer (+22 more)

### Community 8 - "IEphirumVault"
Cohesion: 0.11
Nodes (5): IEphirumVault, Phase, Open, Ready, Sealed

### Community 9 - "contracts/package.json"
Cohesion: 0.06
Nodes (33): { subtask }, { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS }, dependencies, @fhevm/solidity@0.11.1, @openzeppelin/confidential-contracts@0.5.3, @openzeppelin/contracts@5.6.1, devDependencies, chai@4.5.0 (+25 more)

### Community 10 - "CoreTestAsset"
Cohesion: 0.06
Nodes (8): ConfidentialAsset, MockUSDC, TrancheShare, OnlyVault, burn(), mint(), vault, SixDecimalTestAsset

### Community 11 - "Differential.cjs"
Cohesion: 0.10
Nodes (24): hardhat@2.28.6, assert, { ethers }, assert, { ethers, fhevm }, { FhevmType }, assert, assert (+16 more)

### Community 12 - "EphirumVault"
Cohesion: 0.04
Nodes (47): EphirumVault, CloseAborted, abortClose(), ABI_VERSION, allowedBatcher, ALPHA, asset, baseline (+39 more)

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
Cohesion: 0.23
Nodes (14): AccountingLimit, InvalidState, CloseSealed, DepositRequested, FeesCollected, RedeemRequested, TerminalSurplusQuarantined, beginClose() (+6 more)

### Community 17 - "InvalidRequest"
Cohesion: 0.19
Nodes (13): Lifecycle, constructor(), InvalidRequest, BatcherAuthorization, BatchersScheduled, GovernanceProposed, IntakePaused, _checkBatchers() (+5 more)

### Community 18 - "_finalize"
Cohesion: 0.26
Nodes (12): advanceClose(), _bound(), _compliant(), _covered(), _finalize(), _floor(), _plan(), _quote() (+4 more)

### Community 19 - "Snapshot"
Cohesion: 0.20
Nodes (10): Snapshot, assets, fees, gross, loss, markedAt, net, newFee (+2 more)

### Community 20 - "Unauthorized"
Cohesion: 0.40
Nodes (6): Unauthorized, GovernanceAccepted, RequestCanceled, acceptGovernance(), cancelDeposit(), cancelRedeem()

### Community 21 - "landingMotion.ts"
Cohesion: 0.35
Nodes (12): gsap@^3.15.1, addAssembly(), closingMotion(), heroMotion(), manifestoMotion(), pieceMotion, principlesMotion(), revealPhone() (+4 more)

### Community 22 - "Deposit"
Cohesion: 0.40
Nodes (5): Deposit, amount, batcher, minShares, submitted

### Community 23 - "Redeem"
Cohesion: 0.50
Nodes (4): Redeem, amount, batcher, submitted

### Community 24 - "Person A two-tranche implementation task"
Cohesion: 0.40
Nodes (4): Acceptance evidence, Compatibility, Ownership and isolation, Person A two-tranche implementation task

## Knowledge Gaps
- **3 isolated node(s):** `Open`, `Sealed`, `Ready`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 282 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `EphirumVault` connect `EphirumVault` to `ClaimEscrow`, `IEphirumVault`, `CoreTestAsset`, `InvalidState`, `InvalidRequest`, `_finalize`, `Snapshot`, `Unauthorized`, `Deposit`, `Redeem`?**
  _High betweenness centrality (0.164) - this node is a cross-community bridge._
- **What connects `Open`, `Sealed`, `Ready` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07777777777777778 - nodes in this community are weakly interconnected._
- **Why does `Core vault and custody` connect `Ephirum v1 architecture and system design` to `InvalidRequest`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `ClaimEscrow` be split into smaller, more focused modules?**
  _Cohesion score 0.08194905869324474 - nodes in this community are weakly interconnected._
- **Why does `IEphirumVault` connect `IEphirumVault` to `CoreTestAsset`, `_finalize`, `EphirumVault`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `Landing.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07755102040816327 - nodes in this community are weakly interconnected._