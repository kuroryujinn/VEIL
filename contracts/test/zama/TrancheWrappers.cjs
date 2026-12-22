const assert = require('node:assert/strict');
const { ethers, fhevm, network } = require('hardhat');
const { FhevmType } = require('@fhevm/hardhat-plugin');

const SHARE_UNIT = 10n ** 18n;
const RATE = 10n ** 12n;
const MAX_WRAPPED_UNITS = 2n ** 64n - 1n;
const UNWRAP_PROOF = 'unwrap(address,address,bytes32,bytes)';

describe('Confidential tranche wrappers', function () {
  for (const [contractName, symbol] of [['CPrime', 'cPrime'], ['CAlpha', 'cAlpha'], ['CUSDC', 'cUSDC']]) {
    describe(symbol, function () {
      let holder, operator, recipient, share, wrapper;

      beforeEach(async function () {
        [holder, operator, recipient] = await ethers.getSigners();
        const tranche = symbol.slice(1);
        share = await ethers.deployContract('TrancheShare', [tranche, tranche]);
        wrapper = await ethers.deployContract(contractName, [share.target]);
      });

      async function fundAndApprove(amount) {
        await share.mint(holder.address, amount);
        await share.approve(wrapper.target, amount);
      }

      async function balanceOf(signer) {
        const handle = await wrapper.confidentialBalanceOf(signer.address);
        return fhevm.userDecryptEuint(FhevmType.euint64, handle, wrapper.target, signer);
      }

      async function requestUnwrap(signer, units) {
        const input = await fhevm.createEncryptedInput(wrapper.target, signer.address).add64(units).encrypt();
        const tx = await wrapper.connect(signer)[UNWRAP_PROOF](
          holder.address, recipient.address, input.handles[0], input.inputProof,
        );
        const receipt = await tx.wait();
        const request = receipt.logs
          .filter(log => log.address === wrapper.target)
          .map(log => wrapper.interface.parseLog(log))
          .find(event => event?.name === 'UnwrapRequested');
        return request.args.unwrapRequestId;
      }

      it('rejects zero, externally owned accounts, and six-decimal tokens as backing', async function () {
        for (const address of [ethers.ZeroAddress, holder.address, wrapper.target]) {
          await assert.rejects(ethers.deployContract(contractName, [address]), /InvalidUnderlying/);
        }
      });

      it('rounds down and returns shares only once after a valid proof', async function () {
        assert.equal(await wrapper.symbol(), symbol);
        assert.equal(await wrapper.underlying(), share.target);
        assert.equal(await wrapper.decimals(), 6n);
        assert.equal(await wrapper.rate(), RATE);

        await fundAndApprove(SHARE_UNIT + 7n);
        await wrapper.wrap(holder.address, SHARE_UNIT + 7n);
        assert.equal(await share.balanceOf(holder.address), 7n);
        assert.equal(await share.balanceOf(wrapper.target), SHARE_UNIT);
        assert.equal(await balanceOf(holder), 1_000_000n);

        const id = await requestUnwrap(holder, 1_000_000n);
        const { decryptionProof } = await fhevm.publicDecrypt([id]);
        await assert.rejects(wrapper.finalizeUnwrap(id, 999_999n, decryptionProof));
        assert.equal(await wrapper.unwrapRequester(id), recipient.address);
        assert.equal(await share.balanceOf(recipient.address), 0n);
        await wrapper.connect(operator).finalizeUnwrap(id, 1_000_000n, decryptionProof);
        assert.equal(await share.balanceOf(recipient.address), SHARE_UNIT);
        assert.equal(await share.balanceOf(wrapper.target), 0n);
        await assert.rejects(wrapper.finalizeUnwrap(id, 1_000_000n, decryptionProof), /InvalidUnwrapRequest/);
      });

      it('preserves backing for dust, zero, and failed wraps', async function () {
        await share.mint(holder.address, SHARE_UNIT);
        await assert.rejects(wrapper.wrap(holder.address, SHARE_UNIT), /ERC20InsufficientAllowance/);
        await wrapper.wrap(holder.address, 0n);
        await wrapper.wrap(holder.address, RATE - 1n);
        assert.equal(await share.balanceOf(holder.address), SHARE_UNIT);
        assert.equal(await share.balanceOf(wrapper.target), 0n);
        assert.equal(await balanceOf(holder), 0n);
      });

      it('rejects aggregate supply overflow without taking the extra backing', async function () {
        await fundAndApprove((MAX_WRAPPED_UNITS + 1n) * RATE);
        await wrapper.wrap(holder.address, MAX_WRAPPED_UNITS * RATE);
        await assert.rejects(wrapper.wrap(holder.address, RATE), /ERC7984TotalSupplyOverflow/);
        assert.equal(await wrapper.inferredTotalSupply(), MAX_WRAPPED_UNITS);
        assert.equal(await balanceOf(holder), MAX_WRAPPED_UNITS);
        assert.equal(await share.balanceOf(holder.address), RATE);
        assert.equal(await share.allowance(holder.address, wrapper.target), RATE);
      });

      it('accepts a live operator and rejects unapproved, expired, and revoked operators', async function () {
        await fundAndApprove(2n * RATE);
        await wrapper.wrap(holder.address, 2n * RATE);
        await assert.rejects(requestUnwrap(operator, 1n), /ERC7984UnauthorizedSpender/);

        const { timestamp } = await ethers.provider.getBlock('latest');
        const expiresAt = timestamp + 60;
        await wrapper.setOperator(operator.address, expiresAt);
        await requestUnwrap(operator, 1n);
        assert.equal(await balanceOf(holder), 1n);

        await network.provider.send('evm_setNextBlockTimestamp', [expiresAt + 1]);
        await network.provider.send('evm_mine');
        await assert.rejects(requestUnwrap(operator, 1n), /ERC7984UnauthorizedSpender/);

        await wrapper.setOperator(operator.address, expiresAt + 60);
        await wrapper.setOperator(operator.address, 0n);
        await assert.rejects(requestUnwrap(operator, 1n), /ERC7984UnauthorizedSpender/);
        assert.equal(await balanceOf(holder), 1n);
      });

      it('settles an over-balance unwrap at zero without releasing any shares', async function () {
        await fundAndApprove(RATE);
        await wrapper.wrap(holder.address, RATE);
        const id = await requestUnwrap(holder, 2n);
        const { decryptionProof } = await fhevm.publicDecrypt([id]);
        await wrapper.finalizeUnwrap(id, 0n, decryptionProof);
        assert.equal(await balanceOf(holder), 1n);
        assert.equal(await share.balanceOf(recipient.address), 0n);
        assert.equal(await share.balanceOf(wrapper.target), RATE);
      });
    });
  }

  it('rejects inputs encrypted for the other wrapper and keeps balances separate', async function () {
    const [holder, recipient] = await ethers.getSigners();
    const prime = await ethers.deployContract('TrancheShare', ['Prime', 'PRIME']);
    const alpha = await ethers.deployContract('TrancheShare', ['Alpha', 'ALPHA']);
    const cPrime = await ethers.deployContract('CPrime', [prime.target]);
    const cAlpha = await ethers.deployContract('CAlpha', [alpha.target]);
    await prime.mint(holder.address, RATE);
    await prime.approve(cPrime.target, RATE);
    await cPrime.wrap(holder.address, RATE);
    assert.equal(await prime.balanceOf(cPrime.target), RATE);
    assert.equal(await alpha.balanceOf(cAlpha.target), 0n);

    const input = await fhevm.createEncryptedInput(cPrime.target, holder.address).add64(1n).encrypt();
    const transfer = 'confidentialTransfer(address,bytes32,bytes)';
    await assert.rejects(cAlpha[transfer](recipient.address, input.handles[0], input.inputProof));
    await cPrime[transfer](recipient.address, input.handles[0], input.inputProof);
    const handle = await cPrime.confidentialBalanceOf(recipient.address);
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint64, handle, cPrime.target, recipient), 1n);
    await assert.rejects(fhevm.userDecryptEuint(FhevmType.euint64, handle, cPrime.target, holder));
  });
});
