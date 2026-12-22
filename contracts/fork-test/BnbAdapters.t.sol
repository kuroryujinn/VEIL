// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AaveV3Adapter, IAaveV3Pool} from "../src/adapters/AaveV3Adapter.sol";
import {PancakeSwapV3Adapter, IPancakeV3SwapRouter} from "../src/adapters/PancakeSwapV3Adapter.sol";

interface ForkVm {
    function createSelectFork(string calldata rpcUrl, uint256 blockNumber) external returns (uint256);
    function deal(address account, uint256 balance) external;
    function envString(string calldata name) external view returns (string memory);
    function expectRevert(bytes calldata data) external;
    function prank(address caller) external;
    function warp(uint256 timestamp) external;
}

interface IWrappedBNB is IERC20 {
    function deposit() external payable;
}

interface IPancakeV3Quoter {
    struct QuoteExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint24 fee;
        uint160 sqrtPriceLimitX96;
    }

    function quoteExactInputSingle(QuoteExactInputSingleParams calldata params)
        external
        returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate);
}

abstract contract BnbForkTest {
    ForkVm internal constant vm = ForkVm(address(uint160(uint256(keccak256("hevm cheat code")))));
}

contract AaveV3BnbForkTest is BnbForkTest {
    uint256 private constant FORK_BLOCK = 140_850_411;
    uint256 private constant SUPPLY_AMOUNT = 100e18;
    IERC20 private constant USDC = IERC20(0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d);
    IERC20 private constant AUSDC = IERC20(0x00901a076785e0906d1028c7d6372d247bec7d61);
    IAaveV3Pool private constant POOL = IAaveV3Pool(0x6807dc923806fE8Fd134338EABCA509979a7e0cB);
    // Mainnet USDC/USDT pool with USDC at the pinned block. Fund the vault on the fork only.
    address private constant USDC_HOLDER = 0x92b7807bF19b7DDdf89b706143896d05228f3121;

    AaveV3Adapter private adapter;

    function setUp() public {
        vm.createSelectFork(vm.envString("BSC_MAINNET_RPC_URL"), FORK_BLOCK);
        require(block.chainid == 56, "expected BSC mainnet");

        adapter = new AaveV3Adapter(address(this), USDC, POOL, AUSDC);
        vm.prank(USDC_HOLDER);
        require(USDC.transfer(address(this), SUPPLY_AMOUNT), "vault funding failed");
        require(USDC.approve(address(adapter), SUPPLY_AMOUNT), "adapter approval failed");
    }

    function testSupplyMintsAavePositionAndClearsApproval() public {
        uint256 vaultBefore = USDC.balanceOf(address(this));
        adapter.supply(SUPPLY_AMOUNT);

        uint256 mark = adapter.markedAssets();
        require(USDC.balanceOf(address(this)) == vaultBefore - SUPPLY_AMOUNT, "incorrect vault debit");
        require(mark == AUSDC.balanceOf(address(adapter)), "incorrect receipt mark");
        require(mark <= SUPPLY_AMOUNT && SUPPLY_AMOUNT - mark <= 10, "unexpected mint rounding");
        require(adapter.estimatedWithdrawableAssets() == mark, "unexpected reserve liquidity");
        require(USDC.balanceOf(address(adapter)) == 0, "adapter retained USDC");
        require(USDC.allowance(address(adapter), address(POOL)) == 0, "pool approval remains");
    }

    function testPartialWithdrawalThenFullExitReturnsUsdcDirectlyToVault() public {
        adapter.supply(SUPPLY_AMOUNT);
        uint256 markAtSupply = adapter.markedAssets();
        vm.warp(block.timestamp + 1 days);
        uint256 markAfterInterest = adapter.markedAssets();
        require(markAfterInterest > markAtSupply, "position did not accrue interest");

        uint256 partialAmount = 25e18;
        uint256 vaultBefore = USDC.balanceOf(address(this));
        require(adapter.withdraw(partialAmount) == partialAmount, "incorrect partial amount");
        require(USDC.balanceOf(address(this)) == vaultBefore + partialAmount, "partial payout did not reach vault");

        uint256 remaining = adapter.markedAssets();
        uint256 expectedRemaining = markAfterInterest - partialAmount;
        require(remaining <= expectedRemaining && expectedRemaining - remaining <= 10, "unexpected burn rounding");
        require(adapter.withdraw(type(uint256).max) == remaining, "incorrect full exit amount");
        require(USDC.balanceOf(address(this)) == vaultBefore + partialAmount + remaining, "incorrect vault proceeds");
        require(adapter.markedAssets() == 0 && adapter.estimatedWithdrawableAssets() == 0, "position remains");
        require(USDC.balanceOf(address(adapter)) == 0, "adapter retained USDC");
    }
}

contract PancakeSwapV3BnbTestnetForkTest is BnbForkTest {
    uint256 private constant FORK_BLOCK = 149_978_261;
    uint256 private constant AMOUNT_IN = 0.01 ether;
    uint24 private constant FEE = 500;
    IWrappedBNB private constant WBNB = IWrappedBNB(0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd);
    IERC20 private constant CAKE = IERC20(0xFa60D973F7642B748046464e165A65B7323b0DEE);
    IPancakeV3SwapRouter private constant ROUTER = IPancakeV3SwapRouter(0x1b81D678ffb9C0263b24A97847620C99d213eB14);
    IPancakeV3Quoter private constant QUOTER = IPancakeV3Quoter(0xbC203d7f83677c7ed3F7acEc959963E7F4ECC5C2);

    PancakeSwapV3Adapter private adapter;

    function setUp() public {
        vm.createSelectFork(vm.envString("BSC_TESTNET_RPC_URL"), FORK_BLOCK);
        require(block.chainid == 97, "expected BSC testnet");

        adapter = new PancakeSwapV3Adapter(address(this), ROUTER, WBNB, CAKE, FEE);
        vm.deal(address(this), AMOUNT_IN);
        WBNB.deposit{value: AMOUNT_IN}();
        require(WBNB.approve(address(adapter), AMOUNT_IN), "adapter approval failed");
    }

    function testSwapMatchesTestnetQuoteAndPaysVault() public {
        uint256 quote = _quote();
        uint256 inputBefore = WBNB.balanceOf(address(this));
        uint256 outputBefore = CAKE.balanceOf(address(this));

        uint256 received = adapter.swapExactInput(AMOUNT_IN, quote, block.timestamp + 60);

        require(received == quote && CAKE.balanceOf(address(this)) == outputBefore + quote, "incorrect vault output");
        require(WBNB.balanceOf(address(this)) == inputBefore - AMOUNT_IN, "incorrect vault input");
        require(
            WBNB.balanceOf(address(adapter)) == 0 && CAKE.balanceOf(address(adapter)) == 0, "adapter retained tokens"
        );
        require(WBNB.allowance(address(adapter), address(ROUTER)) == 0, "router approval remains");
    }

    function testSwapAboveTestnetQuoteRevertsWithoutSpendingVaultFunds() public {
        uint256 quote = _quote();
        uint256 inputBefore = WBNB.balanceOf(address(this));
        uint256 outputBefore = CAKE.balanceOf(address(this));

        vm.expectRevert(abi.encodeWithSignature("Error(string)", "Too little received"));
        adapter.swapExactInput(AMOUNT_IN, quote + 1, block.timestamp + 60);

        require(WBNB.balanceOf(address(this)) == inputBefore, "vault input changed");
        require(CAKE.balanceOf(address(this)) == outputBefore, "vault output changed");
        require(WBNB.allowance(address(this), address(adapter)) == AMOUNT_IN, "vault approval changed");
        require(WBNB.allowance(address(adapter), address(ROUTER)) == 0, "router approval remains");
    }

    function _quote() private returns (uint256 amountOut) {
        (amountOut,,,) = QUOTER.quoteExactInputSingle(
            IPancakeV3Quoter.QuoteExactInputSingleParams(address(WBNB), address(CAKE), AMOUNT_IN, FEE, 0)
        );
        require(amountOut > 0, "empty PancakeSwap quote");
    }
}
