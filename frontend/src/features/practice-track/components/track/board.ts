import { STAGES, type Application, type Stage } from "../../types";

const CLOSED = new Set(["합격", "불합격"]);

/** Board columns in stage order. Decided applications (passed or rejected) are left out unless showClosed, and
 *  counted either way so the board can offer to show them */
export function groupByStage(apps: Application[], showClosed: boolean): { columns: Record<Stage, Application[]>; closed: number } {
  const columns = Object.fromEntries(STAGES.map((stage) => [stage, [] as Application[]])) as Record<Stage, Application[]>;
  let closed = 0;
  for (const app of apps) {
    const decided = CLOSED.has(app.status);
    if (decided) closed += 1;
    if (!decided || showClosed) columns[app.stage].push(app);
  }
  return { columns, closed };
}

/** The neighbouring stage in direction dir (-1 back, 1 forward), or null at either end */
export function moveTarget(stage: Stage, dir: -1 | 1): Stage | null {
  return STAGES[STAGES.indexOf(stage) + dir] ?? null;
}

/** Saved card order per stage (ids). Kept in this browser only; cards not in it go last in their usual order.
 *  The board and the list share it: one set of applications, shown two ways */
export type BoardOrder = Partial<Record<Stage, string[]>>;

const ORDER_KEY = "pt-board-order";
export const loadOrder = (): BoardOrder => { try { return JSON.parse(localStorage.getItem(ORDER_KEY) ?? "{}"); } catch { return {}; } };
export const storeOrder = (order: BoardOrder) => { try { localStorage.setItem(ORDER_KEY, JSON.stringify(order)); } catch { /* order just isn't kept */ } };

/** Every application in its stage, in the saved order: the board's columns, and the list's groups */
export function stageColumns(apps: Application[], order: BoardOrder): Record<Stage, Application[]> {
  return Object.fromEntries(STAGES.map((s) => [s, applyOrder(apps.filter((a) => a.stage === s), order[s])])) as Record<Stage, Application[]>;
}

export function applyOrder(cards: Application[], ids: string[] | undefined): Application[] {
  if (!ids?.length) return cards;
  const at = new Map(ids.map((id, i) => [id, i]));
  return cards.map((c, i) => ({ c, i })).sort((a, b) => (at.get(a.c.id) ?? ids.length + a.i) - (at.get(b.c.id) ?? ids.length + b.i)).map((x) => x.c);
}

/** Order after putting card `id` at `index` of `to` (taking it out of wherever it was). `shown` is what is on screen */
export function placeCard(shown: Record<Stage, Application[]>, id: string, to: Stage, index: number): BoardOrder {
  const out: BoardOrder = {};
  for (const stage of STAGES) out[stage] = shown[stage].map((c) => c.id).filter((x) => x !== id);
  const target = out[to]!;
  const from = STAGES.find((s) => shown[s].some((c) => c.id === id));
  // Moving down inside the same column: the card's own slot above the drop point disappears
  const own = from === to ? shown[to].findIndex((c) => c.id === id) : -1;
  const at = own >= 0 && own < index ? index - 1 : index;
  target.splice(Math.max(0, Math.min(at, target.length)), 0, id);
  return out;
}
