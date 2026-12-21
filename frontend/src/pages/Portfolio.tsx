import { Search, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FeatureRadar } from '@/components/charts'
import {
  BandBadge, Card, ConfidencePill, EmptyState, ErrorState, LoadingState, Meter, Modal, OutcomeBadge, PageHeader,
  ReadinessGauge, Segmented, Spinner,
} from '@/components/ui'
import { OUTCOME_STYLE, fmt } from '@/lib/format'
import { api } from '@/lib/api'
import { useApi } from '@/lib/useApi'
import { FEATURE_LABELS, OUTCOMES, type ConceptConcept, type Feature, type Outcome } from '@/lib/types'

type SortKey = 'readiness' | 'confidence' | 'value'

export default function Portfolio() {
  const { data, error, loading, reload } = useApi(api.concepts)
  const [q, setQ] = useState('')
  const [outcome, setOutcome] = useState<Outcome | 'all'>('all')
  const [sort, setSort] = useState<SortKey>('readiness')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const concepts = data?.concepts ?? []

  const rows = useMemo(() => {
    let r = concepts.filter((c) =>
      (outcome === 'all' || c.outcome === outcome) &&
      (q === '' || `${c.concept_name} ${c.industry} ${c.problem_area} ${c.target_user}`.toLowerCase().includes(q.toLowerCase())),
    )
    r = [...r].sort((a, b) =>
      sort === 'readiness' ? b.readiness - a.readiness : sort === 'confidence' ? b.confidence - a.confidence : b.expected_value - a.expected_value,
    )
    return r
  }, [concepts, q, outcome, sort])

  const header = (
    <PageHeader
      eyebrow="Product portfolio"
      title="AI product concepts"
      subtitle="Readiness, confidence and recommended commercial outcome for every concept in the snapshot."
    />
  )

  if (loading) return <>{header}<Card><LoadingState /></Card></>
  if (error || !data) return <>{header}<Card><ErrorState message={error ?? 'No data returned.'} onRetry={reload} /></Card></>

  return (
    <>
      {header}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search concepts…" className="input pl-9" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select value={outcome} onChange={(e) => setOutcome(e.target.value as Outcome | 'all')}
            className="h-9 rounded-lg border border-hair bg-white px-3 text-sm text-ink-2 focus:border-sapphire focus:outline-none focus:shadow-ring">
            <option value="all">All outcomes</option>
            {OUTCOMES.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <span className="hidden items-center gap-1.5 text-xs text-ink-4 sm:flex"><SlidersHorizontal className="h-3.5 w-3.5" /> Sort</span>
          <Segmented id="sort" size="sm" value={sort} onChange={setSort}
            options={[{ value: 'readiness', label: 'Readiness' }, { value: 'confidence', label: 'Confidence' }, { value: 'value', label: 'Value' }]} />
        </div>
      </div>

      {rows.length === 0 ? (
        <Card><EmptyState icon={<Search className="h-5 w-5" />} title="No concepts match" body="Try a different search term or clear the outcome filter." /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => (
            <button key={c.concept_id} onClick={() => setSelectedId(c.concept_id)} className="card card-hover p-4 text-left">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-semibold text-ink">{c.concept_name}</div>
                  <div className="mt-0.5 text-xs text-ink-4">{c.industry} · {c.problem_area}</div>
                </div>
                <ReadinessGauge value={c.readiness} size={56} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <OutcomeBadge outcome={c.outcome} size="sm" />
                <BandBadge band={c.band} />
                <ConfidencePill value={c.confidence} borderline={c.needs_review} />
              </div>
              <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-ink-3">{c.key_evidence}</p>
              <div className="mt-3 flex items-center justify-between border-t border-hair pt-3 text-xs">
                <span className="text-ink-4">{c.observation_count} observations</span>
                <span className="num font-medium text-ink">{fmt.money(c.expected_value)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <ConceptModal conceptId={selectedId} onClose={() => setSelectedId(null)} />
    </>
  )
}

function ConceptModal({ conceptId, onClose }: { conceptId: string | null; onClose: () => void }) {
  const { data, error, loading, reload } = useApi(
    () => (conceptId ? api.concept(conceptId) : Promise.resolve(null)),
    [conceptId],
  )
  const concept: ConceptConcept | null = data?.concept ?? null
  const color = concept ? OUTCOME_STYLE[concept.outcome].color : undefined

  return (
    <Modal open={!!conceptId} onClose={onClose} width={640}
      title={concept?.concept_name ?? (loading ? 'Loading concept…' : 'Concept')}
      subtitle={concept ? `${concept.industry} · ${concept.problem_area} · ${concept.target_user}` : undefined}>
      {loading && (
        <div className="flex items-center justify-center py-16 text-ink-3"><Spinner className="h-5 w-5 text-sapphire" /></div>
      )}
      {!loading && error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && concept && data && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <OutcomeBadge outcome={concept.outcome} />
            <BandBadge band={concept.band} />
            <ConfidencePill value={concept.confidence} borderline={concept.needs_review} />
            <span className="num ml-auto text-sm text-ink-3">Rank #{concept.rank}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="eyebrow mb-2">Feature profile</div>
              <FeatureRadar scores={concept.feature_scores} color={color} />
            </div>
            <div>
              <div className="eyebrow mb-2">Outcome probabilities</div>
              <div className="space-y-2">
                {OUTCOMES.map((o) => (
                  <div key={o}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-ink-2">{o}</span>
                      <span className="num text-ink-3">{(concept.outcome_probabilities[o] * 100).toFixed(0)}%</span>
                    </div>
                    <Meter value={concept.outcome_probabilities[o] * 100} color={OUTCOME_STYLE[o].color} height={5} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="eyebrow mb-2">Feature scores</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {(Object.keys(concept.feature_scores) as Feature[]).map((f) => (
                <div key={f}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-ink-2">{FEATURE_LABELS[f]}</span>
                    <span className="num text-ink-3">{concept.feature_scores[f]}</span>
                  </div>
                  <Meter value={concept.feature_scores[f]} height={5} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <div className="eyebrow mb-1.5">Why this verdict</div>
            <p className="text-[13px] font-medium leading-relaxed text-ink">{data.explanation.headline}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{data.explanation.rationale}</p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <div className="eyebrow mb-1.5">Key evidence</div>
            <p className="text-[13px] leading-relaxed text-ink-2">{concept.key_evidence}</p>
          </div>
        </div>
      )}
    </Modal>
  )
}
