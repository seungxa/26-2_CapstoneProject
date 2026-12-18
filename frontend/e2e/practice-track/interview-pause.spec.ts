import { expect, test, type Page, type Route } from "@playwright/test";
import { API, BROWSER_API } from "./env";

// The pause after an answer: while the recording is transcribed (and while a follow-up is made) the runner shows
// the interviewer's notepad, a breathing circle and what the browser already measured. The e2e backend has STT off,
// so /health is answered as if the server ran the small model, and the slow requests are held until released.

/** Holds matching requests until release() is called, then lets them through to the backend (optionally changing the reply) */
function hold(page: Page, url: string | RegExp, method: string, reply?: (body: Record<string, unknown>) => Record<string, unknown>) {
  const held: Route[] = [];
  let open = false;
  void page.route(url, async (route) => {
    if (route.request().method() !== method || open) return route.fallback();
    held.push(route);
  });
  return {
    waiting: () => held.length,
    release: async () => {
      open = true;
      for (const r of held.splice(0)) {
        if (!reply) { await r.fallback(); continue; }
        const res = await r.fetch();
        await r.fulfill({ response: res, json: reply(await res.json()) });
      }
    },
  };
}

test("the pause after an answer shows notes being taken and nothing else to read", async ({ page, request }) => {
  await request.put(`${API}/practice/settings`, { data: { consent: true } });
  const q = await (await request.post(`${API}/practice/questions`, { data: { category: "인성", text: `협업하다 갈등이 생겼을 때 어떻게 해결했나요? ${Date.now()}-${Math.random()}` } })).json();
  const session = await (await request.post(`${API}/practice/sessions`, { data: {
    mode: "free", question_ids: [q.id], prep_sec: 0, answer_sec: 60, followups_enabled: true,
  } })).json();

  await page.route(`${BROWSER_API}/health`, async (route) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, stt: { provider: "local", available: true, model: "small", state: "ready", error: null } } });
  });
  // The e2e backend can't transcribe: the reply carries a transcript as the server's small model would
  const heard = "팀원과 일정을 다시 나누고 매일 공유했습니다.";
  const upload = hold(page, /\/practice\/answers\/[^/]+\/audio$/, "POST", (body) => ({ ...body, transcript: heard, stt_status: "done" }));
  const followup = hold(page, /\/practice\/answers\/[^/]+\/followup$/, "POST");

  await page.goto(`/practice/sessions/${session.id}/run`);
  await page.getByRole("button", { name: "Start Answer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Finish Answer", exact: true })).toBeVisible();
  await page.waitForTimeout(4000);
  await page.getByRole("button", { name: "Finish Answer", exact: true }).click();

  const pause = page.getByTestId("interview-pause");
  await expect(pause).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Taking notes…" })).toBeAttached();
  // Kept plain: no wait estimate or numbers on screen
  await expect(pause).not.toContainText(/about \d+s/);
  await expect(pause.getByRole("list")).toHaveCount(0);
  await expect.poll(upload.waiting).toBe(1);

  // Same type and colors as the team shell: its font stack, its brand greens (workspace.css :root)
  const look = await page.evaluate(() => {
    const css = (el: Element | null, prop: string) => (el ? getComputedStyle(el).getPropertyValue(prop).trim() : "");
    const root = getComputedStyle(document.documentElement);
    const hex = (name: string) => { const probe = document.createElement("i"); probe.style.color = root.getPropertyValue(name); document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; };
    return {
      pauseFont: css(document.querySelector(".pause-title"), "font-family"),
      teamFont: css(document.querySelector(".site-header"), "font-family"),
      pauseBg: css(document.querySelector(".interview-pause"), "background-color"),
      brandSoft: hex("--brand-soft"),
      ink: css(document.querySelector(".pause-word path"), "stroke"),
      // The pen uses the feature's accent (the paper theme sets it to its mint)
      accent: (() => { const probe = document.createElement("i"); probe.style.color = "var(--accent)"; document.querySelector(".practice-track")!.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; })(),
    };
  });
  expect(look.pauseFont).toBe(look.teamFont);
  expect(look.pauseBg).toBe(look.brandSoft);
  expect(look.ink).toBe(look.accent);
  await expect(pause.locator(".pause-aside")).toHaveText(/Take a breath\.|Nodding along…|Writing down your answer…|Underlining a good point…/);
  // The notes are words (as many as the recording's speech runs), and a pen sits on the pad
  expect(await pause.locator("svg.pause-word").count()).toBeGreaterThan(0);
  await expect(pause.locator(".pause-pen svg")).toBeVisible();

  await page.waitForTimeout(900); // a line or two written, the pen mid-line
  await pause.screenshot({ path: test.info().outputPath("pause-notes.png") });
  await page.locator(".runner-card").screenshot({ path: test.info().outputPath("pause-notes-card.png") });

  await upload.release();
  // "Noted.": the notes give way to what was heard, then the editable transcript takes over
  await expect(page.getByRole("status").filter({ hasText: "Noted." })).toBeAttached();
  await expect(pause.locator(".pause-heard")).toHaveText(heard);
  await page.waitForTimeout(500);
  await pause.screenshot({ path: test.info().outputPath("pause-noted.png") });
  await expect(pause).toHaveCount(0);
  await expect(page.getByLabel("Transcript (editable)", { exact: true })).toHaveValue(heard);

  // The follow-up wait: same pause, no estimate (the notes keep being written)
  await page.getByRole("button", { name: "Ask a Follow-up", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Thinking of a follow-up…" })).toBeAttached();
  await expect(pause).not.toContainText(/about \d+s/);
  await expect.poll(followup.waiting).toBe(1);
  await page.waitForTimeout(1500);
  await pause.screenshot({ path: test.info().outputPath("pause-followup.png") });
  await followup.release();
  await expect(pause).toHaveCount(0);
});
