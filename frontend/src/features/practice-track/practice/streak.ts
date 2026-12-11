import type { SessionSummary } from "../types";

/** 연습 잔디(ADR 0010): History가 이미 불러온 세션 목록만으로 계산한다. 날짜는 사용자의 현지 날짜 */
export const GRASS_WEEKS = 12;

/** Local "YYYY-MM-DD" of a date */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Days with practice: a session that was recorded or finished, counted on the day it started */
export function practiceDays(rows: Pick<SessionSummary, "created_at" | "finished_at" | "recorded_count">[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const r of rows) {
    if (!r.recorded_count && !r.finished_at) continue;
    const k = dayKey(new Date(r.created_at));
    days.set(k, (days.get(k) ?? 0) + 1);
  }
  return days;
}

/** Days in a row up to today. A streak that ended yesterday still counts until today is over */
export function streak(days: Map<string, number>, today: Date): number {
  let d = days.has(dayKey(today)) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(dayKey(d))) { n += 1; d = addDays(d, -1); }
  return n;
}

/** Columns of weeks (Sunday first), the last one holding today. Days after today are null */
export function grassWeeks(today: Date, weeks = GRASS_WEEKS): (Date | null)[][] {
  const start = addDays(today, -today.getDay() - 7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => { const d = addDays(start, w * 7 + i); return d > today ? null : d; }));
}
