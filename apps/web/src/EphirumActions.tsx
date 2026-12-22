import { useQuery } from '@tanstack/react-query'
import { useConfidentialBalance, useEncrypt } from '@zama-fhe/react-sdk'
import { useState } from 'react'
import { encodeFunctionData, formatUnits, getAddress, parseAbi, parseEventLogs, parseUnits } from 'viem'
import type { Address, PublicClient } from 'viem'
import { useConnect, useConnection, useSwitchChain, useWalletClient } from 'wagmi'
import { bscTestnet } from 'wagmi/chains'
import core from '../../../deployments/bscTestnet.core.json'

const vaultAbi = parseAbi([
  'function asset() view returns (address)',
  'function shares(uint256 tranche) view returns (address)',
  'function ABI_VERSION() view returns (string)',
])
const routerAbi = parseAbi([
  'function vault() view returns (address)',
  'function deposits(uint256 tranche) view returns (address)',
  'function redeems(uint256 tranche) view returns (address)',
  'function join(bool redeem, bytes32[2] amounts, bytes proof)',
  'function claim(bool redeem, uint256 id)',
  'function cancelExpired(bool redeem, uint256 id)',
  'event Joined(bool indexed redeem, uint256 indexed batch)',
])
const tokenAbi = parseAbi([
  'function underlying() view returns (address)',
  'function rate() view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function setOperator(address operator, uint48 until)',
  'function isOperator(address holder, address spender) view returns (bool)',
])
const batcherAbi = parseAbi([
  'function cash() view returns (address)',
  'function share() view returns (address)',
])

async function readDeployment(client: PublicClient) {
  const response = await fetch('/bscTestnet.zama.json')
  if (response.status === 404 || !response.headers.get('content-type')?.includes('json')) return null
  if (!response.ok) throw new Error('Could not load the confidential deployment')
  const manifest = await response.json()
  if (manifest.chainId !== 97 || await client.getChainId() !== 97 || manifest.abiVersion !== core.abiVersion) {
    throw new Error('Manifest network or ABI version mismatch')
  }
  const vault = getAddress(core.vault)
  const router = getAddress(manifest.router)
  if (getAddress(manifest.vault) !== vault) throw new Error('Manifest vault mismatch')
  const [target, asset, version, alpha, prime] = await Promise.all([
    client.readContract({ address: router, abi: routerAbi, functionName: 'vault' }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'asset' }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'ABI_VERSION' }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'shares', args: [0n] }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'shares', args: [1n] }),
  ])
  if (target !== vault || asset !== core.asset || version !== core.abiVersion || alpha !== core.shares[0] || prime !== core.shares[1]) {
    throw new Error('Core vault bindings differ from the manifest')
  }
  const pairs = await Promise.all((['deposits', 'redeems'] as const).map(async functionName => {
    const [a, p] = await Promise.all([0n, 1n].map(tranche =>
      client.readContract({ address: router, abi: routerAbi, functionName, args: [tranche] }),
    ))
    return [a, p] as const
  }))
  const cash = getAddress(manifest.wrappers.cash)
  const shares = [getAddress(manifest.wrappers.shares[0]), getAddress(manifest.wrappers.shares[1])] as const
  for (const [wrapper, expected] of [[cash, asset], [shares[0], alpha], [shares[1], prime]] as const) {
    const [underlying, rate] = await Promise.all([
      client.readContract({ address: wrapper, abi: tokenAbi, functionName: 'underlying' }),
      client.readContract({ address: wrapper, abi: tokenAbi, functionName: 'rate' }),
    ])
    if (underlying !== expected || rate !== 10n ** 12n) throw new Error('Wrapper backing mismatch')
  }
  for (const pair of pairs) {
    for (const [tranche, address] of pair.entries()) {
      const [batchCash, batchShare] = await Promise.all([
        client.readContract({ address, abi: batcherAbi, functionName: 'cash' }),
        client.readContract({ address, abi: batcherAbi, functionName: 'share' }),
      ])
      if (batchCash !== cash || batchShare !== shares[tranche]) throw new Error('Batcher wrapper mismatch')
    }
  }
  return { router, asset, cash, shares, pairs }
}

export function EphirumActions({ client }: { client: PublicClient }) {
  const deployment = useQuery({ queryKey: ['ephirum-deployment'], queryFn: () => readDeployment(client), retry: false })
  const connection = useConnection()
  if (deployment.isPending) return <p role="status">Checking the confidential deployment…</p>
  if (deployment.isError) return <p role="alert">The confidential deployment failed verification.</p>
  if (!deployment.data) return <p>Wallet actions will open when the verified Ephirum deployment is published.</p>
  return <WalletActions key={connection.address} client={client} deployment={deployment.data} />
}

type Deployment = NonNullable<Awaited<ReturnType<typeof readDeployment>>>

function WalletActions({ client, deployment }: { client: PublicClient; deployment: Deployment }) {
  const connection = useConnection()
  const connect = useConnect()
  const switchChain = useSwitchChain()
  const wallet = useWalletClient({ chainId: bscTestnet.id }).data
  const encrypt = useEncrypt()
  const [amount, setAmount] = useState('')
  const [tranche, setTranche] = useState(0)
  const [redeem, setRedeem] = useState(false)
  const [batchId, setBatchId] = useState('')
  const [status, setStatus] = useState('')
  const [working, setWorking] = useState(false)
  const owner = connection.address
  const cash = useConfidentialBalance({ address: deployment.cash, account: owner }, { enabled: false, retry: false })
  const alpha = useConfidentialBalance({ address: deployment.shares[0], account: owner }, { enabled: false, retry: false })
  const prime = useConfidentialBalance({ address: deployment.shares[1], account: owner }, { enabled: false, retry: false })
  const [balances, setBalances] = useState<bigint[]>()

  if (!owner) return connect.connectors.map(connector =>
    <button key={connector.uid} onClick={() => connect.mutate({ connector })}>Connect {connector.name}</button>,
  )
  if (connection.chainId !== 97) return <button onClick={() => switchChain.mutate({ chainId: 97 })}>Switch to BSC Testnet</button>

  async function run(operation: () => Promise<void>) {
    setWorking(true)
    setStatus('Waiting for wallet confirmation…')
    try {
      await operation()
    } catch {
      setStatus('Action did not complete. Check the wallet and current batch state before retrying.')
    } finally {
      setWorking(false)
    }
  }

  function units() {
    if (!/^\d+(?:\.\d{1,6})?$/.test(amount)) throw new Error('Enter an amount with up to six decimals')
    const units = parseUnits(amount, 6)
    if (units === 0n || units >= 2n ** 64n) throw new Error('Amount is outside the wrapper range')
    return units
  }

  async function wait(hash: `0x${string}`) {
    setStatus('Waiting for transaction confirmations…')
    const receipt = await client.waitForTransactionReceipt({ hash, confirmations: 2 })
    if (receipt.status !== 'success') throw new Error('Transaction reverted')
    return receipt
  }

  async function approvePair(tokens: readonly Address[], pair: readonly [Address, Address]) {
    if (!owner || !wallet) throw new Error('Connect a wallet')
    const active = await Promise.all(pair.map((batcher, index) => client.readContract({
      address: tokens[index], abi: tokenAbi, functionName: 'isOperator', args: [owner, batcher],
    })))
    if (active.every(Boolean)) return
    const until = Number((await client.getBlock()).timestamp + 900n)
    const capabilities = redeem && active.every(value => !value)
      ? await wallet.getCapabilities({ chainId: 97 }).catch(() => undefined)
      : undefined
    if (capabilities?.atomic?.status === 'ready' || capabilities?.atomic?.status === 'supported') {
      const { id } = await wallet.sendCalls({
        forceAtomic: true,
        calls: pair.map((batcher, index) => ({
          to: tokens[index],
          data: encodeFunctionData({ abi: tokenAbi, functionName: 'setOperator', args: [batcher, until] }),
        })),
      })
      setStatus('Waiting for the paired operator approvals…')
      await wallet.waitForCallsStatus({ id, throwOnFailure: true })
      return
    }
    for (const [index, batcher] of pair.entries()) {
      if (active[index]) continue
      setStatus(`Approve operator ${index + 1} of 2 in your wallet.`)
      await wait(await wallet.writeContract({
        address: tokens[index], abi: tokenAbi, functionName: 'setOperator', args: [batcher, until],
      }))
    }
  }

  return (
    <section aria-label="Confidential vault actions">
      <p>Shielding amounts are public. Small batches can reveal information about participation.</p>
      <label>Amount <input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></label>
      <label>Tranche <select value={tranche} onChange={event => setTranche(Number(event.target.value))}>
        <option value={0}>Alpha</option><option value={1}>Prime</option>
      </select></label>
      <label><input type="checkbox" checked={redeem} onChange={event => setRedeem(event.target.checked)} /> Redeem shares</label>
      <button disabled={!wallet || working} onClick={() => void run(async () => {
        if (!wallet || !owner) throw new Error('Connect a wallet')
        const underlying = units() * 10n ** 12n
        await wait(await wallet.writeContract({ address: deployment.asset, abi: tokenAbi, functionName: 'approve', args: [deployment.cash, underlying] }))
        await wait(await wallet.writeContract({ address: deployment.cash, abi: tokenAbi, functionName: 'wrap', args: [owner, underlying] }))
        setStatus('Shielding confirmed.')
      })}>Shield mock USDC</button>
      <button disabled={!wallet || working} onClick={() => void run(async () => {
        if (!wallet || !owner) throw new Error('Connect a wallet')
        const size = units()
        const pair = deployment.pairs[redeem ? 1 : 0]
        const tokens = redeem ? deployment.shares : [deployment.cash, deployment.cash]
        await approvePair(tokens, pair)
        const encrypted = await encrypt.mutateAsync({
          contractAddress: deployment.router,
          userAddress: owner,
          values: [{ type: 'euint64', value: tranche === 0 ? size : 0n }, { type: 'euint64', value: tranche === 1 ? size : 0n }],
        })
        const [alphaInput, primeInput] = encrypted.encryptedValues
        const receipt = await wait(await wallet.writeContract({
          address: deployment.router, abi: routerAbi, functionName: 'join',
          args: [redeem, [alphaInput, primeInput], encrypted.inputProof],
        }))
        const joined = parseEventLogs({ abi: routerAbi, eventName: 'Joined', logs: receipt.logs })
          .find(log => log.address.toLowerCase() === deployment.router.toLowerCase())
        if (!joined) throw new Error('Missing batch receipt')
        setBatchId(joined.args.batch.toString())
        setStatus(`Joined batch ${joined.args.batch}. Wait for settlement before claiming.`)
      })}>{redeem ? 'Queue confidential redemption' : 'Join confidential deposit'}</button>
      <label>Batch <input inputMode="numeric" value={batchId} onChange={event => setBatchId(event.target.value)} /></label>
      <button disabled={!wallet || working || !/^\d+$/.test(batchId)} onClick={() => void run(async () => {
        if (!wallet || !owner) throw new Error('Connect a wallet')
        const { request } = await client.simulateContract({
          account: owner, address: deployment.router, abi: routerAbi, functionName: 'claim', args: [redeem, BigInt(batchId)],
        })
        await wait(await wallet.writeContract(request))
        setStatus('Claim confirmed. Decrypt balances to view the outputs.')
      })}>Claim settled batch</button>
      <button disabled={!wallet || working || !/^\d+$/.test(batchId)} onClick={() => void run(async () => {
        if (!wallet || !owner) throw new Error('Connect a wallet')
        const { request } = await client.simulateContract({
          account: owner, address: deployment.router, abi: routerAbi, functionName: 'cancelExpired', args: [redeem, BigInt(batchId)],
        })
        await wait(await wallet.writeContract(request))
        setStatus('Cancellation confirmed. Claim the returned tokens.')
      })}>Cancel expired batch</button>
      <button disabled={working} onClick={() => void run(async () => {
        const results = await Promise.all([cash.refetch(), alpha.refetch(), prime.refetch()])
        if (results.some(result => result.isError || result.data === undefined)) throw new Error('Could not decrypt balances')
        setBalances(results.map(result => result.data!))
        setStatus('Balances decrypted in your browser.')
      })}>Decrypt balances</button>
      {balances && <p>cUSDC {formatUnits(balances[0], 6)} · cAlpha {formatUnits(balances[1], 6)} · cPrime {formatUnits(balances[2], 6)}</p>}
      <p role="status">{status}</p>
    </section>
  )
}
