// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, externalEuint64, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {EphirumBatcher, ICoreBatcherVault} from "./EphirumBatcher.sol";
import {EphirumFheConfig} from "./TrancheWrappers.sol";

/// @notice Orders each confidential operation Alpha, then Prime.
contract VaultBatcherConfidentialRouter is EphirumFheConfig {
    address private immutable deployer = msg.sender;
    ICoreBatcherVault public immutable vault;
    EphirumBatcher[2] public deposits;
    EphirumBatcher[2] public redeems;

    error InvalidConfiguration();
    error InvalidStage();

    event Joined(bool indexed redeem, uint256 indexed batch);

    constructor(ICoreBatcherVault vault_) {
        vault = vault_;
    }

    function configure(EphirumBatcher[2] calldata deposits_, EphirumBatcher[2] calldata redeems_) external {
        if (msg.sender != deployer || address(deposits[0]) != address(0)) revert InvalidConfiguration();
        for (uint8 tranche; tranche < 2; ++tranche) {
            _validate(deposits_[tranche], tranche, false);
            _validate(redeems_[tranche], tranche, true);
        }
        if (
            address(deposits_[0].cash()) != address(deposits_[1].cash())
                || address(deposits_[0].cash()) != address(redeems_[0].cash())
                || address(deposits_[0].cash()) != address(redeems_[1].cash())
                || address(deposits_[0].share()) != address(redeems_[0].share())
                || address(deposits_[1].share()) != address(redeems_[1].share())
        ) revert InvalidConfiguration();
        deposits = deposits_;
        redeems = redeems_;
    }

    function join(bool redeem, externalEuint64[2] calldata amounts, bytes calldata proof) external {
        EphirumBatcher[2] memory batchers = _batchers(redeem);
        uint256 id = batchers[0].intake();
        for (uint8 tranche; tranche < 2; ++tranche) {
            euint64 amount = FHE.fromExternal(amounts[tranche], proof);
            FHE.allowTransient(amount, address(batchers[tranche]));
            batchers[tranche].joinFor(msg.sender, amount);
        }
        emit Joined(redeem, id);
    }

    function dispatch(bool redeem) external {
        EphirumBatcher[2] memory batchers = _batchers(redeem);
        batchers[0].dispatch();
        batchers[1].dispatch();
    }

    function submit(bool redeem) external {
        EphirumBatcher[2] memory batchers = _batchers(redeem);
        uint256 id = batchers[0].intake() - 1;
        _submitReady(batchers[0], id);
        _submitReady(batchers[1], id);
    }

    function claim(bool redeem, uint256 id) external {
        EphirumBatcher[2] memory batchers = _batchers(redeem);
        batchers[0].claimFor(msg.sender, id);
        batchers[1].claimFor(msg.sender, id);
    }

    function cancelExpired(bool redeem, uint256 id) external {
        EphirumBatcher[2] memory batchers = _batchers(redeem);
        for (uint8 tranche; tranche < 2; ++tranche) {
            if (batchers[tranche].batchStage(id) != EphirumBatcher.Stage.Claimable) {
                batchers[tranche].cancelExpired(id);
            }
        }
    }

    function _submitReady(EphirumBatcher batcher, uint256 id) private {
        EphirumBatcher.Stage stage = batcher.batchStage(id);
        if (stage == EphirumBatcher.Stage.Ready) batcher.submit();
        else if (stage != EphirumBatcher.Stage.Claimable) revert InvalidStage();
    }

    function _batchers(bool redeem) private view returns (EphirumBatcher[2] memory batchers) {
        batchers = redeem ? redeems : deposits;
        if (address(batchers[0]) == address(0)) revert InvalidConfiguration();
    }

    function _validate(EphirumBatcher batcher, uint8 tranche, bool redeem) private view {
        if (
            batcher.router() != address(this) || address(batcher.vault()) != address(vault) || batcher.tranche() != tranche
                || batcher.redeem() != redeem
        ) revert InvalidConfiguration();
    }
}
