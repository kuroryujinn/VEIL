// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {EphirumVault} from "../../src/EphirumVault.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
/// @notice Explicit mock-yield demo fixture. Only the epoch clock differs from the weekly core.
contract TestnetEphirumVault is EphirumVault {
    bool public constant TESTNET_DEMO = true;
    constructor(IERC20 token, address[2] memory batchers) EphirumVault(token,batchers) {}
    function epochDuration() public pure override returns(uint256) { return 30 seconds; }
}
