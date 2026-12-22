// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EphirumVault} from "../../src/EphirumVault.sol";
/// @dev Plaintext local integration double, not Person B's confidential batcher.
contract AggregateBatcher {
    using SafeERC20 for IERC20;
    address public immutable owner;
    IERC20 public immutable asset;
    uint8 public immutable tranche;
    EphirumVault public vault;
    modifier onlyOwner() { require(msg.sender == owner, 'owner'); _; }
    constructor(IERC20 token, uint8 t) { owner = msg.sender; asset = token; tranche = t; }
    function bind(EphirumVault vault_) external onlyOwner { require(address(vault) == address(0), 'bound'); vault = vault_; }
    function deposit(uint256 amount, uint256 minimum) external onlyOwner {
        asset.safeTransferFrom(msg.sender, address(this), amount);
        asset.forceApprove(address(vault), amount);
        vault.requestDeposit(tranche, amount, minimum);
    }
    function pullShares() external onlyOwner { vault.claimDepositShares(tranche, address(this)); }
    function redeem(uint256 amount) external onlyOwner {
        IERC20(address(vault.shares(tranche))).forceApprove(address(vault), amount);
        vault.requestRedeem(tranche, amount);
    }
    function pullUSDC(address recipient) external onlyOwner { vault.claimUSDC(recipient); }
    function pullUnfilled() external onlyOwner { vault.claimUnfilledShares(tranche, address(this)); }
    function pullRefund(address recipient) external onlyOwner { vault.claimDepositRefund(recipient); }
}
