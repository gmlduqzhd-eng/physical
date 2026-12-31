import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { screenNameFor } from '../src/domain/glossary';
import { cssOf, homeNodes, nodesOf, renderPage, styleOf } from './home-for-test';

const read = (p: string) => readFileSync(p, 'utf8');
const SCREENS = [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, { width: 820, height: 1180 }, { width: 390, height: 844 }, { width: 360, height: 640 }, { width: 915, height: 412 }];

test('phone header row: the four buttons share equal cells and even gaps', () => {
  const css = read('src/presentation/components/HeaderToolbar.css');
  assert.match(css, /grid-template-columns:repeat\(auto-fit,minmax\(44px,1fr\)\); justify-items:center; gap:8px;/);
  // '화면·소리'·'더보기'를 감싸는 칸이 글자 너비만큼만 잡히지 않게 칸을 채운다.
  assert.match(css, /:not\(\.icon-toolbar-student\) :is\(\.home-tools,\.share-control\) \{ display:flex; justify-content:center; width:100%; \}/);
});

test('a page whose back button already goes to the guide has no second "이용 안내" button', () => {
  assert.match(read('src/presentation/FlowShell.tsx'), /\{!studentMode && back !== '\/manual' && <Link className="icon-toolbar-action" to="\/manual"/);
  // 이름은 적지 않아도 용어 사전의 '이용 안내'가 나온다.
  assert.match(read('src/presentation/TeacherGuidePage.tsx'), /<FlowShell utilities className="today-page sui-scope" back="\/manual">/);
  assert.equal(screenNameFor('/manual'), '이용 안내');
});

test('logo links and text links are 44px tall', () => {
  assert.match(read('src/presentation/ForestTheme.css'), /:is\(\.brand,\.activity-brand,\.lesson-brand\)\{[^}]*min-height:44px\}/);
  assert.match(read('src/presentation/flagship/flagship.css'), /\.flagship-collection \.flagship-more-link\{display:inline-flex;align-items:center;min-height:44px\}/);
  assert.match(read('src/presentation/flagship/FlagshipCollection.tsx'), /<Link className="flagship-more-link" to="\/hub">다른 활동 더 보기 →<\/Link>/);
});

test('the first question is spaced from the header line', async () => {
  // round 176: '오늘은 어떻게 수업하나요?' 화면이 없어지고, 묻는 일은 처음 화면이 맡는다. 그 질문도 머리글 줄에 붙지 않게 띄운다(폰은 자리가 좁아 조금 덜).
  const main = (await homeNodes()).find(n => n.tag === 'main')!, gap = styleOf(cssOf('src/presentation/UnifiedHomePage.tsx'), main, 'padding-top');
  for (const s of SCREENS) assert.equal(gap.at(s), s.width <= 900 || s.height <= 500 ? '14px' : '24px', `${s.width}x${s.height}`);
  // 모둠 폰 수업의 '지난 설정으로 · 내 수업 찾기' 줄과 맨 아래 글자 링크도 44px 높이로 눌린다.
  const setup = read('src/presentation/ClassroomSetup.css');
  assert.match(setup, /\.setup-again>button\{[^}]*min-height:52px/);
  assert.match(setup, /:is\(\.setup-again>details,\.setup-more\)>summary\{min-height:50px/);
  assert.match(setup, /:is\(\.setup-links a,\.setup-rules\)\{[^}]*min-height:44px/);
});

test("'오늘 수업'의 제목은 머리글 줄에 붙지 않고, 1분 안내의 칸들은 모두 같은 간격으로 떨어져 있다", async () => {
  const { TodayLesson } = await import('../src/presentation/TodayLesson'), { TeacherGuidePage } = await import('../src/presentation/TeacherGuidePage');
  const cards = async (page: typeof TodayLesson, path: string, file: string) => {
    const css = cssOf(file);
    return nodesOf(await renderPage(createElement(page), path)).filter(n => n.classes.includes('today-card')).map(card => ({ name: Object.keys(card.attrs).find(a => a.startsWith('data-guide-')) ?? '제목 칸', gap: styleOf(css, card, 'margin-top') }));
  };
  const today = await cards(TodayLesson, '/today', 'src/presentation/TodayLesson.tsx'), guide = await cards(TeacherGuidePage, '/guide', 'src/presentation/TeacherGuidePage.tsx');
  assert.equal(today.length, 1);
  assert.deepEqual(guide.map(c => c.name), ['제목 칸', 'data-guide-game', 'data-guide-moments', 'data-guide-helpers']);
  for (const s of SCREENS) {
    const size = `${s.width}x${s.height}`;
    // 학년 단추를 누르면 바로 열리는 화면이다. 제목이 머리글 줄에 닿으면 답답하고, 너무 띄우면 '▶ 수업 시작' 아래 순서가 화면 밖으로 밀린다.
    for (const card of [today[0], guide[0]]) { const px = Number(/^(\d+)px$/.exec(card.gap.at(s) ?? '')?.[1]); assert.ok(px >= 14 && px <= 28, `${size}: ${card.gap.at(s)}`); }
    assert.deepEqual(guide.slice(1).map(c => `${c.name} ${c.gap.at(s)}`), ['data-guide-game 28px', 'data-guide-moments 28px', 'data-guide-helpers 28px'], size);
  }
});

test('lesson recipes open with one short line; the caution moves to the notes below', () => {
  const src = read('src/presentation/LessonRecipes.tsx');
  assert.match(src, /<h1 className="sky-head">우리 공간에 맞춰 바로 준비해요<\/h1><p>공간과 기기에 맞는 수업 꾸러미를 골라 바로 시작해요\.<\/p>/);
  assert.doesNotMatch(src, /검증됐다는 표시가 아닙니다/);
  assert.match(src, /<summary>수업 전 준비와 공유 주의점<\/summary><p>여기 꾸러미는 수업을 짜는 예시예요\./);
});

test('records/favorites/tools page has its own title and a one-line note when there is no record', () => {
  const src = read('src/presentation/GameHub.tsx');
  assert.match(src, /<h1 className="hub-page-title sky-head">기록 · 즐겨찾기 · 도구<\/h1>/);
  assert.match(src, /<div className="hub-brand-title">/);
  assert.doesNotMatch(src, /오신 것을 환영합니다/);
  assert.match(src, /data-hub-summary-empty>\n\s*<p>아직 기록이 없어요\. 활동을 한 판 하면 여기에 쌓여요\.<\/p>/);
});
