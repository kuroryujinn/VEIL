// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {EphirumVault} from "../../src/EphirumVault.sol";

/// @dev Local tests only: permissionless mint/burn and configurable malicious transfer behavior.
contract CoreTestAsset is ERC20 {
    bool public feeOnTransfer;
    bool public failTransfer;
    bool public senderSurcharge;
    address public callbackTarget;
    bytes public callbackData;
    bool public callbackSucceeded;
    bool private inCallback;
    constructor() ERC20("Core Test Asset", "TEST") {}
    function mint(address account, uint256 amount) external { _mint(account, amount); }
    function burn(address account, uint256 amount) external { _burn(account, amount); }
    function setSenderSurcharge(bool value) external { senderSurcharge = value; }
    function configure(bool fee, bool fail, address target, bytes calldata data) external {
        feeOnTransfer = fee; failTransfer = fail; callbackTarget = target; callbackData = data;
    }
    function _update(address from, address to, uint256 amount) internal override {
        if (from != address(0) && to != address(0)) {
            require(!failTransfer, "Test transfer failure");
            if (callbackTarget != address(0) && !inCallback) {
                inCallback = true;
                (callbackSucceeded,) = callbackTarget.call(callbackData);
                inCallback = false;
            }
            if (senderSurcharge && amount != 0) super._update(from, address(0), 1);
            if (feeOnTransfer && amount != 0) {
                super._update(from, address(0), 1);
                --amount;
            }
        }
        super._update(from, to, amount);
    }
}
contract SixDecimalTestAsset is ERC20 {
    constructor() ERC20("Six decimals", "SIX") {}
    function decimals() public pure override returns (uint8) { return 6; }
}
