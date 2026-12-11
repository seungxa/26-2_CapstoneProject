import type { UnwindMode } from './scene'

export type JournalEntry = {
  id: string
  text: string
  mode: UnwindMode
  createdAt: string
}

const JOURNAL_KEY = 'jobseeker:unwind-journal'
const MODE_KEY = 'jobseeker:unwind-mode'
const MAX_ENTRIES = 300

// Everything here lives only in this browser (localStorage). Every access is
// guarded because storage can be unavailable (private windows, blocked data).

export function loadJournal(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(JOURNAL_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as JournalEntry[]) : []
  } catch {
    return []
  }
}

export function saveJournal(entries: JournalEntry[]) {
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)))
  } catch {
    // ignore: the journal is a convenience
  }
}

export function loadMode(): UnwindMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'lake' ? 'lake' : 'fire'
  } catch {
    return 'fire'
  }
}

export function saveMode(mode: UnwindMode) {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    // ignore
  }
}

export function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
