const assert = require('node:assert/strict');
const { ethers, network, artifacts } = require('hardhat');
const U = 10n ** 18n, WEEK = 7 * 86400, YEAR = 365 * 86400;
const seedAmounts = [60000n * U, 40000n * U];
async function at(time) {
  const block = await ethers.provider.getBlock('latest');
  await network.provider.send('evm_setNextBlockTimestamp', [Math.max(Number(time), block.timestamp + 1)]);
}
async function setup(seed = false) {
  const [gov, ...rest] = await ethers.getSigners();
  const batchers = rest.slice(0, 2), stranger = rest[2], replacement = rest[3];
  const token = await ethers.deployContract('CoreTestAsset');
  const vault = await ethers.deployContract('EphirumVault', [token.target, batchers.map(s => s.address)]);
  const shares = await Promise.all([0, 1].map(async t => ethers.getContractAt('TrancheShare', await vault.shares(t))));
  const deposit = await ethers.getContractAt('DepositEscrow', await vault.depositEscrow());
  const queue = await ethers.getContractAt('QueuedShareEscrow', await vault.queuedShareEscrow());
  const claim = await ethers.getContractAt('ClaimEscrow', await vault.claimEscrow());
  const c = { gov, batchers, stranger, replacement, token, vault, shares, deposit, queue, claim };
  if (seed) {
    for (let t = 0; t < 2; t++) await requestDeposit(c, t, seedAmounts[t]);
    await close(c);
    for (let t = 0; t < 2; t++) await vault.connect(batchers[t]).claimDepositShares(t, batchers[t].address);
  }
  return c;
}
async function requestDeposit(c, t, amount, min = 0n) {
  await c.token.mint(c.batchers[t].address, amount);
  await c.token.connect(c.batchers[t]).approve(c.vault.target, amount);
  return c.vault.connect(c.batchers[t]).requestDeposit(t, amount, min);
}
async function requestRedeem(c, t, amount) {
  await c.shares[t].connect(c.batchers[t]).approve(c.vault.target, amount);
  return c.vault.connect(c.batchers[t]).requestRedeem(t, amount);
}
async function seal(c) {
  await at(Number(await c.vault.openedAt()) + WEEK);
  await c.vault.connect(c.stranger).beginClose();
}
async function close(c) {
  await seal(c); await c.vault.connect(c.stranger).advanceClose();
  return (await c.vault.connect(c.stranger).advanceClose()).wait();
}
function events(v, receipt, name) {
  return receipt.logs.map(l => { try { return v.interface.parseLog(l); } catch { return null; } }).filter(l => l?.name === name);
}
async function backing(c) {
  assert.equal(await c.token.balanceOf(c.deposit.target), await c.deposit.totalObligation());
  assert.equal(await c.token.balanceOf(c.claim.target), await c.claim.totalUSDC());
  for (let t = 0; t < 2; t++) {
    assert.equal(await c.shares[t].balanceOf(c.queue.target), await c.queue.totalObligation(t));
    assert.equal(await c.shares[t].balanceOf(c.claim.target), await c.claim.totalShares(t));
  }
}
describe('Core vault end to end (idle assets, local EVM)', function () {
  this.timeout(120000);
  it('deploys below EIP-170; shares transfer and restrict issuance to their vault', async function () {
    const c = await setup(true);
    assert.ok(((await artifacts.readArtifact('EphirumVault')).deployedBytecode.length - 2) / 2 <= 24576);
    const payload=await (await ethers.getContractFactory('EphirumVault')).getDeployTransaction(c.token.target,c.batchers.map(x=>x.address));
    assert.ok((payload.data.length-2)/2<=49152,'initcode limit includes constructor arguments');
    for (let t = 0; t < 2; t++) {
      assert.equal(await c.shares[t].decimals(), 18n);
      assert.equal(await c.shares[t].vault(), c.vault.target);
      assert.equal(await c.shares[t].totalSupply(), seedAmounts[t]);
      await assert.rejects(c.shares[t].connect(c.stranger).mint(c.stranger.address, 1n));
      await assert.rejects(c.shares[t].connect(c.stranger).burn(c.batchers[t].address, 1n));
      await c.shares[t].connect(c.batchers[t]).transfer(c.stranger.address, 7n);
      assert.equal(await c.shares[t].balanceOf(c.stranger.address), 7n);
    }
    await backing(c);
  });
  it('segregates deposits, mints into delivery custody and rejects duplicate/foreign claims', async function () {
    const c = await setup();
    await assert.rejects(c.vault.connect(c.stranger).requestDeposit(0, 1n, 0n));
    await assert.rejects(c.vault.connect(c.batchers[0]).requestDeposit(0, 1n, 0n));
    for (let t = 0; t < 2; t++) await requestDeposit(c, t, seedAmounts[t]);
    assert.equal(await c.vault.grossActiveAssets(), 0n);
    assert.equal(await c.vault.pendingAssets(), 100000n * U);
    await assert.rejects(c.vault.connect(c.batchers[0]).requestDeposit(0, 1n, 0n));
    const receipt = await close(c);
    assert.equal(events(c.vault, receipt, 'DepositSettled').length, 2);
    assert.equal(events(c.vault, receipt, 'EpochClosed').length, 1);
    for (let t = 0; t < 2; t++) {
      assert.equal(await c.shares[t].balanceOf(c.batchers[t].address), 0n);
      await assert.rejects(c.vault.connect(c.stranger).claimDepositShares(t, c.stranger.address));
      await assert.rejects(c.vault.connect(c.batchers[t]).claimDepositShares(t, ethers.ZeroAddress));
      await assert.rejects(requestDeposit(c, t, 1n));
      await c.vault.connect(c.batchers[t]).claimDepositShares(t, c.batchers[t].address);
      await assert.rejects(c.vault.connect(c.batchers[t]).claimDepositShares(t, c.batchers[t].address));
    }
    assert.equal(await c.vault.baseline(), 100000n * U);
    await backing(c);
  });
  it('rejects minShares into refundable custody; revocation and pause do not block refunds', async function () {
    const c = await setup(true);
    await requestDeposit(c, 0, 100n * U, 101n * U); await close(c);
    assert.equal(await c.deposit.refundCredit(c.batchers[0].address), 100n * U);
    assert.equal(await c.vault.baseline(), 100000n * U);
    await c.vault.setBatcher(c.batchers[0].address, false); await c.vault.setPaused(true);
    await assert.rejects(c.vault.connect(c.stranger).claimDepositRefund(c.stranger.address));
    await c.vault.connect(c.batchers[0]).claimDepositRefund(c.stranger.address);
    assert.equal(await c.token.balanceOf(c.stranger.address), 100n * U);
    await assert.rejects(c.vault.connect(c.batchers[0]).claimDepositRefund(c.stranger.address));
    await backing(c);
  });
  it('cancels intake once even when paused/revoked without burning queued shares', async function () {
    const c = await setup(true);
    await requestDeposit(c, 0, U); await requestRedeem(c, 1, U);
    await c.vault.setBatcher(c.batchers[0].address, false); await c.vault.setPaused(true);
    await c.vault.connect(c.batchers[0]).cancelDeposit(0);
    await c.vault.connect(c.batchers[1]).cancelRedeem(1);
    await assert.rejects(c.vault.connect(c.batchers[0]).cancelDeposit(0));
    await c.vault.connect(c.batchers[0]).claimDepositRefund(c.batchers[0].address);
    await c.vault.connect(c.batchers[1]).claimUnfilledShares(1, c.batchers[1].address);
    assert.equal(await c.vault.pendingAssets(), 0n);
    assert.equal(await c.shares[1].totalSupply(), seedAmounts[1]);
    await backing(c);
  });
  it('fully redeems two tranches, funds claims before burning and pays once without reporting', async function () {
    const c = await setup(true);
    for (let t = 0; t < 2; t++) await requestRedeem(c, t, seedAmounts[t]);
    assert.equal(await c.shares[0].totalSupply(), seedAmounts[0]);
    const receipt = await close(c);
    assert.equal(events(c.vault, receipt, 'RedeemSettled').length, 2);
    const funding = receipt.logs.find(l => l.address === c.token.target &&
      c.token.interface.parseLog(l)?.args.to === c.claim.target);
    assert.ok(funding, 'claim funding transfer exists');
    for (const share of c.shares) {
      const burn = receipt.logs.find(l => l.address === share.target &&
        share.interface.parseLog(l)?.args.to === ethers.ZeroAddress);
      assert.ok(burn && funding.index < burn.index, 'funding must precede every burn');
    }
    assert.equal(await c.vault.fillFraction(), 1000000000n);
    assert.equal(await c.vault.baseline(), 0n);
    assert.equal(await c.token.balanceOf(c.claim.target), 100000n * U);
    await c.vault.setPaused(true);
    for (let t = 0; t < 2; t++) {
      assert.equal(await c.shares[t].totalSupply(), 0n);
      assert.equal(await c.claim.usdcCredit(c.batchers[t].address), seedAmounts[t]);
      await c.vault.setBatcher(c.batchers[t].address, false);
      await c.vault.connect(c.batchers[t]).claimUSDC(c.batchers[t].address);
      assert.equal(await c.token.balanceOf(c.batchers[t].address), seedAmounts[t]);
      await assert.rejects(c.vault.connect(c.batchers[t]).claimUSDC(c.batchers[t].address));
    }
    await backing(c);
  });
  it('partially fills Alpha under coverage; acknowledgement waits for cash and unfilled shares', async function () {
    const c = await setup(true); await requestRedeem(c, 0, seedAmounts[0]);
    const r = events(c.vault, await close(c), 'RedeemSettled')[0].args;
    assert.ok(r.burnedShares > 0n && r.burnedShares < seedAmounts[0]);
    assert.equal(r.burnedShares + r.unfilledShares, seedAmounts[0]);
    await c.vault.connect(c.batchers[0]).claimUSDC(c.batchers[0].address);
    assert.equal(await c.vault.redeemOutstanding(c.batchers[0].address), true);
    await assert.rejects(requestRedeem(c, 0, 1n));
    await c.vault.connect(c.batchers[0]).claimUnfilledShares(0, c.batchers[0].address);
    assert.equal(await c.vault.redeemOutstanding(c.batchers[0].address), false);
    assert.ok(await c.vault.trancheAssets(0) * 10000n >= await c.vault.baseline() * 5000n);
    await backing(c);
  });
  it('marks annual pilot gains and collects fees without creating an artificial loss', async function () {
    const c = await setup(true); await c.token.mint(c.vault.target, 4000n * U);
    await at(Number(await c.vault.lastMarkedAt()) + YEAR);
    await c.vault.beginClose(); await c.vault.advanceClose(); await c.vault.advanceClose();
    // 60k Alpha / 40k Prime => u=40% => rate=380 bps => Prime target ~1,520, excess ~2,480, 10% hurdle fee ~248
    const fees = await c.vault.unpaidFees();
    const base = await c.vault.baseline();
    assert.ok(fees > 247n * U && fees <= 248n * U);
    assert.equal(base, 104000n * U - fees);
    assert.equal(await c.vault.trancheAssets(0) + await c.vault.trancheAssets(1), base);
    await c.vault.collectFees(fees, c.gov.address); await close(c);
    assert.equal(await c.vault.lossCarryforward(), 0n);
    assert.equal(await c.vault.baseline(), base);
    await assert.rejects(c.vault.collectFees(1n, c.gov.address));
  });
  it('absorbs losses junior-first, preserves zero-NAV shares and recovers losses fee-free', async function () {
    const c = await setup(true); await requestDeposit(c, 0, U);
    await c.token.burn(c.vault.target, 65000n * U); await close(c);
    for (const [t, a] of [[0, 0n], [1, 35000n * U]]) assert.equal(await c.vault.trancheAssets(t), a);
    assert.equal(await c.vault.lossCarryforward(), 65000n * U);
    assert.equal(await c.vault.recoveryMode(), true);
    assert.equal(await c.deposit.refundCredit(c.batchers[0].address), U);
    await assert.rejects(requestDeposit(c, 1, U));
    await requestRedeem(c, 0, seedAmounts[0]); await close(c);
    assert.equal(await c.claim.usdcCredit(c.batchers[0].address), 0n);
    assert.equal(await c.queue.unfilled(0, c.batchers[0].address), seedAmounts[0]);
    await c.vault.connect(c.batchers[0]).claimUnfilledShares(0, c.batchers[0].address);
    await c.token.mint(c.vault.target, 65000n * U); await close(c);
    assert.equal(await c.vault.lossCarryforward(), 0n);
    assert.equal(await c.vault.unpaidFees(), 0n);
    await backing(c);
  });
  it('permanently waives insolvent fees', async function () {
    const c = await setup(true); await c.token.mint(c.vault.target, 4000n * U); await close(c);
    const fees = await c.vault.unpaidFees();
    assert.ok(fees > 390n * U && fees <= 400n * U);
    await c.token.burn(c.vault.target, 103900n * U); await close(c);
    assert.equal(await c.vault.unpaidFees(), 100n * U);
    assert.equal(await c.vault.baseline(), 0n);
    await c.token.mint(c.vault.target, 1000n * U); await close(c);
    assert.equal(await c.vault.unpaidFees(), 100n * U);
    assert.equal(await c.vault.baseline(), 1000n * U);
  });
  it('freezes intake/prices, resumes permissionlessly, aborts unfunded closes and preserves late donations', async function () {
    const c = await setup(true); await requestRedeem(c, 1, U); await seal(c);
    await assert.rejects(c.vault.collectFees(1n, c.gov.address));
    await assert.rejects(c.vault.connect(c.batchers[1]).cancelRedeem(1));
    await assert.rejects(c.vault.connect(c.batchers[0]).requestDeposit(0, 1n, 0n));
    await assert.rejects(c.vault.connect(c.stranger).abortClose());
    await c.vault.advanceClose(); await c.vault.abortClose();
    assert.equal(await c.shares[1].totalSupply(), seedAmounts[1]);
    assert.equal(await c.queue.queued(1, c.batchers[1].address), U);
    await seal(c); await c.vault.advanceClose(); await c.token.mint(c.vault.target, 123n);
    await c.vault.connect(c.stranger).advanceClose();
    assert.equal(await c.claim.usdcCredit(c.batchers[1].address), U);
    assert.equal(await c.vault.baseline(), 99999n * U);
    await assert.rejects(c.vault.abortClose()); await backing(c);
  });
  it('keeps failed settlement atomic and permits timeout cancellation', async function () {
    const c = await setup(true); await requestRedeem(c, 1, U); await seal(c); await c.vault.advanceClose();
    await c.token.configure(false, true, ethers.ZeroAddress, '0x');
    await assert.rejects(c.vault.advanceClose());
    assert.equal(await c.shares[1].totalSupply(), seedAmounts[1]);
    assert.equal(await c.claim.usdcCredit(c.batchers[1].address), 0n);
    assert.equal(await c.vault.phase(), 2n);
    await at(Number(await c.vault.closeStartedAt()) + 86400); await c.vault.connect(c.stranger).abortClose();
    await c.token.configure(false, false, ethers.ZeroAddress, '0x');
    await c.vault.connect(c.batchers[1]).cancelRedeem(1);
    await c.vault.connect(c.batchers[1]).claimUnfilledShares(1, c.batchers[1].address); await backing(c);
  });
  it('rejects taxed transfers and reentrancy without consuming claims', async function () {
    const c = await setup(true); await c.token.configure(true, false, ethers.ZeroAddress, '0x');
    await assert.rejects(requestDeposit(c, 0, U)); assert.equal(await c.vault.pendingAssets(), 0n);
    await c.token.configure(false, false, ethers.ZeroAddress, '0x');
    await requestRedeem(c, 1, U); await close(c);
    await c.token.configure(true, false, ethers.ZeroAddress, '0x');
    await assert.rejects(c.vault.connect(c.batchers[1]).claimUSDC(c.batchers[1].address));
    assert.equal(await c.claim.usdcCredit(c.batchers[1].address), U);
    await c.token.configure(false, false, c.vault.target, c.vault.interface.encodeFunctionData('claimUSDC', [c.stranger.address]));
    await c.vault.connect(c.batchers[1]).claimUSDC(c.batchers[1].address);
    assert.equal(await c.token.callbackSucceeded(), false); await backing(c);
  });
  it('rotates assignments next epoch while preserving revoked batcher deliveries', async function () {
    const c = await setup(); await requestDeposit(c, 0, U);
    const next = [c.replacement.address, c.batchers[1].address];
    await assert.rejects(c.vault.connect(c.stranger).setBatcher(c.stranger.address, true));
    await c.vault.setBatcher(c.replacement.address, true); await c.vault.scheduleBatchers(next, next);
    assert.equal(await c.vault.depositBatchers(0), c.batchers[0].address);
    await assert.rejects(c.vault.connect(c.replacement).requestDeposit(0, U, 0n)); await close(c);
    assert.equal(await c.vault.depositBatchers(0), c.replacement.address);
    await c.vault.setBatcher(c.batchers[0].address, false);
    await c.vault.connect(c.batchers[0]).claimDepositShares(0, c.batchers[0].address);
    assert.equal(await c.shares[0].balanceOf(c.batchers[0].address), U);
  });
  it('quarantines terminal donations without mixing old claims into new seed NAV', async function () {
    const c = await setup(true); for (let t = 0; t < 2; t++) await requestRedeem(c, t, seedAmounts[t]);
    await close(c); await c.token.mint(c.vault.target, 7n);
    await at(Number(await c.vault.openedAt()) + WEEK); await assert.rejects(c.vault.beginClose());
    await c.vault.quarantineTerminalSurplus(); assert.equal(await c.vault.terminalReserve(), 7n);
    for (let t = 0; t < 2; t++) await requestDeposit(c, t, seedAmounts[t]); await close(c);
    assert.equal(await c.vault.baseline(), 100000n * U);
    assert.equal(await c.vault.grossActiveAssets(), 100000n * U); await backing(c);
  });
  it('validates decimals, assignments, bounds and delayed two-step governance', async function () {
    const c = await setup(), b = c.batchers.map(x => x.address);
    const six = await ethers.deployContract('SixDecimalTestAsset');
    await assert.rejects(ethers.deployContract('EphirumVault', [six.target, b]));
    await assert.rejects(ethers.deployContract('EphirumVault', [c.token.target, [b[0], b[0]]]));
    for (const [t, a] of [[2, 1n], [0, 0n]]) await assert.rejects(c.vault.connect(c.batchers[0]).requestDeposit(t, a, 0));
    await assert.rejects(c.vault.connect(c.batchers[0]).requestDeposit(0, 1n << 128n, 0));
    await assert.rejects(c.vault.advanceClose());
    await assert.rejects(c.vault.connect(c.stranger).setPaused(true));
    await c.vault.proposeGovernance(c.replacement.address);
    await assert.rejects(c.vault.connect(c.replacement).acceptGovernance());
    await at(Number(await c.vault.governanceReadyAt())); await c.vault.connect(c.replacement).acceptGovernance();
    await assert.rejects(c.vault.setPaused(true)); await c.vault.connect(c.replacement).setPaused(true);
  });
});
module.exports = { setup, requestDeposit, requestRedeem, close, seal, at, backing, events, U, WEEK, YEAR, seedAmounts };
