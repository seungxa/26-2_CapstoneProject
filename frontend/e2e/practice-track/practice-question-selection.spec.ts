import { expect, test, type Page } from '@playwright/test';
import { API } from './env';
import { openQuestions } from './pickers';

const choice = (page: Page, text: string) => page.getByRole('checkbox', { name: `Select question: ${text}`, exact: true });
const startButton = (page: Page) => page.getByRole('button', { name: /^Start \(\d+\)$/ });
// Playwright's exact getByLabel also reads the option text of a wrapped <select>, so selects are found by role.
const applicationField = (page: Page) => page.getByRole('combobox', { name: 'Application', exact: true });
const questionsFold = (page: Page) => page.locator('details').filter({ has: page.locator('summary', { hasText: 'Practice Specific Questions' }) });

test('linked practice offers compatible questions and resets selection when the application changes', async ({ page, request }) => {
  const suffix = `${test.info().project.name}-${Date.now()}`;
  const applications = [];
  const linkedQuestions = [];
  for (const name of ['기준 A', '기준 B']) {
    const response = await request.post(`${API}/track/applications`, { data: { company: `${name} ${suffix}`, position: '제품 개발자' } });
    expect(response.status()).toBe(201);
    const application = await response.json();
    applications.push(application);
    const generated = await request.post(`${API}/practice/questions/generate`, { data: { application_id: application.id, count: 1 } });
    expect(generated.status()).toBe(201);
    const questions = await generated.json();
    expect(questions).toHaveLength(1);
    linkedQuestions.push(questions[0]);
  }
  const unlinked = await (await request.post(`${API}/practice/questions`, { data: { category: '직무', text: `공통 선택 ${suffix}` } })).json();
  const start = startButton(page);

  await page.goto(`/practice?application=${applications[0].id}`);
  await openQuestions(page);
  await expect(choice(page, linkedQuestions[0].text)).toBeVisible();
  await expect(choice(page, unlinked.text)).toBeVisible();
  await expect(choice(page, linkedQuestions[1].text)).toHaveCount(0);
  await choice(page, linkedQuestions[0].text).check();
  await expect(start).toHaveText('Start (1)');
  await expect(start).toBeEnabled();

  await applicationField(page).selectOption(applications[1].id);
  await openQuestions(page);
  await expect(choice(page, linkedQuestions[0].text)).toHaveCount(0);
  await expect(choice(page, linkedQuestions[1].text)).toBeVisible();
  await expect(start).toHaveText('Start (0)');
  await expect(start).toBeDisabled();
  await choice(page, linkedQuestions[1].text).check();
  await expect(start).toBeEnabled();

  await applicationField(page).selectOption('');
  await openQuestions(page);
  await expect(choice(page, linkedQuestions[0].text)).toBeVisible();
  await expect(choice(page, linkedQuestions[1].text)).toBeVisible();
  await expect(start).toBeDisabled();
  await applicationField(page).selectOption(applications[1].id);
  await choice(page, linkedQuestions[1].text).check();
  const created = page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/practice/sessions'));
  await start.click();
  const response = await created;
  expect(response.status()).toBe(201);
  const session = await response.json();
  await expect(page).toHaveURL(new RegExp(`/practice/sessions/${session.id}/run$`));
  expect(session.application_id).toBe(applications[1].id);
  expect(session.answers.map((answer: { question: { id: string } }) => answer.question.id)).toEqual([linkedQuestions[1].id]);
});

test('the shared application source cannot change while question generation is saving', async ({ page, request }) => {
  const response = await request.post(`${API}/track/applications`, { data: { company: `대기 기준 ${test.info().project.name} ${Date.now()}`, position: '제품 개발자' } });
  const application = await response.json();
  const question = await (await request.post(`${API}/practice/questions`, { data: { category: '직무', text: `동시 삭제 확인 ${test.info().project.name} ${Date.now()}` } })).json();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let entered!: () => void;
  const pending = new Promise<void>(resolve => { entered = resolve; });
  await page.route('**/practice/questions/generate', async route => {
    entered();
    await gate;
    await route.continue();
  });
  await page.goto(`/practice?application=${application.id}`);
  const source = applicationField(page);
  const row = page.locator('.qlist li').filter({ has: choice(page, question.text) });
  const remove = row.getByRole('button', { name: 'Delete', exact: true });
  const generate = page.getByRole('group', { name: 'Questions from an Essay', exact: true }).getByRole('button', { name: 'Generate Questions', exact: true });
  await expect(source).toHaveValue(application.id);
  await openQuestions(page);
  await page.getByRole('button', { name: 'Generate Questions', exact: true }).click();
  await generate.click();
  await pending;
  try {
    await expect(source).toBeDisabled();
    // Writing questions can take up to a minute on the server: the wait is said, not just a grey button
    await expect(page.getByRole('status').filter({ hasText: 'This can take up to a minute.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Writing Questions…', exact: true })).toBeDisabled();
    const deletion = page.waitForResponse(result => result.request().method() === 'DELETE' && result.url().endsWith(`/practice/questions/${question.id}`), { timeout: 750 }).catch(() => null);
    // Native click must not start a second writer while generation owns the source.
    await remove.evaluate(element => (element as HTMLButtonElement).click());
    expect(await deletion).toBeNull();
    await expect(remove).toBeDisabled();
    await expect(source).toBeDisabled();
  } finally {
    release();
  }
  await expect(generate).toHaveCount(0); // the form closes once the questions are added and selected
  await expect(page.getByRole('status').filter({ hasText: 'up to a minute' })).toHaveCount(0);
  await expect(source).toBeEnabled();
  await expect(source).toHaveValue(application.id);
  const questions = await (await request.get(`${API}/practice/questions`)).json();
  expect(questions.some((item: { id: string }) => item.id === question.id)).toBe(true);
  await expect(startButton(page)).toBeEnabled();
});

test('start screen leads with the mock interview and folds the question list', async ({ page }) => {
  await page.goto('/practice');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Practice');
  // The mock interview comes first: an application, a length and one Start button
  const mock = page.getByRole('region', { name: 'Mock Interview', exact: true });
  await expect(page.locator('h1 + section h2')).toHaveText('Mock Interview');
  await expect(applicationField(page)).toHaveValue('');
  await expect(mock.getByRole('radio', { name: /^Short/ })).toBeChecked();
  await expect(mock.getByRole('button', { name: 'Start Interview', exact: true })).toBeVisible();
  // Picking questions by hand is folded below it
  expect(await questionsFold(page).evaluate(d => (d as HTMLDetailsElement).open)).toBe(false);
  await openQuestions(page);
  await expect(startButton(page)).toHaveText('Start (0)');
  await expect(startButton(page)).toBeDisabled();
  await expect(page.locator('.qlist li').nth(1)).toBeVisible();

  // Every screen word is English; Korean interview content is marked lang="ko".
  await page.getByRole('button', { name: 'Generate Questions', exact: true }).click();
  await page.getByRole('button', { name: 'Add Question', exact: true }).click();
  const korean = await page.locator('.practice-track').evaluate(root => {
    const found: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (/[가-힣]/.test(node.textContent ?? '') && !node.parentElement?.closest('[lang="ko"]') && !node.parentElement?.closest('option')) found.push(node.textContent ?? '');
    }
    for (const element of root.querySelectorAll('[placeholder], [aria-label], [title]')) {
      for (const name of ['placeholder', 'aria-label', 'title']) {
        const value = element.getAttribute(name) ?? '';
        if (/[가-힣]/.test(value) && !(name === 'aria-label' && value.startsWith('Select question: '))) found.push(value);
      }
    }
    return found;
  });
  expect(korean).toEqual([]);
});

test('a custom question, the list filters and the interview settings all reach the request', async ({ page, request }) => {
  const app = await (await request.post(`${API}/track/applications`, { data: { company: `모의 설정 ${Date.now()}`, position: '데이터 분석' } })).json();
  // Times, length and follow-ups are chosen once in Settings (kept in this browser)
  await page.addInitScript(() => localStorage.setItem('pt-interview-prefs', JSON.stringify({ prep_sec: 15, answer_sec: 60, followups: false, length: 'full' })));
  await page.goto(`/practice?application=${app.id}`);
  await expect(applicationField(page)).toHaveValue(app.id);

  // Custom question: Add Question opens a small form, the new row shows its English category.
  const text = `직접 추가 확인 ${test.info().project.name} ${Date.now()}`;
  await openQuestions(page);
  await page.getByRole('button', { name: 'Add Question', exact: true }).click();
  const form = page.getByRole('group', { name: 'New Question', exact: true });
  await form.getByRole('combobox', { name: 'Category', exact: true }).selectOption('기업');
  await form.getByLabel('Question', { exact: true }).fill(text);
  const added = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/practice/questions'));
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  expect((await added).request().postDataJSON()).toMatchObject({ category: '기업', text });
  const row = page.locator('.qlist li').filter({ has: choice(page, text) });
  await expect(row).toContainText('Company');
  await expect(row.locator('[lang="ko"]')).toHaveText(text);

  // Search and the Category heading narrow the list.
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search questions', exact: true }).fill(text);
  await expect(page.locator('.qlist li').filter({ has: page.getByRole('checkbox', { name: /^Select question/ }) })).toHaveCount(1);
  await page.getByRole('button', { name: 'Category', exact: true }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Personality', exact: true }).click();
  await expect(choice(page, text)).toHaveCount(0);
  await page.getByRole('button', { name: 'Personality', exact: true }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Company', exact: true }).click();
  await expect(choice(page, text)).toBeVisible();

  const sent = page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/practice/sessions'));
  await expect(page.getByRole('radio', { name: /^Full/ })).toBeChecked();
  await page.getByRole('button', { name: 'Start Interview', exact: true }).click();
  expect((await sent).postDataJSON()).toMatchObject({
    mode: 'mock', count: 5, prep_sec: 15, answer_sec: 60, application_id: app.id, essay_basis: 'submitted', followups_enabled: false,
  });
  await expect(page).toHaveURL(/\/practice\/sessions\/[\w-]+\/run$/);
});

test('no horizontal scroll', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'mobile', 'checks the 390px layout');
  const app = await (await request.post(`${API}/track/applications`, { data: { company: `아주 긴 이름을 가진 합성 회사 주식회사 ${Date.now()}`, position: '데이터 플랫폼 백엔드 엔지니어(대용량 처리)' } })).json();
  await request.post(`${API}/track/applications/${app.id}/essays`, { data: { question_text: '지원 동기와 입사 후 이루고 싶은 목표를 구체적으로 적어 주세요', content: '합성 자소서 본문' } });
  await page.goto(`/practice?application=${app.id}`);
  await expect(applicationField(page)).toHaveValue(app.id);
  const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await noScroll()).toBe(true);
  await openQuestions(page);
  expect(await noScroll()).toBe(true);
  await page.getByRole('button', { name: 'Generate Questions', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Questions from an Essay', exact: true })).toBeVisible();
  expect(await noScroll()).toBe(true);
  await page.getByRole('button', { name: 'Add Question', exact: true }).click();
  await expect(page.getByRole('group', { name: 'New Question', exact: true })).toBeVisible();
  expect(await noScroll()).toBe(true);
});
