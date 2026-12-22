// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {EphirumVault} from "../../src/EphirumVault.sol";
import {TrancheShare} from "../../src/TrancheShare.sol";
import {ClaimEscrow} from "../../src/escrows/ClaimEscrow.sol";
import {QueuedShareEscrow} from "../../src/escrows/QueuedShareEscrow.sol";
import {CoreTestAsset} from "./Adversarial.sol";
interface VmCore {
    function warp(uint256) external;
    function startPrank(address) external;
    function stopPrank() external;
    function prank(address) external;
    function expectRevert() external;
    function ffi(string[] calldata) external returns (bytes memory);
    function toString(uint256) external pure returns (string memory);
}
contract CoreFuzzTest {
    VmCore constant vm = VmCore(address(uint160(uint256(keccak256('hevm cheat code')))));
    CoreTestAsset token;
    EphirumVault vault;
    address[2] batchers = [address(0xA), address(0xB)];
    uint256[2] initial = [uint256(60000e18), uint256(40000e18)];
    function setUp() public {
        token = new CoreTestAsset();
        vault = new EphirumVault(token, batchers);
        for (uint8 t; t < 2; ++t) {
            token.mint(batchers[t], initial[t]);
            vm.startPrank(batchers[t]);
            token.approve(address(vault), initial[t]);
            vault.requestDeposit(t, initial[t], 0);
            vm.stopPrank();
        }
        _close();
        for (uint8 t; t < 2; ++t) {
            vm.prank(batchers[t]); vault.claimDepositShares(t, batchers[t]);
        }
    }
    function _close() internal {
        vm.warp(vault.openedAt() + 7 days);
        vault.beginClose(); vault.advanceClose(); vault.advanceClose();
    }
    function testFuzzConservation(uint128 a, uint128 p, uint128 gain) public {
        uint256[2] memory requested = [uint256(a) % (initial[0] + 1), uint256(p) % (initial[1] + 1)];
        uint256 profit = uint256(gain) % 10000e18;
        token.mint(address(vault), profit);
        for (uint8 t; t < 2; ++t) if (requested[t] != 0) {
            vm.startPrank(batchers[t]);
            vault.shares(t).approve(address(vault), requested[t]);
            vault.requestRedeem(t, requested[t]);
            vm.stopPrank();
        }
        _close();
        uint256 assets;
        uint256 payout;
        for (uint8 t; t < 2; ++t) {
            assets += vault.trancheAssets(t);
            payout += vault.claimEscrow().usdcCredit(batchers[t]);
            uint256 unfilled = vault.queuedShareEscrow().unfilled(t, batchers[t]);
            uint256 burned = initial[t] - vault.shares(t).totalSupply();
            require(unfilled + burned == requested[t], 'share conservation');
            require(vault.shares(t).balanceOf(address(vault.queuedShareEscrow())) == unfilled, 'share custody');
        }
        require(assets == vault.baseline(), 'baseline');
        require(assets + payout + vault.unpaidFees() == 100000e18 + profit, 'asset conservation');
        require(token.balanceOf(address(vault.claimEscrow())) == payout, 'funded claims');
        require(vault.trancheAssets(0) * 10000 >= assets * 5000, 'alpha coverage');
        require(vault.fillFraction() <= 1e9, 'fill bound');
    }
    function testFuzzLossAndRecovery(uint128 input) public {
        uint256 loss = uint256(input) % 100000e18;
        token.burn(address(vault), loss);
        _close();
        require(vault.lossCarryforward() == loss, 'loss carried');
        require(vault.unpaidFees() == 0, 'loss fee');
        token.mint(address(vault), loss);
        _close();
        require(vault.lossCarryforward() == 0, 'recovery');
        require(vault.unpaidFees() == 0, 'recovery fee');
        require(vault.baseline() == 100000e18, 'recovered baseline');
    }
    function testFuzzMinSharesRefund(uint128 input) public {
        uint256 amount = 1 + uint256(input) % 10000e18;
        token.mint(batchers[0], amount);
        vm.startPrank(batchers[0]); token.approve(address(vault), amount);
        vault.requestDeposit(0, amount, amount + 1); vm.stopPrank();
        _close();
        require(vault.depositEscrow().refundCredit(batchers[0]) == amount, 'refund');
        require(vault.baseline() == 100000e18, 'refund excluded');
        vault.setPaused(true); vault.setBatcher(batchers[0], false);
        vm.prank(batchers[0]); vault.claimDepositRefund(batchers[0]);
        require(token.balanceOf(batchers[0]) == amount, 'refund paid');
        vm.expectRevert(); vm.prank(batchers[0]); vault.claimDepositRefund(batchers[0]);
    }
    /// forge-config: default.fuzz.runs = 32
    function testFuzzDifferentialBigInt(uint128 a, uint128 p, uint128 markInput) public {
        uint256[2] memory requested = [uint256(a) % (initial[0] + 1), uint256(p) % (initial[1] + 1)];
        uint256 gross = 1 + uint256(markInput) % 120000e18;
        for (uint8 t; t < 2; ++t) if (requested[t] != 0) {
            vm.startPrank(batchers[t]);
            vault.shares(t).approve(address(vault), requested[t]);
            vault.requestRedeem(t, requested[t]);
            vm.stopPrank();
        }
        if (gross >= 100000e18) token.mint(address(vault), gross - 100000e18);
        else token.burn(address(vault), 100000e18 - gross);
        string[] memory command = new string[](8);
        command[0] = 'node';
        command[1] = '--import';
        command[2] = 'tsx';
        command[3] = 'test/core/oracle.ts';
        command[4] = vm.toString(gross);
        command[5] = vm.toString(7 days);
        for (uint8 t; t < 2; ++t) command[6 + t] = vm.toString(requested[t]);
        uint256[10] memory expected = abi.decode(vm.ffi(command), (uint256[10]));
        _close();
        require(vault.baseline() == expected[0], 'oracle baseline');
        require(vault.unpaidFees() == expected[1], 'oracle fees');
        require(vault.lossCarryforward() == expected[2], 'oracle loss');
        require(vault.fillFraction() == expected[3], 'oracle fill');
        for (uint8 t; t < 2; ++t) {
            require(vault.trancheAssets(t) == expected[4 + t], 'oracle assets');
            require(vault.shares(t).totalSupply() == expected[6 + t], 'oracle supply');
            require(vault.claimEscrow().usdcCredit(batchers[t]) == expected[8 + t], 'oracle payouts');
        }
    }

}
