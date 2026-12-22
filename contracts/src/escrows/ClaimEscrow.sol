// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract ClaimEscrow {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;
    address public immutable vault;
    IERC20[2] public shares;

    mapping(address => uint256) public usdcCredit;
    mapping(uint8 => mapping(address => uint256)) public shareCredit;
    uint256 public totalUSDC;
    uint256[2] public totalShares;

    error OnlyVault();
    error ZeroAddress();
    error ZeroAmount();
    error InvalidTranche();
    error UnbackedRecord();
    error NothingToClaim();
    error TransferMismatch();

    modifier onlyVault() {
        if (msg.sender != vault) revert OnlyVault();
        _;
    }

    constructor(IERC20 asset_, IERC20[2] memory shares_, address vault_) {
        if (address(asset_) == address(0) || vault_ == address(0)) revert ZeroAddress();
        for (uint256 i = 0; i < 2; i++) {
            if (address(shares_[i]) == address(0)) revert ZeroAddress();
            shares[i] = shares_[i];
        }
        asset = asset_;
        vault = vault_;
    }

    function creditUSDC(address account, uint256 amount) external onlyVault {
        if (account == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        uint256 newTotal = totalUSDC + amount;
        if (asset.balanceOf(address(this)) < newTotal) revert UnbackedRecord();
        usdcCredit[account] += amount;
        totalUSDC = newTotal;
    }

    function creditShares(uint8 tranche, address account, uint256 amount) external onlyVault {
        if (tranche >= 2) revert InvalidTranche();
        if (account == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        uint256 newTotal = totalShares[tranche] + amount;
        if (shares[tranche].balanceOf(address(this)) < newTotal) revert UnbackedRecord();
        shareCredit[tranche][account] += amount;
        totalShares[tranche] = newTotal;
    }

    function claimUSDC(address account, address recipient) external onlyVault returns (uint256 amount) {
        if (recipient == address(0)) revert ZeroAddress();
        amount = usdcCredit[account];
        if (amount == 0) revert NothingToClaim();
        usdcCredit[account] = 0;
        totalUSDC -= amount;
        _transferExact(asset, recipient, amount);
    }

    function claimShares(uint8 tranche, address account, address recipient) external onlyVault returns (uint256 amount) {
        if (tranche >= 2) revert InvalidTranche();
        if (recipient == address(0)) revert ZeroAddress();
        amount = shareCredit[tranche][account];
        if (amount == 0) revert NothingToClaim();
        shareCredit[tranche][account] = 0;
        totalShares[tranche] -= amount;
        _transferExact(shares[tranche], recipient, amount);
    }

    function _transferExact(IERC20 token, address recipient, uint256 amount) private {
        uint256 beforeOwn = token.balanceOf(address(this));
        uint256 beforeBal = token.balanceOf(recipient);
        token.safeTransfer(recipient, amount);
        if (token.balanceOf(recipient) - beforeBal != amount || beforeOwn - token.balanceOf(address(this)) != amount) revert TransferMismatch();
    }
}
