# Graph Report - person-a-core  (2026-12-22)

## Corpus Check
- 66 files · ~49,380 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .toml 1, .lock 1)

## Summary
- 998 nodes · 1868 edges · 65 communities (59 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `87be1a67`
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
- vault.cjs
- EphirumVault
- Person A — Core Vault, Math, Lending Adapters & PQ Reporting
- DepositEscrow
- QueuedShareEscrow
- open
- InvalidRequest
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
- MockVenusMarket
- VenusCoreAdapter
- main.tsx
- MockAaveMarket
- _slot
- supply
- open
- CoreTestAsset
- testnetDeploy.cts
- ExactInputSingleParams
- unwind
- wallet.ts
- VenusCoreAdapterTest
- AaveV3AdapterTest
- hardhat.config.cjs
- scripts
- requestDeposit
- InvalidState
- IVenusCoreToken
- ConfidentialAsset.sol
- ERC20
- mint
- IAaveV3Pool
- convertRecoveryToken
- Vm
- TestnetEphirumVault
- main
- Escrows.cjs
- scripts
- devDependencies
- markedAssets
- TrancheShare
- CoreTimelock
- Person A vault handoff
- PendingAdapter
- Two-tranche reference calculations

## God Nodes (most connected - your core abstractions)
1. `EphirumVault` - 114 edges
2. `StrategyBook` - 57 edges
3. `MockVenusMarket` - 31 edges
4. `ClaimEscrow` - 23 edges
5. `DepositEscrow` - 21 edges
6. `QueuedShareEscrow` - 21 edges
7. `VenusCoreAdapter` - 21 edges
8. `supply()` - 21 edges
9. `IEphirumVault` - 21 edges
10. `_finalize()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `Two-tranche reference calculations` --references--> `unpaidFees()`  [INFERRED]
  model/README.md → contracts/src/adapters/StrategyBook.sol
- `Strategy custody and controls` --references--> `initializeStrategies()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `Policy and integration limits` --references--> `markTranches()`  [INFERRED]
  model/README.md → model/tranches.ts
- `Close and exit flow` --references--> `startWindDown()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `exactInputSingle()` --calls--> `mint()`  [EXTRACTED]
  contracts/test/core/StrategyMarkets.sol → contracts/test/core/Adversarial.sol

## Import Cycles
- None detected.

## Communities (65 total, 6 thin omitted)

### Community 0 - "frontend/package.json"
Cohesion: 0.10
Nodes (27): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.1, tsx@^4.23.16, @types/node@^26.6.12, @types/react@^19.3.4 (+19 more)

### Community 1 - "ClaimEscrow"
Cohesion: 0.09
Nodes (40): _ackDeposit(), _ackRedeem(), claimDepositRefund(), claimDepositShares(), claimUnfilledShares(), claimUSDC(), ClaimEscrow, constructor() (+32 more)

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

### Community 6 - "reference.ts"
Cohesion: 0.06
Nodes (63): assert, { ethers }, assert, assert, { ethers }, assert, {ethers}, frozen (+55 more)

### Community 7 - "CoreFuzzTest"
Cohesion: 0.19
Nodes (20): CoreFuzzTest, _close(), setUp(), testFuzzConservation(), testFuzzDifferentialBigInt(), testFuzzLossAndRecovery(), testFuzzMinSharesRefund(), batchers (+12 more)

### Community 8 - "IEphirumVault"
Cohesion: 0.10
Nodes (6): IEphirumVault, Phase, Open, Ready, Sealed, Unwinding

### Community 9 - "contracts/package.json"
Cohesion: 0.27
Nodes (9): dependencies, @fhevm/solidity@0.11.1, @openzeppelin/confidential-contracts@0.5.3, @openzeppelin/contracts@5.6.1, name, private, @fhevm/solidity, @openzeppelin/confidential-contracts (+1 more)

### Community 11 - "vault.cjs"
Cohesion: 0.15
Nodes (8): @fhevm/hardhat-plugin@0.4.2, assert, { ethers, fhevm }, { FhevmType }, assert, { ethers, fhevm }, { FhevmType }, @fhevm/hardhat-plugin

### Community 12 - "EphirumVault"
Cohesion: 0.04
Nodes (50): EphirumVault, GovernanceAccepted, acceptGovernance(), ABI_VERSION, allowedBatcher, ALPHA, asset, baseline (+42 more)

### Community 13 - "Person A — Core Vault, Math, Lending Adapters & PQ Reporting"
Cohesion: 0.06
Nodes (33): Graphify, Mandatory skills, Multiple agents and worktree isolation, Project guidance, Two-person track ownership (mandatory), 1. Mission & Scope, 2. Strict File Ownership (Zero Overlap Rule), 3. Locked Handoff Interface (`IEphirumVault.sol`) (+25 more)

### Community 14 - "DepositEscrow"
Cohesion: 0.19
Nodes (20): DepositEscrow, constructor(), InsufficientLocked, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord, ZeroAddress (+12 more)

### Community 15 - "QueuedShareEscrow"
Cohesion: 0.21
Nodes (20): QueuedShareEscrow, constructor(), InsufficientQueued, InvalidTranche, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord (+12 more)

### Community 16 - "open"
Cohesion: 0.19
Nodes (16): constructor(), InvalidRequest, Unauthorized, UnsupportedChain, BatchersScheduled, FeesCollected, RedeemRequested, RequestCanceled (+8 more)

### Community 17 - "InvalidRequest"
Cohesion: 0.22
Nodes (10): Close and exit flow, BatcherAuthorization, GovernanceProposed, IntakePaused, WindDownStarted, proposeGovernance(), setBatcher(), setPaused() (+2 more)

### Community 18 - "_finalize"
Cohesion: 0.21
Nodes (14): hasPositions(), UnwindAttempted, advanceClose(), _bound(), _covered(), _finalize(), _floor(), _plan() (+6 more)

### Community 19 - "Snapshot"
Cohesion: 0.20
Nodes (10): Snapshot, assets, fees, gross, loss, markedAt, net, newFee (+2 more)

### Community 20 - "StrategyBook"
Cohesion: 0.11
Nodes (22): StrategyBook, TransferMismatch, Unauthorized, RecoveryRouteQueued, flushIdle(), queueRecoveryRoute(), onlyVault(), adapters (+14 more)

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
Cohesion: 0.50
Nodes (3): Acceptance and technical choices, Ownership and delegation, Person A completed vault integration

### Community 25 - "MockSwapRouter"
Cohesion: 0.11
Nodes (19): PancakeSwapV3AdapterTest, setUp(), testRevertsPartialInputAndRollsBackTransfers(), testRevertsWhenActualOutputFallsBelowMinimum(), testUsesFixedRouteAndReturnsVaultBalanceDelta(), adapter, input, output (+11 more)

### Community 26 - "AaveV3Adapter"
Cohesion: 0.16
Nodes (19): AaveV3Adapter, UnexpectedReceipt, UnexpectedWithdrawal, ZeroAmount, Supplied, Withdrawn, markedAssets(), supply() (+11 more)

### Community 27 - "PancakeSwapV3Adapter"
Cohesion: 0.16
Nodes (17): PancakeSwapV3Adapter, constructor(), ExpiredSwap, InsufficientOutput, ZeroAmount, Swapped, swapExactInput(), fee (+9 more)

### Community 28 - "MockVenusMarket"
Cohesion: 0.11
Nodes (12): MockVenusMarket, accrueCalls, exchangeRateStored, failWithdraw, getCash, isListed, MANTISSA, mintCode (+4 more)

### Community 29 - "VenusCoreAdapter"
Cohesion: 0.20
Nodes (18): VenusCoreAdapter, UnexpectedReceipt, UnexpectedWithdrawal, VenusError, ZeroAmount, Supplied, Withdrawn, _accrue() (+10 more)

### Community 30 - "main.tsx"
Cohesion: 0.15
Nodes (15): dependencies, @fontsource/anton@^5.3.1, @fontsource-variable/inter@^5.3.2, gsap@^3.15.1, lucide-react@^1.95.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8 (+7 more)

### Community 31 - "MockAaveMarket"
Cohesion: 0.13
Nodes (11): testOutageAndLossHelpers(), MockAaveMarket, applyLoss(), configureLiquidity(), supply(), asset, configuration, failWithdraw (+3 more)

### Community 32 - "_slot"
Cohesion: 0.20
Nodes (14): constructor(), InvalidConfiguration, AdapterQueued, PositionImpaired, PositionRestoreQueued, impair(), queueAdapter(), queueRestore() (+6 more)

### Community 33 - "supply"
Cohesion: 0.26
Nodes (13): PositionSupplied, supply(), IStrategyVault, baseline(), grossActiveAssets(), idleCash(), minAlphaWeightBps(), paused() (+5 more)

### Community 35 - "open"
Cohesion: 0.29
Nodes (12): Unavailable, AdapterActivated, PositionRestored, RecoveryRouteActivated, activateAdapter(), activateRecoveryRoute(), initialize(), restore() (+4 more)

### Community 36 - "CoreTestAsset"
Cohesion: 0.17
Nodes (8): CoreTestAsset, callbackData, callbackSucceeded, callbackTarget, failTransfer, feeOnTransfer, inCallback, senderSurcharge

### Community 37 - "testnetDeploy.cts"
Cohesion: 0.17
Nodes (10): artifactFiles, assert, contractsRoot, { execFileSync }, fs, journalPath, manifestPath, path (+2 more)

### Community 38 - "ExactInputSingleParams"
Cohesion: 0.18
Nodes (11): IPancakeV3SwapRouter, exactInputSingle(), ExactInputSingleParams, amountIn, amountOutMinimum, deadline, fee, recipient (+3 more)

### Community 39 - "unwind"
Cohesion: 0.22
Nodes (7): PositionUnwound, unwind(), ILendingPosition, estimatedWithdrawableAssets(), markedAssets(), supply(), withdraw()

### Community 40 - "wallet.ts"
Cohesion: 0.24
Nodes (6): Provider, provider(), useWallet(), connect(), switchNetwork(), Wallet

### Community 41 - "VenusCoreAdapterTest"
Cohesion: 0.22
Nodes (10): sync(), VenusCoreAdapterTest, setUp(), testRejectsInvalidConfigAndNonVaultCalls(), testRejectsNonzeroReturnCodes(), adapter, asset, market (+2 more)

### Community 42 - "AaveV3AdapterTest"
Cohesion: 0.20
Nodes (10): AaveV3AdapterTest, setUp(), testLiquidityRespectsCashVirtualBalanceAndReserveFlags(), adapter, asset, pool, receipt, AdapterTest (+2 more)

### Community 43 - "hardhat.config.cjs"
Cohesion: 0.22
Nodes (6): { subtask }, { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS }, @nomicfoundation/hardhat-ethers@3.1.3, solc@0.8.34, @nomicfoundation/hardhat-ethers, solc

### Community 44 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, compile, deploy:testnet, preflight:testnet, test, test:all, test:forge, test:model (+1 more)

### Community 45 - "requestDeposit"
Cohesion: 0.25
Nodes (9): hasImpairment(), AccountingLimit, CloseSealed, DepositRequested, beginClose(), _compliant(), epochDuration(), requestDeposit() (+1 more)

### Community 46 - "InvalidState"
Cohesion: 0.33
Nodes (9): markedAssets(), InvalidState, CloseAborted, TerminalSurplusQuarantined, abortClose(), grossActiveAssets(), idleCash(), initializeStrategies() (+1 more)

### Community 47 - "IVenusCoreToken"
Cohesion: 0.25
Nodes (9): constructor(), IVenusComptroller, markets(), IVenusCoreToken, accrueInterest(), comptroller(), mint(), redeemUnderlying() (+1 more)

### Community 50 - "mint"
Cohesion: 0.31
Nodes (9): testSupplySyncYieldLossAndWithdraw(), burn(), mint(), withdraw(), accrueInterest(), addYield(), applyLoss(), redeem() (+1 more)

### Community 51 - "IAaveV3Pool"
Cohesion: 0.29
Nodes (8): constructor(), estimatedWithdrawableAssets(), IAaveV3Pool, getConfiguration(), getReserveAToken(), getVirtualUnderlyingBalance(), supply(), withdraw()

### Community 52 - "convertRecoveryToken"
Cohesion: 0.36
Nodes (8): RecoveryConverted, convertRecoveryToken(), _validateRoute(), IRecoverySwap, swapExactInput(), tokenIn(), tokenOut(), vault()

### Community 53 - "Vm"
Cohesion: 0.29
Nodes (6): testRejectsIncorrectReceiptAndNonVaultCalls(), testRejectsNonVaultCallsExpiredSwapsAndZeroMinimum(), Vm, expectRevert(), prank(), warp()

### Community 55 - "main"
Cohesion: 0.43
Nodes (6): artifact(), main(), close(), deploy(), step(), writeJSON()

### Community 56 - "Escrows.cjs"
Cohesion: 0.29
Nodes (4): chai@4.5.0, { ethers }, { expect }, chai

### Community 57 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, typecheck

### Community 58 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, ethers@6.16.0, hardhat@2.28.6, tsx@4.23.16, tsx, ethers

### Community 59 - "markedAssets"
Cohesion: 0.40
Nodes (6): estimatedWithdrawableAssets(), markedAssets(), exchangeRateStored(), getCash(), testLiquidityAndOutageHandling(), configureLiquidity()

### Community 60 - "TrancheShare"
Cohesion: 0.47
Nodes (5): TrancheShare, OnlyVault, burn(), mint(), vault

### Community 62 - "Person A vault handoff"
Cohesion: 0.40
Nodes (4): Consumer contract, Demo and remaining owner work, Keeper progression, Person A vault handoff

### Community 63 - "PendingAdapter"
Cohesion: 0.50
Nodes (4): PendingAdapter, adapter, cap, readyAt

### Community 64 - "Two-tranche reference calculations"
Cohesion: 0.50
Nodes (3): Policy and integration limits, Task record, Two-tranche reference calculations

## Knowledge Gaps
- **4 isolated node(s):** `Open`, `Ready`, `Sealed`, `Unwinding`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 405 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Two-tranche reference calculations` connect `Two-tranche reference calculations` to `supply`?**
  _High betweenness centrality (0.390) - this node is a cross-community bridge._
- **What connects `Open`, `Ready`, `Sealed` to the rest of the system?**
  _4 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10344827586206896 - nodes in this community are weakly interconnected._
- **Why does `unpaidFees()` connect `supply` to `Two-tranche reference calculations`?**
  _High betweenness centrality (0.389) - this node is a cross-community bridge._
- **Should `ClaimEscrow` be split into smaller, more focused modules?**
  _Cohesion score 0.08536585365853659 - nodes in this community are weakly interconnected._
- **Why does `markTranches()` connect `reference.ts` to `Two-tranche reference calculations`?**
  _High betweenness centrality (0.388) - this node is a cross-community bridge._
- **Should `Ephirum v1 architecture and system design` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._