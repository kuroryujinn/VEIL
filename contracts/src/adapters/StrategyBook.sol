// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IStrategyVault {
    function governance() external view returns (address);
    function phase() external view returns (uint8);
    function paused() external view returns (bool);
    function recoveryMode() external view returns (bool);
    function windDownMode() external view returns (bool);
    function idleCash() external view returns (uint256);
    function trancheAssets(uint256) external view returns (uint256);
    function minAlphaWeightBps() external view returns (uint256);
    function baseline() external view returns (uint256);
    function unpaidFees() external view returns (uint256);
    function grossActiveAssets() external view returns (uint256);
}
interface ILendingPosition {
    function vault() external view returns (address);
    function asset() external view returns (IERC20);
    function sync() external returns (uint256);
    function markedAssets() external view returns (uint256);
    function receiptBalance() external view returns (uint256);
    function estimatedWithdrawableAssets() external view returns (uint256);
    function supply(uint256) external;
    function withdraw(uint256) external returns (uint256);
}
interface IRecoverySwap {
    function vault() external view returns (address);
    function tokenIn() external view returns (IERC20);
    function tokenOut() external view returns (IERC20);
    function swapExactInput(uint256,uint256,uint256) external returns (uint256);
}

/// @notice Immutable vault-owned strategy custody. No borrowing, user credits, or arbitrary transfers.
contract StrategyBook is ReentrancyGuard {
    using SafeERC20 for IERC20;
    uint256 public constant DELAY = 2 days;
    uint256 public constant MAX_MARK_AGE = 1 days;
    uint256 public constant MAX_POSITION_BPS = 5000;
    IERC20 public immutable asset;
    address public immutable vault;
    ILendingPosition[2] public adapters; // Aave first, Venus second.
    uint16[2] public capBps;
    uint256[2] public lastSyncedAt;
    bool[2] public impaired;
    uint256[2] public restoreReadyAt;
    struct PendingAdapter { address adapter; uint16 cap; uint64 readyAt; }
    PendingAdapter[2] public pendingAdapters;
    bool public initialized;
    IRecoverySwap public recoveryRoute;
    address public pendingRecoveryRoute;
    uint256 public routeReadyAt;
    error Unauthorized();
    error InvalidConfiguration();
    error Unavailable();
    error TransferMismatch();
    event AdapterQueued(uint8 indexed slot, address indexed adapter, uint256 cap, uint256 readyAt);
    event AdapterActivated(uint8 indexed slot, address indexed adapter, uint256 cap);
    event PositionSupplied(uint8 indexed slot, uint256 amount);
    event PositionUnwound(uint8 indexed slot, uint256 requested, uint256 received);
    event PositionImpaired(uint8 indexed slot);
    event PositionRestoreQueued(uint8 indexed slot, uint256 readyAt);
    event PositionRestored(uint8 indexed slot);
    event RecoveryRouteQueued(address indexed route, uint256 readyAt);
    event RecoveryRouteActivated(address indexed route);
    event RecoveryConverted(address indexed tokenIn, uint256 spent, uint256 received);

    constructor(IERC20 asset_, address vault_) {
        if (address(asset_).code.length == 0 || vault_ == address(0)) revert InvalidConfiguration();
        asset = asset_; vault = vault_;
    }
    modifier onlyVault() { if (msg.sender != vault) revert Unauthorized(); _; }
    modifier onlyGovernance() { if (msg.sender != IStrategyVault(vault).governance()) revert Unauthorized(); _; }
    modifier open() { if (IStrategyVault(vault).phase() != 0) revert Unavailable(); _; }
    function _slot(uint8 slot) private pure { if (slot >= 2) revert InvalidConfiguration(); }
    function hasPositions() public view returns (bool) {
        return address(adapters[0]) != address(0) || address(adapters[1]) != address(0) || asset.balanceOf(address(this)) != 0;
    }
    function hasImpairment() public view returns (bool) { return impaired[0] || impaired[1]; }
    function _validate(uint8 slot, address adapter, uint16 cap) private view {
        _slot(slot);
        if (adapter.code.length == 0 || cap > MAX_POSITION_BPS || address(adapters[1-slot]) == adapter) revert InvalidConfiguration();
        ILendingPosition p = ILendingPosition(adapter);
        if (p.vault() != address(this) || address(p.asset()) != address(asset)) revert InvalidConfiguration();
    }
    /// @notice Constructor-equivalent setup, reached only through an unfunded core vault.
    function initialize(address[2] calldata positions, address route) external onlyVault nonReentrant {
        if (initialized || hasPositions()) revert Unavailable();
        initialized = true;
        for (uint8 i; i < 2; ++i) if (positions[i] != address(0)) {
            _validate(i, positions[i], uint16(MAX_POSITION_BPS));
            adapters[i] = ILendingPosition(positions[i]); capBps[i] = uint16(MAX_POSITION_BPS);
            adapters[i].sync(); lastSyncedAt[i] = block.timestamp;
            emit AdapterActivated(i, positions[i], MAX_POSITION_BPS);
        }
        if (route != address(0)) { _validateRoute(route); recoveryRoute = IRecoverySwap(route); emit RecoveryRouteActivated(route); }
    }
    function queueAdapter(uint8 slot, address adapter, uint16 cap) external onlyGovernance open {
        _validate(slot, adapter, cap);
        pendingAdapters[slot] = PendingAdapter(adapter, cap, uint64(block.timestamp + DELAY));
        emit AdapterQueued(slot, adapter, cap, block.timestamp + DELAY);
    }
    function activateAdapter(uint8 slot) external nonReentrant open {
        _slot(slot);
        PendingAdapter memory q = pendingAdapters[slot];
        if (q.readyAt == 0 || block.timestamp < q.readyAt) revert Unavailable();
        _validate(slot, q.adapter, q.cap);
        // Never discard an impaired or unmarkable old position merely because its recognized value is zero.
        if (address(adapters[slot]) != address(0) && address(adapters[slot]) != q.adapter && adapters[slot].receiptBalance() != 0) revert Unavailable();
        adapters[slot] = ILendingPosition(q.adapter); capBps[slot] = q.cap;
        delete pendingAdapters[slot];
        adapters[slot].sync(); lastSyncedAt[slot] = block.timestamp;
        emit AdapterActivated(slot, q.adapter, q.cap);
    }
    function _sync() private {
        for (uint8 i; i < 2; ++i) if (address(adapters[i]) != address(0) && !impaired[i]) {
            adapters[i].sync(); lastSyncedAt[i] = block.timestamp;
        }
    }
    function sync() external nonReentrant open { _sync(); }
    function markedAssets() public view returns (uint256 marked) {
        marked = asset.balanceOf(address(this));
        for (uint8 i; i < 2; ++i) if (address(adapters[i]) != address(0) && !impaired[i]) {
            if (block.timestamp > lastSyncedAt[i] + MAX_MARK_AGE) revert Unavailable();
            marked += adapters[i].markedAssets();
        }
    }
    function supply(uint8 slot, uint256 amount) external onlyGovernance nonReentrant open {
        _slot(slot);
        IStrategyVault v = IStrategyVault(vault);
        if (amount == 0 || address(adapters[slot]) == address(0) || v.paused() || v.recoveryMode() || v.windDownMode() || hasImpairment()) revert Unavailable();
        _sync();
        uint256 idle = v.idleCash(); uint256 fees = v.unpaidFees();
        uint256 gross = v.grossActiveAssets();
        if (gross > type(uint128).max) revert Unavailable();
        uint256 net = gross > fees ? gross-fees : 0;
        uint256 alpha = v.trancheAssets(0);
        uint256 prior = v.baseline();
        if (net < prior) { uint256 loss = prior-net; alpha = alpha > loss ? alpha-loss : 0; }
        if (alpha*10000 < net*v.minAlphaWeightBps()) revert Unavailable();
        uint256 limit = Math.mulDiv(gross > fees ? gross-fees : 0, capBps[slot], 10000);
        uint256 position = adapters[slot].markedAssets();
        if (idle < fees || amount > idle-fees || position > limit || amount > limit-position) revert Unavailable();
        uint256 beforeOwn = asset.balanceOf(address(this)); uint256 beforeVault = asset.balanceOf(vault);
        asset.safeTransferFrom(vault, address(this), amount);
        if (asset.balanceOf(address(this))-beforeOwn != amount || beforeVault-asset.balanceOf(vault) != amount) revert TransferMismatch();
        asset.forceApprove(address(adapters[slot]), amount);
        adapters[slot].supply(amount);
        asset.forceApprove(address(adapters[slot]), 0);
        if (asset.balanceOf(address(this)) != beforeOwn) revert TransferMismatch();
        adapters[slot].sync(); lastSyncedAt[slot] = block.timestamp;
        emit PositionSupplied(slot, amount);
    }
    function flushIdle() external onlyVault nonReentrant returns (uint256 amount) {
        amount = asset.balanceOf(address(this));
        if (amount != 0) {
            uint256 beforeVault = asset.balanceOf(vault);
            asset.safeTransfer(vault, amount);
            if (asset.balanceOf(vault)-beforeVault != amount || asset.balanceOf(address(this)) != 0) revert TransferMismatch();
        }
    }
    /// @notice Callable only by the core. Quotes cap the attempt; only received assets fund exits.
    function unwind(uint8 slot, uint256 requested) external onlyVault nonReentrant returns (uint256 received) {
        _slot(slot);
        uint256 liquid = Math.min(asset.balanceOf(address(this)), requested);
        if (requested > liquid && address(adapters[slot]) != address(0)) {
            ILendingPosition p = adapters[slot];
            uint256 quote = p.estimatedWithdrawableAssets();
            uint256 amount = Math.min(requested-liquid, quote);
            if (amount != 0) {
                uint256 beforeOwn = asset.balanceOf(address(this));
                uint256 raw = p.markedAssets();
                uint256 reported = p.withdraw(requested == type(uint256).max && amount == raw ? type(uint256).max : amount);
                uint256 actual = asset.balanceOf(address(this))-beforeOwn;
                if (actual != reported || actual > requested-liquid) revert TransferMismatch();
                liquid += actual;
                lastSyncedAt[slot] = block.timestamp;
            }
        }
        if (liquid != 0) {
            uint256 beforeVault = asset.balanceOf(vault); uint256 beforeOwn = asset.balanceOf(address(this));
            asset.safeTransfer(vault, liquid);
            received = asset.balanceOf(vault)-beforeVault;
            if (received != liquid || beforeOwn-asset.balanceOf(address(this)) != liquid) revert TransferMismatch();
        }
        emit PositionUnwound(slot, requested, received);
    }
    function impair(uint8 slot) external onlyGovernance open {
        _slot(slot); if (address(adapters[slot]) == address(0)) revert InvalidConfiguration();
        impaired[slot] = true; delete restoreReadyAt[slot];
        emit PositionImpaired(slot);
    }
    function queueRestore(uint8 slot) external onlyGovernance open {
        _slot(slot); if (!impaired[slot]) revert InvalidConfiguration();
        restoreReadyAt[slot] = block.timestamp + DELAY;
        emit PositionRestoreQueued(slot, restoreReadyAt[slot]);
    }
    function restore(uint8 slot) external nonReentrant open {
        _slot(slot);
        if (restoreReadyAt[slot] == 0 || block.timestamp < restoreReadyAt[slot]) revert Unavailable();
        adapters[slot].sync(); lastSyncedAt[slot] = block.timestamp;
        impaired[slot] = false; delete restoreReadyAt[slot];
        emit PositionRestored(slot);
    }
    function _validateRoute(address route) private view {
        if (route.code.length == 0) revert InvalidConfiguration();
        IRecoverySwap r = IRecoverySwap(route);
        if (r.vault() != address(this) || address(r.tokenOut()) != address(asset) || address(r.tokenIn()) == address(asset)) revert InvalidConfiguration();
    }
    function queueRecoveryRoute(address route) external onlyGovernance open {
        _validateRoute(route); pendingRecoveryRoute = route; routeReadyAt = block.timestamp + DELAY;
        emit RecoveryRouteQueued(route, routeReadyAt);
    }
    function activateRecoveryRoute() external open {
        if (routeReadyAt == 0 || block.timestamp < routeReadyAt) revert Unavailable();
        _validateRoute(pendingRecoveryRoute);
        recoveryRoute = IRecoverySwap(pendingRecoveryRoute);
        delete pendingRecoveryRoute; delete routeReadyAt;
        emit RecoveryRouteActivated(address(recoveryRoute));
    }
    /// @notice Converts only non-NAV tokens already held here into the immutable underlying.
    function convertRecoveryToken(uint256 amount, uint256 minimum, uint256 deadline) external onlyGovernance nonReentrant open returns (uint256 received) {
        if (address(recoveryRoute) == address(0)) revert Unavailable();
        IERC20 input = recoveryRoute.tokenIn();
        uint256 beforeInput = input.balanceOf(address(this)); uint256 beforeAsset = asset.balanceOf(address(this));
        input.forceApprove(address(recoveryRoute), amount);
        uint256 reported = recoveryRoute.swapExactInput(amount, minimum, deadline);
        input.forceApprove(address(recoveryRoute), 0);
        received = asset.balanceOf(address(this))-beforeAsset;
        if (beforeInput-input.balanceOf(address(this)) != amount || received != reported || received < minimum) revert TransferMismatch();
        uint256 beforeVault = asset.balanceOf(vault);
        asset.safeTransfer(vault, received);
        if (asset.balanceOf(vault)-beforeVault != received || asset.balanceOf(address(this)) != beforeAsset) revert TransferMismatch();
        emit RecoveryConverted(address(input), amount, received);
    }
}
