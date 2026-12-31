import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { CLASS_TOOLS, TOOL_GROUPS } from '../src/domain/classTools';
import { nodesOf, renderPage, type HtmlNode } from './home-for-test';

const read = (p: string) => readFileSync(p, 'utf8');

test('tools are grouped by use, every tool exactly once, compact on phones', () => {
  assert.deepEqual(TOOL_GROUPS.map(g => g.label), ['시간 · 기록', '모둠 활동', '뽑기 · 나누기']);
  // round 178: 자주 쓰는 시간 묶음이 맨 앞이고, 목록·다른 도구 단추·고르기 상자가 같은 차례다.
  assert.deepEqual(TOOL_GROUPS.flatMap(g => g.tools), CLASS_TOOLS.map(t => t.id));
  const tools = read('src/presentation/ClassTools.tsx');
  assert.match(tools, /data-tools-group=\{g\.id\}/);
  assert.ok(tools.indexOf('TOOL_GROUPS.map') < tools.indexOf('<OfflineReady compact/>'), 'the offline note sits below the tools');
  const css = read('src/presentation/ClassTools.css');
  assert.match(css, /@media\(max-width:640px\)\{[^]*\.tools-card \.tools-card-summary\{display:none\}/);
});

test('activity search comes first and the conditions fold on every screen', async () => {
  const { ActivityLibrary } = await import('../src/presentation/ActivityLibrary');
  // round 178: 휴대폰에서만 접던 조건을 어느 화면에서나 접어 둔다. 조건이 걸린 주소로 열어도 접혀 있다(고른 것은 칩으로 보인다).
  for (const path of ['/hub', '/hub?minutes=5&grade=' + encodeURIComponent('3~4학년군')]) {
    const page = nodesOf(await renderPage(createElement(ActivityLibrary), path));
    const at = (is: (n: HtmlNode) => boolean) => page.findIndex(is);
    assert.equal(page.filter(n => n.attrs.type === 'search').length, 1, 'one search box');
    assert.ok(at(n => n.attrs.type === 'search') < at(n => 'data-quick-situation' in n.attrs), 'search before the situation buttons');
    const fold = page.find(n => 'data-conditions' in n.attrs)!;
    assert.equal(fold.tag, 'details');
    assert.ok(!('open' in fold.attrs), path);
    assert.ok(page.filter(n => n.tag === 'select').every(n => n.parents.includes(fold)), 'every select is inside the fold');
  }
});

test('series chooser is cards; today links are buttons; tabs are green; phone header shows names', () => {
  assert.match(read('src/presentation/components/SportSeriesCard.tsx'), /className="week-series-pick"/);
  const today = read('src/presentation/TodayLesson.tsx');
  assert.match(today, /<nav className="today-shortcuts"/);
  assert.match(today, /today-guide-again/);
  const cp = read('src/presentation/ClassProgressPage.css');
  assert.match(cp, /\.cp-tabs button\[aria-current=page\]\{background:var\(--ui-action\);border-color:var\(--ui-action\);color:var\(--ui-on-action\)\}/);
  // round 178: 이 화면은 머리글 '더보기'에서 여니 '수업 도구 ·' 줄은 없고, 제목이 화면 이름이다.
  assert.match(read('src/presentation/ClassProgressPage.tsx'), /<h1 id="cp-title" className="sky-head">\{className\} 기록<\/h1>/);
  const header = read('src/presentation/components/HeaderToolbar.css');
  assert.match(header, /:not\(\.icon-toolbar-student\) :is\(\.music-trigger,\.share-trigger,\.icon-toolbar-action\)>span \{\s*position:static/);
});
