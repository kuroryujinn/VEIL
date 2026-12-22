// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {VaultAdapter} from "./VaultAdapter.sol";

/// @dev Verified BNB Core Pool vToken ERC20 market interface.
///      https://docs-v4.venus.io/technical-reference/reference-core-pool/vtoken
interface IVenusCoreToken {
    function underlying() external view returns (address);
    function comptroller() external view returns (address);
    function balanceOf(address account) external view returns (uint256);
    function exchangeRateStored() external view returns (uint256);
    function accrueInterest() external returns (uint256);
    function getCash() external view returns (uint256);
    function mint(uint256 mintAmount) external returns (uint256);
    function redeemUnderlying(uint256 redeemAmount) external returns (uint256);
    function redeem(uint256 redeemTokens) external returns (uint256);
}

/// @dev First word of Comptroller.markets(address) return tuple is bool isListed.
interface IVenusComptroller {
    function markets(address vToken) external view returns (bool isListed);
}

/// @notice Holds a single supply-only Venus Core Pool position on behalf of the vault.
contract VenusCoreAdapter is VaultAdapter {
    using SafeERC20 for IERC20;

    error ZeroAmount();
    error UnexpectedReceipt();
    error UnexpectedWithdrawal();
    error VenusError(uint256 code);

    event Supplied(uint256 assets);
    event Withdrawn(uint256 assets);

    uint256 private constant MANTISSA = 1e18;

    IERC20 public immutable asset;
    IVenusCoreToken public immutable vToken;
    address public immutable comptroller;

    constructor(address vault_, IERC20 asset_, IVenusCoreToken vToken_) VaultAdapter(vault_) {
        if (address(asset_).code.length == 0 || address(vToken_).code.length == 0) {
            revert InvalidConfiguration();
        }
        address comptroller_ = vToken_.comptroller();
        if (
            comptroller_.code.length == 0 || vToken_.underlying() != address(asset_)
                || IERC20Metadata(address(asset_)).decimals() != 18
                || !IVenusComptroller(comptroller_).markets(address(vToken_))
        ) revert InvalidConfiguration();

        asset = asset_;
        vToken = vToken_;
        comptroller = comptroller_;
    }

    /// @notice Accrues interest on the Venus market and returns the updated marked asset balance.
    function sync() external onlyVault nonReentrant returns (uint256 marked) {
        _accrue();
        return markedAssets();
    }

    /// @notice Supplies assets pulled from the vault using its allowance to this adapter.
    function supply(uint256 assets) external onlyVault nonReentrant {
        if (assets == 0) revert ZeroAmount();
        _accrue();

        uint256 balanceBefore = _pullFromVault(asset, assets);
        uint256 receiptBefore = vToken.balanceOf(address(this));
        uint256 reserveBefore = asset.balanceOf(address(vToken));
        asset.forceApprove(address(vToken), assets);
        uint256 err = vToken.mint(assets);
        asset.forceApprove(address(vToken), 0);
        if (err != 0) revert VenusError(err);
        if (asset.balanceOf(address(this)) != balanceBefore) revert UnexpectedInputBalance();
        if (asset.balanceOf(address(vToken)) - reserveBefore != assets) revert UnexpectedInputBalance();
        if (vToken.balanceOf(address(this)) <= receiptBefore) revert UnexpectedReceipt();

        emit Supplied(assets);
    }

    /// @notice Redeems directly to the vault. Pass max uint256 to exit the entire position.
    function withdraw(uint256 assets) external onlyVault nonReentrant returns (uint256 received) {
        if (assets == 0) revert ZeroAmount();
        _accrue();

        uint256 balanceBefore = asset.balanceOf(address(this));
        uint256 expected = assets == type(uint256).max ? markedAssets() : assets;
        uint256 err;
        if (assets == type(uint256).max) {
            uint256 tokens = vToken.balanceOf(address(this));
            if (tokens == 0) revert UnexpectedWithdrawal();
            err = vToken.redeem(tokens);
        } else {
            err = vToken.redeemUnderlying(assets);
        }
        if (err != 0) revert VenusError(err);

        received = asset.balanceOf(address(this)) - balanceBefore;
        if (received == 0 || received != expected) {
            revert UnexpectedWithdrawal();
        }

        uint256 vaultBefore = asset.balanceOf(vault);
        uint256 adapterBefore = asset.balanceOf(address(this));
        asset.safeTransfer(vault, received);
        if (
            asset.balanceOf(address(this)) != adapterBefore - received
                || asset.balanceOf(vault) != vaultBefore + received
        ) revert UnexpectedWithdrawal();

        emit Withdrawn(received);
    }

    /// @notice Marked underlying value using floor(vTokenBalance * exchangeRateStored / 1e18).
    function receiptBalance() external view returns (uint256) { return vToken.balanceOf(address(this)); }
    function markedAssets() public view returns (uint256) {
        return Math.mulDiv(vToken.balanceOf(address(this)), vToken.exchangeRateStored(), MANTISSA);
    }

    /// @notice Estimate only: capped by market cash.
    function estimatedWithdrawableAssets() external view returns (uint256) {
        return Math.min(markedAssets(), vToken.getCash());
    }

    function _accrue() internal {
        uint256 err = vToken.accrueInterest();
        if (err != 0) revert VenusError(err);
    }
}
