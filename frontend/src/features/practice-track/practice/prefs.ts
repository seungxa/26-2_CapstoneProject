/** Interview defaults the user picks in Settings: thinking and answer time, follow-up questions, and the length
 *  the Start page selects first. Kept in this browser (no server change); anything unreadable falls back to the
 *  defaults the interview always had (30 s / 90 s, follow-ups on, Short) */
export type InterviewPrefs = { prep_sec: number; answer_sec: number; followups: boolean; length: "short" | "full" };

export const PREP_CHOICES = [15, 30, 60] as const;
export const ANSWER_CHOICES = [60, 90, 120] as const;
export const DEFAULT_PREFS: InterviewPrefs = { prep_sec: 30, answer_sec: 90, followups: true, length: "short" };

const KEY = "pt-interview-prefs";

export function loadPrefs(): InterviewPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<InterviewPrefs>;
    return {
      prep_sec: PREP_CHOICES.includes(saved.prep_sec as never) ? saved.prep_sec! : DEFAULT_PREFS.prep_sec,
      answer_sec: ANSWER_CHOICES.includes(saved.answer_sec as never) ? saved.answer_sec! : DEFAULT_PREFS.answer_sec,
      followups: typeof saved.followups === "boolean" ? saved.followups : DEFAULT_PREFS.followups,
      length: saved.length === "full" ? "full" : "short",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: InterviewPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* not kept: defaults next time */ }
}
