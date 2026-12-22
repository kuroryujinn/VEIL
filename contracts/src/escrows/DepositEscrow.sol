// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract DepositEscrow {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;
    address public immutable vault;

    mapping(address => uint256) public locked;
    mapping(address => uint256) public refundCredit;
    uint256 public totalObligation;

    error OnlyVault();
    error ZeroAddress();
    error ZeroAmount();
    error InsufficientLocked();
    error UnbackedRecord();
    error NothingToClaim();
    error TransferMismatch();

    modifier onlyVault() {
        if (msg.sender != vault) revert OnlyVault();
        _;
    }

    constructor(IERC20 asset_, address vault_) {
        if (address(asset_) == address(0) || vault_ == address(0)) revert ZeroAddress();
        asset = asset_;
        vault = vault_;
    }

    function lock(address account, uint256 amount) external onlyVault {
        if (account == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        uint256 newTotal = totalObligation + amount;
        if (asset.balanceOf(address(this)) < newTotal) revert UnbackedRecord();
        locked[account] += amount;
        totalObligation = newTotal;
    }

    function accept(address account, uint256 amount) external onlyVault {
        if (amount == 0) revert ZeroAmount();
        uint256 bal = locked[account];
        if (bal < amount) revert InsufficientLocked();
        locked[account] = bal - amount;
        totalObligation -= amount;
        _transferExact(vault, amount);
    }

    function refund(address account, uint256 amount) external onlyVault {
        if (amount == 0) revert ZeroAmount();
        uint256 bal = locked[account];
        if (bal < amount) revert InsufficientLocked();
        locked[account] = bal - amount;
        refundCredit[account] += amount;
    }

    function claimRefund(address account, address recipient) external onlyVault returns (uint256 amount) {
        if (recipient == address(0)) revert ZeroAddress();
        amount = refundCredit[account];
        if (amount == 0) revert NothingToClaim();
        refundCredit[account] = 0;
        totalObligation -= amount;
        _transferExact(recipient, amount);
    }

    function _transferExact(address recipient, uint256 amount) private {
        uint256 beforeOwn = asset.balanceOf(address(this));
        uint256 beforeBal = asset.balanceOf(recipient);
        asset.safeTransfer(recipient, amount);
        if (asset.balanceOf(recipient) - beforeBal != amount || beforeOwn - asset.balanceOf(address(this)) != amount) revert TransferMismatch();
    }
}
