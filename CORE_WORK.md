# Person A two-tranche implementation task

User-approved behavior: only Alpha and Prime. Prime receives its 3.65% annual
income target first; Alpha receives the remaining gains after the existing 10%
performance fee. Losses exhaust Alpha before any loss touches Prime. The user
selected a 50% minimum Alpha backing floor for flows. A loss can breach that
floor without assigning losses early to Prime; recovery preserves the current
exact ratio for exits and rejects ordinary deposits.

## Ownership and isolation

Coordinator: `person-a/core`, `/home/ahir/Projects/VEIL-worktrees/person-a-core`.
Owns vault/model/interface, integration tests except Escrows.cjs, shared docs/config
and canonical graph outputs. Source is integrated sequentially on this branch.

Antigravity worker: `person-a/two-escrows`, separate worktree
`/home/ahir/Projects/VEIL-worktrees/person-a-two-escrows`.
Assigned writes: QueuedShareEscrow.sol, ClaimEscrow.sol, DepositEscrow.sol if needed,
and contracts/test/core/Escrows.cjs. Exact dependency: two-slot order [Alpha, Prime],
constructor arrays IERC20[2], valid indices 0/1, unchanged credit/custody methods.
Worker delivered f1d65fa, reviewed and integrated as b705e49. It reported its tests
blocked by the pre-migration vault; the coordinator's integrated escrow tests pass.
Worker graph changes remain local and unstaged; no worktree or branch was deleted.
The earlier initial escrow implementation/review was also performed through agy.

## Compatibility

- ABI_VERSION: `2-draft-two-tranche-idle`, unfrozen pending Person B agreement.
- Alpha=0, Prime=1; no Core token, getter, accounting target or third custody slot.
- Two-element constructor/batcher arrays are breaking changes requiring new
  deployment and consumer migration. No deployed-state migration is claimed.
- Shared PERSONA/PERSONB/PROJECT specifications now describe two legs; Person B
  owns migration of its code. No writes touched forbidden B-owned directories or
  frozen frontend/ConfidentialAsset.sol/vault.cjs/src/test paths.
- The frozen legacy suite cannot deploy its old three-slot fixture. Its wrapper
  functional checks now run independently in owned core tests; the frozen file
  remains untouched and is not silently presented as passing.

## Acceptance evidence

`npm run test:all` in contracts passes: compile; 35 Hardhat tests including 32
seeded EVM/BigInt scenarios and contract-batcher end-to-end flows; 4 Foundry fuzz
tests with 800 cases (32 use the BigInt FFI oracle); 16 Node/tsx model tests.
Strict TypeScript check passes for the model and oracle. Explicit regression:
50/50 pool -> losses 20, 30, 10 -> remaining balances 30/50, 0/50, 0/40. Income
shortfalls never debit Alpha to manufacture a guaranteed Prime payment.

Graphify is refreshed after the refactor; see handoff for extraction warnings.
No live deployment, adapter integration, browser/wallet acceptance, ABI freeze,
independent audit or Vitest migration is claimed. Existing dependency advisories
remain documented in contracts/README.md. The earlier architecture document is
marked historical; PROJECT.md is the current two-tranche specification.

Final graph refresh: 659 nodes / 1,195 edges; 11 missing-source metadata warnings,
two existing files without symbols, and changed community labels. Code refresh is
AST-only; prose may retain prior semantic indexing. Vault runtime: 19848 bytes
(measured from the pinned compiler artifact).

Antigravity output verification: all three saved reports were compared with their
commits and integrated source. The latest report accurately disclosed that worker
compilation/tests were blocked until the vault constructor changed; the integrated
suite resolves that dependency. The earlier static review's credit-acknowledgement
concern was hardened, its fee-waiver question matches the specified policy, and
accepted governance handover now clears its timestamp. No separate nomination
cancellation API was added; it was an optional observation, not a custody defect.
