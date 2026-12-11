import type { CalendarItem } from "../../types";

export type YearMonth = { year: number; month: number }; // month 1..12

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** 42 dates (six Sunday-first weeks) covering the month, as YYYY-MM-DD. Computed in UTC so no time zone shifts a day */
export function monthGrid(year: number, month: number): string[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = Date.UTC(year, month - 1, 1 - first.getUTCDay());
  return Array.from({ length: 42 }, (_, i) => iso(new Date(start + i * 86_400_000)));
}

export function shiftMonth({ year, month }: YearMonth, by: number): YearMonth {
  const index = year * 12 + (month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export const monthTitle = ({ year, month }: YearMonth) =>
  new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** Calendar items by date, keeping their order within a day */
export function byDate(items: CalendarItem[]): Map<string, CalendarItem[]> {
  const days = new Map<string, CalendarItem[]>();
  for (const item of items) days.set(item.date, [...(days.get(item.date) ?? []), item]);
  return days;
}

/** Which application date a calendar item shows, so dragging it to another day changes that date. Results are
 *  past records of a stage and stay where they are */
export const DATE_FIELD: Partial<Record<CalendarItem["kind"], "applied_at" | "deadline" | "next_step_on">> = {
  applied: "applied_at", deadline: "deadline", next_step: "next_step_on",
};

/** YYYY-MM-DD moved by n days (UTC, so no time zone shifts it) */
export const addDays = (date: string, n: number) => iso(new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000));
