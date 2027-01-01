import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMPTY_SOLO_LOG, finishCourse, nextLevel, nextLevelLine, parseSoloLog, stampCard, localDay } from '../src/domain/soloStamps';
import { SOLO_MISSIONS, courseMission, dailyMission, followUpPath, isSoloMission, levelHow } from '../src/domain/soloCourse';
import { PHONE_PLAY_BY_ID } from '../src/domain/phonePlayCatalog';
import { isUnderstandingActivity } from '../src/domain/activityShelves';
import { buildTermSummary, sampleTermData } from '../src/domain/termSummary';
import { parseHubSituation } from '../src/domain/quickSituations';
import { MORE_LINKS } from '../src/domain/moreLinks';
import { createElement } from 'react';
import { HOME_VARIANTS, homeNodes, linksOf, nodesOf, renderPage, shownIn } from './home-for-test';

const read = (p: string) => readFileSync(p, 'utf8');

test('missions are gear-free solo plays that fit in a small space, never talk-only ones', () => {
  assert.ok(SOLO_MISSIONS.length >= 20);
  for (const p of SOLO_MISSIONS) {
    assert.equal(p.players, '혼자');
    assert.notEqual(p.space, '넓은 공간');
    assert.equal(isUnderstandingActivity(p.id), false, p.id);
    assert.ok(p.easy && p.hard && p.rule3.length === 3, p.id);
  }
});

test('the same day gives the same mission; a lesson QR continues the lesson or a similar solo play', () => {
  assert.equal(dailyMission('2026-12-02').id, dailyMission('2026-12-02').id);
  const days = new Set(Array.from({ length: 14 }, (_, i) => dailyMission(`2026-12-${String(i + 1).padStart(2, '0')}`).id));
  assert.ok(days.size >= 5, 'missions change over two weeks');
  const solo = SOLO_MISSIONS[3].id;
  assert.deepEqual(courseMission('2026-12-02', `sig-boss-raid,${solo}`), { play: PHONE_PLAY_BY_ID.get(solo), from: 'same' });
  const teamPlay = [...PHONE_PLAY_BY_ID.values()].find(p => p.players === '모둠' && SOLO_MISSIONS.some(m => m.category === p.category))!;
  const similar = courseMission('2026-12-02', teamPlay.id);
  assert.equal(similar.from, 'similar');
  assert.equal(similar.play.category, teamPlay.category);
  assert.ok(isSoloMission(similar.play.id));
  assert.equal(courseMission('2026-12-02', 'sig-boss-raid').from, null, 'a team game with no solo match falls back to the daily mission');
  assert.equal(courseMission('2026-12-02', '<script>').play.id, dailyMission('2026-12-02').id);
  assert.equal(followUpPath(['phone-play-001', undefined, 'phone-play-001', 'sig-boss-raid']), '/solo/today?from=phone-play-001%2Csig-boss-raid');
  assert.equal(followUpPath([]), '/solo/today');
});

test('level follows the feeling one step at a time and picks the play’s own easy/hard way', () => {
  assert.equal(nextLevel('basic', 'easy'), 'hard');
  assert.equal(nextLevel('basic', 'hard'), 'easy');
  assert.equal(nextLevel('hard', 'easy'), 'hard');
  assert.equal(nextLevel('easy', 'hard'), 'easy');
  assert.equal(nextLevel('easy', 'ok'), 'easy');
  const p = SOLO_MISSIONS[0];
  assert.equal(levelHow(p, 'easy'), p.easy);
  assert.equal(levelHow(p, 'hard'), p.hard);
  assert.equal(levelHow(p, 'basic'), p.rule3[1]);
  assert.match(nextLevelLine('basic', 'hard'), /어렵게/);
  assert.match(nextLevelLine('basic', 'easy'), /쉽게/);
  assert.match(nextLevelLine('basic', 'basic'), /같은 방법/);
});

test('one stamp a day, a badge every 7, gaps are fine, and bad stored data is ignored', () => {
  let log = EMPTY_SOLO_LOG;
  log = finishCourse(log, '2026-12-01', 'easy');
  assert.deepEqual(log, { days: ['2026-12-01'], feels: { '2026-12-01': 'easy' }, level: 'hard' });
  const again = finishCourse(log, '2026-12-01', 'hard');
  assert.deepEqual(again, log, 'doing the course twice in a day gives no second stamp or level change');
  for (const d of ['03', '04', '08', '09', '15', '20']) log = finishCourse(log, `2026-12-${d}`, 'ok');
  assert.deepEqual(stampCard(log), { filled: 7, badges: 1, card: 1, days: log.days });
  log = finishCourse(log, '2026-12-21', 'ok');
  assert.deepEqual(stampCard(log), { filled: 1, badges: 1, card: 2, days: ['2026-12-21'] });
  assert.deepEqual(stampCard(EMPTY_SOLO_LOG), { filled: 0, badges: 0, card: 1, days: [] });
  assert.deepEqual(parseSoloLog({ days: ['2026-12-02', 'x', '2026-12-01', '2026-12-02'], feels: { '2026-12-01': 'ok', bad: 'ok', '2026-12-02': 'meh' }, level: 'super' }),
    { days: ['2026-12-01', '2026-12-02'], feels: { '2026-12-01': 'ok' }, level: 'basic' });
  assert.deepEqual(parseSoloLog('x'), EMPTY_SOLO_LOG);
  assert.match(localDay(Date.UTC(2026, 11, 2, 3)), /^2026-12-0[12]$/);
});

test('the sample term sheet is fixed, labelled as a sample, and never printed or exported', () => {
  const a = sampleTermData(), b = sampleTermData();
  assert.deepEqual(a, b);
  const s = buildTermSummary(a.progress, a.stamps, () => '운동');
  assert.ok(s.plays >= 15 && s.loved.length >= 2 && s.stamps >= 5);
  const tab = read('src/presentation/components/TermSummaryTab.tsx');
  assert.match(tab, /params\.get\('sample'\)==='1'/);
  assert.match(tab, /예시 화면이에요\./);
  assert.match(tab, /\{!sample&&<div className="cp-share">/, 'no print or export for the sample');
  assert.match(tab, /data-term-sample-open/, 'an empty sheet offers the sample');
});

test('students without a password reach the course from the student door in one more tap; the solo list starts with it', async () => {
  // round 176: 처음 화면의 '혼자 5분 코스' 줄은 없앴다. 학생 단추를 누르면 비밀번호 칸 아래에 바로 보인다(접힌 칸 안이 아니다).
  const home = await homeNodes();
  for (const variant of HOME_VARIANTS) assert.deepEqual(shownIn(home, variant).filter(n => n.attrs['data-home-door'] === 'student').map(n => n.attrs.href), ['/lobby'], variant);
  const { Lobby } = await import('../src/presentation/Lobby');
  const solo = nodesOf(await renderPage(createElement(Lobby), '/lobby')).filter(n => 'data-lobby-solo' in n.attrs);
  assert.deepEqual(solo.map(n => [n.attrs.href, n.text]), [['/solo/today', '비밀번호가 없어요 · 혼자 5분 코스']]);
  assert.ok(!solo[0].parents.some(p => p.tag === 'details'));
  // 혼자 하기의 '더 많은 놀이'(round 196부터 /solo/more)는 5분 코스로 시작하고, 선생님의 활동 찾기에는 나오지 않는다.
  const { ActivityLibrary } = await import('../src/presentation/ActivityLibrary');
  const entries = async (path: string, solo: boolean) => { const page = nodesOf(await renderPage(createElement(ActivityLibrary, { solo }), path)); return { at: page.findIndex(n => n.attrs.href === '/solo/today'), search: page.findIndex(n => n.attrs.type === 'search') }; };
  const list = await entries('/solo/more', true);
  assert.ok(list.at >= 0 && list.at < list.search);
  assert.equal((await entries('/hub', false)).at, -1);
  assert.match(read('src/App.tsx'), /<Route path="\/solo\/today" element=\{<SoloToday \/>\} \/>/);
  assert.match(read('vite.config.ts'), /\|PoolPrepPage\|SoloToday\|/, 'the course works offline after one visit');
  assert.match(read('src/presentation/GamePlayPage.tsx'), /\/\^\\\/\(solo\(\?:\\\/\(\?:today\|more\|friends\|kind\\\/\[a-z\]\+\)\)\?\|hub\|today\)/, 'the mission returns to the course');
});

test('solo cards say 혼자 and what to bring, with gear-free ones first', () => {
  const lib = read('src/presentation/ActivityLibrary.tsx');
  assert.match(lib, /\{solo\?<><span data-solo-who>/);
  assert.match(lib, /\{soloGear\(g\)\?\?'준비물 없음'\}/);
  assert.match(lib, /solo \? \[\.\.\.matchedRaw\]\.sort\(\(a,b\)=>Number\(!!soloGear\(a\)\)-Number\(!!soloGear\(b\)\)\)/);
});

test('teachers see what the app takes over, three moments to use it, hard-day buttons and a lesson-end QR', async () => {
  // round 176: 앱이 맡는 일(신호·타이머·교대·모둠)은 모두 수업 도구에 모여 있다. round 178: 학기 정리는 우리 반 기록 안의 탭이고, 우리 반 기록은 머리글 '더보기' 목록에 있다.
  const { ClassTools } = await import('../src/presentation/ClassTools');
  const tools = linksOf(nodesOf(await renderPage(createElement(ClassTools), '/tools')));
  for (const to of ['/play/sig-signal-captain', '/tools?tool=timer', '/tools?tool=role-swap', '/tools?tool=groups']) assert.ok(tools.includes(to), to);
  assert.ok(MORE_LINKS.some(l => l.to === '/class-progress'));
  const { ClassProgressPage } = await import('../src/presentation/ClassProgressPage');
  const term = nodesOf(await renderPage(createElement(ClassProgressPage), '/class-progress')).filter(n => 'data-tab-term' in n.attrs);
  assert.deepEqual(term.map(n => [n.tag, n.text]), [['button', '📄 학기 정리']]);
  // 곤란한 날 단추(비·준비물 없음·5분)는 활동 찾기의 상황 단추가 맡고, 누르면 그 상황의 활동이 모두 나온다.
  const { ActivityLibrary } = await import('../src/presentation/ActivityLibrary');
  const picks = nodesOf(await renderPage(createElement(ActivityLibrary), '/hub')).filter(n => 'data-quick-situation' in n.attrs);
  for (const id of ['rain', 'noprep', 'five']) { assert.ok(picks.some(n => n.tag === 'button' && n.attrs['data-quick-situation'] === id), id); assert.equal(parseHubSituation(id), id, '주소로도 연다'); }
  // 세 순간은 1분 안내(/guide)로 옮겼다.
  const { TeacherGuidePage } = await import('../src/presentation/TeacherGuidePage');
  const guide = nodesOf(await renderPage(createElement(TeacherGuidePage), '/guide'));
  assert.equal(guide.filter(n => 'data-guide-moments' in n.attrs).length, 1);
  assert.equal(guide.filter(n => 'data-moment' in n.attrs).length, 3);
  assert.deepEqual(guide.filter(n => 'data-guide-term-sample' in n.attrs).map(n => n.attrs.href), ['/class-progress?tab=term&sample=1']);
  const today = read('src/presentation/TodayLesson.tsx');
  assert.match(today, /<FollowUpQr stageIds=\{run\.plan\.stages\.map/);
  const qr = read('src/presentation/components/FollowUpQr.tsx');
  assert.match(qr, /followUpPath\(stageIds\)/);
  assert.doesNotMatch(qr, /currentClassId|classId|studentName/, 'the QR carries activity ids only');
});
