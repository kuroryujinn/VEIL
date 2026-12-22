// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AaveV3Adapter, IAaveV3Pool} from "../src/adapters/AaveV3Adapter.sol";
import {PancakeSwapV3Adapter, IPancakeV3SwapRouter} from "../src/adapters/PancakeSwapV3Adapter.sol";
import {VaultAdapter} from "../src/adapters/VaultAdapter.sol";

interface Vm {
    function expectRevert(bytes4 selector) external;
    function expectRevert(bytes calldata data) external;
    function prank(address caller) external;
    function warp(uint256 timestamp) external;
}

abstract contract AdapterTest {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
}

contract MockToken is ERC20 {
    constructor() ERC20("Mock Token", "MOCK") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external {
        _burn(from, amount);
    }
}

contract MockAavePool is IAaveV3Pool {
    MockToken internal immutable asset;
    MockToken internal immutable receipt;
    uint256 internal configuration = 1 << 56;
    uint128 internal virtualCash;

    constructor(MockToken asset_, MockToken receipt_) {
        asset = asset_;
        receipt = receipt_;
    }

    function supply(address asset_, uint256 amount, address onBehalfOf, uint16 referralCode) external {
        require(asset_ == address(asset) && referralCode == 0);
        require(asset.transferFrom(msg.sender, address(receipt), amount));
        receipt.mint(onBehalfOf, amount);
    }

    function withdraw(address asset_, uint256 amount, address to) external returns (uint256) {
        require(asset_ == address(asset));
        if (amount == type(uint256).max) amount = receipt.balanceOf(msg.sender);
        receipt.burn(msg.sender, amount);
        asset.burn(address(receipt), amount);
        asset.mint(to, amount);
        return amount;
    }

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
}

contract AaveV3AdapterTest is AdapterTest {
    MockToken internal asset;
    MockToken internal receipt;
    MockAavePool internal pool;
    AaveV3Adapter internal adapter;

    function setUp() public {
        asset = new MockToken();
        receipt = new MockToken();
        pool = new MockAavePool(asset, receipt);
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

        // Simulate an increase in aToken balance and backing cash.
        receipt.mint(address(adapter), 4);
        asset.mint(address(receipt), 4);
        require(adapter.markedAssets() == 104);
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

    function testRejectsIncorrectReceiptAndNonVaultCalls() public {
        MockToken unrelated = new MockToken();
        vm.expectRevert(VaultAdapter.InvalidConfiguration.selector);
        new AaveV3Adapter(address(this), asset, pool, unrelated);

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.supply(100);

        vm.expectRevert(VaultAdapter.OnlyVault.selector);
        vm.prank(address(0xBEEF));
        adapter.withdraw(1);
    }
}

contract MockPancakeRouter is IPancakeV3SwapRouter {
    ExactInputSingleParams private lastParams;
    uint256 internal inputSpent = 100;
    uint256 internal outputDelivered = 90;

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256) {
        lastParams = params;
        require(IERC20(params.tokenIn).transferFrom(msg.sender, address(this), inputSpent));
        MockToken(params.tokenOut).mint(params.recipient, outputDelivered);
        // Keep return data independent of the actual transfer to test balance-based accounting.
        return 100;
    }

    function swapParams() external view returns (ExactInputSingleParams memory) {
        return lastParams;
    }

    function setFill(uint256 inputSpent_, uint256 outputDelivered_) external {
        inputSpent = inputSpent_;
        outputDelivered = outputDelivered_;
    }
}

contract PancakeSwapV3AdapterTest is AdapterTest {
    MockToken internal input;
    MockToken internal output;
    MockPancakeRouter internal router;
    PancakeSwapV3Adapter internal adapter;

    function setUp() public {
        input = new MockToken();
        output = new MockToken();
        router = new MockPancakeRouter();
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
        router.setFill(99, 90);
        vm.expectRevert(VaultAdapter.UnexpectedInputBalance.selector);
        adapter.swapExactInput(100, 80, block.timestamp);
        require(input.balanceOf(address(this)) == 100 && output.balanceOf(address(this)) == 0);
        require(input.allowance(address(adapter), address(router)) == 0);
    }

    function testRevertsWhenActualOutputFallsBelowMinimum() public {
        router.setFill(100, 79);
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
