// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract QueuedShareEscrow {
    using SafeERC20 for IERC20;

    address public immutable vault;
    IERC20[3] public shares;

    mapping(uint8 => mapping(address => uint256)) public queued;
    mapping(uint8 => mapping(address => uint256)) public unfilled;
    uint256[3] public totalObligation;

    error OnlyVault();
    error ZeroAddress();
    error ZeroAmount();
    error InvalidTranche();
    error InsufficientQueued();
    error UnbackedRecord();
    error NothingToClaim();
    error TransferMismatch();

    modifier onlyVault() {
        if (msg.sender != vault) revert OnlyVault();
        _;
    }

    constructor(address vault_, IERC20[3] memory shares_) {
        if (vault_ == address(0)) revert ZeroAddress();
        for (uint256 i = 0; i < 3; i++) {
            if (address(shares_[i]) == address(0)) revert ZeroAddress();
            shares[i] = shares_[i];
        }
        vault = vault_;
    }

    function lock(uint8 tranche, address account, uint256 amount) external onlyVault {
        if (tranche >= 3) revert InvalidTranche();
        if (account == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        uint256 newTotal = totalObligation[tranche] + amount;
        if (shares[tranche].balanceOf(address(this)) < newTotal) revert UnbackedRecord();
        queued[tranche][account] += amount;
        totalObligation[tranche] = newTotal;
    }

    function consume(uint8 tranche, address account, uint256 amount) external onlyVault {
        if (tranche >= 3) revert InvalidTranche();
        if (amount == 0) revert ZeroAmount();
        uint256 bal = queued[tranche][account];
        if (bal < amount) revert InsufficientQueued();
        queued[tranche][account] = bal - amount;
        totalObligation[tranche] -= amount;
    }

    function releaseUnfilled(uint8 tranche, address account, uint256 amount) external onlyVault {
        if (tranche >= 3) revert InvalidTranche();
        if (amount == 0) revert ZeroAmount();
        uint256 bal = queued[tranche][account];
        if (bal < amount) revert InsufficientQueued();
        queued[tranche][account] = bal - amount;
        unfilled[tranche][account] += amount;
    }

    function claimUnfilled(uint8 tranche, address account, address recipient) external onlyVault returns (uint256 amount) {
        if (tranche >= 3) revert InvalidTranche();
        if (recipient == address(0)) revert ZeroAddress();
        amount = unfilled[tranche][account];
        if (amount == 0) revert NothingToClaim();
        unfilled[tranche][account] = 0;
        totalObligation[tranche] -= amount;
        IERC20 token = shares[tranche];
        uint256 beforeOwn = token.balanceOf(address(this));
        uint256 beforeBal = token.balanceOf(recipient);
        token.safeTransfer(recipient, amount);
        if (token.balanceOf(recipient) - beforeBal != amount || beforeOwn - token.balanceOf(address(this)) != amount) revert TransferMismatch();
    }
}
