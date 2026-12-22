# Project guidance

## Two-person track ownership (mandatory)

- This checkout's user is **Person A**. Default all implementation here to [PERSONA.md](PERSONA.md). Person B must explicitly select [PERSONB.md](PERSONB.md) in a separate checkout/worktree and branch; do not infer a role change from a file being opened.
- Read the active track specification before edits. Person A may never create/edit/generate code in Person B's owned directories; Person B may never do so in Person A's owned directories. Ownership is defined in those files. Request cross-track work from its owner.
- Person A is the single integration owner of root/shared docs, manifests/lockfiles, common build configuration, the initial shared interface and canonical Graphify outputs. Person B owns only its listed paths and `deployments/bscTestnet.zama.json`; Person A owns `deployments/bscTestnet.core.json`. Track-local package files belong to that track.
- Freeze `IEphirumVault.sol` jointly on Day 1. After freeze it is read-only to both tracks until a coordinated version bump. The current vault does not yet implement the proposed ABI. Resolve missing share delivery, refund, cancellation and close APIs before freezing; no invented selectors.
- Freeze legacy `frontend/`, `contracts/src/ConfidentialAsset.sol`, `contracts/test/vault.cjs` and `contracts/src/test/` during parallel development. Only a separately agreed integration migration may change them.
- Use independent branches/checkouts or worktrees (suggested `person-a/core` and `person-b/zama`). Never implement directly on a shared branch or use a shared mutable graph directory. Record task, branch, worktree, owned paths, dependencies and checks before parallel work.
- Person A integrates source sequentially and commits regenerated portable graph outputs. Person B refreshes its local graph but does not stage canonical graph outputs; supply refresh results for Person A to regenerate. This refines the general Graphify commit rule below.
- Graphify is an index, not a write lock. Ownership review and separate worktrees prevent collisions. Do not assume a graph refresh enforces permissions.

## Graphify

- Before exploring architecture or tracing relationships across files, read `graphify-out/GRAPH_REPORT.md` and use the existing graph as the starting point.
- For targeted definitions and call relationships, use Graphify's `def`, `callers`, `callees`, `chain`, `importers`, `tests`, and `outline` commands where available.
- Verify conclusions against source files and tests; the graph is an index, not a substitute for source evidence.
- After source changes that affect the graph, run `graphify update .` from the repository root. Use `graphify update . --force` after deletions/refactors if stale graph nodes remain.
- Both teammates use Graphify. At the start of every task, after pulling or integrating a teammate's changes, run `graphify update .` from the repository root before relying on the graph. Read the refreshed `graphify-out/GRAPH_REPORT.md` before architecture or relationship exploration.
- After each task that changes source, refresh Graphify again before committing or handing off. Use `graphify update . --force` after deletions/refactors if stale nodes remain.
- Commit the portable outputs `graphify-out/GRAPH_REPORT.md`, `graphify-out/graph.json`, and `graphify-out/graph.html` with the source changes so both teammates share the current index. Keep Graphify caches, manifests, interpreter paths and temporary files ignored.
- When branches conflict in generated graph outputs, resolve source conflicts first, then regenerate the graph from the integrated source instead of manually merging generated graph data. Stage the regenerated outputs and verify the report against source and tests.
- Report Graphify refresh failures or extraction warnings at handoff; a successful refresh does not replace compilation or tests.

## Mandatory skills

- Use Graphify for repository orientation and relationship tracing; follow its installed `SKILL.md` and the refresh rules above.
- Use the `ponytail` skill in `ultra` mode for implementation, fixes, refactors and reviews. Read its installed `SKILL.md`; question unjustified scope and choose the smallest complete solution. `ponytail:ultra` means this mode, not a separate skill package.

## Multiple agents and worktree isolation

- A coordinator assigns each worker a unique branch and separate Git worktree outside this checkout (for example, a sibling `VEIL-worktrees/<task>` directory). Never share a working directory or branch between concurrent workers.
- Before dispatch, record each worker's task, branch, worktree, owned paths, dependencies, and acceptance checks in the coordinator's task notes. Assign each writable path to exactly one worker.
- Shared files (including AGENTS.md, PROJECT.md, dependency manifests/lockfiles, common interfaces, migrations, and integration configuration) have one explicit owner. Other workers request changes through the coordinator.
- Workers edit only their assigned paths and commit only their changes. Never reset, clean, stash, overwrite, or revert another agent's work. Inspect status before edits and commits; stage explicit files.
- Agree shared interfaces before parallel implementation. If ownership must overlap, pause the affected work and serialize the edit through its owner.
- Each worktree maintains its own Graphify data and ignored caches, refreshing after relevant changes. Only Person A integrates canonical tracked outputs. Do not concurrently write a shared graph output directory.
- Use separate service ports, temporary directories, test databases and generated output paths. Avoid shared mutable external state unless the coordinator explicitly serializes access.
- Workers report commit IDs, changed paths, checks and blockers. The coordinator integrates commits sequentially, resolves conflicts with owners, refreshes Graphify, and runs relevant integration checks.
- Do not delete worktrees or branches until their changes are integrated or explicitly preserved and the coordinator approves cleanup. These rules govern isolation; they do not require spawning agents for every task.
