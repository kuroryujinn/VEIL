const assert = require('node:assert/strict');
const { ethers } = require('hardhat');
const { setup, requestDeposit, requestRedeem, close, backing, events, U, seedAmounts } = require('./Vault.cjs');
describe('Two-tranche boundary and adversarial custody regressions', function () {
  it('exposes only Alpha=0 and Prime=1; Core and slot 2 do not exist', async function () {
    const c = await setup(true);
    assert.equal(await c.vault.ALPHA(), 0n); assert.equal(await c.vault.PRIME(), 1n);
    assert.equal(c.vault.interface.getFunction('CORE'), null);
    assert.equal(await c.shares[0].symbol(), 'eALPHA'); assert.equal(await c.shares[1].symbol(), 'ePRIME');
    assert.equal(await c.vault.minAlphaWeightBps(), 5000n);
    assert.equal(await c.vault.ABI_VERSION(), '2-draft-two-tranche-strategies');
    await assert.rejects(c.vault.shares(2));
    await assert.rejects(c.vault.connect(c.batchers[0]).requestRedeem(2, 1n));
    await assert.rejects(c.vault.connect(c.batchers[0]).claimDepositShares(2, c.batchers[0].address));
  });
  it('takes Alpha to zero before Prime loses anything, including after the 50% floor is breached', async function () {
    const c = await setup();
    for (let t = 0; t < 2; t++) await requestDeposit(c, t, 50000n * U);
    await close(c);
    for (let t = 0; t < 2; t++) await c.vault.connect(c.batchers[t]).claimDepositShares(t, c.batchers[t].address);
    for (const [loss, alpha, prime] of [[20000n, 30000n, 50000n], [30000n, 0n, 50000n], [10000n, 0n, 40000n]]) {
      await c.token.burn(c.vault.target, loss * U); await close(c);
      assert.equal(await c.vault.trancheAssets(0), alpha * U);
      assert.equal(await c.vault.trancheAssets(1), prime * U);
      assert.equal(await c.vault.recoveryMode(), true);
      assert.equal(await c.vault.unpaidFees(), 0n);
    }
    await backing(c);
  });
  it('commits true zero fill at the Alpha floor and returns every queued share', async function () {
    const c = await setup();
    for (let t = 0; t < 2; t++) await requestDeposit(c, t, 50n * U); await close(c);
    for (let t = 0; t < 2; t++) await c.vault.connect(c.batchers[t]).claimDepositShares(t, c.batchers[t].address);
    await requestRedeem(c, 0, U);
    const r = events(c.vault, await close(c), 'RedeemSettled')[0].args;
    assert.equal(r.burnedShares, 0n); assert.equal(r.payoutUSDC, 0n); assert.equal(r.unfilledShares, U);
    assert.equal(await c.vault.fillFraction(), 0n);
    await c.vault.connect(c.batchers[0]).claimUnfilledShares(0, c.batchers[0].address);
    assert.equal(await c.shares[0].totalSupply(), 50n * U); await backing(c);
  });
  it('keeps a funded sub-wrapper-precision redemption in the user pull credit', async function () {
    const c = await setup(true);
    await c.token.burn(c.vault.target, 100000n * U - 1n);
    await close(c);
    assert.equal(await c.vault.trancheAssets(0), 0n);
    assert.equal(await c.vault.trancheAssets(1), 1n);
    await requestRedeem(c, 1, seedAmounts[1]);
    const r = events(c.vault, await close(c), 'RedeemSettled')[0].args;
    assert.equal(r.burnedShares, seedAmounts[1]);
    assert.equal(r.payoutUSDC, 1n);
    assert.equal(r.unfilledShares, 0n);
    assert.equal(await c.claim.usdcCredit(c.batchers[1].address), 1n);
    assert.equal(await c.token.balanceOf(c.claim.target), 1n);
    await backing(c);
  });
  it('does not burn shares when a partial fill rounds the tranche payout to zero', async function () {
    const c = await setup(true);
    await c.token.burn(c.vault.target, 100000n * U - 1n);
    await close(c);
    await c.token.mint(c.vault.target, 220000n * U);
    await close(c);

    const primeRequest = seedAmounts[1] / 2n;
    await requestRedeem(c, 0, await c.shares[0].totalSupply());
    await requestRedeem(c, 1, primeRequest);
    const settled = events(c.vault, await close(c), 'RedeemSettled');
    const prime = settled.find(event => event.args.tranche === 1n).args;
    assert.equal(prime.payoutUSDC, 0n);
    assert.equal(prime.burnedShares, 0n);
    assert.equal(prime.unfilledShares, primeRequest);
    await c.vault.connect(c.batchers[1]).claimUnfilledShares(1, c.batchers[1].address);
    assert.equal(await c.shares[1].balanceOf(c.batchers[1].address), seedAmounts[1]);
    await backing(c);
  });
  it('admits Alpha before Prime even with reverse requests; unsupported Prime is refunded', async function () {
    const c = await setup(); await requestDeposit(c, 1, 1000n * U); await requestDeposit(c, 0, 100n * U);
    await close(c);
    assert.equal(await c.claim.shareCredit(0, c.batchers[0].address), 100n * U);
    assert.equal(await c.deposit.refundCredit(c.batchers[1].address), 1000n * U);
    assert.equal(await c.vault.baseline(), 100n * U); await backing(c);
  });
  it('refunds same-close terminal reseeding rather than using obsolete frozen supply', async function () {
    const c = await setup(true);
    for (let t = 0; t < 2; t++) { await requestDeposit(c, t, U); await requestRedeem(c, t, seedAmounts[t]); }
    await close(c); assert.equal(await c.vault.baseline(), 0n);
    for (let t = 0; t < 2; t++) {
      assert.equal(await c.shares[t].totalSupply(), 0n);
      assert.equal(await c.deposit.refundCredit(c.batchers[t].address), U);
      assert.equal(await c.claim.usdcCredit(c.batchers[t].address), seedAmounts[t]);
    }
    await backing(c);
  });
  it('rejects sender surcharges without draining another claimant or active NAV', async function () {
    const c = await setup(true); await c.token.mint(c.batchers[0].address, 1n);
    await c.token.setSenderSurcharge(true); await assert.rejects(requestDeposit(c, 0, U));
    await c.token.setSenderSurcharge(false);
    await requestRedeem(c, 0, U); await requestRedeem(c, 1, U); await close(c);
    const before = await c.token.balanceOf(c.claim.target);
    await c.token.setSenderSurcharge(true);
    await assert.rejects(c.vault.connect(c.batchers[0]).claimUSDC(c.batchers[0].address));
    assert.equal(await c.token.balanceOf(c.claim.target), before);
    assert.equal(await c.claim.usdcCredit(c.batchers[0].address), U);
    await c.token.setSenderSurcharge(false);
    for (let t = 0; t < 2; t++) await c.vault.connect(c.batchers[t]).claimUSDC(c.batchers[t].address);
    await backing(c);
  });
});
describe('Close timing', function () {
  for (const change of ['gain', 'loss']) {
    it(`waits for the mark interval before settling an unmarked ${change}`, async function () {
      const { at } = require('./Vault.cjs');
      const c = await setup(true);
      const markedAt = await c.vault.lastMarkedAt();
      const interval = await c.vault.minMarkInterval();
      const baseline = await c.vault.baseline();

      await c.vault.beginClose();
      await c.vault.advanceClose();
      await c.vault.advanceClose();
      assert.equal(await c.vault.lastMarkedAt(), markedAt);
      assert.equal(await c.vault.baseline(), baseline);

      if (change === 'gain') await c.token.mint(c.vault.target, 100n * U);
      else await c.token.burn(c.vault.target, 100n * U);

      await at(markedAt + interval - 1n);
      await assert.rejects(c.vault.beginClose());
      assert.equal(await c.vault.phase(), 0n);
      assert.equal(await c.vault.baseline(), baseline);

      await at(markedAt + interval);
      await c.vault.beginClose();
      await c.vault.advanceClose();
      await c.vault.advanceClose();
      assert.equal(await c.vault.lastMarkedAt(), markedAt + interval);
      const nextBaseline = await c.vault.baseline();
      assert.equal(nextBaseline, await c.vault.trancheAssets(0) + await c.vault.trancheAssets(1));
      assert.equal(nextBaseline, await c.vault.grossActiveAssets() - await c.vault.unpaidFees());
      assert.ok(change === 'gain' ? nextBaseline > baseline : nextBaseline < baseline);
    });
  }

  it('starts the next APR period at actual finalization after a delayed close', async function () {
    const { seal, at } = require('./Vault.cjs'); const c = await setup(true); await seal(c);
    const markedAt = (await c.vault.frozenClose()).markedAt;
    await at(Number(markedAt) + 2 * 86400); await c.vault.advanceClose();
    const receipt = await (await c.vault.advanceClose()).wait();
    const finalizedAt = (await ethers.provider.getBlock(receipt.blockNumber)).timestamp;
    assert.equal(await c.vault.lastFinalizedAt(), BigInt(finalizedAt)); assert.ok(BigInt(finalizedAt) > markedAt);
  });
});
describe('Prime income priority', function () {
  it('pays Prime first from available gains without charging Alpha for an unmet return target', async function () {
    const { at, YEAR } = require('./Vault.cjs');
    const c = await setup(true);
    await c.token.mint(c.vault.target, 100n * U);
    await at(Number(await c.vault.lastFinalizedAt()) + YEAR);
    await c.vault.beginClose(); await c.vault.advanceClose(); await c.vault.advanceClose();
    assert.equal(await c.vault.unpaidFees(), 0n);
    assert.equal(await c.vault.trancheAssets(0), 60000n * U);
    assert.equal(await c.vault.trancheAssets(1), 40100n * U);
    await close(c); // a new period with no gain must not promise/pay the shortfall
    assert.equal(await c.vault.trancheAssets(0), 60000n * U);
    assert.equal(await c.vault.trancheAssets(1), 40100n * U);
  });
});
