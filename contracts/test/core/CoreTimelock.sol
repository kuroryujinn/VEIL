// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
/// @dev Test deployment of the established timelock; no alternative governance implementation.
contract CoreTimelock is TimelockController {
    constructor(address proposer, address executor) TimelockController(2 days,_one(proposer),_one(executor),address(0)) {}
    function _one(address account) private pure returns(address[] memory a) { a=new address[](1); a[0]=account; }
}
