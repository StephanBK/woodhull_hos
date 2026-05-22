import React, { useEffect, useState } from 'react'
import { api } from './api'
import HospitalDayView from './components/HospitalDayView'
import ErrorBoundary from './components/ErrorBoundary'

/**
 * Standalone Hospital site.
 *
 * Unlike the main scheduler app, this has no role selector and no login —
 * it is only ever the Hospital view. It shares the main app's backend, so
 * any flag made here shows up there and vice versa.
 */
export default function App() {
  const [config, setConfig] = useState(null)
  const [bootError, setBootError] = useState(null)

  useEffect(() => {
    api.config()
      .then(setConfig)
      .catch(e => setBootError(e.message))
  }, [])

  return (
    <div className="min-h-full">
      <header className="border-b-2 border-ink bg-paper">
        <div className="max-w-screen-sm mx-auto px-4 py-3 flex items-center gap-3">
          <div className="flex flex-col leading-none">
            <div className="font-display text-2xl tracking-wider text-ink">
              WOODHULL <span className="text-warn">SWR</span>
            </div>
            <div className="font-mono text-[9px] uppercase tracking-widest text-ink/60">
              hospital schedule
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-screen-sm mx-auto px-4 py-4">
        {bootError && (
          <div className="border-2 border-warn bg-warn/10 p-3 font-mono text-sm text-warn mb-4">
            Could not reach the scheduler backend: {bootError}
          </div>
        )}

        <ErrorBoundary>
          <HospitalDayView projectStartDate={config?.project_start_date} />
        </ErrorBoundary>
      </main>
    </div>
  )
}
