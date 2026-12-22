const assert = require('node:assert/strict');
const { ethers, fhevm } = require('hardhat');
const { FhevmType } = require('@fhevm/hardhat-plugin');

describe('Vault foundation', function () {
  let alice, bob, core, prime, token, wrapper, vault;
  const units = 10n ** 18n;
  beforeEach(async function () {
    [alice, bob, core, prime] = await ethers.getSigners();
    token = await ethers.deployContract('MockUSDC');
    wrapper = await ethers.deployContract('ConfidentialAsset', [token.target, 'Confidential USDC', 'cUSDC']);
    vault = await ethers.deployContract('EphirumVault', [token.target, [alice.address, core.address, prime.address]]);
    await token.mint(alice.address, 100n * units);
  });
  async function balance(user) {
    return fhevm.userDecryptEuint(FhevmType.euint64,
      await wrapper.confidentialBalanceOf(user.address), wrapper.target, user);
  }
  async function shield(amount = 10n * units) {
    await token.approve(wrapper.target, amount);
    await wrapper.wrap(alice.address, amount);
  }
  it('shields 18 decimals into six confidential decimals and leaves sub-unit dust with sender', async function () {
    assert.equal(await wrapper.rate(), 10n ** 12n);
    assert.equal(await wrapper.decimals(), 6n);
    await shield(10n * units + 7n);
    assert.equal(await balance(alice), 10_000_000n);
    assert.equal(await token.balanceOf(wrapper.target), 10n * units);
    assert.equal(await token.balanceOf(alice.address), 90n * units);
  });
  it('transfers encrypted amounts and denies another wallet balance decryption', async function () {
    await shield();
    const input = await fhevm.createEncryptedInput(wrapper.target, alice.address).add64(3_000_000n).encrypt();
    await wrapper['confidentialTransfer(address,bytes32,bytes)'](bob.address, input.handles[0], input.inputProof);
    assert.equal(await balance(alice), 7_000_000n);
    assert.equal(await balance(bob), 3_000_000n);
    await assert.rejects(fhevm.userDecryptEuint(FhevmType.euint64,
      await wrapper.confidentialBalanceOf(alice.address), wrapper.target, bob));
  });
  it('rejects a proof encrypted for a different contract', async function () {
    await shield();
    const input = await fhevm.createEncryptedInput(vault.target, alice.address).add64(1n).encrypt();
    await assert.rejects(wrapper['confidentialTransfer(address,bytes32,bytes)'](bob.address, input.handles[0], input.inputProof));
  });
  it('finalizes an unshield exactly once with a verified aggregate proof', async function () {
    await shield();
    const input = await fhevm.createEncryptedInput(wrapper.target, alice.address).add64(2_000_000n).encrypt();
    const tx = await wrapper['unwrap(address,address,bytes32,bytes)'](alice.address, bob.address, input.handles[0], input.inputProof);
    const receipt = await tx.wait();
    const event = receipt.logs.map(log => { try { return wrapper.interface.parseLog(log); } catch { return null; } })
      .find(log => log?.name === 'UnwrapRequested');
    const id = event.args.unwrapRequestId;
    const result = await fhevm.publicDecrypt([id]);
    await assert.rejects(wrapper.finalizeUnwrap(id, 3_000_000n, result.decryptionProof));
    await wrapper.finalizeUnwrap(id, 2_000_000n, result.decryptionProof);
    assert.equal(await token.balanceOf(bob.address), 2n * units);
    assert.equal(await balance(alice), 8_000_000n);
    await assert.rejects(wrapper.finalizeUnwrap(id, 2_000_000n, result.decryptionProof));
  });
  it('accepts only its tranche batcher and refunds custody once', async function () {
    await token.approve(vault.target, 5n * units);
    await assert.rejects(vault.connect(bob).requestDeposit(0, units));
    await assert.rejects(vault.requestDeposit(1, units));
    await assert.rejects(vault.requestDeposit(3, units));
    await assert.rejects(vault.requestDeposit(0, 0));
    await vault.requestDeposit(0, 5n * units);
    assert.equal(await vault.pendingAssets(), 5n * units);
    assert.equal(await token.balanceOf(vault.target), 5n * units);
    await assert.rejects(vault.connect(bob).cancelDeposit(0));
    await vault.cancelDeposit(0);
    assert.equal(await vault.pendingAssets(), 0n);
    assert.equal(await token.balanceOf(alice.address), 100n * units);
    await assert.rejects(vault.cancelDeposit(0));
  });
  it('creates three shares with vault-only issuance', async function () {
    for (let i = 0; i < 3; i++) {
      const share = await ethers.getContractAt('TrancheShare', await vault.shares(i));
      assert.equal(await share.vault(), vault.target);
      await assert.rejects(share.mint(alice.address, 1));
      await assert.rejects(share.burn(alice.address, 1));
      assert.equal(await share.totalSupply(), 0n);
    }
  });
});
