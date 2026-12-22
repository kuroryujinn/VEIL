import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { ZamaProvider } from '@zama-fhe/react-sdk'
import { useVaultClient } from '@zama-fhe/react-sdk/vaults'
import { createConfig as createZamaConfig } from '@zama-fhe/react-sdk/wagmi'
import { web } from '@zama-fhe/sdk/web'
import { createRoot } from 'react-dom/client'
import { createPublicClient } from 'viem'
import { WagmiProvider, createConfig, http } from 'wagmi'
import { bscTestnet } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'
import { EphirumActions } from './EphirumActions'
import { confidentialUsdcMock, rpcUrl, tokenAbi, usdcMock, zamaBscTestnet } from './bsc-testnet.mjs'

const transport = http(rpcUrl, { timeout: 8_000 })
const publicClient = createPublicClient({ chain: bscTestnet, transport })
const wagmiConfig = createConfig({
  chains: [bscTestnet],
  connectors: [injected()],
  transports: { [bscTestnet.id]: transport },
})
declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig
  }
}
const zamaConfig = createZamaConfig({
  chains: [zamaBscTestnet],
  wagmiConfig,
  relayers: { [zamaBscTestnet.id]: web() },
})

function App() {
  const vaultClient = useVaultClient()
  const assets = useQuery({
    queryKey: ['testnet-assets', bscTestnet.id],
    queryFn: async () => {
      const [chainId, underlying, usdcDecimals, wrapperDecimals] = await Promise.all([
        publicClient.getChainId(),
        publicClient.readContract({ address: confidentialUsdcMock, abi: tokenAbi, functionName: 'underlying' }),
        publicClient.readContract({ address: usdcMock, abi: tokenAbi, functionName: 'decimals' }),
        publicClient.readContract({ address: confidentialUsdcMock, abi: tokenAbi, functionName: 'decimals' }),
      ])
      if (chainId !== zamaBscTestnet.id || underlying.toLowerCase() !== usdcMock.toLowerCase()) {
        throw new Error('Unexpected chain or wrapper underlying')
      }
      return { usdcDecimals, wrapperDecimals }
    },
    retry: false,
  })

  return (
    <main>
      <h1>Ephirum</h1>
      <h2>BNB Smart Chain Testnet</h2>
      <EphirumActions client={publicClient} />
      <dl>
        <dt>Zama vault SDK</dt>
        <dd>{typeof vaultClient.readBatch === 'function' ? 'Ready' : 'Unavailable'}</dd>
        <dt>Mock assets</dt>
        <dd role="status">
          {assets.isPending && 'Reading testnet contracts…'}
          {assets.isError && 'Could not verify the testnet contracts.'}
          {assets.data && (
            <>
              <a href={'https://testnet.bscscan.com/address/' + usdcMock}>USDCMock</a>
              {' (' + assets.data.usdcDecimals + ' decimals) and '}
              <a href={'https://testnet.bscscan.com/address/' + confidentialUsdcMock}>cUSDCMock</a>
              {' (' + assets.data.wrapperDecimals + ' decimals)'}
            </>
          )}
        </dd>
      </dl>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <WagmiProvider config={wagmiConfig}>
    <QueryClientProvider client={new QueryClient()}>
      <ZamaProvider config={zamaConfig}>
        <App />
      </ZamaProvider>
    </QueryClientProvider>
  </WagmiProvider>,
)
