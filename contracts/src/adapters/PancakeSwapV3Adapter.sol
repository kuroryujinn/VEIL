// SPDX-License-Identifier: MIT
// Imported from commit 44ad77e and adapted for shared compiler version.
pragma solidity ^0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {VaultAdapter} from "./VaultAdapter.sol";

/// @dev Interface of the dedicated V3 SwapRouter, whose swap parameters include the deadline.
interface IPancakeV3SwapRouter {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

/// @notice Executes a single directional PancakeSwap V3 route and delivers output to the vault.
contract PancakeSwapV3Adapter is VaultAdapter {
    using SafeERC20 for IERC20;

    error ZeroAmount();
    error ExpiredSwap();
    error InsufficientOutput(uint256 received, uint256 minimum);

    event Swapped(uint256 amountIn, uint256 amountOut);

    IPancakeV3SwapRouter public immutable router;
    IERC20 public immutable tokenIn;
    IERC20 public immutable tokenOut;
    uint24 public immutable fee;

    constructor(address vault_, IPancakeV3SwapRouter router_, IERC20 tokenIn_, IERC20 tokenOut_, uint24 fee_)
        VaultAdapter(vault_)
    {
        if (
            address(router_).code.length == 0 || address(tokenIn_).code.length == 0
                || address(tokenOut_).code.length == 0 || address(tokenIn_) == address(tokenOut_) || fee_ >= 1_000_000
        ) revert InvalidConfiguration();

        router = router_;
        tokenIn = tokenIn_;
        tokenOut = tokenOut_;
        fee = fee_;
    }

    /// @notice Swaps the full input using vault allowance. The vault specifies its minimum net output and deadline.
    function swapExactInput(uint256 amountIn, uint256 minAmountOut, uint256 deadline)
        external
        onlyVault
        nonReentrant
        returns (uint256 received)
    {
        if (amountIn == 0 || minAmountOut == 0) revert ZeroAmount();
        if (block.timestamp > deadline) revert ExpiredSwap();

        uint256 inputBefore = _pullFromVault(tokenIn, amountIn);
        uint256 outputBefore = tokenOut.balanceOf(vault);
        tokenIn.forceApprove(address(router), amountIn);
        router.exactInputSingle(
            IPancakeV3SwapRouter.ExactInputSingleParams({
                tokenIn: address(tokenIn),
                tokenOut: address(tokenOut),
                fee: fee,
                recipient: vault,
                deadline: deadline,
                amountIn: amountIn,
                amountOutMinimum: minAmountOut,
                sqrtPriceLimitX96: 0
            })
        );
        tokenIn.forceApprove(address(router), 0);
        if (tokenIn.balanceOf(address(this)) != inputBefore) revert UnexpectedInputBalance();

        received = tokenOut.balanceOf(vault) - outputBefore;
        if (received < minAmountOut) revert InsufficientOutput(received, minAmountOut);

        emit Swapped(amountIn, received);
    }
}
