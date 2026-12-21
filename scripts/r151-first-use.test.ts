import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SOLO_WARMUP } from '../src/domain/soloCourse';

const read = (p: string) => readFileSync(p, 'utf8');

test('오늘 수업 시작 버튼은 실제로 먼저 열리는 단계(준비운동) 이름을 말한다', () => {
  const today = read('src/presentation/TodayLesson.tsx');
  assert.match(today, /▶ 오늘 수업 시작 · \{plan\.stages\[0\]\?\.title\?\?'준비운동'\}부터<\/button>/);
  assert.doesNotMatch(today, /▶ 오늘 수업 시작 · \{plan\.stages\[1\]/);
});

test('교실 PC·TV처럼 낮은 넓은 화면에서는 처음 화면 배너를 낮춰 세 갈래 버튼이 첫 화면에 들어온다', () => {
  const css = read('src/presentation/HomeSkyBanner.css');
  assert.match(css, /@media\(min-width:901px\) and \(max-height:860px\)\{[^}]*\.entry-head\.home-sky\{min-height:190px/);
});

test('선생님 첫 화면: 로그인이 필요하다는 것을 미리 알리고, 처음 온 선생님에게는 지난 설정 단추를 숨긴다', () => {
  const home = read('src/presentation/TeacherHome.tsx');
  assert.match(home, /const signedIn = hasTeacherLogin\(\);/);
  assert.match(home, /\{signedIn\s*\?<Link className="lesson-action lesson-secondary"[^>]*to="\/teacher\/setup\?reuse=1">지난 설정으로 빠르게 준비/);
  assert.match(home, /:<p className="lesson-login-note" data-login-note>[^]*Google 로그인[^]*<Link to="\/today">TV 한 대로 바로 수업<\/Link>/);
  // 갈 곳 줄이기: 눈에 보이는 '다른 준비 방법'은 네 개, 나머지는 '더 많은 교사 도구'에 접는다.
  const aids = home.slice(home.indexOf('<nav className="lesson-aids"'), home.indexOf('</nav>', home.indexOf('<nav className="lesson-aids"')));
  assert.equal(aids.split('<Link ').length - 1, 4);
  const more = home.slice(home.indexOf('<details className="lesson-more">'));
  for (const to of ['/sports', '/tools', '/expeditions', '"/teacher/setup?package="+n']) assert.ok(more.includes(to), to);
  assert.doesNotMatch(home, /리드업/);
});

test('로그인 화면: 확인 문장은 쉬운 말로, 기술 설명(DB·소유권)은 쓰지 않는다', () => {
  assert.match(read('src/presentation/components/TeacherAccountForm.tsx'), /const CONFIRM_TEXT='저는 교사이고, 이 계정을 학생에게 주지 않아요\.';/);
  const guard = read('src/presentation/components/TeacherAuthGuard.tsx');
  assert.doesNotMatch(guard, /DB에서|소유권/);
  assert.match(guard, /<details className="teacher-auth-note"><summary>로그인하면 무엇을 할 수 있나요\?<\/summary>/);
  assert.match(guard, /<Link to="\/today">TV 한 대로 하는 수업<\/Link>/);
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

test('활동 목록: 휴대폰 카드에도 한 줄 설명이 보이고, 위쪽 버튼 줄은 옆으로 숨기지 않는다', () => {
  const css = read('src/presentation/ActivityLibrary.css');
  const phone = css.slice(css.lastIndexOf('@media(max-width:640px){'));
  assert.doesNotMatch(phone, /\.activity-oneline\{display:none\}/);
  assert.match(phone, /:not\(:has\(details\[open\]\)\) \.activity-oneline\{grid-column:1\/-1;min-height:0/);
  assert.match(phone, /\.forest-hero-actions\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:6px\}/);
  assert.match(phone, /\.quick-picks-situations\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\);gap:6px\}/);
  assert.doesNotMatch(css, /quick-picks-situations\{display:flex;flex-wrap:nowrap;overflow-x:auto/);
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
  assert.match(intro, /학생 참여하기/);
  for (const file of ['src/presentation/UnifiedHomePage.tsx', 'src/presentation/GameHub.tsx', 'src/presentation/components/AccessQrDialog.tsx']) assert.doesNotMatch(read(file), /접속 QR/, file);
  assert.match(read('src/presentation/UnifiedHomePage.tsx'), /<span>참여 QR<\/span>/);
  const device = read('src/presentation/DeviceCheck.tsx');
  assert.doesNotMatch(device, /API:|서버 연결 시험/);
  assert.match(device, /카메라로 QR 읽기: \{/);
  assert.doesNotMatch(read('src/presentation/flagship/FlagshipDeviceCheck.tsx'), /API 지원/);
  assert.doesNotMatch(read('src/presentation/LessonRecipes.tsx'), /서버 점수|수업 묶음/);
  assert.match(read('src/presentation/SportsClassroom.tsx'), /쉬운 변형 경기\(리드업 게임\)/);
  assert.doesNotMatch(read('src/domain/encyclopedia.ts'), /리드업/);
  assert.match(read('src/presentation/components/HubMoreSections.tsx'), /'수업 도구 · 체육수업 대백과 · 원리 체험 펼치기'/);
});
