import { useState, type FormEvent, type ReactNode } from 'react'
import { Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, Check, CircleDollarSign, FileText, Grid2X2, LockKeyhole, ScanLine, Settings, ShieldCheck, Wallet as WalletIcon, Waves, Waypoints } from 'lucide-react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { advance, compute, fixture, lenderPosition, lenders, payoff, percent, principal, recover, register, sampleInvoice, submitOffer, termDate, units, type Credit, type Lender, type Role, type Status } from './credit'
import { Mark, Wordmark } from './ui'
import type { Wallet } from './wallet'

const pages = [
  ['', 'Overview', Grid2X2], ['borrower', 'Borrower', FileText], ['lender', 'Lender', LockKeyhole],
  ['nexus', 'Nexus', Waypoints], ['cortex', 'Cortex', ScanLine], ['pulse', 'Pulse', Waves],
  ['sentinel', 'Sentinel', ShieldCheck], ['flow', 'Flow', ArrowDownLeft], ['settings', 'Settings', Settings],
] as const

const roles: Role[] = ['Borrower', ...lenders, 'Observer']
const isLender = (role: Role): role is Lender => role !== 'Borrower' && role !== 'Observer'
const terminal: Status[] = ['Failed', 'Expired', 'Repaid']
const postAcceptance: Status[] = ['Funding', 'Active', 'Overdue', 'Repaid']

function StatusTag({ value }: { value: string }) {
  return <span className={'status ' + (['Failed', 'Expired', 'Overdue'].includes(value) ? 'warning' : ['Repaid', 'Active', 'Connected'].includes(value) ? 'positive' : '')}><i />{value}</span>
}

function Panel({ title, children, dark = false }: { title: string; children: ReactNode; dark?: boolean }) {
  return <section className={'panel ' + (dark ? 'panel-dark' : '')}><h2>{title}</h2>{children}</section>
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return <div className="metric"><p>{label}</p><strong>{value}</strong>{unit && <small>{unit}</small>}</div>
}

function Details({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="details">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

function StageMeter({ credit }: { credit: Credit }) {
  const stages = [
    ['Attested / open', 'Offers received'], ['Allocating', 'Underwriting evaluated'],
    ['Awaiting acceptance', 'Exposure checked'], ['Awaiting acceptance', 'Allocation computed'],
    ['Funding', 'Borrower accepted'], ['Active', 'Settlement confirmed'],
  ] as const
  return <ol className="stage-meter">{stages.map(([status, label], index) => {
    const done = status === 'Attested / open' ? Object.keys(credit.offers).length > 0 : credit.log.includes(status)
    return <li key={label} className={done ? 'checked' : ''}><span>{done ? <Check size={14} /> : String(index + 1).padStart(2, '0')}</span>{label}<small>{done ? 'Complete' : 'Pending'}</small></li>
  })}</ol>
}

function Action({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button className="button" onClick={onClick}>{children}<ArrowRight size={15} /></button>
}

function RoleNotice({ role }: { role: string }) {
  return <p className="empty">This workspace requires the {role} role. <Link to="/app/settings">Choose a demo role <ArrowUpRight size={13} /></Link></p>
}

interface CreditView {
  role: Role
  credit: Credit
  update: (action: (state: Credit) => Credit, message: string) => void
}

function Borrower({ role, credit, update }: CreditView) {
  if (role !== 'Borrower') return <Panel title="Borrower access"><RoleNotice role="borrower" /></Panel>
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    update(() => register({
      reference: String(data.get('reference')), face: Number(data.get('face')), target: Number(data.get('target')),
      maturity: String(data.get('maturity')), maxRate: Number(data.get('maxRate')),
    }), 'Demo invoice registered.')
  }
  const canRegister = credit.status === 'Registered' || (terminal.includes(credit.status) && lenders.every(lender => !lenderPosition(credit, lender).claim))
  return <div className="workspace-grid">
    <Panel title={credit.invoice.reference}>
      <Details rows={[
        ['Request state', <StatusTag value={credit.status} />], ['Invoice face value', units(credit.invoice.face) + ' units'],
        ['Funding target', units(credit.invoice.target) + ' units'], ['Maturity', credit.invoice.maturity],
        ['Maximum financing cost', percent(credit.invoice.maxRate)], ['Invoice commitment', 'Local registration record'],
        ['Buyer attestation', credit.log.includes('Attested / open') ? 'Recorded · demo' : 'Pending'],
      ]} />
      <div className="actions">
        {credit.status === 'Registered' && <Action onClick={() => update(c => advance(c, 'Attested / open'), 'Demo buyer attestation recorded.')}>Record buyer attestation</Action>}
        {credit.status === 'Awaiting acceptance' && <Action onClick={() => update(c => advance(c, 'Funding'), 'Aggregate terms accepted.')}>Accept aggregate terms</Action>}
        {postAcceptance.includes(credit.status) && <Link className="button" to="/app/flow">Open settlement <ArrowUpRight size={15} /></Link>}
      </div>
    </Panel>
    <Panel title="Authorized aggregate" dark>
      {credit.rate ? <><div className="metrics"><Metric label="Allocated" value={units(credit.invoice.target)} unit="units" /><Metric label="Financing cost" value={percent(credit.rate)} /></div>
        <Details rows={[[ 'Total repayment', units(payoff(credit)) + ' units' ], ['Visibility', 'Borrower aggregate']]} /></> : <p className="empty">{credit.status === 'Failed' ? 'The request could not be fully matched. Settlement is zero.' : 'Aggregate terms appear after a full match.'}</p>}
    </Panel>
    <Panel title="Register an invoice">
      {canRegister ? <form className="form" onSubmit={submit}>
        <label>Invoice reference<input name="reference" maxLength={45} defaultValue={sampleInvoice.reference} required /></label>
        <div className="field-grid"><label>Face value · units<input name="face" type="number" min="1" max="1000000" defaultValue={100} required /></label>
          <label>Funding target · units<input name="target" type="number" min="1" max="1000000" defaultValue={100} required /></label></div>
        <div className="field-grid"><label>Maturity<input name="maturity" type="date" min={termDate(1)} defaultValue={sampleInvoice.maturity} required /></label>
          <label>Maximum cost · bps<input name="maxRate" type="number" min="1" max="10000" defaultValue={700} required /></label></div>
        <button className="button" type="submit">Register invoice <ArrowRight size={15} /></button>
      </form> : <p className="empty">Resolve the current request and any available lender claims before registering another invoice.</p>}
    </Panel>
  </div>
}

function LenderWorkspace({ role, credit, update }: CreditView) {
  if (!isLender(role)) return <Panel title="Lender access"><RoleNotice role="lender" /></Panel>
  const offer = credit.offers[role]
  const { allocated, escrow, claim } = lenderPosition(credit, role)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    update(c => submitOffer(c, role as Lender, {
      rate: Number(data.get('rate')), capacity: Number(data.get('capacity')),
      exposure: Number(data.get('exposure')), maxTerm: Number(data.get('maxTerm')),
    }), 'Private demo terms recorded.')
  }
  return <div className="workspace-grid">
    <Panel title={role + ' position'} dark>
      <div className="metrics"><Metric label="Own allocation" value={units(allocated)} unit="units" /><Metric label="Escrow balance" value={units(escrow)} unit="units" /></div>
      <Details rows={[
        ['Offer', offer ? 'Submitted · owner only' : 'Awaiting offer'], ['Request state', <StatusTag value={credit.status} />],
        ['Available claim or refund', units(claim) + ' units'], ['Withdrawal', claim ? 'Available' : credit.escrowClaims.includes(role) || credit.repaymentClaims.includes(role) ? 'Claimed · demo' : 'Unavailable'],
      ]} />
      {claim > 0 && <div className="actions"><Action onClick={() => update(c => recover(c, role), 'Demo balance claimed.')}>Claim or withdraw</Action></div>}
    </Panel>
    <Panel title="Confidential terms">
      <p className="panel-note"><LockKeyhole size={15} /> Synthetic inputs. Visible only in this demo lender view.</p>
      {credit.status === 'Attested / open' ? <form className="form" key={role} onSubmit={submit}>
        <div className="field-grid"><label>Rate · bps<input name="rate" type="number" min="1" max="10000" defaultValue={offer?.rate} required /></label>
          <label>Capacity · units<input name="capacity" type="number" min="1" max="1000000" defaultValue={offer?.capacity} required /></label></div>
        <div className="field-grid"><label>Exposure headroom · units<input name="exposure" type="number" min="1" max="1000000" defaultValue={offer?.exposure} required /></label>
          <label>Maximum term · days<input name="maxTerm" type="number" min="1" max="3650" defaultValue={offer?.maxTerm} required /></label></div>
        <button className="button" type="submit">{offer ? 'Update offer' : 'Submit offer'} <ArrowRight size={15} /></button>
      </form> : offer ? <Details rows={[[ 'Own rate', percent(offer.rate) ], ['Own capacity', units(offer.capacity)], ['Own maximum term', offer.maxTerm + ' days']]} /> : <p className="empty">Offers open once a buyer attestation is recorded.</p>}
    </Panel>
  </div>
}

function Nexus({ role, credit, update }: CreditView) {
  const calculated = Boolean(credit.rate)
  return <div className="workspace-grid">
    <Panel title="Allocation workflow"><StageMeter credit={credit} /></Panel>
    <Panel title="Request outcome" dark>
      <Details rows={[
        ['Request', credit.invoice.reference], ['Status', <StatusTag value={credit.status} />],
        ['Offers received', Object.keys(credit.offers).length], ['Authorized amount', role === 'Borrower' ? units(calculated ? credit.invoice.target : 0) + ' units' : isLender(role) ? units(credit.allocations[role] ?? 0) + ' units · own' : 'Restricted'],
      ]} />
      {credit.status === 'Failed' && <p className="empty">Full funding conditions were unmet. Settlement is zero.</p>}
      <div className="actions">
        {role === 'Borrower' && credit.status === 'Attested / open' && <Action onClick={() => update(c => advance(c, 'Allocating'), 'Demo allocation started.')}>Start allocation</Action>}
        {role === 'Borrower' && credit.status === 'Allocating' && <Action onClick={() => update(compute, 'Demo allocation evaluated.')}>Compute allocation</Action>}
        {role === 'Borrower' && credit.status === 'Awaiting acceptance' && <Link className="button" to="/app/borrower">Review terms <ArrowUpRight size={15} /></Link>}
      </div>
    </Panel>
  </div>
}

function Policy({ role, credit, page }: CreditView & { page: 'cortex' | 'pulse' }) {
  const offer = isLender(role) ? credit.offers[role] : undefined
  const allocated = isLender(role) ? credit.allocations[role] ?? 0 : 0
  const reservation = ['Awaiting acceptance', 'Funding'].includes(credit.status) ? allocated : 0
  return <div className="workspace-grid">
    <Panel title={page === 'cortex' ? 'Underwriting policy' : 'Exposure controls'}>
      <Details rows={[
        ['Policy version', 'Credit demo v1'], ['Request status', <StatusTag value={credit.status} />],
        ['Permitted outcome', credit.log.includes('Awaiting acceptance') ? 'Allocation conditions satisfied' : credit.status === 'Failed' ? 'Request did not qualify for settlement' : 'Awaiting allocation result'],
      ]} />
    </Panel>
    <Panel title={page === 'cortex' ? 'Own policy settings' : 'Own exposure position'} dark>
      {offer ? <><Details rows={page === 'cortex' ? [['Maximum term', offer.maxTerm + ' days'], ['Offer capacity', units(offer.capacity) + ' units']]
        : [['Available headroom', units(Math.max(0, offer.exposure - (credit.status === 'Repaid' ? 0 : allocated))) + ' units'], ['Reserved pending funding', units(reservation) + ' units'], ['Funded exposure', units(['Active', 'Overdue'].includes(credit.status) ? allocated : 0) + ' units']]} />
        {credit.status === 'Attested / open' && <Link className="button" to="/app/lender">Edit own policy <ArrowUpRight size={15} /></Link>}</>
        : <p className="empty">An individual policy and limits become visible after a demo lender submits an offer.</p>}
    </Panel>
  </div>
}

function Sentinel({ role, credit }: CreditView) {
  return <div className="workspace-grid">
    <Panel title="Public observer view"><Details rows={[
      ['Request reference', credit.invoice.reference], ['Policy version', 'Credit demo v1'], ['Request status', <StatusTag value={credit.status} />],
      ['Permitted evidence', credit.log.includes('Attested / open') ? 'Simulated attestation recorded' : 'Awaiting attestation'],
    ]} /></Panel>
    <Panel title="Disclosure permissions" dark><Details rows={[
      ['Current demo role', role], ['Visibility', role === 'Borrower' ? 'Aggregate financing terms' : isLender(role) ? 'Own offer and allocation' : 'Public status only'],
      ['Evidence source', 'Local scenario state'],
    ]} /><Link className="button" to="/app/settings">Review role access <ArrowUpRight size={15} /></Link></Panel>
  </div>
}

function Flow({ role, credit, update }: CreditView) {
  const outstanding = principal(credit)
  const lender = isLender(role) ? role : undefined
  const expiry = ['Registered', 'Attested / open', 'Allocating', 'Awaiting acceptance', 'Funding'].includes(credit.status)
  return <div className="workspace-grid">
    <Panel title="Settlement ledger" dark>
      <Details rows={[
        ['Status', <StatusTag value={credit.status} />],
        ['Confirmed settlement', credit.log.includes('Active') ? 'Recorded · demo' : 'Pending'],
        ['Outstanding principal', role === 'Borrower' ? units(outstanding) + ' units' : lender ? units(outstanding ? credit.allocations[lender] ?? 0 : 0) + ' units · own' : 'Restricted'],
        ['Repayment due', role === 'Borrower' ? units(outstanding ? payoff(credit) : 0) + ' units' : 'Restricted'],
        ['Maturity', credit.invoice.maturity],
      ]} />
    </Panel>
    <Panel title="Lifecycle actions">
      {role === 'Borrower' ? <div className="actions">
        {credit.status === 'Funding' && <><Action onClick={() => update(c => advance(c, 'Active'), 'Demo funding confirmed.')}>Confirm funding</Action><Action onClick={() => update(c => advance(c, 'Failed'), 'Funding failure simulated. Lender escrow is refundable.')}>Simulate failed funding</Action></>}
        {outstanding > 0 && <Action onClick={() => update(c => advance(c, 'Repaid'), 'Demo repayment confirmed.')}>Record repayment</Action>}
        {credit.status === 'Active' && <Action onClick={() => update(c => advance(c, 'Overdue'), 'Simulated maturity passed.')}>Simulate overdue</Action>}
        {expiry && <Action onClick={() => update(c => advance(c, 'Expired'), 'Demo request expired.')}>Simulate expiry</Action>}
        {terminal.includes(credit.status) && <Link className="button" to="/app/borrower">Return to borrower <ArrowUpRight size={15} /></Link>}
      </div> : lender ? <p className="empty">View your repayment claim or unused escrow in the <Link to="/app/lender">lender workspace</Link>.</p> : <p className="empty">Observers can follow the public settlement state.</p>}
    </Panel>
  </div>
}

function Dashboard({ role, credit, wallet }: Pick<CreditView, 'role' | 'credit'> & { wallet: Wallet }) {
  const funded = principal(credit)
  const allocation = isLender(role) ? credit.allocations[role] ?? 0 : 0
  const chart = role === 'Borrower'
    ? { label: 'Funding target matched', value: credit.rate ? credit.invoice.target : 0, max: credit.invoice.target }
    : isLender(role) && credit.offers[role]
      ? { label: 'Own capacity allocated', value: allocation, max: credit.offers[role].capacity }
      : undefined
  return <>
    <div className="dashboard-metrics">
      <Metric label="Financing requests" value="1" />
      <Metric label="Outstanding principal" value={role === 'Observer' ? '—' : units(role === 'Borrower' ? funded : funded ? allocation : 0)} unit={role === 'Observer' ? '' : 'units'} />
      <Metric label="Exposure" value={isLender(role) ? units(credit.status === 'Repaid' ? 0 : allocation) : '—'} unit={isLender(role) ? 'units' : ''} />
      <Metric label="Repayment obligation" value={role === 'Borrower' ? units(funded ? payoff(credit) : 0) : '—'} unit={role === 'Borrower' ? 'units' : ''} />
    </div>
    <div className="workspace-grid">
      <Panel title="Portfolio overview" dark>
        {chart ? <div className="portfolio-chart">
          <div><span>{chart.label}</span><b>{units(chart.value)} / {units(chart.max)} units</b></div>
          <progress aria-label={chart.label} value={chart.value} max={chart.max} />
        </div> : <div className="portfolio-graphic" aria-hidden="true"><CircleDollarSign size={78} strokeWidth={.6} /><span /><span /></div>}
        <Details rows={[['Current request', credit.invoice.reference], ['Status', <StatusTag value={credit.status} />], ['Wallet', wallet.address ? wallet.supported ? 'Testnet connected' : 'Unsupported network' : 'Disconnected']]} />
        <Link className="button" to={role === 'Borrower' ? '/app/borrower' : isLender(role) ? '/app/lender' : '/app/sentinel'}>Open workspace <ArrowUpRight size={15} /></Link>
      </Panel>
      <Panel title="Activity timeline"><ol className="timeline">{[...credit.log].reverse().map(status => <li key={status}><Activity size={15} /><span>{status}</span><small>Demo</small></li>)}</ol></Panel>
      <Panel title="Financing requests"><div className="table-scroll"><table><thead><tr><th>Invoice</th><th>Maturity</th><th>Status</th></tr></thead><tbody><tr><td>{credit.invoice.reference}</td><td>{credit.invoice.maturity}</td><td><StatusTag value={credit.status} /></td></tr></tbody></table></div></Panel>
    </div>
  </>
}

function SettingsPanel({ role, setRole, wallet }: { role: Role; setRole: (newRole: Role) => void; wallet: Wallet }) {
  return <div className="workspace-grid">
    <Panel title="Browser wallet">
      <Details rows={[
        ['Connection', <StatusTag value={wallet.address ? 'Connected' : 'Disconnected'} />],
        ['Account', wallet.address ? wallet.address.slice(0, 8) + '…' + wallet.address.slice(-6) : '—'],
        ['Network', wallet.address ? wallet.supported ? 'BNB Smart Chain Testnet' : 'Unsupported network' : 'BNB Smart Chain Testnet supported'],
      ]} />
      {wallet.message && <p className="feedback error" role="status">{wallet.message}</p>}
      <div className="actions">
        {wallet.address ? <><button className="button" onClick={wallet.disconnect}>Disconnect session</button>
          {!wallet.supported && <button className="button secondary" disabled={wallet.busy} onClick={() => void wallet.switchNetwork()}>Switch to testnet</button>}</>
          : <button className="button" disabled={wallet.busy} onClick={() => void wallet.connect()}>{wallet.busy ? 'Waiting for wallet…' : 'Connect wallet'} <WalletIcon size={15} /></button>}
      </div>
    </Panel>
    <Panel title="Demo access" dark>
      <label className="role-label">Active role<select value={role} onChange={event => setRole(event.target.value as Role)}>{roles.map(role => <option key={role}>{role}</option>)}</select></label>
      <p className="empty">Role changes simulate disclosure boundaries using local data. Wallet connection is independent of demo access.</p>
    </Panel>
  </div>
}

const descriptions: Record<string, string> = {
  '': 'Monitor financing activity, authorized balances and wallet state.',
  borrower: 'Register an invoice and review aggregate financing terms.',
  lender: 'Submit private terms and manage your own liquidity and claims.',
  nexus: 'Track the request from offer submission to settlement.',
  cortex: 'Review the underwriting policy and permitted outcomes.',
  pulse: 'Monitor reserved capacity and exposure headroom.',
  sentinel: 'Inspect public status and role-based disclosures.',
  flow: 'Track funding, repayment, expiry and recovery.',
  settings: 'Manage your wallet connection, testnet and demo role.',
}

export function CreditApp({ wallet }: { wallet: Wallet }) {
  const { page = '' } = useParams()
  const [role, setRole] = useState<Role>('Borrower')
  const [credit, setCredit] = useState(() => register(sampleInvoice))
  const [scenario, setScenario] = useState('manual')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const currentPage = pages.find(([path]) => path === page)

  function update(action: (state: Credit) => Credit, text: string) {
    try {
      setCredit(action(credit))
      setFeedback({ text, error: false })
    } catch (error) {
      setFeedback({ text: error instanceof Error ? error.message : 'The action could not be completed.', error: true })
    }
  }
  function loadScenario(value: string) {
    setScenario(value)
    setRole('Borrower')
    update(() => value === 'manual' ? register(sampleInvoice) : fixture(value === 'shortfall'), 'Demo scenario loaded.')
  }

  const view = { role, credit, update }
  let content: ReactNode
  switch (page) {
    case '': content = <Dashboard {...view} wallet={wallet} />; break
    case 'borrower': content = <Borrower {...view} />; break
    case 'lender': content = <LenderWorkspace {...view} />; break
    case 'nexus': content = <Nexus {...view} />; break
    case 'cortex': case 'pulse': content = <Policy {...view} page={page} />; break
    case 'sentinel': content = <Sentinel {...view} />; break
    case 'flow': content = <Flow {...view} />; break
    case 'settings': content = <SettingsPanel role={role} setRole={setRole} wallet={wallet} />; break
    default: content = <Link className="button" to="/app">Return to overview <ArrowRight size={15} /></Link>
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <Wordmark />
      <nav aria-label="Workspace">{pages.map(([path, label, Icon]) => <NavLink key={label} end={!path} to={'/app' + (path ? '/' + path : '')}><Icon size={17} />{label}</NavLink>)}</nav>
      <Link className="sidebar-home" to="/"><Mark size={18} /> Protocol site <ArrowUpRight size={13} /></Link>
    </aside>
    <div className="app-body">
      <header className="app-top"><span className="eyebrow"><i /> Synthetic credit demo</span><Link className="wallet-link" to="/app/settings"><WalletIcon size={16} /> {wallet.address ? wallet.address.slice(0, 6) + '…' + wallet.address.slice(-4) : 'Connect wallet'}</Link></header>
      <main className="app-main" id="app-content">
        <div className="app-heading"><div><h1>{currentPage?.[1] ?? 'Workspace unavailable'}</h1><p>{descriptions[page]}</p></div></div>
        <div className="demo-controls">
          <label>Scenario<select value={scenario} onChange={event => loadScenario(event.target.value)}><option value="manual">Manual invoice</option><option value="matched">100 units · matched</option><option value="shortfall">100 units · shortfall</option></select></label>
          <label>Demo role<select value={role} onChange={event => { setRole(event.target.value as Role); setFeedback(null) }}>{roles.map(role => <option key={role}>{role}</option>)}</select></label>
          <button className="button secondary" onClick={() => loadScenario(scenario)}>Reset scenario</button>
        </div>
        <p className="demo-note">Synthetic data and local state. Financing actions do not send transactions or encrypt data.</p>
        {feedback && <p className={'feedback ' + (feedback.error ? 'error' : '')} role={feedback.error ? 'alert' : 'status'}>{feedback.text}<button aria-label="Dismiss message" onClick={() => setFeedback(null)}>×</button></p>}
        {content}
      </main>
    </div>
  </div>
}
