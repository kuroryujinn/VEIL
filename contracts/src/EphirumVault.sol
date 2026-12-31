// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {TrancheShare} from "./TrancheShare.sol";
import {IEphirumVault} from "./interfaces/IEphirumVault.sol";
import {DepositEscrow} from "./escrows/DepositEscrow.sol";
import {QueuedShareEscrow} from "./escrows/QueuedShareEscrow.sol";
import {StrategyBook} from "./adapters/StrategyBook.sol";
import {ClaimEscrow} from "./escrows/ClaimEscrow.sol";

/// @notice Plaintext aggregate vault with isolated strategy custody and funded pull claims.
/// @dev ABI is proposed/unfrozen. Deployment governance must be an approved external timelock.
contract EphirumVault is IEphirumVault, ReentrancyGuard {
    using SafeERC20 for IERC20;
    uint8 public constant ALPHA = 0;
    uint8 public constant PRIME = 1;
    uint256 public constant BPS = 10_000;
    uint256 public constant SCALE_F = 1e9;
    uint256 public constant YEAR = 365 days;
    uint256 public constant EPOCH_DURATION = 7 days;
    uint256 public constant CLOSE_TIMEOUT = 1 days;
    // Bounded totals make exact rational coverage cross-products fit uint256.
    uint256 public constant MAX_ACCOUNTING = type(uint128).max;
    uint256 public constant feeBps = 1000;
    uint256 internal constant baseRateBps = 300;
    uint256 internal constant slope1Bps = 100;
    uint256 internal constant slope2Bps = 600;
    uint256 internal constant kinkBps = 5000;
    uint256 public constant minMarkInterval = 60;
    uint256 public constant minAlphaWeightBps = 5000;
    string public constant ABI_VERSION = "2-draft-two-tranche-strategies";

    IERC20 public immutable asset;
    StrategyBook public immutable strategyBook;
    bool public windDownMode;
    uint8 public unwindCursor;
    TrancheShare[2] public shares;
    DepositEscrow public immutable depositEscrow;
    QueuedShareEscrow public immutable queuedShareEscrow;
    ClaimEscrow public immutable claimEscrow;
    address public governance;
    address public pendingGovernance;
    uint256 public governanceReadyAt;
    mapping(address => bool) public allowedBatcher;
    address[2] public depositBatchers;
    address[2] public redeemBatchers;
    address[2] public nextDepositBatchers;
    address[2] public nextRedeemBatchers;
    mapping(address => bool) public depositOutstanding;
    mapping(address => bool) public redeemOutstanding;
    uint256[2] public trancheAssets;
    uint256 public baseline;
    uint256 public unpaidFees;
    uint256 public lossCarryforward;
    uint256 public pendingAssets;
    uint256 public terminalReserve;
    uint256 public override epoch = 1;
    uint256 public openedAt;
    uint256 public lastFinalizedAt;
    uint256 public lastMarkedAt;
    uint256 public closeStartedAt;
    Phase public override phase;
    bool public paused;
    bool public recoveryMode;

    struct Deposit { address batcher; uint256 amount; uint256 minShares; bool submitted; }
    struct Redeem { address batcher; uint256 amount; bool submitted; }
    Deposit[2] public deposits;
    Redeem[2] public redeems;
    struct Snapshot {
        uint256[2] assets;
        uint256[2] supply;
        uint256 gross;
        uint256 net;
        uint256 fees;
        uint256 newFee;
        uint256 loss;
        uint256 markedAt;
        bool recovery;
    }
    Snapshot private frozen;
    uint256 public fillFraction;

    error UnsupportedChain();
    error Unauthorized();
    error InvalidRequest();
    error InvalidState();
    error AccountingLimit();
    event IntakePaused(bool paused);
    event BatcherAuthorization(address indexed batcher, bool allowed);
    event BatchersScheduled(uint256 indexed effectiveEpoch, address[2] deposits, address[2] redeems);
    event DepositRequested(uint256 indexed epoch, uint8 indexed tranche, address indexed batcher, uint256 amount, uint256 minShares);
    event RedeemRequested(uint256 indexed epoch, uint8 indexed tranche, address indexed batcher, uint256 amount);
    event RequestCanceled(uint256 indexed epoch, uint8 indexed tranche, address indexed batcher, bool deposit);
    event CloseSealed(uint256 indexed epoch, uint256 grossAssets, bool recovery);
    event CloseAborted(uint256 indexed epoch);
    event WindDownStarted();
    event UnwindAttempted(uint256 indexed epoch, uint8 indexed slot, uint256 requested, uint256 received, bool failed);
    event FeesCollected(address indexed recipient, uint256 amount);
    event TerminalSurplusQuarantined(uint256 amount);
    event GovernanceProposed(address indexed nominee, uint256 readyAt);
    event GovernanceAccepted(address indexed governance);

    modifier onlyGovernance() { if (msg.sender != governance) revert Unauthorized(); _; }
    modifier open() { if (phase != Phase.Open) revert InvalidState(); _; }

    constructor(IERC20 asset_, address[2] memory batchers) {
        if (block.chainid != 97 && block.chainid != 31337) revert UnsupportedChain();
        if (address(asset_).code.length == 0 || IERC20Metadata(address(asset_)).decimals() != 18) revert InvalidRequest();
        _checkBatchers(batchers);
        asset = asset_;
        strategyBook = new StrategyBook(asset_, address(this));
        asset_.forceApprove(address(strategyBook), type(uint256).max);
        governance = msg.sender;
        shares[0] = new TrancheShare("Ephirum Alpha", "eALPHA");
        shares[1] = new TrancheShare("Ephirum Prime", "ePRIME");
        IERC20[2] memory tokens;
        for (uint8 t; t < 2; ++t) {
            tokens[t] = IERC20(address(shares[t]));
            allowedBatcher[batchers[t]] = true;
        }
        depositBatchers = batchers;
        redeemBatchers = batchers;
        nextDepositBatchers = batchers;
        nextRedeemBatchers = batchers;
        depositEscrow = new DepositEscrow(asset_, address(this));
        queuedShareEscrow = new QueuedShareEscrow(address(this), tokens);
        claimEscrow = new ClaimEscrow(asset_, tokens, address(this));
        openedAt = block.timestamp;
        lastFinalizedAt = block.timestamp;
        lastMarkedAt = block.timestamp;
    }

    function dynamicPrimeRateBps(uint256 alphaAssets, uint256 primeAssets) internal pure returns (uint256) {
        uint256 total = alphaAssets + primeAssets;
        if (total == 0) return baseRateBps;
        uint256 u = (primeAssets * BPS) / total;
        uint256 raw = u <= kinkBps
            ? baseRateBps + (u * slope1Bps) / kinkBps
            : baseRateBps + slope1Bps + ((u - kinkBps) * slope2Bps) / (BPS - kinkBps);
        return raw > BPS ? BPS : raw;
    }

    function epochDuration() public view virtual override returns (uint256) { return EPOCH_DURATION; }
    function initializeStrategies(address[2] calldata positions, address route) external onlyGovernance nonReentrant open {
        if (epoch != 1 || baseline != 0 || pendingAssets != 0 || idleCash() != 0 || strategyBook.markedAssets() != 0) revert InvalidState();
        for (uint8 t; t < 2; ++t) if (shares[t].totalSupply() != 0) revert InvalidState();
        strategyBook.initialize(positions, route);
    }
    function _checkBatchers(address[2] memory b) private pure {
        for (uint8 i; i < 2; ++i) {
            if (b[i] == address(0)) revert InvalidRequest();
            for (uint8 j; j < i; ++j) if (b[i] == b[j]) revert InvalidRequest();
        }
    }
    function setBatcher(address batcher, bool allowed) external override onlyGovernance {
        if (batcher == address(0)) revert InvalidRequest();
        allowedBatcher[batcher] = allowed;
        emit BatcherAuthorization(batcher, allowed);
    }
    /// @notice Assignments are frozen for this epoch, even before its first request.
    function scheduleBatchers(address[2] calldata deposit_, address[2] calldata redeem_) external onlyGovernance open {
        _checkBatchers(deposit_); _checkBatchers(redeem_);
        nextDepositBatchers = deposit_; nextRedeemBatchers = redeem_;
        emit BatchersScheduled(epoch + 1, deposit_, redeem_);
    }
    function setPaused(bool value) external onlyGovernance {
        paused = value;
        emit IntakePaused(value);
    }
    function proposeGovernance(address nominee) external onlyGovernance {
        if (nominee == address(0)) revert InvalidRequest();
        pendingGovernance = nominee;
        governanceReadyAt = block.timestamp + 2 days;
        emit GovernanceProposed(nominee, governanceReadyAt);
    }
    function acceptGovernance() external {
        if (msg.sender != pendingGovernance || block.timestamp < governanceReadyAt) revert Unauthorized();
        governance = msg.sender; pendingGovernance = address(0); governanceReadyAt = 0;
        emit GovernanceAccepted(msg.sender);
    }
    function requestDeposit(uint8 t, uint256 amount, uint256 minimum) external override nonReentrant open {
        if (paused || recoveryMode || windDownMode || strategyBook.hasImpairment() || t >= 2 || amount == 0) revert InvalidRequest();
        if (!allowedBatcher[msg.sender] || depositBatchers[t] != msg.sender) revert Unauthorized();
        if (deposits[t].submitted || depositOutstanding[msg.sender]) revert InvalidState();
        if (amount > MAX_ACCOUNTING - pendingAssets) revert AccountingLimit();
        uint256 beforeSender = asset.balanceOf(msg.sender);
        uint256 beforeBalance = asset.balanceOf(address(depositEscrow));
        asset.safeTransferFrom(msg.sender, address(depositEscrow), amount);
        if (asset.balanceOf(address(depositEscrow)) - beforeBalance != amount || beforeSender - asset.balanceOf(msg.sender) != amount) revert InvalidRequest();
        depositEscrow.lock(msg.sender, amount);
        deposits[t] = Deposit(msg.sender, amount, minimum, true);
        depositOutstanding[msg.sender] = true;
        pendingAssets += amount;
        emit DepositRequested(epoch, t, msg.sender, amount, minimum);
    }
    function requestRedeem(uint8 t, uint256 amount) external override nonReentrant open {
        if ((paused && !windDownMode) || t >= 2 || amount == 0) revert InvalidRequest();
        if (!allowedBatcher[msg.sender] || redeemBatchers[t] != msg.sender) revert Unauthorized();
        if (redeems[t].submitted || redeemOutstanding[msg.sender]) revert InvalidState();
        if (amount > shares[t].totalSupply()) revert InvalidRequest();
        uint256 beforeBalance = shares[t].balanceOf(address(queuedShareEscrow));
        IERC20(address(shares[t])).safeTransferFrom(msg.sender, address(queuedShareEscrow), amount);
        if (shares[t].balanceOf(address(queuedShareEscrow)) - beforeBalance != amount) revert InvalidRequest();
        queuedShareEscrow.lock(t, msg.sender, amount);
        redeems[t] = Redeem(msg.sender, amount, true);
        redeemOutstanding[msg.sender] = true;
        emit RedeemRequested(epoch, t, msg.sender, amount);
    }
    function cancelDeposit(uint8 t) external override nonReentrant open {
        if (t >= 2) revert InvalidRequest();
        Deposit storage d = deposits[t];
        if (d.batcher != msg.sender) revert Unauthorized();
        if (d.amount == 0) revert InvalidRequest();
        uint256 amount = d.amount; d.amount = 0; pendingAssets -= amount;
        depositEscrow.refund(msg.sender, amount);
        emit RequestCanceled(epoch, t, msg.sender, true);
    }
    function cancelRedeem(uint8 t) external override nonReentrant open {
        if (t >= 2) revert InvalidRequest();
        Redeem storage r = redeems[t];
        if (r.batcher != msg.sender) revert Unauthorized();
        if (r.amount == 0) revert InvalidRequest();
        uint256 amount = r.amount; r.amount = 0;
        queuedShareEscrow.releaseUnfilled(t, msg.sender, amount);
        emit RequestCanceled(epoch, t, msg.sender, false);
    }
    function claimDepositShares(uint8 t, address recipient) external override nonReentrant {
        claimEscrow.claimShares(t, msg.sender, recipient);
        _ackDeposit(msg.sender);
    }
    function claimDepositRefund(address recipient) external override nonReentrant {
        depositEscrow.claimRefund(msg.sender, recipient);
        _ackDeposit(msg.sender);
    }
    function claimUSDC(address recipient) external override nonReentrant {
        claimEscrow.claimUSDC(msg.sender, recipient);
        _ackRedeem(msg.sender);
    }
    function claimUnfilledShares(uint8 t, address recipient) external override nonReentrant {
        queuedShareEscrow.claimUnfilled(t, msg.sender, recipient);
        _ackRedeem(msg.sender);
    }
    function _ackDeposit(address account) private {
        if (depositEscrow.refundCredit(account) != 0) return;
        for (uint8 t; t < 2; ++t) if (claimEscrow.shareCredit(t, account) != 0) return;
        depositOutstanding[account] = false;
    }
    function _ackRedeem(address account) private {
        if (claimEscrow.usdcCredit(account) != 0) return;
        for (uint8 t; t < 2; ++t) if (queuedShareEscrow.unfilled(t, account) != 0) return;
        redeemOutstanding[account] = false;
    }
    function idleCash() public view returns (uint256) {
        uint256 cash = asset.balanceOf(address(this));
        if (cash < terminalReserve) revert InvalidState();
        return cash - terminalReserve;
    }
    function grossActiveAssets() public view returns (uint256) {
        return idleCash() + strategyBook.markedAssets();
    }
    function startWindDown() external onlyGovernance open {
        windDownMode = true; paused = true;
        emit WindDownStarted(); emit IntakePaused(true);
    }
    function unwindStrategy(uint8 slot, uint256 amount) external nonReentrant open returns (uint256) {
        if (msg.sender != governance && !paused && !recoveryMode && !windDownMode && !strategyBook.hasImpairment()) revert Unauthorized();
        strategyBook.flushIdle();
        return strategyBook.unwind(slot, amount);
    }
    function frozenClose() external view returns (Snapshot memory) { return frozen; }
    function _total(uint256[2] memory a) private pure returns (uint256) { return a[0] + a[1]; }
    function _compliant(uint256[2] memory a) private pure returns (bool) {
        uint256 total = _total(a);
        return a[0] * BPS >= minAlphaWeightBps * total;
    }
    /// @notice Unsolicited surplus after all holders exit is excluded, never gifted to a new depositor.
    function quarantineTerminalSurplus() external open {
        if (baseline != 0 || strategyBook.markedAssets() != 0) revert InvalidState();
        for (uint8 t; t < 2; ++t) if (shares[t].totalSupply() != 0) revert InvalidState();
        uint256 gross = grossActiveAssets();
        uint256 surplus = gross > unpaidFees ? gross - unpaidFees : 0;
        terminalReserve += surplus;
        emit TerminalSurplusQuarantined(surplus);
    }
    function beginClose() external override nonReentrant open {
        strategyBook.sync();
        Snapshot memory s;
        s.gross = grossActiveAssets();
        if (s.gross > MAX_ACCOUNTING) revert AccountingLimit();
        s.fees = Math.min(s.gross, unpaidFees);
        s.loss = lossCarryforward;
        uint256 elapsed = block.timestamp - lastMarkedAt;
        uint256 markedNet = s.gross - s.fees;
        uint256 live;
        for (uint8 t; t < 2; ++t) {
            s.assets[t] = trancheAssets[t];
            s.supply[t] = shares[t].totalSupply();
            if (s.supply[t] != 0) ++live;
        }
        if (live == 0 && markedNet != 0) revert InvalidState();
        if (elapsed >= minMarkInterval) {
            s.markedAt = block.timestamp;
            if (markedNet < baseline) {
                uint256 loss = baseline - markedNet;
                // Pooled carryforward is bounded too; fail closed before a uint256 overflow.
                if (loss > MAX_ACCOUNTING - s.loss) revert AccountingLimit();
                s.loss += loss;
                for (uint8 t; t < 2; ++t) {
                    uint256 absorbed = Math.min(loss, s.assets[t]);
                    s.assets[t] -= absorbed; loss -= absorbed;
                }
            } else if (markedNet > baseline) {
                uint256 profit = markedNet - baseline;
                uint256 recovered = Math.min(profit, s.loss);
                s.loss -= recovered;
                uint256 rateBps = dynamicPrimeRateBps(trancheAssets[ALPHA], trancheAssets[PRIME]);
                uint256 target = Math.mulDiv(trancheAssets[PRIME], rateBps * elapsed, BPS * YEAR);
                uint256 allocated = s.supply[PRIME] == 0 ? 0 : Math.min(profit, target);
                s.assets[PRIME] += allocated;
                uint256 excess = profit > recovered + allocated ? profit - recovered - allocated : 0;
                s.newFee = Math.mulDiv(excess, feeBps, BPS);
                s.fees += s.newFee;
                uint256 remainder = profit - allocated - s.newFee;
                for (uint8 t; t < 2; ++t) if (s.supply[t] != 0) { s.assets[t] += remainder; break; }
            }
        } else {
            // Early closes can reuse tranche prices only while net NAV is unchanged.
            if (markedNet != baseline) revert InvalidState();
            s.markedAt = lastMarkedAt;
        }
        s.net = s.gross - s.fees;
        s.recovery = !_compliant(s.assets) || strategyBook.hasImpairment();
        frozen = s;
        closeStartedAt = block.timestamp;
        fillFraction = 0;
        phase = Phase.Sealed; unwindCursor = 0;
        emit CloseSealed(epoch, s.gross, s.recovery);
    }
    function _floor(Snapshot memory s) private pure returns (uint256 numerator, uint256 denominator) {
        uint256 alpha = s.assets[ALPHA];
        if (s.recovery && s.net != 0 && alpha * BPS < minAlphaWeightBps * s.net) return (alpha, s.net);
        return (minAlphaWeightBps, BPS);
    }
    function _covered(Snapshot memory s, uint256[2] memory a) private pure returns (bool) {
        (uint256 n, uint256 d) = _floor(s);
        return a[ALPHA] * d >= n * _total(a);
    }
    function _quote(Snapshot memory s, uint256 f) private view returns (
        uint256[2] memory burned, uint256[2] memory payouts, uint256[2] memory remaining
    ) {
        for (uint8 t; t < 2; ++t) remaining[t] = s.assets[t];
        for (uint8 t; t < 2; ++t) {
            // Zero-NAV policy: preserve shares until coordinated burn/recovery policy exists.
            if (s.assets[t] == 0 || s.supply[t] == 0) continue;
            burned[t] = Math.mulDiv(redeems[t].amount, f, SCALE_F);
            payouts[t] = Math.mulDiv(burned[t], s.assets[t], s.supply[t]);
            // A positive burn that rounds to zero cash would destroy the holder's
            // claim. Keep those shares in the unfilled-share delivery instead.
            if (burned[t] != 0 && payouts[t] == 0) burned[t] = 0;
            remaining[t] -= payouts[t];
        }
    }
    function _bound(Snapshot memory s, uint256[2] memory full, uint256 requested) private pure returns (uint256) {
        (uint256 n, uint256 d) = _floor(s);
        uint256 lhs = s.assets[ALPHA] * d;
        uint256 rhs = n * s.net;
        if (lhs < rhs) return 0;
        uint256 left = full[ALPHA] * d;
        uint256 right = n * requested;
        if (left <= right || lhs - rhs >= left - right) return SCALE_F;
        return Math.mulDiv(lhs - rhs, SCALE_F, left - right);
    }
    function _plan(Snapshot memory s) private view returns (uint256 f) {
        uint256[2] memory full;
        for (uint8 t; t < 2; ++t) if (s.assets[t] != 0 && s.supply[t] != 0)
            full[t] = Math.mulDiv(redeems[t].amount, s.assets[t], s.supply[t]);
        uint256 requested = _total(full);
        if (requested == 0) return 0;
        uint256 gross = idleCash();
        uint256 cash = gross > s.fees ? gross - s.fees : 0;
        f = cash >= requested ? SCALE_F : Math.mulDiv(cash, SCALE_F, requested);
        f = Math.min(f, _bound(s, full, requested));
        (, uint256[2] memory payouts, uint256[2] memory remaining) = _quote(s, f);
        if (_total(payouts) > cash || !_covered(s, remaining)) {
            f /= 2;
            (, payouts, remaining) = _quote(s, f);
            if (_total(payouts) > cash || !_covered(s, remaining)) f = 0;
        }
    }
    /// @notice Permissionless bounded progression. No reporting service participates in close.
    function advanceClose() external override nonReentrant {
        Snapshot memory s = frozen;
        if (phase == Phase.Sealed && strategyBook.hasPositions()) {
            phase = Phase.Unwinding;
            _unwindNext(s);
        } else if (phase == Phase.Unwinding) {
            _unwindNext(s);
        } else if (phase == Phase.Sealed) {
            fillFraction = _plan(s); phase = Phase.Ready;
        } else if (phase == Phase.Ready) {
            _finalize(s);
        } else revert InvalidState();
    }
    function _unwindNext(Snapshot memory s) private {
        strategyBook.flushIdle();
        uint8 slot = unwindCursor;
        uint256 requested = s.fees;
        for (uint8 t; t < 2; ++t) if (s.supply[t] != 0)
            requested += Math.mulDiv(redeems[t].amount, s.assets[t], s.supply[t]);
        uint256 cash = idleCash();
        uint256 needed = requested > cash ? requested-cash : 0;
        uint256 received; bool failed;
        if (needed != 0) {
            try strategyBook.unwind(slot, needed) returns (uint256 actual) { received = actual; }
            catch { failed = true; }
        }
        emit UnwindAttempted(epoch, slot, needed, received, failed);
        unwindCursor = slot + 1;
        if (unwindCursor == 2) { fillFraction = _plan(s); phase = Phase.Ready; }
    }
    function abortClose() external override nonReentrant {
        if (phase == Phase.Open || (msg.sender != governance && block.timestamp < closeStartedAt + CLOSE_TIMEOUT)) revert InvalidState();
        phase = Phase.Open;
        delete frozen;
        fillFraction = 0;
        emit CloseAborted(epoch);
    }
    function _finalize(Snapshot memory s) private {
        (uint256[2] memory burned, uint256[2] memory payouts, uint256[2] memory remaining) = _quote(s, fillFraction);
        uint256 funded = _total(payouts);
        if (idleCash() < s.fees + funded) revert InvalidState();
        if (funded != 0) {
            uint256 beforeOwn = asset.balanceOf(address(this));
            uint256 beforeBalance = asset.balanceOf(address(claimEscrow));
            asset.safeTransfer(address(claimEscrow), funded);
            if (asset.balanceOf(address(claimEscrow)) - beforeBalance != funded || beforeOwn - asset.balanceOf(address(this)) != funded) revert InvalidRequest();
        }
        for (uint8 t; t < 2; ++t) {
            Redeem memory r = redeems[t];
            if (r.amount == 0) continue;
            // Funding is already in segregated custody before any burn.
            if (payouts[t] != 0) claimEscrow.creditUSDC(r.batcher, payouts[t]);
            if (burned[t] != 0) {
                queuedShareEscrow.consume(t, r.batcher, burned[t]);
                shares[t].burn(address(queuedShareEscrow), burned[t]);
            }
            uint256 unfilled = r.amount - burned[t];
            if (unfilled != 0) queuedShareEscrow.releaseUnfilled(t, r.batcher, unfilled);
            // A rounded zero-payout full burn has no pending delivery to acknowledge.
            if (unfilled == 0 && payouts[t] == 0) redeemOutstanding[r.batcher] = false;
            emit RedeemSettled(epoch, t, burned[t], payouts[t], unfilled);
        }
        uint256 accepted;
        for (uint8 t; t < 2; ++t) {
            Deposit memory d = deposits[t];
            if (d.amount == 0) continue;
            uint256 minted;
            bool valid = !s.recovery && !(shares[t].totalSupply() == 0 && s.supply[t] != 0)
                && (s.supply[t] == 0 || s.assets[t] != 0);
            if (valid) {
                minted = s.supply[t] == 0 ? d.amount : Math.mulDiv(d.amount, s.supply[t], s.assets[t]);
                valid = minted != 0 && minted >= d.minShares && minted <= MAX_ACCOUNTING - shares[t].totalSupply()
                    && d.amount <= MAX_ACCOUNTING - _total(remaining);
            }
            if (valid) {
                remaining[t] += d.amount;
                valid = _covered(s, remaining);
                if (!valid) remaining[t] -= d.amount;
            }
            pendingAssets -= d.amount;
            if (valid) {
                depositEscrow.accept(d.batcher, d.amount);
                shares[t].mint(address(claimEscrow), minted);
                claimEscrow.creditShares(t, d.batcher, minted);
                accepted += d.amount;
                emit DepositSettled(epoch, t, d.amount, minted);
            } else {
                depositEscrow.refund(d.batcher, d.amount);
                emit DepositSettled(epoch, t, 0, 0);
            }
        }
        trancheAssets = remaining;
        baseline = s.net - funded + accepted;
        unpaidFees = s.fees;
        lossCarryforward = s.loss;
        recoveryMode = !_compliant(remaining);
        lastFinalizedAt = block.timestamp;
        lastMarkedAt = s.markedAt;
        emit EpochClosed(epoch, s.gross, s.newFee, fillFraction, baseline);
        ++epoch;
        depositBatchers = nextDepositBatchers;
        redeemBatchers = nextRedeemBatchers;
        delete deposits; delete redeems; delete frozen;
        openedAt = block.timestamp;
        phase = Phase.Open;
    }
    function collectFees(uint256 amount, address recipient) external onlyGovernance nonReentrant open {
        if (recipient == address(0) || amount == 0 || amount > unpaidFees || amount > idleCash()) revert InvalidRequest();
        unpaidFees -= amount;
        uint256 beforeOwn = asset.balanceOf(address(this));
        uint256 beforeBalance = asset.balanceOf(recipient);
        asset.safeTransfer(recipient, amount);
        if (asset.balanceOf(recipient) - beforeBalance != amount || beforeOwn - asset.balanceOf(address(this)) != amount) revert InvalidRequest();
        emit FeesCollected(recipient, amount);
    }
}
