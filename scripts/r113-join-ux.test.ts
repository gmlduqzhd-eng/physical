import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { takenNumberNotice, validateStudentIdentity } from '../src/application/studentIdentity';
import { cssOf, homeNodes, styleOf, visibleIn, type HtmlNode } from './home-for-test';

const read = (path: string) => readFileSync(path, 'utf8');

test('이미 있는 번호 안내는 짧고, 이어가기 단추가 있을 때만 그 단추를 말한다', () => {
  const plain = takenNumberNotice(12, false);
  assert.match(plain, /^12번은 벌써 누가 들어왔어요\./);
  assert.doesNotMatch(plain, /이전 수업 이어가기/);
  assert.ok(plain.length <= 45, plain);
  assert.match(takenNumberNotice(3, true), /이전 수업 이어가기/);
});

test('번호판: 안내는 번호판 바로 위에, 막힌 칸 글씨는 14px 이상이고 줄바꿈하지 않는다', () => {
  const pad = read('src/presentation/components/StudentNumberPad.tsx');
  const css = read('src/presentation/components/StudentNumberPad.css');
  assert.match(pad, /className="snp-notice" role="alert"/);
  assert.ok(pad.indexOf('snp-notice') < pad.indexOf('snp-grid'), 'notice sits above the grid');
  assert.match(pad, /rootRef\.current\?\.scrollIntoView\(\{ block: 'start' \}\)/);
  assert.match(css, /\.snp \.snp-num small\{font-size:14px;[^}]*white-space:nowrap/);
  // '더 보기'는 사라지지 않고 펼치기·접기로 남아 포커스를 잃지 않는다.
  assert.match(pad, /aria-expanded=\{more\}/);
  assert.doesNotMatch(pad, /\{!more && <button/);
  // 입장 버튼은 화면 아래에 붙는다.
  assert.match(css, /\.snp-submit\{position:sticky;/);
  for (const page of ['src/presentation/Lobby.tsx', 'src/presentation/QuickJoin.tsx']) assert.match(read(page), /snp-submit/, page);
});

test("별명 칸은 'N번'으로 시작하는 별명을 지우지 않고, 'N번'만이면 제출할 때 자동 별명이 된다", () => {
  const pad = read('src/presentation/components/StudentNumberPad.tsx');
  assert.match(pad, /value=\{draft\}/);
  assert.doesNotMatch(pad, /value=\{custom \? nickname : ''\}/);
  assert.equal(validateStudentIdentity('7', '1번타자').nickname, '1번타자');
  assert.equal(validateStudentIdentity('7', '1번').nickname, '7번');
});

test('PIN을 바꾸면 다른 수업에서 막힌 번호 표시를 지운다(청백 배틀 입장 포함)', () => {
  const quick = read('src/presentation/components/QuickPinClassroom.tsx');
  assert.match(quick, /setTaken\(new Set\(\)\); setPadNotice\(''\);\s*setInputPin/);
  assert.match(read('src/presentation/Lobby.tsx'), /setTaken\(new Set\(\)\);setPadNotice\(''\);/);
});

test("'코드로 참여해요'를 누르면 PIN 칸으로 내려가고, QR 입장 안내는 단추에 적힌 이름('들어가기')으로 부른다", () => {
  const lobby = read('src/presentation/Lobby.tsx');
  assert.match(lobby, /codeFormRef\.current\?\.scrollIntoView/);
  // 안내는 번호판 제목('내 번호를 눌러요') 하나로 줄였다(r178). 단추 이름은 그대로 '들어가기'다.
  assert.match(read('src/presentation/QuickJoin.tsx'), /<StudentNumberPad [^]*:'들어가기'\}<\/button>/);
  assert.doesNotMatch(read('src/presentation/QuickJoin.tsx'), /(?:입장|들어가기) 단추|입장 버튼/);
});

test('폰 첫 화면·대표 게임 시작 화면·뒤로 단추·시범 버튼', async () => {
  // round 200: 폰의 그림은 글 옆에 있어 입구 셋을 화면 밖으로 밀어내지 않는다(정말 들어오는지는 mobile-layout-smoke가 잰다). 눕힌 폰에는 그림이 없다.
  // 입구 셋은 모두 84px 이상이라 손가락으로 누르기 쉽다.
  const home = await homeNodes(), css = cssOf('src/presentation/UnifiedHomePage.tsx'), view = visibleIn(css, home);
  const door = (n: HtmlNode) => n.classes.includes('home-door');
  // 세운 폰 세 가지와 옆으로 눕힌 폰.
  for (const [width, height] of [[360, 640], [390, 844], [320, 568], [915, 412]]) {
    const seen = view.at({ width, height }), at = (n: HtmlNode) => styleOf(css, n, 'min-height').at({ width, height });
    assert.equal(seen.some(n => n.classes.includes('home-sky-art')), height > 500, `${width}x${height}: 그림`);
    assert.deepEqual(seen.filter(door).map(at), height > 500 ? ['108px', '118px', '118px'] : Array(3).fill('84px'), `${width}x${height}: 입구 셋`);
    assert.deepEqual(seen.filter(door).map(n => n.attrs.href), ['/solo', '/today?new=1', '/lobby'], `${width}x${height}: 혼자 해보기 · 수업 시작 · 학생 들어가기`);
  }
  const fun = read('src/presentation/components/fun/fun.css');
  assert.match(fun, /body:not\(:has\(#fun-dock-host \.fun-dock\)\) \.fun-intro\{margin-top:10px\}/);
  assert.match(read('src/presentation/GamePlayPage.css'), /\.game-tools-layout:has\(\.gameplay-toolbar\) \.game-utilities-bar \.icon-toolbar-action:is\(\[title="활동 목록으로"\],\[title="코스로 돌아가기"\],\[title="오늘 수업으로"\]\)\{display:none!important\}/);
  // round 203: 수업방의 학생 화면은 위쪽 줄에 뒤로 가기뿐이라, 놀이 막대가 생기면 그 줄을 비운다(← 가 두 개로 보였다).
  assert.match(read('src/presentation/GamePlayPage.css'), /\.game-tools-layout\[data-student-play\]:has\(\.gameplay-toolbar\) \.game-utilities-bar\{display:none\}/);
  // 단, 연결이 끊겨 놀이가 잠기면 놀이 막대의 ←도 잠기므로 그동안은 위쪽 줄의 뒤로 가기가 안내 위로 다시 나온다.
  assert.match(read('src/presentation/GamePlayPage.css'), /\[data-student-play\]:has\(\.activity-classroom-pause\) \.game-utilities-bar\{display:flex;z-index:20021;/);
  // 시범 화면의 '▶ 연습 판 시작'은 아래 선생님 버튼 줄에만 있다.
  assert.match(read('src/presentation/components/minigames/signature/SignaturePlay.tsx'), /<DemoLoop frames=\{game\.demo\} seated=\{seated\}\/>/);
});

test('누르는 칸 44px: 놀이 화면 도구, 음성 안내, 카드 제목·규칙 펼치기, 아래쪽 링크', () => {
  const voice = read('src/presentation/components/TvVoiceToggle.css');
  assert.match(voice, /\.tv-voice-toggle\{[^}]*min-height:44px/);
  assert.match(voice, /\.tv-voice-more\{min-width:44px;min-height:44px/);
  const fun = read('src/presentation/components/fun/fun.css');
  assert.match(fun, /\.fun-dock \.fun-remote-btn,\.fun-dock \.fun-exit\{min-height:44px/);
  assert.doesNotMatch(fun, /\.fun-dock \.fun-tv-btn\{[^}]*min-height:40px/);
  const lib = read('src/presentation/ActivityLibrary.css');
  assert.match(lib, /\.activity-name-link\{display:inline-flex;align-items:center;min-height:44px\}/);
  assert.match(read('src/presentation/SimpleFlow.css'), /\.flow footer a\{display:inline-flex;align-items:center;min-height:44px\}/);
});
