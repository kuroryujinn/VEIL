// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IAaveV3Pool} from "../../src/adapters/AaveV3Adapter.sol";
import {IPancakeV3SwapRouter} from "../../src/adapters/PancakeSwapV3Adapter.sol";
import {IVenusCoreToken, IVenusComptroller} from "../../src/adapters/VenusCoreAdapter.sol";
import {CoreTestAsset} from "./Adversarial.sol";

/// @dev Local tests only: mock Aave V3 lending market using CoreTestAsset.
contract MockAaveMarket is IAaveV3Pool {
    IERC20 public immutable asset;
    CoreTestAsset public immutable receipt;
    uint256 internal configuration = 1 << 56; // RESERVE_ACTIVE
    uint128 internal virtualCash;
    bool internal failWithdraw;
    bool public wrongReport;

    constructor(IERC20 asset_, CoreTestAsset receipt_) {
        asset = asset_;
        receipt = receipt_;
    }

    function supply(address asset_, uint256 amount, address onBehalfOf, uint16 referralCode) external {
        require(asset_ == address(asset) && referralCode == 0, "Bad supply");
        require(asset.transferFrom(msg.sender, address(receipt), amount), "Transfer failed");
        receipt.mint(onBehalfOf, amount);
        virtualCash += uint128(amount);
    }

    function withdraw(address asset_, uint256 amount, address to) external returns (uint256) {
        require(asset_ == address(asset), "Bad asset");
        require(!failWithdraw, "Withdraw failed");
        if (amount == type(uint256).max) amount = receipt.balanceOf(msg.sender);
        uint256 available = Math.min(asset.balanceOf(address(receipt)), virtualCash);
        require(amount <= available, "Insufficient cash");
        receipt.burn(msg.sender, amount);
        CoreTestAsset(address(asset)).burn(address(receipt), amount);
        CoreTestAsset(address(asset)).mint(to, amount);
        virtualCash -= uint128(amount);
        return wrongReport ? amount + 1 : amount;
    }
    function setWrongReport(bool value) external { wrongReport = value; }

    function getReserveAToken(address asset_) external view returns (address) {
        return asset_ == address(asset) ? address(receipt) : address(0);
    }

    function getVirtualUnderlyingBalance(address) external view returns (uint128) {
        return virtualCash;
    }

    function getConfiguration(address) external view returns (uint256) {
        return configuration;
    }

    function setLiquidityState(uint256 configuration_, uint128 virtualCash_) external {
        configuration = configuration_;
        virtualCash = virtualCash_;
    }

    function configureLiquidity(uint256 cash, bool fail) external {
        virtualCash = uint128(cash);
        failWithdraw = fail;
    }

    function addYield(address adapter, uint256 amount) external {
        receipt.mint(adapter, amount);
        CoreTestAsset(address(asset)).mint(address(receipt), amount);
        virtualCash += uint128(amount);
    }

    function applyLoss(address adapter, uint256 amount) external {
        receipt.burn(adapter, amount);
        CoreTestAsset(address(asset)).burn(address(receipt), amount);
        if (amount >= virtualCash) virtualCash = 0;
        else virtualCash -= uint128(amount);
    }
}

/// @dev Local tests only: mock Venus Core Pool vToken + Comptroller (18 decimals).
contract MockVenusMarket is ERC20, IVenusCoreToken, IVenusComptroller {
    uint256 private constant MANTISSA = 1e18;

    CoreTestAsset public immutable underlyingAsset;
    uint256 public exchangeRateStored = MANTISSA;
    uint256 public getCash;
    uint256 public returnCode;
    uint256 public mintCode;
    uint256 public redeemCode;
    uint256 public pendingYield;
    bool public failWithdraw;
    uint256 public accrueCalls;
    bool public isListed = true;

    constructor(CoreTestAsset asset_) ERC20("Mock Venus Token", "mvTEST") {
        underlyingAsset = asset_;
    }

    function underlying() external view returns (address) {
        return address(underlyingAsset);
    }

    function comptroller() external view returns (address) {
        return address(this);
    }

    function markets(address) external view returns (bool) {
        return isListed;
    }

    function balanceOf(address account) public view override(ERC20, IVenusCoreToken) returns (uint256) {
        return super.balanceOf(account);
    }

    function accrueInterest() external returns (uint256) {
        accrueCalls++;
        if (pendingYield != 0 && returnCode == 0) {
            uint256 amount = pendingYield; pendingYield = 0;
            underlyingAsset.mint(address(this), amount); getCash += amount;
            exchangeRateStored += Math.mulDiv(amount, MANTISSA, totalSupply());
        }
        return returnCode;
    }

    function mint(uint256 mintAmount) external returns (uint256) {
        if (mintCode != 0) return mintCode;
        require(underlyingAsset.transferFrom(msg.sender, address(this), mintAmount), "Transfer failed");
        uint256 tokens = Math.mulDiv(mintAmount, MANTISSA, exchangeRateStored);
        _mint(msg.sender, tokens);
        getCash += mintAmount;
        return 0;
    }

    function redeemUnderlying(uint256 redeemAmount) external returns (uint256) {
        if (redeemCode != 0) return redeemCode;
        require(!failWithdraw, "Withdraw failed");
        require(redeemAmount <= getCash, "Insufficient cash");
        uint256 tokens = Math.mulDiv(redeemAmount, MANTISSA, exchangeRateStored, Math.Rounding.Ceil);
        _burn(msg.sender, tokens);
        getCash -= redeemAmount;
        underlyingAsset.burn(address(this), redeemAmount);
        underlyingAsset.mint(msg.sender, redeemAmount);
        return 0;
    }

    function redeem(uint256 redeemTokens) external returns (uint256) {
        if (redeemCode != 0) return redeemCode;
        require(!failWithdraw, "Withdraw failed");
        uint256 underlyingAmount = Math.mulDiv(redeemTokens, exchangeRateStored, MANTISSA);
        require(underlyingAmount <= getCash, "Insufficient cash");
        _burn(msg.sender, redeemTokens);
        getCash -= underlyingAmount;
        underlyingAsset.burn(address(this), underlyingAmount);
        underlyingAsset.mint(msg.sender, underlyingAmount);
        return 0;
    }

    function configureLiquidity(uint256 cash, bool fail) external {
        getCash = cash;
        failWithdraw = fail;
    }

    function addYield(uint256 amount) external {
        uint256 supply_ = totalSupply();
        require(supply_ > 0, "No supply");
        underlyingAsset.mint(address(this), amount);
        getCash += amount;
        exchangeRateStored += Math.mulDiv(amount, MANTISSA, supply_);
    }

    function applyLoss(uint256 amount) external {
        uint256 supply_ = totalSupply();
        require(supply_ > 0, "No supply");
        uint256 burnAmt = Math.min(amount, underlyingAsset.balanceOf(address(this)));
        if (burnAmt > 0) underlyingAsset.burn(address(this), burnAmt);
        if (amount >= getCash) getCash = 0;
        else getCash -= amount;
        uint256 deltaRate = Math.mulDiv(amount, MANTISSA, supply_);
        if (deltaRate >= exchangeRateStored) exchangeRateStored = 0;
        else exchangeRateStored -= deltaRate;
    }

    function setReturnCode(uint256 code) external {
        returnCode = code; mintCode = code; redeemCode = code;
    }
    function setErrorCodes(uint256 accrual, uint256 mint_, uint256 redeem_) external {
        returnCode = accrual; mintCode = mint_; redeemCode = redeem_;
    }
    function queueYield(uint256 amount) external { pendingYield = amount; }

    function setListed(bool listed) external {
        isListed = listed;
    }
}

/// @dev Local tests only: mock PancakeSwap V3 router that transfers full input and mints fixed output.
contract MockSwapRouter is IPancakeV3SwapRouter {
    CoreTestAsset public immutable output;
    ExactInputSingleParams private lastParams;
    uint256 public amountOut;
    uint256 public inputOverride;
    bool public useInputOverride;

    constructor(CoreTestAsset output_) {
        output = output_;
    }

    function setOutput(uint256 amountOut_) external {
        amountOut = amountOut_;
    }

    function setInputOverride(uint256 inputSpent_) external {
        inputOverride = inputSpent_;
        useInputOverride = true;
    }

    function clearInputOverride() external {
        useInputOverride = false;
    }

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256) {
        lastParams = params;
        uint256 toPull = useInputOverride ? inputOverride : params.amountIn;
        require(IERC20(params.tokenIn).transferFrom(msg.sender, address(this), toPull), "Transfer failed");
        output.mint(params.recipient, amountOut);
        return amountOut;
    }

    function swapParams() external view returns (ExactInputSingleParams memory) {
        return lastParams;
    }
}
