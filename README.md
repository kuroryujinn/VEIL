# Ephirum

Ephirum is an early-stage DeFi vault project for Binance-Peg USDC on BNB Smart Chain. The proposed design pools deposits in one vault and offers three share classes with different priorities for income and losses.

## How the vault is designed to work

- **Prime** receives income first and absorbs losses last.
- **Core** sits between Prime and Alpha for both income and losses.
- **Alpha** receives the remaining income and absorbs losses first.

The vault is designed to supply assets to lending markets and process eligible withdrawal requests at a weekly close. When available liquidity limits withdrawals, eligible requests are filled at the same percentage.

## Project status

The Person A core implements an idle-asset vault, three transferable tranche tokens,
segregated escrows, and weekly aggregate settlement. Local end-to-end and fuzz tests
cover deposits, share delivery, partial/full/zero redemptions, refunds, and claims.
See [core operation and verification](contracts/README.md) and the
[v1 architecture and system design](docs/superpowers/specs/2026-12-22-ephirum-v1-design.md).

This is not a deployed or production-approved vault. The additive ABI is unfrozen;
Person B integration, lending adapters, external timelock deployment, reporting,
and real-network acceptance remain release gates. The legacy frontend is frozen
and is not wired to this core.
