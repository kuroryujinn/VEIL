// Compatibility checks for the unchanged legacy wrapper, independent of the removed three-slot vault ABI.
const assert = require('node:assert/strict');
const { ethers, fhevm } = require('hardhat');
const { FhevmType } = require('@fhevm/hardhat-plugin');
describe('Unchanged confidential wrapper compatibility (local mock)', function () {
  let alice, bob, token, wrapper, other;
  const U = 10n ** 18n;
  beforeEach(async function () {
    [alice, bob] = await ethers.getSigners();
    token = await ethers.deployContract('CoreTestAsset');
    wrapper = await ethers.deployContract('ConfidentialAsset', [token.target, 'Confidential USDC', 'cUSDC']);
    other = await ethers.deployContract('ConfidentialAsset', [token.target, 'Other', 'OTHER']);
    await token.mint(alice.address, 100n * U);
    await token.approve(wrapper.target, 10n * U + 7n);
    await wrapper.wrap(alice.address, 10n * U + 7n);
  });
  async function balance(user) {
    return fhevm.userDecryptEuint(FhevmType.euint64, await wrapper.confidentialBalanceOf(user.address), wrapper.target, user);
  }
  it('shields at 1e12 with dust retained by sender', async function () {
    assert.equal(await wrapper.rate(), 10n ** 12n); assert.equal(await wrapper.decimals(), 6n);
    assert.equal(await balance(alice), 10000000n);
    assert.equal(await token.balanceOf(wrapper.target), 10n * U);
    assert.equal(await token.balanceOf(alice.address), 90n * U);
  });
  it('transfers confidential amounts and rejects another wallet decryption', async function () {
    const input = await fhevm.createEncryptedInput(wrapper.target, alice.address).add64(3000000n).encrypt();
    await wrapper['confidentialTransfer(address,bytes32,bytes)'](bob.address, input.handles[0], input.inputProof);
    assert.equal(await balance(alice), 7000000n); assert.equal(await balance(bob), 3000000n);
    await assert.rejects(fhevm.userDecryptEuint(FhevmType.euint64, await wrapper.confidentialBalanceOf(alice.address), wrapper.target, bob));
  });
  it('rejects proof context from another contract', async function () {
    const input = await fhevm.createEncryptedInput(other.target, alice.address).add64(1n).encrypt();
    await assert.rejects(wrapper['confidentialTransfer(address,bytes32,bytes)'](bob.address, input.handles[0], input.inputProof));
  });
  it('unshields verified output exactly once', async function () {
    const input = await fhevm.createEncryptedInput(wrapper.target, alice.address).add64(2000000n).encrypt();
    const receipt = await (await wrapper['unwrap(address,address,bytes32,bytes)'](alice.address, bob.address, input.handles[0], input.inputProof)).wait();
    const event = receipt.logs.map(l => { try { return wrapper.interface.parseLog(l); } catch { return null; } }).find(l => l?.name === 'UnwrapRequested');
    const id = event.args.unwrapRequestId, result = await fhevm.publicDecrypt([id]);
    await assert.rejects(wrapper.finalizeUnwrap(id, 3000000n, result.decryptionProof));
    await wrapper.finalizeUnwrap(id, 2000000n, result.decryptionProof);
    assert.equal(await token.balanceOf(bob.address), 2n * U);
    assert.equal(await balance(alice), 8000000n);
    await assert.rejects(wrapper.finalizeUnwrap(id, 2000000n, result.decryptionProof));
  });
});
