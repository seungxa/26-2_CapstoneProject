import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { api } from "../api";
import Diff from "../components/Diff";
import { dayLabel, updatedLabel } from "../components/track/format";
import { StageTrack } from "../components/track/StageTrack";
import { DueChip } from "../components/track/DueChip";
import { StatusChip } from "../components/track/StatusChip";
import { IconButton } from "../components/IconButton";
import { Crumbs } from "../components/Crumbs";
import { useCelebrate } from "../components/track/Celebrate";
import { OptionPicker } from "../components/OptionPicker";
import { DatePicker } from "../components/DatePicker";
import { LineIcon } from "../components/LineIcon";
import { mergeApplicationDetail, mergeEssayItem } from "../components/track/state";
import { label, langOf } from "../labels";
import { JOB_CATEGORIES, STAGES, STATUSES, type ApplicationDetail, type ApplicationPatch, type EssayItem, type StageEvent } from "../types";

// Option values stay the stored (Korean) values the API and the extension use; only the text is English
const RESULTS: StageEvent["result"][] = ["합격", "불합격", "대기"];
const stageOptions = STAGES.map((s) => <option key={s} value={s}>{label("stage", s)}</option>);
const statusOptions = STATUSES.map((s) => <option key={s} value={s}>{label("status", s)}</option>);
const resultOptions = RESULTS.map((r) => <option key={r} value={r}>{label("result", r)}</option>);

/** 한 번에 하나만 보내는 비동기 동작. 실패하면 서버 메시지를 돌려준다(화면 전체를 오류로 바꾸지 않는다) */
function useAction() {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, onFail?: () => void) => {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
      onFail?.();
    } finally {
      running.current = false;
      setPending(false);
    }
  };
  return { run, pending, error };
}

function EssayCard({ item, onChange, onDelete }: { item: EssayItem; onChange: (i: EssayItem) => void; onDelete: () => void }) {
  const latest = item.versions[item.versions.length - 1];
  const [draft, setDraft] = useState(latest?.content ?? "");
  const [sel, setSel] = useState<number>(latest?.version_no ?? 0);
  const [compare, setCompare] = useState(false);
  const { run, pending, error: err } = useAction();
  // 입력란에 마지막으로 채운 서버 내용. 입력란이 이 값 그대로일 때만(사용자가 고치지 않았을 때만) 새 최신 버전으로 바꾼다:
  // 저장하는 동안 이어서 쓴 글이 저장 응답에 덮이지 않는다
  const synced = useRef(latest?.content ?? "");

  useEffect(() => {
    const l = item.versions[item.versions.length - 1];
    const next = l?.content ?? "";
    const prevSynced = synced.current;
    synced.current = next;
    setDraft((d) => (d === prevSynced ? next : d));
    setSel(l?.version_no ?? 0);
  }, [item.versions.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = item.versions.find((v) => v.version_no === sel);
  const prev = item.versions.find((v) => v.version_no === sel - 1);
  const over = item.char_limit != null && draft.length > item.char_limit;
  const submitted = item.versions.find((v) => v.id === item.submitted_version_id);

  // 저장 응답이 오면 위 effect가 입력란을 맞춘다: 그사이 더 쓴 글은 synced와 달라 그대로 남는다
  const save = (asSubmitted: boolean) => run(async () => onChange(await api.addVersion(item.id, { content: draft, is_submitted: asSubmitted })));
  /** 되돌리기는 사용자가 고른 내용으로 입력란을 바꾸는 동작이다 */
  const restore = (versionId: string, content: string) => run(async () => {
    const next = await api.restoreVersion(versionId);
    setDraft(content);
    synced.current = content;
    onChange(next);
  });

  const viewing = selected && selected.version_no !== latest?.version_no ? selected : null;
  return (
    <section className="card essay-card" aria-label={item.question_text}>
      <div className="essay-head">
        <h3 lang={langOf(item.question_text)}>{item.question_text}</h3>
        {item.char_limit != null && <span className="chip">{item.char_limit} chars max</span>}
        {submitted ? <span className="chip good">Submitted · v{submitted.version_no}</span> : latest ? <span className="chip">Draft</span> : null}
        <IconButton icon="trash" label="Delete Question" danger disabled={pending} onClick={onDelete} />
      </div>
      {item.submission_confirmation === "legacy_unverified" &&
        <p className="small warn-text">Marked as submitted earlier. Open History, pick the version you sent and choose Mark as Submitted.</p>}
      <textarea aria-label={`Answer to ${item.question_text}`} lang={langOf(draft)} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write your answer" />
      <div className="essay-foot">
        <span className={`grow small ${over ? "err" : "muted"}`}>
          {draft.length}{item.char_limit ? ` / ${item.char_limit}` : ""} characters · {draft.replace(/\s/g, "").length} without spaces
        </span>
        <button disabled={pending || !draft || draft === latest?.content} title="Keep this answer as a new version" onClick={() => save(false)}>Save Draft</button>
        <button className="soft" disabled={pending || !draft} title="Save this answer as the one you sent; practice questions use it" onClick={() => save(true)}>Save as Submitted</button>
      </div>
      {item.versions.length > 0 && (
        <details className="fold essay-history">
          <summary className="small">History · {item.versions.length} {item.versions.length === 1 ? "version" : "versions"}</summary>
          <div className="essay-body">
            <div className="version-list">
              {[...item.versions].reverse().map((v) => (
                <button key={v.id} className={v.version_no === sel ? "sel" : ""} aria-pressed={v.version_no === sel} onClick={() => setSel(v.version_no)}>
                  <div>v{v.version_no} {v.is_submitted && <span className="chip good">Submitted</span>}</div>
                  <div className="small muted">{updatedLabel(v.created_at)} · {v.char_count} chars{v.source === "extension" ? " · Extension" : ""}</div>
                </button>
              ))}
            </div>
            <div className="essay-edit">
              {viewing ? (
                <>
                  <div className="row small">
                    <span className="grow muted">v{viewing.version_no}</span>
                    {prev && <label className="check-label"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />Compare with v{prev.version_no}</label>}
                    {!viewing.is_submitted && <button disabled={pending} onClick={() => run(async () => onChange(await api.submitVersion(viewing.id)))}>Mark as Submitted</button>}
                    <button disabled={pending} onClick={() => restore(viewing.id, viewing.content)}>Restore</button>
                  </div>
                  <div className="spacer" />
                  {compare && prev
                    ? <div lang={langOf(prev.content + viewing.content)}><Diff before={prev.content} after={viewing.content} /></div>
                    : <div className="diff" lang={langOf(viewing.content)}>{viewing.content}</div>}
                </>
              ) : latest && prev ? (
                <>
                  <p className="small muted">Changes from v{prev.version_no}</p>
                  <div lang={langOf(prev.content + latest.content)}><Diff before={prev.content} after={latest.content} /></div>
                </>
              ) : <p className="small muted">The latest version is in the editor above. Pick an older one to view or restore it.</p>}
            </div>
          </div>
        </details>
      )}
      {err && <p className="err">{err}</p>}
    </section>
  );
}

type ResultDraft = { stage: string; result: string; event_date: string; memo: string };

/** One result as a single line of fields: stage and result open the option list, the date opens the small
 *  calendar (no date means today), the note is typed. The same line adds a result and edits one */
function ResultForm({ value, onChange, submit, cancel, submitLabel, pending, name }: {
  value: ResultDraft; onChange: (v: ResultDraft) => void; submit: () => void; cancel: () => void; submitLabel: string; pending: boolean; name: string;
}) {
  const [open, setOpen] = useState<{ k: "stage" | "result" | "date"; at: HTMLElement } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const field = (k: "stage" | "result" | "date", text: string, view: ReactNode) => (
    <button type="button" className={`field-btn${open?.k === k ? " on" : ""}`} aria-label={`${name} ${text}`} aria-haspopup={k === "date" ? "dialog" : "listbox"}
      onClick={(e) => setOpen(open?.k === k ? null : { k, at: e.currentTarget })}><span className="field-name">{text}</span>{view}</button>
  );
  return (
    <div className="result-form">
      {field("stage", "Stage", label("stage", value.stage))}
      {field("result", "Result", <StatusChip status={value.result} kind="result" />)}
      {field("date", "Date", value.event_date ? dayLabel(value.event_date) : "Today")}
      <input aria-label={`${name} note`} className="result-note" lang={langOf(value.memo)} placeholder="Note, e.g. questions asked" value={value.memo}
        onChange={(e) => onChange({ ...value, memo: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") submit(); else if (e.key === "Escape") cancel(); }} />
      <div className="result-actions">
        <button className="primary" disabled={pending} onClick={submit}>{submitLabel}</button>
        <button disabled={pending} onClick={cancel}>Cancel</button>
      </div>
      {open?.k === "stage" && <OptionPicker anchor={open.at} label="Stage" value={value.stage} onClose={close}
        options={STAGES.map((v) => ({ value: v as string, text: label("stage", v), node: <span>{label("stage", v)}</span> }))}
        onPick={(v) => { setOpen(null); onChange({ ...value, stage: v }); }} />}
      {open?.k === "result" && <OptionPicker anchor={open.at} label="Result" value={value.result} onClose={close}
        options={RESULTS.map((v) => ({ value: v as string, text: label("result", v), node: <StatusChip status={v} kind="result" /> }))}
        onPick={(v) => { setOpen(null); onChange({ ...value, result: v }); }} />}
      {open?.k === "date" && <DatePicker anchor={open.at} label="Date" value={value.event_date || null} onClose={close}
        onPick={(v) => { setOpen(null); onChange({ ...value, event_date: v ?? "" }); }} />}
    </div>
  );
}

type Area = "details" | "stages" | "essays" | "posting";

/** The job posting pasted as is (any company's format): questions for this application quote its requirements and tasks */
function PostingCard({ text, pending, save, error }: { text: string; pending: boolean; save: (next: string) => Promise<void>; error: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const id = useId();
  return (
    <section className="card posting-card" aria-labelledby={`${id}-h`}>
      <div className="row card-head">
        <h2 id={`${id}-h`} className="grow">Job Description</h2>
        {text && !editing && <IconButton icon="edit" label="Edit Job Description" onClick={() => { setDraft(text); setEditing(true); }} />}
      </div>
      <p className="section-note">The posting as the company wrote it. Practice for This Application asks about its requirements.</p>
      {editing ? (
        <>
          <textarea autoFocus aria-labelledby={`${id}-h`} placeholder="Paste the job posting" value={draft} onChange={(e) => setDraft(e.target.value)} lang="ko" />
          <div className="row">
            <button disabled={pending || draft.trim() === text.trim()} onClick={async () => { await save(draft.trim()); setEditing(false); }}>Save</button>
            <button onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </>
      ) : text ? <p className="posting-text" lang={langOf(text)}>{text}</p>
        : <button className="add-line" onClick={() => { setDraft(""); setEditing(true); }}><span aria-hidden="true">+ </span>Paste Job Posting</button>}
      {error}
    </section>
  );
}

type PropKey = "company" | "position" | "stage" | "status" | "job_category" | "applied_at" | "deadline" | "next_step" | "next_step_on" | "url" | "notes";
const DATE_PROPS: Partial<Record<PropKey, string>> = { applied_at: "Applied", deadline: "Deadline", next_step_on: "Next Step Date" };

/** One application at /track/:id. Delete returns to the Track view it was opened from */
export default function ApplicationPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const home = (useLocation().state as { from?: string } | null)?.from ?? "/track";
  const ids = useId();
  const [a, setA] = useState<ApplicationDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const route = useRef({ id, generation: 0 });
  const deletedEssays = useRef(new Set<string>());
  if (route.current.id !== id) {
    route.current = { id, generation: route.current.generation + 1 };
    deletedEssays.current = new Set();
  }
  const generation = route.current.generation;
  const currentId = useRef(id);
  currentId.current = id;
  const latestRequest = useRef(0);
  // Notion-style properties: each value edits where it is (lists and dates open just under it, text floats over it)
  const [prop, setProp] = useState<{ k: PropKey; at: HTMLElement | null } | null>(null);
  const stopProp = useCallback(() => setProp(null), []);
  const [addingResult, setAddingResult] = useState(false);
  const [addingEssay, setAddingEssay] = useState(false);
  const party = useCelebrate();
  const [editing, setEditing] = useState<StageEvent | null>(null);
  const [baseline, setBaseline] = useState({ stage: "서류", status: "진행중" });
  const [ev, setEv] = useState({ stage: "서류", result: "합격", event_date: "", memo: "" });
  const [newEssay, setNewEssay] = useState({ question_text: "", char_limit: "" });

  // Full-detail actions and individual cards can complete independently.
  const applyDetail = (next: ApplicationDetail) => {
    setA((current) => route.current.generation === generation && next.id === route.current.id
      ? mergeApplicationDetail(current, next, deletedEssays.current)
      : current);
  };
  const applyEssay = (next: EssayItem, allowAdd = false) => {
    setA((current) => {
      if (current?.id !== id || route.current.generation !== generation || deletedEssays.current.has(next.id)) return current;
      const exists = current.essay_items.some((item) => item.id === next.id);
      return { ...current, essay_items: exists
        ? current.essay_items.map((item) => item.id === next.id ? mergeEssayItem(item, next) : item)
        : allowAdd ? [...current.essay_items, next] : current.essay_items };
    });
  };
  const reload = () => {
    const request = ++latestRequest.current;
    return api.application(id).then((next) => { if (route.current.generation === generation && request === latestRequest.current) { applyDetail(next); setErr(null); } }).catch((e) => { if (route.current.generation === generation && request === latestRequest.current) setErr(e.message); });
  };
  // 수정·기록·삭제는 한 번에 하나씩 보내고, 실패하면 메시지를 보여 준 뒤 서버 상태로 다시 맞춘다.
  // 오류는 그 동작을 누른 구역 옆에 보인다
  const { run, pending, error: actionErr } = useAction();
  const [errorAt, setErrorAt] = useState<Area>("details");
  const act = (at: Area, fn: () => Promise<unknown>, onFail?: () => void) => {
    if (pending) return Promise.resolve();
    setErrorAt(at);
    return run(fn, onFail);
  };
  const errorIn = (at: Area) => actionErr && errorAt === at ? <p className="err" role="alert">{actionErr}</p> : null;
  useEffect(() => {
    setA(null);
    setErr(null);
    setEditing(null);
    setProp(null);
    reload();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (a) setEv((e) => ({ ...e, stage: a.stage }));
  }, [a?.stage]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <p className="err">{err}</p>;
  if (!a) return <p className="muted">Loading…</p>;

  const requiresBaseline = a.state_requires_baseline ?? a.state_source === "legacy";
  const sameRoute = (appId: string) => currentId.current === appId && route.current.generation === generation;
  const patch = async (b: ApplicationPatch) => { const next = await api.updateApplication(a.id, b); if (sameRoute(next.id)) applyDetail(next); };

  // Whatever was done last wins: changing a result moves Stage and Status to follow the results, even if they were
  // set by hand. Old data with no known starting point still asks for it first (the Use Results block)
  const follow = async (d: ApplicationDetail) => {
    const next = d.state_source !== "events" && !(d.state_requires_baseline ?? d.state_source === "legacy") ? await api.useEventState(d.id, {}) : d;
    party.celebrate({ status: next.status }, a); // a Passed result passes the application too
    return next;
  };
  const save = (b: ApplicationPatch) => { setProp(null); party.celebrate(b, a); void act("details", () => patch(b)); };
  const openProp = (k: PropKey) => (e: React.MouseEvent<HTMLElement>) => setProp({ k, at: e.currentTarget.closest("dd, .title-part") });
  const editingProp = (k: PropKey) => prop?.k === k;
  // Text: Enter (or leaving the box) saves, Esc keeps the old value. Company and role can't be emptied
  const textBox = (k: "company" | "position" | "next_step" | "url" | "notes", name: string, value: string | null, required = false) => {
    const commit = (raw: string) => { const v = raw.trim(); if ((v || null) === (value || null) || (required && !v)) setProp(null); else save({ [k]: v || null }); };
    const keys = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key === "Escape") { e.preventDefault(); setProp(null); }
      else if (e.key === "Enter" && (k !== "notes" || e.metaKey || e.ctrlKey)) { e.preventDefault(); commit(e.currentTarget.value); }
    };
    return k === "notes"
      ? <textarea autoFocus className="cell-input" aria-label={name} rows={4} lang={langOf(value ?? "")} defaultValue={value ?? ""} onKeyDown={keys} onBlur={(e) => commit(e.currentTarget.value)} />
      : <input autoFocus className="cell-input" aria-label={name} lang={langOf(value ?? "")} defaultValue={value ?? ""} maxLength={k === "next_step" ? 40 : undefined} onKeyDown={keys} onBlur={(e) => commit(e.currentTarget.value)} />;
  };
  const row = (k: PropKey, name: string, view: ReactNode, editor: ReactNode, kind: "text" | "pick") => (
    <div className="prop" key={k}>
      <dt>{name}</dt>
      <dd className={editingProp(k) ? (kind === "text" ? "editing" : "picking") : undefined}>
        <button type="button" className="cell-edit" aria-label={`Edit ${name}`} onClick={openProp(k)}>{view ?? <span className="empty">Empty</span>}</button>
        {editingProp(k) && editor}
      </dd>
    </div>
  );
  const dateRow = (k: "applied_at" | "deadline" | "next_step_on") => row(k, DATE_PROPS[k]!, a[k] ? dayLabel(a[k]!) : null,
    <DatePicker anchor={prop?.at ?? null} label={DATE_PROPS[k]!} value={a[k] ?? null} onClose={stopProp} onPick={(v) => (v === (a[k] ?? null) ? setProp(null) : save({ [k]: v }))} />, "pick");
  const titlePart = (k: "company" | "position", name: string) => (
    <span className={`title-part${editingProp(k) ? " editing" : ""}`}>
      <button type="button" className="cell-edit" aria-label={`Edit ${name}`} lang={langOf(a[k])} onClick={openProp(k)}>{a[k]}</button>
      {editingProp(k) && textBox(k, name, a[k], true)}
    </span>
  );

  return (
    <>
      {party.element}
      <Crumbs fallback="/track" current={`${a.company} · ${a.position}`} />
      <div className="app-head">
        {/* The heading reads as the title itself, not as its two "Edit …" buttons */}
        <h1 className="app-title" aria-label={`${a.company} · ${a.position}`}>{titlePart("company", "Company")} · {titlePart("position", "Role")}</h1>
        <button className="primary app-practice" onClick={() => nav(`/practice?application=${a.id}`)}>Practice for This Application</button>
        <IconButton icon="trash" label="Delete Application" danger disabled={pending} className="always"
          onClick={() => { if (confirm("Delete this application and all its essays?")) act("details", async () => { await api.deleteApplication(a.id); if (sameRoute(a.id)) nav(home); }); }} />
      </div>
      <StageTrack a={a} />

      <div className="grid2">
        <section className="card" aria-labelledby={`${ids}-details`}>
          <h2 id={`${ids}-details`}>Details</h2>
          <dl className="props">
            {row("stage", "Stage", <span data-testid="application-stage">{label("stage", a.stage)}</span>,
              <OptionPicker anchor={prop?.at ?? null} label="Stage" value={a.stage} onClose={stopProp}
                options={STAGES.map((v) => ({ value: v, text: label("stage", v), node: <span>{label("stage", v)}</span> }))}
                onPick={(v) => (v === a.stage ? setProp(null) : save({ stage: v }))} />, "pick")}
            {row("status", "Status", <StatusChip status={a.status} testId="application-status" />,
              <OptionPicker anchor={prop?.at ?? null} label="Status" value={a.status} onClose={stopProp}
                options={STATUSES.map((v) => ({ value: v, text: label("status", v), node: <StatusChip status={v} /> }))}
                onPick={(v) => (v === a.status ? setProp(null) : save({ status: v }))} />, "pick")}
            {row("job_category", "Job", label("job", a.job_category),
              <OptionPicker anchor={prop?.at ?? null} label="Job" value={a.job_category} onClose={stopProp}
                options={[...new Set([...JOB_CATEGORIES, a.job_category])].map((v) => ({ value: v, text: label("job", v), node: <span>{label("job", v)}</span> }))}
                onPick={(v) => (v === a.job_category ? setProp(null) : save({ job_category: v }))} />, "pick")}
            {dateRow("applied_at")}
            {dateRow("deadline")}
            {row("next_step", "Next Step", a.next_step && <span lang={langOf(a.next_step)}>{a.next_step}</span>, textBox("next_step", "Next Step", a.next_step), "text")}
            {dateRow("next_step_on")}
            <div className="prop">
              <dt>Posting URL</dt>
              <dd className={editingProp("url") ? "editing" : undefined}>
                <div className="cell-open">
                  <button type="button" className="cell-edit" aria-label="Edit Posting URL" onClick={openProp("url")}>{a.url ? <span className="prop-url">{a.url}</span> : <span className="empty">Empty</span>}</button>
                  {a.url && <a href={a.url} target="_blank" rel="noreferrer" className="open-mark" aria-label="Open Posting (opens in a new tab)"><LineIcon name="open" size={13} />Open</a>}
                </div>
                {editingProp("url") && textBox("url", "Posting URL", a.url)}
              </dd>
            </div>
            {row("notes", "Notes", a.notes && <span lang={langOf(a.notes)}>{a.notes}</span>, textBox("notes", "Notes", a.notes), "text")}
            {a.source === "extension" && <div className="prop"><dt>Source</dt><dd><span className="prop-static">Extension</span></dd></div>}
          </dl>
          {errorIn("details")}
        </section>

        <section className="card" aria-labelledby={`${ids}-stages`}>
          <h2 id={`${ids}-stages`}>Results</h2>
          <p className="section-note">Each test or interview result. Adding one updates Stage and Status; you can still change them by hand.</p>
          {a.events.length > 0 && (
            <div className="table-scroll"><table>
              <tbody>
                {a.events.map((e) => {
                  const name = `${label("stage", e.stage)} ${dayLabel(e.event_date)}`;
                  return (
                    <tr key={e.id}>
                      <td className="muted small event-date">{dayLabel(e.event_date)}</td>
                      <td className="event-main">
                        <span className="nowrap">{label("stage", e.stage)}</span> <StatusChip status={e.result} kind="result" />
                        {e.memo && <div className="small event-note" lang={langOf(e.memo)}>{e.memo}</div>}
                      </td>
                      <td className="row-actions">
                        <IconButton icon="edit" label={`Edit result: ${name}`} disabled={pending} onClick={() => setEditing(e)} />
                        <IconButton icon="trash" label={`Delete result: ${name}`} danger disabled={pending} onClick={() => act("stages", async () => { await api.deleteEvent(e.id); if (a.state_source !== "events" && !requiresBaseline) await api.useEventState(a.id, {}); await reload(); }, reload)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
          {editing && <ResultForm name="Edit result" value={{ stage: editing.stage, result: editing.result, event_date: editing.event_date, memo: editing.memo ?? "" }}
            onChange={(v) => setEditing({ ...editing, stage: v.stage as StageEvent["stage"], result: v.result as StageEvent["result"], event_date: v.event_date || editing.event_date, memo: v.memo })}
            submitLabel="Save" pending={pending} cancel={() => setEditing(null)}
            submit={() => act("stages", async () => { const next = await follow(await api.updateEvent(editing.id, { stage: editing.stage, result: editing.result, event_date: editing.event_date, memo: editing.memo })); setEditing(null); if (sameRoute(a.id)) applyDetail(next); })} />}
          {addingResult ? (
            <ResultForm name="New result" value={ev} onChange={setEv} submitLabel="Add" pending={pending} cancel={() => setAddingResult(false)}
              submit={() => act("stages", async () => {
                const next = await follow(await api.addEvent(a.id, { stage: ev.stage, result: ev.result, event_date: ev.event_date || undefined, memo: ev.memo || undefined }));
                if (sameRoute(a.id)) applyDetail(next);
                setEv({ ...ev, event_date: "", memo: "" });
                setAddingResult(false);
              })} />
          ) : <button className="add-line" onClick={() => setAddingResult(true)}><span aria-hidden="true">+ </span>Add Result</button>}
          {requiresBaseline && a.events.length > 0 && <div className="state-mode">
            <p className="small muted">Stage and Status come from older data. Pick where this application stood before these results, then let the results set them.</p>
            <div className="row">
              <label>Stage before these results<select value={baseline.stage} onChange={(e) => setBaseline({ ...baseline, stage: e.target.value })}>{stageOptions}</select></label>
              <label>Status before these results<select value={baseline.status} onChange={(e) => setBaseline({ ...baseline, status: e.target.value })}>{statusOptions}</select></label>
            </div>
            <button disabled={pending} onClick={() => act("stages", async () => { await api.useEventState(a.id, { baseline_stage: baseline.stage as ApplicationDetail["stage"], baseline_status: baseline.status as ApplicationDetail["status"] }); await reload(); })}>Use Results</button>
          </div>}
          {errorIn("stages")}
        </section>
      </div>

      <PostingCard key={a.id} text={a.job_description ?? ""} pending={pending} error={errorIn("posting")}
        save={(next) => new Promise((done) => act("posting", async () => { await patch({ job_description: next || null }); done(); }))} />

      <section className="essays" aria-labelledby={`${ids}-essays`}>
        <h2 id={`${ids}-essays`}>Essays</h2>
        <p className="section-note">Essay questions from the application form and your answers. Save Draft keeps a version; Save as Submitted marks what you sent, and practice questions use it.</p>
        {a.essay_items.map((item) => (
          <EssayCard key={item.id} item={item}
            onChange={(next) => applyEssay(next)}
            onDelete={() => { if (confirm("Delete this question and all its versions?")) act("essays", async () => {
              await api.deleteEssay(item.id);
              if (route.current.generation !== generation) return;
              deletedEssays.current.add(item.id);
              setA((current) => current?.id === id ? { ...current, essay_items: current.essay_items.filter((essay) => essay.id !== item.id) } : current);
              await reload();
            }, reload); }} />
        ))}
        {addingEssay ? (
          <div className="card essay-add">
            <div className="row">
              <input autoFocus aria-label="New question" className="grow" lang={langOf(newEssay.question_text)} placeholder="Question from the application form" value={newEssay.question_text}
                onChange={(e) => setNewEssay({ ...newEssay, question_text: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setAddingEssay(false); }} />
              <label className="limit">Limit<input aria-label="Character limit" className="char-limit" type="number" min={1} placeholder="None" value={newEssay.char_limit} onChange={(e) => setNewEssay({ ...newEssay, char_limit: e.target.value })} />chars</label>
              <button className="primary" disabled={pending || !newEssay.question_text.trim()} onClick={() => act("essays", async () => {
                const next = await api.addEssay(a.id, { question_text: newEssay.question_text.trim(), char_limit: newEssay.char_limit ? +newEssay.char_limit : null });
                applyEssay(next, true);
                if (route.current.generation === generation) { setNewEssay({ question_text: "", char_limit: "" }); setAddingEssay(false); }
                await reload();
              })}>Add Question</button>
              <button disabled={pending} onClick={() => setAddingEssay(false)}>Cancel</button>
            </div>
            {errorIn("essays")}
          </div>
        ) : <button className="add-line" onClick={() => setAddingEssay(true)}><span aria-hidden="true">+ </span>Add Essay Question</button>}
      </section>
    </>
  );
}
