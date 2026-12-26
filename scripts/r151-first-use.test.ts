import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { SOLO_WARMUP } from '../src/domain/soloCourse';
import { cssOf, isControl, nodesOf, renderPage, styleOf } from './home-for-test';

const read = (p: string) => readFileSync(p, 'utf8');

test("'▶ 수업 시작'은 본게임이 열릴 것처럼 말하지 않고, 바로 아래 순서의 첫 줄이 실제로 먼저 열리는 준비운동이다", async () => {
  // round 176: 버튼 글을 '▶ 수업 시작'으로 줄였다. 무엇부터 열리는지는 버튼 바로 아래 순서가 말한다.
  const { TodayLesson } = await import('../src/presentation/TodayLesson');
  const page = nodesOf(await renderPage(createElement(TodayLesson), '/today'));
  const starts = page.filter(n => isControl(n) && n.classes.includes('primary'));
  assert.deepEqual(starts.map(n => n.text), ['▶ 수업 시작']);
  const stages = page.filter(n => n.tag === 'li' && n.parents.at(-1)?.classes.includes('today-stages'));
  assert.equal(stages.length, 4);
  assert.match(stages[0].text, /^1 준비운동 · /);
  assert.ok(page.indexOf(starts[0]) < page.indexOf(stages[0]));
  assert.ok(!stages[0].parents.some(p => p.tag === 'details'), '순서는 접어 두지 않는다');
  // 누르면 그 첫 단계를 연다.
  const today = read('src/presentation/TodayLesson.tsx'), start = today.slice(today.indexOf(' const start=('));
  assert.match(start.slice(0, start.indexOf('\n };')), /const first=r\.plan\.stages\[0\];const path=first&&stagePath\(first,settings\.teams\);\n {2}if\(path\)navigate\(path\);/);
});

test('교실 PC·TV처럼 낮은 넓은 화면에서도 처음 화면의 배너와 단추가 모두 첫 화면에 들어온다', () => {
  // round 176: 배너와 단추 높이를 화면 높이(vh)에 맞춰 함께 줄인다. 실제로 더해서 화면보다 작은지 본다.
  const css = read('src/presentation/HomeDoors.css').split('/* 폰·세로 태블릿')[0];
  const height = (rule: RegExp, screen: number) => { const m = css.match(rule); assert.ok(m, String(rule)); const [lo, vh, hi] = m.slice(1).map(Number); return Math.min(hi, Math.max(lo, vh * screen / 100)); };
  const [, gap, top, bottom] = css.match(/main\.home-doors\{display:grid;gap:(\d+)px;padding:(\d+)px 0 (\d+)px\}/)!.map(Number);
  const HEADER = 95; // 머리글 줄의 높이(브라우저에서 잰 값)
  for (const screen of [600, 720, 768, 860, 1080]) {
    // round 179: 단추는 한 줄(입구 셋)이다. 그 아래 '오늘 해 볼 활동' 제목(44px)까지 보여 더 있다는 것을 알 수 있다.
    const all = HEADER + top + height(/\.home-sky\{[^}]*min-height:clamp\((\d+)px,(\d+)vh,(\d+)px\)/, screen) + gap
      + height(/\.home-door\{[^}]*min-height:clamp\((\d+)px,(\d+)vh,(\d+)px\)/, screen) + gap + 44 + bottom;
    assert.ok(all <= screen, `${screen}px 화면에서 ${Math.round(all)}px`);
  }
});

test('모둠 폰 수업 첫 화면: 처음 온 선생님에게는 지난 설정·내 수업이 없고, 관리 도구는 맨 아래 한 칸에 접는다', async () => {
  const { ClassroomSetup } = await import('../src/presentation/GuidedClassroom');
  const page = nodesOf(await renderPage(createElement(ClassroomSetup), '/teacher/setup'));
  assert.equal(page.filter(n => 'data-setup-again' in n.attrs || 'data-reuse' in n.attrs || 'data-my-rooms' in n.attrs).length, 0);
  const more = page.find(n => 'data-setup-more' in n.attrs)!, last = page.findLastIndex(n => 'data-game-card' in n.attrs);
  assert.ok(more.tag === 'details' && !('open' in more.attrs) && page.indexOf(more) > last, '목록 아래에 접혀 있다');
  const inside = page.filter(n => n.parents.includes(more));
  assert.deepEqual(inside.filter(n => n.tag === 'a').map(n => n.attrs.href), ['/teacher/manage', '/board', '/kiosk', '/admin']);
  assert.deepEqual(inside.filter(n => n.tag === 'button' && /꾸러미/.test(n.text)).map(n => n.text.split(' ')[0]), ['10분', '20분', '40분']);
  assert.ok(inside.some(n => n.tag === 'summary' && n.text === '새 탭·다른 기기에서 내 수업방 복구'));
  // 관리 화면으로 가는 링크는 이 칸에만 있다.
  for (const to of ['/teacher/manage', '/board', '/kiosk', '/admin']) assert.equal(page.filter(n => n.attrs.href === to).length, 1, to);
  assert.doesNotMatch(read('src/presentation/GuidedClassroom.tsx'), /리드업/);
});

test('로그인 화면: 확인 문장은 쉬운 말로, 기술 설명(DB·소유권)은 쓰지 않는다', () => {
  assert.match(read('src/presentation/components/TeacherAccountForm.tsx'), /const CONFIRM_TEXT='저는 교사이고, 이 계정을 학생에게 주지 않아요\.';/);
  const guard = read('src/presentation/components/TeacherAuthGuard.tsx');
  assert.doesNotMatch(guard, /DB에서|소유권/);
  // round 178: 로그인하면 무엇이 되는지는 접은 칸 대신 제목 아래 한 줄로, 로그인 없이 하는 길은 링크 하나로(그려서 보는 검사는 r178-room).
  assert.match(guard, /'학생 폰을 연결하고 결과를 저장하려면 Google 로그인이 필요해요\.'/);
  assert.match(guard, /<Link className="teacher-auth-today" to=\{back\}>로그인 없이 하려면 \{SCREEN\.today\}<\/Link>/);
  assert.doesNotMatch(guard, /<details/);
});

test('학생 입장: 비밀번호가 틀리면 비밀번호 칸 바로 아래에 알리고 그 칸으로 돌아간다', () => {
  const lobby = read('src/presentation/Lobby.tsx');
  assert.match(lobby, /const pinError = \/비밀번호\/\.test\(error\) \? error : '';/);
  assert.match(lobby, /pinRef\.current\?\.scrollIntoView\(\{ block: 'center' \}\);\s*pinRef\.current\?\.focus\(\{ preventScroll: true \}\);/);
  assert.match(lobby, /aria-invalid=\{pinError\?true:undefined\}/);
  // 안내는 비밀번호 칸 뒤, 번호판 앞에 온다.
  const form = lobby.slice(lobby.indexOf('className="student-pin-input"'));
  assert.ok(form.indexOf('student-pin-error') < form.indexOf('<StudentNumberPad'));
  // 아래쪽 안내 칸에는 비밀번호 안내를 두 번 띄우지 않는다.
  assert.match(lobby, /\{error&&!pinError&&<p ref=\{errorRef\}/);
  // 다시 적기 시작하면 안내를 지운다.
  assert.match(lobby, /if\(pinError\)setError\(''\);/);
  // 같은 곳으로 가는 도움말 링크(참여 방법 보기)는 아래 바닥글 하나만 남긴다.
  const help = lobby.slice(lobby.indexOf('<nav className="student-help"'), lobby.indexOf('</nav>', lobby.indexOf('<nav className="student-help"')));
  assert.doesNotMatch(help, /\/demo/);
  assert.doesNotMatch(lobby, /교사로 시작하기/);
  // 테마(forest) 규칙보다 뒤·같은 무게로 둬야 빨간 테두리가 실제로 보인다.
  assert.match(read('src/presentation/Lobby.css'), /html\[data-design=forest\] \.flow\.lesson-shell\.lesson-student input\.student-pin-input\[aria-invalid=true\],\n\.flow\.lesson-shell\.lesson-student input\.student-pin-input\[aria-invalid=true\]\{border-color:var\(--ui-danger/);
});

test('번호판: 1~30번은 칸 안 스크롤 없이 한 번에 다 보인다(26~30번 줄이 잘리지 않게)', () => {
  assert.match(read('src/presentation/components/StudentNumberPad.tsx'), /data-more=\{more \|\| undefined\}/);
  const css = read('src/presentation/components/StudentNumberPad.css');
  assert.match(css, /\.snp-grid:not\(\[data-more\]\)\{max-height:none;overflow:visible\}/);
  // 이 규칙이 휴대폰 높이 제한보다 뒤에 있어야 이긴다.
  assert.ok(css.lastIndexOf('.snp-grid:not([data-more])') > css.lastIndexOf('.snp-grid{max-height:min(46dvh'));
});

test('혼자 5분 코스: 동작 중 큰 단추는 잠깐 멈추기, 다음 단계는 작은 단추. 준비운동에는 그림이 있다', () => {
  const solo = read('src/presentation/SoloToday.tsx');
  assert.match(solo, /:running\?<><button type="button" className="primary solo-big" onClick=\{pause\} data-solo-pause>⏸ 잠깐 멈추기<\/button><button type="button" className="solo-ghost" onClick=\{onDone\} data-solo-next>그만하고 \{next\} ▶<\/button><\/>/);
  assert.match(solo, /:paused\?<><button type="button" className="primary solo-big" onClick=\{resume\} data-solo-resume>▶ 이어 하기<\/button>/);
  assert.match(solo, /const resume=\(\)=>\{unlockAudio\(\);const t=Date\.now\(\);setStartAt\(t-\(pausedAt\?\?0\)\*1000\)/);
  assert.match(solo, /\{move\.figure&&\(running\|\|paused\)&&<div className="solo-timer-figure"><MoveFigureView figure=\{move\.figure\}/);
  assert.ok(SOLO_WARMUP.every(m => m.figure), '준비운동 세 동작 모두 그림이 있다');
});

test('활동 목록: 휴대폰 카드에도 한 줄 설명이 보이고, 위쪽 버튼 줄은 옆으로 숨기지 않는다', async () => {
  const css = read('src/presentation/ActivityLibrary.css');
  const phone = css.slice(css.lastIndexOf('@media(max-width:640px){'));
  assert.doesNotMatch(phone, /\.activity-oneline\{display:none\}/);
  assert.match(phone, /:not\(:has\(details\[open\]\)\) \.activity-oneline\{grid-column:1\/-1;min-height:0/);
  // round 178: 위쪽 버튼 줄은 혼자 하기(/solo)에만 남았다. 좁으면 줄을 바꾸고 44px 이상이다.
  const { ActivityLibrary } = await import('../src/presentation/ActivityLibrary');
  const solo = nodesOf(await renderPage(createElement(ActivityLibrary, { solo: true }), '/solo')), all = cssOf('src/presentation/ActivityLibrary.tsx');
  const row = solo.find(n => n.classes.includes('forest-hero-actions'))!;
  assert.equal(styleOf(all, row, 'flex-wrap').at({ width: 360, height: 740 }), 'wrap');
  for (const a of solo.filter(n => n.tag === 'a' && n.parents.at(-1) === row)) assert.ok(parseInt(styleOf(all, a, 'min-height').at({ width: 360, height: 740 })!) >= 44, a.text);
  const picks = read('src/presentation/components/QuickPicks.css');
  assert.match(picks, /@media\(max-width:640px\)\{\s*\.quick-picks\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);gap:6px\}/);
  assert.doesNotMatch(picks, /nowrap|overflow-x/);
  assert.doesNotMatch(css, /forest-hero-actions\{flex-wrap:nowrap/);
});

test("활동 목록: 조건 없이 볼 때는 '보관함까지 보기' 안내를 겹쳐 띄우지 않고, 보관함이 무엇인지 단추에 적는다", () => {
  const lib = read('src/presentation/ActivityLibrary.tsx');
  assert.match(lib, /\{archiveMore>0&&isFiltered&&<p className="notice activity-archive-more"/);
  assert.match(lib, /<small className="activity-view-toggle-note">추천에서 빠진 활동까지 함께 봐요<\/small>/);
});

test('낯선 말 바꾸기: 접속·개설방·API·서버 점수 대신 쉬운 말', () => {
  const intro = read('src/presentation/IntroLandingPage.tsx');
  assert.doesNotMatch(intro, /개설방|접속하기|접속 QR/);
  assert.match(intro, /수업 시작하기 <ArrowRight/);
  assert.match(intro, /to="\/lobby">\s*\{SCREEN\.join\}/);
  for (const file of ['src/presentation/UnifiedHomePage.tsx', 'src/presentation/GameHub.tsx', 'src/presentation/components/AccessQrDialog.tsx']) assert.doesNotMatch(read(file), /접속 QR/, file);
  // 수업방의 '참여 QR'과 헷갈리지 않게 '앱 주소 QR'이라고 부른다(머리글 단추에는 짧게 '앱 QR').
  assert.match(read('src/presentation/UnifiedHomePage.tsx'), /title="앱 주소 QR [^"]*"[^\n]*<span>앱 QR<\/span>/);
  for (const file of ['src/presentation/UnifiedHomePage.tsx', 'src/presentation/IntroLandingPage.tsx', 'src/presentation/GameHub.tsx']) assert.doesNotMatch(read(file), /참여 QR/, file);
  const device = read('src/presentation/DeviceCheck.tsx');
  assert.doesNotMatch(device, /API:|서버 연결 시험/);
  assert.match(device, /카메라로 QR 읽기: \{/);
  assert.doesNotMatch(read('src/presentation/flagship/FlagshipDeviceCheck.tsx'), /API 지원/);
  assert.doesNotMatch(read('src/presentation/LessonRecipes.tsx'), /서버 점수|수업 묶음/);
  assert.match(read('src/presentation/SportsClassroom.tsx'), /쉬운 변형 경기\(리드업 게임\)/);
  assert.doesNotMatch(read('src/domain/encyclopedia.ts'), /리드업/);
});
