import { ArrowDownLeft, ArrowUpRight, Check, FileText, Fingerprint, Grid2X2, Layers3, LockKeyhole, Signal, Wallet, Workflow } from 'lucide-react'
import { Mark } from './ui'

const phoneStates = [
  { label: 'BORROWER WORKSPACE', title: 'New invoice', caption: 'FUNDING TARGET', value: '100.00', button: 'Register invoice', icon: FileText },
  { label: 'LENDER WORKSPACE', title: 'Private offer', caption: 'AVAILABLE CAPACITY', value: '50.00', button: 'Submit private terms', icon: LockKeyhole },
  { label: 'NEXUS ALLOCATION', title: 'Allocation', caption: 'AGGREGATE MATCH', value: '100.00', button: 'Review aggregate terms', icon: Workflow },
  { label: 'FLOW SETTLEMENT', title: 'Settlement', caption: 'OUTSTANDING PRINCIPAL', value: '100.00', button: 'View repayment', icon: ArrowDownLeft },
]

export function Phone({ step }: { step: number }) {
  const state = phoneStates[step]
  const Icon = state.icon
  return <div className={'phone phone-' + step} aria-hidden="true">
    <div className="phone-status"><span>9:41</span><span className="phone-camera" /><Signal size={13} /></div>
    <div className="phone-brand"><Mark size={16} /> EPHIRUM<span>DEMO</span></div>
    <div className="phone-title"><span className="micro">{state.label}</span><strong>{state.title}</strong></div>
    <div className="phone-feature">
      <Icon size={19} strokeWidth={1.4} />
      <span className="micro">{state.caption}</span>
      <div>{state.value}<small> units</small></div>
    </div>
    <div className="phone-detail">
      {step === 0 && <><div><span>Invoice reference</span><b>INV–0100</b></div><div><span>Buyer attestation</span><b><Check size={11} /> Recorded</b></div><div><span>Term</span><b>30 days</b></div></>}
      {step === 1 && <><div><span>Rate</span><b><LockKeyhole size={10} /> Concealed</b></div><div><span>Policy limits</span><b><LockKeyhole size={10} /> Concealed</b></div><div><span>Offer scope</span><b>Owner only</b></div></>}
      {step === 2 && <><div><span>Offers received</span><b>3</b></div><div><span>Exposure check</span><b><Check size={11} /> Complete</b></div><div><span>Next action</span><b>Acceptance</b></div></>}
      {step === 3 && <><div><span>Funding</span><b><Check size={11} /> Confirmed</b></div><div><span>Aggregate due</span><b>104.56 units</b></div><div><span>Repayment</span><b>Upcoming</b></div></>}
    </div>
    {step === 2 && <div className="phone-match" aria-hidden="true"><span>AGGREGATE COVERAGE</span><div><i /><i /><i /><i /><i /></div></div>}
    <div className="phone-cta">{state.button}<ArrowUpRight size={12} /></div>
    <div className="phone-tabs"><Grid2X2 /><Layers3 /><Wallet /><Fingerprint /></div>
    <div className="phone-home" />
  </div>
}

export function Rail({ labels }: { labels: string[] }) {
  return <nav className="rail" aria-label="Walkthrough stages">
    <div className="rail-track" aria-hidden="true"><i /></div>
    {labels.map((label, i) => <button key={label} type="button" aria-label={label} aria-current={i === 0 ? 'step' : undefined}><i /></button>)}
  </nav>
}
