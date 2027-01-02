// r206: 활동 시작 화면을 한 차례(제목 → 규칙 세 줄 → ▶ 시작 → 나머지)로, 안내를 선생님용·학생용 둘로, 화면 제목을 단추 이름으로 맞춘 것.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement, type ComponentType } from 'react';
import { nodesOf, renderPage } from './home-for-test';
import { PREPARE_RULES } from '../src/domain/startRules';
import { AVAILABLE_GAMES } from '../src/domain/gamesData';
import { MERGED_GAMES } from '../src/domain/gameLifecycle';
import { allowsBackgroundMusic } from '../src/application/backgroundMusicRoutes';
import { showsMoreLinks } from '../src/application/audience';
import { SCREEN } from '../src/domain/glossary';
import { routeTitle } from '../src/domain/routeTitles';
import { FEATURE_SHORTCUTS } from '../src/domain/featureShortcuts';

const read = (p: string) => readFileSync(p, 'utf8');
const C = 'src/presentation/components/';
/** 시작 화면을 그리는 곳. 새 시작 화면을 만들면 여기에 적고, 규칙은 StartRules로 그린다. */
const START_SCREENS = ['low/LowPlay', 'low/AnimalInvent', 'low/LowWrongPlay', 'course/CoursePlay', 'think/ThinkPlay', 'minigames/StretchTimer', 'minigames/signature/SignaturePlay', 'minigames/expedition/ExpeditionActivity', 'minigames/common/MovementQuest', 'minigames/common/SafetyLesson', 'minigames/common/PhonePlayClass', 'minigames/common/ExpressionActivityLayout', 'minigames/common/PhysicalActivityLayout'].map(f => `${C}${f}.tsx`);

test('시작 화면의 규칙은 모두 같은 모양(StartRules)으로 그린다', () => {
  for (const file of [...START_SCREENS, 'src/presentation/GamePlayPage.tsx', 'src/presentation/flagship/FlagshipActivity.tsx']) assert.match(read(file), /<StartRules /, file);
  // 따로 그린 옛 규칙 목록이 다시 생기지 않는다.
  for (const file of START_SCREENS) assert.doesNotMatch(read(file), /<ol className="[^"]*(rule|rules)[^"]*"/, file);
});

test('놀이마다 차례가 같다: 규칙이 시작 단추보다 먼저, 안전·준비물은 시작 단추 뒤', async () => {
  const { LowPlay } = await import('../src/presentation/components/low/LowPlay'), { AnimalInvent } = await import('../src/presentation/components/low/AnimalInvent'), { LowWrongPlay } = await import('../src/presentation/components/low/LowWrongPlay');
  const { CoursePlay } = await import('../src/presentation/components/course/CoursePlay'), { ThinkPlay } = await import('../src/presentation/components/think/ThinkPlay');
  const { LOW_PLAYS } = await import('../src/domain/lowPlays');
  assert.ok([LowPlay, AnimalInvent, LowWrongPlay, CoursePlay, ThinkPlay].every(Boolean));
  const html = async (play: (typeof LOW_PLAYS)[number], page: unknown) => nodesOf(await renderPage(createElement(page as ComponentType<Record<string, unknown>>, { play, enqueueAction() {}, onExit() {} }), `/play/${play.id}`));
  for (const play of LOW_PLAYS.filter(p => !p.calm).slice(0, 8)) {
    const nodes = await html(play, LowPlay), at = (ok: (n: (typeof nodes)[number]) => boolean) => nodes.findIndex(ok);
    const title = at(n => n.tag === 'h1'), rules = at(n => 'data-start-rules' in n.attrs), start = at(n => 'data-low-start' in n.attrs), safe = at(n => n.classes.includes('low-safe'));
    assert.ok(title >= 0 && title < rules && rules < start && start < safe, `${play.id}: ${[title, rules, start, safe]}`);
    assert.equal(nodes.filter(n => n.tag === 'li' && n.parents.includes(nodes[rules])).length, play.rules.length, play.id);
  }
});

test('준비 화면을 함께 쓰는 놀이에도 세 줄 규칙이 있고, 지금 있는 활동만 적혀 있다', () => {
  const ids = Object.keys(PREPARE_RULES);
  assert.ok(ids.length >= 25);
  for (const id of ids) {
    // 다른 활동에 합쳐진 코스(?variant=)도 같은 준비 화면을 쓴다.
    assert.ok(AVAILABLE_GAMES.some(g => g.type === id) || MERGED_GAMES.some(g => g.id === id), id);
    assert.equal(PREPARE_RULES[id].length, 3, id);
    for (const line of PREPARE_RULES[id]) { assert.ok(line.length <= 40, `${id}: ${line}`); assert.match(line, /[.!?]$/, `${id}: ${line}`); }
  }
});

test('준비 화면에는 규칙 말고도 준비물·공간과 안전이 나오고, 앉아서 하는 방법을 안전이라고 부르지 않는다', async () => {
  const { GamePlayPage } = await import('../src/presentation/GamePlayPage');
  const { Route, Routes } = await import('react-router-dom');
  const page = async (path: string) => nodesOf(await renderPage(createElement(Routes, null, createElement(Route, { path: '/play/:gameType', element: createElement(GamePlayPage) })), path));
  const plain = await page('/play/exp-phone-41');
  assert.match(plain.find(n => 'data-prepare-gear' in n.attrs)?.text ?? '', /표식/);
  const merged = await page('/play/seed_sprout?variant=animal'), notes = merged.filter(n => n.classes.includes('game-prepare-note')).map(n => n.text);
  assert.ok(notes.some(t => t.startsWith('준비물·공간') && t.includes('동물 그림 카드')), notes.join('|'));
  assert.ok(notes.some(t => t.startsWith('안전') && !t.includes('앉아서 닿는')), notes.join('|'));
  assert.ok(notes.some(t => t.startsWith('쉬운 방법')), notes.join('|'));
});

test('모둠 폰 수업을 여는 차례가 선생님 안내에 있고, 학생 안내에서는 소리를 끌 수 있다', async () => {
  const { Manual } = await import('../src/presentation/Manual');
  const nodes = nodesOf(await renderPage(createElement(Manual), '/manual')), room = nodes.find(n => 'data-guide-room' in n.attrs)!;
  assert.equal(nodes.filter(n => n.tag === 'li' && n.parents.includes(room)).length, 4);
  assert.ok(nodes.some(n => n.tag === 'a' && n.attrs.href === '/teacher/setup' && n.parents.includes(room)));
  // 배경음악이 나오는 화면에는 화면·소리 단추가 있어야 한다. 학생에게 선생님 화면 목록은 보이지 않는다.
  assert.ok(allowsBackgroundMusic('/manual/student')); assert.doesNotMatch(read('src/presentation/StudentGuidePage.tsx'), /studentMode/);
  assert.equal(showsMoreLinks('/manual/student'), false);
  assert.ok(showsMoreLinks('/manual'));
});

test('처음 쓰는 사람 안내는 선생님용과 학생용 둘뿐이고, 서로 오갈 수 있다', async () => {
  for (const gone of ['DemoLesson', 'IntroLandingPage', 'TeacherGuidePage']) assert.equal(existsSync(`src/presentation/${gone}.tsx`), false, gone);
  const app = read('src/App.tsx');
  for (const [from, to] of [['/guide', '/manual'], ['/about', '/manual'], ['/demo', '/manual'], ['/try', '/manual/student']]) assert.ok(app.includes(`<Route path="${from}" element={<MovedTo to="${to}"/>} />`), from);
  const { Manual } = await import('../src/presentation/Manual'), { StudentGuidePage } = await import('../src/presentation/StudentGuidePage');
  for (const [page, path, now] of [[Manual, '/manual', 'teacher'], [StudentGuidePage, '/manual/student', 'student']] as const) {
    const tabs = nodesOf(await renderPage(createElement(page), path)).filter(n => 'data-guide-for' in n.attrs);
    assert.deepEqual(tabs.map(n => [n.attrs['data-guide-for'], n.attrs.href]), [['teacher', '/manual'], ['student', '/manual/student']], path);
    assert.deepEqual(tabs.filter(n => n.attrs['aria-current'] === 'page').map(n => n.attrs['data-guide-for']), [now], path);
  }
  const student = nodesOf(await renderPage(createElement(StudentGuidePage), '/manual/student'));
  for (const way of ['alone', 'class']) { const box = student.find(n => n.attrs['data-student-way'] === way)!; assert.equal(student.filter(n => n.tag === 'li' && n.parents.includes(box)).length, 3, way); }
  // 안내 창과 찾기에도 없어진 화면 주소가 남아 있지 않다.
  for (const s of FEATURE_SHORTCUTS) assert.doesNotMatch(s.to, /^\/(guide|about|demo|try)(\/|$|\?)/, s.id);
});

test('들어간 화면의 제목은 누른 단추의 이름과 같다', async () => {
  const pages: readonly (readonly [string, string, () => Promise<ComponentType>])[] = [
    ['/lessons', SCREEN.lessons, async () => (await import('../src/presentation/LessonRecipes')).LessonRecipes],
    ['/sports', SCREEN.sports, async () => (await import('../src/presentation/SportsClassroom')).SportsClassroom],
    ['/safety', SCREEN.safety, async () => (await import('../src/presentation/SafetyClassroom')).SafetyClassroom],
    ['/week', SCREEN.week, async () => (await import('../src/presentation/WeekPlanPage')).WeekPlanPage],
    ['/together', SCREEN.together, async () => (await import('../src/presentation/SharedScreenLesson')).SharedScreenLesson],
    ['/teacher-ai', SCREEN.teacherAi, async () => (await import('../src/presentation/TeacherStudioEntry')).TeacherStudioEntry],
    ['/more', SCREEN.more, async () => (await import('../src/presentation/MoreApps')).MoreApps],
    ['/expeditions', SCREEN.expeditions, async () => (await import('../src/presentation/flagship/FlagshipCollection')).FlagshipCollection],
    ['/lab/angle', SCREEN.angle, async () => (await import('../src/presentation/AngleLab')).AngleLab],
    ['/privacy', SCREEN.privacy, async () => (await import('../src/presentation/PrivacyPage')).PrivacyPage],
    ['/manual', SCREEN.manual, async () => (await import('../src/presentation/Manual')).Manual],
    ['/manual/student', SCREEN.studentManual, async () => (await import('../src/presentation/StudentGuidePage')).StudentGuidePage],
  ];
  for (const [path, name, load] of pages) {
    const h1 = nodesOf(await renderPage(createElement(await load()), path)).filter(n => n.tag === 'h1').map(n => n.text);
    assert.equal(h1.length, 1, path); assert.ok(h1[0].includes(name), `${path}: 단추는 '${name}', 제목은 '${h1[0]}'`);
    assert.equal(routeTitle(path), `${name} · 땀방울 원정대`, path);
  }
});
