import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { routeTitle, sportIdOf } from '../src/domain/routeTitles';
import { screenNameFor } from '../src/domain/glossary';

const read = (p: string) => readFileSync(p, 'utf8');

test('play prepare screen: one back button, a logo on wide screens, and bigger text on a TV', () => {
  const page = read('src/presentation/GamePlayPage.tsx');
  assert.doesNotMatch(page, /className="game-prepare-back"/);
  assert.match(page, /\{!hasBattle&&<Link className="activity-brand game-utilities-brand" to="\/"/);
  // 시작 버튼 이름 '시작 · 바로 시작'은 여러 화면 검사가 찾는 이름이라 그대로 둔다.
  assert.match(page, /className="game-prepare-start" onClick=\{handleStartGame\}><StartLabel sub="바로 시작"\/><\/button>/);
  const css = read('src/presentation/GameTheme.css');
  assert.match(css, /\.game-prepare-eyebrow,\.game-prepare-note,\.game-prepare-info>small\{font-size:14px\}/);
  assert.match(css, /@media\(min-width:1280px\)\{\n\.game-prepare-inner\{max-width:min\(1040px,72vw\)/);
  // 수업방 학생 폰(hasBattle)에는 로고를 두지 않는다(누르면 수업 밖으로 나간다).
  assert.match(read('src/presentation/components/HeaderUtilities.css'), /html\[data-design\] \.game-utilities-bar \.game-utilities-brand,\.game-utilities-bar \.game-utilities-brand\{display:none\}/);
});

test('student header: the single button sits at the right end instead of a grid cell', () => {
  assert.match(read('src/presentation/components/HeaderToolbar.css'), /\.icon-toolbar\.header-icon-scope\.icon-toolbar-student\[aria-label\] \{ display:flex; width:auto; margin-left:auto; justify-content:flex-end; \}/);
});

test('/join without a QR is a guide, not an error', () => {
  const join = read('src/presentation/QuickJoin.tsx');
  assert.doesNotMatch(join, /QR이 맞지 않아요/);
  assert.match(join, /\{roomId&&groupName\?`\$\{groupName\} 들어가기`:SCREEN\.join\}/);
  assert.match(join, /모둠 QR을 찍으면 이 화면으로 바로 들어와요/);
});

test('tab titles name the page', () => {
  assert.equal(routeTitle('/solo/today'), '오늘의 5분 코스 · 땀방울 원정대');
  assert.equal(routeTitle('/hub/extras'), '기록 · 즐겨찾기 · 도구 · 땀방울 원정대');
  assert.equal(sportIdOf('/sports/soccer/deep'), 'soccer');
  assert.equal(routeTitle('/sports/soccer', '축구'), '축구 · 종목 교실 · 땀방울 원정대');
  assert.equal(routeTitle('/sports'), '종목 교실 · 땀방울 원정대');
  assert.match(read('src/presentation/components/RouteTitle.tsx'), /m\.SPORT_BY_ID\.get\(sport\)\?\.name/);
  assert.match(read('src/App.tsx'), /document\.title = '페이지를 찾을 수 없어요 · 땀방울 원정대'/);
});

test('my records: short back label, no zero line, plain words', () => {
  const page = read('src/presentation/PlayerRecords.tsx');
  // 혼자 하기로 돌아갈 때는 용어 사전의 이름을 쓴다.
  assert.match(page, /back=\{groupReturn\|\|'\/solo'\} backLabel=\{groupReturn\?'모둠으로':undefined\}/);
  assert.equal(screenNameFor('/solo'), '혼자 해보기');
  assert.match(page, /\{\(profile\?\.totalPlays\|\|0\)>0&&<div className="notice" data-records-summary>/);
  const recent = read('src/presentation/components/RecentGameRecords.tsx');
  assert.match(recent, /최근 20번을 보여 줘요\. 이 창을 닫거나 8시간이 지나면 지워져요\./);
  assert.doesNotMatch(recent, /임시 기록이며/);
});

test('TV board entry names both codes and says where to find them', () => {
  const board = read('src/presentation/BoardEntry.tsx');
  assert.doesNotMatch(board, /PIN 번호/);
  assert.match(board, /<label htmlFor="board-pin" className="font-bold">수업 PIN<\/label>/);
  // 어디서 찾는지는 칸마다 바로 아래에 적는다(r159에서 한 덩어리 설명을 나눔).
  assert.match(board, /data-board-where="pin">수업방 화면 ‘모둠 비밀번호 · QR’ 아래 ‘교사 전용 복구 정보’를 펼치면 보여요/);
  assert.match(board, /data-board-where="code">수업방 화면 ‘모둠 비밀번호 · QR’ 바로 아래에 있어요/);
});

test('not-found page offers home first, then the activity list', () => {
  const app = read('src/App.tsx');
  assert.match(app, /data-not-found-actions>\n\s*<a href="\/" [^>]*>처음으로<\/a>\n\s*<a href="\/hub" [^>]*>활동 찾기<\/a>/); // round 176: '활동 고르기'에서 이름을 바꿈
});
