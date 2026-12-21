import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('phone header row: the four buttons share equal cells and even gaps', () => {
  const css = read('src/presentation/components/HeaderToolbar.css');
  assert.match(css, /grid-template-columns:repeat\(auto-fit,minmax\(44px,1fr\)\); justify-items:center; gap:8px;/);
  // '화면·소리'·'더보기'를 감싸는 칸이 글자 너비만큼만 잡히지 않게 칸을 채운다.
  assert.match(css, /:not\(\.icon-toolbar-student\) :is\(\.home-tools,\.share-control\) \{ display:flex; justify-content:center; width:100%; \}/);
});

test('a page whose back button already goes to the guide has no second "이용 안내" button', () => {
  assert.match(read('src/presentation/FlowShell.tsx'), /\{!studentMode && back !== '\/manual' && <Link className="icon-toolbar-action" to="\/manual"/);
  assert.match(read('src/presentation/TeacherGuidePage.tsx'), /back="\/manual" backLabel="이용 안내"/);
});

test('logo links and text links are 44px tall', () => {
  assert.match(read('src/presentation/ForestTheme.css'), /:is\(\.brand,\.activity-brand,\.lesson-brand\)\{[^}]*min-height:44px\}/);
  assert.match(read('src/presentation/flagship/flagship.css'), /\.flagship-collection \.flagship-more-link\{display:inline-flex;align-items:center;min-height:44px\}/);
  assert.match(read('src/presentation/flagship/FlagshipCollection.tsx'), /<Link className="flagship-more-link" to="\/hub">다른 활동 더 보기 →<\/Link>/);
});

test('lesson method title is spaced from the header line', () => {
  assert.match(read('src/presentation/EntryCards.css'), /\.flow\.start-lesson \.entry-head\{margin-top:32px\}/);
});

test('lesson recipes open with one short line; the caution moves to the notes below', () => {
  const src = read('src/presentation/LessonRecipes.tsx');
  assert.match(src, /<h1>우리 공간에 맞춰 바로 준비해요<\/h1><p>공간과 기기에 맞는 수업 꾸러미를 골라 바로 시작해요\.<\/p>/);
  assert.doesNotMatch(src, /검증됐다는 표시가 아닙니다/);
  assert.match(src, /<summary>수업 전 준비와 공유 주의점<\/summary><p>여기 꾸러미는 수업을 짜는 예시예요\./);
});

test('records/favorites/tools page has its own title and a one-line note when there is no record', () => {
  const src = read('src/presentation/GameHub.tsx');
  assert.match(src, /<h1 className="hub-page-title">기록 · 즐겨찾기 · 도구<\/h1>/);
  assert.match(src, /<div className="hub-brand-title">/);
  assert.doesNotMatch(src, /오신 것을 환영합니다/);
  assert.match(src, /data-hub-summary-empty>\n\s*<p>아직 기록이 없어요\. 활동을 한 판 하면 여기에 쌓여요\.<\/p>/);
});
