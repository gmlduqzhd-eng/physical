import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMPTY_SOLO_LOG, finishCourse, nextLevel, nextLevelLine, parseSoloLog, stampCard, localDay } from '../src/domain/soloStamps';
import { SOLO_MISSIONS, courseMission, dailyMission, followUpPath, isSoloMission, levelHow } from '../src/domain/soloCourse';
import { PHONE_PLAY_BY_ID } from '../src/domain/phonePlayCatalog';
import { isUnderstandingActivity } from '../src/domain/activityShelves';
import { buildTermSummary, sampleTermData } from '../src/domain/termSummary';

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

test('students without a password reach the course in one tap; the solo list starts with it', () => {
  const home = read('src/presentation/UnifiedHomePage.tsx');
  assert.match(home, /<Link to="\/solo\/today" className="entry-alt" data-home-solo>/);
  assert.match(read('src/presentation/Lobby.tsx'), /<Link to="\/solo\/today" data-lobby-solo>/);
  assert.match(read('src/presentation/ActivityLibrary.tsx'), /\{solo&&<SoloCourseEntry\/>\}/);
  assert.match(read('src/App.tsx'), /<Route path="\/solo\/today" element=\{<SoloToday \/>\} \/>/);
  assert.match(read('vite.config.ts'), /\|PoolPrepPage\|SoloToday\|/, 'the course works offline after one visit');
  assert.match(read('src/presentation/GamePlayPage.tsx'), /\/\^\\\/\(solo\(\?:\\\/today\)\?\|hub\|today\)/, 'the mission returns to the course');
});

test('solo cards say 혼자 and what to bring, with gear-free ones first', () => {
  const lib = read('src/presentation/ActivityLibrary.tsx');
  assert.match(lib, /\{solo\?<><span data-solo-who>/);
  assert.match(lib, /\{soloGear\(g\)\?\?'준비물 없음'\}/);
  assert.match(lib, /solo \? \[\.\.\.matchedRaw\]\.sort\(\(a,b\)=>Number\(!!soloGear\(a\)\)-Number\(!!soloGear\(b\)\)\)/);
});

test('teachers see what the app takes over, three moments to use it, hard-day buttons and a lesson-end QR', () => {
  const home = read('src/presentation/UnifiedHomePage.tsx');
  assert.match(home, /data-home-why/);
  for (const to of ['/play/sig-signal-captain', '/tools?tool=timer', '/tools?tool=role-swap', '/tools?tool=groups', '/class-progress?tab=term']) assert.ok(home.includes(`to:'${to}'`), to);
  for (const id of ['rain', 'noprep', 'five']) assert.ok(home.includes(`id:'${id}'`), id);
  const start = read('src/presentation/StartLesson.tsx');
  assert.match(start, /data-start-moments/);
  assert.equal((start.match(/data-moment="/g) ?? []).length, 3);
  assert.match(start, /to="\/class-progress\?tab=term&sample=1"/);
  const today = read('src/presentation/TodayLesson.tsx');
  assert.match(today, /<FollowUpQr stageIds=\{run\.plan\.stages\.map/);
  const qr = read('src/presentation/components/FollowUpQr.tsx');
  assert.match(qr, /followUpPath\(stageIds\)/);
  assert.doesNotMatch(qr, /currentClassId|classId|studentName/, 'the QR carries activity ids only');
});
