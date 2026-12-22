// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {CoprocessorConfig} from "@fhevm/solidity/lib/Impl.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from
    "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";

abstract contract EphirumFheConfig {
    error UnsupportedChain(uint256 chainId);

    constructor() {
        if (block.chainid == 31337) {
            FHE.setCoprocessor(ZamaConfig.getEthereumCoprocessorConfig());
        } else if (block.chainid == 97) {
            // BSC testnet host contracts from Zama's protocol registry.
            FHE.setCoprocessor(
                CoprocessorConfig({
                    ACLAddress: 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36,
                    CoprocessorAddress: 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08,
                    KMSVerifierAddress: 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB
                })
            );
        } else {
            revert UnsupportedChain(block.chainid);
        }
    }
}

/// @dev Wraps an 18-decimal vault asset or tranche share into six confidential decimals.
/// Shielding and finalized unshielding transfer public underlying tokens.
abstract contract EphirumAssetWrapper is ERC7984ERC20Wrapper, EphirumFheConfig {
    error InvalidUnderlying(address token);

    constructor(IERC20 token, string memory name_, string memory symbol_)
        ERC7984(name_, symbol_, "")
        ERC7984ERC20Wrapper(token)
    {
        if (address(token).code.length == 0 || IERC20Metadata(address(token)).decimals() != 18) {
            revert InvalidUnderlying(address(token));
        }
    }
}

contract CUSDC is EphirumAssetWrapper {
    constructor(IERC20 asset) EphirumAssetWrapper(asset, "Confidential USDC", "cUSDC") {}
}

contract CPrime is EphirumAssetWrapper {
    constructor(IERC20 prime) EphirumAssetWrapper(prime, "Confidential Prime", "cPrime") {}
}

contract CAlpha is EphirumAssetWrapper {
    constructor(IERC20 alpha) EphirumAssetWrapper(alpha, "Confidential Alpha", "cAlpha") {}
}
