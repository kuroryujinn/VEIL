import { bscTestnet as zamaBscTestnet } from '@zama-fhe/sdk/chains'
import { getAddress, parseAbi } from 'viem'

export { zamaBscTestnet }
export const rpcUrl = 'https://bsc-testnet-rpc.publicnode.com'
export const usdcMock = getAddress('0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC')
export const confidentialUsdcMock = getAddress('0xbD875FBC6048461f703691793049Da082CeF9e78')

export const tokenAbi = parseAbi([
  'function decimals() view returns (uint8)',
  'function underlying() view returns (address)',
  'function rate() view returns (uint256)',
])
