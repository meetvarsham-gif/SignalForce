/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  LIVE API CLIENT
 * ─────────────────────────────────────────────────────────────────────────────
 *  Typed fetch helpers for the SignalForce FastAPI backend. All requests go
 *  through the Vite dev proxy: `/api/*` → http://127.0.0.1:8000. No credentials
 *  are ever embedded here — the browser only talks to the proxied API over HTTP.
 *
 *  Response shapes mirror the backend (app/store.py + app/schemas.py) and reuse
 *  the shared domain types so the five outcomes / eight features / existing
 *  interfaces stay compatible end-to-end.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type {
  ConceptConcept, DatasetRecord, Feature, InsightCard, Outcome, Segment,
} from './types'

/* ------------------------------------------------------------------ shapes */

export interface ModelReport {
  algorithm: string
  n_estimators: number
  accuracy: number
  macro_f1: number
  weighted_f1: number
  cohen_kappa: number
  cv_accuracy_mean: number
  cv_accuracy_std: number
  n_train: number
  n_test: number
  classes: string[]
  confusion_matrix: number[][]
  per_class: Record<string, { precision: number; recall: number; f1: number; support: number }>
}

export interface DashboardKpis {
  total_concepts: number
  total_observations: number
  mean_readiness: number
  mean_confidence: number
  advance_count: number
  review_count: number
  pipeline_value: number
}

export interface FeatureImportance {
  feature: string
  label: string
  importance: number
  permutation_importance: number
}

export interface DashboardResponse {
  sample_mode: boolean
  kpis: DashboardKpis
  outcome_counts: Record<Outcome, number>
  band_counts: Record<'Advance' | 'Incubate' | 'Retire', number>
  feature_importance: FeatureImportance[]
  leaderboard: ConceptConcept[]
  model: ModelReport
}

export interface ConceptsResponse {
  sample_mode: boolean
  concepts: ConceptConcept[]
}

export interface Explanation {
  headline: string
  rationale: string
  opportunities: string[]
  risks: string[]
  top_drivers: { feature: Feature; label: string; contribution: number }[]
  top_detractors: { feature: Feature; label: string; contribution: number }[]
  decision_margin: number
}

export interface ConceptDetailResponse {
  sample_mode: boolean
  concept: ConceptConcept
  explanation: Explanation
  feature_contributions: Record<Feature, number>
}

export interface AnalyticsResponse {
  sample_mode: boolean
  feature_importance: FeatureImportance[]
  feature_means: Record<Feature, number>
  segment_means: Record<Segment, number>
  concepts: {
    concept_id: string
    concept_name: string
    feature_scores: Record<Feature, number>
    segment_readiness: Record<Segment, number>
    outcome: Outcome
  }[]
}

export interface InsightRecord extends InsightCard {
  top_drivers: { feature: Feature; label: string; contribution: number }[]
  top_detractors: { feature: Feature; label: string; contribution: number }[]
  decision_margin: number
}

export interface InsightsResponse {
  sample_mode: boolean
  insights: InsightRecord[]
}

export interface StoragePutResult {
  ok: boolean
  key: string | null
  bucket: string | null
  uri: string | null
  size: number | null
  error: string | null
}

export interface UploadStorage {
  persisted: boolean
  bucket: string | null
  raw_upload: StoragePutResult
  analysis_results: StoragePutResult
}

export interface UploadResponse {
  sample_mode: boolean
  dataset: Omit<DatasetRecord, 'uploaded_at'> & { uploaded_at?: string; s3_key?: string | null }
  warnings: string[]
  results: ConceptConcept[]
  storage?: UploadStorage | null
}

export interface StorageHealth {
  service: string
  enabled: boolean
  bucket: string
  region: string
  sse: string
  connected: boolean
  detail: string | null
}

/* ------------------------------------------------------------------ core */

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`https://buamtj53tk.execute-api.ap-south-1.amazonaws.com${path}`, init)
  } catch {
    throw new ApiError('Cannot reach the API. Is the backend running on 127.0.0.1:8000?', 0)
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const body = await res.json()
      if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
    } catch { /* non-JSON error body */ }
    throw new ApiError(detail, res.status)
  }
  return res.json() as Promise<T>
}

/* ------------------------------------------------------------------ endpoints */

export const api = {
  dashboard: () => request<DashboardResponse>('/api/dashboard'),
  concepts: () => request<ConceptsResponse>('/api/concepts'),
  concept: (id: string) => request<ConceptDetailResponse>(`/api/concepts/${encodeURIComponent(id)}`),
  analytics: () => request<AnalyticsResponse>('/api/analytics'),
  insights: () => request<InsightsResponse>('/api/insights'),
  model: () => request<ModelReport>('/api/model'),
  storage: () => request<StorageHealth>('/api/storage'),
  upload: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<UploadResponse>('/api/upload', { method: 'POST', body: form })
  },
}
