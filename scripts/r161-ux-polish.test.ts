import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('태블릿·넓은 화면(761px 이상) 머리글 단추는 모두 이름을 함께 보여 준다', () => {
  const css = read('src/presentation/components/HeaderToolbar.css');
  const block = css.slice(css.indexOf('@media(min-width:761px)'));
  assert.ok(css.includes('@media(min-width:761px)'), '761px 이상 규칙이 있어야 한다');
  assert.match(block, /:not\(\.icon-toolbar-student\) :is\(\.music-trigger,\.share-trigger,\.app-install-trigger,\.icon-toolbar-action\)>span \{\s*position:static;/);
  // 단추가 많으면 옆으로 넘치지 않고 줄을 바꾼다.
  assert.match(block, /flex:0 1 auto; min-width:0; flex-wrap:wrap;/);
});

test('고른 단추(aria-pressed·aria-current)는 공통 단추 색에 덮이지 않고 선택 색으로 보인다', () => {
  const css = read('src/presentation/ForestTheme.css');
  const not = ':not([aria-pressed=true],[aria-current=page],[aria-current=step],[aria-current=true])';
  assert.ok(css.includes(`.flow .secondary${not},.flow button:not(.primary)${not}`), '공통 단추 규칙에서 고른 단추를 뺀다');
  assert.match(css, /html\[data-design=forest\] :where\(\.flow\) :where\(button:not\(\.primary\),\.secondary\):is\(\[aria-pressed=true\],\[aria-current=page\],\[aria-current=step\],\[aria-current=true\]\)\{background:var\(--forest-tint\);border-color:var\(--forest-accent\)/);
  // 안전 교실 학년군·상황 주제는 자기 선택 색을 쓴다.
  assert.match(read('src/presentation/SafetyClassroom.css'), /\.play-experiences \.safety-options button\[aria-pressed=true\]/);
  // 글씨 크기 고르기도 숲 테마 색으로 선택을 보인다.
  assert.match(read('src/presentation/DisplayCheckPage.css'), /\.display-check-scales button\[aria-pressed="true"\]\{background:var\(--forest-accent,/);
});

test('놀이 결과 화면: 다시 하기·나가기는 점수 바로 아래, 힘든 정도·쿨다운·과제별 기록보다 먼저', () => {
  const page = read('src/presentation/GamePlayPage.tsx');
  const actions = page.indexOf('game-result-actions');
  assert.ok(actions > 0);
  assert.ok(actions > page.indexOf("'최고 기록'"), '최고 기록 다음');
  assert.ok(actions < page.indexOf('오늘의 활동은 얼마나 힘들었나요?'), '힘든 정도보다 먼저');
  assert.ok(actions < page.indexOf('운동 후 쿨다운 루틴'), '쿨다운보다 먼저');
  // 과제별 기록은 접어 둔다.
  assert.match(page, /<details className="game-result-more[^"]*"><summary[^>]*>과제별 기록 자세히 보기<\/summary><div className="mt-3"><GameResultDetailsView details=\{resultDetails\} \/><\/div><\/details>/);
  // 오늘 수업·코스에서 왔을 때는 따로 정한 다음 버튼을 쓴다(중복으로 그리지 않음).
  assert.match(page, /\{!lessonStage&&!fromCourse&&<div className="game-result-actions /);
});

test('배지 알림은 결과 화면에서도 위쪽에 한 줄로 떠서 결과 단추를 가리지 않는다', () => {
  const page = read('src/presentation/GamePlayPage.tsx');
  assert.match(page, /className="game-achievement-toast fixed top-20 w-max max-w-\[calc\(100vw-2rem\)\] /);
  assert.ok(!/game-achievement-toast[^"]*bottom-6/.test(page), '아래쪽(bottom-6) 배치가 남아 있으면 안 된다');
});

test('글씨 크게: 휴대폰 머리글은 확대를 되돌리고, 모둠 폰 수업의 지난 설정 줄은 줄을 바꾼다', () => {
  const css = read('src/presentation/components/DisplayButtons.css');
  const phone = css.slice(css.indexOf('@media(max-width:760px)'));
  assert.match(phone, /html\[data-text-scale="large"\] main[^{]*:is\(header,\.hub-header-row\):has\(>\.icon-toolbar\)\{zoom:calc\(1\/1\.125\)\}/);
  assert.match(phone, /html\[data-text-scale="xlarge"\] main[^{]*:is\(header,\.hub-header-row\):has\(>\.icon-toolbar\)\{zoom:\.8\}/);
  // 머리글 확대를 되돌리는 조건은 본문 확대 조건과 같아야 한다(놀이 화면처럼 본문을 키우지 않는 곳에서 작아지지 않게).
  const mainSel = 'main:not(.fun-intro,.fun-arena,.phone-class):not(:has(.fun-intro,.fun-arena,.phone-class,.gameplay-content))';
  assert.equal(css.split(mainSel).length - 1, 4);
  const setup = read('src/presentation/ClassroomSetup.css');
  assert.match(setup, /\.setup-again\{display:flex;flex-wrap:wrap;/);
  assert.match(setup, /\.setup-again>button\{[^}]*max-width:100%;[^}]*white-space:normal/);
});

test('혼자 하기 놀이의 나가기 단추 이름은 위쪽 도구 막대와 같다(활동 목록으로)', () => {
  assert.match(read('src/presentation/components/minigames/common/PhonePlay.tsx'), /exitLabel='활동 목록으로',/);
  assert.match(read('src/presentation/GamePlayPage.tsx'), /: '활동 목록으로';/);
});
