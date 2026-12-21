import { Activity, AlertTriangle, ArrowRight, Boxes, Database, Gauge } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { ImportanceBars, MiniReadiness, OutcomeBars } from '@/components/charts'
import {
  AnimatedNumber, BandBadge, Card, ConfidencePill, ErrorState, LoadingState, OutcomeBadge, PageHeader, Rise, Stagger,
} from '@/components/ui'
import { BAND_STYLE, fmt } from '@/lib/format'
import { api } from '@/lib/api'
import { useApi } from '@/lib/useApi'
import type { Outcome } from '@/lib/types'

export default function Overview() {
  const { data, error, loading, reload } = useApi(api.dashboard)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  const header = (
    <PageHeader
      eyebrow="Executive overview"
      title="Portfolio command center"
      subtitle={data
        ? <>Commercialization verdicts across {data.kpis.total_concepts} AI concepts and {fmt.int(data.kpis.total_observations)} customer observations.</>
        : 'Commercialization verdicts across the live AI concept portfolio.'}
      actions={<Link to="/app/portfolio" className="btn-outline">Open portfolio <ArrowRight className="h-4 w-4" /></Link>}
    />
  )

  if (loading) return <>{header}<Card><LoadingState /></Card></>
  if (error || !data) return <>{header}<Card><ErrorState message={error ?? 'No data returned.'} onRetry={reload} /></Card></>

  const k = data.kpis
  const rows = outcome ? data.leaderboard.filter((c) => c.outcome === outcome) : data.leaderboard

  return (
    <>
      {header}

      <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi icon={Boxes} label="Concepts analyzed" value={k.total_concepts} foot={`${k.advance_count} ready to advance`} />
        <Kpi icon={Database} label="Observations" value={k.total_observations} foot="demo · sandbox · commercial" />
        <Kpi icon={Gauge} label="Mean readiness" value={k.mean_readiness} decimals={1} foot="0–100 scale" />
        <Kpi icon={Activity} label="Mean confidence" value={k.mean_confidence} decimals={1} suffix="%" foot="max class probability" />
        <Kpi icon={AlertTriangle} label="Review queue" value={k.review_count} tone={k.review_count ? 'warn' : 'ok'} foot="borderline concepts" />
      </Stagger>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Card title="Commercial readiness distribution" subtitle="Click a bar to filter the leaderboard below">
          <OutcomeBars counts={data.outcome_counts} active={outcome} onSelect={(o) => setOutcome(outcome === o ? null : o)} />
        </Card>
        <Card title="Global feature importance" subtitle="Relative weight of the 8 engineered features"
          actions={<Link to="/app/analytics" className="btn-ghost h-8 px-2 text-xs">Details <ArrowRight className="h-3.5 w-3.5" /></Link>}>
          <ImportanceBars items={data.feature_importance} />
        </Card>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {(['Advance', 'Incubate', 'Retire'] as const).map((b) => {
          const list = data.leaderboard.filter((c) => c.band === b)
          const s = BAND_STYLE[b]
          return (
            <div key={b} className="card card-hover p-4" style={{ borderTop: `3px solid ${s.color}` }}>
              <div className="flex items-center justify-between">
                <BandBadge band={b} />
                <span className="num text-2xl font-semibold text-ink">{list.length}</span>
              </div>
              <div className="mt-3 space-y-1.5">
                {list.length === 0 && <p className="text-xs text-ink-4">No concepts in this band.</p>}
                {list.map((c) => (
                  <div key={c.concept_id} className="flex items-center justify-between text-[13px]">
                    <span className="truncate text-ink-2">{c.concept_name}</span>
                    <span className="num text-ink-4">{c.readiness.toFixed(0)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 border-t border-hair pt-2 text-xs text-ink-3">
                {fmt.money(list.reduce((sum, c) => sum + c.expected_value, 0))} expected value
              </div>
            </div>
          )
        })}
      </div>

      <Card className="mt-4" title="Concept leaderboard" subtitle={outcome ? `Filtered to ${outcome}` : 'Ranked by commercialization readiness'} pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-hair">
                <th className="th">#</th>
                <th className="th">Concept</th>
                <th className="th">Readiness</th>
                <th className="th">Confidence</th>
                <th className="th">Outcome</th>
                <th className="th">Band</th>
                <th className="th text-right">Expected value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.concept_id} className="border-b border-hair/60 last:border-0 hover:bg-slate-50/70">
                  <td className="td num text-ink-4">{c.rank}</td>
                  <td className="td">
                    <div className="font-medium text-ink">{c.concept_name}</div>
                    <div className="text-xs text-ink-4">{c.industry} · {c.problem_area}</div>
                  </td>
                  <td className="td"><MiniReadiness value={c.readiness} /></td>
                  <td className="td"><ConfidencePill value={c.confidence} borderline={c.needs_review} /></td>
                  <td className="td"><OutcomeBadge outcome={c.outcome} size="sm" /></td>
                  <td className="td"><BandBadge band={c.band} /></td>
                  <td className="td num text-right font-medium text-ink">{fmt.money(c.expected_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

function Kpi({ icon: Icon, label, value, decimals = 0, suffix = '', foot, tone = 'default' }: {
  icon: LucideIcon; label: string; value: number; decimals?: number; suffix?: string; foot?: string; tone?: 'default' | 'warn' | 'ok'
}) {
  const accent = tone === 'warn' ? 'text-incubate bg-incubate-50' : tone === 'ok' ? 'text-pilot bg-pilot-50' : 'text-sapphire bg-sapphire-50'
  return (
    <Rise className="card card-hover p-4">
      <div className="flex items-center justify-between">
        <span className="eyebrow">{label}</span>
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${accent}`}><Icon className="h-4 w-4" /></span>
      </div>
      <div className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-ink">
        <AnimatedNumber value={value} decimals={decimals} suffix={suffix} format={decimals === 0 ? (v) => Math.round(v).toLocaleString('en-US') : undefined} />
      </div>
      {foot && <div className="mt-0.5 text-xs text-ink-4">{foot}</div>}
    </Rise>
  )
}
