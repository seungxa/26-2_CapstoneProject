import { useEffect, useState } from "react";
import { api } from "../api";
import type { PracticeSession } from "../types";

/** 면접 명찰(ADR 0010): 지원서에 묶인 연습을 시작하면 러너 위에 클립으로 단 명찰이 나온다.
 *  회사 · 직무와 이 지원서로 몇 번째 연습인지. 움직임 줄이기 설정이면 그냥 놓여 있다 */
export function InterviewBadge({ name, session }: { name: string; session: Pick<PracticeSession, "id" | "application_name" | "created_at"> }) {
  const [no, setNo] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    if (!session.application_name) return;
    const at = new Date(session.created_at).getTime();
    api.sessions()
      .then((rows) => { if (alive) setNo(rows.filter((r) => r.application_name === session.application_name && new Date(r.created_at).getTime() <= at).length || null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [session.id, session.application_name, session.created_at]);
  return (
    <div className="badge-wrap" data-testid="interview-badge">
      <span className="badge-clip" aria-hidden="true" />
      <div className="badge">
        <span className="badge-role">Candidate</span>
        <span className="badge-name" lang="ko" data-testid="runner-application">{name}</span>
        {no != null && <span className="badge-no">Practice #{no}</span>}
      </div>
    </div>
  );
}
