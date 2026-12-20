import { useCallback, useEffect, useState } from "react";
import { OptionPicker } from "../components/OptionPicker";
import { Link, useNavigate } from "react-router";
import { LineIcon } from "../components/LineIcon";
import { api } from "../api";
import { langOf, sessionKind, sessionName } from "../labels";
import { useContextMenu, type MenuItem } from "../components/ContextMenu";
import { SearchToggle } from "../components/SearchToggle";
import { SortButton } from "../components/SortButton";
import { PracticeGrass } from "../components/PracticeGrass";
import type { SessionSummary } from "../types";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

type Col = "session" | "kind" | "status" | "date" | "recorded" | "rating";
const HEAD: Record<Col, string> = { session: "Session", kind: "Type", status: "Status", date: "Date", recorded: "Recorded", rating: "Avg. Self-Rating" };
const KINDS = ["Mock Interview", "Practice", "Practice Again"];

/** Practice history as the same Notion-style table as Applications: search and sort right above the table, and the column
 *  headings sort or filter (Type by kind, Status by done or not). The name carries no kind or date: those
 *  have their own columns. Newest first by default */
export default function SessionList() {
  const nav = useNavigate();
  const [rows, setRows] = useState<SessionSummary[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const menu = useContextMenu();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [done, setDone] = useState<"" | "done" | "open">("");
  const [sort, setSort] = useState<{ col: Col; dir: 1 | -1 } | null>(null);
  // Status edits in place like the Applications table: an open session can be marked Done (there is no reopening)
  const [picking, setPicking] = useState<{ id: string; at: HTMLElement | null } | null>(null);
  const stopPicking = useCallback(() => setPicking(null), []);
  const finish = async (id: string) => {
    setPicking(null);
    try { const s = await api.finishSession(id); setRows((list) => list && list.map((r) => (r.id === id ? { ...r, finished_at: s.finished_at ?? new Date().toISOString() } : r))); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  // The session name edits where it is, like a Notion title; emptying it goes back to the default name
  const [renaming, setRenaming] = useState<string | null>(null);
  const rename = async (r: SessionSummary, raw: string) => {
    setRenaming(null);
    const name = raw.trim() || null;
    if (name === (r.name ?? null)) return;
    setRows((list) => list && list.map((x) => (x.id === r.id ? { ...x, name } : x)));
    try { await api.renameSession(r.id, name); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setRows((list) => list && list.map((x) => (x.id === r.id ? { ...x, name: r.name } : x))); }
  };
  const remove = async (id: string) => {
    if (!confirm("Delete this practice? Its transcripts and recordings are deleted too.")) return;
    try { await api.deleteSession(id); setRows((list) => list && list.filter((r) => r.id !== id)); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  useEffect(() => {
    api.sessions().then(setRows).catch((e) => setErr(e.message));
  }, []);
  if (err) return <p className="err">{err}</p>;
  if (!rows) return <p className="muted">Loading…</p>;
  const words = q.trim().toLowerCase();
  const key = (r: SessionSummary, col: Col): string | number =>
    col === "session" ? sessionName(r) : col === "kind" ? sessionKind(r) : col === "date" ? r.created_at : col === "status" ? (r.finished_at ? 1 : 0) : col === "recorded" ? r.recorded_count : (r.avg_rating ?? -1);
  const shown = rows
    .filter((r) => (!words || `${sessionName(r)} ${sessionKind(r)} ${day(r.created_at)}`.toLowerCase().includes(words))
      && (!kind || sessionKind(r) === kind) && (!done || (done === "done") === !!r.finished_at))
    .sort((x, y) => {
      if (!sort) return 0;
      const a = key(x, sort.col), b = key(y, sort.col);
      return sort.dir * (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b)));
    });
  const headMenu = (col: Col): MenuItem[] => {
    const items: MenuItem[] = [
      { label: col === "date" ? "Oldest First" : "Sort Ascending", checked: sort?.col === col && sort.dir === 1, onSelect: () => setSort({ col, dir: 1 }) },
      { label: col === "date" ? "Newest First" : "Sort Descending", checked: col === "date" ? !sort || (sort.col === col && sort.dir === -1) : sort?.col === col && sort.dir === -1, onSelect: () => setSort(col === "date" ? null : { col, dir: -1 }) },
    ];
    if (col === "kind") items.push("separator", { group: "Show Only" },
      { label: "All Kinds", checked: !kind, onSelect: () => setKind("") },
      ...KINDS.map((k) => ({ label: k, checked: kind === k, onSelect: () => setKind(k) })));
    if (col === "status") items.push("separator", { group: "Show Only" },
      { label: "All", checked: !done, onSelect: () => setDone("") },
      { label: "In Progress", checked: done === "open", onSelect: () => setDone("open") },
      { label: "Done", checked: done === "done", onSelect: () => setDone("done") });
    return items;
  };
  const chips = [
    kind && { text: kind, clear: () => setKind("") },
    done && { text: done === "done" ? "Status: Done" : "Status: In Progress", clear: () => setDone("") },
    sort && { text: `Sorted by ${HEAD[sort.col]} ${sort.dir === 1 ? "↑" : "↓"}`, clear: () => setSort(null) },
  ].filter(Boolean) as { text: string; clear: () => void }[];
  const on = (c: Col) => sort?.col === c || (c === "kind" && !!kind) || (c === "status" && !!done);
  return (
    <>
      <div className="row page-head">
        <h1 className="grow">History</h1>
      </div>
      {rows.length > 0 && <PracticeGrass rows={rows} />}
      {menu.element}
      {rows.length > 0 && (
        <div className="row table-tools">
          <SearchToggle value={q} onChange={setQ} label="Search sessions" />
          <SortButton cols={HEAD} sort={sort} onSort={setSort} openBelow={menu.openBelow} />
        </div>
      )}
      <div className="card table-scroll">
        {chips.length > 0 && (
          <div className="row view-chips">
            {chips.map((c) => <button key={c.text} className="view-chip" aria-label={`Clear ${c.text}`} onClick={c.clear}>{c.text} <span aria-hidden="true">×</span></button>)}
          </div>
        )}
        {rows.length === 0 ? (
          <p className="muted">No practice sessions yet.</p>
        ) : (
          <table className="track-table">
            <colgroup><col style={{ width: "30%" }} /><col style={{ width: "16%" }} /><col style={{ width: "13%" }} /><col style={{ width: "15%" }} /><col style={{ width: "11%" }} /><col style={{ width: "15%" }} /></colgroup>
            <thead>
              <tr>{(Object.keys(HEAD) as Col[]).map((c) => (
                <th key={c} aria-sort={sort?.col === c ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                  <button className={`th-btn${on(c) ? " on" : ""}`} aria-haspopup="menu" onClick={(e) => menu.openBelow(e, headMenu(c))}>
                    {HEAD[c]}{sort?.col === c && <span aria-hidden="true"> {sort.dir === 1 ? "↑" : "↓"}</span>}
                  </button>
                </th>
              ))}</tr>
            </thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={6} className="muted">No sessions match.</td></tr>}
              {shown.map((r) => (
                <tr key={r.id} className="click"
                  onContextMenu={(e) => menu.open(e, [
                    { label: "Open", onSelect: () => nav(`/practice/sessions/${r.id}`) },
                    { label: "Open in New Tab", onSelect: () => window.open(`/practice/sessions/${r.id}`, "_blank", "noopener") },
                    ...(!r.finished_at ? [{ label: "Continue Practice", onSelect: () => nav(`/practice/sessions/${r.id}/run`) }] : []),
                    "separator",
                    { label: "Delete", danger: true, onSelect: () => void remove(r.id) },
                  ])}>
                  <td className={`cell-title${renaming === r.id ? " editing" : ""}`}><div className="cell-open">
                    <button type="button" className="cell-edit" aria-label={`Rename: ${sessionName(r)}`} onClick={() => setRenaming(r.id)}>
                      <span className="row-title" lang={langOf(sessionName(r))}>{sessionName(r)}</span></button>
                    <Link to={`/practice/sessions/${r.id}`} className="open-mark" aria-label={`Open ${sessionName(r)}`}><LineIcon name="open" size={13} />Open</Link></div>
                    {renaming === r.id && <input autoFocus className="cell-input" aria-label="Session name" placeholder={sessionName({ application_name: r.application_name })} defaultValue={r.name ?? ""}
                      onKeyDown={(e) => { if (e.key === "Escape") setRenaming(null); else if (e.key === "Enter") e.currentTarget.blur(); }}
                      onBlur={(e) => void rename(r, e.currentTarget.value)} />}</td>
                  <td>{sessionKind(r)}</td>
                  {r.finished_at ? <td><span className="chip">Done</span></td> : (
                    <td className={picking?.id === r.id ? "picking" : undefined}>
                      <button type="button" className="cell-edit" aria-label={`Edit Status: ${sessionName(r)}`}
                        onClick={(e) => setPicking({ id: r.id, at: e.currentTarget.closest("td") })}><span className="chip accent">In Progress</span></button>
                      {picking?.id === r.id && <OptionPicker anchor={picking.at} label="Status" value="open" onClose={stopPicking}
                        options={[{ value: "open", text: "In Progress", node: <span className="chip accent">In Progress</span> }, { value: "done", text: "Done", node: <span className="chip">Done</span> }]}
                        onPick={(v) => (v === "done" ? void finish(r.id) : setPicking(null))} />}
                    </td>
                  )}
                  <td><time dateTime={r.created_at} title={when(r.created_at)}>{day(r.created_at)}</time></td>
                  <td>{r.recorded_count} / {r.answer_count}</td>
                  <td>{r.avg_rating != null ? `★ ${r.avg_rating.toFixed(1)}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
