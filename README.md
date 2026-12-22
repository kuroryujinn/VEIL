# Ephirum

Ephirum is an early-stage DeFi vault project for Binance-Peg USDC on BNB Smart Chain. The proposed design pools deposits in one vault and offers three share classes with different priorities for income and losses.

## How the vault is designed to work

- **Prime** receives income first and absorbs losses last.
- **Core** sits between Prime and Alpha for both income and losses.
- **Alpha** receives the remaining income and absorbs losses first.

The vault is designed to supply assets to lending markets and process eligible withdrawal requests at a weekly close. When available liquidity limits withdrawals, eligible requests are filled at the same percentage.

## Project status

The repository contains the [v1 architecture](docs/superpowers/specs/2026-12-22-ephirum-v1-design.md), a frontend preview, and initial [Aave V3 and PancakeSwap V3 adapters](contracts/README.md). Vault integration and deployment are pending.
