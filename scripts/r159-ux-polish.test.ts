import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('TV 모드 결과 화면은 내용이 화면보다 길어도 위가 잘리지 않는다(safe center)', () => {
  const css = read('src/presentation/components/fun/fun.css');
  assert.match(css, /html\[data-tv-mode="on"\] \.fun-arena\[data-phase=result\]\{justify-content:safe center\}/);
  assert.doesNotMatch(css, /html\[data-tv-mode="on"\] \.fun-arena\[data-phase=result\]\{justify-content:center\}/);
});

test('결과 화면: 배운 것·이야기·다음 도전은 결과(왼쪽) 칸, 오른쪽 칸은 반응·기록·다음 버튼만', () => {
  const tsx = read('src/presentation/components/fun/ResultCeremony.tsx');
  const main = tsx.slice(tsx.indexOf('<div className="fun-result-main">'), tsx.indexOf('<div className="fun-result-side">'));
  // round 177: 선생님 화면의 배운 것·다음 도전은 오른쪽 칸 맨 아래 접힌 '더보기' 안에 있다. 펴 둔 것은 전과 같다.
  const more = tsx.indexOf('{teacher&&<details className="fun-more fun-result-more">');
  assert.ok(more > tsx.indexOf('className="fun-result-actions"'), "'더보기'는 단추 아래");
  assert.match(tsx.slice(more), /^\{teacher&&<details className="fun-more fun-result-more"><summary>더보기<\/summary><ul className="fun-takeaways">\{learned\}\{best\}\{challenge\}<\/ul>/);
  const side = tsx.slice(tsx.indexOf('<div className="fun-result-side">'), more);
  assert.match(main, /className="fun-podium"/);
  assert.match(main, /className="fun-takeaways"/);
  assert.doesNotMatch(side, /fun-takeaways/);
  assert.match(side, /className="fun-result-actions"/);
  // 0:0으로 비기면 금메달 대신 악수 그림.
  assert.match(tsx, /summary\.tie&&r\.rank===1&&r\.score===0\?'🤝'/);
});

test("본게임의 '⏭ 마지막 승부로'는 짧은 이름이고, 화면 단추도 Space처럼 한 번 더 눌러야 넘어간다", () => {
  const play = read('src/presentation/components/minigames/signature/SignaturePlay.tsx');
  assert.match(play, /play:'마지막 승부로'/);
  assert.doesNotMatch(play, /마지막 승부로 건너뛰기/);
  assert.match(play, /cmd\.type==='next'&&state\.phase==='play'\?'skip'/);
  assert.match(play, /skipArmed\?'⏭ 한 번 더 누르면 넘어가요'/);
  assert.match(play, /‘마지막 승부로’를 한 번 더 누르면 남은 본게임을 건너뛰어요/);
});

test('게임 무대가 화면을 덮는 동안 뒤에 가려진 앱 화면(#root)은 Tab이 닿지 않는다', () => {
  const dock = read('src/presentation/components/fun/dockLayout.ts');
  assert.match(dock, /export function useInertBehindStage\(active:boolean\)/);
  assert.match(dock, /getElementById\('root'\)/);
  assert.match(dock, /root\.inert=true/);
  assert.match(dock, /root\.inert=false/);
  const play = read('src/presentation/components/minigames/signature/SignaturePlay.tsx');
  assert.match(play, /useInertBehindStage\(!!setup\);/);
  // 무대·확인 창·리모컨 막대는 #root 밖(body)에 그려져야 inert에 묶이지 않는다.
  assert.match(play, /const arena=\(node:ReactNode\)=>typeof document==='undefined'\?node:createPortal\(node,document\.body\);/);
  assert.match(play, /const leaveDialog=leaveAsk\?arena\(/);
});

test('수업 전 확인: 고르기 줄은 앱 머리글 아래(FlowShell이 그림), 소리 갈래만 맨 위', () => {
  const shell = read('src/presentation/FlowShell.tsx');
  assert.match(shell, /<\/HeaderToolbar><\/header>\{subnav\}\{children\}/);
  const checks = read('src/presentation/ChecksPage.tsx');
  assert.match(checks, /\{tab === 'sound' && tabs\}/);
  assert.match(checks, /<FlowSubnavContext\.Provider value=\{tab === 'sound' \? null : tabs\}>/);
  const css = read('src/presentation/ChecksPage.css');
  assert.match(css, /\.checks-page \.flow \.flagship\{max-width:none;margin-inline:0\}/);
});

test('휴대폰 머리글은 로고와 단추를 한 줄에(341~760px), 아주 좁은 화면은 두 줄 그대로', () => {
  const css = read('src/presentation/components/HeaderToolbar.css');
  assert.match(css, /@media\(min-width:341px\) and \(max-width:760px\) \{\n {2}html\[data-design=forest\] body :is\(header,\.hub-header-row\):has\(>\.icon-toolbar:not\(\.icon-toolbar-student\)\) \{ flex-wrap:nowrap;/);
  assert.match(css, /min-width:48px; max-width:96px; min-height:52px;/);
  // 로고 글자는 숨겨도 화면 낭독기에는 읽힌다(display:none이 아니다).
  const brand = css.slice(css.indexOf('@media(min-width:341px) and (max-width:560px)'));
  assert.match(brand, /\.forest-brand-name \{ position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset\(50%\);/);
  assert.doesNotMatch(brand.slice(0, brand.indexOf('}\n}')), /display:none/);
});

test('어려운 말 정리: 기기 확인·TV 하나 놀이·TV 점수판', () => {
  const device = read('src/presentation/DeviceCheck.tsx');
  assert.doesNotMatch(device, /기기 식별자|보장하지 않습니다|인터넷 표시|보안 연결:|'지원'|'미지원'|수업 연결 서버|검증이 완료되지는/);
  assert.match(device, /카메라로 QR 읽기: \{[^}]*'돼요':'안 돼요'\}/);
  const shared = read('src/presentation/SharedScreenLesson.tsx');
  assert.doesNotMatch(shared, /기존 PIN·QR 수업과 별개|개별 학생 입장 없음/);
  assert.match(shared, /학생은 휴대폰이나 비밀번호가 필요 없고/);
  const board = read('src/presentation/BoardEntry.tsx');
  assert.match(board, /aria-describedby="board-pin-where"/);
  assert.match(board, /aria-describedby="board-code-where"/);
  assert.doesNotMatch(board, /두 번호 모두/);
});

test('test:rollout은 지금 화면(바로 작전 소개)과 은퇴한 활동 제외 규칙을 따른다', () => {
  const rollout = read('scripts/quest-rollout-regressions.ts');
  assert.match(rollout, /const enterIntro=async\(\)=>/);
  assert.match(rollout, /QUEST_IDS\.filter\(id=>!RETIRED_REPLACEMENTS\[id\]\)/);
  assert.match(rollout, /channel:process\.env\.BROWSER_CHANNEL\|\|'chrome'/);
});

test('TV 점수판: 칸 이름·찾는 곳 안내·입력 칸을 한 덩어리로 묶는다', () => {
  const board = read('src/presentation/BoardEntry.tsx');
  assert.equal(board.match(/<div className="board-field flex flex-col gap-1">/g)?.length, 2);
  assert.match(board, /<label htmlFor="board-code" className="font-bold">TV 점수판 전용 코드<\/label>/);
  assert.match(board, /<input id="board-code" type="password"/);
  assert.match(read('src/presentation/StudentUi.css'), /\.flow \.board-field label,\.flow \.board-field>span\{margin:0\}/);
});

test('소개 화면 머리글의 앱 주소 QR 단추는 이름이 잘리지 않게 짧게, 화면 낭독기에는 전체 이름', () => {
  const intro = read('src/presentation/IntroLandingPage.tsx');
  assert.match(intro, /title="앱 주소 QR 크게 보기" aria-label="앱 주소 QR 크게 보기" aria-haspopup="dialog"/);
  assert.match(intro, /<QrCode aria-hidden="true"\/><span>앱 주소 QR<\/span><\/button>/);
  assert.doesNotMatch(intro, /<span>앱 주소 QR 크게 보기<\/span>/);
});
