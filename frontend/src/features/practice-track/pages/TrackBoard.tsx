import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router";
import { api, ApiError } from "../api";
import { applyOrder, groupByStage, loadOrder, moveTarget, placeCard, storeOrder, type BoardOrder } from "../components/track/board";
import { DueChip } from "../components/track/DueChip";
import { StatusChip } from "../components/track/StatusChip";
import { OptionPicker } from "../components/OptionPicker";
import { useCelebrate } from "../components/track/Celebrate";
import { DatePicker } from "../components/DatePicker";
import { todayLocal } from "../components/track/dday";
import { label, langOf } from "../labels";
import { STAGES, STATUSES, type Application, type Stage, type Status } from "../types";
import { AddApplicationButton, NewApplication } from "../components/track/NewApplication";
import { useContextMenu } from "../components/ContextMenu";
import { appMenu } from "../components/track/appMenu";
import { SearchToggle } from "../components/SearchToggle";
import { SortButton, type SortState } from "../components/SortButton";
import { IconButton } from "../components/IconButton";
import { dueField, dueOf } from "../components/track/dday";

const FROM_BOARD = { from: "/track/board" };

/** Applications as cards in one column per stage, like a Notion board: drag a card up, down or to another column
 *  and a line shows where it will land. Keyboard: Alt+←/→ changes the stage, Alt+↑/↓ the order. The screen changes
 *  at once and goes back if the server refuses. A card opens the application page, like every other Track view */
export default function TrackBoard() {
  const nav = useNavigate();
  const hint = useId();
  const open = (id: string) => nav(`/track/${id}`, { state: FROM_BOARD });
  const menu = useContextMenu();
  const [apps, setApps] = useState<Application[] | null>(null);
  const [order, setOrder] = useState<BoardOrder>(loadOrder);
  const [showClosed, setShowClosed] = useState(false);
  // Same search and sort as the Applications table: search keeps matching cards, sort orders each column
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortState<"company" | "due" | "updated">>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ stage: Stage; index: number } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [adding, setAdding] = useState<Stage | null>(null);
  // The status chip on a card edits in place, with the same option list as the Applications table
  const [picking, setPicking] = useState<{ id: string; at: HTMLElement; what: "status" | "due" } | null>(null);
  const stopPicking = useCallback(() => setPicking(null), []);
  // After a move the card is rendered in another place: keep keyboard focus on it
  const refocus = useRef<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const id = refocus.current;
    if (!id || !boardRef.current) return;
    refocus.current = null;
    boardRef.current.querySelector<HTMLElement>(`[data-card="${id}"]`)?.focus();
  });

  useEffect(() => {
    let active = true;
    api.applications().then((list) => { if (active) setApps(list); }).catch((e) => { if (active) setErr(e.message); });
    return () => { active = false; };
  }, []);

  const saveOrder = (next: BoardOrder) => { setOrder(next); storeOrder(next); };

  const busyNow = useRef(new Set<string>());
  const party = useCelebrate();
  const change = async (app: Application, patch: { stage?: Stage; status?: Status; deadline?: string | null; next_step_on?: string | null }) => {
    party.celebrate(patch, app);
    if (busyNow.current.has(app.id)) return;
    busyNow.current.add(app.id);
    setErr(null);
    setBusy((b) => new Set(b).add(app.id));
    setApps((list) => list && list.map((a) => (a.id === app.id ? { ...a, ...patch } : a)));
    try {
      const next = await api.updateApplication(app.id, patch);
      setApps((list) => list && list.map((a) => (a.id === app.id ? { ...a, ...next } : a)));
      if (patch.stage) setAnnounce(`Moved ${app.company} to ${label("stage", patch.stage)}`);
    } catch (e) {
      // Deleted elsewhere: take the card off the board instead of putting it back
      const gone = e instanceof ApiError && e.status === 404;
      setApps((list) => list && (gone ? list.filter((a) => a.id !== app.id) : list.map((a) => (a.id === app.id ? app : a))));
      setErr((e as Error).message);
    } finally {
      busyNow.current.delete(app.id);
      setBusy((b) => { const n = new Set(b); n.delete(app.id); return n; });
    }
  };

  if (!apps) return err ? <p className="err" role="alert">{err}</p> : <p className="muted">Loading…</p>;
  const words = q.trim().toLowerCase();
  const grouped = groupByStage(words ? apps.filter((a) => `${a.company} ${a.position}`.toLowerCase().includes(words)) : apps, showClosed);
  if (grouped.closed === 0 && showClosed) setShowClosed(false); // nothing closed left: start from "Show" next time
  const sortKey = (a: Application) => sort?.col === "company" ? a.company : sort?.col === "due" ? (dueOf(a, todayLocal())?.date ?? "9999") : a.updated_at;
  const ordered = (list: Application[]) => !sort ? list : [...list].sort((x, y) => sort.dir * sortKey(x).localeCompare(sortKey(y), "ko"));
  const columns = Object.fromEntries(STAGES.map((s) => [s, ordered(applyOrder(grouped.columns[s], order[s]))])) as Record<Stage, Application[]>;
  const today = todayLocal();

  const place = (app: Application, stage: Stage, index: number) => {
    saveOrder(placeCard(columns, app.id, stage, index));
    if (app.stage !== stage) void change(app, { stage });
    else setAnnounce(`${app.company} moved`);
  };

  // A spot right above or below the dragged card leaves it where it is: no line there and nothing happens on drop
  const stays = (stage: Stage, index: number) => {
    const own = columns[stage].findIndex((c) => c.id === dragging);
    return own >= 0 && (index === own || index === own + 1);
  };
  const aim = (stage: Stage, index: number) => {
    const next = stays(stage, index) ? null : { stage, index };
    if (next?.stage !== drop?.stage || next?.index !== drop?.index) setDrop(next);
  };
  // Where the line goes: before the card under the pointer if over its top half, after it otherwise
  const overCard = (e: DragEvent, stage: Stage, i: number) => {
    if (!dragging) return;
    e.preventDefault(); e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    aim(stage, e.clientY < r.top + r.height / 2 ? i : i + 1);
  };
  const endDrag = () => { setDragging(null); setDrop(null); };
  const remove = async (app: Application) => {
    setErr(null);
    try { await api.deleteApplication(app.id); setApps((list) => list && list.filter((a) => a.id !== app.id)); setAnnounce(`${app.company} deleted`); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  const onKey = (e: KeyboardEvent, app: Application, stage: Stage, i: number) => {
    if (e.key === "Enter") { open(app.id); return; }
    if (!e.altKey || busy.has(app.id)) return;
    const side = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (side) {
      const to = moveTarget(stage, side);
      if (!to) return;
      e.preventDefault(); refocus.current = app.id; place(app, to, columns[to].length);
    } else if (step) {
      const index = step < 0 ? i - 1 : i + 2;
      if (index < 0 || index > columns[stage].length) return;
      e.preventDefault(); refocus.current = app.id; place(app, stage, index);
    }
  };

  return (
    <>
      <div className="row page-head">
        <h1 className="grow">Board</h1>
        <AddApplicationButton from="/track/board" />
      </div>
      <div className="row table-tools">
        <SearchToggle value={q} onChange={setQ} label="Search company or role" />
        <SortButton cols={{ company: "Company", due: "Due", updated: "Updated" }} sort={sort} onSort={setSort} openBelow={menu.openBelow} />
        {grouped.closed > 0 && (
          <IconButton icon={showClosed ? "eye" : "eye-off"} label={showClosed ? "Hide Closed" : `Show Closed (${grouped.closed})`} aria-pressed={showClosed}
            className={`always${showClosed ? " on" : ""}`} onClick={() => setShowClosed((v) => !v)} />
        )}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {adding && <NewApplication stage={adding} onClose={() => setAdding(null)} onCreated={(a) => { setAdding(null); open(a.id); }} />}
      {menu.element}
      {party.element}
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
      <p className="sr-only" id={hint}>Enter opens. Alt plus left or right arrow moves to another stage, Alt plus up or down arrow changes the order.</p>
      {apps.length === 0 ? (
        <section className="card"><p className="muted">Add an application first. <Link to="/track">Applications</Link></p></section>
      ) : (
                <div className={`board${dragging ? " dragging" : ""}`} ref={boardRef}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null); }}>
          {STAGES.map((stage) => {
            const cards = columns[stage];
            // The line floats in the gap (it takes no room), so cards never shift under the pointer while dragging
            const line = (i: number, where: "before" | "after" | "empty" = "before") => drop?.stage === stage && drop.index === i ? <div className={`board-drop-line ${where}`} aria-hidden="true" /> : null;
            return (
              <section key={stage} className={`board-col${drop?.stage === stage ? " over" : ""}`} aria-label={label("stage", stage)}
                onDragOver={(e) => { if (!dragging) return; e.preventDefault(); if (!(e.target as Element).closest(".board-slot")) aim(stage, cards.length); }}
                onDrop={(e) => {
                  e.preventDefault();
                  const app = apps.find((a) => a.id === dragging);
                  const at = drop?.stage === stage ? drop.index : null;
                  endDrag();
                  if (app && at != null) place(app, stage, at);
                }}>
                <h2 className="board-col-head"><span className="board-stage">{label("stage", stage)}</span> <span className="board-count">{cards.length}</span></h2>
                {cards.map((app, i) => (
                  <div key={app.id} className="board-slot">
                    {line(i)}
                    {i === cards.length - 1 && line(cards.length, "after")}
                    <article data-card={app.id} tabIndex={0} aria-describedby={hint}
                      className={`board-card${dragging === app.id ? " lifted" : ""}${busy.has(app.id) ? " busy" : ""}`}
                      aria-label={`${app.company} · ${app.position} · ${label("status", app.status)}`} draggable={!busy.has(app.id)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", app.id); e.dataTransfer.effectAllowed = "move";
                        const r = e.currentTarget.getBoundingClientRect();
                        e.dataTransfer.setDragImage(e.currentTarget, e.clientX - r.left, e.clientY - r.top);
                        setDragging(app.id);
                      }}
                      onDragEnd={endDrag}
                      onDragOver={(e) => overCard(e, stage, i)}
                      onKeyDown={(e) => onKey(e, app, stage, i)}
                      onContextMenu={(e) => menu.open(e, appMenu(app, { open: () => open(app.id), moveTo: (s) => place(app, s, columns[s].length), remove: () => void remove(app) }))}
                      onClick={() => open(app.id)}>
                      <Link to={`/track/${app.id}`} state={FROM_BOARD} className="board-title" title={app.company} lang={langOf(app.company)} tabIndex={-1} draggable={false} onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(app.id); }}>{app.company}</Link>
                      <span className="board-role" title={app.position} lang={langOf(app.position)}>{app.position}</span>
                      <div className="board-chips">
                        <button type="button" className="chip-edit" aria-label={`Edit Status: ${app.company}`} aria-haspopup="listbox" aria-expanded={picking?.id === app.id && picking.what === "status"}
                          onClick={(e) => { e.stopPropagation(); setPicking({ id: app.id, at: e.currentTarget, what: "status" }); }}><StatusChip status={app.status} /></button>
                        {dueOf(app, today) && <button type="button" className="chip-edit" aria-label={`Edit ${dueField(app, today) === "deadline" ? "Deadline" : "Next step date"}: ${app.company}`} aria-haspopup="dialog"
                          onClick={(e) => { e.stopPropagation(); setPicking({ id: app.id, at: e.currentTarget, what: "due" }); }}><DueChip app={app} today={today} /></button>}</div>
                      {picking?.id === app.id && picking.what === "due" && <DatePicker anchor={picking.at} label={dueField(app, today) === "deadline" ? "Deadline" : "Next step date"}
                        value={app[dueField(app, today)]} onClose={stopPicking}
                        onPick={(v) => { setPicking(null); if (v !== app[dueField(app, today)]) void change(app, { [dueField(app, today)]: v }); }} />}
                      {picking?.id === app.id && picking.what === "status" && <OptionPicker anchor={picking.at} label="Status" value={app.status} onClose={stopPicking}
                        options={STATUSES.map((v) => ({ value: v, text: label("status", v), node: <StatusChip status={v} /> }))}
                        onPick={(v) => { setPicking(null); if (v !== app.status) void change(app, { status: v }); }} />}
                    </article>
                  </div>
                ))}
                {cards.length === 0 && line(0, "empty")}
                {/* "+ New" at the foot of each column adds straight into that stage */}
                <button className="board-new" onClick={() => setAdding(stage)}><span aria-hidden="true">+ </span>New<span className="sr-only"> in {label("stage", stage)}</span></button>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
