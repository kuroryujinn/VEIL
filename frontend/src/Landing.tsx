import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Activity, ArrowDown, ArrowRight, ArrowUpRight, BookOpen, CalendarClock, ChevronDown, GitFork, Layers3, LockKeyhole, Menu, ShieldCheck, Waypoints } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnalyticsPanel, Dashboard, OrbitArt, PositionCard, PositionRows, PositionsPanel, SettlementRows, TransactionDemo, TrancheIcon, Trend, trancheNames, type Tranche } from './Phone'
import { Launch, Mark, Wordmark } from './ui'
import { useFeatureIndex, useLandingMotion } from './landingMotion'

const repository = 'https://github.com/kuroryujinn/VEIL'
const support = repository + '/issues'
const zama = 'https://docs.zama.org/protocol'

const trancheCopy = {
  Alpha: { role: 'First-loss tranche', description: 'Alpha absorbs losses first and receives the remaining gains after Prime’s period target and applicable fees.', yield: 'Residual gains', loss: 'Absorbs losses first' },
  Prime: { role: 'Yield-priority tranche', description: 'Prime receives available gains first, up to its period target. Losses reach Prime after Alpha is exhausted.', yield: 'First claim on available gains', loss: 'Absorbs losses after Alpha' },
}

const features = [
  { title: 'Confidential positions', copy: 'The proposed Zama integration keeps individual balances and request amounts encrypted.', icon: LockKeyhole, route: 'positions' },
  { title: 'Two-leg routing', copy: 'Each request uses two encrypted legs. A zero-amount decoy helps conceal the selected tranche.', icon: Waypoints, route: 'tranches' },
  { title: 'Public settlement', copy: 'Batch totals, vault accounting and settlement remain visible for independent reconciliation.', icon: ShieldCheck, route: 'transparency' },
]

function RevealWords({ lines }: { lines: string[] }) {
  return <><span className="sr-only">{lines.join(' ')}</span><span aria-hidden="true" className="word-lines">
    {lines.map(line => <span className="word-line" key={line}>{line.split(' ').map((word, index) => <span className="word-mask" key={index}><span data-word>{word}</span></span>)}</span>)}
  </span></>
}

function SectionHeading({ label, lines, children, centered = false }: { label: string; lines: string[]; children?: ReactNode; centered?: boolean }) {
  return <div className={'section-heading' + (centered ? ' centered' : '')} data-scene>
    <p className="section-label" data-rise>{label}</p>
    <h2><RevealWords lines={lines} /></h2>
    {children && <div className="section-description" data-rise>{children}</div>}
  </div>
}

function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="text-link" to={to}>{children}<ArrowRight size={15} /></Link>
}

function Header() {
  const [menu, setMenu] = useState<'protocol' | 'resources' | null>(null)
  const protocolButton = useRef<HTMLButtonElement>(null)
  const resourcesButton = useRef<HTMLButtonElement>(null)
  const close = () => setMenu(null)
  const activeTrigger = menu === 'protocol' ? protocolButton : resourcesButton
  return <header className="site-header" onPointerLeave={event => {
    if (event.pointerType === 'mouse' && !event.currentTarget.querySelector('.mega-menu[data-open="true"]')?.contains(document.activeElement)) close()
  }} onBlur={event => {
    const next = event.relatedTarget
    const activePanel = event.currentTarget.querySelector('.mega-menu[data-open="true"]')
    if (menu && next !== activeTrigger.current && !activePanel?.contains(next)) close()
  }} onKeyDown={event => {
    if (event.key === 'Escape' && menu) {
      close()
      activeTrigger.current?.focus()
    }
  }}>
    <nav className="site-nav" aria-label="Main navigation">
      <div className="site-nav-left">
        <button data-nav ref={protocolButton} className="nav-trigger" aria-label="Protocol menu" type="button" aria-controls="protocol-menu" aria-expanded={menu === 'protocol'} onClick={() => setMenu(menu === 'protocol' ? null : 'protocol')}><Menu className="nav-menu-icon" size={20} /><span>Protocol</span><ChevronDown size={13} /></button>
        <div className="mega-menu" id="protocol-menu" data-open={menu === 'protocol'} inert={menu !== 'protocol'}>
          <div className="mega-content"><div><p className="section-label">Protocol</p><h2>Explore the vault</h2><p>One pool with two share classes.</p></div>
            <div className="mega-links"><a href="#protocol" onClick={close}>Overview <ArrowUpRight size={15} /></a><a href="#walkthrough" onClick={close}>Deposit walkthrough <ArrowUpRight size={15} /></a><a href="#tranches" onClick={close}>Alpha and Prime <ArrowUpRight size={15} /></a><a href="#faq" onClick={close}>Help center <ArrowUpRight size={15} /></a></div>
          </div>
        </div>
        <button data-nav ref={resourcesButton} className="nav-trigger resources-trigger" type="button" aria-controls="resources-menu" aria-expanded={menu === 'resources'} onClick={() => setMenu(menu === 'resources' ? null : 'resources')}>Resources <ChevronDown size={13} /></button>
        <div className="mega-menu" id="resources-menu" data-open={menu === 'resources'} inert={menu !== 'resources'}>
          <div className="mega-content"><div><p className="section-label">Resources</p><h2>Read the details</h2><p>Review the design and source.</p></div>
            <div className="mega-links"><a href={repository}>Repository <ArrowUpRight size={15} /></a><a href={zama}>Zama documentation <ArrowUpRight size={15} /></a><a href="#faq" onClick={close}>Help center <ArrowUpRight size={15} /></a><a href={support}>Support <ArrowUpRight size={15} /></a></div>
          </div>
        </div>
      </div>
      <div className="center-brand"><Wordmark to="/#home" /></div>
      <div className="site-nav-right" data-nav><a className="header-help" href="#faq" onClick={close}>Help</a><Launch /></div>
    </nav>
  </header>
}

function Segment({ label, options, selected, onSelect }: { label: string; options: readonly [string, string]; selected: number; onSelect: (index: number) => void }) {
  return <div className="segmented" role="group" aria-label={label} data-selected={selected}>
    {options.map((option, index) => <button type="button" key={option} aria-pressed={index === selected} onClick={() => onSelect(index)}>{option}</button>)}
  </div>
}

function Hero() {
  const [selected, setSelected] = useState(0)
  return <section className="hero-panel dark-surface" aria-labelledby="hero-title">
    <div className="hero-copy">
      <p className="section-label" data-hero-copy>Confidential yield vault</p>
      <h1 id="hero-title"><RevealWords lines={['Private positions.', 'Public accountability.']} /></h1>
      <p className="hero-description" data-hero-copy>One pooled vault, two distinct tranches and a public record of how each batch settles.</p>
      <div className="hero-action" data-hero-copy><Launch /></div>
    </div>
    <div className="dashboard-stage"><Dashboard tranche={trancheNames[selected]} /></div>
    <div className="hero-controls" data-hero-copy><a className="hero-scroll" href="#protocol" aria-label="Explore the protocol"><ArrowDown size={16} /></a><Segment label="Dashboard tranche" options={trancheNames} selected={selected} onSelect={setSelected} /></div>
  </section>
}

function Walkthrough() {
  return <section className="page-section" id="protocol">
    <SectionHeading label="The protocol" lines={['Confidential by design.', 'Verifiable at settlement.']} centered>
      <p>Explore how Ephirum separates individual position data from the vault’s public batch accounting.</p>
    </SectionHeading>
    <div className="split feature-split" id="walkthrough">
      <div className="split-copy">
        <SectionHeading label="Deposit walkthrough" lines={['Shield first.', 'Request privately.']}>
          <p>The proposed flow wraps USDC into confidential cUSDC before a user queues a deposit into Alpha or Prime.</p>
        </SectionHeading>
        <TextLink to="/app/positions">Explore positions</TextLink>
      </div>
      <TransactionDemo />
    </div>
  </section>
}

function PreviewCards() {
  const cards = [
    ['Portfolio analytics', 'View activity at the vault level.', <Trend compact />],
    ['Tranche positions', 'See how confidential shares are organized.', <PositionRows />],
    ['Settlement activity', 'Follow the batch through weekly close.', <SettlementRows />],
  ] as const
  return <section className="page-section preview-cards three-grid" aria-label="Example vault workspace views" data-scene>
    {cards.map(([title, description, visual]) => <article className="canvas preview-card" data-rise key={title}>
      <h3>{title}</h3><p>{description}</p>
      <div className="mini-sheet"><span className="demo-chip">Synthetic data</span>{visual}</div>
    </article>)}
  </section>
}

function FeatureIndex() {
  const [active, setActive] = useState('analytics')
  const index = useRef<HTMLElement>(null)
  useFeatureIndex(index, setActive)
  return <section className="page-section feature-index" ref={index} aria-label="Workspace walkthrough">
    <div className="index-sticky">
      <SectionHeading label="Vault workspace" lines={['A clearer view', 'of your position.']} />
      <nav aria-label="Workspace walkthrough">{([['analytics', 'Portfolio analytics', Activity], ['positions', 'Tranche positions', Layers3]] as const).map(([id, label, Icon]) => <a href={'#' + id} key={id} aria-current={active === id ? 'location' : undefined}><Icon size={18} />{label}<ArrowUpRight size={16} /></a>)}</nav>
    </div>
    <div className="index-panels"><AnalyticsPanel /><PositionsPanel /></div>
  </section>
}



function Access() {
  return <section className="page-section split access-split">
    <div className="split-copy"><SectionHeading label="Vault access" lines={['A workspace for', 'confidential yield.']}>
      <p>Explore how balances, positions and settlement fit together in the read-only vault preview.</p>
    </SectionHeading><Launch>Open vault preview</Launch></div>
    <div className="canvas access-canvas" data-scene>
      <div className="access-outline" aria-hidden="true" />
      <div className="access-card-wrap" data-card-art><PositionCard /></div>
      <span className="art-caption" data-rise>Illustrative position card</span>
    </div>
  </section>
}

function PrivacyFeatures() {
  return <section className="dark-surface privacy-section inset-panel">
    <SectionHeading label="Privacy and transparency" lines={['Private where it matters.']} centered>
      <p>Keep individual amounts shielded while publishing the aggregates used to settle the vault.</p>
    </SectionHeading>
    <div className="three-grid dark-feature-grid" data-scene>
      {features.map(({ title, copy, icon: Icon, route }) => <article className="dark-feature" data-rise key={title}>
        <div data-detail className="feature-icon"><Icon size={22} /></div><h3 data-detail>{title}</h3><p data-detail>{copy}</p><div data-detail><TextLink to={'/app/' + route}>Learn more</TextLink></div>
      </article>)}
    </div>
  </section>
}

function Bento() {
  return <section className="page-section bento">
    <SectionHeading label="Inside Ephirum" lines={['One vault, from', 'deposit to settlement.']} centered />
    <div className="bento-pair" data-scene>
      <article className="canvas bento-card bento-deck" data-rise>
        <div><h3>Two share classes</h3><p>Choose between Alpha’s residual gains and Prime’s priority on available gains.</p><TextLink to="/app/tranches">Compare tranches</TextLink></div>
        <div className="bento-card-art" aria-hidden="true"><div data-card-art><PositionCard name="Prime" /></div><div data-card-art><PositionCard name="Alpha" /></div></div>
      </article>
      <article className="canvas bento-card bento-network" data-rise>
        <div><h3>A shared pool</h3><p>Both tranches use the same underlying vault and its proposed lending strategies.</p><TextLink to="/app/strategies">View strategies</TextLink></div>
        <div className="network-art" aria-hidden="true"><div className="network-globe" data-detail /><div className="network-route" data-detail><span className="row-symbol alpha"><TrancheIcon name="Alpha" size={17} /></span>Alpha vault shares</div><div className="network-route" data-detail><span className="row-symbol prime"><TrancheIcon name="Prime" size={17} /></span>Prime vault shares</div></div>
      </article>
    </div>
    <article className="canvas bento-card bento-wide" data-scene>
      <div data-rise><h3>From intake to claim</h3><p>Follow the proposed weekly cycle from encrypted requests through batch settlement and confidential claims.</p><TextLink to="/app/epochs">Explore weekly epochs</TextLink></div>
      <div className="bento-wide-art" data-rise><div className="mini-sheet"><span className="demo-chip">Synthetic data</span><Trend compact /></div><span className="floating-chip" data-detail><LockKeyhole size={13} /> Encrypted requests</span><span className="floating-chip" data-detail><CalendarClock size={13} /> Weekly close</span></div>
    </article>
    <div className="three-grid bento-small" data-scene>
      <article className="canvas bento-card" data-rise><h3>Positions</h3><p>Individual shares</p><div className="mini-sheet"><PositionRows /></div></article>
      <article className="canvas bento-card" data-rise><h3>Privacy</h3><p>Account-level visibility</p><div className="mini-sheet privacy-sheet" data-detail><LockKeyhole size={22} /><span>Position balance</span><strong>••••••</strong></div></article>
      <article className="canvas bento-card" data-rise><h3>Settlement</h3><p>Illustrative batch activity</p><div className="mini-sheet"><SettlementRows /></div></article>
    </div>
  </section>
}

function TrancheArt() {
  return <section className="page-section split tranche-art-section">
    <div className="split-copy"><SectionHeading label="Vault shares" lines={['Two tranches.', 'One underlying', 'vault.']}>
      <p>Alpha takes the first loss. Prime gets the first allocation of available gains, subject to its period target.</p>
    </SectionHeading><a className="button" href="#tranches">Explore tranches <ArrowRight size={15} /></a></div>
    <div className="orbit-stage" data-scene><OrbitArt /></div>
  </section>
}

function TrancheExplorer() {
  const [active, setActive] = useState<Tranche>('Alpha')
  const tabList = useRef<HTMLDivElement>(null)
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const name = event.key === 'Home' ? 'Alpha' : event.key === 'End' ? 'Prime' : active === 'Alpha' ? 'Prime' : 'Alpha'
    setActive(name)
    tabList.current?.querySelector<HTMLButtonElement>('#tab-' + name)?.focus()
  }
  return <section className="page-section explorer" id="tranches">
    <SectionHeading label="Tranche explorer" lines={['Find your place', 'in the vault.']} centered>
      <p>Compare how Alpha and Prime share gains and absorb losses.</p>
    </SectionHeading>
    <div className="explorer-tabs" role="tablist" aria-label="Vault tranches" data-selected={active === 'Alpha' ? 0 : 1} ref={tabList} data-scene>
      {trancheNames.map(name => <button id={'tab-' + name} data-rise type="button" role="tab" key={name} aria-controls={'explorer-' + name} aria-selected={name === active} tabIndex={name === active ? 0 : -1} onClick={() => setActive(name)} onKeyDown={onTabKey}><TrancheIcon name={name} size={17} /> {name}</button>)}
    </div>
    <div className="canvas explorer-canvas" data-scene>
      {trancheNames.map(name => <div className="explorer-panel" id={'explorer-' + name} key={name} role="tabpanel" tabIndex={name === active ? 0 : -1} aria-labelledby={'tab-' + name} aria-hidden={name !== active} inert={name !== active} data-active={name === active}>
        <OrbitArt name={name} /><div className="explorer-copy" data-rise><p className="section-label">{trancheCopy[name].role}</p><h3>{name}</h3><p>{trancheCopy[name].description}</p></div>
      </div>)}
    </div>
  </section>
}

const advantages = [
  ['Shielded amounts', 'Individual request amounts use confidential tokens.', LockKeyhole],
  ['One pooled vault', 'Alpha and Prime share the same underlying strategy pool.', Layers3],
  ['Weekly settlement', 'Eligible requests settle against cash and coverage limits.', CalendarClock],
  ['Public evidence', 'Published aggregates support independent reconciliation.', ShieldCheck],
] as const

function Advantages() {
  return <section className="page-section split advantages">
    <div className="split-copy"><SectionHeading label="Vault design" lines={['Built around', 'clear rules.']}><p>See what stays confidential, what becomes public and when requests settle.</p></SectionHeading><Launch>Open vault preview</Launch></div>
    <div className="advantages-grid" data-scene>{advantages.map(([title, copy, Icon]) => <article className="canvas advantage-card" data-rise key={title}><span className="feature-icon" data-detail><Icon size={21} /></span><h3 data-detail>{title}</h3><p data-detail>{copy}</p></article>)}</div>
  </section>
}

function Comparison() {
  const [selected, setSelected] = useState(0)
  return <section className="dark-surface comparison inset-panel" id="comparison">
    <SectionHeading label="Compare tranches" lines={['Different priorities.', 'A shared vault.']} centered><p>Review the proposed waterfall for available gains and losses.</p></SectionHeading>
    <div className="comparison-toggle" data-scene><div data-rise><Segment label="Compare by" options={['Yield priority', 'Loss order']} selected={selected} onSelect={setSelected} /></div></div>
    <div className="comparison-grid" data-scene>
      {trancheNames.map(name => <article className="comparison-card" key={name} data-rise>
        <div data-detail className="feature-icon"><TrancheIcon name={name} size={23} /></div><h3 data-detail>{name}</h3>
        <p data-detail>{trancheCopy[name].role}</p>
        <p className="comparison-figure" key={selected} aria-live="polite">{selected === 0 ? trancheCopy[name].yield : trancheCopy[name].loss}</p>
        <dl><div data-detail data-emphasis={selected === 0}><dt>Gains</dt><dd>{trancheCopy[name].yield}</dd></div><div data-detail data-emphasis={selected === 1}><dt>Losses</dt><dd>{trancheCopy[name].loss}</dd></div></dl>
        <div data-detail><TextLink to="/app/tranches">View tranche details</TextLink></div>
      </article>)}
    </div>
  </section>
}

const questions = [
  ['Can I deposit today?', 'The local workspace is a read-only preview with a browser wallet connection for BNB Smart Chain Testnet. Illustrations use synthetic data.'],
  ['What stays public?', 'Wallet addresses, public wrap and unwrap amounts, batch aggregates and vault settlement records remain visible. A batch with one participant can expose that participant’s amount.'],
  ['When do redemptions settle?', 'In the proposed weekly cycle, available cash and tranche coverage determine how much can be filled. Unfilled shares can be returned as confidential shares.'],
]

function Footer() {
  return <footer className="site-footer inset-panel">
    <div className="footer-top" data-scene>
      <nav aria-label="Explore" data-rise><h2>Explore</h2><a href="#protocol">Protocol</a><a href="#walkthrough">Deposit walkthrough</a><a href="#tranches">Alpha and Prime</a></nav>
      <nav aria-label="Workspace" data-rise><h2>Workspace</h2><Link to="/app">Vault preview</Link><Link to="/app/positions">Positions</Link><Link to="/app/settings">Wallet settings</Link></nav>
      <nav aria-label="Resources" data-rise><h2>Resources</h2><a href={repository}><GitFork size={14} /> Repository</a><a href={zama}><BookOpen size={14} /> Zama docs</a><a href={support}>Support <ArrowUpRight size={14} /></a></nav>
      <section className="footer-faq" id="faq" data-rise><h2>Help center</h2>{questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={13} /></summary><p>{answer}</p></details>)}</section>
    </div>
    <div className="footer-bottom" data-scene><div data-rise><Wordmark to="/#home" /></div><a data-rise href={support}>Contact support <ArrowUpRight size={14} /></a></div>
  </footer>
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null)
  useLandingMotion(root)
  return <div className="landing" ref={root}>
    <a className="skip-link" href="#home">Skip to main content</a>
    <div className="brand-opening" aria-hidden="true"><span><Mark size={34} /> Ephirum</span></div>
    <Header />
    <main id="home"><Hero /><Walkthrough /><PreviewCards /><FeatureIndex /><Access /><PrivacyFeatures /><Bento /><TrancheArt /><TrancheExplorer /><Advantages /><Comparison /></main>
    <Footer />
  </div>
}
