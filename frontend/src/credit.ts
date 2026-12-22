export const lenders = ['Lender A', 'Lender B', 'Lender C'] as const
export type Lender = (typeof lenders)[number]
export type Role = 'Borrower' | Lender | 'Observer'
export type Status = 'Registered' | 'Attested / open' | 'Allocating' | 'Awaiting acceptance' | 'Funding' | 'Active' | 'Overdue' | 'Repaid' | 'Expired' | 'Failed'

export interface Invoice {
  reference: string
  face: number
  target: number
  maturity: string
  maxRate: number
}
export interface Offer {
  rate: number
  capacity: number
  exposure: number
  maxTerm: number
}
export interface Credit {
  invoice: Invoice
  status: Status
  offers: Partial<Record<Lender, Offer>>
  allocations: Partial<Record<Lender, number>>
  rate: number
  log: Status[]
  escrowClaims: Lender[]
  repaymentClaims: Lender[]
  repaymentCost: number
  termDays: number
}

export function termDate(days: number) {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const sampleInvoice = { reference: 'INV–0100', face: 100, target: 100, maturity: termDate(30), maxRate: 700 }

export function register(invoice: Invoice): Credit {
  const today = termDate(0)
  if (!invoice.reference.trim() || ![invoice.face, invoice.target, invoice.maxRate].every(Number.isSafeInteger)
    || invoice.target < 1 || invoice.target > invoice.face || invoice.maxRate < 1 || invoice.maxRate > 10_000
    || !/^\d{4}-\d{2}-\d{2}$/.test(invoice.maturity) || !(Date.parse(invoice.maturity) > Date.parse(today))) {
    throw new Error('Enter a valid reference, positive whole-unit amounts, future maturity and rate in basis points.')
  }
  return {
    invoice, status: 'Registered', offers: {}, allocations: {}, rate: 0, log: ['Registered'], escrowClaims: [], repaymentClaims: [], repaymentCost: 0,
    termDays: (Date.parse(invoice.maturity) - Date.parse(today)) / 86_400_000,
  }
}

export function submitOffer(credit: Credit, lender: Lender, offer: Offer): Credit {
  if (credit.status !== 'Attested / open') throw new Error('Offers are closed.')
  if (![offer.rate, offer.capacity, offer.exposure, offer.maxTerm].every(value => Number.isSafeInteger(value) && value > 0)
    || offer.rate > 10_000 || offer.capacity > 1_000_000 || offer.exposure > 1_000_000 || offer.maxTerm > 3650) {
    throw new Error('Enter whole numbers within the offer limits.')
  }
  return { ...credit, offers: { ...credit.offers, [lender]: offer } }
}

const transitions: Record<Status, Status[]> = {
  Registered: ['Attested / open', 'Expired'],
  'Attested / open': ['Allocating', 'Expired'],
  Allocating: ['Awaiting acceptance', 'Failed', 'Expired'],
  'Awaiting acceptance': ['Funding', 'Expired'],
  Funding: ['Active', 'Failed', 'Expired'],
  Active: ['Overdue', 'Repaid'],
  Overdue: ['Repaid'],
  Repaid: [],
  Expired: [],
  Failed: [],
}

export function advance(credit: Credit, status: Status): Credit {
  if (!transitions[credit.status].includes(status) || (credit.status === 'Allocating' && status !== 'Expired')) {
    throw new Error('This action is unavailable at the current stage.')
  }
  if (status === 'Allocating' && !Object.keys(credit.offers).length) throw new Error('Submit at least one offer first.')
  return {
    ...credit, status, log: [...credit.log, status],
    ...(status === 'Expired' || status === 'Failed' ? { allocations: {}, rate: 0, repaymentCost: 0 } : {}),
  }
}

export function compute(credit: Credit): Credit {
  if (credit.status !== 'Allocating') throw new Error('Start allocation first.')
  const eligible = lenders.flatMap(lender => {
    const offer = credit.offers[lender]
    return offer && offer.maxTerm >= credit.termDays ? [{ lender, ...offer }] : []
  }).sort((a, b) => a.rate - b.rate)
  let remaining = credit.invoice.target
  let totalCost = 0n
  const allocations: Credit['allocations'] = {}
  for (const offer of eligible) {
    const amount = Math.min(remaining, offer.capacity, offer.exposure)
    allocations[offer.lender] = amount
    remaining -= amount
    totalCost += BigInt(amount) * BigInt(offer.rate)
    if (!remaining) break
  }
  const target = BigInt(credit.invoice.target)
  const full = remaining === 0 && totalCost <= target * BigInt(credit.invoice.maxRate)
  const status = full ? 'Awaiting acceptance' : 'Failed'
  return { ...credit, status, log: [...credit.log, status], allocations: full ? allocations : {}, rate: full ? Number(totalCost) / credit.invoice.target : 0, repaymentCost: full ? Number(totalCost) / 10_000 : 0 }
}

export function lenderPosition(credit: Credit, lender: Lender) {
  const offer = credit.offers[lender]
  const allocated = credit.allocations[lender] ?? 0
  const funded = ['Active', 'Overdue', 'Repaid'].includes(credit.status)
  const released = funded || ['Failed', 'Expired'].includes(credit.status)
  const escrow = credit.escrowClaims.includes(lender) ? 0 : (offer?.capacity ?? 0) - (funded ? allocated : 0)
  const availableEscrow = released ? escrow : 0
  const repayment = credit.status === 'Repaid' && !credit.repaymentClaims.includes(lender)
    ? allocated + allocated * (offer?.rate ?? 0) / 10_000 : 0
  return { allocated, escrow, availableEscrow, repayment, claim: availableEscrow + repayment }
}

export function recover(credit: Credit, lender: Lender): Credit {
  const { availableEscrow, repayment, claim } = lenderPosition(credit, lender)
  if (!claim) throw new Error('There is no available claim for this lender.')
  return {
    ...credit,
    escrowClaims: availableEscrow ? [...credit.escrowClaims, lender] : credit.escrowClaims,
    repaymentClaims: repayment ? [...credit.repaymentClaims, lender] : credit.repaymentClaims,
  }
}

export function fixture(shortfall: boolean): Credit {
  const credit = advance(register(sampleInvoice), 'Attested / open')
  lenders.forEach((lender, index) => {
    const capacity = [40, 50, shortfall ? 5 : 10][index]
    credit.offers[lender] = { rate: [410, 480, 520][index], capacity, exposure: capacity, maxTerm: 60 }
  })
  return credit
}

export const units = (amount: number) => new Intl.NumberFormat('en', { maximumFractionDigits: 4 }).format(amount)
export const percent = (basisPoints: number) => (basisPoints / 100).toFixed(2) + '%'
export const principal = (credit: Credit) => ['Active', 'Overdue'].includes(credit.status) ? credit.invoice.target : 0
export const payoff = (credit: Credit) => credit.invoice.target + credit.repaymentCost
