import { useEffect, useState } from 'react'

interface Provider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
  on?(event: string, handler: (value: unknown) => void): void
  removeListener?(event: string, handler: (value: unknown) => void): void
}

const provider = () => (window as Window & { ethereum?: Provider }).ethereum
const testnet = '0x61'

export function useWallet() {
  const [address, setAddress] = useState('')
  const [chain, setChain] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [enabled, setEnabled] = useState(() => sessionStorage.getItem('ephirum-wallet') !== 'off')

  useEffect(() => {
    const wallet = provider()
    if (!wallet || !enabled) return
    let accountsChanged = false
    let chainChanged = false
    let live = true
    const accounts = (value: unknown) => {
      accountsChanged = true
      setAddress(Array.isArray(value) && typeof value[0] === 'string' ? value[0] : '')
    }
    const network = (value: unknown) => {
      chainChanged = true
      setChain(typeof value === 'string' ? value : '')
    }
    const disconnect = () => { accounts([]); network('') }
    wallet.on?.('accountsChanged', accounts)
    wallet.on?.('chainChanged', network)
    wallet.on?.('disconnect', disconnect)
    void wallet.request({ method: 'eth_accounts' }).then(value => {
      if (live && !accountsChanged) accounts(value)
    }).catch(() => {})
    void wallet.request({ method: 'eth_chainId' }).then(value => {
      if (live && !chainChanged) network(value)
    }).catch(() => {})
    return () => {
      live = false
      wallet.removeListener?.('accountsChanged', accounts)
      wallet.removeListener?.('chainChanged', network)
      wallet.removeListener?.('disconnect', disconnect)
    }
  }, [enabled])

  async function connect() {
    const wallet = provider()
    if (!wallet) return setMessage('Install an EVM browser wallet to connect.')
    setMessage('')
    setBusy(true)
    try {
      const accounts = await wallet.request({ method: 'eth_requestAccounts' })
      if (!Array.isArray(accounts) || typeof accounts[0] !== 'string') throw new Error()
      sessionStorage.removeItem('ephirum-wallet')
      setEnabled(true)
      setAddress(accounts[0])
    } catch {
      setMessage('Account access was not granted. Check your wallet and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function switchNetwork() {
    const wallet = provider()
    if (!wallet) return
    setMessage('')
    setBusy(true)
    try {
      await wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: testnet }] })
      const network = await wallet.request({ method: 'eth_chainId' })
      if (typeof network === 'string') setChain(network)
    } catch {
      setMessage('Switch to BNB Smart Chain Testnet (chain 97) in your wallet.')
    } finally {
      setBusy(false)
    }
  }

  function disconnect() {
    setEnabled(false)
    setAddress('')
    setMessage('')
    sessionStorage.setItem('ephirum-wallet', 'off')
  }

  return { address, supported: chain === testnet, message, busy, connect, switchNetwork, disconnect }
}
export type Wallet = ReturnType<typeof useWallet>
