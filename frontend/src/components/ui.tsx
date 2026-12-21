import { AnimatePresence, animate, motion, useInView, useReducedMotion } from 'framer-motion'
import { AlertTriangle, Info, RefreshCw, X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { BAND_STYLE, OUTCOME_STYLE, fmt, readinessColor } from '@/lib/format'
import type { Band, Outcome } from '@/lib/types'

export const EASE = [0.16, 1, 0.3, 1] as const

/* ------------------------------------------------------------------ layout */
export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className, title, subtitle, actions, pad = true, ...rest }: {
  children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; pad?: boolean
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>) {
  return (
    <section className={clsx('card', !pad && 'overflow-hidden', className)} {...rest}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 px-5 pt-4">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
        </header>
      )}
      <div className={clsx(pad && 'p-5', pad && (title || actions) && 'pt-3')}>{children}</div>
    </section>
  )
}

export function Stagger({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial="hidden" animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: delay } } }}>
      {children}
    </motion.div>
  )
}
export const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.42, ease: EASE } },
}
export function Rise({ children, className, ...rest }: { children: ReactNode; className?: string } & React.ComponentProps<typeof motion.div>) {
  return <motion.div variants={item} className={className} {...rest}>{children}</motion.div>
}

/* ------------------------------------------------------------------ numbers */
export function AnimatedNumber({ value, decimals = 0, prefix = '', suffix = '', duration = 0.6, format }: {
  value: number; decimals?: number; prefix?: string; suffix?: string; duration?: number; format?: (v: number) => string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const render = (v: number) => { el.textContent = prefix + (format ? format(v) : v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })) + suffix }
    if (reduce) { render(value); from.current = value; return }
    const c = animate(from.current, value, { duration, ease: EASE, onUpdate: render })
    from.current = value
    return () => c.stop()
  }, [value, decimals, prefix, suffix, duration, reduce, format])
  return <span ref={ref} className="num" />
}

export function Meter({ value, max = 100, color, className, height = 6, delay = 0 }: { value: number; max?: number; color?: string; className?: string; height?: number; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-20px' })
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div ref={ref} className={clsx('w-full overflow-hidden rounded-full bg-slate-100', className)} style={{ height }}
      role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max}>
      <motion.div className="h-full rounded-full" style={{ background: color ?? readinessColor(value) }}
        initial={{ width: 0 }} animate={{ width: inView ? `${pct}%` : 0 }} transition={{ duration: 0.7, ease: EASE, delay }} />
    </div>
  )
}

export function ReadinessGauge({ value, size = 64, stroke = 6, label = true }: { value: number; size?: number; stroke?: number; label?: boolean }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const arc = 0.75
  const pct = Math.max(0, Math.min(100, value)) / 100
  const color = readinessColor(value)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Readiness ${value.toFixed(1)} of 100`}>
      <svg width={size} height={size} className="rotate-[135deg]">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF2F7" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * arc} ${c}`} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          initial={{ strokeDasharray: `0 ${c}` }} animate={{ strokeDasharray: `${c * arc * pct} ${c}` }} transition={{ duration: 0.8, ease: EASE }} />
      </svg>
      {label && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="num font-semibold leading-none text-ink" style={{ fontSize: size * 0.24 }}>
            <AnimatedNumber value={value} decimals={1} />
          </span>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ badges */
export function OutcomeBadge({ outcome, size = 'md' }: { outcome: Outcome; size?: 'sm' | 'md' }) {
  const s = OUTCOME_STYLE[outcome]
  return (
    <span className={clsx('chip whitespace-nowrap', size === 'sm' && 'h-5 px-2 text-[11px]')} style={{ background: s.soft, color: s.color }}>
      <span aria-hidden className="text-[8px]">{s.icon}</span>
      {outcome}
    </span>
  )
}

export function BandBadge({ band }: { band: Band }) {
  const s = BAND_STYLE[band]
  return <span className="chip" style={{ background: s.soft, color: s.color }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />{s.label}</span>
}

export function ConfidencePill({ value, borderline }: { value: number; borderline?: boolean }) {
  return (
    <span className={clsx('chip num', borderline ? 'bg-incubate-50 text-incubate-700' : 'bg-slate-100 text-ink-2')}
      title={borderline ? 'Borderline — human review recommended' : 'Model confidence'}>
      {borderline && <AlertTriangle className="h-3 w-3" aria-hidden />}
      {fmt.pct(value, 1)}
    </span>
  )
}

export function BorderlineBadge({ compact }: { compact?: boolean }) {
  return (
    <span className="chip bg-incubate-50 text-incubate-700 ring-1 ring-inset ring-incubate/20">
      <AlertTriangle className="h-3 w-3" aria-hidden />
      {compact ? 'Review' : 'Human Review Recommended'}
    </span>
  )
}

/* ------------------------------------------------------------------ states */
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={clsx('skeleton', className)} style={style} aria-hidden />
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: EASE }}
      className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-sapphire-50 text-sapphire">{icon}</div>}
      <div className="text-[15px] font-semibold text-ink">{title}</div>
      {body && <div className="mt-1.5 max-w-sm text-sm text-ink-3">{body}</div>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <span className={clsx('inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)} aria-hidden />
}

export function LoadingState({ label = 'Loading live data…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <Spinner className="h-6 w-6 text-sapphire" />
      <div className="text-sm text-ink-3">{label}</div>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: EASE }}
      className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-archive/10 text-archive">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <div className="text-[15px] font-semibold text-ink">Couldn’t load data</div>
      <div className="mt-1.5 max-w-sm text-sm text-ink-3">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="btn-outline mt-5">
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      )}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ sample-data banner */
export function SampleDataBanner() {
  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-incubate/20 bg-incubate-50 px-4 py-3">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-incubate-700" />
      <p className="text-[13px] leading-relaxed text-incubate-700">
        <span className="font-semibold">Sample data.</span> These figures are illustrative placeholders, not live model output.
        The Python ML pipeline and API connect in the next build pass and will replace them with real Random Forest predictions.
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ overlays */
export function Modal({ open, onClose, title, subtitle, children, footer, width = 560 }: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: number
}) {
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div className="absolute inset-0 bg-navy-900/40 backdrop-blur-[2px]" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
          <motion.div role="dialog" aria-modal="true" aria-labelledby={id}
            className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-pop sm:rounded-2xl"
            style={{ maxWidth: width }}
            initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE }}>
            <div className="flex items-start justify-between gap-4 border-b border-hair px-6 py-4">
              <div>
                <h2 id={id} className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
                {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
              </div>
              <button onClick={onClose} aria-label="Close dialog" className="rounded-lg p-1.5 text-ink-3 hover:bg-slate-100 hover:text-ink"><X className="h-4 w-4" /></button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex items-center justify-end gap-2 border-t border-hair bg-slate-50/60 px-6 py-3.5">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ------------------------------------------------------------------ controls */
export function Segmented<T extends string>({ options, value, onChange, id, size = 'md' }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; id: string; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="radiogroup">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button key={o.value} role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            className={clsx('relative rounded-md font-medium transition-colors', size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]', active ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}>
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-md bg-white shadow-[0_1px_2px_rgba(15,23,42,0.1),0_0_0_1px_rgba(15,23,42,0.04)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="relative flex items-center gap-1.5">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ChartTooltip({ active, payload, label, formatter }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-[150px] rounded-xl bg-navy-900/95 px-3 py-2.5 text-xs text-white shadow-pop backdrop-blur">
      {label != null && <div className="mb-1.5 font-semibold text-white/90">{label}</div>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-white/70"><span className="h-2 w-2 rounded-sm" style={{ background: p.color || p.fill || p.payload?.fill }} />{p.name}</span>
          <span className="num font-medium">{formatter ? formatter(p.value, p) : typeof p.value === 'number' ? p.value.toLocaleString('en-US', { maximumFractionDigits: 1 }) : p.value}</span>
        </div>
      ))}
    </div>
  )
}
