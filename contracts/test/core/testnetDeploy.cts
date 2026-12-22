/** Real BSC testnet deployment and mock-yield E2E. Rejects every chain except 97. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { Wallet, NonceManager, JsonRpcProvider, FetchRequest, ContractFactory, Contract, parseEther, formatEther, keccak256 } = require('ethers');
const root = path.resolve(__dirname, '../../..');
const contractsRoot = path.join(root, 'contracts');
const artifactFiles = {
  CoreTestAsset:'test/core/Adversarial.sol', TestnetEphirumVault:'test/core/TestnetEphirumVault.sol',
  AggregateBatcher:'test/core/AggregateBatcher.sol', StrategyBook:'src/adapters/StrategyBook.sol',
  MockAaveMarket:'test/core/StrategyMarkets.sol', MockVenusMarket:'test/core/StrategyMarkets.sol', MockSwapRouter:'test/core/StrategyMarkets.sol',
  AaveV3Adapter:'src/adapters/AaveV3Adapter.sol', VenusCoreAdapter:'src/adapters/VenusCoreAdapter.sol', PancakeSwapV3Adapter:'src/adapters/PancakeSwapV3Adapter.sol',
};
function artifact(name) { return JSON.parse(fs.readFileSync(path.join(contractsRoot,'artifacts',artifactFiles[name],name+'.json'),'utf8')); }
const journalPath = path.join(contractsRoot,'cache','testnet-run.json');
const manifestPath = path.join(root,'deployments','bscTestnet.core.json');
function writeJSON(file,data) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file+'.tmp',JSON.stringify(data,(_,v)=>typeof v==='bigint'?v.toString():v,2)+'\n',{mode:0o600});
  fs.renameSync(file+'.tmp',file);
}
async function main() {
  const keyFile = path.join(contractsRoot,'.env.testnet');
  const key = process.env.TESTNET_PRIVATE_KEY || fs.readFileSync(keyFile,'utf8').match(/^TESTNET_PRIVATE_KEY=(0x[0-9a-fA-F]{64})$/m)?.[1];
  if (!/^0x[0-9a-fA-F]{64}$/.test(key || '')) throw Error('Configure the local testnet-only signer; never paste its key in chat');
  const url = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-dataseed.bnbchain.org';
  const request=new FetchRequest(url); request.timeout=30000;
  request.getUrlFunc=FetchRequest.createGetUrlFunc({agent:new (require('node:https').Agent)({family:4})});
  const provider = new JsonRpcProvider(request,97,{staticNetwork:true,batchMaxCount:1,pollingInterval:1000});
  const chainId = BigInt(await provider.send('eth_chainId',[]));
  if (chainId !== 97n) throw Error('Chain 97 required; no transaction was sent');
  const wallet = new Wallet(key,provider);
  const gasPrice = BigInt(await provider.send('eth_gasPrice',[]));
  if (gasPrice > parseEther('0.000000005')) throw Error('Gas price exceeds this demo budget');
  class TestnetSigner extends NonceManager {
    async sendTransaction(tx) { return super.sendTransaction({...tx,chainId:97,gasPrice}); }
  }
  const signer = new TestnetSigner(wallet);
  const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const journal=fs.existsSync(journalPath)?JSON.parse(fs.readFileSync(journalPath,'utf8')):
    {chainId:97,deployer:wallet.address,sourceCommit,steps:{},contracts:{}};
  if(journal.chainId!==97 || journal.deployer!==wallet.address || journal.sourceCommit!==sourceCommit) throw Error('Existing deployment journal has a different signer/source; preserved for review');
  // Check the actual constructor payload size before spending gas.
  const va=artifact('TestnetEphirumVault');
  const trial=await new ContractFactory(va.abi,va.bytecode,signer).getDeployTransaction(wallet.address,[wallet.address,wallet.address]);
  assert.ok((trial.data.length-2)/2<=49152,'testnet vault initcode limit');
  assert.ok((va.deployedBytecode.length-2)/2<=24576,'testnet vault runtime limit');
  console.log(JSON.stringify({network:'BSC testnet',chainId:97,deployer:wallet.address,balanceTestBNB:formatEther(await provider.getBalance(wallet.address)),mockYield:true,sourceCommit}));
  if(process.argv.includes('--preflight')) { provider.destroy(); return; }
  async function step(name,send) {
    let record=journal.steps[name], receipt;
    if(record) receipt=await provider.getTransactionReceipt(record.hash);
    else {
      const tx=await send();record=journal.steps[name]={hash:tx.hash};writeJSON(journalPath,journal);
      console.log(name+' '+tx.hash);
    }
    if(!receipt || await receipt.confirmations()<2) receipt=await provider.waitForTransaction(record.hash,2,180000);
    if(!receipt || receipt.status!==1) throw Error('Testnet step failed or is pending: '+name);
    const block=await provider.getBlock(receipt.blockNumber);
    assert.equal(block.hash,receipt.blockHash,'receipt block must remain canonical');
    record.blockNumber=receipt.blockNumber;record.blockHash=receipt.blockHash;record.gasUsed=receipt.gasUsed.toString();
    record.feeWei=receipt.fee.toString();record.timestamp=block.timestamp;
    if(receipt.contractAddress)record.contractAddress=receipt.contractAddress;
    writeJSON(journalPath,journal);return receipt;
  }
  async function deploy(label,name,args) {
    const a=artifact(name),factory=new ContractFactory(a.abi,a.bytecode,signer);
    const request=await factory.getDeployTransaction(...args);
    const receipt=await step('deploy/'+label,()=>signer.sendTransaction(request));
    const address=receipt.contractAddress;
    if(!address || await provider.getCode(address)==='0x')throw Error('Missing deployed code for '+label);
    journal.contracts[label]={address,contractName:name,transactionHash:receipt.hash};writeJSON(journalPath,journal);
    return new Contract(address,a.abi,signer);
  }
  const asset=await deploy('mockUSDC','CoreTestAsset',[]);
  const alphaBatcher=await deploy('alphaBatcher','AggregateBatcher',[asset.target,0]);
  const primeBatcher=await deploy('primeBatcher','AggregateBatcher',[asset.target,1]);
  const vault=await deploy('vault','TestnetEphirumVault',[asset.target,[alphaBatcher.target,primeBatcher.target]]);
  const book=new Contract(await vault.strategyBook(),artifact('StrategyBook').abi,signer);
  const aToken=await deploy('mockAToken','CoreTestAsset',[]);
  const aaveMarket=await deploy('mockAaveMarket','MockAaveMarket',[asset.target,aToken.target]);
  const venusMarket=await deploy('mockVenusMarket','MockVenusMarket',[asset.target]);
  const aave=await deploy('aaveAdapter','AaveV3Adapter',[book.target,asset.target,aaveMarket.target,aToken.target]);
  const venus=await deploy('venusAdapter','VenusCoreAdapter',[book.target,asset.target,venusMarket.target]);
  const reward=await deploy('mockConversionInput','CoreTestAsset',[]);
  const router=await deploy('mockPancakeRouter','MockSwapRouter',[asset.target]);
  const pancake=await deploy('pancakeAdapter','PancakeSwapV3Adapter',[book.target,router.target,reward.target,asset.target,500]);
  await step('bootstrap',()=>vault.initializeStrategies([aave.target,venus.target],pancake.target));
  await step('bind-alpha',()=>alphaBatcher.bind(vault.target));await step('bind-prime',()=>primeBatcher.bind(vault.target));
  const U=10n**18n;
  await step('mint-underlying',()=>asset.mint(wallet.address,100000n*U));
  await step('approve-alpha',()=>asset.approve(alphaBatcher.target,60000n*U));
  await step('deposit-alpha',()=>alphaBatcher.deposit(60000n*U,60000n*U));
  await step('approve-prime',()=>asset.approve(primeBatcher.target,40000n*U));
  await step('deposit-prime',()=>primeBatcher.deposit(40000n*U,40000n*U));
  async function close(label) {
    if(!journal.steps[label+'/seal']) {
      const epochCutoff=Number(await vault.openedAt())+Number(await vault.epochDuration());
      const nextMark=Number(await vault.lastMarkedAt())+Number(await vault.minMarkInterval());
      const ready=Math.max(epochCutoff,nextMark);
      while((await provider.getBlock('latest')).timestamp<ready) {
        console.log('Waiting for '+label+' epoch cutoff and NAV mark on chain 97');
        await new Promise(r=>setTimeout(r,4000));
      }
    }
    await step(label+'/seal',()=>vault.beginClose());
    for(let i=0;i<5;i++) {
      const n=label+'/advance-'+i;
      if(journal.steps[n]) {await step(n,()=>vault.advanceClose());continue;}
      if(await vault.phase()===0n)break;
      await step(n,()=>vault.advanceClose());
    }
    assert.equal(await vault.phase(),0n,'close finalized');
  }
  await close('seed-close');
  await step('pull-alpha-shares',()=>alphaBatcher.pullShares());await step('pull-prime-shares',()=>primeBatcher.pullShares());
  await step('supply-aave',()=>book.supply(0,40000n*U));await step('supply-venus',()=>book.supply(1,40000n*U));
  await step('inject-mock-aave-yield',()=>aaveMarket.addYield(aave.target,2000n*U));
  await step('inject-mock-venus-yield',()=>venusMarket.addYield(2000n*U));
  await step('mint-mock-conversion-input',()=>reward.mint(book.target,100n*U));
  await step('set-mock-conversion-output',()=>router.setOutput(90n*U));
  await step('mock-pancake-conversion',async()=>book.convertRecoveryToken(100n*U,90n*U,(await provider.getBlock('latest')).timestamp+3600));
  await step('redeem-alpha',()=>alphaBatcher.redeem(12000n*U));await step('redeem-prime',()=>primeBatcher.redeem(8000n*U));
  await close('yield-exit-close');
  const claim=new Contract(await vault.claimEscrow(),['function usdcCredit(address) view returns(uint256)','function totalUSDC() view returns(uint256)'],signer);
  if(!journal.payouts) {
    journal.payouts=[(await claim.usdcCredit(alphaBatcher.target)).toString(),(await claim.usdcCredit(primeBatcher.target)).toString()];
    writeJSON(journalPath,journal);
  }
  const payouts=journal.payouts;
  await step('claim-alpha-cash',()=>alphaBatcher.pullUSDC(wallet.address));await step('claim-prime-cash',()=>primeBatcher.pullUSDC(wallet.address));
  await book.sync.staticCall();
  assert.equal(await vault.fillFraction(),1000000000n,'fully funded common fill');
  const fees=await vault.unpaidFees();
  assert.ok(fees>0n && fees<=409n*U,'hurdle fee on excess mock gains only');
  assert.equal(await claim.totalUSDC(),0n,'claims consumed');
  assert.ok(await asset.balanceOf(wallet.address)>20000n*U,'mock proceeds returned to deployer');
  assert.equal(await vault.pendingAssets(),0n);
  const shareAddresses=[await vault.shares(0),await vault.shares(1)];
  assert.equal(await vault.asset(),asset.target); assert.equal(await vault.governance(),wallet.address);
  assert.equal(await book.vault(),vault.target); assert.equal(await book.asset(),asset.target);
  assert.equal(await book.adapters(0),aave.target); assert.equal(await book.adapters(1),venus.target);
  assert.equal(await aave.vault(),book.target); assert.equal(await venus.vault(),book.target);
  assert.equal(await aave.pool(),aaveMarket.target); assert.equal(await venus.vToken(),venusMarket.target);
  for(let t=0;t<2;t++) {
    const share=new Contract(shareAddresses[t],['function vault() view returns(address)','function decimals() view returns(uint8)','function totalSupply() view returns(uint256)'],signer);
    assert.equal(await share.vault(),vault.target); assert.equal(await share.decimals(),18n);
    assert.equal(await share.totalSupply(),(t===0?48000n:32000n)*U);
  }
  for(const address of [await vault.depositEscrow(),await vault.queuedShareEscrow(),await vault.claimEscrow()]) {
    assert.equal(await new Contract(address,['function vault() view returns(address)'],signer).vault(),vault.target);
  }
  const paid=await asset.balanceOf(wallet.address);
  assert.equal(paid,payouts.reduce((s,p)=>s+BigInt(p),0n));
  assert.equal((await vault.baseline())+paid+(await vault.unpaidFees()),104090n*U,'exact conservation');
  await assert.rejects(alphaBatcher.pullUSDC.staticCall(wallet.address));
  await assert.rejects(primeBatcher.pullUSDC.staticCall(wallet.address));

  const contractAddresses={vault:vault.target,strategyBook:book.target,asset:asset.target,shares:shareAddresses,
    escrows:{deposit:await vault.depositEscrow(),queuedShares:await vault.queuedShareEscrow(),claims:await vault.claimEscrow()},
    adapters:{aave:aave.target,venus:venus.target,pancakeRecovery:pancake.target},batchers:{Alpha:alphaBatcher.target,Prime:primeBatcher.target},
    mocks:{aaveMarket:aaveMarket.target,aToken:aToken.target,venusMarket:venusMarket.target,pancakeRouter:router.target,conversionInput:reward.target}};
  async function inspect(address){const code=await provider.getCode(address);assert.notEqual(code,'0x');return {address,codeHash:keccak256(code)};}
  const code=[];for(const address of [vault.target,book.target,asset.target,...shareAddresses,...Object.values(contractAddresses.escrows),...Object.values(contractAddresses.adapters)])code.push(await inspect(address));
  const final=await provider.getBlock('latest');
  const manifest={chainId:97,network:'BSC testnet',mockAsset:true,mockMarkets:true,mockYield:true,testOnly:true,
    contractName:'TestnetEphirumVault',canonicalBase:'EphirumVault',epochDurationSeconds:Number(await vault.epochDuration()),
    canonicalEpochDurationSeconds:Number(await vault.EPOCH_DURATION()),deployer:wallet.address,assetDecimals:Number(await asset.decimals()),
    abiVersion:await vault.ABI_VERSION(),sourceCommit,compiler:'0.8.34',viaIR:true,...contractAddresses,
    verification:{blockNumber:final.number,blockHash:final.hash,code,payoutsObservedBeforeClaims:payouts.map(String),
      finalMockUnderlyingBalance:(await asset.balanceOf(wallet.address)).toString(),baseline:(await vault.baseline()).toString(),
      unpaidFees:(await vault.unpaidFees()).toString(),epoch:(await vault.epoch()).toString(),fillFraction:(await vault.fillFraction()).toString()},
    receipts:journal.steps};
  // Do not publish an artifact until every read-back and funded pull succeeds.
  writeJSON(manifestPath,manifest);
  console.log(JSON.stringify({status:'verified',chainId:97,vault:vault.target,manifest:manifestPath,sourceCommit,
    mockYieldInjected:'4000',mockConversionProceeds:'90',performanceFee:formatEther(fees),paidMockUSDC:formatEther(await asset.balanceOf(wallet.address))}));
  provider.destroy();
}
main().catch(e=>{console.error('Testnet deployment stopped:',e.shortMessage||e.code||e.message);process.exitCode=1});
