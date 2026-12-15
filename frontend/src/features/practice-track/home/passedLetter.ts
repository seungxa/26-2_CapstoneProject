// Decides whether the team's login letter (components/CelebrationLetter) has anything to celebrate:
// a Track application marked Passed that this device hasn't celebrated yet.
// Loaded with import() from App.tsx so the team shell doesn't bundle the feature's API client.
import "../integration/host"; // points the API client at the team's Supabase session
import { api } from "../api";
import type { Application } from "../types";

const SEEN_KEY = "jobseeker:celebrated-applications";
const KEEP = 200;

function readSeen(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Remember that this application's pass was celebrated (the letter or Track's own dialog), so it isn't shown twice. */
export function markCelebrated(id: string) {
  try {
    const seen = readSeen();
    if (!seen.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id].slice(-KEEP)));
  } catch {
    // Storage blocked (private mode): the letter may show again, which is harmless.
  }
}

export type Pass = Pick<Application, "company" | "position">;

/** The latest Passed application not celebrated yet, now marked as celebrated. Null when there is none or the server can't be reached. */
export async function takeNewPass(): Promise<Pass | null> {
  try {
    const seen = new Set(readSeen());
    const fresh = (await api.applications({ status: "합격" }))
      .filter((a) => a.status === "합격" && !seen.has(a.id))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    if (fresh.length === 0) return null;
    for (const a of fresh) markCelebrated(a.id);
    return { company: fresh[0].company, position: fresh[0].position };
  } catch {
    return null;
  }
}
