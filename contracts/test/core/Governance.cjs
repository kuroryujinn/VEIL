const assert=require('node:assert/strict');
const {ethers}=require('hardhat');
const {setup,at}=require('./Vault.cjs');
describe('Timelocked governance handoff',function(){
  it('hands ownership to OpenZeppelin TimelockController and enforces scheduled operations',async function(){
    const c=await setup();const lock=await ethers.deployContract('CoreTimelock',[c.gov.address,c.gov.address]);
    await c.vault.proposeGovernance(lock.target);
    const salt=ethers.id('accept-governance');const accept=c.vault.interface.encodeFunctionData('acceptGovernance');
    await lock.schedule(c.vault.target,0,accept,ethers.ZeroHash,salt,2*86400);
    await assert.rejects(lock.execute(c.vault.target,0,accept,ethers.ZeroHash,salt));
    await at(Number(await c.vault.governanceReadyAt())+2);await lock.execute(c.vault.target,0,accept,ethers.ZeroHash,salt);
    assert.equal(await c.vault.governance(),lock.target);await assert.rejects(c.vault.setPaused(true));
    const pause=c.vault.interface.encodeFunctionData('setPaused',[true]);const salt2=ethers.id('pause-intake');
    await lock.schedule(c.vault.target,0,pause,ethers.ZeroHash,salt2,2*86400);
    await assert.rejects(lock.connect(c.stranger).execute(c.vault.target,0,pause,ethers.ZeroHash,salt2));
    const id=await lock.hashOperation(c.vault.target,0,pause,ethers.ZeroHash,salt2);
    await at(Number(await lock.getTimestamp(id)));await lock.execute(c.vault.target,0,pause,ethers.ZeroHash,salt2);
    assert.equal(await c.vault.paused(),true);
  });
});
