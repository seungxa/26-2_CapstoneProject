import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../api";
import { label } from "../labels";
import { questionsForApplication } from "../practice/questions";
import type { ProfileItem } from "../practice/profile";
import { loadProfileItems } from "../integration/profile";
import { ClassificationControls, TagPicker } from "../components/ClassificationControls";
import { IconButton } from "../components/IconButton";
import { LineIcon } from "../components/LineIcon";
import { SearchToggle } from "../components/SearchToggle";
import { loadPrefs } from "../practice/prefs";
import { SortButton, type SortState } from "../components/SortButton";
import { useContextMenu } from "../components/ContextMenu";
import { CATEGORIES, type Application, type Category, type Question, type PracticeTaxonomy, type ClassificationInput } from "../types";

/** Errors show next to the part of the screen whose action failed. */
type ErrorPlace = "questions" | "start" | "generate";

/** A mock interview is the default way in: fixed times, follow-ups on, questions unseen until they are asked. */
const LENGTHS = { short: 3, full: 5 } as const;

export default function PracticeHome() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [taxonomy, setTaxonomy] = useState<PracticeTaxonomy | null>(null);
  const [classification, setClassification] = useState<ClassificationInput>({});
  const [editing, setEditing] = useState<{ id: string; at: HTMLElement | null } | null>(null);
  const stopEditing = useCallback(() => setEditing(null), []);
  const [editTags, setEditTags] = useState<ClassificationInput>({});
  useEffect(() => { api.taxonomy().then(setTaxonomy).catch(() => {}); }, []);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [applicationId, setApplicationId] = useState(params.get("application") ?? "");
  // Timing, follow-ups and the first length come from Settings (kept in this browser)
  const [prefs] = useState(loadPrefs);
  const [length, setLength] = useState<keyof typeof LENGTHS>(prefs.length);
  const [filter, setFilter] = useState({ category: "", q: "" });
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => { setSelected([]); }, [applicationId]);
  const [err, setErr] = useState<{ at: ErrorPlace; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Which action is running: writing questions can take up to a minute on the server (ADR 0011), so say so
  const [doing, setDoing] = useState<ErrorPlace | null>(null);
  const running = useRef(false);
  // Only show or hide the two forms under the question list
  const [adding, setAdding] = useState(false);
  const [fromEssay, setFromEssay] = useState(false);
  const [gen, setGen] = useState({ company: "", position: "", essay_text: "", count: 5 });
  // Team Profile items (experience, activities…). null means they couldn't be read
  const [profile, setProfile] = useState<ProfileItem[] | null>(null);
  useEffect(() => { let alive = true; loadProfileItems().then((p) => { if (alive) setProfile(p); }).catch(() => {}); return () => { alive = false; }; }, []);
  const profileItems = profile?.length ? { profile_items: profile } : {};
  const [newQ, setNewQ] = useState<{ category: Category; text: string }>({ category: "인성", text: "" });

  // 필터가 바뀌거나 reload()가 호출되면 다시 불러온다. 늦게 온 이전 응답은 버린다.
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);
  useEffect(() => {
    let alive = true;
    api.questions({ category: filter.category })
      .then((qs) => alive && setQuestions(qs))
      .catch((e) => setErr({ at: "questions", text: e.message }));
    return () => { alive = false; };
  }, [filter.category, reloadKey]);
  useEffect(() => { api.applications().then(setApps).catch(() => {}); }, []);

  const [qSort, setQSort] = useState<SortState<"text" | "category">>(null);
  const shown = useMemo(() => {
    const list = questionsForApplication(questions, applicationId).filter(q => !filter.q || q.text.includes(filter.q));
    if (!qSort) return list;
    const key = (q: Question) => qSort.col === "text" ? q.text : label("category", q.category);
    return [...list].sort((a, b) => qSort.dir * key(a).localeCompare(key(b), "ko"));
  }, [questions, applicationId, filter.q, qSort]);
  // The list starts short so the card doesn't run down the page; selected questions always stay visible
  const [showAll, setShowAll] = useState(false);
  const FIRST = 8;
  const visible = showAll ? shown : shown.filter((q, i) => i < FIRST || selected.includes(q.id));
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const run = async (at: ErrorPlace, fn: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setDoing(at);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr({ at, text: (e as Error).message });
    } finally {
      running.current = false;
      setBusy(false);
      setDoing(null);
    }
  };
  const errorAt = (at: ErrorPlace) => err?.at === at ? <p className="err" role="alert">{err.text}</p> : null;

  const startInterview = () =>
    run("start", async () => {
      // Read the application's essays every time, so an edited essay brings its new questions; the server skips
      // ones already saved and the interview draws them before the standard questions. No essays: standard only
      if (applicationId) {
        await api.generateQuestions({ application_id: applicationId, count: 5, essay_basis: "submitted", ...profileItems }).catch(() => []);
      }
      const s = await api.createSession({
        mode: "mock", count: LENGTHS[length], prep_sec: prefs.prep_sec, answer_sec: prefs.answer_sec,
        categories: [...CATEGORIES], application_id: applicationId || undefined,
        essay_basis: "submitted", followups_enabled: prefs.followups,
      });
      nav(`/practice/sessions/${s.id}/run`);
    });

  const startFree = () =>
    run("questions", async () => {
      const s = await api.createSession({ mode: "free", question_ids: selected,
        application_id: applicationId || undefined, essay_basis: "submitted", followups_enabled: prefs.followups });
      nav(`/practice/sessions/${s.id}/run`);
    });

  const generate = () =>
    run("generate", async () => {
      const made = await api.generateQuestions({
        application_id: applicationId || undefined,
        ...(!applicationId ? { company: gen.company || undefined, position: gen.position || undefined, essay_text: gen.essay_text || undefined } : {}),
        count: gen.count,
        essay_basis: "submitted",
        ...profileItems,
      });
      if (made.length === 0) throw new Error("No new questions: they're all in your list already. Try a different essay.");
      setFilter({ category: "", q: "" });
      setSelected(made.map((q) => q.id));
      setFromEssay(false);
      reload();
    });

  const addCustom = () =>
    run("questions", async () => {
      await api.addQuestion({ ...newQ, job_category: null, ...(taxonomy?.enabled ? classification : {}) });
      setNewQ({ ...newQ, text: "" });
      setAdding(false);
      reload();
    });

  const menu = useContextMenu();
  // Select all means every question the search and category leave, folded ones included (not only the first rows)
  const allShown = shown.length > 0 && shown.every((q) => selected.includes(q.id));
  const selectShown = () => setSelected(allShown ? selected.filter((id) => !shown.some((q) => q.id === id)) : [...new Set([...selected, ...shown.map((q) => q.id)])]);
  // The Category heading is the filter, like a Notion column: click it to show one category
  const categoryMenu = (e: React.MouseEvent) => menu.openBelow(e, [
    { group: "Show Only" },
    { label: "All Categories", checked: !filter.category, onSelect: () => setFilter({ ...filter, category: "" }) },
    ...CATEGORIES.map((c) => ({ label: label("category", c), checked: filter.category === c, onSelect: () => setFilter({ ...filter, category: c }) })),
  ]);
  const categoryOptions = CATEGORIES.map((c) => <option key={c} value={c}>{label("category", c)}</option>);

  return (
    <div className="practice-start">
      <h1>Practice</h1>
      <section className="card start-interview" aria-labelledby="practice-interview-title">
        <h2 id="practice-interview-title">Mock Interview</h2>
        {/* Labels in one column and controls in the next, so the select, the choices and the button line up */}
        <div className="start-form">
          <label htmlFor="start-application">Application</label>
          <select id="start-application" value={applicationId} disabled={busy} onChange={e => setApplicationId(e.target.value)}>
            <option value="">None · General Questions</option>
            {apps.map(a => <option key={a.id} value={a.id} lang="ko">{a.company} · {a.position}</option>)}
          </select>
          <span id="start-length">Length</span>
          <div role="radiogroup" aria-labelledby="start-length" className="start-length seg">
            <label><input type="radio" name="length" checked={length === "short"} onChange={() => setLength("short")} />Short<span className="seg-sub">{LENGTHS.short} questions</span></label>
            <label><input type="radio" name="length" checked={length === "full"} onChange={() => setLength("full")} />Full<span className="seg-sub">{LENGTHS.full} questions</span></label>
          </div>
          <button className="primary start-go" aria-label="Start Interview" disabled={busy} onClick={startInterview}><LineIcon name="mic" /><span className="go-label" aria-hidden="true">Start Interview</span></button>
        </div>
        {doing === "start" && applicationId && <p className="small muted" role="status">Writing questions for this application… This can take up to a minute.</p>}
        {errorAt("start")}
      </section>

      <details className="card fold start-fold">
        <summary>Practice Specific Questions</summary>
        {menu.element}
        <div className="row q-tools">
          <SearchToggle value={filter.q} onChange={(q) => setFilter({ ...filter, q })} label="Search questions" />
          <SortButton cols={{ text: "Question", category: "Category" }} sort={qSort} onSort={setQSort} openBelow={menu.openBelow} />
          <button className="primary start-actions" disabled={busy || !selected.length} onClick={startFree}><LineIcon name="play" />Start ({selected.length})</button>
        </div>
        <ul className="qlist">
          <li className="q-cols">
            <input type="checkbox" checked={allShown} onChange={selectShown} aria-label={`Select all ${shown.length} questions`} />
            <span className="q-col">Question</span>
            <span className="q-chip"><button className={`th-btn${filter.category ? " on" : ""}`} aria-haspopup="menu" onClick={categoryMenu}>{filter.category ? label("category", filter.category) : "Category"}</button></span>
            <span />
          </li>
          {visible.map((q) => (
            <li key={q.id} data-q={q.id} onContextMenu={(e) => menu.open(e, [
              { label: selected.includes(q.id) ? "Deselect" : "Select", onSelect: () => toggle(q.id) },
              ...(taxonomy?.enabled && q.source !== "bank" ? [{ label: "Edit Tags", onSelect: () => { setEditing({ id: q.id, at: document.querySelector<HTMLElement>(`[data-q="${q.id}"] [aria-label="Edit Tags"]`) }); setEditTags({ question_type: q.question_type, competency_keys: q.competency_keys ?? [] }); } }] : []),
              ...(q.source !== "bank" ? ["separator" as const, { label: "Delete", danger: true, onSelect: () => void run("questions", async () => { await api.deleteQuestion(q.id); reload(); }) }] : []),
            ])}>
              <input type="checkbox" checked={selected.includes(q.id)} onChange={() => toggle(q.id)} aria-label={`Select question: ${q.text}`} />
              <span className="q-text" lang="ko">{q.text}</span>
              <span className="q-chip"><span className="chip" title={label("category", q.category)}>{label("category", q.category)}</span></span>
              <span className="q-end">
                {taxonomy?.enabled && q.source !== "bank" && <IconButton icon="tag" label="Edit Tags" aria-haspopup="menu" aria-expanded={editing?.id === q.id} className={editing?.id === q.id ? "on" : undefined} onClick={(e) => { setEditing(editing?.id === q.id ? null : { id: q.id, at: e.currentTarget }); setEditTags({ question_type: q.question_type, competency_keys: q.competency_keys ?? [] }); }} />}
                {q.source !== "bank" && (
                  <IconButton icon="trash" label="Delete" danger disabled={busy} onClick={() => run("questions", async () => { await api.deleteQuestion(q.id); reload(); })} />
                )}
              </span>
              {editing?.id === q.id && taxonomy && <TagPicker taxonomy={taxonomy} value={editTags} anchor={editing.at} onClose={stopEditing}
                onChange={(v) => { setEditTags(v); void run("questions", async () => { await api.classifyQuestion(q.id, v); reload(); }); }} />}
            </li>
          ))}
          {shown.length === 0 && <li className="muted">No questions match.</li>}
        </ul>
        {shown.length > FIRST && <button className="link q-more" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? "Show Less" : `Show All (${shown.length})`}</button>}
        {adding && (
          <fieldset className="q-panel">
            <legend>New Question</legend>
            <div className="row">
              <label>Category
                <select value={newQ.category} onChange={(e) => setNewQ({ ...newQ, category: e.target.value as Category })}>{categoryOptions}</select>
              </label>
              <label className="grow">Question<input value={newQ.text} onChange={(e) => setNewQ({ ...newQ, text: e.target.value })} /></label>
            </div>
            <ClassificationControls taxonomy={taxonomy} value={classification} onChange={setClassification} label="Tags" />
            <div className="row">
              <button disabled={busy || newQ.text.trim().length < 2} onClick={addCustom}>Save</button>
              <button onClick={() => setAdding(false)}>Cancel</button>
            </div>
          </fieldset>
        )}
        {fromEssay && (
          <fieldset className="q-panel">
            <legend>Questions from an Essay</legend>
            {applicationId ? <p className="small muted">Uses the essays from the selected application.</p> : (
              <>
                <div className="row">
                  <label className="grow">Company<input value={gen.company} onChange={(e) => setGen({ ...gen, company: e.target.value })} /></label>
                  <label className="grow">Role<input value={gen.position} onChange={(e) => setGen({ ...gen, position: e.target.value })} /></label>
                </div>
                <label>Essay<textarea value={gen.essay_text} onChange={(e) => setGen({ ...gen, essay_text: e.target.value })} /></label>
              </>
            )}
            {profile && !profile.length && <p className="small muted">Add experience or activities to your <Link to="/profile">Profile</Link> to get questions about them too.</p>}
            <div className="row">
              <button disabled={busy} onClick={generate}>{doing === "generate" ? "Writing Questions…" : "Generate Questions"}</button>
              <button onClick={() => setFromEssay(false)}>Cancel</button>
            </div>
            {doing === "generate" && <p className="small muted" role="status">This can take up to a minute.</p>}
            {errorAt("generate")}
          </fieldset>
        )}
        {errorAt("questions")}
        <div className="row q-foot">
          {!adding && <button className="small" onClick={() => setAdding(true)}><LineIcon name="plus" />Add Question</button>}
          {!fromEssay && <button className="small" onClick={() => setFromEssay(true)}><LineIcon name="spark" />Generate Questions</button>}
          {selected.length > 0 && <button className="link" onClick={() => setSelected([])}>Clear Selection</button>}
        </div>
      </details>
    </div>
  );
}
