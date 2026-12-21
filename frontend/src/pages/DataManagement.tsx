import { AlertTriangle, CheckCircle2, CloudUpload, Database, FileSpreadsheet, Loader2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Card, EmptyState, PageHeader } from '@/components/ui'
import { fmt } from '@/lib/format'
import { ApiError, api } from '@/lib/api'
import type { DatasetRecord } from '@/lib/types'

// Mirrors backend app/features.py REQUIRED_COLUMNS — the columns an uploaded
// observations CSV must contain to pass validation.
const REQUIRED_COLUMNS = [
  'concept_id', 'segment', 'observation_type', 'demo_interest', 'active_days',
  'sessions', 'feature_depth', 'budget_signal', 'willingness_to_pay', 'procurement_stage', 'sentiment',
]

const STATUS_STYLE: Record<DatasetRecord['status'], { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  ready: { label: 'Ready', cls: 'bg-pilot-50 text-pilot-700', icon: CheckCircle2 },
  processing: { label: 'Processing', cls: 'bg-sapphire-50 text-sapphire-700', icon: Loader2 },
  validating: { label: 'Validating', cls: 'bg-incubate-50 text-incubate-700', icon: Loader2 },
  failed: { label: 'Failed', cls: 'bg-archive/10 text-archive', icon: AlertTriangle },
}

export default function DataManagement() {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [history, setHistory] = useState<DatasetRecord[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)
    setNotice(null)
    setUploading(true)
    try {
      const res = await api.upload(file)
      const d = res.dataset
      const record: DatasetRecord = {
        id: `${d.id}-${history.length}`,
        name: d.name,
        rows: d.rows,
        concepts: d.concepts,
        status: d.status as DatasetRecord['status'],
        uploaded_at: new Date().toISOString(),
        source: d.source,
        warnings: typeof d.warnings === 'number' ? d.warnings : res.warnings.length,
        s3_key: res.storage?.raw_upload.ok ? res.storage.raw_upload.key : d.s3_key ?? null,
      }
      setHistory((h) => [record, ...h])
      const raw = res.storage?.raw_upload
      if (raw?.ok && raw.key) {
        setNotice(`Stored in S3 at ${raw.key}`)
      } else if (res.storage && !res.storage.persisted) {
        setNotice(`Scored successfully. Not persisted to S3 — ${raw?.error ?? 'storage unavailable'}.`)
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Upload failed. Please check the file and try again.')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Data management"
        title="Datasets & ingestion"
        subtitle="Upload customer demo feedback and product-usage signals, validate schema, and track analysis history."
      />

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Card title="Upload a dataset" subtitle="CSV of customer observations — validated against the expected schema">
          <label
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); if (!uploading) handleFile(e.dataTransfer.files?.[0]) }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragging ? 'border-sapphire bg-sapphire-50' : 'border-hair bg-slate-50/60 hover:border-sapphire/40 hover:bg-sapphire-50/40'
            } ${uploading ? 'pointer-events-none opacity-70' : ''}`}
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sapphire-50 text-sapphire">
              {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <CloudUpload className="h-6 w-6" />}
            </span>
            <span className="mt-3 text-[14px] font-semibold text-ink">
              {uploading ? 'Scoring observations…' : 'Drop a CSV here or click to browse'}
            </span>
            <span className="mt-1 text-xs text-ink-4">Up to 50 MB · UTF-8 · header row required</span>
            <input
              ref={inputRef}
              type="file"
              accept=".csv"
              className="hidden"
              disabled={uploading}
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <span className="chip mt-4 bg-pilot-50 text-[11px] text-pilot-700">
              POST /api/upload — validated & scored by the live model
            </span>
          </label>
          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-archive/20 bg-archive/5 px-3 py-2.5 text-[13px] text-archive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && !error && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-pilot/20 bg-pilot-50 px-3 py-2.5 text-[13px] text-pilot-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-all font-mono text-[12px]">{notice}</span>
            </div>
          )}
        </Card>

        <Card title="Expected schema" subtitle="Required columns for a valid observations file">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {REQUIRED_COLUMNS.map((col) => (
              <div key={col} className="flex items-center gap-2 text-[13px]">
                <span className="h-1.5 w-1.5 rounded-full bg-sapphire" />
                <code className="font-mono text-[12px] text-ink-2">{col}</code>
              </div>
            ))}
          </div>
          <p className="mt-4 border-t border-hair pt-3 text-xs leading-relaxed text-ink-4">
            Each row is one customer observation. The pipeline aggregates rows per concept into the 8 engineered
            features before scoring.
          </p>
        </Card>
      </div>

      <Card className="mt-4" title="Analysis history" subtitle="Datasets uploaded in this session" pad={false}>
        {history.length === 0 ? (
          <EmptyState icon={<Database className="h-5 w-5" />} title="No datasets yet" body="Upload a CSV to run your first analysis." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-hair">
                  <th className="th">Dataset</th>
                  <th className="th">Rows</th>
                  <th className="th">Concepts</th>
                  <th className="th">Status</th>
                  <th className="th">Warnings</th>
                  <th className="th">S3 object</th>
                  <th className="th text-right">Uploaded</th>
                </tr>
              </thead>
              <tbody>
                {history.map((d) => {
                  const s = STATUS_STYLE[d.status]
                  const Icon = s.icon
                  return (
                    <tr key={d.id} className="border-b border-hair/60 last:border-0 hover:bg-slate-50/70">
                      <td className="td">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-ink-3">
                            <FileSpreadsheet className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-medium text-ink">{d.name}</div>
                            <div className="truncate font-mono text-[11px] text-ink-4">{d.source}</div>
                          </div>
                        </div>
                      </td>
                      <td className="td num text-ink-2">{fmt.int(d.rows)}</td>
                      <td className="td num text-ink-2">{d.concepts}</td>
                      <td className="td">
                        <span className={`chip ${s.cls}`}>
                          <Icon className={`h-3 w-3 ${d.status === 'processing' || d.status === 'validating' ? 'animate-spin' : ''}`} />
                          {s.label}
                        </span>
                      </td>
                      <td className="td">
                        {d.warnings > 0
                          ? <span className="num text-incubate-700">{d.warnings}</span>
                          : <span className="text-ink-4">—</span>}
                      </td>
                      <td className="td">
                        {d.s3_key
                          ? <code className="font-mono text-[11px] text-pilot-700" title={`s3://${d.s3_key}`}>{d.s3_key}</code>
                          : <span className="text-ink-4" title="Not persisted to S3">—</span>}
                      </td>
                      <td className="td text-right">
                        <div className="text-ink-2">{fmt.date(d.uploaded_at)}</div>
                        <div className="text-[11px] text-ink-4">{fmt.ago(d.uploaded_at)}</div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
