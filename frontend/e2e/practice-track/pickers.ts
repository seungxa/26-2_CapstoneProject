import type { Locator, Page } from "@playwright/test";

/** Cells edit in place (ADR 0010): a button opens a searchable list or a small calendar under it.
 *  These drive them the way a person does, so specs don't depend on how the popup is built. */

/** Click the cell button, then the option in the list named `list` */
export async function pick(page: Page, trigger: Locator, list: string, option: string | RegExp) {
  await trigger.click();
  await page.getByRole("listbox", { name: list, exact: true }).getByRole("option", { name: option }).click();
}

/** Click the cell button, type the date into the calendar and press Enter */
export async function pickDate(page: Page, trigger: Locator, label: string, iso: string) {
  await trigger.click();
  const box = page.getByRole("dialog", { name: label, exact: true }).getByRole("textbox", { name: `${label} (YYYY-MM-DD)` });
  await box.fill(iso);
  await box.press("Enter");
}

/** Click the cell button, type into the floating text box and press Enter */
export async function typeInto(page: Page, trigger: Locator, name: string, text: string) {
  await trigger.click();
  const box = page.getByRole("textbox", { name, exact: true });
  await box.fill(text);
  await box.press(name === "Notes" ? "Control+Enter" : "Enter");
}

/** The Practice question list is folded under the mock interview; open it and show every row */
export async function openQuestions(page: Page) {
  const fold = page.locator("details").filter({ has: page.locator("summary", { hasText: "Practice Specific Questions" }) });
  if (!(await fold.evaluate((d) => (d as HTMLDetailsElement).open))) await page.getByText("Practice Specific Questions", { exact: true }).click();
  const all = page.getByRole("button", { name: /^Show All/ });
  if (await all.count()) await all.click();
}

/** Open the question list and the form that generates questions from an essay */
export async function openGenerate(page: Page) {
  await openQuestions(page);
  await page.getByRole("button", { name: "Generate Questions", exact: true }).click();
  return page.getByRole("group", { name: "Questions from an Essay", exact: true });
}
