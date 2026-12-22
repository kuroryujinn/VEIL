// SPDX-License-Identifier: MIT
// Imported from commit 44ad77e and adapted for StrategyBook integration.
pragma solidity ^0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {VaultAdapter} from "./VaultAdapter.sol";

interface IAaveV3Pool {
    function supply(address asset, uint256 amount, address onBehalfOf, uint16 referralCode) external;
    function withdraw(address asset, uint256 amount, address to) external returns (uint256);
    function getReserveAToken(address asset) external view returns (address);
    function getVirtualUnderlyingBalance(address asset) external view returns (uint128);
    function getConfiguration(address asset) external view returns (uint256);
}

/// @notice Holds a single supply-only Aave V3 position on behalf of the vault.
contract AaveV3Adapter is VaultAdapter {
    using SafeERC20 for IERC20;

    error ZeroAmount();
    error UnexpectedReceipt();
    error UnexpectedWithdrawal();

    event Supplied(uint256 assets);
    event Withdrawn(uint256 assets);

    // Bitmap offsets from Aave V3 ReserveConfiguration.
    uint256 private constant RESERVE_ACTIVE = 1 << 56;
    uint256 private constant RESERVE_PAUSED = 1 << 60;

    IERC20 public immutable asset;
    IERC20 public immutable aToken;
    IAaveV3Pool public immutable pool;

    constructor(address vault_, IERC20 asset_, IAaveV3Pool pool_, IERC20 aToken_) VaultAdapter(vault_) {
        if (
            address(asset_).code.length == 0 || address(aToken_).code.length == 0 || address(pool_).code.length == 0
                || address(asset_) == address(aToken_) || pool_.getReserveAToken(address(asset_)) != address(aToken_)
        ) revert InvalidConfiguration();

        asset = asset_;
        aToken = aToken_;
        pool = pool_;
    }

    /// @notice Returns the live marked asset balance for normalized lending adapter accounting.
    function sync() external onlyVault returns (uint256 marked) {
        return markedAssets();
    }

    /// @notice Supplies assets pulled from the vault using its allowance to this adapter.
    function supply(uint256 assets) external onlyVault nonReentrant {
        if (assets == 0) revert ZeroAmount();

        uint256 balanceBefore = _pullFromVault(asset, assets);
        uint256 receiptBefore = aToken.balanceOf(address(this));
        uint256 reserveBefore = asset.balanceOf(address(aToken));
        asset.forceApprove(address(pool), assets);
        pool.supply(address(asset), assets, address(this), 0);
        asset.forceApprove(address(pool), 0);
        if (asset.balanceOf(address(this)) != balanceBefore) revert UnexpectedInputBalance();
        if (asset.balanceOf(address(aToken)) - reserveBefore != assets) revert UnexpectedInputBalance();
        if (aToken.balanceOf(address(this)) <= receiptBefore) revert UnexpectedReceipt();

        emit Supplied(assets);
    }

    /// @notice Redeems directly to the vault. Pass max uint256 to exit the entire position.
    function withdraw(uint256 assets) external onlyVault nonReentrant returns (uint256 received) {
        if (assets == 0) revert ZeroAmount();

        uint256 balanceBefore = asset.balanceOf(vault);
        uint256 reported = pool.withdraw(address(asset), assets, vault);
        received = asset.balanceOf(vault) - balanceBefore;
        if (received == 0 || received != reported || (assets != type(uint256).max && received != assets)) {
            revert UnexpectedWithdrawal();
        }

        emit Withdrawn(received);
    }

    /// @notice Live aToken balance, denominated in underlying base units.
    function receiptBalance() external view returns (uint256) { return aToken.balanceOf(address(this)); }
    function markedAssets() public view returns (uint256) {
        return aToken.balanceOf(address(this));
    }

    /// @notice Estimate only. A frozen reserve still permits withdrawals.
    function estimatedWithdrawableAssets() external view returns (uint256) {
        uint256 configuration = pool.getConfiguration(address(asset));
        if ((configuration & (RESERVE_ACTIVE | RESERVE_PAUSED)) != RESERVE_ACTIVE) return 0;

        uint256 cash = Math.min(asset.balanceOf(address(aToken)), pool.getVirtualUnderlyingBalance(address(asset)));
        return Math.min(markedAssets(), cash);
    }
}
