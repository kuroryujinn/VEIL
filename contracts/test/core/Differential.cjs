const assert = require('node:assert/strict');
require('tsx/cjs');
const { markTranchesContinuous, settleEpoch, pilot, order } = require('../../../model/reference.ts');
const { setup, requestDeposit, requestRedeem, seal, backing, U, seedAmounts } = require('./Vault.cjs');
describe('Solidity versus independent BigInt reference', function () {
  this.timeout(120000);
  it('matches marks, fills, burns, payouts, mints, refunds and baseline exactly across 32 seeded scenarios', async function () {
    let rng = 0x5eeDn;
    const next = max => { rng = (rng * 1664525n + 1013904223n) % (1n << 32n); return rng % max; };
    for (let scenario = 0; scenario < 32; scenario++) {
      const c = await setup(true);
      const oldTime = await c.vault.lastMarkedAt();
      const original = Object.fromEntries(order.map((t, i) => [t, { assets: seedAmounts[i], shares: seedAmounts[i] }]));
      const requested = order.map((t, i) => next(seedAmounts[i] / U) * U + next(7n));
      const deposits = Object.fromEntries(order.map(t => [t, { amount: next(300n) * U + next(3n), minShares: next(400n) * U }]));
      // Submit in varying order; economic admission must always use Alpha -> Prime.
      for (const t of scenario % 2 ? [1, 0] : [0, 1]) {
        if (deposits[order[t]].amount) await requestDeposit(c, t, deposits[order[t]].amount, deposits[order[t]].minShares);
        if (requested[t]) await requestRedeem(c, t, requested[t]);
      }
      const gross = (1000n + next(119000n)) * U + next(17n);
      if (gross >= 100000n * U) await c.token.mint(c.vault.target, gross - 100000n * U);
      else await c.token.burn(c.vault.target, 100000n * U - gross);
      await seal(c);
      const snapshot = await c.vault.frozenClose();
      const mark = markTranchesContinuous({ ledger: original, grossAssets: gross, unpaidFees: 0n, lossCarryforward: 0n,
        elapsedSeconds: snapshot.markedAt - oldTime, feeBps: pilot.feeBps });
      for (let i = 0; i < 2; i++) assert.equal(snapshot.assets[i], mark.assets[order[i]], `mark ${scenario}/${i}`);
      const frozen = Object.fromEntries(order.map(t => [t, { ...original[t], assets: mark.assets[t] }]));
      const expected = settleEpoch({ ledger: frozen, idleCash: gross, unpaidFees: mark.unpaidFees, coverage: pilot,
        recovery: snapshot.recovery, redeems: Object.fromEntries(order.map((t, i) => [t, requested[i]])), deposits });
      await c.vault.advanceClose(); await c.vault.advanceClose();
      assert.equal(await c.vault.fillFraction(), expected.fillFraction, `fill ${scenario}`);
      assert.equal(await c.vault.baseline(), expected.nextBaseline, `baseline ${scenario}`);
      assert.equal(await c.vault.unpaidFees(), mark.unpaidFees);
      assert.equal(await c.vault.lossCarryforward(), mark.lossCarryforward);
      for (let i = 0; i < 2; i++) {
        const t = order[i], address = c.batchers[i].address;
        assert.equal(await c.vault.trancheAssets(i), expected.assets[t], `assets ${scenario}/${t}`);
        assert.equal(await c.shares[i].totalSupply(), expected.supply[t], `supply ${scenario}/${t}`);
        assert.equal(await c.claim.usdcCredit(address), expected.payouts[t], `payout ${scenario}/${t}`);
        assert.equal(await c.queue.unfilled(i, address), expected.unfilled[t], `unfilled ${scenario}/${t}`);
        assert.equal(await c.claim.shareCredit(i, address), expected.minted[t], `mint ${scenario}/${t}`);
        assert.equal(await c.deposit.refundCredit(address), expected.refunded[t], `refund ${scenario}/${t}`);
      }
      await backing(c);
    }
  });
});
