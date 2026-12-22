const assert = require('node:assert/strict');
const { ethers } = require('hardhat');
const { setup, requestDeposit, requestRedeem, close, backing, events, U, seedAmounts } = require('./Vault.cjs');
describe('Boundary and adversarial custody regressions', function () {
  it('commits a true zero fill at the coverage floor and returns every queued share', async function () {
    const c = await setup(), amounts = [12n * U, 38n * U, 50n * U];
    for (let t = 0; t < 3; t++) await requestDeposit(c, t, amounts[t]); await close(c);
    for (let t = 0; t < 3; t++) await c.vault.connect(c.batchers[t]).claimDepositShares(t, c.batchers[t].address);
    await requestRedeem(c, 0, U);
    const r = events(c.vault, await close(c), 'RedeemSettled')[0].args;
    assert.equal(r.burnedShares, 0n); assert.equal(r.payoutUSDC, 0n); assert.equal(r.unfilledShares, U);
    assert.equal(await c.vault.fillFraction(), 0n);
    await c.vault.connect(c.batchers[0]).claimUnfilledShares(0, c.batchers[0].address);
    assert.equal(await c.shares[0].totalSupply(), amounts[0]); await backing(c);
  });
  it('checks coverage after each ordered deposit and refunds an unsupported Prime seed', async function () {
    const c = await setup(); await requestDeposit(c, 2, 1000n * U); await requestDeposit(c, 0, 100n * U);
    await close(c);
    assert.equal(await c.claim.shareCredit(0, c.batchers[0].address), 100n * U);
    assert.equal(await c.deposit.refundCredit(c.batchers[2].address), 1000n * U);
    assert.equal(await c.vault.baseline(), 100n * U); await backing(c);
  });
  it('refunds same-close terminal reseeding rather than using obsolete frozen supply', async function () {
    const c = await setup(true);
    for (let t = 0; t < 3; t++) { await requestDeposit(c, t, U); await requestRedeem(c, t, seedAmounts[t]); }
    await close(c); assert.equal(await c.vault.baseline(), 0n);
    for (let t = 0; t < 3; t++) {
      assert.equal(await c.shares[t].totalSupply(), 0n);
      assert.equal(await c.deposit.refundCredit(c.batchers[t].address), U);
      assert.equal(await c.claim.usdcCredit(c.batchers[t].address), seedAmounts[t]);
    }
    await backing(c);
  });
  it('rejects a sender-side surcharge without draining another claimant or active NAV', async function () {
    const c = await setup(true);
    await c.token.mint(c.batchers[0].address, 1n);
    await c.token.setSenderSurcharge(true);
    await assert.rejects(requestDeposit(c, 0, U)); // receiver amount is exact, sender paid too much
    await c.token.setSenderSurcharge(false);
    await requestRedeem(c, 1, U); await requestRedeem(c, 2, U); await close(c);
    const before = await c.token.balanceOf(c.claim.target);
    await c.token.setSenderSurcharge(true);
    await assert.rejects(c.vault.connect(c.batchers[1]).claimUSDC(c.batchers[1].address));
    assert.equal(await c.token.balanceOf(c.claim.target), before);
    assert.equal(await c.claim.usdcCredit(c.batchers[1].address), U);
    await c.token.setSenderSurcharge(false);
    await c.vault.connect(c.batchers[1]).claimUSDC(c.batchers[1].address);
    await c.vault.connect(c.batchers[2]).claimUSDC(c.batchers[2].address); await backing(c);
  });
});
describe('Close timing', function () {
  it('starts the next APR period at actual finalization after a delayed close', async function () {
    const { seal, at } = require('./Vault.cjs');
    const c = await setup(true);
    await seal(c);
    const markedAt = (await c.vault.frozenClose()).markedAt;
    await at(Number(markedAt) + 2 * 86400);
    await c.vault.advanceClose();
    const receipt = await (await c.vault.advanceClose()).wait();
    const finalizedAt = (await ethers.provider.getBlock(receipt.blockNumber)).timestamp;
    assert.equal(await c.vault.lastFinalizedAt(), BigInt(finalizedAt));
    assert.ok(BigInt(finalizedAt) > markedAt);
  });
});
