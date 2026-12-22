# Two-tranche testnet vault

The core implements Alpha (0), Prime (1), segregated custody, weekly settlement,
and Aave/Venus lending through an immutable `StrategyBook`. Alpha absorbs losses
until zero; only then does Prime lose value. Prime receives its 3.65% annual target
from actual gains; Alpha gets the residual after a 10% performance fee. The minimum
Alpha backing for flows is 50%. Losses can breach it and trigger recovery.

## Network and mock yield

This release is **testnet-only**: chain 97 for deployment, chain 31337 for local
regression. The constructor rejects other chains. No mainnet RPC, addresses or
fork fixtures are configured. Testnet assets, markets and injected gains are mocks,
not real USDC or investment returns. The existing Pancake adapter is a swap route;
its mock produces conversion proceeds, not lending interest.

`TestnetEphirumVault` is an explicit demo subclass with a 30-second epoch. Other
accounting and custody logic is inherited unchanged. `EphirumVault` retains its
seven-day epoch. The deployment manifest identifies the exact contract and clock;
these fixtures are not approved for real assets or production.

## Verification and deployment

From `contracts/` with Node and Foundry:

```sh
npm ci
npm run test:all
npm run preflight:testnet  # read-only signer/network/budget checks
npm run deploy:testnet
```

The test suite includes Hardhat E2E and fault regressions, native Foundry adapter
unit tests and 800 fuzz cases (32 compare against the BigInt oracle), plus 16 model
tests. FFI executes only the local trusted oracle. Hardhat and Foundry use separate
caches. Pinned solc 0.8.34 uses viaIR to keep both vault initcode (including constructor
arguments) and runtime within EVM limits. Native solc downloads on first Foundry use.

The deployer reads `TESTNET_PRIVATE_KEY` from the environment or the ignored local
`contracts/.env.testnet` file (permissions 600). It checks the RPC's actual chain ID,
signs only for 97, and bounds gas price. It never prints or publishes the key.
`BSC_TESTNET_RPC_URL` can override the default BSC testnet endpoint. Deployments and
transactions are journaled under ignored `contracts/cache/` and resumed by hash.
The script writes `deployments/bscTestnet.core.json` only after funded claim pulls,
anti-replay and read-back/conservation checks succeed; no placeholder addresses.
The verified chain-97 demo vault is deployed at
[`0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1`](https://testnet.bscscan.com/address/0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1)
(source commit `995ace988be5d999109754a3d9966b7004816021`, block `149990542`,
41/41 receipts, total fee `0.0024464832` tBNB). A completed local deployment journal
is tied to its source commit; repeat deploys after unrelated docs commits safely
refuse a `sourceCommit` mismatch.

Public ABIs live in `deployments/abi/`. The old frozen `test/vault.cjs` uses an
obsolete three-batcher constructor and deposit API. Its source remains untouched;
wrapper compatibility runs independently in `test/core/ConfidentialCompatibility.cjs`.
Model tests remain Node/tsx; no Vitest migration is claimed.

## Strategy custody and controls

Every core vault constructs one immutable StrategyBook and grants it underlying
allowance. Only governance can supply, and only through registered adapters whose
asset and vault bindings match. The book holds no deposit/refund/share/claim credits.
Each position is capped at 50% of net active assets. Supply checks current marks,
coverage, idle cash and fee reserves, and is blocked by pause, recovery, impairment
or permanent wind-down. Downstream allowances are exact and cleared after calls.

`initializeStrategies` provides constructor-equivalent setup once, before any
active assets, shares or pending intake exist. Later adapter changes and recovery
routes have a two-day queue. Replacing an adapter requires zero receipt tokens,
including when those tokens have zero recognized value; recovery rights cannot be
orphaned by switching addresses. Deployed governance should be an approved external
TimelockController; the local/testnet demo's EOA is labelled accordingly. Local tests
exercise real OpenZeppelin timelock handover and scheduled operations.

The Aave and Pancake sources derive from `44ad77e`; their ownership, checks and
normalized interfaces were integrated with the existing core. Venus accrues before
marking and checks nonzero protocol return codes. Supply and withdrawals verify
actual transfer deltas and receipts. Marks and liquidity are different values:
Aave uses receipt balances; Venus uses receipt balance times the accrued exchange
rate; neither a quote nor a successful return alone funds an exit.

Marks expire after one day; `beginClose` syncs them before freezing. A failed sync
blocks stale settlement while pre-close cancellations and funded pulls remain
available. Governance can explicitly write a venue down to zero without destroying
its position. Restoration has a two-day queue and requires a fresh sync. Recoveries
first offset carried losses before generating performance fees.

The Pancake route accepts only a non-underlying input token already held in the
book and pays the immutable underlying to the vault. It cannot swap active USDC
into another asset. Route changes are delayed; conversion requires governance,
a nonzero minimum and deadline, exact input consumption and actual received output.
No AMM LP position is created or assigned a fabricated yield/NAV.

## Close and exit flow

| Phase | Value | Action |
| --- | --- | --- |
| Open | 0 | Intake, pulls, allowed allocations and pre-close cancellations |
| Sealed | 1 | Fresh marked assets, fees, loss carryforward and prices frozen |
| Unwinding | 3 | Persisted cursor attempts Aave then Venus, using idle cash first |
| Ready | 2 | Common fill planned from received cash; funded settlement commits atomically |

Anyone advances close until Open. A failed venue attempt is recorded and the next
venue is attempted. Idle book cash is released independently. Actual received cash
minus fee reserves caps one common fill; rounded burns/payouts get one half-fill
retry, then zero. Pending deposits never finance that earlier exit budget.
Finalization funds ClaimEscrow before any burn, returns unfilled shares and admits
deposits Alpha then Prime at frozen prices. Reporting has no hook into release.

Governance can abort unfunded close phases; after one day anyone can abort and
recover requests. Funded claims remain one-time caller-owned pulls while paused,
revoked or closing. Late donations/gains belong to the next mark. The next APR
period starts at actual finalization. Terminal pricing leaves no share dust under
the proportional rule; empty-pool surplus is quarantined only after strategy assets
are unwound, outside active NAV. Zero-NAV shares are returned untouched, not reseeded.

`startWindDown` is permanent: deposits and supply stop, holders can still queue
redemptions and pull funded claims. Paused/recovery/wind-down operation allows
permissionless strategy unwind without giving callers control of recipients.

## Person B handoff

ABI_VERSION is `2-draft-two-tranche-strategies`; the shared ABI remains unfrozen
until Person B approves consumer integration. Alpha=0 and Prime=1; constructors
and batcher schedules contain two elements. A batcher may have only one outstanding
request per direction, including after rotations; all deliveries must be pulled.
Use the actual accepted/minted, burned/paid and unfilled totals in authoritative
events. See `CORE_HANDOFF.md` for methods and deployment metadata.

No Zama wrappers, confidential batchers/router, keeper/indexer or frontend code is
changed here. Those remain Person B's work. The existing Zama mock compatibility
checks do not establish chain-97 SDK/relayer support. Off-chain reporting and an
independent audit are separate tasks. Existing development dependency advisories
remain documented in the task notes; no broad breaking dependency upgrade was made.
