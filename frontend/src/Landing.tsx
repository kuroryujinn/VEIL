import { useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, BookOpen, ChevronDown, CircleHelp, FileText, GitFork, LockKeyhole, ScanLine, ShieldCheck, Waypoints, Waves } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Illustration } from './Illustration'
import { Phone, Rail } from './Phone'
import { Launch, Mark, Wordmark } from './ui'
import { useLandingMotion } from './landingMotion'

const repository = 'https://github.com/kuroryujinn/VEIL'
const support = repository + '/issues'
const zama = 'https://docs.zama.org/protocol'

const principles = [
  { keyword: 'PRIVATE', label: 'Confidential by design', copy: 'Keep invoice underwriting and proprietary lender terms within their permission boundaries.' },
  { keyword: 'OPTIMIZE', label: 'Collective intelligence', copy: 'Match capital across independent lenders using private rates, capacities and risk conditions.' },
  { keyword: 'VERIFY', label: 'Selective disclosure', copy: 'Enforce exposure policies and release only the compliance outcomes each participant is allowed to see.' },
]

const steps = [
  { label: 'Borrower · Origination', title: 'Register and attest an invoice.', copy: 'Enter invoice details, a funding target and maturity. A buyer attestation opens the request to lender offers.' },
  { label: 'Lender · Private terms', title: 'Submit confidential terms.', copy: 'Set the rate, available capacity and risk policy for the request. Each lender sees only its own submission.' },
  { label: 'Nexus · Allocation', title: 'Optimize the allocation.', copy: 'Nexus matches the request against eligible capital and exposure limits. The borrower sees the aggregate result.' },
  { label: 'Flow · Settlement', title: 'Fund and repay.', copy: 'Review authorized aggregate terms, accept an allocation and follow the funding and repayment state.' },
]

const questions = [
  ['How is an invoice attested?', 'A buyer attestation confirms the invoice before it opens for funding. In the demo, the borrower can record a simulated buyer attestation.'],
  ['What is fully homomorphic encryption?', 'FHE lets a system compute on encrypted inputs. Zama FHE is the proposed foundation for confidential computation. This browser demo uses synthetic plaintext fixtures.'],
  ['What can lenders see?', 'Lenders see their own submitted rate, capacity, policy and allocation. Borrowers see the authorized aggregate, and observers see permitted status and policy information.'],
  ['How does Nexus allocate capital?', 'The demo prioritizes lower-cost eligible offers within capacity and exposure limits, then checks the aggregate cost ceiling. If 100 units are requested and only 95 qualify, nothing settles.'],
  ['How are exposure limits enforced?', 'Pulse limits each allocation to the lender’s exposure headroom. Cortex evaluates maturity eligibility. Sentinel displays the permitted process outcomes.'],
  ['How do settlement and repayment work?', 'A successful allocation awaits borrower acceptance. Flow shows funding confirmation, outstanding obligations, repayment and any available refund or claim. All these actions are simulated.'],
  ['Is Ephirum live on testnet?', 'The wallet can connect to BNB Smart Chain Testnet. The credit prototype runs locally and has no deployed contracts or live transfers.'],
]

function Ticker() {
  return <div className="ticker" aria-hidden="true"><div className="ticker-track">
    {[0, 1].map(group => <div className="ticker-group" key={group}>
      {Array.from({ length: 4 }, (_, i) => <span key={i}>PRIVATE CAPITAL <b>✦</b> COLLECTIVE INTELLIGENCE <b>✦</b> VERIFIABLE TRUST <b>✦</b> </span>)}
    </div>)}
  </div></div>
}

function Coin({ position }: { position: string }) {
  return <div className={'coin-position ' + position} aria-hidden="true"><div className="coin-entrance"><div className="coin"><span><Mark size={30} /></span></div></div></div>
}

function Hero() {
  const motionRoot = useRef<HTMLDivElement>(null)
  useLandingMotion(motionRoot)
  return <div className="landing" ref={motionRoot}>
    <header className="landing-nav">
      <Wordmark />
      <a className="nav-mark" href="#home" aria-label="Back to top"><Mark size={28} /></a>
      <nav aria-label="Main"><a href="#protocol">Protocol</a><Launch to="/app/settings">Connect wallet</Launch></nav>
    </header>
    <main id="home">
      <section className="hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <p className="eyebrow"><span /> Confidential institutional credit</p>
          <h1 id="hero-heading" aria-label="Private capital."><span aria-hidden="true">{Array.from('PRIVATE CAPITAL.').map((letter, i) => <span key={i}>{letter === ' ' ? '\u00a0' : letter}</span>)}</span></h1>
          <div className="hero-action"><Launch /></div>
        </div>
        <div className="hero-stage">
          <Ticker />
          <div className="hero-coins" aria-hidden="true"><Coin position="coin-left" /><Coin position="coin-small" /><Coin position="coin-right" /><Coin position="coin-edge" /></div>
          <div className="hero-device hero-device-left"><div className="hero-device-frame"><Phone step={0} /></div></div>
          <div className="hero-device hero-device-right"><div className="hero-device-frame"><Phone step={1} /></div></div>
          <a className="scroll-cue" href="#protocol">Explore the protocol <ArrowDown size={14} /></a>
          <span className="hero-demo">INTERACTIVE CREDIT DEMO</span>
        </div>
      </section>
      <Manifesto />
      <Principles />
      <Walkthrough />
      <Faq />
    </main>
    <Footer />
  </div>
}

const modules = [
  ['Nexus', Waypoints], ['Cortex', ScanLine], ['Pulse', Waves], ['Sentinel', ShieldCheck], ['Flow', FileText],
] as const

function Manifesto() {
  return <section className="manifesto" id="protocol" aria-labelledby="manifesto-heading">
    <p className="eyebrow"><span /> The Ephirum protocol</p>
    <h2 id="manifesto-heading">
      <span className="manifesto-mask"><span>CAPITAL WITHOUT</span></span>
      <span className="manifesto-mask"><span>COMPROMISING</span></span>
      <span className="manifesto-mask"><span>CONFIDENTIALITY<span className="manifesto-dot">.</span></span></span>
    </h2>
    {modules.map(([name, Icon], index) => <div key={name} className={'module-position module-' + index}><Link className="module" to={'/app/' + name.toLowerCase()}><Icon size={15} />{name}</Link></div>)}
  </section>
}

function Principles() {
  return <section aria-label="Protocol principles" className="principles scroll-stage">
    <div className="sticky-stage principle-stage">
      <div className="principle-visual">
        <p className="eyebrow"><span /> Protocol principles</p>
        {principles.map(({ keyword }, i) => <div key={keyword} className="scene" aria-hidden={i !== 0}><Illustration scene={i} /></div>)}
        <div className="visual-index"><Mark size={18} /><span>FIG. <span className="figure-number">01</span> / 03</span></div>
      </div>
      <div className="principle-list">
        {principles.map(({ keyword, label, copy }, i) => <article key={keyword} className="principle">
          <div className="mobile-scene"><Illustration scene={i} /></div>
          <p className="eyebrow">{label}</p><h2>{keyword}</h2><p>{copy}</p>
        </article>)}
      </div>
    </div>
  </section>
}

function Walkthrough() {
  return <section className="walkthrough scroll-stage" aria-label="Product walkthrough" id="walkthrough">
    <div className="sticky-stage walk-stage">
      <Rail labels={steps.map(step => step.title)} />
      <div className="walk-screen">{steps.map(({ title }, i) => <div className="walk-phone" key={title}><Phone step={i} /></div>)}</div>
      <div className="walk-copy">
        <p className="eyebrow"><span /> From invoice to settlement</p>
        <div className="walk-steps">
          {steps.map(({ label, title, copy }, i) => <article className="walk-step" key={title}>
            <div className="mobile-phone"><Phone step={i} /></div>
            <p className="eyebrow step-label"><b className="inline-step">0{i + 1} / </b>{label}</p><h2>{title}</h2><p>{copy}</p>
          </article>)}
        </div>
        <Launch>Try the demo</Launch>
      </div>
    </div>
  </section>
}

function Faq() {
  const [open, setOpen] = useState<number | null>(null)
  return <section className="faq" id="faq" aria-labelledby="faq-heading">
    <div className="faq-intro"><p className="eyebrow"><span /> Support</p><h2 id="faq-heading">Frequently asked questions.</h2><a className="button" href={support}>Get in touch <ArrowUpRight size={15} /></a></div>
    <div className="faq-list">{questions.map(([question, answer], i) => <div key={question} className="faq-item">
      <h3><button id={'faq-question-' + i} aria-controls={'faq-answer-' + i} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{question}<ChevronDown size={17} /></button></h3>
      <div id={'faq-answer-' + i} aria-labelledby={'faq-question-' + i} aria-hidden={open !== i} className="faq-answer"><div><p>{answer}</p></div></div>
    </div>)}</div>
  </section>
}

function Footer() {
  return <div className="footer-stage"><div className="footer-strip"><Ticker /></div><footer className="landing-footer">
    <Mark size={37} /><p className="eyebrow">Contact Ephirum</p><a className="footer-contact" href={support}>Get in touch <ArrowUpRight /></a>
    <nav aria-label="Footer"><a href="#protocol">Protocol</a><a href="#walkthrough">How it works</a><a href="#faq">FAQ</a><Link to="/app">Launch app</Link></nav>
    <div className="footer-bottom"><div className="footer-divider" /><a href={repository}><GitFork size={16} /> Repository</a><a href={zama}><BookOpen size={16} /> Zama docs</a><a href="#faq"><CircleHelp size={16} /> Help center</a><Link to="/app/settings"><LockKeyhole size={16} /> Wallet settings</Link></div>
  </footer></div>
}

export default Hero
