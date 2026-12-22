import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { ZamaSDK, memoryStorage } from '@zama-fhe/sdk'
import { node } from '@zama-fhe/sdk/node'
import { bscTestnet as zamaTestnet } from '@zama-fhe/sdk/chains'
import { createConfig } from '@zama-fhe/sdk/viem'
import { createPublicClient, createWalletClient, getAddress, http, parseAbi } from 'viem'
import type { Address, Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { bscTestnet } from 'viem/chains'
import { nextAction } from './plan.ts'
import type { Batch } from './plan.ts'

const manifestUrl = new URL('../../deployments/bscTestnet.zama.json', import.meta.url)
const manifest = JSON.parse(await readFile(process.env.ZAMA_DEPLOYMENT ?? manifestUrl, 'utf8'))
const core = JSON.parse(await readFile(new URL('../../deployments/bscTestnet.core.json', import.meta.url), 'utf8'))
assert.equal(manifest.chainId, bscTestnet.id)
assert.equal(getAddress(manifest.vault), getAddress(core.vault))

const rpc = process.env.BSC_TESTNET_RPC_URL ?? bscTestnet.rpcUrls.default.http[0]
const transport = http(rpc, { timeout: 15_000 })
const publicClient = createPublicClient({ chain: bscTestnet, transport })
assert.equal(await publicClient.getChainId(), bscTestnet.id)
const block = await publicClient.getBlock({ blockTag: 'latest' })
const blockNumber = block.number
const vault = getAddress(manifest.vault)
const router = getAddress(manifest.router)
const coreAbi = parseAbi([
  'function ABI_VERSION() view returns (string)',
  'function openedAt() view returns (uint256)',
  'function epochDuration() view returns (uint256)',
  'function lastMarkedAt() view returns (uint256)',
  'function minMarkInterval() view returns (uint256)',
  'function phase() view returns (uint8)',
  'function epoch() view returns (uint256)',
  'function beginClose()',
  'function advanceClose()',
])
const routerAbi = parseAbi([
  'function vault() view returns (address)',
  'function deposits(uint256) view returns (address)',
  'function redeems(uint256) view returns (address)',
  'function dispatch(bool redeem)',
  'function submit(bool redeem)',
  'function cancelExpired(bool redeem, uint256 id)',
])
const batcherAbi = parseAbi([
  'function intake() view returns (uint256)',
  'function pending() view returns (uint256)',
  'function lastDispatchEpoch() view returns (uint256)',
  'function batches(uint256) view returns (uint8 stage, bytes32 total, bytes32 unwrapRequest, uint64 inputUnits, uint64 cashUnits, uint64 shareUnits, uint64 cashRate, uint64 shareRate, uint256 submittedEpoch, uint256 deadline, uint256 cashDust, uint256 shareDust)',
  'function proveUnwrap(uint256 id, uint64 amount, bytes proof)',
  'function settle(uint256 id)',
])

assert.equal(getAddress(await publicClient.readContract({ address: router, abi: routerAbi, functionName: 'vault', blockNumber })), vault)
const [phase, epoch, openedAt, duration, lastMarkedAt, interval, version] = await Promise.all([
  publicClient.readContract({ address: vault, abi: coreAbi, functionName: 'phase', blockNumber }),
  publicClient.readContract({ address: vault, abi: coreAbi, functionName: 'epoch', blockNumber }),
  publicClient.readContract({ address: vault, abi: coreAbi, functionName: 'openedAt', blockNumber }),
  publicClient.readContract({ address: vault, abi: coreAbi, functionName: 'epochDuration', blockNumber }),
  publicClient.readContract({ address: vault, abi: coreAbi, functionName: 'lastMarkedAt', blockNumber }),
  publicClient.readContract({ address: vault, abi: coreAbi, functionName: 'minMarkInterval', blockNumber }),
  publicClient.readContract({ address: vault, abi: coreAbi, functionName: 'ABI_VERSION', blockNumber }),
])
assert.equal(version, core.abiVersion)
assert.equal(version, manifest.abiVersion)

async function readBatch(address: Address): Promise<Batch> {
  const [intake, pending, dispatchedIn] = await Promise.all([
    publicClient.readContract({ address, abi: batcherAbi, functionName: 'intake', blockNumber }),
    publicClient.readContract({ address, abi: batcherAbi, functionName: 'pending', blockNumber }),
    publicClient.readContract({ address, abi: batcherAbi, functionName: 'lastDispatchEpoch', blockNumber }),
  ])
  const id = intake - 1n
  const [stage, , unwrapRequest, , , , , , submittedIn, deadline] =
    await publicClient.readContract({ address, abi: batcherAbi, functionName: 'batches', args: [id], blockNumber })
  return { address, id, stage, pending, dispatchedIn, submittedIn, deadline, unwrapRequest }
}

const directions = await Promise.all((['deposits', 'redeems'] as const).map(async functionName => {
  const [alpha, prime] = await Promise.all([0n, 1n].map(tranche =>
    publicClient.readContract({ address: router, abi: routerAbi, functionName, args: [tranche], blockNumber }),
  ))
  return [await readBatch(alpha), await readBatch(prime)] as const
}))

const action = nextAction({
  phase, epoch, timestamp: block.timestamp, dispatchAt: openedAt + duration, markAt: lastMarkedAt + interval, directions,
})
console.log(action?.kind ?? 'Waiting for the next batch or mark')
if (action && process.argv.includes('--send')) {
  const key = process.env.ZAMA_KEEPER_TESTNET_KEY as Hex | undefined
  assert.ok(key && /^0x[0-9a-fA-F]{64}$/.test(key), 'Set ZAMA_KEEPER_TESTNET_KEY locally')
  const account = privateKeyToAccount(key)
  const wallet = createWalletClient({ chain: bscTestnet, transport, account })
  let hash: Hex

  if (action.kind === 'prove') {
    const sdk = new ZamaSDK(createConfig({
      chains: [{ ...zamaTestnet, network: rpc }],
      publicClient,
      walletClient: wallet,
      relayers: { [bscTestnet.id]: node() },
      storage: memoryStorage,
    }))
    const requestId = action.batch.unwrapRequest
    const result = await sdk.decryption.decryptPublicValues([requestId], { timeout: 30_000 })
    const amount = result.clearValues[requestId]
    assert.equal(typeof amount, 'bigint')
    const { request } = await publicClient.simulateContract({
      account, address: action.batch.address, abi: batcherAbi, functionName: 'proveUnwrap',
      args: [action.batch.id, amount as bigint, result.decryptionProof],
    })
    hash = await wallet.writeContract(request)
  } else if (action.kind === 'settle') {
    const { request } = await publicClient.simulateContract({
      account, address: action.batch.address, abi: batcherAbi, functionName: 'settle', args: [action.batch.id],
    })
    hash = await wallet.writeContract(request)
  } else if (action.kind === 'cancelExpired') {
    const { request } = await publicClient.simulateContract({
      account, address: router, abi: routerAbi, functionName: 'cancelExpired', args: [action.redeem, action.id],
    })
    hash = await wallet.writeContract(request)
  } else if (action.kind === 'dispatch' || action.kind === 'submit') {
    const { request } = await publicClient.simulateContract({
      account, address: router, abi: routerAbi, functionName: action.kind, args: [action.redeem],
    })
    hash = await wallet.writeContract(request)
  } else {
    const { request } = await publicClient.simulateContract({
      account, address: vault, abi: coreAbi, functionName: action.kind,
    })
    hash = await wallet.writeContract(request)
  }
  const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 120_000 })
  assert.equal(receipt.status, 'success')
  console.log(`Confirmed ${hash}`)
}
