import { expect, test } from "@playwright/test";
import { dayKey, grassWeeks, practiceDays, streak } from "../../../src/features/practice-track/practice/streak";

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h);
const row = (d: Date, over: { recorded_count?: number; finished_at?: string | null } = {}) =>
  ({ created_at: d.toISOString(), finished_at: null, recorded_count: 1, ...over });

test("a day counts when a session was recorded or finished; empty sessions do not", () => {
  const days = practiceDays([row(at(2026, 12, 8)), row(at(2026, 12, 8, 15)), row(at(2026, 12, 7), { recorded_count: 0 }),
    row(at(2026, 12, 6), { recorded_count: 0, finished_at: at(2026, 12, 6, 11).toISOString() })]);
  expect(days.get("2026-12-08")).toBe(2);
  expect(days.has("2026-12-07")).toBe(false);
  expect(days.has("2026-12-06")).toBe(true);
});

test("the streak runs back from today, and one that ended yesterday still counts", () => {
  const days = practiceDays([row(at(2026, 12, 7)), row(at(2026, 12, 8)), row(at(2026, 12, 5))]);
  expect(streak(days, at(2026, 12, 8))).toBe(2);
  expect(streak(days, at(2026, 12, 9))).toBe(2);
  expect(streak(days, at(2026, 12, 10))).toBe(0);
});

test("the streak crosses a month boundary", () => {
  const days = practiceDays([row(at(2026, 11, 30)), row(at(2026, 12, 1))]);
  expect(streak(days, at(2026, 12, 1))).toBe(2);
});

test("the grid is 12 weeks of Sunday-first columns ending with today's week", () => {
  const today = at(2026, 12, 9); // a Wednesday
  const weeks = grassWeeks(today);
  expect(weeks).toHaveLength(12);
  expect(weeks.every((w) => w.length === 7)).toBe(true);
  expect(weeks[0][0]!.getDay()).toBe(0);
  const last = weeks[11];
  expect(dayKey(last[3]!)).toBe("2026-12-09");
  expect(last.slice(4)).toEqual([null, null, null]);
});
