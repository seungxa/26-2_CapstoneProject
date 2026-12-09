import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../../api";
import { label } from "../../labels";
import { LineIcon } from "../LineIcon";
import { JOB_CATEGORIES, type ApplicationDetail, type Stage } from "../../types";

const EMPTY = { company: "", position: "", job_category: "개발", url: "", applied_at: "" };

/** The one form for a new application, as a dialog any Track page can open (Board columns pass their stage).
 *  Esc or Cancel closes it; on save the caller decides where the new application opens */
export function NewApplication({ stage, onClose, onCreated }: {
  stage?: Stage;
  onClose: () => void;
  onCreated: (app: ApplicationDetail) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState(EMPTY);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  const save = async () => {
    if (pending) return;
    setPending(true);
    setErr(null);
    try {
      onCreated(await api.createApplication({
        company: form.company.trim(), position: form.position.trim(), job_category: form.job_category,
        url: form.url || null, applied_at: form.applied_at || null, ...(stage ? { stage } : {}),
      }));
    } catch (e) {
      setErr((e as Error).message);
      setPending(false);
    }
  };
  const ready = !!form.company.trim() && !!form.position.trim();

  return (
    <dialog ref={ref} className="new-app" aria-labelledby="new-app-title" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); if (ready) void save(); }}>
        <h2 id="new-app-title">New Application{stage ? <span className="muted"> · {label("stage", stage)}</span> : null}</h2>
        <div className="new-app-grid">
          <label>Company<input autoFocus value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
          <label>Role<input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></label>
          <label>Job
            <select value={form.job_category} onChange={(e) => setForm({ ...form, job_category: e.target.value })}>
              {JOB_CATEGORIES.map((j) => <option key={j} value={j}>{label("job", j)}</option>)}
            </select>
          </label>
          <label>Date applied<input type="date" value={form.applied_at} onChange={(e) => setForm({ ...form, applied_at: e.target.value })} /></label>
          <label className="wide">Job posting URL<input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></label>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="new-app-actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary" disabled={pending || !ready}>Save</button>
        </div>
      </form>
    </dialog>
  );
}

/** "+ New Application" at the right of a Track page title. The new application opens on its own page;
 *  `from` is the Track view it was made in, so the menu keeps that view marked */
export function AddApplicationButton({ from = "/track" }: { from?: string }) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  return <>
    <button className="primary" onClick={() => setOpen(true)}><LineIcon name="plus" />New Application</button>
    {open && <NewApplication onClose={() => setOpen(false)} onCreated={(a) => { setOpen(false); nav(`/track/${a.id}`, { state: { from } }); }} />}
  </>;
}
