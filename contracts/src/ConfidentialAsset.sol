// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Shared wrapper for USDC and each tranche share. No privileged mint or withdrawal.
/// @dev Shielding and finalized unshielding amounts are public. Inner transfers are confidential.
contract ConfidentialAsset is ERC7984ERC20Wrapper, ZamaEthereumConfig {
    constructor(IERC20 asset, string memory name_, string memory symbol_)
        ERC7984(name_, symbol_, "") ERC7984ERC20Wrapper(asset)
    {
        require(address(asset) != address(0), "Zero asset");
        require(address(asset).code.length > 0, "Asset must be a contract");
    }
}
