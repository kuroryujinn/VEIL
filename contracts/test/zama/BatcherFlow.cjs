const assert = require('node:assert/strict');
const { ethers, fhevm, network } = require('hardhat');
const { FhevmType } = require('@fhevm/hardhat-plugin');

const UNIT = 10n ** 18n;
const WRAPPER_RATE = 10n ** 12n;

describe('Confidential batcher integration on the local FHEVM mock', function () {
  this.timeout(120_000);

  for (const outcome of ['partial fill', 'zero fill', 'expired redemption']) {
    const partial = outcome === 'partial fill';
    const expire = outcome === 'expired redemption';
    const alphaDeposit = partial ? 60n : 50n;
    it(`shields, settles paired deposits, and preserves claims after ${outcome}`, async function () {
      const [governance, primeHolder, keeper] = await ethers.getSigners();
      const asset = await ethers.deployContract('CoreTestAsset');
      const vault = await ethers.deployContract('TestnetEphirumVault', [asset.target, [governance.address, keeper.address]]);
      const router = await ethers.deployContract('VaultBatcherConfidentialRouter', [vault.target]);
      const cash = await ethers.deployContract('CUSDC', [asset.target]);
      const shares = [
        await ethers.deployContract('CAlpha', [await vault.shares(0)]),
        await ethers.deployContract('CPrime', [await vault.shares(1)]),
      ];
      const deposits = [], redeems = [];
      for (const [tranche, share] of shares.entries()) {
        for (const [name, batchers] of [['EphirumDepositBatcher', deposits], ['EphirumRedeemBatcher', redeems]]) {
          const batcher = await ethers.deployContract(name, [vault.target, cash.target, share.target, router.target, tranche]);
          batchers.push(batcher);
          await vault.setBatcher(batcher.target, true);
        }
      }
      await router.configure(deposits.map(batcher => batcher.target), redeems.map(batcher => batcher.target));
      await vault.scheduleBatchers(deposits.map(batcher => batcher.target), redeems.map(batcher => batcher.target));

      async function close() {
        await vault.connect(keeper).beginClose();
        for (let step = 0; step < 5 && await vault.phase() !== 0n; step++) {
          await vault.connect(keeper).advanceClose();
        }
        assert.equal(await vault.phase(), 0n);
      }

      async function join(holder, redeem, first, second) {
        const proof = await fhevm.createEncryptedInput(router.target, holder.address).add64(first).add64(second).encrypt();
        await router.connect(holder).join(redeem, proof.handles, proof.inputProof);
      }

      async function runBatch(redeem, batchers) {
        const lastBlock = await ethers.provider.getBlock('latest');
        const next = await vault.openedAt() + await vault.epochDuration();
        await network.provider.send('evm_setNextBlockTimestamp', [Math.max(lastBlock.timestamp + 1, Number(next))]);
        await router.connect(keeper).dispatch(redeem);
        for (const batcher of batchers) {
          const batch = await batcher.batches(1);
          const proof = await fhevm.publicDecrypt([batch.unwrapRequest]);
          const amount = proof.clearValues[batch.unwrapRequest];
          await assert.rejects(batcher.connect(keeper).proveUnwrap(1, amount + 1n, proof.decryptionProof));
          if (batcher === batchers[1]) {
            const wrapper = redeem ? shares[1] : cash;
            await wrapper.connect(keeper).finalizeUnwrap(batch.unwrapRequest, amount, proof.decryptionProof);
          }
          await batcher.connect(keeper).proveUnwrap(1, amount, proof.decryptionProof);
          await assert.rejects(batcher.connect(keeper).proveUnwrap(1, amount, proof.decryptionProof));
        }
        await router.connect(keeper).submit(redeem);
        if (redeem && expire) {
          await assert.rejects(router.connect(keeper).cancelExpired(true, 1));
          const batch = await batchers[0].batches(1);
          await network.provider.send('evm_setNextBlockTimestamp', [Number(batch.deadline)]);
          await network.provider.send('evm_mine');
          const { nextAction } = await import('../../../services/keeper/plan.ts');
          const directions = await Promise.all([deposits, redeems].map(pair => Promise.all(pair.map(async batcher => {
            const id = await batcher.intake() - 1n;
            const state = await batcher.batches(id);
            return {
              id,
              stage: Number(state.stage),
              pending: await batcher.pending(),
              dispatchedIn: await batcher.lastDispatchEpoch(),
              submittedIn: state.submittedEpoch,
              deadline: state.deadline,
            };
          }))));
          const action = nextAction({
            phase: Number(await vault.phase()),
            epoch: await vault.epoch(),
            timestamp: BigInt((await ethers.provider.getBlock('latest')).timestamp),
            dispatchAt: await vault.openedAt() + await vault.epochDuration(),
            markAt: await vault.lastMarkedAt() + await vault.minMarkInterval(),
            directions,
          });
          assert.deepEqual(action, { kind: 'cancelExpired', redeem: true, id: 1n });
          await router.connect(keeper).cancelExpired(action.redeem, action.id);
          return;
        }
        await close();
        for (const batcher of batchers) {
          if (await batcher.batchStage(1) === 3n) await batcher.connect(keeper).settle(1);
        }
      }

      async function balance(wrapper, holder) {
        const handle = await wrapper.confidentialBalanceOf(holder.address);
        return fhevm.userDecryptEuint(FhevmType.euint64, handle, wrapper.target, holder);
      }

      await close();
      const primeDeposit = 100n - alphaDeposit;
      const alphaUnits = alphaDeposit * 1_000_000n;
      for (const [holder, amount] of [[governance, alphaDeposit * UNIT], [primeHolder, primeDeposit * UNIT]]) {
        await asset.mint(holder.address, amount);
        await asset.connect(holder).approve(cash.target, amount);
        await cash.connect(holder).wrap(holder.address, amount);
        await cash.connect(holder).setOperator(deposits[0].target, 2n ** 48n - 1n);
        await cash.connect(holder).setOperator(deposits[1].target, 2n ** 48n - 1n);
      }
      await join(governance, false, alphaUnits, 0n);
      await join(primeHolder, false, 0n, primeDeposit * 1_000_000n);
      await runBatch(false, deposits);
      await router.claim(false, 1);
      await router.connect(primeHolder).claim(false, 1);
      assert.equal(await balance(shares[0], governance), alphaUnits);
      assert.equal(await balance(shares[1], primeHolder), primeDeposit * 1_000_000n);
      await assert.rejects(router.claim(false, 1));

      for (const [index, wrapper] of shares.entries()) {
        await wrapper.setOperator(redeems[index].target, 2n ** 48n - 1n);
      }
      await join(governance, true, alphaUnits, 0n);
      await runBatch(true, redeems);
      assert.equal((await redeems[1].batches(1)).inputUnits, 0n);

      const batch = await redeems[0].batches(1);
      if (partial) assert.ok(batch.cashUnits > 0n && batch.shareUnits > 0n);
      else {
        assert.equal(batch.cashUnits, 0n);
        assert.equal(batch.shareUnits, alphaUnits);
      }
      assert.equal(await asset.balanceOf(redeems[0].target), batch.cashDust);
      assert.ok(batch.cashDust < WRAPPER_RATE && batch.shareDust < WRAPPER_RATE);
      await router.claim(true, 1);
      assert.equal(await balance(cash, governance), batch.inputUnits * batch.cashRate / 1_000_000_000n);
      assert.equal(await balance(shares[0], governance), batch.inputUnits * batch.shareRate / 1_000_000_000n);
      await assert.rejects(router.claim(true, 1));
    });
  }
});
