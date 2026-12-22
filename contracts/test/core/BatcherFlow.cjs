const assert = require('node:assert/strict');
const { ethers } = require('hardhat');
const { at, U, WEEK, seedAmounts } = require('./Vault.cjs');
describe('Contract batcher integration', function () {
  it('runs fund -> submit -> close -> share delivery -> redeem -> funded cash delivery', async function () {
    const [owner, recipient, stranger] = await ethers.getSigners();
    const token = await ethers.deployContract('CoreTestAsset');
    const batchers = [];
    for (let t = 0; t < 2; t++) batchers.push(await ethers.deployContract('AggregateBatcher', [token.target, t]));
    const vault = await ethers.deployContract('EphirumVault', [token.target, batchers.map(b => b.target)]);
    for (let t = 0; t < 2; t++) {
      await batchers[t].bind(vault.target);
      await token.mint(owner.address, seedAmounts[t]);
      await token.approve(batchers[t].target, seedAmounts[t]);
      await batchers[t].deposit(seedAmounts[t], seedAmounts[t]);
    }
    const close = async () => { await at(Number(await vault.openedAt()) + WEEK); await vault.connect(stranger).beginClose(); await vault.connect(stranger).advanceClose(); await vault.connect(stranger).advanceClose(); };
    await close();
    for (let t = 0; t < 2; t++) {
      await assert.rejects(batchers[t].connect(stranger).pullShares());
      await batchers[t].pullShares();
      const share = await ethers.getContractAt('TrancheShare', await vault.shares(t));
      assert.equal(await share.balanceOf(batchers[t].target), seedAmounts[t]);
      await batchers[t].redeem(seedAmounts[t]);
    }
    await close();
    for (let t = 0; t < 2; t++) {
      await vault.setBatcher(batchers[t].target, false);
      await batchers[t].pullUSDC(recipient.address);
      await assert.rejects(batchers[t].pullUSDC(recipient.address));
    }
    assert.equal(await token.balanceOf(recipient.address), 100000n * U);
    assert.equal(await vault.baseline(), 0n);
  });
});
