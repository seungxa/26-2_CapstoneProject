import { useEffect, useId, useState } from "react";
import { LineIcon } from "../components/LineIcon";
import { Link } from "react-router";
import { api } from "../api";
import { label, langOf } from "../labels";
import { ddayText, todayLocal } from "../components/track/dday";
import { dayLabel } from "../components/track/format";
import type { CalendarItem, FunnelRow, Stats } from "../types";

const UPCOMING_KIND: Partial<Record<CalendarItem["kind"], string>> = { deadline: "Deadline", next_step: "Next step" };

/** The last 12 months up to this one (YYYY-MM), oldest first, with their counts (0 for a month with none) */
function lastMonths(counts: { month: string; count: number }[], today: string): { month: string; count: number }[] {
  const byMonth = new Map(counts.map((c) => [c.month, c.count]));
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return Array.from({ length: 12 }, (_, i) => {
    const index = year * 12 + (month - 1) - (11 - i);
    const key = `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
    return { month: key, count: byMonth.get(key) ?? 0 };
  });
}
const monthShort = (key: string) => new Date(`${key}-01T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" });

function MonthBars({ rows }: { rows: { month: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="month-bars" role="img" aria-label={rows.map((r) => `${monthShort(r.month)} ${r.count}`).join(", ")}>
      {rows.map((r) => (
        <div key={r.month} className="month-bar" data-testid="month-bar" data-count={r.count}>
          <span className="month-n">{r.count || ""}</span>
          <div className={r.count ? "month-fill" : "month-fill none"} style={{ height: `${(r.count / max) * 100}%` }} />
          <span className="month-l">{monthShort(r.month)}</span>
        </div>
      ))}
    </div>
  );
}

const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
/** pending counts both results still waiting and applications on hold; the screen shows them apart */
const waiting = (r: FunnelRow) => r.pending - (r.hold ?? 0);

/** 단계별 도달 건수 막대(단일 계열). 마우스를 올리면 통과·탈락·대기 내역을 보여준다. */
function Funnel({ rows }: { rows: FunnelRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.reached));
  return (
    <div className="bars stats-funnel">
      {rows.map((r) => (
        <div key={r.stage} className="bar-row">
          <span>{label("stage", r.stage)}</span>
          <div className="bar-bg"><div className="bar" style={{ width: `${(r.reached / max) * 100}%` }} /></div>
          <span className="muted bar-v">{r.reached} reached</span><span className="muted bar-v">{r.passed + r.failed ? `${r.passed} of ${r.passed + r.failed} passed` : ""}</span>
        </div>
      ))}
    </div>
  );
}

export default function StatsPage() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const ids = useId();
  useEffect(() => {
    api.stats().then(setS).catch((e) => setErr(e.message));
  }, []);
  if (err) return <p className="err">{err}</p>;
  if (!s) return <p className="muted">Loading…</p>;
  if (s.total === 0) return <><h1>Stats</h1><p className="muted">Add an application to see stats here.</p></>;

  const decided = s.status["합격"] + s.status["불합격"];
  const today = todayLocal();
  const months = lastMonths(s.applied_monthly ?? [], today);
  const upcoming = s.upcoming ?? [];
  const toResult = s.days_to_first_result ?? { median: null, count: 0 };
  return (
    <>
      <h1>Stats</h1>
      <div className="tiles">
        {/* The counts open the same applications in the table, filtered: Stats is one more view of the same data */}
        <Link className="tile tile-link" to="/track" state={{ from: "/track/stats" }}><div className="v">{s.total}</div><div className="l"><LineIcon name="applications" />Applications</div></Link>
        <Link className="tile tile-link" to="/track?status=진행중"><div className="v">{s.status["진행중"]}</div><div className="l"><LineIcon name="progress" />{label("status", "진행중")}</div></Link>
        <Link className="tile tile-link" to="/track?status=합격"><div className="v" style={{ color: "var(--brand-ink, var(--accent))" }}>{s.status["합격"]}</div><div className="l"><LineIcon name="passed" />{label("status", "합격")}</div></Link>
        <Link className="tile tile-link" to="/track?status=불합격"><div className="v" style={{ color: "var(--bad)" }}>{s.status["불합격"]}</div><div className="l"><LineIcon name="rejected" />{label("status", "불합격")}</div></Link>
        <div className="tile" data-testid="pass-rate">
          <div className="v">{decided ? pct(s.status["합격"] / decided) : "–"}</div>
          <div className="l" title={`Passed out of applications with a result${decided ? ` (${s.status["합격"]} of ${decided})` : ""}`}><LineIcon name="rate" />Pass Rate</div>
        </div>
        <div className="tile" data-testid="days-to-result">
          <div className="v">{toResult.median ?? "–"}</div>
          <div className="l" title={`Days to first result${toResult.count ? ` (${toResult.count} ${toResult.count === 1 ? "result" : "results"})` : ""}`}><LineIcon name="timer" />Days to Result</div>
        </div>
      </div>

      <section className="card" aria-labelledby={`${ids}-next`}>
        <h2 id={`${ids}-next`}>Next 14 Days</h2>
        {upcoming.length === 0 ? <p className="muted">Nothing due in the next 14 days</p> : (
          <ul className="upcoming">
            {upcoming.map((u, i) => (
              <li key={`${u.application_id}-${u.kind}-${i}`}>
                <span className="chip due">{ddayText(u.date, today)}</span>
                <span className="muted nowrap">{dayLabel(u.date)}</span>
                <span>{UPCOMING_KIND[u.kind] ?? u.kind}</span>
                <Link to={`/track/${u.application_id}`} state={{ from: "/track/stats" }} lang={langOf(u.company)}>{u.company}</Link>
                {u.label && <span lang={langOf(u.label)}>{u.label}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="row">
          <h2 className="grow" style={{ margin: 0 }}>By Stage</h2>
          <button className="small" onClick={() => setTable(!table)}>{table ? "Show Chart" : "Show Table"}</button>
        </div>
        <div className="spacer" />
        {table ? (
          <div className="table-scroll"><table>
            <thead><tr><th>Stage</th><th>Reached</th><th>Passed</th><th>Rejected</th><th>Pending</th><th>On Hold</th><th>Pass Rate</th></tr></thead>
            <tbody>{s.funnel.map((r) => <tr key={r.stage}><td>{label("stage", r.stage)}</td><td>{r.reached}</td><td>{r.passed}</td><td>{r.failed}</td><td>{waiting(r)}</td><td>{r.hold ?? 0}</td><td>{pct(r.pass_rate)}</td></tr>)}</tbody>
          </table></div>
        ) : (
          <Funnel rows={s.funnel} />
        )}
      </section>

      <section className="card" aria-labelledby={`${ids}-month`}>
        <h2 id={`${ids}-month`}>By Month</h2>
        {months.some((m) => m.count) ? <MonthBars rows={months} /> : (
          <p className="muted">No applied dates in the last 12 months{s.undated_count ? ` (${s.undated_count} ${s.undated_count === 1 ? "application has" : "applications have"} none)` : ""}. Add an Applied date to see this chart.</p>
        )}
      </section>

      <section className="card" aria-labelledby={`${ids}-job`}>
        <h2 id={`${ids}-job`}>By Job</h2>
        <div className="bars job-pass">
          {s.by_job_category.map((c) => (
            <div key={c.job_category} className="bar-row" data-testid="job-pass">
              <span>{label("job", c.job_category)}</span>
              <div className="bar-bg"><div className="bar" style={{ width: `${c.total ? (c.final_pass / c.total) * 100 : 0}%` }} /></div>
              <span className="muted bar-v">{c.final_pass} of {c.total} passed</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
