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
Node/tsx tests. Compiler and diff checks pass. Deployment runner preflight verified
actual chain97, funded signer, gas budget and deployment code-size limits. Final
on-chain receipts and readback are recorded separately in the deployment manifest.

No Person B/frozen legacy implementation paths changed. Old vault.cjs fixture is
incompatible with two-slot constructor/API; independent wrapper compatibility tests
remain in the core suite. ABI joint freeze, confidential zero-rate policy, browser
flows, reporting and independent audit are not claimed. Existing dependency
advisories remain (20 development advisories at last install); no broad upgrades.

Final deploy-runner review (Antigravity, read-only) found no blocking issue. Its
resume-confirmation observation was fixed: resumed receipts also wait two blocks
and their block hash is checked. Reverted journal steps fail closed for manual
review. Private files were excluded from every review prompt and Git stage.
Graph refresh:998 nodes/1868edges,20 missing-source metadata warnings; AST-only
refresh retains prior prose semantics, two pre-existing files yield no symbols.
