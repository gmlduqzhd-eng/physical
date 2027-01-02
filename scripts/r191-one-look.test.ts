import assert from 'node:assert/strict';
import { globSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { nodesOf, renderPage } from './home-for-test';
import { AVAILABLE_GAMES } from '../src/domain/gamesData';
import { RECOMMENDED_COUNT } from '../src/domain/homeCards';

const read = (path: string) => readFileSync(path, 'utf8');
const ui = read('src/presentation/ui.css'), darkBlock = /html\.dark-theme \{([^}]*)\}/.exec(ui)![1];
const dark = (name: string) => new RegExp(`--ui-${name}: (#[0-9a-f]{6});`).exec(darkBlock)![1];
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex: string) => { const [r, g, b] = rgb(hex).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

test('어두운 화면의 누르는 것과 고른 것도 파랑이고, 글이 또렷하다', () => {
  for (const name of ['action', 'action-press', 'tint']) { const [r, , b] = rgb(dark(name)); assert.ok(b > r + 30, `${name}은 파랑 계열`); }
  for (const [ink, back] of [['on-action', 'action'], ['on-action', 'action-press'], ['action', 'bg'], ['action', 'paper'], ['action', 'tint'], ['ink', 'tint'], ['muted', 'tint'], ['danger', 'paper']]) assert.ok(ratio(dark(ink), dark(back)) >= 4.5, `${ink} / ${back}`);
  // 예전 이름(--forest-accent)도 같은 파랑을 쓰고, 활동 카드의 '자세히'에 따로 정한 초록이 없다.
  assert.match(read('src/presentation/ApplicationPalette.css'), /dark-theme \{[^}]*--forest-accent: var\(--ui-action\);/);
  assert.match(read('src/presentation/ActivityLibrary.css'), /html\.dark-theme [^{]*activity-card-more>summary\{color:var\(--ui-action\)\}/);
});

test('놀이 화면은 한 가지 모양: 대표 게임·수업 막대·음성 단추·반응 칸이 공통 색을 쓴다', () => {
  const fun = read('src/presentation/components/fun/fun.css');
  assert.match(fun, /\.fun-arena,\.fun-intro,\.fun-dock,\.fun-leave-backdrop\{--fun-bg:var\(--ui-bg\);[^}]*--fun-ink:var\(--ui-ink\);[^}]*--fun-primary:var\(--ui-action\)/);
  // 색을 칠한 신호 칸에서만 흰 글씨다. 칠하지 않은 칸은 밝은 바탕이라 흰 글씨가 안 보인다.
  assert.match(fun, /\.fun-signal\[data-tone\]:not\(\[data-tone=plain\]\)\{color:#fff\}/);
  assert.match(fun, /\.fun-signal-figure\{(?!color)/);
  const pieces = ['fun/fun.css', 'TvVoiceToggle.css', 'TodayLessonBar.css', 'ClassFeedbackSlot.css', 'TeacherQuickGuide.css', ...globSync('src/presentation/components/minigames/signature/modules/*.css').map(f => f.replace('src/presentation/components/', ''))];
  for (const file of pieces) assert.doesNotMatch(read(`src/presentation/components/${file}`), /background:(#0f172a|#0b1220|#1e293b|rgba\(15,23,42,\.[1-6])/, `${file}: 밝은 화면 위의 어두운 조각`);
  assert.doesNotMatch(read('src/presentation/TodayLesson.css'), /#0f172a/);
});

test('하늘 띠: 오늘 수업·주간 계획·기록·인쇄물·대표 원정·안내·확인 화면에도 있고, 종이에는 찍히지 않는다', async () => {
  for (const file of ['TodayLesson', 'WeekPlanPage', 'ClassProgressPage', 'PrintCards', 'SignatureCardsPrint', 'LessonRecipes', 'PlayExperiencePage', 'PrivacyPage', 'DeviceCheck', 'DisplayCheckPage', 'SoundCheckPage', 'SharedScreenLesson', 'SportsClassroom', 'Lobby', 'GameHub', 'TeacherStudioEntry', 'flagship/FlagshipCollection'])
    assert.match(read(`src/presentation/${file}.tsx`), /<h1 [^>]*sky-head/, file);
  // .flow가 아닌 화면은 sky-page를 붙여야 규칙이 닿는다.
  for (const file of ['PrivacyPage', 'SoundCheckPage', 'GameHub', 'TeacherStudioEntry']) assert.match(read(`src/presentation/${file}.tsx`), /<main className="[^"]*sky-page/, file);
  // 바로 아래에 시작 단추나 숫자판이 오는 화면은 낮은 띠다.
  for (const file of ['TodayLesson', 'Lobby', 'SportsClassroom']) assert.match(read(`src/presentation/${file}.tsx`), /sky-head sky-head-slim/, file);
  const css = read('src/presentation/SkyLook.css');
  assert.match(css, /\.sky-head-slim\{min-height:64px/);
  assert.match(css.slice(css.indexOf('@media print')), /\.sky-head\{min-height:0;padding:0;background:none\}/);
});

test('이용 안내(선생님용·학생용): 처음 화면과 같은 추천 활동 수를 말하고, 우리말만 쓰고, 다른 화면과 같은 머리글이다', async () => {
  const { Manual } = await import('../src/presentation/Manual'), { StudentGuidePage } = await import('../src/presentation/StudentGuidePage');
  const text = nodesOf(await renderPage(createElement(Manual), '/manual')).map(n => n.text).join(' ');
  assert.ok(text.includes(`추천 ${RECOMMENDED_COUNT}개`)); assert.ok(text.includes(`${AVAILABLE_GAMES.length}종`));
  for (const [page, path] of [[Manual, '/manual'], [StudentGuidePage, '/manual/student']] as const) {
    const nodes = nodesOf(await renderPage(createElement(page), path));
    assert.doesNotMatch(nodes.map(n => n.text).join(' '), /CURRICULUM|LIBRARY/, path);
    assert.equal(nodes.filter(n => n.classes.includes('activity-brand') && n.attrs.href === '/').length, 1, path);
  }
  const studio = read('src/presentation/TeacherStudioEntry.tsx');
  assert.doesNotMatch(studio, /GEMINI TEACHER STUDIO/); assert.match(studio, /<header><Link className="activity-brand" to="\/"/);
});

test('소개 영상: 1분 안쪽이고, 만드는 도구에 사람·AI 목소리가 없다', () => {
  const tool = read('video/make-intro.mjs'), secs = [...tool.matchAll(/\{ id: '[a-z]+', sec: (\d+)/g)].map(m => Number(m[1])), fade = Number(/FADE = ([\d.]+)/.exec(tool)![1]);
  const planned = secs.reduce((a, b) => a + b, 0) - fade * (secs.length - 1);
  assert.ok(planned > 40 && planned <= 60, `${planned}초`);
  // 실제 파일의 길이도 계획과 같다(mp4 머리글 mvhd: timescale·duration).
  for (const f of ['intro.mp4', 'intro-720.mp4']) { const b = readFileSync(`public/media/${f}`), at = b.indexOf('mvhd'); assert.equal(b[at + 4], 0); assert.ok(Math.abs(b.readUInt32BE(at + 20) / b.readUInt32BE(at + 16) - planned) < 0.5, f); }
  assert.ok(statSync('public/media/intro-720.mp4').size < 3 * 1024 * 1024);
  assert.doesNotMatch(tool, /tts|narration/i);
  // 앱의 약속: 효과를 단정하거나 심의를 말하지 않는다.
  assert.doesNotMatch(tool, /사고가 준|더 많이 움직|체력이 는|심의|완전 연계|증명/);
});
