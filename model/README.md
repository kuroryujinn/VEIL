# Two-tranche reference calculations

Person A's plaintext reference uses bigint 18-decimal base units and basis-point
rates. `tranches.ts` retains the existing mark and share-price helpers.
`reference.ts` adds settlement from a **post-mark frozen ledger**: common cash
and coverage-constrained exit fill, actual-burn pricing, one half-fill retry then
zero, unfilled-share deliveries, Alpha → Prime deposit admission, absolute
minimum shares, refunds, and the next baseline. Pending deposit cash must not be
included in `idleCash`; funded claims are excluded too. `unpaidFees` is reserved
from idle cash. Recovery floors use exact pre-flow rational ratios.

`fixtures/settlement.json` records decimal-string specification examples and their
provenance. The inherited 103,600 net / 400 fee example uses legacy 4% Prime APR,
with the intermediate target removed and residual given
to Alpha. The current Prime pilot APR is separately tested at 3.65%. The Alpha
coverage floor is 50%. Losses exhaust Alpha before touching Prime; a floor breach
changes flow admission to recovery rules and never splits losses early.

Run both model suites using the repository's existing `tsx` installation:

```sh
contracts/node_modules/.bin/tsx --test model/tranches.test.ts model/reference.test.ts
frontend/node_modules/.bin/tsc --ignoreConfig --types node --typeRoots frontend/node_modules/@types --noEmit --strict --target ES2022 --module ESNext --moduleResolution Bundler --skipLibCheck model/*.ts
```

The test runner is pinned in `contracts/package.json`; type checking can use the
existing frontend TypeScript installation. No frontend files are changed. Vitest migration is still outstanding;
these are Node/tsx tests, not Vitest or Foundry acceptance.

## Policy and integration limits

Zero-NAV redemptions preserve shares pending a jointly approved burn policy.
Deposits into a tranche fully redeemed in this close are refunded, avoiding
reseeding against obsolete frozen supply. A tranche empty before this close can
start at one unit per share. An entirely empty pool cannot use `markTranches`
without external terminal reconciliation. Terminal burns pay their full frozen
NAV; the explicit sweep field remains zero under this proportional price rule.
The reference is pure calculation, not custody, batcher authorization, persistence,
or a deployable vault. No ABI changes or freeze are implied.

## Task record

- Task: exact-integer settlement reference, Person A.
- Branch/worktree: `person-a/core`, sibling `VEIL-worktrees/person-a-core`.
- Writes: reference source/tests/fixtures, this model guide, canonical Graphify outputs.
- Dependencies: two-tranche `tranches.ts`; Person B API coordination remains pending.
- Acceptance: both model suites, strict TypeScript, diff/path review, Graphify refresh.
