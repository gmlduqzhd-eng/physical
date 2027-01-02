import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seriesStatus, seriesStatusText } from '../src/domain/sportSeries';
import { buildTermSummary, termMeta } from '../src/domain/termSummary';

const read = (p: string) => readFileSync(p, 'utf8');

test('term summary lists started sport series, on screen and in exports', () => {
  assert.deepEqual(seriesStatus({}), []);
  assert.deepEqual(seriesStatus({ 'badminton-3': [1, 2], 'teeball-3': [3] }).map(s => [s.name, s.done, s.total]), [['배드민턴 3차시', 2, 3], ['티볼 3차시', 1, 3]]);
  assert.equal(seriesStatusText({ 'volleyball-3': [1, 2, 3] }), '보자기 배구 3차시 3/3차시');
  const summary = buildTermSummary({ version: 2, plays: [], votes: [], reasons: [] } as never, [], () => undefined);
  const plain = termMeta(summary, '우리 반', id => id);
  assert.equal(plain.some(([k]) => k === '종목 연속 차시'), false, 'no line when nothing was started');
  assert.deepEqual(termMeta(summary, '우리 반', id => id, '배드민턴 3차시 2/3차시').at(-1), ['종목 연속 차시', '배드민턴 3차시 2/3차시']);
  const tab = read('src/presentation/components/TermSummaryTab.tsx');
  assert.match(tab, /data-term-series/);
  assert.match(tab, /termMeta\(summary,className,nameOf,seriesStatusText\(series\),term\?\.label\)/);
  assert.match(tab, /&&!seriesList\.length;/, 'series progress alone is worth showing');
});

test('small text on the phone activity pages and the term hint is 14px; the README describes the app', () => {
  assert.match(read('src/presentation/ClassProgressPage.css'), /\.cp-hint\{font-size:max\(\.85rem,14px\)/);
  assert.match(read('src/presentation/Readability.css'), /\.activity-library-head \.forest-hero-actions a,html\[data-design\] body \.flow\.activity-tools-scope \.chips button\{font-size:14px\}/);
  const readme = read('README.md');
  for (const word of ['모둠 이어 넘기', '종목 연속 차시', '인터넷 없이 쓰기 준비', '계정에 자동으로', 'npm run test:lesson-ideas', 'npm run test:journeys:local']) assert.ok(readme.includes(word), word);
  assert.doesNotMatch(readme, /This template provides a minimal setup/);
  const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  for (const m of readme.matchAll(/npm run ([\w:-]+)/g)) assert.ok(pkg.scripts[m[1]], `README names a real script: ${m[1]}`);
});
