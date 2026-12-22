# Person A completed vault integration

User-approved scope: Alpha/Prime only, 50% Alpha flow floor, Alpha-first losses,
Prime3.65% annual target, residual Alpha gains, 10% performance fee. Integrate
existing adapters, finish core controls, deploy mock yield on BSC testnet97 only,
verify E2E and push. No mainnet operation/configuration. Wrapped/Zama consumer
implementation remains Person B's responsibility. Off-chain reporting is separate.

## Ownership and delegation

Coordinator: person-a/core, /home/ahir/Projects/VEIL-worktrees/person-a-core.
Owns vault, StrategyBook.sol, shared interface/config/docs/ABIs/manifests, deployment
runner and integration tests, canonical graph outputs.
Antigravity worker: person-a/adapters, separate sibling VEIL-worktrees/person-a-adapters.
Assigned only imported Aave/Pancake/VaultAdapter, new VenusCoreAdapter, StrategyMarkets
and standalone Adapters.t.sol. Shared source contract: normalized asset/vault/sync/
mark/liquidity/supply/withdraw API; Book is child adapter owner, core owns Book.
Worker delivered24d532d, integrated sequentially as87be1a6 after review. Its12 standalone
adapter tests passed. Coordinator then took serialized ownership for integration
hardening (actual reserve deltas, receipt-balance replacement, exact Venus redemption).
Worker's later read-only review found replacement/interest timing edge cases; both
were fixed with direct regressions. Worker graphs remained local/unstaged. No worker
branch/worktree was deleted. Earlier escrow changes were also delegated and reviewed.

## Acceptance and technical choices

- Stable two-slot state and draft ABI_VERSION2-draft-two-tranche-strategies.
- Immutable Book, strict fresh marks, 50% caps per lending venue, two-day changes,
  zero receipt balance before replacement, explicit zero impairment and delayed
  restoration, active-cash/fee reserve checks, permanent wind-down with exits open.
- One-time constructor-equivalent bootstrap requires epoch1 and no active/pending
  assets or shares. Later configuration uses delay. Canonical epoch stays7days.
- Close0/1/3/2: fresh frozen mark, idle cash, Aave then Venus cursor, actual received
  funding, common fill, then burns and ordered deposits. Failure/abort/resume/drills
  preserve custody and credits. Quotes/returns alone do not fund cash obligations.
- Testnet-only30second subclass labels all mock assets/markets/yield. Actual deployment
  evidence is exported only after chain97 receipt, custody, conservation and claim
  replay checks. Chain97 signing and real RPC chain validation precede transactions.
- Key is in an ignored600-permission .env.testnet, never printed/staged. A fresh
  deployer was authorized by the user and funded with0.1testBNB. Public journal lives
  in ignored contracts/cache and supports step/transaction resumption.
- viaIR is required to satisfy EVM initcode/runtime limits with an embedded Book.
  Explicit initcode-size tests include constructor arguments. Escrow error-selector
  assertions use static calls to avoid the FHE provider's viaIR estimate-error wrapper.

Local regression gate:55 Hardhat tests including32 EVM/BigInt scenarios,17 strategy
fault/lifecycle cases, constructor bootstrap and real OZ timelock handoff;16 Foundry
tests (12 adapter units +800 fuzz cases across4 tests,32 use FFI BigInt);16 model
Node/tsx tests. Additional initcode-gate target (15 tests) passed. Native solc
0.8.34 viaIR; initcode+args canonical 48848 / demo 48940 (<=49152), runtime
21096 / 21188 (<=24576). Compiler and diff checks pass. Deployment runner preflight
verified actual chain97, funded signer, gas budget and deployment code-size limits.

### BSC testnet chain 97 deployment evidence

- Manifest: `deployments/bscTestnet.core.json` (source commit `995ace988be5d999109754a3d9966b7004816021`).
- Vault (`TestnetEphirumVault`, 30s epoch; canonical `EphirumVault` 7d): [`0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1`](https://testnet.bscscan.com/address/0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1).
- Verification block: `149990542` (`0x286cca587a74d3b05319a2739298860b0b3b2047a0bf33b77f648ab5c118bd97`).
- Receipts: `41/41` successful (`status = 1`), total gas `24,464,832`, total fee `2,446,483,200,000,000` wei (`0.0024464832` tBNB).
- Sequence verified on-chain: 12 deploys (incl. 2 plaintext mock batchers), bootstrap, approvals & Alpha 60,000 / Prime 40,000 deposits, seed close & share pulls, supply 40,000 each to mock Aave/Venus, inject 2,000 + 2,000 mock lending gain, mock non-NAV conversion 100 -> 90 underlying Pancake proceeds, queue Alpha 12,000 / Prime 8,000 redemptions, close unwinds Aave actual received, claim both cash credits.
- Accounting conservation (exact to wei): total mock gain `4,090` -> fee `409`; claimed `20,736.199999999999999999` mock units; remaining baseline `82,944.800000000000000001`; `409 + 20,736.199999999999999999 + 82,944.800000000000000001 = 104,090` (`== asset.totalSupply()`). Phase `0`, epoch `3`, fill `1e9`, pending `0`, shares `48,000` / `32,000`.
- Independent read-only acceptance worker (`/tmp/veil-person-a/agy-testnet-acceptance.log`) verified 18/18 deployed code entries, 41/41 receipts, block hash, bindings, governance, and exact accounting conservation on chain 97 with **no mismatches**.
- All deployed assets, markets, and yields are mocks; no real market yields, explorer source verification, or production audit are claimed.

No Person B/frozen legacy implementation paths changed. Old vault.cjs fixture is
incompatible with two-slot constructor/API; independent wrapper compatibility tests
remain in the core suite. ABI joint freeze, confidential zero-rate policy, browser
flows, reporting and independent audit are not claimed. Existing dependency
advisories remain (20 development advisories at last install); no broad upgrades.

Final deploy-runner review (Antigravity, read-only) found no blocking issue. Its
resume-confirmation observation was fixed: resumed receipts also wait two blocks
and their block hash is checked. Reverted journal steps fail closed for manual
review. A completed local deployment journal is tied to its source commit; repeat
deploys after unrelated docs commits safely refuse a sourceCommit mismatch.
Private files were excluded from every review prompt and Git stage.
Graph refresh:998 nodes/1868edges,20 missing-source metadata warnings; AST-only
refresh retains prior prose semantics, two pre-existing files yield no symbols.
