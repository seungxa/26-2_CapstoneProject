import { expect, test } from '@playwright/test';
import { fallbackNotes, notesFromRuns, speechRuns } from '../../../src/features/practice-track/components/pauseNotes';
import { estimateTranscribeSec } from '../../../src/features/practice-track/components/pauseEstimate';

/** 10 samples a second: loud while speaking, quiet otherwise */
const record = (talk: [number, number][], totalSec: number) =>
  Array.from({ length: totalSec * 10 }, (_, i) => {
    const t = i / 10;
    return { t, rms: talk.some(([a, b]) => t >= a && t < b) ? 0.2 : 0.01 };
  });

test('speech runs follow the loud stretches, merging tiny breaks', () => {
  const runs = speechRuns(record([[0.5, 2], [2.2, 3], [5, 7]], 9), 9);
  expect(runs).toHaveLength(2);
  expect(runs[0].start).toBeCloseTo(0.5, 1);
  expect(runs[0].end).toBeCloseTo(3, 1);
  expect(runs[1].start).toBeCloseTo(5, 1);
});

test('a flat or too short recording gives no rhythm', () => {
  expect(speechRuns(record([], 9), 9)).toEqual([]);
  expect(speechRuns(record([[0, 1]], 1), 1)).toEqual([]);
  expect(notesFromRuns([])).toBeNull();
});

test('notes: one word per run, a long pause starts a new line, never past five lines', () => {
  const lines = notesFromRuns([{ start: 0, end: 1 }, { start: 1.3, end: 2 }, { start: 5, end: 6 }])!;
  expect(lines.map((l) => l.length)).toEqual([2, 1]);
  expect(lines[0][1].x).toBeGreaterThan(lines[0][0].x + lines[0][0].w);
  const long = notesFromRuns(Array.from({ length: 200 }, (_, i) => ({ start: i * 3, end: i * 3 + 0.8 })))!;
  expect(long.length).toBeLessThanOrEqual(5);
  for (const line of [...lines, ...long]) for (const w of line) expect(w.x + w.w).toBeLessThanOrEqual(100.0001);
});

test('made-up notes are stable for a seed and fit the pad', () => {
  expect(fallbackNotes(7)).toEqual(fallbackNotes(7));
  const lines = fallbackNotes(7);
  expect(lines).toHaveLength(5);
  for (const line of lines) for (const w of line) expect(w.x + w.w).toBeLessThanOrEqual(100.0001);
});

test('the pen paces to a wait estimate that follows the server model', () => {
  expect(estimateTranscribeSec(60, 'small')).toBe(16);
  expect(estimateTranscribeSec(60, 'base')).toBe(7);
  expect(estimateTranscribeSec(60, 'unknown')).toBeNull();
  expect(estimateTranscribeSec(0, 'small')).toBeNull();
});
