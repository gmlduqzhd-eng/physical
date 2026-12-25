import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { HOME_VARIANTS, homeNodes, linksOf, nodesOf, renderPage, shownIn } from './home-for-test';

const read = (p: string) => readFileSync(p, 'utf8');

test('tools, sports and safety have a visible way in at the top of the activity page; tools also on home, sports also under teacher tools', async () => {
  const lib = read('src/presentation/ActivityLibrary.tsx');
  assert.match(lib, /\{!solo&&<nav className="library-places"/, 'teacher page only');
  for (const [place, to] of [['tools', '/tools'], ['sports', '/sports'], ['safety', '/safety']]) assert.match(lib, new RegExp(`<Link to="${to}" data-place="${place}">`));
  assert.ok(lib.indexOf('library-places') < lib.indexOf('<ActivityPicker'), 'above the search box and the list');
  const css = read('src/presentation/ActivityLibrary.css');
  assert.match(css, /\.library-places a\{[^}]*min-height:48px/);
  // round 176: 수업 방식 고르기 화면에 있던 두 입구. 수업 도구는 처음 화면에서 바로(타이머부터), 종목 교실은 수업 준비의 '더 많은 교사 도구'에도 있다.
  const home = await homeNodes();
  for (const variant of HOME_VARIANTS) assert.deepEqual(shownIn(home, variant).filter(n => 'data-home-tools' in n.attrs).map(n => [n.text, n.attrs.href]), [['수업 도구', '/tools?tool=timer']], variant);
  const { TeacherHome } = await import('../src/presentation/TeacherHome');
  const teacher = linksOf(nodesOf(await renderPage(createElement(TeacherHome), '/teacher')));
  for (const to of ['/tools', '/sports']) assert.ok(teacher.includes(to), to);
});

test('browser checks wait for conditions, not for a fixed moment', () => {
  const ideas = read('scripts/lesson-ideas-e2e.cjs');
  assert.doesNotMatch(ideas, /closeGuide/, 'the first-time guide never opens by itself, so there is nothing to race');
  // round 176: 1분 안내는 저절로 뜨지 않는다. 그래서 검사가 미리 꺼 둘 것도 없고, 앱이 읽지 않는 옛 설정 이름을 검사가 적어 두지도 않는다.
  const today = read('src/presentation/TodayLesson.tsx');
  assert.match(today, /\{forceGuide&&<TeacherQuickGuide key=\{guideAgain\}\/>\}/);
  assert.match(today, /const forceGuide=params\.get\('guide'\)==='1'\|\|guideAgain>0;/);
  const files = (dir: string) => (readdirSync(dir, { recursive: true }) as string[]).filter(f => /\.(tsx?|cjs|mjs)$/.test(f) && !f.includes('.test.')).map(f => `${dir}/${f}`);
  assert.deepEqual(files('src').filter(f => /<TeacherQuickGuide\b/.test(read(f))), ['src/presentation/TodayLesson.tsx'], 'no other screen opens the guide dialog');
  assert.deepEqual([...files('src'), ...files('scripts')].filter(f => /['"`]physical_teacher_guide_seen/.test(read(f))), [], 'the old "guide seen" key is gone from the app and from every browser check');
  const account = read('scripts/records-account-e2e.cjs');
  assert.doesNotMatch(account, /waitForTimeout\(300\); assert\.deepEqual\(server\.summaryDays/);
  assert.match(account, /waitForResponse\(r => r\.url\(\)\.includes\('teacher_class_records'\) && r\.status\(\) === 404\)/);
  assert.match(account, /auto\.recordCalls\.slice\(readsBefore\)\.every\(c => !c\.next_payload\)/);
});
