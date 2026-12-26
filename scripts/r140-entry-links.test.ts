import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { MORE_LINKS } from '../src/domain/moreLinks';
import { HOME_VARIANTS, homeNodes, linksOf, nodesOf, renderPage, shownIn } from './home-for-test';

const read = (p: string) => readFileSync(p, 'utf8');

test('tools, sports and safety keep one way in each: tools on home, sports and safety in the header menu; sports is not repeated on the room page', async () => {
  // round 178: 활동 찾기 위쪽의 입구 줄은 없앴다. 활동 찾기는 활동만 찾고, 다른 화면은 머리글 '더보기'에 글자로만 있다.
  const { ActivityLibrary } = await import('../src/presentation/ActivityLibrary');
  const hub = linksOf(nodesOf(await renderPage(createElement(ActivityLibrary), '/hub')));
  for (const to of ['/tools', '/sports', '/safety']) assert.ok(!hub.includes(to), to);
  for (const to of ['/sports', '/safety']) assert.equal(MORE_LINKS.filter(l => l.to === to).length, 1, to);
  // round 179: 수업 도구는 처음 화면의 '이런 일은 앱이 맡아요' 칸에서 전체 목록을 연다(타이머 같은 도구는 그 아래 칸에서 바로).
  const home = await homeNodes();
  for (const variant of HOME_VARIANTS) assert.deepEqual(shownIn(home, variant).filter(n => 'data-home-tools' in n.attrs).map(n => [n.text, n.attrs.href]), [['수업 도구 →', '/tools']], variant);
  // round 178: '더 많은 교사 도구'가 있던 가운데 화면은 없앴다. 종목 교실은 머리글 '더보기' 목록에 있다.
  // 모둠 폰 수업에는 이 화면과 상관없는 링크를 다시 모으지 않는다.
  assert.equal((await import('../src/domain/moreLinks')).MORE_LINKS.filter(l => l.to === '/sports').length, 1);
  const { ClassroomSetup } = await import('../src/presentation/GuidedClassroom');
  const room = linksOf(nodesOf(await renderPage(createElement(ClassroomSetup), '/teacher/setup')));
  for (const to of ['/tools', '/sports']) assert.ok(!room.includes(to), to);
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
