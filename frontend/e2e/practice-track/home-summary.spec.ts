import { expect, test } from "@playwright/test";
import { API } from "./env";

const iso = (offset: number) => {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test("home shows upcoming deadlines, application counts and the last practice", async ({ page, request }) => {
  const company = `홈요약회사${Date.now() % 100000}`;
  await request.post(`${API}/track/applications`, { data: { company, position: "백엔드", deadline: iso(0) } });
  await request.post(`${API}/practice/sessions`, { data: { mode: "free", count: 1 } });
  await page.goto("/");
  const summary = page.getByRole("region", { name: "Your progress" });
  await expect(summary.getByRole("heading", { name: "Coming up" })).toBeVisible();
  const row = summary.getByRole("listitem").filter({ hasText: company });
  // Due today, so it is among the nearest few even when other runs left deadlines in the shared database
  await expect(row).toContainText("D-day");
  await expect(row).toContainText("Deadline");
  await expect(summary.getByRole("heading", { name: "Applications" })).toBeVisible();
  await expect(summary.getByRole("heading", { name: "Last practice" })).toBeVisible();
  // Each card is one link, like the tool cards: Coming up opens the calendar
  await summary.getByRole("link", { name: "Coming up" }).click();
  await expect(page).toHaveURL(/\/track\/calendar$/);
  // The team's four tool cards stay under the summary
  await page.goto("/");
  await expect(page.locator(".dash-tools .l-tool")).toHaveCount(4);
});
