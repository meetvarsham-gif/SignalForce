import {
  Bar, BarChart, Cell, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { OUTCOME_STYLE, SEGMENT_COLORS, readinessColor } from '@/lib/format'
import type { Feature, Outcome, Segment } from '@/lib/types'
import { FEATURE_LABELS } from '@/lib/types'
import { ChartTooltip } from './ui'

/* Commercial readiness distribution — one bar per outcome, color-coded. */
export function OutcomeBars({ counts, onSelect, active }: { counts: Record<Outcome, number>; onSelect?: (o: Outcome) => void; active?: Outcome | null }) {
  const data = (Object.keys(counts) as Outcome[]).map((o) => ({ name: OUTCOME_STYLE[o].short, outcome: o, value: counts[o], fill: OUTCOME_STYLE[o].color }))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#94A3B8' }} />
        <Tooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} content={<ChartTooltip />} />
        <Bar dataKey="value" name="Concepts" radius={[6, 6, 0, 0]} onClick={(d: any) => onSelect?.(d.outcome)} cursor={onSelect ? 'pointer' : 'default'}>
          {data.map((d, i) => <Cell key={i} fill={d.fill} opacity={active && active !== d.outcome ? 0.35 : 1} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* Global feature importance — horizontal bars. */
export function ImportanceBars({ items }: { items: { feature: string; label: string; importance: number }[] }) {
  const data = [...items].sort((a, b) => b.importance - a.importance).map((d) => ({ ...d, pct: d.importance * 100 }))
  return (
    <ResponsiveContainer width="100%" height={248}>
      <BarChart layout="vertical" data={data} margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
        <XAxis type="number" hide domain={[0, 'dataMax']} />
        <YAxis type="category" dataKey="label" width={118} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#334155' }} />
        <Tooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} content={<ChartTooltip formatter={(v: number) => `${v.toFixed(1)}%`} />} />
        <Bar dataKey="pct" name="Importance" radius={[0, 6, 6, 0]} fill="#2563EB" barSize={16}>
          {data.map((_, i) => <Cell key={i} fill={i === 0 ? '#1D4ED8' : '#2563EB'} opacity={1 - i * 0.07} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* Segment readiness comparison — grouped bars across segments. */
export function SegmentBars({ rows }: { rows: { segment: Segment; readiness: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <XAxis dataKey="segment" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
        <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#94A3B8' }} />
        <Tooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} content={<ChartTooltip />} />
        <Bar dataKey="readiness" name="Readiness" radius={[6, 6, 0, 0]} barSize={46}>
          {rows.map((r, i) => <Cell key={i} fill={SEGMENT_COLORS[r.segment]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* Feature radar for a single concept. */
export function FeatureRadar({ scores, color = '#2563EB' }: { scores: Record<Feature, number>; color?: string }) {
  const data = (Object.keys(scores) as Feature[]).map((f) => ({ feature: FEATURE_LABELS[f].split(' ')[0], value: scores[f] }))
  return (
    <ResponsiveContainer width="100%" height={260}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="#E2E8F0" />
        <PolarAngleAxis dataKey="feature" tick={{ fontSize: 11, fill: '#64748B' }} />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
        <Radar name="Score" dataKey="value" stroke={color} fill={color} fillOpacity={0.18} />
        <Tooltip content={<ChartTooltip />} />
      </RadarChart>
    </ResponsiveContainer>
  )
}

/* Tiny readiness sparkbars used in tables / cards. */
export function MiniReadiness({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: readinessColor(value) }} />
      </div>
      <span className="num text-xs text-ink-3">{value.toFixed(1)}</span>
    </div>
  )
}
