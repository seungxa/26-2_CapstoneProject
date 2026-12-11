import { useCallback, useEffect, useRef, useState } from 'react'
import { createFireScene } from './fireScene'
import { createLakeScene } from './lakeScene'
import {
  loadJournal,
  loadMode,
  newId,
  saveJournal,
  saveMode,
  type JournalEntry,
} from './journal'
import type { Point, Scene, UnwindMode } from './scene'
import './unwind.css'

const COPY: Record<UnwindMode, { name: string; write: string; toss: string; verb: string }> = {
  fire: { name: 'Fireplace', write: 'Write on paper', toss: 'Toss into the fire', verb: 'Burned' },
  lake: { name: 'Night lake', write: 'Write on a stone', toss: 'Toss into the lake', verb: 'Sunk' },
}

const MAX_LENGTH = 140

type Props = { onClose: () => void }

export default function Unwind({ onClose }: Props) {
  const [mode, setMode] = useState<UnwindMode>(loadMode)
  const [journal, setJournal] = useState<JournalEntry[]>(loadJournal)
  const [composing, setComposing] = useState(false)
  const [journalOpen, setJournalOpen] = useState(false)
  const [text, setText] = useState('')
  const [keep, setKeep] = useState(true)
  const [tossing, setTossing] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)

  const copy = COPY[mode]

  // ---- scene render loop ----
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const scene = mode === 'fire' ? createFireScene() : createLakeScene()
    sceneRef.current = scene

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(rect.width * dpr))
      canvas.height = Math.max(1, Math.round(rect.height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      scene.resize(rect.width, rect.height, dpr)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      scene.frame(ctx, now / 1000, dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [mode])

  // ---- page chrome: lock scroll, Esc to step back ----
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    rootRef.current?.focus()
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (composing) setComposing(false)
      else if (journalOpen) setJournalOpen(false)
      else onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [composing, journalOpen, onClose])

  useEffect(() => {
    if (composing) noteRef.current?.focus()
  }, [composing])

  const changeMode = (next: UnwindMode) => {
    if (next === mode || tossing) return
    setMode(next)
    saveMode(next)
  }

  const toss = useCallback(async () => {
    const note = text.trim()
    const root = rootRef.current
    const scene = sceneRef.current
    if (!note || !root || !scene || tossing) return

    const rootRect = root.getBoundingClientRect()
    const fieldRect = noteRef.current?.getBoundingClientRect()
    const from: Point = fieldRect
      ? { x: fieldRect.left + fieldRect.width / 2 - rootRect.left, y: fieldRect.top + fieldRect.height / 2 - rootRect.top }
      : { x: rootRect.width / 2, y: rootRect.height * 0.85 }
    const tossedMode = mode

    setTossing(true)
    setComposing(false)
    setText('')

    if (keep) {
      setJournal((entries) => {
        const next = [
          { id: newId(), text: note, mode: tossedMode, createdAt: new Date().toISOString() },
          ...entries,
        ]
        saveJournal(next)
        return next
      })
    }

    await scene.toss(from)
    setTossing(false)
  }, [keep, mode, text, tossing])

  const removeEntry = (id: string) => {
    setJournal((entries) => {
      const next = entries.filter((e) => e.id !== id)
      saveJournal(next)
      return next
    })
  }

  return (
    <div
      ref={rootRef}
      className={`unwind unwind-${mode}`}
      role="dialog"
      aria-modal="true"
      aria-label="Unwind"
      tabIndex={-1}
    >
      <canvas key={mode} ref={canvasRef} className="unwind-canvas" aria-hidden="true" />

      <div className="unwind-topbar">
        <div className="unwind-modes" role="group" aria-label="Scene">
          {(['fire', 'lake'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => changeMode(m)}
              disabled={tossing}
            >
              <span aria-hidden="true">{m === 'fire' ? '🔥' : '🌙'}</span>
              {COPY[m].name}
            </button>
          ))}
        </div>

        <div className="unwind-actions">
          <button
            type="button"
            className="unwind-chip"
            aria-expanded={journalOpen}
            onClick={() => setJournalOpen((o) => !o)}
          >
            Journal{journal.length ? ` · ${journal.length}` : ''}
          </button>
          <button type="button" className="unwind-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
      </div>

      <div className="unwind-bottom">
        {composing ? (
          <form
            className="unwind-composer"
            onSubmit={(event) => {
              event.preventDefault()
              void toss()
            }}
          >
            <textarea
              ref={noteRef}
              value={text}
              maxLength={MAX_LENGTH}
              rows={3}
              placeholder="Write it down…"
              aria-label="Note"
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault()
                  void toss()
                }
              }}
            />
            <div className="unwind-composer-row">
              <label className="unwind-keep">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
                Save to journal
              </label>
              <span className="unwind-count">{text.length}/{MAX_LENGTH}</span>
            </div>
            <div className="unwind-composer-row">
              <button type="button" className="unwind-ghost" onClick={() => setComposing(false)}>
                Cancel
              </button>
              <button type="submit" className="unwind-primary" disabled={!text.trim()}>
                {copy.toss}
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="unwind-primary unwind-write"
            onClick={() => setComposing(true)}
            disabled={tossing}
          >
            {copy.write}
          </button>
        )}
      </div>

      {journalOpen && (
        <aside className="unwind-journal" aria-label="Journal">
          <header>
            <h2>Journal</h2>
            <button
              type="button"
              className="unwind-close"
              onClick={() => setJournalOpen(false)}
              aria-label="Close journal"
            >
              ×
            </button>
          </header>
          <p className="unwind-journal-note">Saved only in this browser.</p>
          {journal.length === 0 ? (
            <p className="unwind-empty">Nothing here yet.</p>
          ) : (
            <ol>
              {journal.map((entry) => (
                <li key={entry.id}>
                  <div className="unwind-entry-meta">
                    <span>
                      {COPY[entry.mode]?.verb ?? ''} ·{' '}
                      {new Date(entry.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      className="unwind-delete"
                      onClick={() => removeEntry(entry.id)}
                      aria-label="Delete entry"
                    >
                      Delete
                    </button>
                  </div>
                  <p>{entry.text}</p>
                </li>
              ))}
            </ol>
          )}
        </aside>
      )}
    </div>
  )
}
