import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path: string) => readFileSync(path, 'utf8');

test('자주 여는 화면의 머리에 하늘 띠가 있고, 카드는 테두리 대신 그림자를 쓴다', () => {
  assert.match(read('src/main.tsx'), /import '\.\/presentation\/SkyLook\.css'/);
  const css = read('src/presentation/SkyLook.css');
  // 띠: 활동 찾기 · 수업 도구 · 저학년 놀이터 · 이용 안내
  for (const head of ['.activity-library-head', '.sports-classroom>h1', '.low-ground:not(.low-board) .low-ground-head>h1', '.manual-intro']) assert.ok(css.includes(head), head);
  assert.match(css, /::after\{[^}]*background:url\(\/favicon\.svg\)/, '띠의 그림은 로고와 같은 물방울');
  // 카드: 밝은 화면에서만 그림자, 어두운 화면은 테두리를 그대로 둔다
  assert.match(css, /html:not\(\.dark-theme\)\[data-design\] body \.flow :is\(\.catalog-card,\.tools-card[^)]*\)[^{]*\{border-color:transparent;box-shadow:var\(--sky-shadow\)\}/);
  assert.match(css, /html\.dark-theme\{[^}]*--sky-shadow:none/);
  // 색은 ui.css의 것을 쓰고 여기서 새로 정하지 않는다
  assert.doesNotMatch(css, /--ui-[a-z-]+\s*:/);
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/);
});

test('도장판에는 띠를 넣지 않고, 오늘 수업에는 낮은 띠만 쓴다(시작 단추와 도장 그림이 첫 화면에서 밀리지 않게)', () => {
  assert.match(read('src/presentation/LowPlayground.tsx'), /className="low-ground low-board"/);
  assert.match(read('src/presentation/TodayLesson.tsx'), /<h1 id="today-title" className="sky-head sky-head-slim"/);
  assert.doesNotMatch(read('src/presentation/SkyLook.css'), /today-card|today-title/);
});

test('혼자 해보기는 안내 칸이 통째로 띠가 되지 않고, 쓰지 않는 명조체는 내려받을 파일도 없다', () => {
  const css = read('src/presentation/SkyLook.css');
  assert.ok(css.includes(':not(.solo-library)>.flow-wrap>.activity-library-head'));
  assert.doesNotMatch(read('src/presentation/fontFaces.css') + read('src/presentation/ApplicationPalette.css') + read('src/presentation/LessonShell.css'), /Serif/);
});
