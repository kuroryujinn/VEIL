const assert = require('node:assert/strict');
require('tsx/cjs');
const { ethers } = require('hardhat');
const { setup, requestDeposit, requestRedeem, at, seal, backing, events, U, WEEK, YEAR } = require('./Vault.cjs');
const { settleEpoch, pilot, order } = require('../../../model/reference.ts');
async function strategies(a = 44000n * U, v = 44000n * U) {
  const c = await setup(true);
  c.book = await ethers.getContractAt('StrategyBook', await c.vault.strategyBook());
  c.receipt = await ethers.deployContract('CoreTestAsset');
  c.aaveMarket = await ethers.deployContract('MockAaveMarket', [c.token.target, c.receipt.target]);
  c.venusMarket = await ethers.deployContract('MockVenusMarket', [c.token.target]);
  c.aave = await ethers.deployContract('AaveV3Adapter', [c.book.target, c.token.target, c.aaveMarket.target, c.receipt.target]);
  c.venus = await ethers.deployContract('VenusCoreAdapter', [c.book.target, c.token.target, c.venusMarket.target]);
  await c.book.queueAdapter(0, c.aave.target, 5000); await c.book.queueAdapter(1, c.venus.target, 5000);
  await at(Number((await c.book.pendingAdapters(1)).readyAt));
  await c.book.activateAdapter(0); await c.book.activateAdapter(1);
  if (a) await c.book.supply(0, a); if (v) await c.book.supply(1, v);
  return c;
}
async function finish(c) {
  const receipts = [];
  for (let i=0; await c.vault.phase() !== 0n; i++) {
    assert.ok(i < 5, 'bounded resumable close');
    receipts.push(await (await c.vault.connect(c.stranger).advanceClose()).wait());
  }
  return receipts;
}
async function closeStrategies(c) { await seal(c); return finish(c); }
async function queueExits(c, a=12000n*U, p=8000n*U) {
  await requestRedeem(c, 0, a); await requestRedeem(c, 1, p);
}

describe('Integrated lending and withdrawal lifecycle', function () {
  this.timeout(120000);
  it('marks receipt positions separately from cash, enforces caps and clears downstream allowances', async function () {
    const c = await strategies();
    assert.equal(await c.vault.grossActiveAssets(),100000n*U);
    assert.equal(await c.vault.idleCash(),12000n*U); assert.equal(await c.book.markedAssets(),88000n*U);
    assert.equal(await c.aave.vault(),c.book.target); assert.equal(await c.book.vault(),c.vault.target);
    await assert.rejects(c.book.supply(0,7000n*U));
    await assert.rejects(c.book.connect(c.stranger).supply(0,U));
    await assert.rejects(c.aave.withdraw(U)); await assert.rejects(c.book.unwind(0,U));
    assert.equal(await c.token.allowance(c.book.target,c.aave.target),0n);
    assert.equal(await c.token.allowance(c.aave.target,c.aaveMarket.target),0n);
    assert.equal(await c.token.allowance(c.venus.target,c.venusMarket.target),0n);
    await backing(c);
  });
  it('uses idle first, then Aave; preserves Venus when Aave funds the remaining exit', async function () {
    const c = await strategies(); await queueExits(c); await seal(c);
    const first = await (await c.vault.advanceClose()).wait();
    const attempt = events(c.vault,first,'UnwindAttempted')[0].args;
    assert.equal(attempt.slot,0n); assert.equal(attempt.requested,8000n*U); assert.equal(attempt.received,8000n*U);
    assert.equal(await c.vault.phase(),3n); assert.equal(await c.vault.unwindCursor(),1n);
    assert.equal(await c.aave.markedAssets(),36000n*U); assert.equal(await c.venus.markedAssets(),44000n*U);
    await assert.rejects(c.book.supply(0,U)); await assert.rejects(c.book.impair(1));
    await finish(c);
    assert.equal(await c.vault.fillFraction(),1000000000n); assert.equal(await c.vault.baseline(),80000n*U);
    assert.equal(await c.claim.totalUSDC(),20000n*U); assert.equal(await c.vault.idleCash(),0n);
    for (let t=0;t<2;t++) await c.vault.connect(c.batchers[t]).claimUSDC(c.batchers[t].address);
    await backing(c);
  });
  it('continues to Venus after Aave withdrawal reverts despite a positive quote', async function () {
    const c = await strategies(); await c.aaveMarket.configureLiquidity(44000n*U,true);
    await queueExits(c); await seal(c); const receipts = await finish(c);
    const attempts = receipts.flatMap(r => events(c.vault,r,'UnwindAttempted')).map(e=>e.args);
    assert.equal(attempts[0].failed,true); assert.equal(attempts[0].received,0n);
    assert.equal(attempts[1].received,8000n*U);
    assert.equal(await c.aave.markedAssets(),44000n*U); assert.equal(await c.venus.markedAssets(),36000n*U);
    assert.equal(await c.claim.totalUSDC(),20000n*U); await backing(c);
  });
  it('commits the exact 12k cash / 20k requested 60% fill when both venues are illiquid', async function () {
    const c = await strategies(); await c.aaveMarket.configureLiquidity(0,false); await c.venusMarket.configureLiquidity(0,false);
    await queueExits(c); await seal(c);
    const snap = await c.vault.frozenClose();
    const expected = settleEpoch({ ledger: { Alpha:{assets:snap.assets[0],shares:snap.supply[0]},Prime:{assets:snap.assets[1],shares:snap.supply[1]} },
      idleCash:12000n*U,unpaidFees:snap.fees,coverage:pilot,redeems:{Alpha:12000n*U,Prime:8000n*U},
      deposits:{Alpha:{amount:0n,minShares:0n},Prime:{amount:0n,minShares:0n}} });
    await finish(c); assert.equal(await c.vault.fillFraction(),600000000n);
    assert.equal(await c.vault.baseline(),expected.nextBaseline);
    for(let t=0;t<2;t++) {
      assert.equal(await c.claim.usdcCredit(c.batchers[t].address),expected.payouts[order[t]]);
      assert.equal(await c.queue.unfilled(t,c.batchers[t].address),expected.unfilled[order[t]]);
      await c.vault.connect(c.batchers[t]).claimUSDC(c.batchers[t].address);
      assert.equal(await c.vault.redeemOutstanding(c.batchers[t].address),true);
      await c.vault.connect(c.batchers[t]).claimUnfilledShares(t,c.batchers[t].address);
    }
    await backing(c);
  });
  it('does not use pending deposit cash for zero-liquidity exits', async function () {
    const c = await strategies(50000n*U,50000n*U);
    await c.aaveMarket.configureLiquidity(0,false); await c.venusMarket.configureLiquidity(0,false);
    await queueExits(c); await requestDeposit(c,0,2000n*U); await closeStrategies(c);
    assert.equal(await c.vault.fillFraction(),0n); assert.equal(await c.claim.totalUSDC(),0n);
    assert.equal(await c.vault.idleCash(),2000n*U); assert.equal(await c.claim.shareCredit(0,c.batchers[0].address),2000n*U);
    assert.equal(await c.queue.unfilled(0,c.batchers[0].address),12000n*U); await backing(c);
  });
  it('accrues Venus before marking, allocates strategy gains and reserves new fees', async function () {
    const c = await strategies(40000n*U,40000n*U);
    await c.aaveMarket.addYield(c.aave.target,2000n*U); await c.venusMarket.addYield(2000n*U);
    await at(Number(await c.vault.lastFinalizedAt())+YEAR); await c.vault.beginClose();
    const snap = await c.vault.frozenClose(); assert.equal(snap.gross,104000n*U);
    assert.ok(snap.newFee > 247n*U && snap.newFee <= 248n*U);
    assert.equal(snap.assets[0] + snap.assets[1] + snap.newFee, 104000n*U);
    assert.ok(await c.venusMarket.accrueCalls()>0n); await finish(c);
    await c.vault.collectFees(snap.newFee,c.gov.address); await backing(c);
  });
  it('blocks stale views, refreshes at close, and leaves refund pulls available', async function () {
    const c = await strategies(); await requestDeposit(c,0,U); await c.vault.connect(c.batchers[0]).cancelDeposit(0);
    const now=(await ethers.provider.getBlock('latest')).timestamp; await at(now+2*86400);
    await ethers.provider.send('evm_mine',[]);
    await assert.rejects(c.vault.grossActiveAssets());
    await c.vault.connect(c.batchers[0]).claimDepositRefund(c.batchers[0].address);
    await closeStrategies(c); assert.equal(await c.vault.baseline(),100000n*U); await backing(c);
  });
  it('requires explicit impairment on an unmarkable venue and recovers written-down value without fees', async function () {
    const c = await strategies(); await c.venusMarket.setReturnCode(7); await requestDeposit(c,0,U);
    await at(Number(await c.vault.openedAt())+WEEK); await assert.rejects(c.vault.beginClose());
    assert.equal(await c.vault.phase(),0n); await c.book.impair(1);
    await assert.rejects(requestDeposit(c,1,U)); await c.vault.beginClose(); await finish(c);
    assert.equal(await c.vault.baseline(),56000n*U); assert.equal(await c.vault.lossCarryforward(),44000n*U);
    assert.equal(await c.vault.trancheAssets(0),16000n*U); assert.equal(await c.vault.trancheAssets(1),40000n*U);
    assert.equal(await c.deposit.refundCredit(c.batchers[0].address),U);
    await c.venusMarket.setReturnCode(0); await c.book.queueRestore(1); await assert.rejects(c.book.restore(1));
    await at(Number(await c.book.restoreReadyAt(1))); await c.book.restore(1); await closeStrategies(c);
    assert.equal(await c.vault.lossCarryforward(),0n); assert.equal(await c.vault.unpaidFees(),0n);
    assert.equal(await c.vault.baseline(),100000n*U); await backing(c);
  });
  it('prevents losing a zero-valued receipt position through adapter replacement', async function () {
    const c = await strategies(); await c.venusMarket.applyLoss(44000n*U);
    const fresh=await ethers.deployContract('VenusCoreAdapter',[c.book.target,c.token.target,c.venusMarket.target]);
    await c.book.queueAdapter(1,fresh.target,5000); await at(Number((await c.book.pendingAdapters(1)).readyAt));
    assert.equal(await c.venus.markedAssets(),0n); assert.ok(await c.venus.receiptBalance()>0n);
    await assert.rejects(c.book.activateAdapter(1)); assert.equal(await c.book.adapters(1),c.venus.target);
  });
  it('rejects early/mismatched/duplicate configurations and out-of-bound allocations', async function () {
    const c=await strategies(0n,0n);
    await assert.rejects(c.book.queueAdapter(0,c.aave.target,5001));
    await assert.rejects(c.book.queueAdapter(1,c.aave.target,5000));
    await c.book.queueAdapter(0,c.aave.target,4000); await assert.rejects(c.book.activateAdapter(0));
    await assert.rejects(c.book.connect(c.stranger).queueAdapter(0,c.aave.target,1));
  });
  it('blocks new deployments on pause/recovery/wind-down while permissionless unwind remains available', async function () {
    const c=await strategies(); await c.vault.setPaused(true); await assert.rejects(c.book.supply(0,U));
    await c.vault.connect(c.stranger).unwindStrategy(0,U); await c.vault.setPaused(false);
    await assert.rejects(c.vault.connect(c.stranger).unwindStrategy(0,U));
    await c.vault.startWindDown();
    await assert.rejects(requestDeposit(c,0,U)); await assert.rejects(c.book.supply(0,U));
    await c.vault.connect(c.stranger).unwindStrategy(0,ethers.MaxUint256);
    await c.vault.connect(c.stranger).unwindStrategy(1,ethers.MaxUint256);
    assert.equal(await c.vault.idleCash(),100000n*U); assert.equal(await c.book.markedAssets(),0n);
    await queueExits(c,60000n*U,40000n*U); await closeStrategies(c);
    assert.equal(await c.vault.baseline(),0n); assert.equal(await c.claim.totalUSDC(),100000n*U); await backing(c);
  });
  it('releases idle book cash even if both adapter withdrawals fail', async function () {
    const c=await strategies(); await c.token.mint(c.book.target,1000n*U);
    await c.aaveMarket.configureLiquidity(44000n*U,true); await c.venusMarket.configureLiquidity(44000n*U,true);
    await queueExits(c); await closeStrategies(c);
    assert.ok(await c.claim.totalUSDC()>12000n*U); assert.equal(await c.token.balanceOf(c.book.target),0n); await backing(c);
  });
  it('aborts only unfunded close phases, retains custody, and can restart after partial unwind', async function () {
    const c=await strategies(); await queueExits(c); await seal(c); await c.vault.advanceClose();
    assert.equal(await c.vault.unwindCursor(),1n); await c.vault.abortClose();
    assert.equal(await c.shares[0].totalSupply(),60000n*U); assert.equal(await c.claim.totalUSDC(),0n);
    await closeStrategies(c); assert.equal(await c.claim.totalUSDC(),20000n*U); await assert.rejects(c.vault.abortClose()); await backing(c);
  });
});

describe('Pancake recovery route integration', function () {
  it('converts only non-NAV holdings into underlying, with timelock, slippage rollback and net accounting',async function(){
    const c=await strategies(0n,0n), input=await ethers.deployContract('CoreTestAsset');
    const router=await ethers.deployContract('MockSwapRouter',[c.token.target]); await router.setOutput(90n*U);
    const route=await ethers.deployContract('PancakeSwapV3Adapter',[c.book.target,router.target,input.target,c.token.target,500]);
    const unsafe=await ethers.deployContract('PancakeSwapV3Adapter',[c.book.target,router.target,c.token.target,input.target,500]);
    await assert.rejects(c.book.queueRecoveryRoute(unsafe.target));
    await c.book.queueRecoveryRoute(route.target); await assert.rejects(c.book.activateRecoveryRoute());
    await at(Number(await c.book.routeReadyAt())); await c.book.activateRecoveryRoute();
    await input.mint(c.book.target,100n*U); await c.book.sync();
    assert.equal(await c.vault.grossActiveAssets(),100000n*U);
    const deadline=(await ethers.provider.getBlock('latest')).timestamp+3600;
    await assert.rejects(c.book.convertRecoveryToken(100n*U,91n*U,deadline));
    assert.equal(await input.balanceOf(c.book.target),100n*U);
    await c.book.convertRecoveryToken(100n*U,90n*U,deadline);
    assert.equal(await c.vault.idleCash(),100090n*U);
    assert.equal(await input.allowance(c.book.target,route.target),0n);
    assert.equal(await input.allowance(route.target,router.target),0n);
    await closeStrategies(c);
    const fees = await c.vault.unpaidFees();
    assert.ok(fees > 0n && fees < 9n*U);
    assert.equal(await c.vault.baseline(),100090n*U - fees); await backing(c);
  });
});
describe('Strategy integration failure regressions', function(){
  it('uses exact finite Venus withdrawals when interest accrues after prices were sealed',async function(){
    const c=await strategies(50000n*U,50000n*U);
    await c.aaveMarket.configureLiquidity(0,false); await queueExits(c,30000n*U,20000n*U); await seal(c);
    await c.venusMarket.queueYield(100n*U); await finish(c);
    assert.equal(await c.claim.totalUSDC(),50000n*U);
    assert.equal(await c.vault.fillFraction(),1000000000n);
    assert.ok(await c.venus.markedAssets()>99n*U); await backing(c);
  });
  it('rolls back a nonzero Venus mint code even after successful accrual',async function(){
    const c=await strategies(); const cash=await c.vault.idleCash();
    await c.venusMarket.setErrorCodes(0,7,0); await assert.rejects(c.book.supply(1,U));
    assert.equal(await c.vault.idleCash(),cash); assert.equal(await c.token.allowance(c.book.target,c.venus.target),0n);
    assert.equal(await c.venus.markedAssets(),44000n*U); await backing(c);
  });
  it('never funds from a false Aave return or a nonzero Venus redeem error code',async function(){
    const c=await strategies(); await c.aaveMarket.setWrongReport(true); await c.venusMarket.setErrorCodes(0,0,8);
    await queueExits(c); await closeStrategies(c);
    assert.equal(await c.claim.totalUSDC(),12000n*U); assert.equal(await c.vault.fillFraction(),600000000n);
    assert.equal(await c.aave.markedAssets(),44000n*U); assert.equal(await c.venus.markedAssets(),44000n*U); await backing(c);
  });
});
describe('Unfunded strategy bootstrap and testnet clock fixture',function(){
  it('allows constructor-equivalent setup only once before any funded intake',async function(){
    const c=await setup();const book=await ethers.getContractAt('StrategyBook',await c.vault.strategyBook());
    const receipt=await ethers.deployContract('CoreTestAsset');
    const pool=await ethers.deployContract('MockAaveMarket',[c.token.target,receipt.target]);
    const aave=await ethers.deployContract('AaveV3Adapter',[book.target,c.token.target,pool.target,receipt.target]);
    await assert.rejects(c.vault.connect(c.stranger).initializeStrategies([aave.target,ethers.ZeroAddress],ethers.ZeroAddress));
    await c.vault.initializeStrategies([aave.target,ethers.ZeroAddress],ethers.ZeroAddress);
    assert.equal(await book.adapters(0),aave.target);assert.equal(await book.initialized(),true);
    await assert.rejects(c.vault.initializeStrategies([aave.target,ethers.ZeroAddress],ethers.ZeroAddress));
    const funded=await setup();await requestDeposit(funded,0,U);
    await assert.rejects(funded.vault.initializeStrategies([ethers.ZeroAddress,ethers.ZeroAddress],ethers.ZeroAddress));
  });
  it('labels the accelerated fixture and preserves the canonical weekly epoch',async function(){
    const c=await setup();
    const fixture=await ethers.deployContract('TestnetEphirumVault',[c.token.target,c.batchers.map(x=>x.address)]);
    assert.equal(await fixture.TESTNET_DEMO(),true);assert.equal(await fixture.epochDuration(),30n);
    assert.equal(await c.vault.epochDuration(),7n*86400n);
  });
});
