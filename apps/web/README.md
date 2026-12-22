# Ephirum web

The React and wagmi app checks the BNB Smart Chain Testnet deployment and initializes the Zama browser provider. The paired Zama packages are pinned to `3.10.0`.

```powershell
npm ci
npm run dev
npm run build
npm run verify:bsc
```

Set `BSC_TESTNET_RPC_URL` to use another chain 97 RPC for the verification script. It checks the core against its manifest and verifies the official Zama test pair, registry and relayer access. Ephirum's `CUSDC` wraps the exact 18-decimal vault asset. The official `cUSDCMock` wraps its own six-decimal test token.

## Confidential demo

`npm run test:zama` from `contracts/` runs the local wrapper and batcher tests. They exercise shielding, paired deposits, and partial and zero-fill redemption against the testnet core fixture and local FHEVM mock.

After the confidential deployment is verified, serve its manifest as `/bscTestnet.zama.json`. The app checks the chain, core ABI version, router and wrapper backing before enabling wallet actions. The manifest must include `chainId`, `vault`, `abiVersion`, `router` and `wrappers` with `cash` and ordered `shares: [Alpha, Prime]`. Record the deployment block/hash, source commit and successful transaction receipts with it.

The keeper's `npm run step` reads that manifest and reports the next action. Use `npm run step -- --send` with a funded testnet-only signer in `ZAMA_KEEPER_TESTNET_KEY` for one simulated, confirmed step. The indexer's `npm run sync` reads finalized aggregate events into the PostgreSQL instance specified by `DATABASE_URL`. Each run advances one window of up to 500 blocks.

From `services/indexer/`, run `npm run test:integration` with `TEST_DATABASE_URL` set to a PostgreSQL test database. The test uses a temporary schema and a local RPC fixture to check cursor recovery, canonical-log validation, rollback and duplicate prevention.

## BSC Testnet evidence

Verified at block `149980445` on chain `97`, using the published `bscTestnet` preset and live RPC calls.

| Contract | Address | On-chain result |
| --- | --- | --- |
| Zama wrapper registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` | Recognizes cUSDCMock |
| USDCMock | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` | Six decimals |
| cUSDCMock | `0xbD875FBC6048461f703691793049Da082CeF9e78` | Six decimals, wraps the listed USDCMock at rate 1 |

The registry, both assets, and the preset ACL, KMS and input verifier had deployed bytecode. The preset's shared relayer returned HTTP 200 and key/CRS metadata from `https://relayer.testnet.zama.org/v2/keyurl` without an API key. Chrome rendered the production build and read both live assets.

Live public decryption matched a [finalized Zama cUSDCMock unwrap](https://testnet.bscscan.com/tx/0xb11669fe9a677716daa353c73a266d816c627ad53efaa1cb877b3ba4aadb4118). Run `npm run verify:bsc -- <transaction-hash>` to reproduce the check. The script compares the relayer result with the amount disclosed in the receipt. The Ephirum wrapper, batcher and router deployment still needs its own round trip.

## Person A handoff

- The pilot wrappers use the published BSC testnet host addresses with `@fhevm/solidity@0.11.1`. Verify the deployed wrappers against the testnet contracts.
- The pilot uses the 18-decimal core mock directly. Any move to a six-decimal core asset requires a coordinated asset and accounting change.
- Freeze the draft core ABI and approve the low-output and dust policy before live integration. Verify the governance assignments for both deposit and redeem batchers before accepting intake.

Sources [Zama BNB release](https://www.zama.org/post/zama-is-now-multichain-bringing-confidentiality-to-the-bnb-chain-ecosystem), [Zama SDK configuration](https://github.com/zama-ai/sdk/blob/main/docs/gitbook/src/guides/configuration.md), [Zama testnet registry](https://github.com/zama-ai/protocol-registry/blob/main/testnet.md) and [BSC Testnet token list](https://github.com/zama-ai/protocol-registry/blob/main/tokenlist/bsc_testnet.tokenlist.json).
