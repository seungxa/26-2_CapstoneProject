import type { VoiceSample } from "../delivery/voice";

/** A stretch of the recording loud enough to be speech (an energy guess, not speech recognition) */
export type SpeechRun = { start: number; end: number };
/** One scribbled "word" on a notes line: left edge and width as a share of the line (0–100) */
export type NoteWord = { x: number; w: number };
export type NoteLines = NoteWord[][];

const MAX_LINES = 5;
const WORD_GAP = 2.6;
/** Pauses at least this long start a new line, the way a note-taker starts a new point */
const NEW_LINE_PAUSE_SEC = 2;
const MIN_WORD = 4, MAX_WORD = 24;

/**
 * Speech-like runs from the recorder's energy samples, with the same split as the delivery summary (a level 35% of the
 * way from the quiet 20th percentile to the loud 80th). Runs closer than 0.25s merge. Empty when the recording is
 * too short or too flat to tell.
 */
export function speechRuns(samples: readonly VoiceSample[], totalSec: number): SpeechRun[] {
  const ok = samples.filter((s) => Number.isFinite(s.t) && Number.isFinite(s.rms) && s.t >= 0 && s.t < totalSec).sort((a, b) => a.t - b.t);
  if (totalSec < 2 || ok.length < 10) return [];
  const energy = ok.map((s) => s.rms).sort((a, b) => a - b);
  const low = energy[Math.floor((energy.length - 1) * 0.2)], high = energy[Math.floor((energy.length - 1) * 0.8)];
  if (high < 0.008 || high - low < Math.max(0.004, high * 0.15)) return [];
  const threshold = low + (high - low) * 0.35;
  const runs: SpeechRun[] = [];
  ok.forEach((s, i) => {
    if (s.rms < threshold) return;
    const end = ok[i + 1]?.t ?? totalSec;
    const last = runs[runs.length - 1];
    if (last && s.t - last.end <= 0.25) last.end = end;
    else runs.push({ start: s.t, end });
  });
  return runs.filter((r) => r.end - r.start >= 0.15);
}

/**
 * Lays the runs out as handwritten notes: one word per run (longer speech, longer word), a long pause starts a new
 * line. Shrinks the writing until it fits on the pad. Null when there is nothing to lay out.
 */
export function notesFromRuns(runs: readonly SpeechRun[]): NoteLines | null {
  if (!runs.length) return null;
  let lines: NoteLines = [[]];
  for (let perSec = 9; perSec >= 1.5; perSec *= 0.8) {
    lines = [[]];
    let x = 0;
    runs.forEach((r, i) => {
      const w = Math.min(MAX_WORD, Math.max(MIN_WORD, (r.end - r.start) * perSec));
      const pause = i ? r.start - runs[i - 1].end : 0;
      if ((pause >= NEW_LINE_PAUSE_SEC && lines[lines.length - 1].length) || x + w > 100) { lines.push([]); x = 0; }
      lines[lines.length - 1].push({ x, w });
      x += w + WORD_GAP;
    });
    if (lines.length <= MAX_LINES) return lines;
  }
  // Very long answers: keep the first five lines at the smallest writing (the pad is a glance, not a record)
  return lines.slice(0, MAX_LINES);
}

/** Plausible notes when the recording gives no rhythm (typed answers, follow-ups, a flat signal). Same seed, same notes. */
export function fallbackNotes(seed = 7): NoteLines {
  let state = seed || 7;
  const rand = () => (state = (state * 48271) % 2147483647) / 2147483647;
  return [0.92, 0.84, 0.96, 0.72, 0.58].map((fill) => {
    const line: NoteWord[] = [];
    let x = 0;
    while (x < fill * 100 - MIN_WORD) {
      const w = Math.min(fill * 100 - x, 6 + rand() * 12);
      line.push({ x, w });
      x += w + WORD_GAP;
    }
    return line;
  });
}
