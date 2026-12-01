import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('browser checks run as two jobs, and every command has its own time limit', () => {
  const yml = read('.github/workflows/checks.yml');
  const job = (name: string) => { const from = yml.indexOf(`\n  ${name}:`); const next = yml.slice(from + 1).search(/\n {2}[a-z]+:\n/); return yml.slice(from, next < 0 ? undefined : from + 1 + next); };
  const catalog = job('catalog'), screens = job('screens');
  assert.match(catalog, /test:catalog:ci/); assert.match(catalog, /test:signature:e2e/);
  assert.doesNotMatch(catalog, /test:lesson-ideas|test:journeys/);
  for (const name of ['test:mobile:ci', 'test:records:e2e', 'test:lesson-ideas', 'test:journeys', 'test:records:account']) assert.match(screens, new RegExp(name), name);
  const commands = [...yml.matchAll(/^ +(.*npm run test:[\w:-]+.*)$/gm)].map(m => m[1]);
  assert.equal(commands.length, 7);
  for (const c of commands) assert.match(c, /^timeout --foreground \d+m npm run test:/, c);
  // 작업 제한이 '설치 제한 + 빌드 여유 + 명령 제한 합'보다 길어야, 멈췄을 때 작업 전체가 아니라 그 명령이 이름과 함께 실패한다.
  const minutes = (text: string) => [...text.matchAll(/timeout --foreground (\d+)m/g)].reduce((a, m) => a + Number(m[1]), 0);
  const limit = (text: string) => Number(text.match(/\n {4}timeout-minutes: (\d+)/)![1]);
  const install = (text: string) => Number(text.match(/Install browser\n\s+run: npx playwright install --with-deps chromium\n\s+timeout-minutes: (\d+)/)![1]);
  for (const [name, text] of [['catalog', catalog], ['screens', screens]] as const) assert.ok(install(text) + 3 + minutes(text) <= limit(text), `${name}: ${install(text)} + 3 + ${minutes(text)} <= ${limit(text)}`);
});

test('the week plan prints as one clean sheet; the term print leaves out the reset button', () => {
  const week = read('src/presentation/WeekPlanPage.tsx');
  assert.match(week, /data-week-print>🖨 인쇄하기/);
  assert.match(week, /data-week-print-meta><b>\{className\} 체육 \{plan\.lessons\.length\}차시 계획<\/b>/);
  const css = read('src/presentation/WeekPlanPage.css');
  const print = css.slice(css.indexOf('@media print{'));
  for (const hidden of ['header', '.today-quick', '.today-row', '.offline-ready', '.week-series-pick', '.week-open']) assert.ok(print.includes(`.week-page ${hidden}`), hidden);
  assert.match(print, /\.week-series:not\(:has\(\.week-list\)\)\{display:none\}/, 'an unopened series section is not printed');
  assert.match(css, /\.week-print-meta\{display:none\}/);
  assert.match(read('src/presentation/ClassProgressPage.css'), /@media print\{[^}]*\.class-progress \.cp-reset/);
});
