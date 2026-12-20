import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { hostSession } from "../integration/host";
import { api } from "../api";
import { label, langOf, sessionKind, sessionName } from "../labels";
import { daysUntil, ddayText, todayLocal } from "../components/track/dday";
import type { CalendarItem, SessionSummary, Stats } from "../types";
import "./HomeSummary.css";

/** 홈 화면에 붙는 Track·Practice 요약: 다가오는 일정, 지원 현황, 마지막 연습.
 *  로그인했을 때만 보이고, 서버가 답하지 않거나 보여 줄 것이 없으면 아무것도 그리지 않는다(홈의 다른 부분에 영향 없음). */
const DAYS_AHEAD = 14;
const SHOW = 4;
const KIND = { deadline: "Deadline", next_step: "Next step" } as const;
// Same name, kind and date as the History list
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

type Data = { upcoming: CalendarItem[]; stats: Stats | null; last: SessionSummary | null };

function plusDays(today: string, n: number): string {
  const [y, m, d] = today.split("-").map(Number);
  return todayLocal(new Date(y, m - 1, d + n));
}

export default function HomeSummary() {
  const session = useSyncExternalStore(hostSession.subscribe, hostSession.getSnapshot);
  const [data, setData] = useState<Data | null>(null);
  const today = todayLocal();
  useEffect(() => {
    if (!session.userId) { setData(null); return; }
    let alive = true;
    Promise.allSettled([api.calendar(today, plusDays(today, DAYS_AHEAD)), api.stats(), api.sessions()]).then(([cal, stats, sessions]) => {
      if (!alive) return;
      const upcoming = cal.status === "fulfilled"
        ? cal.value.filter((i) => (i.kind === "deadline" || i.kind === "next_step") && i.date >= today).sort((a, b) => a.date.localeCompare(b.date))
        : [];
      const last = sessions.status === "fulfilled"
        ? [...sessions.value].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null
        : null;
      setData({ upcoming, stats: stats.status === "fulfilled" && stats.value.total ? stats.value : null, last });
    });
    return () => { alive = false; };
  }, [session.userId, session.revision, today]);

  if (!data || (!data.upcoming.length && !data.stats && !data.last)) return null;
  return (
    <section className="home-summary" aria-label="Your progress">
      {data.upcoming.length > 0 && (
        <div className="home-summary-card">
          <h2><Link to="/track/calendar">Coming up</Link></h2>
          <ul>
            {data.upcoming.slice(0, SHOW).map((i) => (
              <li key={`${i.application_id}-${i.kind}-${i.date}`}>
                <span className={daysUntil(i.date, today) <= 3 ? "dday soon" : "dday"}>{ddayText(i.date, today)}</span>
                <span className="name" lang="ko">{i.company}</span>
                <span className="muted">{KIND[i.kind as keyof typeof KIND]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.stats && (
        <div className="home-summary-card">
          <h2><Link to="/track">Applications</Link></h2>
          <p className="big">{data.stats.total}</p>
          <p className="muted">
            {(["진행중", "합격", "불합격"] as const).map((s) => `${label("status", s)} ${data.stats!.status[s] ?? 0}`).join(" · ")}
          </p>
        </div>
      )}
      {data.last && (
        <div className="home-summary-card">
          <h2><Link to={`/practice/sessions/${data.last.id}`}>Last practice</Link></h2>
          <p className="name" lang={langOf(sessionName(data.last))}>{sessionName(data.last)}</p>
          <p className="muted">
            {sessionKind(data.last)} · {day(data.last.created_at)} · {data.last.answer_count} answers
            {data.last.avg_rating != null && ` · ${data.last.avg_rating.toFixed(1)}/5`}
          </p>
        </div>
      )}
    </section>
  );
}
