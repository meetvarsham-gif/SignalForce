// Domain model for the SignalForce commercialization engine.
// These mirror the assignment's five commercial outcomes and eight engineered features.

export type Outcome = 'MVP Build' | 'Customer Pilot' | 'Reusable Asset' | 'Incubate' | 'Archive'
export type Band = 'Advance' | 'Incubate' | 'Retire'
export type Segment = 'Enterprise' | 'Mid-Market' | 'SMB'

export const OUTCOMES: Outcome[] = ['MVP Build', 'Customer Pilot', 'Reusable Asset', 'Incubate', 'Archive']
export const SEGMENTS: Segment[] = ['Enterprise', 'Mid-Market', 'SMB']

export const FEATURES = [
  'demand_intensity', 'repeatability', 'engagement_depth', 'segment_similarity',
  'revenue_potential', 'feasibility', 'strategic_fit', 'confidence',
] as const
export type Feature = (typeof FEATURES)[number]

export const FEATURE_LABELS: Record<Feature, string> = {
  demand_intensity: 'Demand Intensity',
  repeatability: 'Repeatability',
  engagement_depth: 'Engagement Depth',
  segment_similarity: 'Segment Similarity',
  revenue_potential: 'Revenue Potential',
  feasibility: 'Feasibility',
  strategic_fit: 'Strategic Fit',
  confidence: 'Confidence',
}

export interface ConceptConcept {
  concept_id: string
  concept_name: string
  industry: string
  problem_area: string
  target_user: string
  rank: number
  observation_count: number
  readiness: number        // 0–100
  confidence: number       // 0–100 (model confidence)
  outcome: Outcome
  runner_up: Outcome
  band: Band
  needs_review: boolean
  expected_value: number   // $
  key_evidence: string
  segment_readiness: Record<Segment, number>
  feature_scores: Record<Feature, number>  // 0–100
  outcome_probabilities: Record<Outcome, number> // sums to ~1
}

export interface InsightCard {
  concept_id: string
  concept_name: string
  outcome: Outcome
  headline: string
  rationale: string
  opportunities: string[]
  risks: string[]
  needs_review: boolean
  confidence: number
}

export interface DatasetRecord {
  id: string
  name: string
  rows: number
  concepts: number
  status: 'ready' | 'processing' | 'validating' | 'failed'
  uploaded_at: string
  source: string
  warnings: number
  // Real S3 object key when the upload was persisted to the bucket (else null).
  s3_key?: string | null
}
