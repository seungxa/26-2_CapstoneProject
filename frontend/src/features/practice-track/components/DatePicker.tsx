import { useEffect, useState, type KeyboardEvent } from "react";
import { usePopover } from "./usePopover";
import { addDays, monthGrid, monthTitle, shiftMonth, type YearMonth } from "./track/calendar";
import { todayLocal } from "./track/dday";

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const monthOf = (d: string): YearMonth => ({ year: +d.slice(0, 4), month: +d.slice(5, 7) });
const valid = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

/** Notion's date cell editor: a small month calendar just under the cell. Type a date on top or pick a day;
 *  arrows move by a day (up and down by a week), Enter picks, Esc closes. Clear removes the date */
export function DatePicker({ anchor, label, value, onPick, onClose }: {
  anchor: HTMLElement | null; label: string; value: string | null;
  onPick: (v: string | null) => void; onClose: () => void;
}) {
  const today = todayLocal();
  const [month, setMonth] = useState<YearMonth>(monthOf(value ?? today));
  const [focus, setFocus] = useState(value ?? today);
  const [text, setText] = useState(value ?? "");
  const { ref, style, placed, back } = usePopover(anchor, onClose, 252, 252);
  useEffect(() => { if (placed) ref.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus(); }, [placed]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (v: string | null) => { onPick(v); back(); };
  const moveTo = (d: string) => {
    setFocus(d);
    if (d.slice(0, 7) !== `${month.year}-${String(month.month).padStart(2, "0")}`) setMonth(monthOf(d));
    const here = ref.current?.querySelector<HTMLElement>(`[data-day="${d}"]`);
    if (here) here.focus(); // on screen already: focus now, so an Enter right after picks it
    else requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(`[data-day="${d}"]`)?.focus());
  };
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation(); // keys never reach the row or card around it
    if (e.key === "Escape") { e.preventDefault(); onClose(); back(); return; }
    const day = (e.target as HTMLElement).dataset?.day;
    if (!day) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) { e.preventDefault(); moveTo(addDays(day, step)); }
    else if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); moveTo(addDays(day, e.key === "PageUp" ? -30 : 30)); }
  };
  const days = monthGrid(month.year, month.month);
  const inMonth = (d: string) => +d.slice(5, 7) === month.month;
  return (
    <div ref={ref} className="date-picker" role="dialog" aria-label={label} style={style} onKeyDown={onKey}
      onClick={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <input className="opt-search" aria-label={`${label} (YYYY-MM-DD)`} placeholder="YYYY-MM-DD" value={text} inputMode="numeric"
        onChange={(e) => { setText(e.target.value); if (valid(e.target.value)) { setFocus(e.target.value); setMonth(monthOf(e.target.value)); } }}
        onKeyDown={(e) => { if (e.key === "Enter" && valid(text)) { e.preventDefault(); pick(text); } }} />
      <div className="dp-head">
        <strong>{monthTitle(month)}</strong>
        <button type="button" className="dp-nav" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <button type="button" className="dp-nav" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
      </div>
      <div className="dp-grid" role="grid" aria-label={monthTitle(month)}>
        {WEEK.map((w) => <span key={w} className="dp-week" aria-hidden="true">{w}</span>)}
        {days.map((d) => (
          <button key={d} type="button" data-day={d} tabIndex={d === focus ? 0 : -1} aria-pressed={d === value}
            aria-label={new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}
            className={`dp-day${inMonth(d) ? "" : " out"}${d === today ? " today" : ""}${d === value ? " sel" : ""}`}
            onClick={() => pick(d)}>{+d.slice(8)}</button>
        ))}
      </div>
      <div className="dp-foot">
        <button type="button" className="dp-link" onClick={() => pick(today)}>Today</button>
        {value && <button type="button" className="dp-link" onClick={() => pick(null)}>Clear</button>}
      </div>
    </div>
  );
}
