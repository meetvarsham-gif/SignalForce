import type { Band, Outcome } from './types'

export const fmt = {
  num: (v: number | null | undefined, d = 1) => (v == null || Number.isNaN(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })),
  int: (v: number | null | undefined) => (v == null ? '—' : Math.round(v).toLocaleString('en-US')),
  pct: (v: number | null | undefined, d = 1) => (v == null ? '—' : `${v.toFixed(d)}%`),
  money: (v: number | null | undefined) => {
    if (v == null) return '—'
    const a = Math.abs(v)
    if (a >= 1e9) return `$${(v / 1e9).toFixed(1)}B`
    if (a >= 1e6) return `$${(v / 1e6).toFixed(1)}M`
    if (a >= 1e3) return `$${(v / 1e3).toFixed(0)}K`
    return `$${v.toFixed(0)}`
  },
  date: (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'),
  ago: (s: string | null | undefined) => {
    if (!s) return '—'
    const diff = (Date.now() - new Date(s).getTime()) / 1000
    if (diff < 60) return 'just now'
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
    return `${Math.floor(diff / 86400)}d ago`
  },
}

// Outcome visual language — maps the five commercial outcomes onto the design tokens.
export const OUTCOME_STYLE: Record<Outcome, { color: string; soft: string; band: Band; short: string; icon: string }> = {
  'Reusable Asset': { color: '#047857', soft: '#D1FAE5', band: 'Advance', short: 'Reusable', icon: '◆' },
  'Customer Pilot': { color: '#059669', soft: '#ECFDF5', band: 'Advance', short: 'Pilot', icon: '▲' },
  'MVP Build': { color: '#2563EB', soft: '#EFF4FF', band: 'Advance', short: 'MVP', icon: '■' },
  Incubate: { color: '#D97706', soft: '#FFFBEB', band: 'Incubate', short: 'Incubate', icon: '●' },
  Archive: { color: '#E11D48', soft: '#FFF1F2', band: 'Retire', short: 'Archive', icon: '▼' },
}

export const BAND_STYLE: Record<Band, { color: string; soft: string; ring: string; label: string }> = {
  Advance: { color: '#059669', soft: '#ECFDF5', ring: 'rgba(5,150,105,0.25)', label: 'Move Forward' },
  Incubate: { color: '#D97706', soft: '#FFFBEB', ring: 'rgba(217,119,6,0.25)', label: 'Pause & Sharpen' },
  Retire: { color: '#E11D48', soft: '#FFF1F2', ring: 'rgba(225,29,72,0.25)', label: 'Retire' },
}

export const SEGMENT_COLORS = { Enterprise: '#0F2942', 'Mid-Market': '#2563EB', SMB: '#93C5FD' } as const

export function readinessColor(r: number) {
  if (r >= 70) return '#059669'
  if (r >= 55) return '#2563EB'
  if (r >= 40) return '#D97706'
  return '#E11D48'
}
