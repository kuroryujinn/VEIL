import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import pg from 'pg'
import { createPublicClient, getAddress, http, parseAbi } from 'viem'
import { bscTestnet } from 'viem/chains'

const core = JSON.parse(await readFile(new URL('../../deployments/bscTestnet.core.json', import.meta.url), 'utf8'))
assert.equal(core.chainId, bscTestnet.id)
const vault = getAddress(core.vault)
const deployment = BigInt(core.receipts['deploy/vault'].blockNumber)
const rpc = createPublicClient({
  chain: bscTestnet,
  transport: http(process.env.BSC_TESTNET_RPC_URL ?? bscTestnet.rpcUrls.default.http[0], { timeout: 15_000 }),
})
assert.equal(await rpc.getChainId(), bscTestnet.id)
const finalized = await rpc.getBlock({ blockTag: 'finalized' })
const events = parseAbi([
  'event EpochClosed(uint256 indexed epoch, uint256 grossAssets, uint256 newFee, uint256 fillFraction, uint256 nextBaseline)',
  'event DepositSettled(uint256 indexed epoch, uint8 indexed tranche, uint256 acceptedUSDC, uint256 mintedShares)',
  'event RedeemSettled(uint256 indexed epoch, uint8 indexed tranche, uint256 burnedShares, uint256 payoutUSDC, uint256 unfilledShares)',
])
const state = parseAbi(['function baseline() view returns (uint256)', 'function epoch() view returns (uint256)'])

assert.ok(process.env.DATABASE_URL, 'Set DATABASE_URL locally')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10_000 })
try {
  const connection = await pool.connect()
  try {
    await connection.query('BEGIN')
    await connection.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [bscTestnet.id, vault])
    await connection.query(`
      CREATE TABLE IF NOT EXISTS ephirum_checkpoints (
        chain_id integer NOT NULL,
        vault text NOT NULL,
        block_number bigint NOT NULL,
        block_hash text NOT NULL,
        PRIMARY KEY (chain_id, vault, block_number)
      );
      CREATE TABLE IF NOT EXISTS ephirum_settlements (
        chain_id integer NOT NULL,
        vault text NOT NULL,
        block_number bigint NOT NULL,
        block_hash text NOT NULL,
        log_index integer NOT NULL,
        transaction_hash text NOT NULL,
        event_name text NOT NULL,
        aggregates jsonb NOT NULL,
        PRIMARY KEY (chain_id, vault, block_hash, log_index)
      );
    `)
    const scope = [bscTestnet.id, vault]
    let next = deployment
    const checkpoints = await connection.query(
      'SELECT block_number, block_hash FROM ephirum_checkpoints WHERE chain_id = $1 AND vault = $2 ORDER BY block_number DESC',
      scope,
    )
    if (checkpoints.rows.length > 0 && BigInt(checkpoints.rows[0].block_number) > finalized.number) {
      // The RPC may briefly report an older finalized head. Wait until it can check our cursor.
      throw new Error('Finalized RPC head is behind the saved checkpoint')
    }
    for (const checkpoint of checkpoints.rows) {
      const number = BigInt(checkpoint.block_number)
      const canonical = await rpc.getBlock({ blockNumber: number })
      if (canonical.hash === checkpoint.block_hash) {
        next = number + 1n
        break
      }
    }
    await connection.query(
      'DELETE FROM ephirum_settlements WHERE chain_id = $1 AND vault = $2 AND block_number >= $3',
      [...scope, next.toString()],
    )
    await connection.query(
      'DELETE FROM ephirum_checkpoints WHERE chain_id = $1 AND vault = $2 AND block_number >= $3',
      [...scope, next.toString()],
    )

    if (next <= finalized.number) {
      const end = next + 499n < finalized.number ? next + 499n : finalized.number
      const boundary = await rpc.getBlock({ blockNumber: end })
      const logs = await rpc.getLogs({ address: vault, events, strict: true, fromBlock: next, toBlock: end })
      const logBlocks = new Map<bigint, string>()
      for (const log of logs) {
        if (!logBlocks.has(log.blockNumber)) {
          const canonical = await rpc.getBlock({ blockNumber: log.blockNumber })
          logBlocks.set(log.blockNumber, canonical.hash)
        }
        assert.equal(log.blockHash, logBlocks.get(log.blockNumber), 'Settlement log is outside the canonical chain')
      }
      const closed = logs.filter(log => log.eventName === 'EpochClosed').at(-1)
      if (closed?.eventName === 'EpochClosed') {
        const [baseline, epoch] = await Promise.all([
          rpc.readContract({ address: vault, abi: state, functionName: 'baseline', blockNumber: closed.blockNumber }),
          rpc.readContract({ address: vault, abi: state, functionName: 'epoch', blockNumber: closed.blockNumber }),
        ])
        assert.equal(baseline, closed.args.nextBaseline)
        assert.equal(epoch, closed.args.epoch + 1n)
      }
      const confirmedBoundary = await rpc.getBlock({ blockNumber: end })
      assert.equal(confirmedBoundary.hash, boundary.hash, 'Finalized window changed during sync')
      for (const log of logs) {
        const aggregates = JSON.stringify(log.args, (_, value) => typeof value === 'bigint' ? value.toString() : value)
        await connection.query(`
          INSERT INTO ephirum_settlements
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT DO NOTHING
        `, [...scope, log.blockNumber.toString(), log.blockHash, log.logIndex, log.transactionHash, log.eventName, aggregates])
      }
      await connection.query('INSERT INTO ephirum_checkpoints VALUES ($1, $2, $3, $4)', [...scope, end.toString(), boundary.hash])
      console.log(`Indexed ${logs.length} aggregate events through block ${end}`)
    } else console.log('Reached the finalized block')
    await connection.query('COMMIT')
  } catch (error) {
    await connection.query('ROLLBACK')
    throw error
  } finally {
    connection.release()
  }
} finally {
  await pool.end()
}
