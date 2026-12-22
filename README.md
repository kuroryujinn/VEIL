# Ephirum

Ephirum is an early-stage DeFi vault project for Binance-Peg USDC on BNB Smart Chain. The proposed design pools deposits in one vault and offers two share classes with different priorities for income and losses.

## How the vault is designed to work

- **Prime** receives income first up to its target return and absorbs losses only after Alpha reaches zero.
- **Alpha** receives the remaining income and absorbs losses first. The minimum Alpha backing is 50% for deposits and withdrawals; losses can breach that floor and trigger recovery mode.

The vault is designed to supply assets to lending markets and process eligible withdrawal requests at a weekly close. When available liquidity limits withdrawals, eligible requests are filled at the same percentage.

## Project status

The Person A core implements a testnet-only vault with Aave/Venus strategy accounting, two transferable tranche tokens,
segregated escrows, and weekly aggregate settlement. Local end-to-end and fuzz tests
cover deposits, share delivery, partial/full/zero redemptions, refunds, and claims.
See [core operation and verification](contracts/README.md) and the
[current two-tranche design](PROJECT.md).

The release is deployed and verified on BSC testnet chain 97 at
[`0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1`](https://testnet.bscscan.com/address/0xaF0741E96B29b5D1c8f29d0c40f52391575b0ee1)
(manifest: [`deployments/bscTestnet.core.json`](deployments/bscTestnet.core.json))
with explicitly mocked assets, markets, yield, and a 30-second demo epoch
(`TestnetEphirumVault`; canonical `EphirumVault` remains 7 days).
It is not production-approved. The additive ABI is unfrozen;
Person B integration and ABI agreement, production governance, reporting and an
independent audit remain separate release gates. The legacy frontend is frozen
and is not wired to this core.
