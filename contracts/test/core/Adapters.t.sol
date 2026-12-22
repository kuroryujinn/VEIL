// SPDX-License-Identifier: MIT
// Adapted from commit 44ad77e:contracts/test/Adapters.t.sol with Venus and StrategyMarkets coverage.
pragma solidity ^0.8.30;

import {AaveV3Adapter} from "../../src/adapters/AaveV3Adapter.sol";
import {PancakeSwapV3Adapter, IPancakeV3SwapRouter} from "../../src/adapters/PancakeSwapV3Adapter.sol";
import {VaultAdapter} from "../../src/adapters/VaultAdapter.sol";
import {VenusCoreAdapter, IVenusCoreToken} from "../../src/adapters/VenusCoreAdapter.sol";
import {CoreTestAsset, SixDecimalTestAsset} from "./Adversarial.sol";
import {MockAaveMarket, MockVenusMarket, MockSwapRouter} from "./StrategyMarkets.sol";

interface Vm {
    function expectRevert(bytes4 selector) external;
    function expectRevert(bytes calldata data) external;
    function expectRevert() external;
    function prank(address caller) external;
    function warp(uint256 timestamp) external;
}

abstract contract AdapterTest {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
}

contract AaveV3AdapterTest is AdapterTest {
    CoreTestAsset internal asset;
    CoreTestAsset internal receipt;
    MockAaveMarket internal pool;
    AaveV3Adapter internal adapter;

    function setUp() public {
        asset = new CoreTestAsset();
        receipt = new CoreTestAsset();
        pool = new MockAaveMarket(asset, receipt);
        adapter = new AaveV3Adapter(address(this), asset, pool, receipt);
        asset.mint(address(this), 100);
        asset.approve(address(adapter), 100);
    }

    function testSupplyMarksReceiptsAndWithdrawsDirectlyToVault() public {
        asset.mint(address(adapter), 3);
        adapter.supply(100);
        require(asset.balanceOf(address(adapter)) == 3);
        require(asset.allowance(address(adapter), address(pool)) == 0);
        require(adapter.markedAssets() == 100);
        require(adapter.sync() == 100);

        pool.addYield(address(adapter), 4);
        require(adapter.markedAssets() == 104);
        require(adapter.sync() == 104);
        require(adapter.withdraw(25) == 25);
        require(adapter.markedAssets() == 79);
        require(adapter.withdraw(type(uint256).max) == 79);
        require(adapter.markedAssets() == 0);
        require(asset.balanceOf(address(this)) == 104);
    }

    function testLiquidityRespectsCashVirtualBalanceAndReserveFlags() public {
        adapter.supply(100);
        asset.burn(address(receipt), 30);
        uint256 active = 1 << 56;
        uint256 frozen = 1 << 57;
        uint256 paused = 1 << 60;

        pool.setLiquidityState(active, 150);
        require(adapter.estimatedWithdrawableAssets() == 70);
        pool.setLiquidityState(active | frozen, 40);
        require(adapter.estimatedWithdrawableAssets() == 40);
        pool.setLiquidityState(active | paused, 40);
        require(adapter.estimatedWithdrawableAssets() == 0);
        pool.setLiquidityState(0, 40);
        require(adapter.estimatedWithdrawableAssets() == 0);
        require(adapter.markedAssets() == 100);
    }

    function testOutageAndLossHelpers() public {
        adapter.supply(100);
        pool.applyLoss(address(adapter), 20);
        require(adapter.markedAssets() == 80);

        pool.configureLiquidity(30, false);
        require(adapter.estimatedWithdrawableAssets() == 30);
        vm.expectRevert();
        adapter.withdraw(40);

        pool.configureLiquidity(80, true);
        vm.expectRevert();
        adapter.withdraw(10);
    }

    function testRejectsIncorrectReceiptAndNonVaultCalls() public {
        CoreTestAsset unrelated = new CoreTestAsset();
        vm.expectRevert(VaultAdapter.InvalidConfiguration.selector);
        new AaveV3Adapter(address(this), asset, pool, unrelated);

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.supply(100);

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.withdraw(1);

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.sync();
    }
}

contract PancakeSwapV3AdapterTest is AdapterTest {
    CoreTestAsset internal input;
    CoreTestAsset internal output;
    MockSwapRouter internal router;
    PancakeSwapV3Adapter internal adapter;

    function setUp() public {
        input = new CoreTestAsset();
        output = new CoreTestAsset();
        router = new MockSwapRouter(output);
        router.setOutput(90);
        adapter = new PancakeSwapV3Adapter(address(this), router, input, output, 500);
        input.mint(address(this), 100);
        input.approve(address(adapter), 100);
    }

    function testUsesFixedRouteAndReturnsVaultBalanceDelta() public {
        input.mint(address(adapter), 3);
        output.mint(address(this), 5);
        uint256 deadline = block.timestamp + 60;
        require(adapter.swapExactInput(100, 80, deadline) == 90);

        IPancakeV3SwapRouter.ExactInputSingleParams memory used = router.swapParams();
        require(used.tokenIn == address(input) && used.tokenOut == address(output) && used.fee == 500);
        require(used.recipient == address(this) && used.deadline == deadline);
        require(used.amountIn == 100 && used.amountOutMinimum == 80 && used.sqrtPriceLimitX96 == 0);
        require(output.balanceOf(address(this)) == 95);
        require(input.balanceOf(address(adapter)) == 3);
        require(input.allowance(address(adapter), address(router)) == 0);
    }

    function testRevertsPartialInputAndRollsBackTransfers() public {
        router.setInputOverride(99);
        vm.expectRevert(VaultAdapter.UnexpectedInputBalance.selector);
        adapter.swapExactInput(100, 80, block.timestamp);
        require(input.balanceOf(address(this)) == 100 && output.balanceOf(address(this)) == 0);
        require(input.allowance(address(adapter), address(router)) == 0);
    }

    function testRevertsWhenActualOutputFallsBelowMinimum() public {
        router.setOutput(79);
        vm.expectRevert(abi.encodeWithSelector(PancakeSwapV3Adapter.InsufficientOutput.selector, 79, 80));
        adapter.swapExactInput(100, 80, block.timestamp);
        require(input.balanceOf(address(this)) == 100 && output.balanceOf(address(this)) == 0);
    }

    function testRejectsNonVaultCallsExpiredSwapsAndZeroMinimum() public {
        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.swapExactInput(100, 80, block.timestamp);

        vm.warp(61);
        vm.expectRevert(PancakeSwapV3Adapter.ExpiredSwap.selector);
        adapter.swapExactInput(100, 80, 60);

        vm.expectRevert(PancakeSwapV3Adapter.ZeroAmount.selector);
        adapter.swapExactInput(100, 0, block.timestamp);
    }
}

contract VenusCoreAdapterTest is AdapterTest {
    CoreTestAsset internal asset;
    MockVenusMarket internal market;
    VenusCoreAdapter internal adapter;

    function setUp() public {
        asset = new CoreTestAsset();
        market = new MockVenusMarket(asset);
        adapter = new VenusCoreAdapter(address(this), asset, market);
        asset.mint(address(this), 1_000 ether);
        asset.approve(address(adapter), 1_000 ether);
    }

    function testSupplySyncYieldLossAndWithdraw() public {
        asset.mint(address(adapter), 3);
        adapter.supply(100 ether);
        require(market.accrueCalls() == 1);
        require(asset.balanceOf(address(adapter)) == 3);
        require(asset.allowance(address(adapter), address(market)) == 0);
        require(adapter.markedAssets() == 100 ether);
        require(adapter.sync() == 100 ether);
        require(market.accrueCalls() == 2);

        market.addYield(10 ether);
        require(adapter.sync() == 110 ether);
        require(adapter.estimatedWithdrawableAssets() == 110 ether);

        uint256 got = adapter.withdraw(20 ether);
        require(got == 20 ether);
        require(market.accrueCalls() == 4);
        uint256 afterPartial = adapter.markedAssets();
        require(afterPartial <= 90 ether && afterPartial >= 90 ether - 2);

        uint256 remaining = adapter.withdraw(type(uint256).max);
        require(remaining == afterPartial);
        require(adapter.markedAssets() == 0);
        require(asset.balanceOf(address(this)) == 900 ether + 20 ether + remaining);
    }

    function testRejectsNonzeroReturnCodes() public {
        market.setReturnCode(7);
        vm.expectRevert(abi.encodeWithSelector(VenusCoreAdapter.VenusError.selector, 7));
        adapter.sync();

        vm.expectRevert(abi.encodeWithSelector(VenusCoreAdapter.VenusError.selector, 7));
        adapter.supply(10 ether);

        market.setReturnCode(0);
        adapter.supply(10 ether);

        market.setReturnCode(9);
        vm.expectRevert(abi.encodeWithSelector(VenusCoreAdapter.VenusError.selector, 9));
        adapter.withdraw(1 ether);

        vm.expectRevert(abi.encodeWithSelector(VenusCoreAdapter.VenusError.selector, 9));
        adapter.withdraw(type(uint256).max);
    }

    function testLiquidityAndOutageHandling() public {
        adapter.supply(100 ether);
        market.configureLiquidity(40 ether, false);
        require(adapter.estimatedWithdrawableAssets() == 40 ether);
        require(adapter.markedAssets() == 100 ether);

        vm.expectRevert();
        adapter.withdraw(50 ether);

        market.configureLiquidity(100 ether, true);
        vm.expectRevert();
        adapter.withdraw(10 ether);
    }

    function testRejectsInvalidConfigAndNonVaultCalls() public {
        CoreTestAsset other = new CoreTestAsset();
        vm.expectRevert(VaultAdapter.InvalidConfiguration.selector);
        new VenusCoreAdapter(address(this), other, market);

        market.setListed(false);
        vm.expectRevert(VaultAdapter.InvalidConfiguration.selector);
        new VenusCoreAdapter(address(this), asset, market);
        market.setListed(true);

        SixDecimalTestAsset six = new SixDecimalTestAsset();
        vm.expectRevert(VaultAdapter.InvalidConfiguration.selector);
        new VenusCoreAdapter(address(this), six, IVenusCoreToken(address(market)));

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.supply(1 ether);

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.withdraw(1 ether);

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.sync();
    }
}
