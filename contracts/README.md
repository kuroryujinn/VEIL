# Core vault and custody

The Person A implementation supports an **idle-only**, plaintext aggregate vault
and transferable 18-decimal `eALPHA` and `ePRIME` shares. No strategy
addresses or network deployment are configured. Production use is not approved.

## Run verification

Use Node 20+ and Foundry. From this directory:

```sh
npm ci
npm run test:all
```

This sequentially compiles with pinned local solc-js 0.8.34, runs the core Hardhat
suite (including the unchanged wrapper compatibility checks), Foundry
fuzz/differential tests and both Node/tsx model suites. Foundry downloads native
solc 0.8.34 on first use. Its local FFI oracle invokes the pinned `tsx` dependency to execute
the independent BigInt model; `foundry.toml` explicitly enables FFI for this trusted
local test helper. Generated artifacts/caches stay in this checkout and are ignored.
Hardhat and Foundry use separate output/cache directories.

The historical three-slot suite is incompatible with the new constructor.
To reproduce that mismatch: `npx hardhat test test/vault.cjs`.
Its setup passes three batchers into a constructor that now accepts two; its old
deposit test also expects the obsolete two-argument request and vault-local pending
funds. That frozen file is unchanged. Wrapper compatibility is tested independently
in `test/core/ConfidentialCompatibility.cjs` (`npm run test:wrapper`), and current
share/custody semantics are tested in the core suite.

## Lifecycle

1. Governance authorizes batchers. There is one deposit and one redeem assignment
   per tranche per epoch. Constructor batchers initially serve both directions;
   `scheduleBatchers` can configure distinct assignments for the next epoch.
   `setBatcher` changes intake authorization only, never existing delivery rights.
2. `requestDeposit(tranche, amount, minShares)` transfers approved underlying into
   `DepositEscrow`, outside active NAV. `requestRedeem` moves shares to
   `QueuedShareEscrow` without reducing supply. Each direction/tranche can submit
   once per epoch, including after cancellation. A batcher cannot submit another
   request in that direction until its prior delivery is fully pulled.
3. At least seven days after epoch opening, anyone calls `beginClose`. It freezes
   marked NAV, supply, fees, loss carryforward and recovery floors. Intake,
   cancellation, fee collection, and batcher-assignment scheduling are sealed.
4. Anyone calls `advanceClose` once to plan the common fill and again to finalize.
   Only two tranches are processed, so each step is bounded. Finalization funds
   `ClaimEscrow` **before** burning queued shares. All transfers, burns, credits,
   deposit admission and authoritative settlement events commit atomically.
   A reverted transfer leaves the close resumable with all shares and funds intact.
5. Batchers pull newly minted shares with `claimDepositShares`, rejected deposits
   with `claimDepositRefund`, funded exit cash with `claimUSDC`, and unburned shares
   with `claimUnfilledShares`. Caller identity owns every credit; recipients cannot
   select another batcher's funds. These pulls remain available while paused,
   closing, or revoked. Redemption acknowledgement waits for both cash and shares.

`cancelDeposit` and `cancelRedeem` work before sealing, even when intake is paused
or the batcher is revoked. Governance can abort either unfunded close phase;
after one day anyone can abort, then cancel/pull their requests. A finalized
funded claim is never abortable or reclaimable by governance.

## Accounting and policy

- Gross active assets exclude pending deposits, funded claims, refunds and the
  explicit terminal reserve. This version keeps all active assets idle.
- Losses consume Alpha completely, then Prime. This remains true after the 50%
  coverage floor is breached; the floor never shares a loss with Prime early.
  Gains recover pooled loss carryforward
  before performance fees, then meet the Prime target and give the residual to
  the most junior live tranche. Unpayable accrued fees are permanently waived.
- Immutable pilot parameters: fee 10%; Prime target APR 3.65%; Alpha weight floor 50%.
  The two-tranche design and 50% floor are user-approved; deployment approval
  remains outstanding. APR targets use the prior post-settlement assets and seconds since
  the last finalized close; frozen prices do not change while close is in progress.
- A common 1e9-grid fill is constrained by available cash, fee reserves and the
  Alpha coverage ratio. Burn/payout floors are checked again; one half-fill retry is
  allowed, then zero. Recovery uses the exact current rational floor for a breached
  Alpha ratio and refunds ordinary deposits.
- Deposits are admitted Alpha -> Prime at frozen prices, after exit
  funding. They cannot finance that earlier exit budget. `minShares` is an
  absolute aggregate minimum. Zero-share outputs and zero-NAV dilution reject
  into refund custody, rather than stranding an entire epoch.
- Zero-NAV redemptions return all shares. Same-close terminal reseeding is
  refunded. Full terminal burns pay their full frozen NAV, so no terminal pricing
  dust remains under this rule. An empty pool with unsolicited surplus must call
  permissionless `quarantineTerminalSurplus` before closing; that reserve remains
  outside NAV and cannot be swept into a new depositor's shares.
- Asset totals and individual tranche supplies are bounded by `uint128.max`.
  Exact rational coverage products then fit uint256; share pricing/fees use
  OpenZeppelin `Math.mulDiv`. These are accounting bounds, not ERC-7984 limits.
- Incoming/outgoing asset transfers check both sender and recipient deltas where
  the underlying is moved, rejecting receiver taxes and sender surcharges.
  Escrows have one immutable vault, backed caller-specific obligations, and no
  administrator sweep. Unsolicited escrow tokens are not spendable credits.

## Handoff and remaining gates

`IEphirumVault.sol` is **v2 draft, not jointly frozen** (ABI_VERSION
`2-draft-two-tranche-idle`). Exactly two slots exist: Alpha `0`, Prime `1`; there
is no Core token or slot. Prime moved from old index `2` to `1`. Constructors and
batcher schedules accept two-element arrays, so this requires new deployment and
consumer migration; it is not an upgrade to any deployed three-slot instance.
The base requested ABI is implemented; additive public delivery, cancellation, phase and close APIs are
proposals for Person B review. No Person B consumer or frozen legacy frontend
has been changed or claimed compatible; the shared Person B specification records
the required two-leg migration. The wrappers' pre-burn zero-rate policy and
zero-NAV resolution still
require joint integration tests before confidential batcher release.

The two tranche tokens retain their original vault-only mint/burn rules and
ordinary ERC-20 transfers. A deployed governance address must be an approved
external timelock: the deployer initially governs local fixtures; the two-day
nomination delay in this core is only for governance handover, not a substitute
for timelocking governance operations.

Real Aave/Venus adapters, market/fork checks, browser/wallet/confidential flows,
reporting, audits and chain-97 deployment are outside this idle-core milestone.
Reporting has no hook into custody or close, and all local close tests run without
it. No deployment manifest or fabricated receipts are generated.

The pinned legacy Zama config supports local chain 31337, Ethereum and Sepolia;
BSC support remains unverified. FHE checks use the local mock. Existing development
dependency advisories remain (npm reported 20: 10 low, 3 moderate, 7 high); no broad
or breaking dependency upgrade was folded into the core change.
