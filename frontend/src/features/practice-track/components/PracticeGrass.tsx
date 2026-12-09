import { dayKey, grassWeeks, GRASS_WEEKS, practiceDays, streak } from "../practice/streak";
import type { SessionSummary } from "../types";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const label = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Practice days of the last 12 weeks and the current streak, at the top of History.
 *  A practiced day is a filled square, any other day an outline, so it does not rely on color alone */
export function PracticeGrass({ rows, today = new Date() }: { rows: SessionSummary[]; today?: Date }) {
  const days = practiceDays(rows);
  const run = streak(days, today);
  const weeks = grassWeeks(today);
  const shown = weeks.flat().filter((d): d is Date => !!d);
  const practiced = shown.filter((d) => days.has(dayKey(d))).length;
  const summary = `Practiced on ${plural(practiced, "day")} in the last ${GRASS_WEEKS} weeks`;
  return (
    <section className="grass" aria-label="Practice days" data-testid="practice-grass">
      <p className="grass-streak">
        {run > 0
          ? <><span className="grass-num">{run}</span> {run === 1 ? "day" : "days"} in a row</>
          : <span className="grass-start">Practice today to start a streak.</span>}
      </p>
      <div className="grass-grid" role="img" aria-label={`${summary}. ${run > 0 ? `${plural(run, "day")} in a row.` : "No current streak."}`}>
        {weeks.map((w, i) => (
          <div className="grass-week" key={i}>
            {w.map((d, j) => {
              if (!d) return <i key={j} className="grass-day future" />;
              const k = dayKey(d);
              const n = days.get(k) ?? 0;
              return <i key={j} className={`grass-day${n ? " on" : ""}${k === dayKey(today) ? " today" : ""}`} title={`${label(d)}: ${n ? plural(n, "practice") : "No practice"}`} />;
            })}
          </div>
        ))}
      </div>
      <p className="small muted grass-note">{summary}</p>
    </section>
  );
}
