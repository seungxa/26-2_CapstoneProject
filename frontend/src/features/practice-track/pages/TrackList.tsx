import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../api";
import { loadOrder, moveTarget, placeCard, stageColumns, storeOrder } from "../components/track/board";
import { updatedLabel } from "../components/track/format";
import { StatusChip } from "../components/track/StatusChip";
import { DueChip } from "../components/track/DueChip";
import { AddApplicationButton } from "../components/track/NewApplication";
import { useContextMenu, type MenuItem } from "../components/ContextMenu";
import { appMenu } from "../components/track/appMenu";
import { dueField, dueOf, todayLocal } from "../components/track/dday";
import { SearchToggle } from "../components/SearchToggle";
import { SortButton } from "../components/SortButton";
import { OptionPicker } from "../components/OptionPicker";
import { useCelebrate } from "../components/track/Celebrate";
import { DatePicker } from "../components/DatePicker";
import { IconButton } from "../components/IconButton";
import { LineIcon } from "../components/LineIcon";
import { label, langOf } from "../labels";
import { STAGES, STATUSES, type Application, type Stage } from "../types";

type Col = "company" | "position" | "stage" | "status" | "due" | "updated";
type Sort = { col: Col; dir: 1 | -1 } | null;
// Fixed widths, like Notion's columns: filtering or searching never shifts them
const WIDTH: Record<Col, number> = { company: 20, position: 28, stage: 14, status: 14, due: 10, updated: 10 };
/** On a phone the table scrolls sideways: the columns that change day to day (D-day, stage) come right after the
 *  company, so they are on the first screen. Every column stays, so every cell can still be edited */
const PHONE = "(max-width: 640px)";
const watchPhone = (change: () => void) => { const m = matchMedia(PHONE); m.addEventListener("change", change); return () => m.removeEventListener("change", change); };
const isPhone = () => matchMedia(PHONE).matches;
const HEAD: Record<Col, string> = { company: "Company", position: "Role", stage: "Stage", status: "Status", due: "Due", updated: "Updated" };

/** Applications as a Notion-style table: the column headings are the controls (click one to sort or filter by it)
 *  and search, sort and "Show Closed" sit right above the table, while "New Application" stays in the title row. Rows come in the board's own order; "Group by Stage" (any heading's
 *  menu) splits them into stage groups that fold like toggles. Drag a row (or Alt+arrows) to move it, and the board shows the same change: one set of
 *  applications, shown as a table here and as cards there. A sort orders rows by a column, so dragging stops */
export default function TrackList() {
  const nav = useNavigate();
  const [rows, setRows] = useState<Application[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  // Stats links here with ?status= (or ?stage=) to open the table already filtered
  const [params] = useSearchParams();
  const [filter, setFilter] = useState<{ status: string; stage: string }>(() => ({
    status: STATUSES.includes(params.get("status") as (typeof STATUSES)[number]) ? params.get("status")! : "",
    stage: STAGES.includes(params.get("stage") as Stage) ? params.get("stage")! : "",
  }));
  const [sort, setSort] = useState<Sort>(null);
  // Like the board: decided applications (passed, rejected) stay out until shown, unless a status is picked
  const [showClosed, setShowClosed] = useState(false);
  // A plain table is the start; grouping by stage is the user's choice and is remembered in this browser
  const [grouped, setGroupedState] = useState(() => { try { return localStorage.getItem("pt-list-grouped") === "1"; } catch { return false; } });
  const setGrouped = (next: (g: boolean) => boolean) => setGroupedState((g) => { const v = next(g); try { localStorage.setItem("pt-list-grouped", v ? "1" : "0"); } catch { /* not kept */ } return v; });
  const [folded, setFolded] = useState<ReadonlySet<Stage>>(new Set());
  const [order, setOrder] = useState(loadOrder);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ stage: Stage; index: number } | null>(null);
  const [announce, setAnnounce] = useState("");
  const menu = useContextMenu();
  const today = todayLocal();
  // Notion-style cells: Company opens the page (an "Open" mark shows on hover); Role, Stage, Status and Due
  // are edited where they are. The change shows at once and goes back if the server refuses
  const [editing, setEditing] = useState<{ id: string; col: Col; at?: HTMLElement | null } | null>(null);
  const stopEditing = useCallback(() => setEditing(null), []);
  const party = useCelebrate();
  const patch = (app: Application, change: Partial<Application>) => {
    party.celebrate(change, app);
    setEditing(null);
    setRows((list) => list.map((a) => (a.id === app.id ? { ...a, ...change } : a)));
    api.updateApplication(app.id, change as Parameters<typeof api.updateApplication>[1])
      .then((next) => setRows((list) => list.map((a) => (a.id === app.id ? { ...a, ...next } : a))))
      .catch((e) => { setErr(e instanceof Error ? e.message : String(e)); void load(); });
  };
  // Due edits the date it shows: the deadline before applying, the next step after
  const dueFieldOf = (a: Application) => dueField(a, today);
  const load = () => api.applications().then((r) => { setRows(r); setErr(null); }).catch((e) => setErr(e.message));
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (job: Promise<unknown>) => { try { await job; await load(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } };

  const words = q.trim().toLowerCase();
  const isClosed = (a: Application) => a.status === "합격" || a.status === "불합격";
  const closedCount = rows.filter(isClosed).length;
  const shown = rows.filter((a) => (showClosed || filter.status || !isClosed(a)) && (!words || `${a.company} ${a.position}`.toLowerCase().includes(words))
    && (!filter.status || a.status === filter.status) && (!filter.stage || a.stage === filter.stage));
  const key = (a: Application, col: Col): string | number => {
    if (col === "stage") return STAGES.indexOf(a.stage);
    if (col === "status") return STATUSES.indexOf(a.status as (typeof STATUSES)[number]);
    if (col === "due") return dueOf(a, today)?.date ?? "9999";
    if (col === "updated") return a.updated_at;
    return a[col];
  };
  const sorted = (list: Application[]) => !sort ? list : [...list].sort((x, y) => {
    const a = key(x, sort.col), b = key(y, sort.col);
    return sort.dir * (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "ko"));
  });
  const columns = stageColumns(shown, order);
  // Rows move while the table shows the board's order (no sort). Without groups, a row dropped next to another
  // takes that row's stage, as the flat list is the stages one after another
  const movable = !sort;
  const phone = useSyncExternalStore(watchPhone, isPhone, () => false);
  const cols: Col[] = phone
    ? (grouped ? ["company", "due", "status", "position", "updated"] : ["company", "due", "stage", "status", "position", "updated"])
    : (grouped ? ["company", "position", "status", "due", "updated"] : ["company", "position", "stage", "status", "due", "updated"]);

  const refocus = useRef<string | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    const id = refocus.current;
    if (!id) return;
    refocus.current = null;
    tableRef.current?.querySelector<HTMLElement>(`[data-row="${id}"] a`)?.focus();
  });
  const place = (app: Application, stage: Stage, index: number) => {
    const next = placeCard(columns, app.id, stage, index);
    setOrder(next); storeOrder(next);
    if (app.stage === stage) { setAnnounce(`${app.company} moved`); return; }
    setRows((list) => list.map((a) => (a.id === app.id ? { ...a, stage } : a)));
    setAnnounce(`Moved ${app.company} to ${label("stage", stage)}`);
    api.updateApplication(app.id, { stage }).catch((e) => { setErr(e instanceof Error ? e.message : String(e)); void load(); });
  };
  const stays = (stage: Stage, index: number) => {
    const own = columns[stage].findIndex((a) => a.id === dragging);
    return own >= 0 && (index === own || index === own + 1);
  };
  const aim = (stage: Stage, index: number) => {
    const next = stays(stage, index) ? null : { stage, index };
    if (next?.stage !== drop?.stage || next?.index !== drop?.index) setDrop(next);
  };
  const overRow = (e: DragEvent, stage: Stage, i: number) => {
    if (!dragging) return;
    e.preventDefault(); e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    aim(stage, e.clientY < r.top + r.height / 2 ? i : i + 1);
  };
  const endDrag = () => { setDragging(null); setDrop(null); };
  const onKey = (e: KeyboardEvent, app: Application, i: number) => {
    if (!movable || !e.altKey) return;
    const side = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (side) {
      const to = moveTarget(app.stage, side);
      if (!to) return;
      e.preventDefault(); refocus.current = app.id; place(app, to, columns[to].length);
    } else if (step) {
      const index = step < 0 ? i - 1 : i + 2;
      if (index < 0 || index > columns[app.stage].length) return;
      e.preventDefault(); refocus.current = app.id; place(app, app.stage, index);
    }
  };

  // Column heading menu: sort by it, and for Stage and Status filter by a value (Stage also turns grouping on or off)
  const headMenu = (col: Col): MenuItem[] => {
    const items: MenuItem[] = [
      { label: "Sort Ascending", checked: sort?.col === col && sort.dir === 1, onSelect: () => setSort({ col, dir: 1 }) },
      { label: "Sort Descending", checked: sort?.col === col && sort.dir === -1, onSelect: () => setSort({ col, dir: -1 }) },
    ];
    if (sort) items.push({ label: "Clear Sort", onSelect: () => setSort(null) });
    if (col === "stage" || col === "status") {
      const values: readonly string[] = col === "stage" ? STAGES : STATUSES;
      items.push("separator", { group: "Show Only" },
        { label: col === "stage" ? "All Stages" : "All Statuses", checked: !filter[col], onSelect: () => setFilter((f) => ({ ...f, [col]: "" })) },
        ...values.map((v) => ({ label: label(col, v), checked: filter[col] === v, onSelect: () => setFilter((f) => ({ ...f, [col]: v })) })));
    }
    // Grouped, the Stage column is gone (each group says its stage), so every heading can turn grouping off
    items.push("separator", { label: "Group by Stage", checked: grouped, onSelect: () => setGrouped((g) => !g) });
    return items;
  };
  const openHead = (e: MouseEvent, col: Col) => menu.openBelow(e, headMenu(col));
  const fold = (stage: Stage) => setFolded((s) => { const n = new Set(s); if (n.has(stage)) n.delete(stage); else n.add(stage); return n; });

  const dropHere = (e: DragEvent) => {
    e.preventDefault();
    const app = rows.find((a) => a.id === dragging);
    const at = drop;
    endDrag();
    if (app && at) place(app, at.stage, at.index);
  };
  const row = (a: Application) => {
    const i = columns[a.stage].indexOf(a);
    const last = columns[a.stage].length - 1;
    const line = movable && drop?.stage === a.stage ? (drop.index === i ? " drop-before" : drop.index === i + 1 && i === last ? " drop-after" : "") : "";
    const editingHere = (c: Col) => editing?.id === a.id && editing.col === c;
    const done = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(null); } };
    const editor: Partial<Record<Col, React.ReactNode>> = {
      company: <input autoFocus className="cell-input" aria-label="Company" defaultValue={a.company} onKeyDown={(e) => { done(e); if (e.key === "Enter") e.currentTarget.blur(); }}
        onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== a.company) patch(a, { company: v }); else setEditing(null); }} />,
      position: <input autoFocus className="cell-input" aria-label="Role" defaultValue={a.position} onKeyDown={(e) => { done(e); if (e.key === "Enter") e.currentTarget.blur(); }}
        onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== a.position) patch(a, { position: v }); else setEditing(null); }} />,
      // Stage and Status open Notion's option list under the cell; the cell keeps showing its value meanwhile
      stage: <>{label("stage", a.stage)}<OptionPicker anchor={editing?.at ?? null} label="Stage" value={a.stage} onClose={stopEditing}
        options={STAGES.map((v) => ({ value: v, text: label("stage", v), node: <span>{label("stage", v)}</span> }))}
        onPick={(v) => { setEditing(null); if (v !== a.stage) place(a, v, columns[v].length); }} /></>,
      status: <><StatusChip status={a.status} /><OptionPicker anchor={editing?.at ?? null} label="Status" value={a.status} onClose={stopEditing}
        options={STATUSES.map((v) => ({ value: v, text: label("status", v), node: <StatusChip status={v} /> }))}
        onPick={(v) => (v === a.status ? setEditing(null) : patch(a, { status: v }))} /></>,
      due: <><DueChip app={a} today={today} /><DatePicker anchor={editing?.at ?? null} label={dueFieldOf(a) === "deadline" ? "Deadline" : "Next step date"} value={a[dueFieldOf(a)]} onClose={stopEditing}
        onPick={(v) => (v === a[dueFieldOf(a)] ? setEditing(null) : patch(a, { [dueFieldOf(a)]: v }))} /></>,
    };
    const view: Record<Col, React.ReactNode> = {
      company: <span className="row-title cell-open-name" lang={langOf(a.company)}>{a.company}</span>,
      position: <span lang={langOf(a.position)}>{a.position}</span>,
      stage: label("stage", a.stage),
      status: <StatusChip status={a.status} />,
      due: <DueChip app={a} today={today} />,
      updated: updatedLabel(a.updated_at),
    };
    const cell = (c: Col) => {
      if (editingHere(c)) return editor[c];
      if (c === "updated") return view[c];
      const edit = <button type="button" className="cell-edit" aria-label={`Edit ${HEAD[c]}: ${a.company}`} onClick={(e) => { e.stopPropagation(); setEditing({ id: a.id, col: c, at: e.currentTarget.closest("td") }); }}>{view[c]}</button>;
      // Like a Notion title: the name edits in place, and only the "Open" button (shown while this cell is hovered) opens the page
      if (c === "company") return <div className="cell-open">{edit}
        <Link to={`/track/${a.id}`} className="open-mark" draggable={false} aria-label={`Open ${a.company}`}><LineIcon name="open" size={13} />Open</Link></div>;
      return <button type="button" className="cell-edit" aria-label={`Edit ${HEAD[c]}: ${a.company}`} onClick={(e) => { e.stopPropagation(); setEditing({ id: a.id, col: c, at: e.currentTarget.closest("td") }); }}>{view[c]}</button>;
    };
    return (
      <tr key={a.id} data-row={a.id} className={`click${dragging === a.id ? " lifted" : ""}${line}`}
        draggable={movable && !editing} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", a.id); setDragging(a.id); }}
        onDragEnd={endDrag} onDragOver={movable ? (e) => overRow(e, a.stage, i) : undefined} onKeyDown={(e) => onKey(e, a, i)}
        onContextMenu={(e) => menu.open(e, appMenu(a, { open: () => nav(`/track/${a.id}`), moveTo: (stage) => place(a, stage, columns[stage].length), remove: () => void act(api.deleteApplication(a.id)) }))}>
        {cols.map((c) => <td key={c} className={`cell-${c}${editingHere(c) ? (c === "stage" || c === "status" || c === "due" ? " picking" : " editing") : ""}${c === "updated" ? " muted" : ""}`}>{cell(c)}</td>)}
      </tr>
    );
  };

  const chips = [
    filter.stage && { text: `Stage: ${label("stage", filter.stage)}`, clear: () => setFilter((f) => ({ ...f, stage: "" })) },
    filter.status && { text: `Status: ${label("status", filter.status)}`, clear: () => setFilter((f) => ({ ...f, status: "" })) },
    sort && { text: `Sorted by ${HEAD[sort.col]} ${sort.dir === 1 ? "↑" : "↓"}`, clear: () => setSort(null) },
  ].filter(Boolean) as { text: string; clear: () => void }[];

  return (
    <>
      <div className="row page-head">
        <h1 className="grow">Applications</h1>
        <AddApplicationButton />
      </div>
      <div className="row table-tools">
        <SearchToggle value={q} onChange={setQ} label="Search company or role" />
        <SortButton cols={HEAD} sort={sort} onSort={setSort} openBelow={menu.openBelow} />
        {closedCount > 0 && (
          <IconButton icon={showClosed ? "eye" : "eye-off"} label={showClosed ? "Hide Closed" : `Show Closed (${closedCount})`} aria-pressed={showClosed}
            className={`always${showClosed ? " on" : ""}`} onClick={() => setShowClosed((v) => !v)} />
        )}
      </div>
      {menu.element}
      {party.element}
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
      <p className="sr-only" id="list-move-hint">Column headings open sort and filter. Alt plus left or right arrow moves a row to another stage, Alt plus up or down arrow changes the order.</p>
      <section className="card">
        {chips.length > 0 && (
          <div className="row view-chips">
            {chips.map((c) => <button key={c.text} className="view-chip" aria-label={`Clear ${c.text}`} onClick={c.clear}>{c.text} <span aria-hidden="true">×</span></button>)}
          </div>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        {rows.length === 0 ? <p className="muted">No applications yet.</p> : (
          <div className="table-scroll"><table className={`track-table${dragging ? " dragging" : ""}`} ref={tableRef} aria-describedby="list-move-hint"
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null); }}>
            <colgroup>{cols.map((c) => <col key={c} style={{ width: `${WIDTH[c]}%` }} />)}</colgroup>
            <thead>
              <tr>{cols.map((c) => (
                <th key={c} aria-sort={sort?.col === c ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                  <button className={`th-btn${sort?.col === c || (c !== "company" && c !== "position" && c !== "due" && c !== "updated" && filter[c]) ? " on" : ""}`} aria-haspopup="menu" onClick={(e) => openHead(e, c)}>
                    {HEAD[c]}{sort?.col === c && <span aria-hidden="true"> {sort.dir === 1 ? "↑" : "↓"}</span>}
                  </button>
                </th>
              ))}</tr>
            </thead>
            {shown.length === 0 ? (
              <tbody><tr><td colSpan={cols.length} className="muted">No applications match.</td></tr></tbody>
            ) : grouped ? STAGES.filter((s) => columns[s].length > 0 || (dragging && !filter.stage && !words)).map((stage) => {
              const open = !folded.has(stage);
              return (
                <tbody key={stage} className={drop?.stage === stage ? "over" : undefined}
                  onDragOver={(e) => { if (!dragging) return; e.preventDefault(); if (!(e.target as Element).closest("tr[data-row]")) aim(stage, columns[stage].length); }}
                  onDrop={dropHere}>
                  <tr className="group-row">
                    <th colSpan={cols.length} scope="colgroup">
                      <button className="group-toggle" aria-expanded={open} onClick={() => fold(stage)}>
                        <LineIcon name="chevron" /><span className="chip">{label("stage", stage)}</span><span className="group-count">{columns[stage].length}</span>
                      </button>
                    </th>
                  </tr>
                  {open && sorted(columns[stage]).map(row)}
                </tbody>
              );
            }) : <tbody onDragOver={(e) => { if (dragging) e.preventDefault(); }} onDrop={dropHere}>{(sort ? sorted(shown) : STAGES.flatMap((s) => columns[s])).map(row)}</tbody>}
          </table></div>
        )}
      </section>
    </>
  );
}
