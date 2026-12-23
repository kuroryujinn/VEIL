import { useId, useState } from 'react'
import { Activity, ArrowDownLeft, ArrowUpRight, Check, CircleDollarSign, Grid2X2, Layers3, LockKeyhole, RotateCcw, ShieldCheck, Wallet } from 'lucide-react'
import { Mark } from './ui'

export const trancheNames = ['Alpha', 'Prime'] as const
export type Tranche = typeof trancheNames[number]

export function TrancheIcon({ name, size = 20 }: { name: Tranche; size?: number }) {
  return name === 'Alpha' ? <Layers3 size={size} strokeWidth={1.45} /> : <ShieldCheck size={size} strokeWidth={1.45} />
}

const trend = [
  'M0 138 24 129 48 134 72 113 96 118 120 102 144 111 168 105 192 77 216 88 240 66 264 73 288 59 312 76 336 53 360 58 384 44 408 56 432 23 456 35 480 25',
  'M0 147 24 143 48 124 72 133 96 113 120 121 144 103 168 93 192 103 216 80 240 91 264 70 288 60 312 71 336 49 360 57 384 34 408 42 432 29 456 34 480 18',
]

export function Trend({ range = 0, compact = false }: { range?: number; compact?: boolean }) {
  const gradient = useId()
  return <div className={'trend' + (compact ? ' trend-compact' : '')}>
    <svg viewBox="0 0 480 170" preserveAspectRatio="none" role="img" aria-label="Synthetic aggregate activity line chart">
      <defs><linearGradient id={gradient} x2="0%" y2="100%"><stop stopColor="#a9edb8" stopOpacity=".52" /><stop offset="1" stopColor="#a9edb8" stopOpacity=".055" /></linearGradient></defs>
      <path className="trend-grid" d="M0 23h480M0 70h480M0 117h480M0 164h480" />
      <path data-chart-fill d={trend[range] + ' V170 H0 Z'} fill={'url(#' + gradient + ')'} />
      <path data-chart-line d={trend[range]} fill="none" vectorEffect="non-scaling-stroke" pathLength="1" />
    </svg>
    {!compact && <div className="trend-axis" data-rise><span>{range === 0 ? 'Epoch 01' : 'Epoch 05'}</span><span>{range === 0 ? 'Epoch 04' : 'Epoch 08'}</span><span>{range === 0 ? 'Epoch 07' : 'Epoch 12'}</span></div>}
  </div>
}

export function PositionRows({ values = false }: { values?: boolean }) {
  return <div className="position-rows">{trancheNames.map(name => <div className="preview-row" data-rise key={name}>
    <span className={'row-symbol ' + name.toLowerCase()}><TrancheIcon name={name} size={16} /></span>
    <span><b>{name}</b><small>Confidential shares</small></span>
    <strong>{values ? name === 'Alpha' ? '6,240' : '6,240' : <><LockKeyhole size={12} /> Shielded</>}</strong>
  </div>)}</div>
}

export function SettlementRows() {
  return <div className="settlement-rows">
    <div className="preview-row" data-rise><span className="row-symbol"><ArrowDownLeft size={16} /></span><span><b>Deposit batch</b><small>Example epoch</small></span><strong>Aggregated</strong></div>
    <div className="preview-row" data-rise><span className="row-symbol"><Check size={16} /></span><span><b>Weekly close</b><small>Example epoch</small></span><strong>Finalized</strong></div>
  </div>
}

export function Dashboard({ tranche }: { tranche: Tranche }) {
  return <div className="hero-dashboard">
    <aside className="dashboard-nav" aria-label="Example workspace navigation">
      <div className="dashboard-brand"><Mark size={17} /> Ephirum</div>
      <span className="dash-selected"><Grid2X2 size={14} /> Overview</span>
      <span><Layers3 size={14} /> Tranches</span>
      <span><Wallet size={14} /> Positions</span>
      <span><Activity size={14} /> Epochs</span>
    </aside>
    <div className="dashboard-body">
      <div className="dashboard-heading" data-dash><div><small>Vault workspace</small><h2>Portfolio overview</h2></div><span className="demo-chip">Synthetic data</span></div>
      <div className="dashboard-metrics-preview" data-dash>
        <div><small>Example balance</small><strong><span data-count="12480">12,480</span> <em>cUSDC</em></strong></div>
        <div><small>Selected tranche</small><strong key={tranche} className="dash-tranche"><TrancheIcon name={tranche} size={22} /> {tranche}</strong></div>
      </div>
      <div className="dashboard-lower">
        <div className="dash-panel" data-dash><div className="dash-panel-title"><Activity size={14} /> Aggregate activity</div><Trend compact /></div>
        <div className="dash-panel dash-allocation" data-dash><div className="dash-panel-title"><Layers3 size={14} /> Example allocation</div>
          <div className="dash-ring"><svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="39" /><circle cx="48" cy="48" r="39" pathLength="100" data-ring /></svg><Mark size={25} /></div>
          <div className="ring-legend"><span>Alpha</span><span>Prime</span></div>
        </div>
      </div>
    </div>
  </div>
}

export function TransactionDemo() {
  return <div className="canvas transaction-canvas" data-transaction>
    <div className="transaction-label"><span className="demo-chip">Illustrative only</span><button className="replay" type="button" data-replay><RotateCcw size={14} /> Replay</button></div>
    <div className="transaction-card">
      <div className="transaction-head" data-demo-item><span className="row-symbol"><ArrowDownLeft size={19} /></span><div><b>Confidential deposit</b><small>Shield, then request</small></div></div>
      <div className="transaction-amount" data-demo-item><span>Example amount</span><div><strong data-amount>250.00</strong><b><CircleDollarSign size={15} /> cUSDC</b></div></div>
      <div className="preview-row" data-demo-item><span className="row-symbol alpha"><TrancheIcon name="Alpha" size={15} /></span><span><b>Alpha position</b><small>Example account</small></span><LockKeyhole size={15} /></div>
      <div className="demo-action-track"><div className="demo-action" data-demo-action aria-hidden="true">
        <span data-demo-step="request">Simulate deposit <ArrowUpRight size={14} /></span>
        <span data-demo-step="loading"><i className="demo-spinner" /></span>
        <span data-demo-step="done"><Check size={17} /> Simulation complete</span>
      </div></div>
      <p className="demo-action-note">No wallet or transaction required</p>
      <p className="sr-only" data-demo-status role="status" />
    </div>
    <span className="transaction-ghost" aria-hidden="true"><Mark size={240} /></span>
  </div>
}

export function AnalyticsPanel() {
  const [range, setRange] = useState(0)
  return <article id="analytics" className="canvas index-panel" data-index-panel data-scene>
    <div className="index-panel-top" data-rise><span className="row-symbol"><Activity size={21} /></span><span className="demo-chip">Synthetic data</span></div>
    <h3 data-rise>Portfolio analytics</h3>
    <p data-rise>Compare example aggregate activity across weekly epochs.</p>
    <div className="chart-sheet" data-rise>
      <div className="chart-head"><b>Aggregate activity</b><div aria-label="Example epoch range" className="chart-filters">
        {['01–07', '05–12'].map((label, index) => <button type="button" key={label} aria-pressed={range === index} onClick={() => setRange(index)}>{label}</button>)}
      </div></div>
      <Trend range={range} />
    </div>
  </article>
}

export function PositionsPanel() {
  return <article id="positions" className="canvas index-panel" data-index-panel data-scene>
    <div className="index-panel-top" data-rise><span className="row-symbol"><Wallet size={21} /></span><span className="demo-chip">Synthetic data</span></div>
    <h3 data-rise>Tranche positions</h3>
    <p data-rise>Review your own confidential shares in the proposed vault workspace.</p>
    <div className="position-sheet" data-rise>
      <div className="position-balance"><small>Illustrative position balance</small><strong>12,480 <em>example shares</em></strong></div>
      <PositionRows values />
    </div>
  </article>
}

export function PositionCard({ name = 'Alpha' }: { name?: Tranche }) {
  return <div className={'position-card position-card-' + name.toLowerCase()} aria-hidden="true">
    <div className="position-card-top"><span><Mark size={18} /> Ephirum</span><LockKeyhole size={17} /></div>
    <div className="position-etch"><TrancheIcon name={name} size={104} /></div>
    <div className="position-card-foot"><span>Position preview<strong>{name}</strong></span><TrancheIcon name={name} size={20} /></div>
  </div>
}

export function OrbitArt({ name }: { name?: Tranche }) {
  const secondary = name === 'Prime' ? 'Alpha' : 'Prime'
  return <div className={'orbit-art' + (name ? ' orbit-' + name.toLowerCase() : '')} aria-hidden="true">
    <svg className="orbit-lines" viewBox="0 0 500 350">
      <path pathLength="1" data-chart-line d="M29 211c22-69 127-148 239-176 110-28 196-9 191 39s-111 129-222 158C126 261 13 263 29 211Z" />
      <path pathLength="1" data-chart-line d="M64 275C15 225 83 131 203 73c100-48 200-44 238-8s-28 129-147 186C191 301 94 308 64 275Z" />
      <circle cx="416" cy="115" r="5" /><circle cx="77" cy="145" r="4" /><circle cx="287" cy="252" r="6" />
    </svg>
    <div className="coin-wrap coin-small-top" data-coin><div className="medallion"><TrancheIcon name={secondary} size={34} /></div></div>
    <div className="coin-wrap coin-small-bottom" data-coin><div className="medallion"><Mark size={40} /></div></div>
    <div className="coin-wrap coin-large" data-coin><div className="medallion">{name ? <TrancheIcon name={name} size={72} /> : <Mark size={79} />}</div></div>
  </div>
}
