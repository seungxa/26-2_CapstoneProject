import { expect, test, type APIRequestContext } from "@playwright/test";
import { API } from "./env";
import { pick, pickDate, typeInto } from "./pickers";

// Deadlines and next steps: edited on the application page, shown as D-day chips, sorted by the nearest date.
test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== "desktop", "flow check: same on every screen size"));

/** YYYY-MM-DD n days from today in local time (the server and the browser run on this machine) */
function plus(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function newApp(request: APIRequestContext, company: string, extra: Record<string, unknown> = {}) {
  const r = await request.post(`${API}/track/applications`, { data: { company, position: "백엔드", job_category: "개발", ...extra } });
  expect(r.status()).toBe(201);
  return r.json();
}

test("deadlines and next steps show as D-day chips and can be cleared", async ({ page, request }) => {
  const tok = `일정${Date.now()}`;
  const app = await newApp(request, `${tok} 회사`);
  await page.goto(`/track/${app.id}`);
  const props = page.locator("dl.props");
  await pickDate(page, props.getByRole("button", { name: "Edit Deadline", exact: true }), "Deadline", plus(5));
  await typeInto(page, props.getByRole("button", { name: "Edit Next Step", exact: true }), "Next Step", "1차 면접");
  await pickDate(page, props.getByRole("button", { name: "Edit Next Step Date", exact: true }), "Next Step Date", plus(2));
  await expect(props).toContainText("1차 면접");
  await expect.poll(async () => (await (await request.get(`${API}/track/applications/${app.id}`)).json()).next_step_on).toBe(plus(2));

  await page.goto("/track");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox").fill(tok);
  const row = page.getByRole("row").filter({ hasText: `${tok} 회사` });
  await expect(row.locator(".chip.due")).toHaveText(/^D-2/);

  await page.goto(`/track/${app.id}`);
  for (const name of ["Deadline", "Next Step Date"]) {
    await props.getByRole("button", { name: `Edit ${name}`, exact: true }).click();
    await page.getByRole("dialog", { name, exact: true }).getByRole("button", { name: "Clear", exact: true }).click();
    await expect(page.getByRole("dialog", { name, exact: true })).toHaveCount(0);
  }
  await typeInto(page, props.getByRole("button", { name: "Edit Next Step", exact: true }), "Next Step", "");
  await expect.poll(async () => {
    const saved = await (await request.get(`${API}/track/applications/${app.id}`)).json();
    return [saved.deadline, saved.next_step, saved.next_step_on];
  }).toEqual([null, null, null]);
  await expect(props.getByRole("button", { name: "Edit Deadline", exact: true })).toHaveText("Empty");
});

test("sorting by Due puts the nearest date first", async ({ page, request }) => {
  const tok = `정렬${Date.now()}`;
  await newApp(request, `${tok} 늦음`, { deadline: plus(9) });
  await newApp(request, `${tok} 곧`, { deadline: plus(1) });
  await newApp(request, `${tok} 없음`);
  await page.goto("/track");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox").fill(tok);
  const companies = page.locator("tbody tr td:first-child .row-title");
  await expect(companies).toHaveText([`${tok} 없음`, `${tok} 곧`, `${tok} 늦음`]);
  await page.getByRole("columnheader", { name: "Due" }).getByRole("button").click();
  await page.getByRole("menuitemcheckbox", { name: "Sort Ascending", exact: true }).click();
  await expect(companies).toHaveText([`${tok} 곧`, `${tok} 늦음`, `${tok} 없음`]);
  await expect(page.getByRole("row").filter({ hasText: `${tok} 곧` }).locator(".chip.due")).toHaveText(/^D-1/);
});
