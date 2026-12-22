// SPDX-License-Identifier: MIT
// Imported from commit 44ad77e and hardened for StrategyBook integration.
pragma solidity ^0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

abstract contract VaultAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    error InvalidConfiguration();
    error OnlyVault();
    error UnexpectedInputBalance();

    address public immutable vault;

    constructor(address vault_) {
        if (vault_ == address(0) || vault_ == address(this)) revert InvalidConfiguration();
        vault = vault_;
    }

    modifier onlyVault() {
        if (msg.sender != vault) revert OnlyVault();
        _;
    }

    /// @dev Returns the balance to preserve after the protocol consumes the exact input.
    ///      Verifies transfer deltas on both sender (vault) and recipient (this adapter).
    function _pullFromVault(IERC20 token, uint256 amount) internal returns (uint256 balanceBefore) {
        uint256 vaultBefore = token.balanceOf(vault);
        balanceBefore = token.balanceOf(address(this));
        token.safeTransferFrom(vault, address(this), amount);
        if (
            token.balanceOf(vault) != vaultBefore - amount
                || token.balanceOf(address(this)) != balanceBefore + amount
        ) revert UnexpectedInputBalance();
    }
}
