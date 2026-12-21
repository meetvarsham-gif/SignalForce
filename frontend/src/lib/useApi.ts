/**
 * useApi — tiny data-fetching hook for live API calls.
 *
 * Returns { data, error, loading, reload } so every page can render explicit
 * loading, error and empty states without pulling in a data-fetching library.
 * The fetcher is invoked on mount (and when `deps` change); `reload` re-runs it.
 */

import { useCallback, useEffect, useState } from 'react'
import { ApiError } from './api'

export interface AsyncState<T> {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => void
}

export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Fetcher identity is intentionally keyed on caller-supplied deps.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fetcher, deps)

  const load = useCallback(() => {
    let alive = true
    setLoading(true)
    setError(null)
    run()
      .then((d) => { if (alive) setData(d) })
      .catch((e) => {
        if (!alive) return
        setError(e instanceof ApiError ? e.message : 'Something went wrong while loading data.')
      })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [run])

  useEffect(load, [load])

  const reload = useCallback(() => { load() }, [load])

  return { data, error, loading, reload }
}
