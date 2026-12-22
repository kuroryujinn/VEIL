import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { ZamaSDK, decodeUnwrapFinalized, memoryStorage } from '@zama-fhe/sdk'
import { node } from '@zama-fhe/sdk/node'
import { createConfig } from '@zama-fhe/sdk/viem'
import { createPublicClient, createWalletClient, http, isHex, keccak256, parseAbi, size } from 'viem'
import { bscTestnet } from 'viem/chains'
import { confidentialUsdcMock, rpcUrl, tokenAbi, usdcMock, zamaBscTestnet } from '../src/bsc-testnet.mjs'

const rpc = process.env.BSC_TESTNET_RPC_URL ?? rpcUrl
const client = createPublicClient({ chain: bscTestnet, transport: http(rpc, { timeout: 10_000 }) })
const { registryAddress, tokenListUrl, relayerUrl } = zamaBscTestnet
const sameAddress = (a, b) => a.toLowerCase() === b.toLowerCase()

assert.equal(zamaBscTestnet.id, 97)
assert.equal(await client.getChainId(), zamaBscTestnet.id)
const blockNumber = await client.getBlockNumber()
const core = JSON.parse(await readFile(new URL('../../../deployments/bscTestnet.core.json', import.meta.url), 'utf8'))
const coreAbi = parseAbi([
  'function asset() view returns (address)',
  'function shares(uint256) view returns (address)',
  'function ABI_VERSION() view returns (string)',
  'function minMarkInterval() view returns (uint256)',
])
assert.equal(core.chainId, zamaBscTestnet.id)
const coreCode = await client.getCode({ address: core.vault, blockNumber })
assert.ok(coreCode)
assert.equal(keccak256(coreCode), core.verification.code.find(item => sameAddress(item.address, core.vault)).codeHash)
const [coreAsset, alpha, prime, coreVersion, markInterval] = await Promise.all([
  client.readContract({ address: core.vault, abi: coreAbi, functionName: 'asset', blockNumber }),
  client.readContract({ address: core.vault, abi: coreAbi, functionName: 'shares', args: [0n], blockNumber }),
  client.readContract({ address: core.vault, abi: coreAbi, functionName: 'shares', args: [1n], blockNumber }),
  client.readContract({ address: core.vault, abi: coreAbi, functionName: 'ABI_VERSION', blockNumber }),
  client.readContract({ address: core.vault, abi: coreAbi, functionName: 'minMarkInterval', blockNumber }),
])
assert.ok(sameAddress(coreAsset, core.asset))
assert.ok(sameAddress(alpha, core.shares[0]) && sameAddress(prime, core.shares[1]))
assert.equal(coreVersion, core.abiVersion)
const coreDecimals = await client.readContract({ address: coreAsset, abi: tokenAbi, functionName: 'decimals', blockNumber })
assert.equal(coreDecimals, core.assetDecimals)
console.log(`Ephirum core ${core.vault} matches its manifest. Asset ${coreAsset}, ${coreDecimals} decimals, mark interval ${markInterval}s.`)

const contracts = {
  USDCMock: usdcMock,
  cUSDCMock: confidentialUsdcMock,
  registry: registryAddress,
  acl: zamaBscTestnet.aclContractAddress,
  kms: zamaBscTestnet.kmsContractAddress,
  inputVerifier: zamaBscTestnet.inputVerifierContractAddress,
}
for (const [name, address] of Object.entries(contracts)) {
  const code = await client.getCode({ address, blockNumber })
  assert.ok(code && size(code) > 0, `No bytecode for ${name} at ${address}`)
}

const [registered, underlying, usdcDecimals, wrapperDecimals, rate, tokenListResponse, keyResponse] =
  await Promise.all([
    client.readContract({
      address: registryAddress,
      abi: parseAbi(['function isConfidentialTokenValid(address) view returns (bool)']),
      functionName: 'isConfidentialTokenValid',
      args: [confidentialUsdcMock],
      blockNumber,
    }),
    ...[
      [confidentialUsdcMock, 'underlying'],
      [usdcMock, 'decimals'],
      [confidentialUsdcMock, 'decimals'],
      [confidentialUsdcMock, 'rate'],
    ].map(([address, functionName]) =>
      client.readContract({ address, abi: tokenAbi, functionName, blockNumber }),
    ),
    fetch(tokenListUrl, { signal: AbortSignal.timeout(10_000) }),
    fetch(new URL('/v2/keyurl', relayerUrl), { signal: AbortSignal.timeout(10_000) }),
  ])

assert.equal(registered, true)
assert.ok(sameAddress(underlying, usdcMock), 'Wrapper underlying differs from USDCMock')
assert.equal(usdcDecimals, 6)
assert.equal(wrapperDecimals, 6)
assert.equal(rate, 1n)
assert.ok(tokenListResponse.ok, `Zama token list returned HTTP ${tokenListResponse.status}`)
const { tokens } = await tokenListResponse.json()
assert.ok(tokens.some((token) =>
  token.chainId === 97 &&
  token.decimals === wrapperDecimals &&
  sameAddress(token.address, confidentialUsdcMock) &&
  token.extensions?.underlying &&
  sameAddress(token.extensions.underlying, usdcMock),
), 'Mock pair differs from the Zama token list')
assert.ok(keyResponse.ok, `Unauthenticated relayer key request returned HTTP ${keyResponse.status}`)
const keys = await keyResponse.json()
assert.equal(keys.status, 'succeeded')
assert.ok(keys.response?.fheKeyInfo?.length && keys.response?.crs, 'Relayer key metadata incomplete')

console.log(`BSC Testnet ${zamaBscTestnet.id}, checked at block ${blockNumber}`)
console.log(`Registry ${registryAddress} recognizes the mock wrapper`)
console.log(`USDCMock  ${usdcMock} (${usdcDecimals} decimals)`)
console.log(`cUSDCMock ${confidentialUsdcMock} (${wrapperDecimals} decimals, rate ${rate})`)
console.log(`Zama mock backing matches Ephirum core asset: ${sameAddress(underlying, coreAsset)}`)
console.log(`Relayer key metadata accessible without an API key at ${relayerUrl}`)

const unwrapTransaction = process.argv[2]
if (unwrapTransaction === undefined) {
  console.log('Public decryption requires a successful finalized cUSDCMock unwrap transaction hash.')
} else {
  assert.ok(isHex(unwrapTransaction, { strict: true }) && size(unwrapTransaction) === 32, 'Invalid transaction hash')
  const receipt = await client.getTransactionReceipt({ hash: unwrapTransaction })
  assert.equal(receipt.status, 'success')
  const finalizedBlock = await client.getBlock({ blockTag: 'finalized' })
  assert.ok(receipt.blockNumber <= finalizedBlock.number, 'Unwrap transaction is awaiting chain finality')
  const unwrap = receipt.logs
    .filter((log) => sameAddress(log.address, confidentialUsdcMock))
    .map(decodeUnwrapFinalized)
    .find(Boolean)
  assert.ok(unwrap, 'No completed unwrap event from the official wrapper in that receipt')

  const sdk = new ZamaSDK(createConfig({
    chains: [{ ...zamaBscTestnet, network: rpc }],
    publicClient: client,
    walletClient: createWalletClient({ chain: bscTestnet, transport: http(rpc) }),
    relayers: { [zamaBscTestnet.id]: node() },
    storage: memoryStorage,
  }))
  const result = await sdk.decryption.decryptPublicValues([unwrap.encryptedAmount], { timeout: 30_000 })
  assert.equal(result.clearValues[unwrap.encryptedAmount], unwrap.cleartextAmount)
  assert.ok(size(result.decryptionProof) > 0, 'Relayer returned an empty decryption proof')
  console.log(`Public decryption matched finalized unwrap ${unwrapTransaction}`)
}
