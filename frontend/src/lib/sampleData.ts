/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  SAMPLE / DEMO DATA ONLY — NOT ML OUTPUT
 * ─────────────────────────────────────────────────────────────────────────────
 *  Every value in this file is hand-authored placeholder data used to populate
 *  the UI before the Python ML pipeline + API are wired in. It is intentionally
 *  isolated in one module and surfaced in the UI via the `SampleDataBanner`.
 *  When the backend lands, pages will swap these imports for live API queries.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { ConceptConcept, DatasetRecord, InsightCard, Outcome } from './types'

export const SAMPLE_MODE = true

export const SAMPLE_CONCEPTS: ConceptConcept[] = [
  {
    concept_id: 'SC01', concept_name: 'Underwriting Navigator', industry: 'Banking', problem_area: 'Risk Analytics',
    target_user: 'Credit Officer', rank: 1, observation_count: 142, readiness: 81.4, confidence: 88.2,
    outcome: 'Customer Pilot', runner_up: 'MVP Build', band: 'Advance', needs_review: false, expected_value: 2_400_000,
    key_evidence: 'Strong signal. 73% high pilot interest across Enterprise & Mid-Market; repeat usage 41d; low delivery risk.',
    segment_readiness: { Enterprise: 86, 'Mid-Market': 79, SMB: 62 },
    feature_scores: { demand_intensity: 84, repeatability: 78, engagement_depth: 81, segment_similarity: 72, revenue_potential: 88, feasibility: 76, strategic_fit: 83, confidence: 88 },
    outcome_probabilities: { 'MVP Build': 0.28, 'Customer Pilot': 0.52, 'Reusable Asset': 0.11, Incubate: 0.07, Archive: 0.02 },
  },
  {
    concept_id: 'SC02', concept_name: 'Compliance Evidence Hub', industry: 'Banking', problem_area: 'GRC',
    target_user: 'Compliance Lead', rank: 2, observation_count: 118, readiness: 76.9, confidence: 71.0,
    outcome: 'Reusable Asset', runner_up: 'Customer Pilot', band: 'Advance', needs_review: true, expected_value: 3_100_000,
    key_evidence: 'Repeatable demand across 3 segments; strong scaling potential but borderline vs Customer Pilot.',
    segment_readiness: { Enterprise: 82, 'Mid-Market': 77, SMB: 71 },
    feature_scores: { demand_intensity: 74, repeatability: 89, engagement_depth: 70, segment_similarity: 85, revenue_potential: 79, feasibility: 68, strategic_fit: 80, confidence: 71 },
    outcome_probabilities: { 'MVP Build': 0.12, 'Customer Pilot': 0.33, 'Reusable Asset': 0.41, Incubate: 0.1, Archive: 0.04 },
  },
  {
    concept_id: 'SC03', concept_name: 'Support Analyzer', industry: 'Energy', problem_area: 'Service Ops',
    target_user: 'Support Manager', rank: 3, observation_count: 96, readiness: 68.2, confidence: 79.4,
    outcome: 'MVP Build', runner_up: 'Customer Pilot', band: 'Advance', needs_review: false, expected_value: 1_250_000,
    key_evidence: 'Focused single-segment pull; good engagement depth; build a focused version to validate.',
    segment_readiness: { Enterprise: 74, 'Mid-Market': 69, SMB: 58 },
    feature_scores: { demand_intensity: 71, repeatability: 60, engagement_depth: 77, segment_similarity: 55, revenue_potential: 66, feasibility: 81, strategic_fit: 70, confidence: 79 },
    outcome_probabilities: { 'MVP Build': 0.47, 'Customer Pilot': 0.3, 'Reusable Asset': 0.08, Incubate: 0.12, Archive: 0.03 },
  },
  {
    concept_id: 'SC04', concept_name: 'Marketing Copilot', industry: 'Retail', problem_area: 'Growth',
    target_user: 'CMO', rank: 4, observation_count: 88, readiness: 54.1, confidence: 63.8,
    outcome: 'Incubate', runner_up: 'MVP Build', band: 'Incubate', needs_review: true, expected_value: 640_000,
    key_evidence: 'Promising but insufficient evidence; sharpen positioning and gather more demos.',
    segment_readiness: { Enterprise: 58, 'Mid-Market': 55, SMB: 49 },
    feature_scores: { demand_intensity: 56, repeatability: 48, engagement_depth: 59, segment_similarity: 51, revenue_potential: 62, feasibility: 57, strategic_fit: 54, confidence: 64 },
    outcome_probabilities: { 'MVP Build': 0.27, 'Customer Pilot': 0.14, 'Reusable Asset': 0.06, Incubate: 0.45, Archive: 0.08 },
  },
  {
    concept_id: 'SC05', concept_name: 'Billing Assistant', industry: 'Telecom', problem_area: 'Automation',
    target_user: 'Billing Ops', rank: 5, observation_count: 74, readiness: 47.6, confidence: 58.2,
    outcome: 'Incubate', runner_up: 'Archive', band: 'Incubate', needs_review: false, expected_value: 410_000,
    key_evidence: 'Moderate signal; weak repeatability. Needs experiments before investment.',
    segment_readiness: { Enterprise: 50, 'Mid-Market': 47, SMB: 44 },
    feature_scores: { demand_intensity: 49, repeatability: 42, engagement_depth: 50, segment_similarity: 46, revenue_potential: 51, feasibility: 60, strategic_fit: 48, confidence: 58 },
    outcome_probabilities: { 'MVP Build': 0.16, 'Customer Pilot': 0.09, 'Reusable Asset': 0.05, Incubate: 0.49, Archive: 0.21 },
  },
  {
    concept_id: 'SC06', concept_name: 'Audit Optimizer', industry: 'Insurance', problem_area: 'Assurance',
    target_user: 'Audit Partner', rank: 6, observation_count: 61, readiness: 33.8, confidence: 54.0,
    outcome: 'Archive', runner_up: 'Incubate', band: 'Retire', needs_review: false, expected_value: 120_000,
    key_evidence: 'Weak signal, low repeatability, high delivery effort relative to value.',
    segment_readiness: { Enterprise: 37, 'Mid-Market': 33, SMB: 29 },
    feature_scores: { demand_intensity: 34, repeatability: 30, engagement_depth: 36, segment_similarity: 40, revenue_potential: 32, feasibility: 45, strategic_fit: 38, confidence: 54 },
    outcome_probabilities: { 'MVP Build': 0.08, 'Customer Pilot': 0.05, 'Reusable Asset': 0.03, Incubate: 0.3, Archive: 0.54 },
  },
]

export const SAMPLE_INSIGHTS: InsightCard[] = SAMPLE_CONCEPTS.map((c) => ({
  concept_id: c.concept_id,
  concept_name: c.concept_name,
  outcome: c.outcome,
  confidence: c.confidence,
  needs_review: c.needs_review,
  headline:
    c.band === 'Advance' ? `${c.concept_name} shows commercial pull — recommend ${c.outcome}.`
      : c.band === 'Incubate' ? `${c.concept_name} is promising but not yet proven — incubate.`
        : `${c.concept_name} lacks durable demand — recommend archive.`,
  rationale: c.key_evidence,
  opportunities:
    c.band === 'Advance'
      ? ['Repeatable demand signal across segments', `High willingness-to-pay anchored at ${fmtMoney(c.expected_value)} expected value`, 'Decision-makers present in majority of demos']
      : c.band === 'Incubate'
        ? ['Early engagement depth is encouraging', 'A sharper ICP could unlock Enterprise pull']
        : ['Possible reusable sub-component for other concepts'],
  risks:
    c.band === 'Advance'
      ? c.needs_review ? ['Borderline between two outcomes — human review recommended'] : ['Monitor delivery complexity during pilot']
      : c.band === 'Incubate'
        ? ['Insufficient observation volume to be confident', 'Objection themes concentrated on ROI']
        : ['Low repeat usage', 'Delivery effort outweighs expected value'],
}))

function fmtMoney(v: number) {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`
  return `$${v}`
}

export const SAMPLE_DATASETS: DatasetRecord[] = [
  { id: 'ds_demo_q4', name: 'Q4 Field Signals (demo)', rows: 1000, concepts: 6, status: 'ready', uploaded_at: '2026-12-18T09:12:00Z', source: 'synthetic_custom_1000.csv', warnings: 2 },
  { id: 'ds_pilot_wave', name: 'Pilot Wave — Banking', rows: 418, concepts: 3, status: 'ready', uploaded_at: '2026-12-11T14:40:00Z', source: 'banking_pilot.csv', warnings: 0 },
  { id: 'ds_incoming', name: 'Discovery Sessions (importing)', rows: 240, concepts: 4, status: 'processing', uploaded_at: '2026-12-21T01:02:00Z', source: 'discovery_dec.csv', warnings: 0 },
]

// Portfolio-level KPIs derived from the sample concepts (demo only).
export const SAMPLE_KPIS = (() => {
  const c = SAMPLE_CONCEPTS
  const advance = c.filter((x) => x.band === 'Advance').length
  return {
    total_concepts: c.length,
    total_observations: c.reduce((s, x) => s + x.observation_count, 0),
    mean_readiness: c.reduce((s, x) => s + x.readiness, 0) / c.length,
    mean_confidence: c.reduce((s, x) => s + x.confidence, 0) / c.length,
    advance_count: advance,
    review_count: c.filter((x) => x.needs_review).length,
    pipeline_value: c.reduce((s, x) => s + x.expected_value, 0),
  }
})()

export const SAMPLE_FEATURE_IMPORTANCE: { feature: string; label: string; importance: number }[] = [
  { feature: 'revenue_potential', label: 'Revenue Potential', importance: 0.21 },
  { feature: 'repeatability', label: 'Repeatability', importance: 0.18 },
  { feature: 'demand_intensity', label: 'Demand Intensity', importance: 0.16 },
  { feature: 'engagement_depth', label: 'Engagement Depth', importance: 0.13 },
  { feature: 'strategic_fit', label: 'Strategic Fit', importance: 0.11 },
  { feature: 'feasibility', label: 'Feasibility', importance: 0.09 },
  { feature: 'segment_similarity', label: 'Segment Similarity', importance: 0.07 },
  { feature: 'confidence', label: 'Confidence', importance: 0.05 },
]

export const OUTCOME_COUNTS = (() => {
  const counts: Record<Outcome, number> = { 'MVP Build': 0, 'Customer Pilot': 0, 'Reusable Asset': 0, Incubate: 0, Archive: 0 }
  SAMPLE_CONCEPTS.forEach((c) => { counts[c.outcome] += 1 })
  return counts
})()
