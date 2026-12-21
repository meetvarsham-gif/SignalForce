import {
  ArrowRight, Boxes, BrainCircuit, Cloud, Database, Globe, Lock, Server, Workflow,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Card, PageHeader } from '@/components/ui'
import { api } from '@/lib/api'
import type { StorageHealth } from '@/lib/api'

interface Node {
  id: string
  name: string
  service: string
  icon: LucideIcon
  layer: 'Edge' | 'Application' | 'ML' | 'Data'
  summary: string
  detail: string
  // integrated = a real AWS service wired up & verifiable at runtime;
  // implemented = built & running in this build (local runtime);
  // planned = AWS target not wired yet.
  status: 'integrated' | 'implemented' | 'planned'
}

const NODES: Node[] = [
  { id: 'cf', name: 'Frontend delivery', service: 'CloudFront + S3', icon: Globe, layer: 'Edge', status: 'planned',
    summary: 'Static React app served from S3 behind a CloudFront CDN.',
    detail: 'Planned target. Today the Vite app runs on the local dev server. In the AWS design the build is uploaded to a private S3 bucket and distributed via CloudFront with OAC — no AWS credentials ever ship in the bundle; the browser only talks to the API over HTTPS.' },
  { id: 'apigw', name: 'API gateway', service: 'API Gateway', icon: Workflow, layer: 'Application', status: 'planned',
    summary: 'HTTPS entry point that routes requests to the FastAPI service.',
    detail: 'Planned target. Today requests reach the FastAPI service directly through the Vite proxy (/api → 127.0.0.1:8000). API Gateway would later add managed TLS, auth, throttling and request validation in front of the same routes.' },
  { id: 'api', name: 'Decision API', service: 'FastAPI (local) → ECS Fargate / Lambda', icon: Server, layer: 'Application', status: 'implemented',
    summary: 'FastAPI service running the scoring and aggregation logic — implemented and serving the UI now.',
    detail: 'Implemented: a FastAPI app aggregates raw observations into the 8 engineered features and returns ranked verdicts over /api/dashboard, /api/concepts, /api/analytics, /api/insights, /api/analyze and /api/upload. It runs locally today; the AWS target is a containerized deployment on ECS Fargate (or Lambda) under a least-privilege IAM task role.' },
  { id: 'ml', name: 'Model inference', service: 'scikit-learn (local) → SageMaker', icon: BrainCircuit, layer: 'ML', status: 'implemented',
    summary: 'Random Forest classifier producing the 5 commercial outcomes — trained and scoring now.',
    detail: 'Implemented: a scikit-learn RandomForest is trained at startup on a freshly generated synthetic population and evaluated on a stratified held-out split (honest accuracy / macro-F1 / Cohen’s κ / 5-fold CV, surfaced on /api/model). It returns class probabilities + feature attributions that drive the readiness score and confidence banding. SageMaker hosting is the planned AWS target.' },
  { id: 'xai', name: 'Explanations', service: 'Local XAI (live) → Bedrock narrative', icon: Cloud, layer: 'ML', status: 'implemented',
    summary: 'Deterministic feature-attribution explanations — generated live for every verdict.',
    detail: 'Implemented: a deterministic XAI layer derives per-concept attributions, drivers/detractors and rationale directly from the fitted trees (served on /api/concepts/{id} and /api/insights). A Bedrock-generated narrative summary is the planned optional layer on top; the app works fully without it.' },
  { id: 's3', name: 'Data lake', service: 'Amazon S3', icon: Database, layer: 'Data', status: 'integrated',
    summary: 'Uploaded CSVs and scored analysis results persisted to a real S3 bucket.',
    detail: 'Integrated and live. POST /api/upload writes the raw CSV to raw-uploads/ and the scored results JSON to analysis-results/ in the signalforce-data bucket (ap-south-1) with AES-256 server-side encryption. The backend uses boto3 with the AWS CLI’s ambient credentials — no keys are embedded anywhere. Connectivity is probed at /api/storage and shown live below. Uploads degrade gracefully: scoring still returns if S3 is unreachable.' },
  { id: 'meta', name: 'Metadata store', service: 'DynamoDB', icon: Boxes, layer: 'Data', status: 'planned',
    summary: 'Dataset registry, analysis history and verdict snapshots.',
    detail: 'Planned target. Today analysis history is held in session state in the browser only. DynamoDB would later persist dataset ingestion status, run history and per-concept verdicts so history survives across sessions.' },
]

const LAYERS: Node['layer'][] = ['Edge', 'Application', 'ML', 'Data']
const FLOW = ['Browser', 'CloudFront', 'API Gateway', 'Decision API', 'SageMaker', 'S3 / DynamoDB']

// Visual tokens per status: green = genuinely integrated AWS service,
// blue = implemented locally, amber = planned.
const DOT: Record<Node['status'], string> = {
  integrated: 'bg-pilot',
  implemented: 'bg-sapphire',
  planned: 'bg-incubate',
}
const CHIP: Record<Node['status'], string> = {
  integrated: 'bg-pilot-50 text-pilot-700',
  implemented: 'bg-sapphire-50 text-sapphire-700',
  planned: 'bg-incubate-50 text-incubate-700',
}
const LABEL: Record<Node['status'], string> = {
  integrated: 'Integrated',
  implemented: 'Implemented',
  planned: 'Planned',
}

export default function Architecture() {
  const [active, setActive] = useState<Node>(NODES[0])
  const [storage, setStorage] = useState<StorageHealth | null>(null)

  useEffect(() => {
    let alive = true
    api.storage().then((s) => { if (alive) setStorage(s) }).catch(() => { if (alive) setStorage(null) })
    return () => { alive = false }
  }, [])

  return (
    <>
      <PageHeader
        eyebrow="AWS architecture"
        title="Cloud-native reference design"
        subtitle="How SignalForce runs on AWS — serverless delivery, a least-privilege API, managed ML inference and encrypted storage."
      />

      <div className="mb-4 flex items-start gap-3 rounded-xl border border-navy/15 bg-navy-900/[0.03] px-4 py-3">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
        <p className="text-[13px] leading-relaxed text-ink-2">
          <span className="font-semibold text-navy">What’s integrated vs planned.</span> Amazon S3 is{' '}
          <span className="font-semibold text-pilot-700">integrated</span> — uploads are persisted to a real encrypted
          bucket via boto3 (status shown live below). The FastAPI decision API, the scikit-learn Random Forest and the
          deterministic XAI layer are <span className="font-semibold text-sapphire-700">implemented</span> and serving
          this UI (locally today). The remaining AWS services — CloudFront, API Gateway, SageMaker, Bedrock and
          DynamoDB — are the <span className="font-semibold text-incubate-700">planned</span> target and are not wired up
          yet. No AWS credentials are embedded in frontend code; the backend resolves them from the AWS CLI environment
          and uses least-privilege IAM.
        </p>
      </div>

      {/* Live S3 connectivity — probed from /api/storage */}
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-hair bg-white px-4 py-3">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <span className={`h-2 w-2 rounded-full ${storage?.connected ? 'bg-pilot' : storage ? 'bg-archive' : 'bg-ink-4'}`} />
          Amazon S3
        </span>
        <span className="text-[12.5px] text-ink-3">
          {storage == null
            ? 'Checking connectivity…'
            : storage.connected
              ? `Connected — ${storage.bucket} (${storage.region}, ${storage.sse})`
              : `Unavailable — ${storage.detail ?? 'see backend logs'}`}
        </span>
      </div>

      {/* Data flow strip */}
      <Card className="mb-4" title="Request flow" subtitle="End-to-end path of a scoring request">
        <div className="flex flex-wrap items-center gap-2">
          {FLOW.map((step, i) => (
            <div key={step} className="flex items-center gap-2">
              <span className="chip bg-slate-100 text-[12px] text-ink-2">{step}</span>
              {i < FLOW.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-ink-4" />}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Service map" subtitle="Select a service to inspect its role">
          <div className="space-y-4">
            {LAYERS.map((layer) => (
              <div key={layer}>
                <div className="eyebrow mb-2">{layer}</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {NODES.filter((n) => n.layer === layer).map((n) => {
                    const Icon = n.icon
                    const isActive = active.id === n.id
                    return (
                      <button
                        key={n.id}
                        onClick={() => setActive(n)}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                          isActive ? 'border-sapphire bg-sapphire-50 shadow-ring' : 'border-hair bg-white hover:border-sapphire/40 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${isActive ? 'bg-sapphire text-white' : 'bg-slate-100 text-ink-3'}`}>
                          <Icon className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[13.5px] font-semibold text-ink">{n.name}</span>
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[n.status]}`}
                              title={LABEL[n.status]} />
                          </span>
                          <span className="block truncate text-[11.5px] text-ink-4">{n.service}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title={active.name} subtitle={active.service}>
          <div className="flex items-center gap-2">
            <span className={`chip ${CHIP[active.status]}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${DOT[active.status]}`} />
              {LABEL[active.status]}
            </span>
            <span className="chip bg-slate-100 text-ink-2">{active.layer}</span>
          </div>
          <p className="mt-3 text-[14px] font-medium leading-relaxed text-ink">{active.summary}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-3">{active.detail}</p>
        </Card>
      </div>
    </>
  )
}
