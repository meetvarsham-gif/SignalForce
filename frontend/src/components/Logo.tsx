import clsx from 'clsx'

// SignalForce brand mark — a rising signal line forged inside a navy tile.
export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={clsx('flex items-center gap-2.5', className)}>
      <span className="relative grid h-8 w-8 place-items-center rounded-[9px] bg-navy shadow-[0_2px_8px_rgba(15,41,66,0.35)]">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden>
          <path d="M7 21l5-6.5 3.6 4.2L20 10l5 11" stroke="#3B82F6" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="25" cy="21" r="1.9" fill="#60A5FA" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
            Signal<span className="text-sapphire">Force</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-4">Decision Engine</span>
        </span>
      )}
    </div>
  )
}
