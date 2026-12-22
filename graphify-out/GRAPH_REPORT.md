# Graph Report - VEIL  (2026-12-22)

## Corpus Check
- 67 files · ~51,576 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 2, .toml 1, .lock 1)

## Summary
- 1010 nodes · 1895 edges · 47 communities (45 shown, 2 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `47e08c5c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- wallet.ts
- Landing.tsx
- Ephirum v1 architecture and system design
- App.tsx
- compilerOptions
- tranches.ts
- landingMotion.ts
- QueuedShareEscrow
- contracts/package.json
- TrancheShare
- hardhat.config.cjs
- EphirumVault
- Person A — Core Vault, Math, Lending Adapters & PQ Reporting
- 4. Zama Technical Constraints & Hardening Rules
- MockVenusMarket
- open
- onlyGovernance
- _finalize
- Snapshot
- StrategyBook
- landingMotion.ts
- Deposit
- Redeem
- Person A completed vault integration
- MockSwapRouter
- AaveV3Adapter
- PancakeSwapV3Adapter
- VenusCoreAdapter
- main
- main.tsx
- MockAaveMarket
- AggregateBatcher
- mint
- CoreTestAsset
- IVenusCoreToken
- ERC20
- testnetDeploy.cts
- wallet.ts
- scripts
- InvalidState
- EphirumVault.sol
- AaveV3AdapterTest
- Escrows.cjs
- scripts
- CoreTimelock
- Person A vault handoff

## God Nodes (most connected - your core abstractions)
1. `EphirumVault` - 120 edges
2. `StrategyBook` - 57 edges
3. `MockVenusMarket` - 31 edges
4. `ClaimEscrow` - 23 edges
5. `DepositEscrow` - 21 edges
6. `supply()` - 21 edges
7. `VenusCoreAdapter` - 21 edges
8. `QueuedShareEscrow` - 21 edges
9. `IEphirumVault` - 21 edges
10. `AaveV3Adapter` - 20 edges

## Surprising Connections (you probably didn't know these)
- `Two-tranche reference calculations` --references--> `unpaidFees()`  [INFERRED]
  model/README.md → contracts/src/adapters/StrategyBook.sol
- `Strategy custody and controls` --references--> `initializeStrategies()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `Close and exit flow` --references--> `startWindDown()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `Policy and integration limits` --references--> `markTranches()`  [INFERRED]
  model/README.md → model/tranches.ts
- `balanceOf()` --calls--> `balanceOf()`  [EXTRACTED]
  contracts/test/core/StrategyMarkets.sol → contracts/src/adapters/VenusCoreAdapter.sol

## Import Cycles
- None detected.

## Communities (47 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.10
Nodes (27): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.1, tsx@^4.23.16, @types/node@^26.6.12, @types/react@^19.3.4 (+19 more)

### Community 1 - "wallet.ts"
Cohesion: 0.18
Nodes (22): ClaimEscrow, constructor(), InvalidTranche, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord, ZeroAddress (+14 more)

### Community 2 - "Landing.tsx"
Cohesion: 0.19
Nodes (20): Illustration(), Coin(), Faq(), Footer(), Hero(), Manifesto(), modules, principles (+12 more)

### Community 3 - "Ephirum v1 architecture and system design"
Cohesion: 0.06
Nodes (30): Network and mock yield, Person B handoff, Strategy custody and controls, Two-tranche testnet vault, Verification and deployment, Application, indexing and private reporting, Asset and strategy integration, Build sequence and release gates (+22 more)

### Community 4 - "App.tsx"
Cohesion: 0.12
Nodes (48): Action(), Borrower(), submit(), CreditApp(), loadScenario(), update(), CreditView, Dashboard() (+40 more)

### Community 5 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, jsx, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+5 more)

### Community 6 - "tranches.ts"
Cohesion: 0.08
Nodes (45): frozen, [gross, elapsed, a, p], initial, ledger, mark, result, vector, Policy and integration limits (+37 more)

### Community 7 - "landingMotion.ts"
Cohesion: 0.19
Nodes (20): CoreFuzzTest, _close(), setUp(), testFuzzConservation(), testFuzzDifferentialBigInt(), testFuzzLossAndRecovery(), testFuzzMinSharesRefund(), batchers (+12 more)

### Community 8 - "QueuedShareEscrow"
Cohesion: 0.06
Nodes (35): _finalize(), QueuedShareEscrow, constructor(), InsufficientQueued, InvalidTranche, NothingToClaim, OnlyVault, TransferMismatch (+27 more)

### Community 9 - "contracts/package.json"
Cohesion: 0.21
Nodes (11): dependencies, @fhevm/solidity@0.11.1, @openzeppelin/confidential-contracts@0.5.3, @openzeppelin/contracts@5.6.1, tsx@4.23.16, tsx, name, private (+3 more)

### Community 10 - "TrancheShare"
Cohesion: 0.09
Nodes (32): assert, { ethers }, assert, { ethers, fhevm }, { FhevmType }, assert, assert, { ethers } (+24 more)

### Community 11 - "hardhat.config.cjs"
Cohesion: 0.18
Nodes (10): { subtask }, { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS }, devDependencies, @fhevm/hardhat-plugin@0.4.2, hardhat@2.28.6, @nomicfoundation/hardhat-ethers@3.1.3, solc@0.8.34, @fhevm/hardhat-plugin (+2 more)

### Community 12 - "EphirumVault"
Cohesion: 0.04
Nodes (55): EphirumVault, GovernanceAccepted, acceptGovernance(), ABI_VERSION, allowedBatcher, ALPHA, asset, baseline (+47 more)

### Community 13 - "Person A — Core Vault, Math, Lending Adapters & PQ Reporting"
Cohesion: 0.06
Nodes (33): Graphify, Mandatory skills, Multiple agents and worktree isolation, Project guidance, Two-person track ownership (mandatory), 1. Mission & Scope, 2. Strict File Ownership (Zero Overlap Rule), 3. Locked Handoff Interface (`IEphirumVault.sol`) (+25 more)

### Community 14 - "4. Zama Technical Constraints & Hardening Rules"
Cohesion: 0.19
Nodes (20): DepositEscrow, constructor(), InsufficientLocked, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord, ZeroAddress (+12 more)

### Community 15 - "MockVenusMarket"
Cohesion: 0.09
Nodes (16): MockVenusMarket, balanceOf(), configureLiquidity(), setListed(), setReturnCode(), accrueCalls, exchangeRateStored, failWithdraw (+8 more)

### Community 16 - "open"
Cohesion: 0.18
Nodes (19): hasImpairment(), constructor(), InvalidRequest, Unauthorized, UnsupportedChain, BatchersScheduled, DepositRequested, FeesCollected (+11 more)

### Community 17 - "onlyGovernance"
Cohesion: 0.22
Nodes (10): Close and exit flow, BatcherAuthorization, GovernanceProposed, IntakePaused, WindDownStarted, proposeGovernance(), setBatcher(), setPaused() (+2 more)

### Community 18 - "_finalize"
Cohesion: 0.27
Nodes (10): hasPositions(), UnwindAttempted, advanceClose(), _bound(), _covered(), _floor(), _plan(), _quote() (+2 more)

### Community 19 - "Snapshot"
Cohesion: 0.20
Nodes (10): Snapshot, assets, fees, gross, loss, markedAt, net, newFee (+2 more)

### Community 20 - "StrategyBook"
Cohesion: 0.05
Nodes (80): StrategyBook, constructor(), InvalidConfiguration, TransferMismatch, Unauthorized, Unavailable, AdapterActivated, AdapterQueued (+72 more)

### Community 21 - "landingMotion.ts"
Cohesion: 0.45
Nodes (10): addAssembly(), closingMotion(), heroMotion(), manifestoMotion(), pieceMotion, principlesMotion(), revealPhone(), select() (+2 more)

### Community 22 - "Deposit"
Cohesion: 0.40
Nodes (5): Deposit, amount, batcher, minShares, submitted

### Community 23 - "Redeem"
Cohesion: 0.50
Nodes (4): Redeem, amount, batcher, submitted

### Community 24 - "Person A completed vault integration"
Cohesion: 0.40
Nodes (4): Acceptance and technical choices, BSC testnet chain 97 deployment evidence, Ownership and delegation, Person A completed vault integration

### Community 25 - "MockSwapRouter"
Cohesion: 0.06
Nodes (32): IPancakeV3SwapRouter, exactInputSingle(), ExactInputSingleParams, amountIn, amountOutMinimum, deadline, fee, recipient (+24 more)

### Community 26 - "AaveV3Adapter"
Cohesion: 0.12
Nodes (25): AaveV3Adapter, constructor(), UnexpectedReceipt, UnexpectedWithdrawal, ZeroAmount, Supplied, Withdrawn, estimatedWithdrawableAssets() (+17 more)

### Community 27 - "PancakeSwapV3Adapter"
Cohesion: 0.15
Nodes (19): PancakeSwapV3Adapter, constructor(), ExpiredSwap, InsufficientOutput, ZeroAmount, Swapped, swapExactInput(), fee (+11 more)

### Community 28 - "VenusCoreAdapter"
Cohesion: 0.15
Nodes (29): VenusCoreAdapter, UnexpectedReceipt, UnexpectedWithdrawal, VenusError, ZeroAmount, Supplied, Withdrawn, _accrue() (+21 more)

### Community 29 - "main"
Cohesion: 0.43
Nodes (6): artifact(), main(), close(), deploy(), step(), writeJSON()

### Community 30 - "main.tsx"
Cohesion: 0.15
Nodes (15): dependencies, @fontsource/anton@^5.3.1, @fontsource-variable/inter@^5.3.2, gsap@^3.15.1, lucide-react@^1.95.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8 (+7 more)

### Community 31 - "MockAaveMarket"
Cohesion: 0.17
Nodes (7): MockAaveMarket, asset, configuration, failWithdraw, receipt, virtualCash, wrongReport

### Community 32 - "AggregateBatcher"
Cohesion: 0.15
Nodes (19): _ackDeposit(), _ackRedeem(), claimDepositRefund(), claimDepositShares(), claimUnfilledShares(), claimUSDC(), AggregateBatcher, bind() (+11 more)

### Community 33 - "mint"
Cohesion: 0.21
Nodes (12): testSupplyMarksReceiptsAndWithdrawsDirectlyToVault(), burn(), mint(), addYield(), applyLoss(), supply(), withdraw(), accrueInterest() (+4 more)

### Community 34 - "CoreTestAsset"
Cohesion: 0.17
Nodes (8): CoreTestAsset, callbackData, callbackSucceeded, callbackTarget, failTransfer, feeOnTransfer, inCallback, senderSurcharge

### Community 35 - "IVenusCoreToken"
Cohesion: 0.25
Nodes (9): constructor(), IVenusCoreToken, comptroller(), exchangeRateStored(), getCash(), mint(), redeem(), redeemUnderlying() (+1 more)

### Community 37 - "testnetDeploy.cts"
Cohesion: 0.14
Nodes (12): ethers@6.16.0, artifactFiles, assert, contractsRoot, { execFileSync }, fs, journalPath, manifestPath (+4 more)

### Community 40 - "wallet.ts"
Cohesion: 0.24
Nodes (6): Provider, provider(), useWallet(), connect(), switchNetwork(), Wallet

### Community 44 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, compile, deploy:testnet, preflight:testnet, test, test:all, test:forge, test:model (+1 more)

### Community 46 - "InvalidState"
Cohesion: 0.20
Nodes (14): markedAssets(), AccountingLimit, InvalidState, CloseAborted, CloseSealed, TerminalSurplusQuarantined, abortClose(), beginClose() (+6 more)

### Community 49 - "EphirumVault.sol"
Cohesion: 0.06
Nodes (5): IVenusComptroller, markets(), ConfidentialAsset, TestnetEphirumVault, TESTNET_DEMO

### Community 53 - "AaveV3AdapterTest"
Cohesion: 0.14
Nodes (14): AaveV3AdapterTest, setUp(), testOutageAndLossHelpers(), testRejectsIncorrectReceiptAndNonVaultCalls(), adapter, asset, pool, receipt (+6 more)

### Community 56 - "Escrows.cjs"
Cohesion: 0.29
Nodes (4): chai@4.5.0, { ethers }, { expect }, chai

### Community 57 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, typecheck

### Community 62 - "Person A vault handoff"
Cohesion: 0.40
Nodes (4): Consumer contract, Demo and remaining owner work, Keeper progression, Person A vault handoff

## Knowledge Gaps
- **4 isolated node(s):** `Open`, `Ready`, `Sealed`, `Unwinding`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 411 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Two-tranche reference calculations` connect `tranches.ts` to `StrategyBook`?**
  _High betweenness centrality (0.388) - this node is a cross-community bridge._
- **What connects `Open`, `Ready`, `Sealed` to the rest of the system?**
  _4 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10344827586206896 - nodes in this community are weakly interconnected._
- **Why does `unpaidFees()` connect `StrategyBook` to `tranches.ts`?**
  _High betweenness centrality (0.387) - this node is a cross-community bridge._
- **Should `Ephirum v1 architecture and system design` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12470588235294118 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._