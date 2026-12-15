import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type MouseEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useContextMenu, type MenuItem } from "../components/ContextMenu";
import { SearchToggle } from "../components/SearchToggle";
import { SortButton, type SortState } from "../components/SortButton";
import { IconButton } from "../components/IconButton";
import { api } from "../api";
import { addDays, byDate, DATE_FIELD, monthGrid, monthTitle, shiftMonth, type YearMonth } from "../components/track/calendar";
import { todayLocal } from "../components/track/dday";
import { AddApplicationButton } from "../components/track/NewApplication";
import { dayLabel } from "../components/track/format";
import { label as stored, langOf } from "../labels";
import type { CalendarItem } from "../types";

const KIND: Record<CalendarItem["kind"], string> = { applied: "Applied", deadline: "Deadline", next_step: "Next", result: "Result" };
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHOWN = 3;

/** What a chip adds after its kind: the next step's name, or the stage and result in English */
function detail(item: CalendarItem): string {
  if (item.kind === "result") {
    const [stage, result] = item.label.split(" ");
    return `${stored("stage", stage)} ${stored("result", result)}`;
  }
  return item.kind === "next_step" ? item.label : "";
}

const chipKey = (item: CalendarItem) => `${item.application_id}-${item.kind}`;

function Chip({ item, move, onMenu }: { item: CalendarItem; move?: HTMLAttributes<HTMLAnchorElement>; onMenu: (e: MouseEvent<HTMLAnchorElement>) => void }) {
  const more = detail(item);
  return (
    <Link to={`/track/${item.application_id}`} state={{ from: "/track/calendar" }} className={`cal-chip ${item.kind}`} title={`${KIND[item.kind]} ${item.company}${more ? ` · ${more}` : ""}`}
      data-chip={chipKey(item)} draggable={!!move} {...move} onContextMenu={onMenu}>
      {KIND[item.kind]} <span lang={langOf(item.company)}>{item.company}</span>
      {more && <span className="cal-more" lang={item.kind === "next_step" ? langOf(more) : undefined}> · {more}</span>}
    </Link>
  );
}

const thisMonth = (): YearMonth => {
  const today = todayLocal();
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
};

/** Month calendar of applied dates, deadlines, next steps and stage results. On a phone it lists the days that have items.
 *  Drag an applied date, deadline or next step to another day (or Alt+arrows) and the application gets that date,
 *  the same change the application page makes. The chip moves at once and goes back if the server refuses */
export default function TrackCalendar() {
  const [ym, setYm] = useState(thisMonth);
  const [items, setItems] = useState<CalendarItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const grid = monthGrid(ym.year, ym.month);
  const first = grid[0];
  const last = grid[grid.length - 1];

  useEffect(() => {
    let active = true;
    setItems(null);
    setErr(null);
    api.calendar(first, last).then((r) => { if (active) setItems(r); }).catch((e) => { if (active) setErr(e.message); });
    return () => { active = false; };
  }, [first, last]);

  const nav = useNavigate();
  const menu = useContextMenu();
  const [q, setQ] = useState("");
  // Same tools as the table and the board: sort orders the chips inside a day, and decided applications'
  // dates stay hidden until shown (the calendar items carry no status, so the closed ids come from the list)
  const [sort, setSort] = useState<SortState<"company" | "kind">>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    api.applications().then((list) => setClosed(new Set(list.filter((a) => a.status === "합격" || a.status === "불합격").map((a) => a.id)))).catch(() => {});
  }, []);
  const [dragging, setDragging] = useState<CalendarItem | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const refocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    const key = refocus.current;
    if (!key) return;
    refocus.current = null;
    document.querySelector<HTMLElement>(`table.calendar [data-chip="${key}"]`)?.focus();
  });
  const move = (item: CalendarItem, date: string) => {
    const field = DATE_FIELD[item.kind];
    if (!field || date === item.date) return;
    setErr(null);
    setItems((list) => list && list.map((x) => (x === item ? { ...x, date } : x)));
    setAnnounce(`${KIND[item.kind]} ${item.company} moved to ${dayLabel(date)}`);
    api.updateApplication(item.application_id, { [field]: date }).catch((e) => {
      setItems((list) => list && list.map((x) => (x.application_id === item.application_id && x.kind === item.kind ? { ...x, date: item.date } : x)));
      setErr(e instanceof Error ? e.message : String(e));
    });
  };
  // Right-click: the same Open / Open in New Tab / Delete as the board and the list, and moves for the date itself
  const clear = (item: CalendarItem) => {
    const field = DATE_FIELD[item.kind];
    if (!field) return;
    setItems((list) => list && list.filter((x) => x !== item));
    api.updateApplication(item.application_id, { [field]: null }).catch((e) => {
      setItems((list) => list && [...list, item]);
      setErr(e instanceof Error ? e.message : String(e));
    });
  };
  const remove = (item: CalendarItem) => {
    if (!confirm(`Delete ${item.company}? Its essays are deleted too.`)) return;
    api.deleteApplication(item.application_id)
      .then(() => setItems((list) => list && list.filter((x) => x.application_id !== item.application_id)))
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  };
  const chipMenu = (item: CalendarItem): MenuItem[] => [
    { label: "Open", onSelect: () => nav(`/track/${item.application_id}`, { state: { from: "/track/calendar" } }) },
    { label: "Open in New Tab", onSelect: () => window.open(`/track/${item.application_id}`, "_blank", "noopener") },
    ...(DATE_FIELD[item.kind] ? [
      "separator" as const,
      { group: `Move ${KIND[item.kind]}` },
      { label: "1 Day Earlier", onSelect: () => move(item, addDays(item.date, -1)) },
      { label: "1 Day Later", onSelect: () => move(item, addDays(item.date, 1)) },
      { label: "1 Week Later", onSelect: () => move(item, addDays(item.date, 7)) },
      { label: "Remove Date", onSelect: () => clear(item) },
    ] : []),
    "separator",
    { label: "Delete Application", danger: true, onSelect: () => remove(item) },
  ];
  const moveProps = (item: CalendarItem): HTMLAttributes<HTMLAnchorElement> | undefined => DATE_FIELD[item.kind] && {
    onDragStart: (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", chipKey(item)); setDragging(item); },
    onDragEnd: () => { setDragging(null); setOver(null); },
    onKeyDown: (e) => {
      if (!e.altKey) return;
      const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!by) return;
      e.preventDefault(); refocus.current = chipKey(item); move(item, addDays(item.date, by));
    },
  };

  const today = todayLocal();
  const prefix = `${ym.year}-${String(ym.month).padStart(2, "0")}`;
  // Same search as the table and the board: only the matching companies' dates stay
  const words = q.trim().toLowerCase();
  const KIND_ORDER: CalendarItem["kind"][] = ["deadline", "next_step", "applied", "result"];
  const sortKey = (i: CalendarItem) => sort?.col === "company" ? i.company : String(KIND_ORDER.indexOf(i.kind));
  const days = byDate((items ?? [])
    .filter((i) => (showClosed || !closed.has(i.application_id)) && (!words || `${i.company} ${i.position}`.toLowerCase().includes(words)))
    .sort((x, y) => !sort ? 0 : sort.dir * sortKey(x).localeCompare(sortKey(y), "ko")));
  const monthDays = [...days.keys()].filter((d) => d.startsWith(prefix)).sort();

  return (
    <>
      <div className="row page-head">
        <h1 className="grow">Calendar</h1>
        <AddApplicationButton from="/track/calendar" />
      </div>
      <div className="row table-tools">
        <SearchToggle value={q} onChange={setQ} label="Search company or role" />
        <SortButton cols={{ company: "Company", kind: "Kind" }} sort={sort} onSort={setSort} openBelow={menu.openBelow} />
        {closed.size > 0 && (
          <IconButton icon={showClosed ? "eye" : "eye-off"} label={showClosed ? "Hide Closed" : `Show Closed (${closed.size})`} aria-pressed={showClosed}
            className={`always${showClosed ? " on" : ""}`} onClick={() => setShowClosed((v) => !v)} />
        )}
      </div>
      <section className="card">
        <div className="row cal-head">
          <button aria-label="Previous month" onClick={() => setYm((m) => shiftMonth(m, -1))}>‹</button>
          <button onClick={() => setYm(thisMonth())}>Today</button>
          <button aria-label="Next month" onClick={() => setYm((m) => shiftMonth(m, 1))}>›</button>
          <h2 className="grow" data-testid="calendar-title" aria-live="polite">{monthTitle(ym)}</h2>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        {items && monthDays.length === 0 && <p className="muted">Nothing this month</p>}
        {menu.element}
        <p className="sr-only" role="status" aria-live="polite">{announce}</p>
        <table className={`calendar${dragging ? " dragging" : ""}`} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null); }}>
          <caption className="sr-only">{monthTitle(ym)}</caption>
          <thead><tr>{WEEK.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
          <tbody>
            {Array.from({ length: 6 }, (_, week) => (
              <tr key={week}>
                {grid.slice(week * 7, week * 7 + 7).map((date) => {
                  const list = days.get(date) ?? [];
                  const open = expanded.has(date);
                  return (
                    <td key={date} data-date={date} className={`${date.startsWith(prefix) ? "" : "out"}${over === date ? " over" : ""}`} aria-current={date === today ? "date" : undefined}
                      onDragOver={(e) => { if (!dragging) return; e.preventDefault(); if (over !== date) setOver(date); }}
                      onDrop={(e) => { e.preventDefault(); const item = dragging; setDragging(null); setOver(null); if (item) move(item, date); }}>
                      <span className="cal-day">{Number(date.slice(8))}</span>
                      {(open ? list : list.slice(0, SHOWN)).map((item, i) => <Chip key={`${item.application_id}-${item.kind}-${i}`} item={item} move={moveProps(item)} onMenu={(e) => menu.open(e, chipMenu(item))} />)}
                      {!open && list.length > SHOWN && (
                        <button className="link small" onClick={() => setExpanded((s) => new Set(s).add(date))}>+{list.length - SHOWN} more</button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="cal-list" aria-label="Days with items">
          {monthDays.map((date) => (
            <li key={date} aria-current={date === today ? "date" : undefined}>
              <h3>{dayLabel(date)}</h3>
              {(days.get(date) ?? []).map((item, i) => <Chip key={`${item.application_id}-${item.kind}-${i}`} item={item} onMenu={(e) => menu.open(e, chipMenu(item))} />)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
