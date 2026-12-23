import type { ReactNode } from 'react'
import { ArrowUpRight, CalendarClock, Grid2X2, Layers3, LockKeyhole, Settings, ShieldCheck, Wallet as WalletIcon, Waypoints } from 'lucide-react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { Mark, Wordmark } from './ui'
import type { Wallet } from './wallet'

const pages = [
  ['', 'Overview', Grid2X2, 'One USDC vault with two share classes and weekly settlement.'],
  ['tranches', 'Tranches', Layers3, 'Compare each share class’s place in the yield and loss waterfall.'],
  ['positions', 'Positions', LockKeyhole, 'Preview confidential balances, queued requests, and claims.'],
  ['epochs', 'Epochs', CalendarClock, 'Follow the weekly UTC cycle from intake to claim.'],
  ['strategies', 'Strategies', Waypoints, 'See where the vault supplies USDC and how it frees cash for redemptions.'],
  ['transparency', 'Transparency', ShieldCheck, 'See which vault records are public and which position details stay encrypted.'],
  ['settings', 'Settings', Settings, 'Manage your browser wallet connection for BNB Smart Chain Testnet.'],
] as const

const tranches = [
  { name: 'Prime', token: 'cPrime', yield: 'First, up to its period target', losses: 'Last' },
  { name: 'Alpha', token: 'cAlpha', yield: 'Remaining yield, uncapped', losses: 'First' },
]

const phases = [
  ['Open intake', 'Shield USDC to cUSDC and queue a deposit or redemption. Pending requests can be canceled before sealing.'],
  ['Seal batches', 'At the weekly UTC cutoff, seal the current batches and open intake for the next epoch.'],
  ['Submit aggregates', 'Zama decrypts each tranche’s aggregate batch total for submission to the vault.'],
  ['Settle the vault', 'Mark assets, fund eligible redemptions, then apply accepted deposits.'],
  ['Prepare claims', 'Wrap settlement proceeds and freeze claim rates. Unfilled redemption shares are returned as confidential shares.'],
  ['Claim and audit', 'Claim confidential shares or cUSDC. Finalized epoch data supports public reconciliation.'],
]

function Panel({ title, children, dark = false }: { title: string; children: ReactNode; dark?: boolean }) {
  return <section className={'panel' + (dark ? ' panel-dark' : '')}><h2>{title}</h2>{children}</section>
}

function Details({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="details">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

function ViewLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="button" to={'/app/' + to}>{children}<ArrowUpRight size={15} /></Link>
}

function TrancheTable() {
  return <div className="table-scroll"><table>
    <thead><tr><th scope="col">Tranche</th><th scope="col">Yield priority</th><th scope="col">Loss priority</th></tr></thead>
    <tbody>{tranches.map(tranche => <tr key={tranche.name}><th scope="row">{tranche.name}</th><td>{tranche.yield}</td><td>{tranche.losses}</td></tr>)}</tbody>
  </table></div>
}

function Overview() {
  const metrics = [['Vault asset', 'USDC'], ['Share classes', '2'], ['Supply markets', '2'], ['Settlement', 'Weekly']]
  return <>
    <div className="dashboard-metrics">{metrics.map(([label, value]) => <div className="metric" key={label}><p>{label}</p><strong>{value}</strong></div>)}</div>
    <div className="workspace-grid">
      <Panel title="Confidential positions" dark>
        <p className="empty">The proposed vault keeps balances and request amounts encrypted through Zama. When deposits and redemptions use the proposed two-leg router, an encrypted-zero decoy helps conceal the selected tranche.</p>
        <div className="actions"><ViewLink to="positions">Preview positions</ViewLink></div>
      </Panel>
      <Panel title="Tranche waterfall"><TrancheTable /><div className="actions"><ViewLink to="tranches">Compare share classes</ViewLink></div></Panel>
      <Panel title="Weekly settlement">
        <p className="empty">The vault settles weekly aggregates by tranche. If cash or coverage constraints limit redemptions, eligible requests use a common fill fraction.</p>
        <div className="actions"><ViewLink to="epochs">Explore the epoch lifecycle</ViewLink></div>
      </Panel>
      <Panel title="Lending strategies">
        <p className="empty">Aave V3 and Venus Core supply markets back both share classes through a single accounting vault.</p>
        <div className="actions"><ViewLink to="strategies">View strategies</ViewLink></div>
      </Panel>
    </div>
  </>
}

function Tranches() {
  return <div className="workspace-grid">
    {tranches.map(tranche => <Panel key={tranche.name} title={tranche.name} dark={tranche.name === 'Prime'}>
      <Details rows={[[ 'Confidential share', tranche.token ], ['Yield priority', tranche.yield], ['Absorbs losses', tranche.losses]]} />
    </Panel>)}
    <Panel title="Share pricing">
      <p className="empty">Each share class has its own net asset value (NAV). The vault freezes NAV at the weekly close to price deposits and redemptions. The Prime target caps its priority on available gains. Unmet targets expire at the end of each epoch.</p>
    </Panel>
  </div>
}

function Positions() {
  return <div className="workspace-grid">
    <Panel title="Position preview" dark>
      <Details rows={[[ 'Shielded asset', 'cUSDC' ], ['Confidential shares', 'cPrime, cAlpha'], ['Token standard', 'ERC-7984'], ['Balances', 'Unavailable in preview'], ['Claims', 'Unavailable in preview']]} />
      <p className="empty">The proposed design lets users view their own encrypted balances and authorize selected reviewers to read them.</p>
    </Panel>
    <Panel title="Deposit and redemption">
      <Details rows={[[ 'Deposit input', 'cUSDC' ], ['Deposit claim', 'Confidential tranche shares'], ['Redemption input', 'Confidential tranche shares'], ['Redemption claim', 'cUSDC and any unfilled shares']]} />
      <p className="empty">Shielding USDC ahead of a request can reduce timing correlation. A batch with one participant can reveal that participant’s request amount once the aggregate is published.</p>
    </Panel>
  </div>
}

function Epochs() {
  return <div className="workspace-grid">
    <Panel title="Weekly close phases">
      <ol className="stage-meter epoch-stages">{phases.map(([name, detail], index) => <li key={name}>
        <span>{index + 1}</span><div><strong>{name}</strong><p className="empty">{detail}</p></div>
      </li>)}</ol>
    </Panel>
    <Panel title="Partial redemption example" dark>
      <Details rows={[[ 'Aggregate redemption value', '20,000 USDC' ], ['Settlement cash', '12,000 USDC'], ['Common fill fraction', '60%'], ['Unfilled shares returned', '40%']]} />
      <p className="empty">Illustrative values assume cash is the binding limit. Tranche coverage floors can further reduce the fill fraction.</p>
    </Panel>
  </div>
}

function Strategies() {
  return <div className="workspace-grid">
    <Panel title="Aave V3"><Details rows={[[ 'Market', 'USDC supply' ], ['Withdrawal order', 'First strategy after idle cash']]} /></Panel>
    <Panel title="Venus Core"><Details rows={[[ 'Market', 'USDC supply' ], ['Withdrawal order', 'After Aave V3']]} /></Panel>
    <Panel title="Liquidity and coverage" dark>
      <p className="empty">Redemptions use idle cash first, then withdrawals from Aave V3 and Venus Core. The proposed vault limits settlement using available cash and the Alpha share of assets.</p>
    </Panel>
  </div>
}

function Transparency() {
  return <div className="workspace-grid">
    <Panel title="Public on-chain records">
      <Details rows={[[ 'Wallet activity', 'Addresses, timestamps, and batch direction' ], ['Epoch accounting', 'Aggregate totals, frozen tranche NAV, and fill fraction'], ['Vault backing', 'Strategy positions, fees, and coverage ratios'], ['Token wrapping', 'USDC amounts shielded or unshielded']]} />
    </Panel>
    <Panel title="Confidential position data" dark>
      <Details rows={[[ 'Balances', 'cUSDC and confidential shares' ], ['Requests', 'Individual deposit and redemption amounts'], ['Tranche choice', 'Concealment is a goal of two-leg routing'], ['Claims', 'Individual payouts and returned shares']]} />
    </Panel>
    <Panel title="Finalized epoch evidence">
      <p className="empty">The v1 design includes off-chain, signed and encrypted reports for authorized reviewers. Public accounting records remain available for independent reconciliation.</p>
    </Panel>
  </div>
}

function SettingsPanel({ wallet }: { wallet: Wallet }) {
  return <div className="workspace-grid">
    <Panel title="Browser wallet">
      <Details rows={[
        ['Connection', <span className={'status' + (wallet.address ? ' positive' : '')}><i />{wallet.address ? 'Connected' : 'Disconnected'}</span>],
        ['Account', wallet.address ? wallet.address.slice(0, 8) + '…' + wallet.address.slice(-6) : '—'],
        ['Network', wallet.address ? wallet.supported ? 'BNB Smart Chain Testnet' : 'Unsupported network' : '—'],
      ]} />
      {wallet.message && <p className="feedback error" role="status">{wallet.message}</p>}
      <div className="actions">
        {wallet.address ? <><button className="button" onClick={wallet.disconnect}>Disconnect session</button>
          {!wallet.supported && <button className="button secondary" disabled={wallet.busy} onClick={() => void wallet.switchNetwork()}>Switch to testnet</button>}</>
          : <button className="button" disabled={wallet.busy} onClick={() => void wallet.connect()}>{wallet.busy ? 'Waiting for wallet…' : 'Connect wallet'} <WalletIcon size={15} /></button>}
      </div>
    </Panel>
    <Panel title="Target networks" dark>
      <Details rows={[[ 'Development', 'BNB Smart Chain Testnet (97)' ], ['Planned mainnet', 'BNB Smart Chain (56)']]} />
    </Panel>
  </div>
}

export function VaultApp({ wallet }: { wallet: Wallet }) {
  const { page = '' } = useParams()
  const currentPage = pages.find(([path]) => path === page)
  const views: Record<string, ReactNode> = {
    '': <Overview />,
    tranches: <Tranches />,
    positions: <Positions />,
    epochs: <Epochs />,
    strategies: <Strategies />,
    transparency: <Transparency />,
    settings: <SettingsPanel wallet={wallet} />,
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <Wordmark />
      <nav aria-label="Vault workspace">{pages.map(([path, title, Icon]) => <NavLink key={path} end={!path} to={path ? '/app/' + path : '/app'}><Icon size={17} />{title}</NavLink>)}</nav>
      <Link className="sidebar-home" to="/"><Mark size={18} /> Protocol site <ArrowUpRight size={13} /></Link>
    </aside>
    <div className="app-body">
      <header className="app-top"><span className="eyebrow"><i /> Vault preview</span><Link className="wallet-link" to="/app/settings"><WalletIcon size={16} /> {wallet.address ? wallet.address.slice(0, 6) + '…' + wallet.address.slice(-4) : 'Connect wallet'}</Link></header>
      <main className="app-main" id="app-content">
        <div className="app-heading"><h1>{currentPage?.[1] ?? 'Page unavailable'}</h1><p>{currentPage?.[3]}</p></div>
        <p className="demo-note">Read-only vault preview. Wallet connection is available in Settings.</p>
        {currentPage ? views[page] : <Link className="button" to="/app">Return to overview <ArrowUpRight size={15} /></Link>}
      </main>
    </div>
  </div>
}
