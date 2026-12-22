// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @notice Proposed v2 two-tranche core ABI (Alpha=0, Prime=1). UNFROZEN: additive recovery/delivery APIs await Person B approval.
interface IEphirumVault {
    enum Phase { Open, Sealed, Ready, Unwinding }
    function setBatcher(address batcher, bool allowed) external;
    function requestDeposit(uint8 tranche, uint256 amount18, uint256 minShares) external;
    function requestRedeem(uint8 tranche, uint256 shareAmount18) external;
    function claimUSDC(address recipient) external;
    function claimUnfilledShares(uint8 tranche, address recipient) external;
    function claimDepositShares(uint8 tranche, address recipient) external;
    function claimDepositRefund(address recipient) external;
    function cancelDeposit(uint8 tranche) external;
    function cancelRedeem(uint8 tranche) external;
    function epochDuration() external view returns (uint256);
    function beginClose() external;
    function advanceClose() external;
    function abortClose() external;
    function phase() external view returns (Phase);
    function epoch() external view returns (uint256);
    event EpochClosed(uint256 indexed epoch, uint256 grossAssets, uint256 newFee, uint256 fillFraction, uint256 nextBaseline);
    event DepositSettled(uint256 indexed epoch, uint8 indexed tranche, uint256 acceptedUSDC, uint256 mintedShares);
    event RedeemSettled(uint256 indexed epoch, uint8 indexed tranche, uint256 burnedShares, uint256 payoutUSDC, uint256 unfilledShares);
}
