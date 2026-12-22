# Ephirum protocol adapters

Run from `contracts/` with Node.js and Foundry installed.

```sh
npm ci
forge test
```

## BNB Smart Chain fork tests

The `fork` profile runs local simulations against deployed contracts at pinned blocks. Aave's BNB market runs on a mainnet fork at block `140850411` because Aave lists no BNB Smart Chain Testnet deployment. PancakeSwap uses its Testnet V3 router and the WBNB/CAKE pool at block `149978261`, with the 500 fee tier. [Aave deployment list](https://aave.com/help/aave-101/accessing-aave) · [PancakeSwap testnet deployment](https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-periphery/deployments/bscTestnet.json)

In PowerShell from `contracts/`, point Foundry at RPC endpoints that serve state for the pinned blocks.

```powershell
$env:BSC_MAINNET_RPC_URL = 'https://bsc-rpc.publicnode.com'
$env:BSC_TESTNET_RPC_URL = 'https://bsc-testnet-rpc.publicnode.com'
$env:FOUNDRY_PROFILE = 'fork'
forge test -vv
```

Use `--match-contract AaveV3BnbForkTest` or `--match-contract PancakeSwapV3BnbTestnetForkTest` to run one suite. Foundry executes all state changes locally. Each suite reads only its own RPC variable.

## Aave V3

`AaveV3Adapter` holds one lending position. The vault approves the adapter to pull the amount passed to `supply`. `withdraw` returns the amount of underlying received directly by the vault. Pass `type(uint256).max` to close the full position. Both actions are restricted to the configured vault.

`markedAssets` reads the live aToken balance in underlying units. `estimatedWithdrawableAssets` caps that mark by physical and virtual reserve cash and returns zero when the reserve is inactive or paused. Use the vault's actual balance delta for settlement. The implementation uses the Aave V3 Pool ABI with `getReserveAToken` and `getVirtualUnderlyingBalance`. [Aave V3 Pool interface](https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/interfaces/IPool.sol)

The [Aave BNB address book](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3BNB.sol) lists the following BNB Smart Chain configuration for the USDC market.

| Parameter | Address |
| --- | --- |
| Binance-Peg USDC | `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d` |
| Aave V3 Pool | `0x6807dc923806fE8Fd134338EABCA509979a7e0cB` |
| aUSDC | `0x00901a076785e0906d1028c7d6372d247bec7d61` |

## PancakeSwap V3

`PancakeSwapV3Adapter` executes single-hop, exact-input swaps on an immutable directional token pair and fee tier. The vault grants the input allowance and supplies a nonzero minimum output and deadline. The adapter requires the entire input to be spent, verifies the vault's actual output against the minimum, and returns the amount received. The adapter supports standard ERC-20 tokens.

Configure the dedicated V3 `SwapRouter` at `0x1b81D678ffb9C0263b24A97847620C99d213eB14` for BNB Smart Chain. Confirm the chosen pair and fee tier separately before deployment. The proposed pilot uses lending strategies. A swap through this adapter opens no liquidity position. [PancakeSwap V3 deployments](https://developer.pancakeswap.finance/contracts/v3/addresses)

## Integration status

Read-only checks at BNB Smart Chain block `140850411` confirmed the configured Aave Pool returned the listed aUSDC address and exposed the reserve configuration and virtual balance. The PancakeSwap router returned the V3 factory `0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865`.

The fork tests cover Aave supply, interest accrual, partial withdrawal and full exit, plus PancakeSwap output delivery and slippage rollback. Vault integration and deployment are pending. The vault will need to authorize each action, enforce allocation policy, and derive swap limits before calling the adapters.
