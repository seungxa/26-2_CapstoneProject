import { useEffect, useRef, useState } from "react";
import { langOf } from "../../labels";
import { markCelebrated } from "../../home/passedLetter";

type Who = { id?: string; company: string; position: string };

/** A small congratulation when an application is marked Passed, from any view (table, board, its page).
 *  A native modal dialog: focus moves into it and Esc or the button closes it */
export function useCelebrate() {
  const [who, setWho] = useState<Who | null>(null);
  const celebrate = (next: { status?: string }, app: Who & { status: string }) => {
    if (next.status !== "합격" || app.status === "합격") return;
    setWho(app);
    if (app.id) markCelebrated(app.id); // celebrated here, so the next sign-in letter skips it
  };
  return { celebrate, element: who && <Celebrate who={who} close={() => setWho(null)} /> };
}

function Celebrate({ who, close }: { who: Who; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className="celebrate" aria-labelledby="celebrate-title" onClose={close}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="celebrate-burst" aria-hidden="true">🎉</div>
      <h2 id="celebrate-title">Congratulations!</h2>
      <p><strong lang={langOf(who.company + who.position)}>{who.company} · {who.position}</strong><br />You passed. Well earned.</p>
      <button className="primary" autoFocus onClick={close}>Thanks</button>
    </dialog>
  );
}
