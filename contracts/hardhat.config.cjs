require('@nomicfoundation/hardhat-ethers');
require('@fhevm/hardhat-plugin');
const { subtask } = require('hardhat/config');
const { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS } = require('hardhat/builtin-tasks/task-names');
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(async ({ solcVersion }, _, runSuper) => {
  if (solcVersion !== '0.8.34') return runSuper();
  return { compilerPath: require.resolve('solc/soljson.js'), isSolcJs: true,
    version: solcVersion, longVersion: require('solc').version() };
});
// Core test helpers stay in their owned test directory, outside frozen legacy sources.
subtask(TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS).setAction(async (_, hre, runSuper) => {
  const paths = await runSuper();
  const fs = require('node:fs');
  const path = require('node:path');
  const core = path.join(hre.config.paths.root, 'test/core');
  if (fs.existsSync(core)) for (const entry of fs.readdirSync(core)) {
    if (entry.endsWith('.sol') && !entry.endsWith('.t.sol')) paths.push(path.join(core, entry));
  }
  return paths;
});
module.exports = {
  solidity: { version: '0.8.34', settings: { viaIR: true, optimizer: { enabled: true, runs: 200 }, evmVersion: 'cancun' } },
  paths: { sources: './src', tests: './test/core' },
};
