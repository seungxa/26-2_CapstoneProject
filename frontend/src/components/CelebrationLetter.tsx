import { useEffect, useRef } from 'react'
import './CelebrationLetter.css'

const PENDING_KEY = 'jobseeker:celebrate-on-login'

/** Called right after a successful sign-in so the next screen shows the letter once. */
export function queueCelebrationLetter() {
  try {
    sessionStorage.setItem(PENDING_KEY, '1')
  } catch {
    // Storage can be blocked (private mode); the letter is optional.
  }
}

/** Returns true once if a letter was queued, and clears the flag. */
export function takeQueuedCelebrationLetter(): boolean {
  try {
    if (sessionStorage.getItem(PENDING_KEY) !== '1') return false
    sessionStorage.removeItem(PENDING_KEY)
    return true
  } catch {
    return false
  }
}

type Props = {
  /** The Track application that was marked Passed */
  pass: { company: string; position: string }
  onClose: () => void
}

export default function CelebrationLetter({ pass, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="celebration-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="celebration-envelope"
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
        aria-describedby="celebration-text"
      >
        <span className="envelope-back" aria-hidden="true" />
        <div className="envelope-paper">
          <button
            ref={closeRef}
            type="button"
            className="celebration-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
          <p id="celebration-title" className="paper-title">Congratulations!</p>
          <p id="celebration-text" className="paper-text">
            You passed <span lang="ko">{pass.company}</span>
            {pass.position && <> &middot; <span lang="ko">{pass.position}</span></>}.
          </p>
          <span className="paper-stamp" aria-hidden="true">PASSED</span>
        </div>
        <span className="envelope-front" aria-hidden="true" />
        <span className="envelope-flap" aria-hidden="true" />
      </div>
    </div>
  )
}
