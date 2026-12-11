/** 팀 Profile(Supabase `profiles.archive`)에서 면접 질문에 쓸 항목만 고른다.
 *  이름·연락처·주소 같은 개인 정보는 고르지 않는다. 서버(`/practice/questions/generate`의 profile_items)도 이 꼴만 받는다. */

export type ProfileItemKind = "experience" | "activity" | "award" | "license" | "education";
export type ProfileItem = { kind: ProfileItemKind; title: string; role?: string; detail?: string };

/** 서버가 받는 최대 개수 */
export const MAX_PROFILE_ITEMS = 20;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.split(/\s+/).filter(Boolean).join(" ").slice(0, max) : "");
const rows = (archive: Record<string, unknown>, key: string): Record<string, unknown>[] =>
  Array.isArray(archive[key]) ? (archive[key] as unknown[]).filter((r): r is Record<string, unknown> => !!r && typeof r === "object") : [];

export function profileItems(archive: unknown): ProfileItem[] {
  if (!archive || typeof archive !== "object") return [];
  const a = archive as Record<string, unknown>;
  const out: ProfileItem[] = [];
  const add = (item: ProfileItem) => {
    if (item.title && !out.some((o) => o.kind === item.kind && o.title === item.title)) out.push(item);
  };
  for (const r of rows(a, "experience")) add({ kind: "experience", title: text(r.company, 100), role: text(r.role, 60) || text(r.department, 60) });
  for (const r of rows(a, "activity")) add({ kind: "activity", title: text(r.title, 100), detail: text(r.description, 300) });
  for (const r of rows(a, "award")) add({ kind: "award", title: text(r.title, 100) });
  for (const r of rows(a, "license")) add({ kind: "license", title: text(r.credential, 100) });
  for (const r of rows(a, "education")) add({ kind: "education", title: text(r.major, 100) });
  return out.slice(0, MAX_PROFILE_ITEMS);
}
