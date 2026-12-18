import { label } from "../../labels";
import { STAGES, type Application } from "../../types";

/** Stage progress under the detail header: one bar per stage with its name, the current stage in bold */
export function StageTrack({ a }: { a: Pick<Application, "stage" | "status"> }) {
  const cur = STAGES.indexOf(a.stage);
  return (
    <ol className="stage-track" aria-label="Stages">
      {STAGES.map((s, i) => (
        <li key={s} className={i === cur ? "cur" : undefined} aria-current={i === cur ? "step" : undefined}>
          <span className={`st-bar ${i < cur || (i === cur && a.status === "합격") ? "on" : i === cur && a.status === "불합격" ? "fail" : i === cur ? "on" : ""}`}
            style={i === cur && a.status === "진행중" ? { opacity: 0.45 } : undefined} />
          <span className="st-name">{label("stage", s)}</span>
        </li>
      ))}
    </ol>
  );
}
