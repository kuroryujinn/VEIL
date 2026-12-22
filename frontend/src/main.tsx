import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource/anton/latin-400.css'
import '@fontsource-variable/inter/wght.css'
import Landing from './Landing'
import { CreditApp } from './App'
import { useWallet } from './wallet'
import './style.css'

function Site() {
  const wallet = useWallet()
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
    document.title = pathname.startsWith('/app') ? 'Ephirum — Credit workspace' : 'Ephirum — Private capital'
  }, [pathname, hash])
  return <Routes>
    <Route path="/app/:page?" element={<CreditApp wallet={wallet} />} />
    <Route path="*" element={<Landing />} />
  </Routes>
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><Site /></BrowserRouter></StrictMode>)
