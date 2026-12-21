import { AnimatePresence, motion } from 'framer-motion'
import {
  BrainCircuit, Cloud, Database, LayoutDashboard, LayoutGrid, Menu, Search, Sparkles, X,
} from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { fmt } from '@/lib/format'
import { api } from '@/lib/api'
import { useApi } from '@/lib/useApi'
import { EASE, Skeleton } from './ui'
import { Logo } from './Logo'

const NAV = [
  { to: '/app/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/portfolio', label: 'Product Portfolio', icon: LayoutGrid },
  { to: '/app/analytics', label: 'Analytics', icon: BrainCircuit },
  { to: '/app/insights', label: 'AI Insights', icon: Sparkles },
  { to: '/app/data', label: 'Data Management', icon: Database },
  { to: '/app/architecture', label: 'AWS Architecture', icon: Cloud },
]

export function AppShell() {
  const [mobileNav, setMobileNav] = useState(false)
  const loc = useLocation()

  useEffect(() => setMobileNav(false), [loc.pathname])
  const section = loc.pathname.split('/')[2] ?? ''
  useEffect(() => { window.scrollTo({ top: 0 }) }, [section])

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow-pop">Skip to content</a>

      {/* Desktop rail */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[240px] flex-col border-r border-hair bg-white/80 backdrop-blur-xl lg:flex">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileNav && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-navy-900/30 lg:hidden" onClick={() => setMobileNav(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside className="fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col bg-white shadow-pop lg:hidden"
              initial={{ x: -288 }} animate={{ x: 0 }} exit={{ x: -288 }} transition={{ duration: 0.24, ease: EASE }}>
              <button className="absolute right-3 top-4 rounded-lg p-1.5 text-ink-3 hover:bg-slate-100" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X className="h-4 w-4" /></button>
              <Sidebar />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="lg:pl-[240px]">
        <TopBar onMenu={() => setMobileNav(true)} />
        <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <motion.div key={section} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE }}>
            <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
          </motion.div>
        </main>
      </div>
    </div>
  )
}

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      <Skeleton className="h-80" />
    </div>
  )
}

function Sidebar() {
  return (
    <>
      <div className="flex h-16 items-center px-5"><Logo /></div>
      <nav className="flex-1 space-y-0.5 px-3 py-2" aria-label="Primary">
        <div className="eyebrow px-2.5 pb-2 pt-1">Workspace</div>
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => clsx('group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors',
            isActive ? 'text-navy' : 'text-ink-3 hover:bg-slate-100/80 hover:text-ink')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-lg bg-sapphire-50 ring-1 ring-inset ring-sapphire/15" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                <Icon className={clsx('relative h-[17px] w-[17px]', isActive ? 'text-sapphire' : 'text-ink-4 group-hover:text-ink-3')} strokeWidth={2} />
                <span className="relative">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-xl border border-hair bg-gradient-to-b from-white to-slate-50 p-3">
        <div className="eyebrow mb-1">Active snapshot</div>
        <div className="truncate text-[13px] font-medium text-ink">Live portfolio</div>
        <SnapshotStats />
        <div className="mt-2.5 flex items-center gap-2 border-t border-hair pt-2.5">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-navy text-[10px] font-semibold text-white">IV</span>
          <span className="text-xs text-ink-3">Innovation Team</span>
        </div>
      </div>
    </>
  )
}

function SnapshotStats() {
  const { data, loading } = useApi(api.dashboard)
  if (loading) return <div className="num mt-0.5 text-xs text-ink-4">Loading…</div>
  if (!data) return <div className="num mt-0.5 text-xs text-ink-4">Backend offline</div>
  return (
    <div className="num mt-0.5 text-xs text-ink-3">
      {data.kpis.total_concepts} concepts · {fmt.int(data.kpis.total_observations)} obs
    </div>
  )
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-hair/80 bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <button className="rounded-lg p-2 text-ink-2 hover:bg-slate-100 lg:hidden" onClick={onMenu} aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
        <div className="flex items-center gap-2 lg:hidden"><Logo compact /></div>
        <div className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-hair bg-white text-sm text-ink-4 md:w-72 md:justify-start md:px-3">
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden md:inline">Search concepts, customers…</span>
          <kbd className="ml-auto hidden rounded border border-hair bg-slate-50 px-1.5 font-mono text-[10px] text-ink-4 md:inline">⌘K</kbd>
        </div>
        <span className="chip h-7 bg-pilot-50 px-2.5 text-[11px] font-semibold text-pilot-700">
          <span className="h-1.5 w-1.5 rounded-full bg-pilot" /> Live API
        </span>
      </div>
    </header>
  )
}
