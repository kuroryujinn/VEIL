// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {TrancheShare} from "./TrancheShare.sol";

/// @notice Deposit custody foundation; epoch pricing and settlement are not enabled.
/// @dev Only immutable batchers submit PUBLIC aggregates, never individual user amounts.
contract EphirumVault is ReentrancyGuard {
    using SafeERC20 for IERC20;
    IERC20 public immutable asset;
    address[3] public depositBatchers;
    TrancheShare[3] public shares;
    uint256 public pendingAssets;
    uint256 public nextRequestId;
    struct DepositRequest { address batcher; uint8 tranche; uint256 assets; }
    mapping(uint256 => DepositRequest) public deposits;
    error InvalidRequest();
    error Unauthorized();
    event DepositRequested(uint256 indexed id, uint8 indexed tranche, uint256 assets);
    event DepositCanceled(uint256 indexed id);

    constructor(IERC20 asset_, address[3] memory batchers) {
        require(address(asset_).code.length > 0, "Invalid asset");
        require(IERC20Metadata(address(asset_)).decimals() == 18, "Expected 18 decimals");
        asset = asset_;
        for (uint256 i; i < 3; ++i) {
            require(batchers[i] != address(0), "Zero batcher");
            for (uint256 j; j < i; ++j) require(batchers[i] != batchers[j], "Duplicate batcher");
        }
        depositBatchers = batchers;
        shares[0] = new TrancheShare("Ephirum Alpha", "eALPHA");
        shares[1] = new TrancheShare("Ephirum Core", "eCORE");
        shares[2] = new TrancheShare("Ephirum Prime", "ePRIME");
    }

    function requestDeposit(uint8 tranche, uint256 amount) external nonReentrant returns (uint256 id) {
        if (tranche >= 3 || amount == 0) revert InvalidRequest();
        if (msg.sender != depositBatchers[tranche]) revert Unauthorized();
        uint256 beforeBalance = asset.balanceOf(address(this));
        asset.safeTransferFrom(msg.sender, address(this), amount);
        require(asset.balanceOf(address(this)) - beforeBalance == amount, "Unsupported transfer fee");
        id = nextRequestId++;
        deposits[id] = DepositRequest(msg.sender, tranche, amount);
        pendingAssets += amount;
        emit DepositRequested(id, tranche, amount);
    }

    /// @notice Returns custody to the submitting batcher; its confidential refund accounting is separate.
    function cancelDeposit(uint256 id) external nonReentrant {
        DepositRequest memory request = deposits[id];
        if (request.assets == 0) revert InvalidRequest();
        if (msg.sender != request.batcher) revert Unauthorized();
        delete deposits[id];
        pendingAssets -= request.assets;
        asset.safeTransfer(request.batcher, request.assets);
        emit DepositCanceled(id);
    }
}
