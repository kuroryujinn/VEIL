# Ephirum

Ephirum is an early-stage DeFi vault project for Binance-Peg USDC on BNB Smart Chain. The proposed design pools deposits in one vault and offers two share classes with different priorities for income and losses.

## How the vault is designed to work

- **Prime** receives income first up to its target return and absorbs losses only after Alpha reaches zero.
- **Alpha** receives the remaining income and absorbs losses first. The minimum Alpha backing is 50% for deposits and withdrawals; losses can breach that floor and trigger recovery mode.

The vault is designed to supply assets to lending markets and process eligible withdrawal requests at a weekly close. When available liquidity limits withdrawals, eligible requests are filled at the same percentage.

## Project status

The Person A core implements a testnet-only vault with Aave/Venus strategy accounting, two transferable tranche tokens,
segregated escrows, and aggregate settlement. Local end-to-end and fuzz tests
cover deposits, share delivery, partial/full/zero redemptions, refunds, and claims.
See [core operation and verification](contracts/README.md) and the
[current two-tranche design](PROJECT.md).

The release is deployed and verified on BSC testnet chain 97 at
[`0xf9bDC9c9201d1af2f8D2E33241d09Ae14cA624eE`](https://testnet.bscscan.com/address/0xf9bDC9c9201d1af2f8D2E33241d09Ae14cA624eE)
(manifest: [`deployments/bscTestnet.core.json`](deployments/bscTestnet.core.json))
with explicitly mocked assets, markets, yield, and a 30-second demo epoch
interval. Canonical `EphirumVault` advertises a seven-day interval.

The [Zama integration](apps/web/README.md) includes confidential wrappers,
batchers, a two-leg router, a keeper, a PostgreSQL indexer, and a wallet app.
Local FHEVM tests cover paired deposits and partial, zero-fill, and expired
redemptions. The existing chain-97 core uses plaintext test batchers. The draft
ABI, low-output and dust policy, and live Ephirum wallet round trip remain release
gates. Production governance, reporting, and audit work are tracked separately.
