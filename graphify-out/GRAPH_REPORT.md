# Graph Report - VEIL  (2026-12-23)

## Corpus Check
- 86 files · ~60,233 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .toml 1, .lock 1)

## Summary
- 1303 nodes · 2344 edges · 84 communities (77 shown, 7 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 10 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e265bbe5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- frontend/package.json
- ClaimEscrow
- Landing.tsx
- Ephirum v2 — Confidential Two-Tranche Yield Vault on BNB Chain
- App.tsx
- compilerOptions
- reference.ts
- CoreFuzzTest
- QueuedShareEscrow
- contracts/package.json
- StrategyFlow.cjs
- hardhat.config.cjs
- EphirumVault
- Person A — Core Vault, Math, Lending Adapters & PQ Reporting
- DepositEscrow
- MockVenusMarket
- requestRedeem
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
- VenusCoreAdapter
- main
- dependencies
- MockAaveMarket
- index.ts
- mint
- CoreTestAsset
- IVenusCoreToken
- TrancheShare
- testnetDeploy.cts
- EphirumBatcher
- ref_node_assert
- frontend/src/main.tsx
- web/src/main.tsx
- web/package.json
- VaultBatcherConfidentialRouter
- scripts
- IEphirumVault
- open
- keeper/package.json
- TrancheWrappers.cjs
- EphirumActions.tsx
- _slot
- open
- Vm
- submit
- Batch
- Escrows.cjs
- scripts
- supply
- compilerOptions
- CoreTimelock
- Person A vault handoff
- unwind
- ExactInputSingleParams
- TrancheWrappers.sol
- convertRecoveryToken
- EphirumAssetWrapper
- integration.test.mjs
- devDependencies
- ConfidentialAsset.sol
- EphirumBatcher.sol
- hardhat
- TestnetEphirumVault
- IAaveV3Pool
- ICoreBatcherVault
- AaveV3AdapterTest
- zama/BatcherFlow.cjs
- VenusCoreAdapterTest
- Stage
- Phase
- core/BatcherFlow.cjs
- scripts
- PendingAdapter

## God Nodes (most connected - your core abstractions)
1. `EphirumVault` - 120 edges
2. `StrategyBook` - 57 edges
3. `EphirumBatcher` - 48 edges
4. `MockVenusMarket` - 31 edges
5. `ClaimEscrow` - 23 edges
6. `IEphirumVault` - 22 edges
7. `supply()` - 21 edges
8. `VenusCoreAdapter` - 21 edges
9. `DepositEscrow` - 21 edges
10. `QueuedShareEscrow` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Two-tranche reference calculations` --references--> `unpaidFees()`  [INFERRED]
  model/README.md → contracts/src/adapters/StrategyBook.sol
- `Strategy custody and controls` --references--> `initializeStrategies()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `Close and exit flow` --references--> `startWindDown()`  [INFERRED]
  contracts/README.md → contracts/src/EphirumVault.sol
- `runBatch()` --indirect_call--> `deposits()`  [INFERRED]
  contracts/test/zama/BatcherFlow.cjs → model/reference.test.ts
- `Policy and integration limits` --references--> `markTranches()`  [INFERRED]
  model/README.md → model/tranches.ts

## Import Cycles
- None detected.

## Communities (84 total, 7 thin omitted)

### Community 0 - "frontend/package.json"
Cohesion: 0.10
Nodes (27): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.1, tsx@^4.23.16, @types/node@^26.6.12, @types/react@^19.3.4 (+19 more)

### Community 1 - "ClaimEscrow"
Cohesion: 0.18
Nodes (22): ClaimEscrow, constructor(), InvalidTranche, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord, ZeroAddress (+14 more)

### Community 2 - "Landing.tsx"
Cohesion: 0.20
Nodes (19): Illustration(), Coin(), Faq(), Footer(), Hero(), Manifesto(), modules, principles (+11 more)

### Community 3 - "Ephirum v2 — Confidential Two-Tranche Yield Vault on BNB Chain"
Cohesion: 0.05
Nodes (34): BSC Testnet evidence, Confidential demo, Ephirum web, Person A handoff, Network and mock yield, Person B handoff, Strategy custody and controls, Two-tranche testnet vault (+26 more)

### Community 4 - "App.tsx"
Cohesion: 0.12
Nodes (49): Action(), Borrower(), submit(), CreditApp(), loadScenario(), update(), CreditView, Dashboard() (+41 more)

### Community 5 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, jsx, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+5 more)

### Community 6 - "reference.ts"
Cohesion: 0.08
Nodes (46): frozen, [gross, elapsed, a, p], initial, ledger, mark, result, vector, Policy and integration limits (+38 more)

### Community 7 - "CoreFuzzTest"
Cohesion: 0.19
Nodes (20): CoreFuzzTest, _close(), setUp(), testFuzzConservation(), testFuzzDifferentialBigInt(), testFuzzLossAndRecovery(), testFuzzMinSharesRefund(), batchers (+12 more)

### Community 8 - "QueuedShareEscrow"
Cohesion: 0.09
Nodes (38): _ackDeposit(), _ackRedeem(), claimDepositRefund(), claimDepositShares(), claimUnfilledShares(), claimUSDC(), QueuedShareEscrow, constructor() (+30 more)

### Community 9 - "contracts/package.json"
Cohesion: 0.15
Nodes (17): dependencies, @fhevm/solidity@0.11.1, @openzeppelin/confidential-contracts@0.5.3, @openzeppelin/contracts@5.6.1, devDependencies, ethers@6.16.0, hardhat@2.28.6, solc@0.8.34 (+9 more)

### Community 10 - "StrategyFlow.cjs"
Cohesion: 0.18
Nodes (19): assert, assert, { ethers }, assert, closeStrategies(), { ethers }, finish(), queueExits() (+11 more)

### Community 11 - "hardhat.config.cjs"
Cohesion: 0.29
Nodes (4): { subtask }, { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS }, @nomicfoundation/hardhat-ethers@3.1.3, @nomicfoundation/hardhat-ethers

### Community 12 - "EphirumVault"
Cohesion: 0.04
Nodes (55): EphirumVault, CloseAborted, abortClose(), ABI_VERSION, allowedBatcher, ALPHA, asset, baseline (+47 more)

### Community 13 - "Person A — Core Vault, Math, Lending Adapters & PQ Reporting"
Cohesion: 0.06
Nodes (33): Graphify, Mandatory skills, Multiple agents and worktree isolation, Project guidance, Two-person track ownership (mandatory), 1. Mission & Scope, 2. Strict File Ownership (Zero Overlap Rule), 3. Locked Handoff Interface (`IEphirumVault.sol`) (+25 more)

### Community 14 - "DepositEscrow"
Cohesion: 0.19
Nodes (20): DepositEscrow, constructor(), InsufficientLocked, NothingToClaim, OnlyVault, TransferMismatch, UnbackedRecord, ZeroAddress (+12 more)

### Community 15 - "MockVenusMarket"
Cohesion: 0.09
Nodes (15): MockVenusMarket, configureLiquidity(), setListed(), setReturnCode(), accrueCalls, exchangeRateStored, failWithdraw, getCash (+7 more)

### Community 16 - "requestRedeem"
Cohesion: 0.25
Nodes (9): Unauthorized, GovernanceAccepted, RedeemRequested, RequestCanceled, acceptGovernance(), cancelDeposit(), cancelRedeem(), requestRedeem() (+1 more)

### Community 17 - "InvalidRequest"
Cohesion: 0.16
Nodes (16): Close and exit flow, constructor(), InvalidRequest, UnsupportedChain, BatcherAuthorization, BatchersScheduled, GovernanceProposed, IntakePaused (+8 more)

### Community 18 - "_finalize"
Cohesion: 0.31
Nodes (11): UnwindAttempted, advanceClose(), _bound(), _compliant(), _covered(), _finalize(), _floor(), _plan() (+3 more)

### Community 19 - "Snapshot"
Cohesion: 0.20
Nodes (10): Snapshot, assets, fees, gross, loss, markedAt, net, newFee (+2 more)

### Community 20 - "StrategyBook"
Cohesion: 0.12
Nodes (20): StrategyBook, TransferMismatch, Unauthorized, flushIdle(), onlyVault(), adapters, asset, capBps (+12 more)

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
Cohesion: 0.11
Nodes (19): PancakeSwapV3AdapterTest, setUp(), testRevertsPartialInputAndRollsBackTransfers(), testRevertsWhenActualOutputFallsBelowMinimum(), testUsesFixedRouteAndReturnsVaultBalanceDelta(), adapter, input, output (+11 more)

### Community 26 - "AaveV3Adapter"
Cohesion: 0.18
Nodes (17): AaveV3Adapter, UnexpectedReceipt, UnexpectedWithdrawal, ZeroAmount, Supplied, Withdrawn, markedAssets(), supply() (+9 more)

### Community 27 - "PancakeSwapV3Adapter"
Cohesion: 0.15
Nodes (19): PancakeSwapV3Adapter, constructor(), ExpiredSwap, InsufficientOutput, ZeroAmount, Swapped, swapExactInput(), fee (+11 more)

### Community 28 - "VenusCoreAdapter"
Cohesion: 0.19
Nodes (24): VenusCoreAdapter, UnexpectedReceipt, UnexpectedWithdrawal, VenusError, ZeroAmount, Supplied, Withdrawn, _accrue() (+16 more)

### Community 29 - "main"
Cohesion: 0.43
Nodes (6): artifact(), main(), close(), deploy(), step(), writeJSON()

### Community 30 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, @fontsource/anton@^5.3.1, @fontsource-variable/inter@^5.3.2, gsap@^3.15.1, lucide-react@^1.95.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8 (+6 more)

### Community 31 - "MockAaveMarket"
Cohesion: 0.14
Nodes (10): testOutageAndLossHelpers(), MockAaveMarket, applyLoss(), configureLiquidity(), asset, configuration, failWithdraw, receipt (+2 more)

### Community 32 - "index.ts"
Cohesion: 0.08
Nodes (26): pg, @types/pg, core, deployment, events, pool, rpc, state (+18 more)

### Community 33 - "mint"
Cohesion: 0.28
Nodes (9): burn(), mint(), supply(), withdraw(), accrueInterest(), addYield(), applyLoss(), redeem() (+1 more)

### Community 34 - "CoreTestAsset"
Cohesion: 0.17
Nodes (8): CoreTestAsset, callbackData, callbackSucceeded, callbackTarget, failTransfer, feeOnTransfer, inCallback, senderSurcharge

### Community 35 - "IVenusCoreToken"
Cohesion: 0.18
Nodes (12): constructor(), IVenusComptroller, markets(), IVenusCoreToken, accrueInterest(), comptroller(), exchangeRateStored(), getCash() (+4 more)

### Community 36 - "TrancheShare"
Cohesion: 0.15
Nodes (7): MockUSDC, TrancheShare, OnlyVault, burn(), mint(), vault, SixDecimalTestAsset

### Community 37 - "testnetDeploy.cts"
Cohesion: 0.18
Nodes (10): artifactFiles, assert, contractsRoot, { execFileSync }, fs, journalPath, manifestPath, path (+2 more)

### Community 38 - "EphirumBatcher"
Cohesion: 0.09
Nodes (27): EphirumBatcher, Unauthorized, Claimable, claimFor(), _deliver(), _rate(), _transfer(), _wrap() (+19 more)

### Community 39 - "ref_node_assert"
Cohesion: 0.11
Nodes (16): action, batcherAbi, core, coreAbi, manifest, manifestUrl, publicClient, router (+8 more)

### Community 40 - "frontend/src/main.tsx"
Cohesion: 0.17
Nodes (7): Site(), Provider, provider(), useWallet(), connect(), switchNetwork(), Wallet

### Community 41 - "web/src/main.tsx"
Cohesion: 0.15
Nodes (15): client, contracts, core, coreAbi, confidentialUsdcMock, rpcUrl, tokenAbi, usdcMock (+7 more)

### Community 42 - "web/package.json"
Cohesion: 0.14
Nodes (19): dependencies, react@19.3.1, react-dom@19.3.1, @tanstack/react-query@5.108.9, viem@2.58.15, wagmi@3.7.12, @zama-fhe/react-sdk@3.10.0, @zama-fhe/sdk@3.10.0 (+11 more)

### Community 43 - "VaultBatcherConfidentialRouter"
Cohesion: 0.18
Nodes (18): batchStage(), joinFor(), VaultBatcherConfidentialRouter, InvalidConfiguration, InvalidStage, Joined, _batchers(), cancelExpired() (+10 more)

### Community 44 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, compile, deploy:testnet, preflight:testnet, test, test:all, test:forge, test:model (+2 more)

### Community 45 - "IEphirumVault"
Cohesion: 0.14
Nodes (13): IEphirumVault, DepositSettled, EpochClosed, RedeemSettled, cancelDeposit(), cancelRedeem(), claimDepositRefund(), claimDepositShares() (+5 more)

### Community 46 - "open"
Cohesion: 0.20
Nodes (18): hasImpairment(), markedAssets(), AccountingLimit, InvalidState, CloseSealed, DepositRequested, FeesCollected, TerminalSurplusQuarantined (+10 more)

### Community 47 - "keeper/package.json"
Cohesion: 0.14
Nodes (17): dependencies, viem@2.58.15, @zama-fhe/sdk@3.10.0, devDependencies, @types/node@24.19.5, typescript@6.0.3, @types/node, typescript (+9 more)

### Community 48 - "TrancheWrappers.cjs"
Cohesion: 0.13
Nodes (8): @fhevm/hardhat-plugin@0.4.2, assert, { ethers, fhevm }, { FhevmType }, assert, { ethers, fhevm, network }, { FhevmType }, @fhevm/hardhat-plugin

### Community 50 - "EphirumActions.tsx"
Cohesion: 0.18
Nodes (10): batcherAbi, Deployment, EphirumActions(), readDeployment(), routerAbi, tokenAbi, vaultAbi, WalletActions() (+2 more)

### Community 51 - "_slot"
Cohesion: 0.20
Nodes (14): constructor(), InvalidConfiguration, AdapterQueued, PositionImpaired, PositionRestoreQueued, impair(), queueAdapter(), queueRestore() (+6 more)

### Community 52 - "open"
Cohesion: 0.23
Nodes (14): Unavailable, AdapterActivated, PositionRestored, RecoveryRouteActivated, activateAdapter(), activateRecoveryRoute(), hasPositions(), initialize() (+6 more)

### Community 53 - "Vm"
Cohesion: 0.29
Nodes (6): testRejectsIncorrectReceiptAndNonVaultCalls(), testRejectsNonVaultCallsExpiredSwapsAndZeroMinimum(), Vm, expectRevert(), prank(), warp()

### Community 54 - "submit"
Cohesion: 0.21
Nodes (13): epoch(), epochDuration(), requestDeposit(), requestRedeem(), InvalidStage, Dispatched, InputReady, Submitted (+5 more)

### Community 55 - "Batch"
Cohesion: 0.15
Nodes (13): Batch, cashDust, cashRate, cashUnits, deadline, inputUnits, shareDust, shareRate (+5 more)

### Community 56 - "Escrows.cjs"
Cohesion: 0.29
Nodes (4): chai@4.5.0, { ethers }, { expect }, chai

### Community 57 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, typecheck

### Community 59 - "supply"
Cohesion: 0.29
Nodes (12): PositionSupplied, supply(), IStrategyVault, baseline(), grossActiveAssets(), idleCash(), minAlphaWeightBps(), paused() (+4 more)

### Community 60 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowJs, jsx, module, moduleResolution, noEmit, skipLibCheck, strict (+2 more)

### Community 62 - "Person A vault handoff"
Cohesion: 0.40
Nodes (4): Consumer contract, Demo and remaining owner work, Keeper progression, Person A vault handoff

### Community 63 - "unwind"
Cohesion: 0.22
Nodes (7): PositionUnwound, unwind(), ILendingPosition, estimatedWithdrawableAssets(), markedAssets(), supply(), withdraw()

### Community 64 - "ExactInputSingleParams"
Cohesion: 0.18
Nodes (11): IPancakeV3SwapRouter, exactInputSingle(), ExactInputSingleParams, amountIn, amountOutMinimum, deadline, fee, recipient (+3 more)

### Community 66 - "convertRecoveryToken"
Cohesion: 0.27
Nodes (10): RecoveryConverted, RecoveryRouteQueued, convertRecoveryToken(), queueRecoveryRoute(), _validateRoute(), IRecoverySwap, swapExactInput(), tokenIn() (+2 more)

### Community 67 - "EphirumAssetWrapper"
Cohesion: 0.24
Nodes (8): CAlpha, CUSDC, EphirumAssetWrapper, constructor(), InvalidUnderlying, EphirumFheConfig, constructor(), UnsupportedChain

### Community 68 - "integration.test.mjs"
Cohesion: 0.20
Nodes (3): core, event, start

### Community 69 - "devDependencies"
Cohesion: 0.22
Nodes (9): devDependencies, @types/react@19.3.4, @types/react-dom@19.3.0, typescript@6.0.3, vite@8.4.5, @types/react, @types/react-dom, typescript (+1 more)

### Community 72 - "hardhat"
Cohesion: 0.22
Nodes (6): assert, { ethers, fhevm }, { FhevmType }, assert, {ethers}, hardhat

### Community 74 - "IAaveV3Pool"
Cohesion: 0.29
Nodes (8): constructor(), estimatedWithdrawableAssets(), IAaveV3Pool, getConfiguration(), getReserveAToken(), getVirtualUnderlyingBalance(), supply(), withdraw()

### Community 75 - "ICoreBatcherVault"
Cohesion: 0.29
Nodes (8): constructor(), InvalidConfiguration, ICoreBatcherVault, asset(), claimEscrow(), depositEscrow(), queuedShareEscrow(), shares()

### Community 76 - "AaveV3AdapterTest"
Cohesion: 0.25
Nodes (8): AaveV3AdapterTest, setUp(), testLiquidityRespectsCashVirtualBalanceAndReserveFlags(), adapter, asset, pool, receipt, setLiquidityState()

### Community 77 - "zama/BatcherFlow.cjs"
Cohesion: 0.29
Nodes (5): assert, close(), { ethers, fhevm, network }, { FhevmType }, runBatch()

### Community 78 - "VenusCoreAdapterTest"
Cohesion: 0.29
Nodes (7): AdapterTest, vm, VenusCoreAdapterTest, setUp(), adapter, asset, market

### Community 79 - "Stage"
Cohesion: 0.33
Nodes (6): Stage, Claimable, Intake, Ready, Submitted, Unwrapping

### Community 80 - "Phase"
Cohesion: 0.40
Nodes (5): Phase, Open, Ready, Sealed, Unwinding

### Community 81 - "core/BatcherFlow.cjs"
Cohesion: 0.40
Nodes (3): assert, { ethers }, seedAmounts

### Community 82 - "scripts"
Cohesion: 0.50
Nodes (4): scripts, build, dev, verify:bsc

### Community 83 - "PendingAdapter"
Cohesion: 0.50
Nodes (4): PendingAdapter, adapter, cap, readyAt

## Knowledge Gaps
- **9 isolated node(s):** `Open`, `Sealed`, `Ready`, `Unwinding`, `Intake` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 544 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `unpaidFees()` connect `supply` to `reference.ts`?**
  _High betweenness centrality (0.384) - this node is a cross-community bridge._
- **What connects `Open`, `Sealed`, `Ready` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10344827586206896 - nodes in this community are weakly interconnected._
- **Why does `Two-tranche reference calculations` connect `reference.ts` to `supply`?**
  _High betweenness centrality (0.382) - this node is a cross-community bridge._
- **Should `Ephirum v2 — Confidential Two-Tranche Yield Vault on BNB Chain` be split into smaller, more focused modules?**
  _Cohesion score 0.05398110661268556 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12141779788838612 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._