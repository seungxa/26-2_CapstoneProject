import { lazy, Suspense, useState } from 'react'
import './unwind.css'

const Unwind = lazy(() => import('./Unwind'))

/** Small floating button that opens the fireplace / night-lake break screen. */
export default function UnwindLauncher() {
  const [open, setOpen] = useState(false)

  return (
    <>
      {!open && (
        <button
          type="button"
          className="unwind-launcher"
          onClick={() => setOpen(true)}
          title="Take a short break"
        >
          <span className="unwind-launcher-icon" aria-hidden="true">🔥</span>
          <span className="unwind-launcher-label">Unwind</span>
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <Unwind onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
