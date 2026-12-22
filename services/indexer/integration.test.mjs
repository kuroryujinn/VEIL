import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import pg from 'pg'
import { encodeAbiParameters, encodeEventTopics, parseAbiItem, toFunctionSelector, toHex } from 'viem'

const core = JSON.parse(await readFile(new URL('../../deployments/bscTestnet.core.json', import.meta.url)))
const start = BigInt(core.receipts['deploy/vault'].blockNumber)
const settlementBlock = start + 1n
const epoch = 5n
const baseline = 100n
const event = parseAbiItem('event EpochClosed(uint256 indexed epoch, uint256 grossAssets, uint256 newFee, uint256 fillFraction, uint256 nextBaseline)')

test('indexes canonical settlements, preserves the cursor during RPC lag, and replays a reorg without duplicates', async () => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a PostgreSQL test database')
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL })
  await db.connect()
  const schema = 'ephirum_test_' + randomBytes(8).toString('hex')
  await db.query(`CREATE SCHEMA ${schema}`)
  const isolated = new URL(process.env.TEST_DATABASE_URL)
  isolated.searchParams.set('options', '-c search_path=' + schema)
  let head = start + 499n
  let fork = 0n
  let mismatchedLog = false
  const blockHash = number => toHex(number + fork * 1_000_000_000n, { size: 32 })
  function result({ method, params }) {
    switch (method) {
      case 'eth_chainId': return '0x61'
      case 'eth_getBlockByNumber': {
        const number = params[0] === 'finalized' ? head : BigInt(params[0])
        return { number: toHex(number), hash: blockHash(number), timestamp: '0x1' }
      }
      case 'eth_getLogs': {
        const [{ fromBlock, toBlock }] = params
        if (BigInt(fromBlock) > settlementBlock || BigInt(toBlock) < settlementBlock) return []
        return [{
          address: core.vault,
          blockNumber: toHex(settlementBlock),
          blockHash: mismatchedLog ? blockHash(settlementBlock + 1n) : blockHash(settlementBlock),
          logIndex: '0x0',
          transactionIndex: '0x0',
          transactionHash: toHex(123n, { size: 32 }),
          topics: encodeEventTopics({ abi: [event], eventName: 'EpochClosed', args: { epoch } }),
          data: encodeAbiParameters(Array.from({ length: 4 }, () => ({ type: 'uint256' })), [100n, 0n, 0n, baseline]),
          removed: false,
        }]
      }
      case 'eth_call': {
        const value = params[0].data === toFunctionSelector('baseline()') ? baseline : epoch + 1n
        return encodeAbiParameters([{ type: 'uint256' }], [value])
      }
      default: throw new Error('Unexpected RPC method ' + method)
    }
  }
  const server = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    const rpc = JSON.parse(body)
    const answer = message => ({ jsonrpc: '2.0', id: message.id, result: result(message) })
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify(Array.isArray(rpc) ? rpc.map(answer) : answer(rpc)))
  })
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const run = () => promisify(execFile)(process.execPath, [fileURLToPath(new URL('index.ts', import.meta.url))], {
      timeout: 20_000,
      env: {
        ...process.env,
        DATABASE_URL: isolated.toString(),
        BSC_TESTNET_RPC_URL: 'http://127.0.0.1:' + server.address().port,
      },
    })
    const records = async () => (await db.query(`SELECT block_hash, aggregates FROM ${schema}.ephirum_settlements`)).rows
    await run()
    const [initial] = await records()
    assert.equal(initial.block_hash, blockHash(settlementBlock))
    assert.equal(initial.aggregates.nextBaseline, baseline.toString())

    head--
    await assert.rejects(run(), /Finalized RPC head is behind/)
    assert.deepEqual(await records(), [initial])

    head++
    fork++
    mismatchedLog = true
    await assert.rejects(run(), /Settlement log is outside the canonical chain/)
    assert.deepEqual(await records(), [initial])

    mismatchedLog = false
    await Promise.all([run(), run()])
    const [replayed, ...duplicates] = await records()
    assert.equal(replayed.block_hash, blockHash(settlementBlock))
    assert.deepEqual(duplicates, [])
  } finally {
    await new Promise(resolve => server.close(resolve))
    await db.query(`DROP SCHEMA ${schema} CASCADE`)
    await db.end()
  }
})
