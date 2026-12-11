import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fallbackNotes, type NoteLines } from "./pauseNotes";
import "./InterviewPause.css";

/** A handwriting-like stroke for one word: a soft wave whose humps keep one size however long the word is,
 * with the height varied per word so the notes don't look stamped */
function wave(seed: number, width: number) {
  const amp = 2.2 + ((seed * 37) % 10) / 4;
  const humps = Math.max(2, Math.round((width - 4) / 10));
  const step = (width - 4) / humps;
  return "M2 6 " + Array.from({ length: humps }, (_, i) => `Q ${2 + (i + 0.5) * step} ${6 + (i % 2 ? amp : -amp)} ${2 + (i + 1) * step} 6`).join(" ");
}

/** What is going on in the room, one line at a time (low stakes, so the tone can be light) */
const ASIDES = {
  notes: ["Take a breath.", "Nodding along…", "Writing down your answer…", "Underlining a good point…"],
  followup: ["Rereading your answer…", "Picking a follow-up…", "Choosing the right words…"],
} as const;
const ASIDE_MS = 3000;
/** Before the first word (lets the card's entrance finish) */
const LEAD_MS = 400;
/** Writing speed when there is no estimate: ms per 1% of the line */
const LOOP_MS_PER_UNIT = 22;
/** Pen travel to the next line, in line units (the pen lifts, so no ink) */
const NEW_LINE_UNITS = 8;

/** A fountain pen in the team's greens, drawn along the x axis from its tip and tilted to write */
function Pen() {
  const id = useId().replace(/:/g, "");
  return <svg viewBox="0 0 32 32" width="40" height="40">
    <defs>
      <linearGradient id={`${id}-barrel`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--brand, #029b2d)" }} />
        <stop offset=".55" style={{ stopColor: "var(--brand-ink, #08702a)" }} />
        <stop offset="1" style={{ stopColor: "var(--brand-hover, #065922)" }} />
      </linearGradient>
      <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--surface, #fff)" }} />
        <stop offset="1" style={{ stopColor: "var(--text-2, #475569)" }} />
      </linearGradient>
    </defs>
    <g transform="translate(3 29) rotate(-45)">
      <path d="M0 0 L7.5 -2.9 Q8.6 0 7.5 2.9 Z" fill={`url(#${id}-metal)`} />
      <path className="pen-slit" d="M1.6 0 H6.2" />
      <rect className="pen-grip" x="7.2" y="-3.1" width="4" height="6.2" rx="1" />
      <rect x="11" y="-3.7" width="17" height="7.4" rx="3.7" fill={`url(#${id}-barrel)`} />
      <rect className="pen-shine" x="13" y="-2.7" width="11" height="1.3" rx=".65" />
      <rect x="21.6" y="-3.7" width="1.6" height="7.4" fill={`url(#${id}-metal)`} />
      <rect x="17" y="-4.9" width="9.5" height="1.5" rx=".75" fill={`url(#${id}-metal)`} />
    </g>
  </svg>;
}

/**
 * One schedule for the words and the pen, so the pen tip stays where the ink is. Ink and pen travel share one speed;
 * across gaps and line breaks the pen moves without ink. Timed: written once across the expected wait.
 * No estimate: written, held, faded, and written again.
 */
function animateNotes(pad: HTMLElement, pen: HTMLElement, expectedSec: number | null): Animation[] {
  const words = [...pad.querySelectorAll<SVGSVGElement>("svg.pause-word")];
  if (!words.length) return [];
  const box = pad.getBoundingClientRect();
  const lineWidth = pad.querySelector<HTMLElement>(".pause-row")!.getBoundingClientRect().width || 1;
  const spots = words.map((word) => {
    const r = word.getBoundingClientRect();
    return { x: r.left - box.left - pad.clientLeft, y: r.top - box.top - pad.clientTop + r.height / 2, w: r.width, line: Number(word.dataset.line) };
  });
  // Distance in line units: ink for each word, travel for the gap before it
  const steps = spots.map((s, i) => {
    const prev = spots[i - 1];
    const travel = !prev ? 0 : prev.line !== s.line ? NEW_LINE_UNITS : Math.max(0, ((s.x - prev.x - prev.w) / lineWidth) * 100);
    return { travel, ink: (s.w / lineWidth) * 100 };
  });
  const units = steps.reduce((sum, s) => sum + s.travel + s.ink, 0) || 1;
  const timed = !!expectedSec;
  const writeMs = timed ? Math.max(600, expectedSec * 1000 - LEAD_MS) : units * LOOP_MS_PER_UNIT;
  const msPerUnit = writeMs / units;
  const lead = timed ? LEAD_MS : 0;
  const cycle = lead + writeMs + (timed ? 0 : 1600);
  const at = (ms: number) => Math.min(1, ms / cycle);
  const opts: KeyframeAnimationOptions = { duration: cycle, iterations: timed ? 1 : Infinity, fill: "forwards", easing: "linear" };
  const out: Animation[] = [];
  const penFrames: Keyframe[] = [];
  let t = lead;
  spots.forEach((s, i) => {
    t += steps[i].travel * msPerUnit;
    const start = t, end = t + steps[i].ink * msPerUnit;
    t = end;
    const ink: Keyframe[] = [{ strokeDashoffset: 1, opacity: 1, offset: 0 }, { strokeDashoffset: 1, offset: at(start) }, { strokeDashoffset: 0, offset: at(end) }];
    if (!timed) ink.push({ strokeDashoffset: 0, opacity: 1, offset: at(cycle - 600) }, { strokeDashoffset: 0, opacity: 0, offset: 1 });
    else if (at(end) < 1) ink.push({ strokeDashoffset: 0, offset: 1 });
    out.push(words[i].querySelector("path")!.animate(ink, opts));
    penFrames.push({ transform: `translate(${s.x}px, ${s.y}px)`, offset: at(start) }, { transform: `translate(${s.x + s.w}px, ${s.y}px)`, offset: at(end) });
  });
  if (penFrames[0].offset !== 0) penFrames.unshift({ ...penFrames[0], offset: 0 });
  if (penFrames[penFrames.length - 1].offset !== 1) penFrames.push({ ...penFrames[penFrames.length - 1], offset: 1 });
  out.push(pen.animate(penFrames, opts));
  return out;
}

/**
 * The few seconds after an answer, as in an interview room: the interviewer writes notes in the rhythm of what you
 * said (long pauses start a new line) while you take a breath. When the transcript arrives, the notes turn into it.
 */
/** The words a screen reader should hear for this pause (SessionRunner announces them from a stable status region) */
export function pauseAnnouncement(mode: "notes" | "followup", done: boolean) {
  return done ? "Noted." : mode === "notes" ? "Taking notes…" : "Thinking of a follow-up…";
}

export default function InterviewPause({ mode, expectedSec, notes, transcript }: {
  mode: "notes" | "followup";
  expectedSec: number | null;
  /** Words laid out from the recording's speech rhythm; made-up notes when missing */
  notes?: NoteLines | null;
  /** Set once the server has transcribed: shown in place of the notes for a moment */
  transcript?: string;
}) {
  const lines = useMemo(() => (notes?.length ? notes : fallbackNotes(mode === "notes" ? 7 : 11)), [notes, mode]);
  const padRef = useRef<HTMLDivElement>(null);
  const penRef = useRef<HTMLSpanElement>(null);
  const done = !!transcript;
  // The line's width in pixels, so each word's wave keeps the same hump size on any screen
  const [lineWidth, setLineWidth] = useState(800);
  useEffect(() => {
    const pad = padRef.current, pen = penRef.current;
    if (done || !pad || !pen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let running: Animation[] = [];
    let width = -1;
    // Positions depend on the pad's width: start once it is laid out, and again only if the width changes
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      setLineWidth(pad.querySelector<HTMLElement>(".pause-row")?.getBoundingClientRect().width || width);
      running.forEach((a) => a.cancel());
      running = animateNotes(pad, pen, expectedSec);
    });
    observer.observe(pad);
    // Leaving for "Noted.": freeze what was written (looping notes can't finish), then the notes fade out
    return () => { observer.disconnect(); running.forEach((a) => a.pause()); };
  }, [expectedSec, lines, done]);

  // The aside changes every few seconds; screen readers hear only the status title, not every change
  const [aside, setAside] = useState(0);
  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => setAside((n) => (n + 1) % ASIDES[mode].length), ASIDE_MS);
    return () => clearInterval(timer);
  }, [mode, done]);

  const title = pauseAnnouncement(mode, done);
  let wordIndex = 0;
  return <div className={`interview-pause${done ? " done" : ""}`} data-testid="interview-pause">
    <div className="pause-head">
      <p className="pause-title">{title}</p>
      {!done && <p className="pause-aside" aria-hidden="true"><span key={aside}>{ASIDES[mode][aside]}</span></p>}
    </div>
    <div className="pause-pad" ref={padRef}>
      <div className="pause-notes" aria-hidden="true">
        {lines.map((line, li) => <div className="pause-row" key={li}>
          {line.map((word) => {
            const n = wordIndex++;
            const units = Math.max(20, (word.w / 100) * lineWidth);
            return <svg key={n} className="pause-word" data-line={li} viewBox={`0 0 ${units} 12`} preserveAspectRatio="none" style={{ left: `${word.x}%`, width: `${word.w}%` }}>
              <path d={wave(n, units)} pathLength={1} />
            </svg>;
          })}
        </div>)}
      </div>
      {done && <p className="pause-heard" lang="ko">{transcript}</p>}
      <span className="pause-pen" ref={penRef} aria-hidden="true"><Pen /></span>
    </div>
  </div>;
}
