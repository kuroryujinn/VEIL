// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64, euint128} from "@fhevm/solidity/lib/FHE.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IEphirumVault} from "../interfaces/IEphirumVault.sol";
import {ClaimEscrow} from "../escrows/ClaimEscrow.sol";
import {DepositEscrow} from "../escrows/DepositEscrow.sol";
import {QueuedShareEscrow} from "../escrows/QueuedShareEscrow.sol";
import {EphirumAssetWrapper, EphirumFheConfig} from "./TrancheWrappers.sol";

/// @dev Read paths already exposed by the core. Requests and pulls use IEphirumVault.
interface ICoreBatcherVault is IEphirumVault {
    function asset() external view returns (address);
    function shares(uint256 tranche) external view returns (address);
    function openedAt() external view returns (uint256);
    function claimEscrow() external view returns (ClaimEscrow);
    function depositEscrow() external view returns (DepositEscrow);
    function queuedShareEscrow() external view returns (QueuedShareEscrow);
}

abstract contract EphirumBatcher is EphirumFheConfig, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant WRAPPER_RATE = 1e12;
    uint128 public constant SCALE = 1e9;

    enum Stage { Intake, Unwrapping, Ready, Submitted, Claimable }

    struct Batch {
        Stage stage;
        euint64 total;
        bytes32 unwrapRequest;
        uint64 inputUnits;
        uint64 cashUnits;
        uint64 shareUnits;
        uint64 cashRate;
        uint64 shareRate;
        uint256 submittedEpoch;
        uint256 deadline;
        uint256 cashDust;
        uint256 shareDust;
    }

    ICoreBatcherVault public immutable vault;
    EphirumAssetWrapper public immutable cash;
    EphirumAssetWrapper public immutable share;
    EphirumAssetWrapper public immutable input;
    address public immutable router;
    uint8 public immutable tranche;
    bool public immutable redeem;

    uint256 public intake = 1;
    uint256 public pending;
    uint256 public lastDispatchEpoch;
    uint256 public cashDustReserve;
    uint256 public shareDustReserve;
    mapping(uint256 => Batch) public batches;
    mapping(uint256 => mapping(address => euint64)) private contributions;
    mapping(uint256 => mapping(address => bool)) public claimed;

    error Unauthorized();
    error InvalidConfiguration();
    error InvalidStage();
    error InvalidDelivery();

    event Dispatched(uint256 indexed batch, bytes32 indexed unwrapRequest);
    event InputReady(uint256 indexed batch, uint64 wrappedInput);
    event Submitted(uint256 indexed batch, uint256 indexed vaultEpoch);
    event Claimable(uint256 indexed batch, uint64 cashUnits, uint64 shareUnits);

    constructor(
        ICoreBatcherVault vault_,
        EphirumAssetWrapper cash_,
        EphirumAssetWrapper share_,
        address router_,
        uint8 tranche_,
        bool redeem_
    ) {
        if (
            router_.code.length == 0 || tranche_ >= 2 || cash_.underlying() != vault_.asset()
                || share_.underlying() != vault_.shares(tranche_) || cash_.rate() != WRAPPER_RATE
                || share_.rate() != WRAPPER_RATE
        ) revert InvalidConfiguration();
        vault = vault_;
        cash = cash_;
        share = share_;
        router = router_;
        tranche = tranche_;
        redeem = redeem_;
        input = redeem_ ? share_ : cash_;
    }

    modifier onlyRouter() {
        if (msg.sender != router) revert Unauthorized();
        _;
    }

    function batchStage(uint256 id) external view returns (Stage) {
        return batches[id].stage;
    }

    function joinFor(address account, euint64 amount) external onlyRouter nonReentrant {
        FHE.allowTransient(amount, address(input));
        euint64 actual = input.confidentialTransferFrom(account, address(this), amount);
        Batch storage batch = batches[intake];
        batch.total = FHE.allowThis(FHE.add(batch.total, actual));
        euint64 contribution = FHE.add(contributions[intake][account], actual);
        contributions[intake][account] = FHE.allowThis(contribution);
    }

    function dispatch() external onlyRouter nonReentrant {
        uint256 epoch = vault.epoch();
        if (
            pending != 0 || lastDispatchEpoch == epoch
                || block.timestamp < vault.openedAt() + vault.epochDuration()
        ) revert InvalidStage();
        lastDispatchEpoch = epoch;
        uint256 id = intake++;
        pending = id;
        Batch storage batch = batches[id];
        euint64 aggregate = batch.total;
        if (!FHE.isInitialized(aggregate)) aggregate = FHE.asEuint64(0);
        FHE.allowTransient(aggregate, address(input));
        batch.unwrapRequest = input.unwrap(address(this), address(this), aggregate);
        batch.stage = Stage.Unwrapping;
        emit Dispatched(id, batch.unwrapRequest);
    }

    function proveUnwrap(uint256 id, uint64 amount, bytes calldata proof) external nonReentrant {
        Batch storage batch = batches[id];
        if (batch.stage != Stage.Unwrapping) revert InvalidStage();
        bytes32 request = batch.unwrapRequest;
        if (input.unwrapRequester(request) == address(this)) {
            input.finalizeUnwrap(request, amount, proof);
        } else {
            // The wrapper can be finalized directly. Verify the same stored handle before spending.
            bytes32[] memory handles = new bytes32[](1);
            handles[0] = request;
            FHE.checkSignatures(handles, abi.encode(amount), proof);
        }
        batch.inputUnits = amount;
        batch.stage = Stage.Ready;
        batch.deadline = block.timestamp + vault.epochDuration();
        emit InputReady(id, amount);
        if (amount == 0) _deliver(id, batch, 0, 0);
    }

    function submit() external onlyRouter nonReentrant {
        uint256 id = pending;
        Batch storage batch = batches[id];
        if (id == 0 || batch.stage != Stage.Ready) revert InvalidStage();
        uint256 amount = uint256(batch.inputUnits) * WRAPPER_RATE;
        IERC20 token = IERC20(input.underlying());
        batch.stage = Stage.Submitted;
        batch.submittedEpoch = vault.epoch();
        batch.deadline = block.timestamp + vault.epochDuration();
        token.forceApprove(address(vault), amount);
        if (redeem) vault.requestRedeem(tranche, amount);
        else vault.requestDeposit(tranche, amount, WRAPPER_RATE);
        token.forceApprove(address(vault), 0);
        emit Submitted(id, batch.submittedEpoch);
    }

    function settle(uint256 id) external nonReentrant {
        Batch storage batch = batches[id];
        if (batch.stage != Stage.Submitted || vault.epoch() <= batch.submittedEpoch) revert InvalidStage();
        _pullAndDeliver(id, batch);
    }

    function cancelExpired(uint256 id) external onlyRouter nonReentrant {
        Batch storage batch = batches[id];
        if (block.timestamp < batch.deadline) revert InvalidStage();
        if (batch.stage == Stage.Ready) {
            uint256 amount = uint256(batch.inputUnits) * WRAPPER_RATE;
            _deliver(id, batch, redeem ? 0 : amount, redeem ? amount : 0);
        } else if (batch.stage == Stage.Submitted && vault.epoch() == batch.submittedEpoch) {
            if (redeem) vault.cancelRedeem(tranche);
            else vault.cancelDeposit(tranche);
            _pullAndDeliver(id, batch);
        } else {
            revert InvalidStage();
        }
    }

    function claimFor(address account, uint256 id) external onlyRouter nonReentrant {
        Batch storage batch = batches[id];
        if (batch.stage != Stage.Claimable || claimed[id][account]) revert InvalidStage();
        claimed[id][account] = true;
        euint64 amount = contributions[id][account];
        contributions[id][account] = euint64.wrap(bytes32(0));
        _transfer(cash, account, amount, batch.inputUnits, batch.cashUnits, batch.cashRate);
        _transfer(share, account, amount, batch.inputUnits, batch.shareUnits, batch.shareRate);
    }

    function _pullAndDeliver(uint256 id, Batch storage batch) private {
        ClaimEscrow claims = vault.claimEscrow();
        uint256 cashAmount;
        uint256 shareAmount;
        if (redeem) {
            cashAmount = claims.usdcCredit(address(this));
            shareAmount = vault.queuedShareEscrow().unfilled(tranche, address(this));
            if (cashAmount != 0) vault.claimUSDC(address(this));
            if (shareAmount != 0) vault.claimUnfilledShares(tranche, address(this));
        } else {
            cashAmount = vault.depositEscrow().refundCredit(address(this));
            shareAmount = claims.shareCredit(tranche, address(this));
            if (cashAmount != 0) vault.claimDepositRefund(address(this));
            if (shareAmount != 0) vault.claimDepositShares(tranche, address(this));
            if ((cashAmount == 0) == (shareAmount == 0)) revert InvalidDelivery();
        }
        _deliver(id, batch, cashAmount, shareAmount);
    }

    function _deliver(uint256 id, Batch storage batch, uint256 cashAmount, uint256 shareAmount) private {
        batch.stage = Stage.Claimable;
        pending = 0;
        batch.cashDust = cashAmount % WRAPPER_RATE;
        batch.shareDust = shareAmount % WRAPPER_RATE;
        cashDustReserve += batch.cashDust;
        shareDustReserve += batch.shareDust;
        batch.cashUnits = _wrap(cash, cashAmount - batch.cashDust);
        batch.shareUnits = _wrap(share, shareAmount - batch.shareDust);
        batch.cashRate = _rate(batch.cashUnits, batch.inputUnits);
        batch.shareRate = _rate(batch.shareUnits, batch.inputUnits);
        emit Claimable(id, batch.cashUnits, batch.shareUnits);
    }

    function _wrap(EphirumAssetWrapper wrapper, uint256 amount) private returns (uint64 units) {
        units = SafeCast.toUint64(amount / WRAPPER_RATE);
        if (units == 0) return units;
        IERC20 token = IERC20(wrapper.underlying());
        token.forceApprove(address(wrapper), amount);
        wrapper.wrap(address(this), amount);
        token.forceApprove(address(wrapper), 0);
    }

    function _rate(uint64 outputUnits, uint64 inputUnits) private pure returns (uint64) {
        if (inputUnits == 0) return 0;
        uint256 rate = uint256(outputUnits) * SCALE / inputUnits;
        return rate > type(uint64).max ? 0 : uint64(rate);
    }

    function _transfer(
        EphirumAssetWrapper wrapper,
        address account,
        euint64 contribution,
        uint64 inputUnits,
        uint64 outputUnits,
        uint64 rate
    ) private {
        euint64 entitlement;
        if (inputUnits == 0 || outputUnits == 0 || !FHE.isInitialized(contribution)) {
            entitlement = FHE.asEuint64(0);
        } else {
            // Preserve a representable output when the scaled rate rounds to zero or exceeds uint64.
            uint128 numerator = rate == 0 ? outputUnits : rate;
            uint128 denominator = rate == 0 ? inputUnits : SCALE;
            euint128 product = FHE.mul(FHE.asEuint128(contribution), numerator);
            // contribution <= inputUnits, and the quotient is bounded by outputUnits.
            entitlement = FHE.asEuint64(FHE.div(product, denominator));
        }
        FHE.allowTransient(entitlement, address(wrapper));
        wrapper.confidentialTransfer(account, entitlement);
    }
}

contract EphirumDepositBatcher is EphirumBatcher {
    constructor(ICoreBatcherVault vault, EphirumAssetWrapper cash, EphirumAssetWrapper share, address router, uint8 tranche)
        EphirumBatcher(vault, cash, share, router, tranche, false) {}
}

contract EphirumRedeemBatcher is EphirumBatcher {
    constructor(ICoreBatcherVault vault, EphirumAssetWrapper cash, EphirumAssetWrapper share, address router, uint8 tranche)
        EphirumBatcher(vault, cash, share, router, tranche, true) {}
}
