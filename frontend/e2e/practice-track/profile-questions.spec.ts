import { expect, test } from "@playwright/test";

const archive = {
  schemaVersion: "1",
  profile: { name: "홍길동", phone: "010-0000-0000" },
  experience: [{ company: `프로필회사${Date.now() % 100000}`, role: "서버 개발 인턴" }],
  activity: [{ title: "교내 해커톤", description: "팀장으로 일정을 맡음" }],
};

test("generates questions from the team Profile and never sends personal details", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/rest/v1/profiles**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ archive }) }));
  await page.goto("/practice");
  await page.getByText("Generate Questions from an Essay", { exact: true }).click();
  const generate = page.locator("details").filter({ has: page.getByText("Generate Questions from an Essay", { exact: true }) });
  await expect(generate.getByRole("checkbox", { name: "Also ask about my Profile (2 items)" })).toBeChecked();
  await generate.getByRole("textbox", { name: "Role" }).fill("백엔드 개발자");
  await generate.getByRole("spinbutton").fill("3");
  const sent = page.waitForRequest((r) => r.url().endsWith("/practice/questions/generate") && r.method() === "POST");
  await generate.getByRole("button", { name: "Generate Questions", exact: true }).click();
  const body = (await sent).postDataJSON();
  expect(body.profile_items).toEqual([
    { kind: "experience", title: archive.experience[0].company, role: "서버 개발 인턴" },
    { kind: "activity", title: "교내 해커톤", detail: "팀장으로 일정을 맡음" },
  ]);
  expect(JSON.stringify(body)).not.toMatch(/홍길동|010-0000/);
  await expect(page.getByText(`${archive.experience[0].company}에서 서버 개발 인턴으로`, { exact: false }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("without a readable Profile the option stays hidden", async ({ page }) => {
  await page.route("**/rest/v1/profiles**", (route) => route.fulfill({ status: 500, body: "{}" }));
  await page.goto("/practice");
  await page.getByText("Generate Questions from an Essay", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /Also ask about my Profile/ })).toHaveCount(0);
});
