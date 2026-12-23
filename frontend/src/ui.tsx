import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Mark({ size = 24 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.3">
    <path d="M16 1v30M1 16h30M5 5l22 22M27 5 5 27" />
    <path d="M16 5c0 7 4 11 11 11-7 0-11 4-11 11 0-7-4-11-11-11C12 16 16 12 16 5Z" fill="currentColor" />
  </svg>
}

export function Wordmark({ to = '/' }: { to?: string }) {
  return <Link className="wordmark" to={to} aria-label="Ephirum home"><Mark size={18} /> Ephirum</Link>
}

export function Launch({ children = 'Launch app', to = '/app' }: { children?: string; to?: string }) {
  return <Link className="button" to={to}>{children}<ArrowUpRight size={15} /></Link>
}
