import { useMemo, useState } from 'react'
import { FeatureRadar, ImportanceBars, SegmentBars } from '@/components/charts'
import { Card, ErrorState, LoadingState, Meter, PageHeader, Segmented } from '@/components/ui'
import { OUTCOME_STYLE, SEGMENT_COLORS, fmt, readinessColor } from '@/lib/format'
import { api } from '@/lib/api'
import { useApi } from '@/lib/useApi'
import { FEATURE_LABELS, FEATURES, SEGMENTS, type Feature, type Segment } from '@/lib/types'

export default function Analytics() {
  const { data, error, loading, reload } = useApi(api.analytics)
  const [conceptId, setConceptId] = useState<string | null>(null)

  const concepts = data?.concepts ?? []
  const concept = concepts.find((c) => c.concept_id === conceptId) ?? concepts[0]

  // Mean feature score across the portfolio (live aggregate from the model).
  const featureMeans = useMemo(
    () => (data
      ? FEATURES.map((f) => ({ feature: f, label: FEATURE_LABELS[f], mean: data.feature_means[f] })).sort((a, b) => b.mean - a.mean)
      : []),
    [data],
  )

  // Portfolio readiness by segment (live aggregate from the model).
  const segmentMeans = useMemo(
    () => (data ? SEGMENTS.map((seg) => ({ segment: seg, readiness: data.segment_means[seg] })) : []),
    [data],
  )

  const header = (
    <PageHeader
      eyebrow="Analytics"
      title="Signal analytics"
      subtitle="Engagement, repeat usage, revenue potential, strategic fit and feasibility — compared across concepts and customer segments."
    />
  )

  if (loading) return <>{header}<Card><LoadingState /></Card></>
  if (error || !data || !concept) return <>{header}<Card><ErrorState message={error ?? 'No data returned.'} onRetry={reload} /></Card></>

  return (
    <>
      {header}

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Card title="Portfolio readiness by segment" subtitle="Mean commercial readiness across all concepts">
          <SegmentBars rows={segmentMeans} />
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
            {SEGMENTS.map((s) => (
              <span key={s} className="flex items-center gap-1.5 text-xs text-ink-3">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SEGMENT_COLORS[s] }} />{s}
              </span>
            ))}
          </div>
        </Card>

        <Card title="Feature importance" subtitle="Relative weight of the 8 engineered features in the model">
          <ImportanceBars items={data.feature_importance} />
        </Card>
      </div>

      <Card
        className="mt-4"
        title="Concept deep-dive"
        subtitle="Feature profile and segment traction for a single concept"
        actions={
          <Segmented
            id="concept"
            size="sm"
            value={concept.concept_id}
            onChange={setConceptId}
            options={concepts.map((c) => ({ value: c.concept_id, label: c.concept_id }))}
          />
        }
      >
        <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[15px] font-semibold text-ink">{concept.concept_name}</span>
          <span className="text-xs text-ink-4">Recommended outcome · {concept.outcome}</span>
        </div>
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div>
            <div className="eyebrow mb-2">Feature radar</div>
            <FeatureRadar scores={concept.feature_scores} color={OUTCOME_STYLE[concept.outcome].color} />
          </div>
          <div>
            <div className="eyebrow mb-3">Segment readiness</div>
            <div className="space-y-3">
              {SEGMENTS.map((seg: Segment) => (
                <div key={seg}>
                  <div className="mb-1 flex items-center justify-between text-[13px]">
                    <span className="text-ink-2">{seg}</span>
                    <span className="num text-ink-3">{fmt.num(concept.segment_readiness[seg], 0)}</span>
                  </div>
                  <Meter value={concept.segment_readiness[seg]} color={readinessColor(concept.segment_readiness[seg])} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card className="mt-4" title="Feature benchmark" subtitle="Portfolio mean score per engineered feature (0–100)" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-hair">
                <th className="th">Feature</th>
                <th className="th w-1/2">Portfolio mean</th>
                <th className="th text-right">Score</th>
                <th className="th text-right">{concept.concept_id}</th>
              </tr>
            </thead>
            <tbody>
              {featureMeans.map((f) => (
                <tr key={f.feature} className="border-b border-hair/60 last:border-0 hover:bg-slate-50/70">
                  <td className="td font-medium text-ink">{f.label}</td>
                  <td className="td"><Meter value={f.mean} /></td>
                  <td className="td num text-right text-ink-2">{fmt.num(f.mean, 1)}</td>
                  <td className="td num text-right text-ink-3">{concept.feature_scores[f.feature as Feature]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
