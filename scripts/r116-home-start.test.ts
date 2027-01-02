// r116: 처음 화면과 수업 시작. round 176에 '수업 방식 고르기' 화면(/start-lesson)을 없애고,
// 처음 화면에서 바로 오늘 수업으로 들어가게 바꿨다. 여기서는 그 길이 끊기지 않았는지 본다(처음 화면의 개수는 r176-first-screen).
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { appRoutes, homeNodes, linksOf, nodesOf, openPart, renderPage, shownIn, type HtmlNode } from './home-for-test';
import { errorId } from '../src/domain/errorCounts';
import { screenNameFor } from '../src/domain/glossary';
import { routeTitle } from '../src/domain/routeTitles';
import { NEW_LESSON_PATH } from '../src/domain/todayGrades';

const read = (path: string) => readFileSync(path, 'utf8');
const sources = (readdirSync('src', { recursive: true }) as string[]).filter(f => /\.tsx?$/.test(f)).map(f => `src/${f}`);

test('수업 시작: 방식을 묻지 않고 바로 오늘 수업으로. 예전 주소와 이 기기에 남은 예전 설정도 문제없다', async () => {
  // round 179: 처음 화면의 입구 '수업 시작' 하나가 어느 폭에서나 오늘 수업의 새 계획을 연다(학년은 거기서 고른다).
  const home = await homeNodes();
  const starts = (v: 'wide' | 'narrow') => linksOf(shownIn(home, v)).filter(to => /^\/today(\?|$)/.test(to));
  for (const v of ['wide', 'narrow'] as const) assert.deepEqual(starts(v), [NEW_LESSON_PATH], v);
  // 즐겨찾기해 둔 예전 주소(/start-lesson, /start-lesson?choose=1)는 오늘 수업으로 이어진다.
  assert.equal(appRoutes().find(r => r.path === '/start-lesson')?.element, '<MovedTo to="/today"/>');
  // 없앤 화면과 그 화면만 쓰던 파일은 남아 있지 않고, 앱 안에서 예전 주소로 보내는 곳도 없다.
  for (const gone of ['src/presentation/StartLesson.tsx', 'src/presentation/components/LessonMethodLink.tsx', 'src/application/lessonStartPrefs.ts']) assert.equal(existsSync(gone), false, gone);
  for (const file of sources) assert.doesNotMatch(read(file), /to[=:]\s*\{?["'`]\/start-lesson|navigate\(["'`]\/start-lesson|\bStartLesson\b|LessonMethodLink|lessonStartPrefs|lesson_method/, file);
  // 예전에 기억해 둔 방식(physical_lesson_method_v1)은 이제 아무 일도 하지 않고, '기기 정보 지우기'가 함께 지운다(physical_ 로 시작).
  assert.match(read('src/application/browserStorage.ts'), /\^\(physical_\|/);
});

test('TV 한 대 수업과 모둠 폰 수업은 서로 한 번에 오간다', async () => {
  const { TodayLesson } = await import('../src/presentation/TodayLesson');
  const { ClassroomSetup } = await import('../src/presentation/GuidedClassroom');
  const today = nodesOf(await renderPage(createElement(TodayLesson), '/today')), setup = nodesOf(await renderPage(createElement(ClassroomSetup), '/teacher/setup'));
  const link = (nodes: typeof today, attr: string) => nodes.filter(n => attr in n.attrs).map(n => [n.tag, n.attrs.href, n.text]);
  assert.deepEqual(link(today, 'data-today-room'), [['a', '/teacher/setup', '📱 모둠 폰으로 하기']]);
  assert.ok(!today.find(n => 'data-today-room' in n.attrs)!.parents.some(p => p.tag === 'details'), "접힌 '바꾸기' 안이 아니라 바로 보인다");
  // round 178: 모둠 폰 수업에서 돌아가는 길은 머리글 뒤로 가기 하나다(같은 곳으로 가는 'TV 한 대로 하기'는 뺐다).
  const back = (page: HtmlNode[]) => page.filter(n => n.classes.includes('icon-toolbar-action') && n.tag === 'a')[0];
  assert.deepEqual([back(setup).attrs.href, back(setup).text], ['/today', '오늘 수업']);
  assert.equal(linksOf(setup).filter(to => to === '/today').length, 1);
  // '오늘 수업'에서 왔으면 보던 계획(학년·계획표의 차시)의 주소로 돌아간다. 오늘 수업이 아닌 주소는 따르지 않는다.
  for (const [from, to] of [['/today?lesson=2&seed=7', '/today?lesson=2&seed=7'], ['/hub', '/today']]) {
    const page = await (await openPart('src/presentation/GuidedClassroom.tsx', 'ClassroomSetup', { path: '/teacher/setup', state: { from } })).page();
    assert.equal(back(page).attrs.href.replaceAll('&amp;', '&'), to);
  }
  // 처음 화면 아래에 있던 '선생님 로그인 · 내 수업'은 모둠 폰 수업 맨 아래 '수업방 관리'에 있다.
  assert.deepEqual(setup.filter(n => n.attrs.href === '/teacher/manage').map(n => n.text), ['내 수업 정리']);
});

test('처음 화면 단추: 공용 색만 쓰고, 멀리서도 읽히는 크기에 손가락으로 누르기 쉬운 높이', () => {
  const css = read('src/presentation/HomeDoors.css');
  // 공용 토큰 이름을 쓰되 여기서 다시 정하지는 않는다. 14px보다 작은 글씨는 없다.
  assert.match(css, /\.home-door--lesson\{[^}]*background:var\(--ui-action\);color:var\(--ui-on-action\)/);
  for (const file of ['src/presentation/HomeDoors.css', 'src/presentation/EntryCards.css']) {
    assert.doesNotMatch(read(file), /(^|[;{\s])--ui-[a-z0-9-]+\s*:/m, file);
    assert.doesNotMatch(read(file), /font-size:(?:[0-9]|1[0-3])px/, file);
  }
  const heights = [...css.matchAll(/\.home-door[^{}]*\{[^{}]*min-height:(?:clamp\()?(\d+)px/g)].map(m => Number(m[1]));
  assert.ok(heights.length >= 2);
  assert.ok(heights.every(h => h >= 56), `단추 높이: ${heights}`);
  // 아래쪽 칸의 단추와 글자 링크도 손가락으로 누르기 쉽다.
  const small = [...css.matchAll(/\.(home-tile|home-chip|home-more|intro-video-link)\{[^{}]*min-height:(\d+)px/g)];
  assert.deepEqual([...new Set(small.map(m => m[1]))].sort(), ['home-chip', 'home-more', 'home-tile', 'intro-video-link']);
  assert.ok(small.every(m => Number(m[2]) >= 44), `${small.map(m => m[0].slice(0, 40))}`);
  // 어디에 초점이 있는지 테두리로 보인다.
  assert.match(css, /:is\(\.home-door,\.home-picture,\.home-tile,\.home-chip,\.home-more,\.intro-video-link\):focus-visible\{outline:4px solid var\(--ui-signal\)/);
});

test("없앤 화면에 있던 '다른 준비 방법'은 머리글 '더보기'에, '하던 수업 이어가기'는 모둠 폰 수업에 있다", async () => {
  // round 178: 가운데 화면(/teacher)도 없앴다. 주소는 모둠 폰 수업으로 이어지고, 그 화면에만 있던 두 곳은 '더보기' 목록에 있다(하던 수업 찾기는 r178-room이 그려서 본다).
  assert.equal(appRoutes().find(r => r.path === '/teacher')?.element, '<MovedTo to="/teacher/setup"/>');
  const { MORE_LINKS } = await import('../src/domain/moreLinks');
  for (const to of ['/lessons', '/teacher-ai']) assert.equal(MORE_LINKS.filter(l => l.to === to).length, 1, to);
  // 지도안 만들기는 이용 안내의 갈래이고, 예전 링크(?tab=lesson)로도 바로 열린다.
  const { Manual } = await import('../src/presentation/Manual');
  const tab = async (path: string) => nodesOf(await renderPage(createElement(Manual), path)).filter(n => n.tag === 'button' && n.attrs['aria-pressed'] === 'true' && n.parents.some(p => p.classes.includes('manual-tabs'))).map(n => n.text);
  assert.deepEqual(await tab('/manual'), ['자세한 안내']);
  assert.deepEqual(await tab('/manual?tab=lesson'), ['수업 지도안 생성기']);
});

test('이름: 없앤 화면의 이름은 어디에도 남지 않고, 문제 알림에서는 오늘 수업으로 센다', () => {
  assert.equal(screenNameFor('/start-lesson?choose=1'), undefined);
  assert.equal(routeTitle('/start-lesson'), '땀방울 원정대');
  assert.equal(screenNameFor('/today'), '오늘 수업');
  assert.equal(errorId('crash', '/start-lesson', () => false), errorId('crash', '/today', () => false));
  // round 180: 처음 화면의 제목에는 무슨 앱인지가 붙는다. 예전 주소(/start)도 같은 화면이라 같은 제목이다.
  for (const path of ['/', '/start']) assert.equal(routeTitle(path), '초등 체육 수업 · 땀방울 원정대');
});
