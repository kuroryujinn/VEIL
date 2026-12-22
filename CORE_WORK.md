# Person A core implementation task

Coordinator: branch `person-a/core`, worktree `/home/ahir/Projects/VEIL-worktrees/person-a-core`.
Owned writes: `contracts/src/EphirumVault.sol`, `TrancheShare.sol`, proposed `interfaces/IEphirumVault.sol`, core tests except `Escrows.cjs`, shared build/config/docs, canonical graph outputs.
Worker: Antigravity agy, branch `person-a/escrows`, worktree `/home/ahir/Projects/VEIL-worktrees/person-a-escrows`.
Owned writes: three `contracts/src/escrows/*.sol` files and `contracts/test/core/Escrows.cjs` only.
Dependencies: the exact lock/accept/refund/delivery API implemented by the three escrow contracts; existing OpenZeppelin and token implementations. No Person B or frozen legacy edits. No concurrent graph directories.
Checks: isolated escrow unit tests, core compile/unit/end-to-end, Foundry fuzz where available, BigInt differential comparison, model regression, Graphify refresh and explicit-path review.
Integration: review worker commit; cherry-pick source sequentially, regenerate canonical graph as coordinator. No branch/worktree deletion without approval.
Scope: idle-only core + three tranche tokens + custody. ABI additive APIs are draft and unfrozen, pending Person B coordination. No real adapter or network deployment claims.

Worker source delivery `72a0321` was reviewed and integrated as `633fddc`.
Worker is finished; escrow ownership is now serialized back to the coordinator
for integration fixes and adversarial transfer checks. Read-only follow-up review
completed; fee waiver finding matches the specification, and credit acknowledgement
was tightened across all deposit credits. No worker is concurrently editing.


Verification scope: idle-core local EVM, contract-batcher flow, model and Foundry
FFI differential fuzz; frozen legacy wrapper/share checks run separately from its
obsolete two-argument deposit-foundation assertion. Real-network and Person B
consumer acceptance are not claimed. Source changes preserve legacy files.


Validated final milestone:
- `npm run test:all` in contracts: compile; 28 Hardhat cases (including 32 seeded
  differential scenarios); 4 Foundry fuzz tests with 800 cases (32 FFI BigInt
  comparisons); 14 Node/tsx model tests; 5 legacy wrapper/share tests.
- Strict TypeScript check for model and FFI oracle passed.
- Entire frozen historical suite: 5 pass, 1 obsolete deposit-ABI assertion fails;
  reported explicitly rather than changing the frozen file.
- Runtime vault size: 20,426 bytes, below EIP-170's 24,576-byte limit.
- Graphify refresh: 653 nodes / 1,184 edges; 11 missing-source metadata warnings,
  two existing source files without extracted symbols, community labels changed.
  Code refresh is AST-only; changed prose may retain prior semantic indexing.
  Portable graph source locations were checked and contain no absolute paths.
- No real deployment, wallet/browser acceptance, adapter integration, ABI freeze,
  or independent audit is claimed. Existing dependency advisories are documented.
