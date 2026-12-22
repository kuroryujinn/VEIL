# Graph Report - VEIL  (2026-12-22)

## Corpus Check
- 31 files · ~24,555 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .lock 1)

## Summary
- 332 nodes · 567 edges · 16 communities (14 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `990eb715`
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
- model/README.md
- contracts/package.json
- TrancheShare
- Ephirum v1 — Confidential Three-Tranche Yield Vault on BNB Chain
- EphirumVault
- Person A — Core Vault, Math, Lending Adapters & PQ Reporting
- 4. Zama Technical Constraints & Hardening Rules
- contracts/README.md

## God Nodes (most connected - your core abstractions)
1. `EphirumVault` - 17 edges
2. `CreditApp()` - 17 edges
3. `Borrower()` - 16 edges
4. `LenderWorkspace()` - 15 edges
5. `Hero()` - 14 edges
6. `compilerOptions` - 12 edges
7. `Flow()` - 11 edges
8. `Nexus()` - 11 edges
9. `Mark()` - 10 edges
10. `Dashboard()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `3. Locked Handoff Interface (`IEphirumVault.sol`)` --references--> `requestDeposit()`  [INFERRED]
  PERSONA.md → contracts/src/EphirumVault.sol
- `3. Locked Handoff Dependency (`IEphirumVault.sol`)` --references--> `requestDeposit()`  [INFERRED]
  PERSONB.md → contracts/src/EphirumVault.sol
- `Site()` --calls--> `CreditApp()`  [EXTRACTED]
  frontend/src/main.tsx → frontend/src/App.tsx
- `Hero()` --calls--> `useLandingMotion()`  [EXTRACTED]
  frontend/src/Landing.tsx → frontend/src/landingMotion.ts
- `CreditApp()` --calls--> `Mark()`  [EXTRACTED]
  frontend/src/App.tsx → frontend/src/ui.tsx

## Import Cycles
- None detected.

## Communities (16 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.08
Nodes (34): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.1, tsx@^4.23.16, @types/node@^26.6.12, @types/react@^19.3.4 (+26 more)

### Community 1 - "wallet.ts"
Cohesion: 0.21
Nodes (7): Site(), Provider, provider(), useWallet(), connect(), switchNetwork(), Wallet

### Community 2 - "Landing.tsx"
Cohesion: 0.11
Nodes (32): dependencies, @fontsource/anton@^5.3.1, @fontsource-variable/inter@^5.3.2, lucide-react@^1.95.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8, Illustration() (+24 more)

### Community 3 - "Ephirum v1 architecture and system design"
Cohesion: 0.12
Nodes (14): Application, indexing and private reporting, Asset and strategy integration, Build sequence and release gates, Components and trust boundaries, Contract and operating controls, Decision summary, Decisions to ratify before mainnet, Entry points and persisted records (+6 more)

### Community 4 - "App.tsx"
Cohesion: 0.12
Nodes (48): Action(), Borrower(), submit(), CreditApp(), loadScenario(), update(), CreditView, Dashboard() (+40 more)

### Community 5 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, jsx, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+5 more)

### Community 6 - "tranches.ts"
Cohesion: 0.21
Nodes (13): BPS, Ledger, markTranches(), mintShares(), nonnegative(), order, rate(), redeemShares() (+5 more)

### Community 7 - "landingMotion.ts"
Cohesion: 0.35
Nodes (12): gsap@^3.15.1, addAssembly(), closingMotion(), heroMotion(), manifestoMotion(), pieceMotion, principlesMotion(), revealPhone() (+4 more)

### Community 9 - "contracts/package.json"
Cohesion: 0.08
Nodes (30): { subtask }, { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD }, dependencies, @fhevm/solidity@0.11.1, @openzeppelin/confidential-contracts@0.5.3, @openzeppelin/contracts@5.6.1, devDependencies, chai@4.5.0 (+22 more)

### Community 10 - "TrancheShare"
Cohesion: 0.08
Nodes (7): ConfidentialAsset, MockUSDC, TrancheShare, OnlyVault, burn(), mint(), vault

### Community 11 - "Ephirum v1 — Confidential Three-Tranche Yield Vault on BNB Chain"
Cohesion: 0.17
Nodes (11): 1. Executive summary, 2. Architecture and responsibilities, 3. Privacy boundary, 4. Network and asset pinning, 5. Accounting and close math, 6. Weekly epoch lifecycle, 7. Controls, 8. Proposed repository layout (+3 more)

### Community 12 - "EphirumVault"
Cohesion: 0.12
Nodes (19): EphirumVault, InvalidRequest, Unauthorized, DepositCanceled, DepositRequested, cancelDeposit(), requestDeposit(), asset (+11 more)

### Community 13 - "Person A — Core Vault, Math, Lending Adapters & PQ Reporting"
Cohesion: 0.11
Nodes (15): Graphify, Mandatory skills, Multiple agents and worktree isolation, Project guidance, Two-person track ownership (mandatory), 1. Mission & Scope, 2. Strict File Ownership (Zero Overlap Rule), 4. Exact Accounting & Waterfall Rules (+7 more)

### Community 14 - "4. Zama Technical Constraints & Hardening Rules"
Cohesion: 0.12
Nodes (16): 1. Mission & Scope, 2. Strict File Ownership (Zero Overlap Rule), 4. Zama Technical Constraints & Hardening Rules, 5. Sprint Checklist & Verification Gates, 6. Agent Execution Rules, Batcher safety, Decimal scaling, Dual-rate partial fills (`EphirumRedeemBatcher`) (+8 more)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Landing.tsx` to `package.json`, `wallet.ts`, `App.tsx`, `landingMotion.ts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07777777777777778 - nodes in this community are weakly interconnected._
- **Should `Landing.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10953058321479374 - nodes in this community are weakly interconnected._
- **Should `Ephirum v1 architecture and system design` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12470588235294118 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Should `contracts/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0761904761904762 - nodes in this community are weakly interconnected._