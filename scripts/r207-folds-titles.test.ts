// r207: 폰에서 긴 화면 접기, 제목 줄바꿈 고르게, 빠진 하늘색 제목 띠와 작은 링크 높이.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderPage } from './home-for-test';
import { PRINT_GROUPS, PRINT_ITEMS } from '../src/domain/printCatalog';

const read = (p: string) => readFileSync(`src/presentation/${p}`, 'utf8');

test('접는 화면은 모두 PackFold 하나로 그린다: 폰에서만 접고 종이로 뽑을 때는 모두 편다', () => {
  for (const file of ['CoursesPage', 'PrintCards', 'SoundCheckPage']) assert.match(read(`${file}.tsx`), /<PackFold /, file);
  const fold = read('components/PackFold.tsx');
  assert.match(readFileSync('src/application/usePackFold.ts', 'utf8'), /useMediaQuery\('screen and \(max-width:620px\),screen and \(max-height:480px\)'\)/);
  assert.match(fold, /flushSync\(\(\)=>setOpen\(true\)\);window\.addEventListener\('beforeprint',all\)/);
  assert.match(read('components/PackFold.css'), /summary\{[^}]*min-height:60px/);
});

test('넓은 화면의 인쇄물은 모두 펴져 있고 빠진 것이 없다', async () => {
  const { PrintCards } = await import('../src/presentation/PrintCards');
  const html = await renderPage(createElement(PrintCards), '/print');
  assert.doesNotMatch(html, /<details[^>]*pack-fold/);
  for (const g of PRINT_GROUPS) assert.ok(html.includes(`id="print-${g.id}"`) && html.includes(`href="#print-${g.id}"`), g.id);
  assert.equal(html.match(/<li/g)!.length >= PRINT_ITEMS.length, true);
});

test('소리 미리듣기는 소리 열다섯 가지를 세 갈래로 나누고, 수업 신호는 처음부터 펴 둔다', () => {
  const page = read('SoundCheckPage.tsx');
  for (const [kind, n] of [['signal', 6], ['result', 5], ['surprise', 4]] as const) assert.equal(page.split(`kind:'${kind}'`).length - 1, n, kind);
  assert.match(page, /start=\{k\.id==='signal'\}/);
});

test('제목은 두 줄이 되어도 고르게 나뉜다', () => {
  assert.match(read('ForestTheme.css'), /:is\(h1,h2,h3,h4\)\{word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance;/);
  assert.match(read('WeekPlanPage.css'), /\.week-now\{[^}]*text-wrap:balance/);
});

test('하늘색 제목 띠: 집에서 한 가지·단계별 활동·각도 실험실·안전 수업·종목 깊이 보기에도 있다', () => {
  for (const file of ['LowHomeCards', 'CoursesPage', 'AngleLab', 'PoolPrepPage', 'SafetyClassroom', 'SportDeepDive']) assert.match(read(`${file}.tsx`), /<h1 className="sky-head"/, file);
});

test('화면 아래쪽 글자 링크도 손가락으로 누를 만큼(44px) 높다', () => {
  for (const [file, name] of [['GameHub.css', '.hub-footer a'], ['SoundCheckPage.css', '.sound-check-links a'], ['ClassProgressPage.css', '.cp-empty a'], ['SportsClassroom.css', '.more-apps :is(.more-inapp a,.forest-text-link)'], ['PlayExperiences.css', '.flagship-row>a'], ['UnifiedHomePage.css', '.ys-credit a']]) {
    const css = read(file), at = css.indexOf(name + '{'); assert.ok(at >= 0, name); assert.match(css.slice(at, css.indexOf('}', at)), /min-height:44px/, name);
  }
});
