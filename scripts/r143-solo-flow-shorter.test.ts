import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { cssOf, nodesOf, renderPage, styleOf } from './home-for-test';
import { PHONE_PLAY_VISUALS } from '../src/domain/phonePlayVisuals';
import { SOLO_MISSIONS } from '../src/domain/soloCourse';

const read = (p: string) => readFileSync(p, 'utf8');
const phone = read('src/presentation/components/minigames/common/PhonePlay.tsx');
const phoneCss = read('src/presentation/components/minigames/common/PhonePlay.css');

test('from the course the play opens at the task (the course card already showed the three rules)', () => {
  assert.match(phone, /const \[phase,setPhase\]=useState<Phase>\(skipIntro\?'plan':'intro'\)/);
  assert.match(read('src/presentation/GamePlayPage.tsx'), /skipIntro=\{fromCourse\}/);
});

test('solo task screen puts start first; hints and optional choices go below it', () => {
  assert.match(phone, /\{!solo&&nextHint&&<p className="pp-notice">/);
  assert.match(phone, /\{solo&&nextHint&&<p className="pp-notice">/);
  assert.match(phone, /\{!solo&&planChoices\}/);
  assert.match(phone, /\{solo&&hasPlanChoices&&<details className="pp-panel pp-solo-choose" data-solo-choose><summary>내 방법으로 바꾸기/);
  // 어른용 문장(역할·기기 위치·신호 속도)은 혼자 화면에 없다.
  assert.match(phone, /\{\(!solo\|\|p\.kind==='memory'\)&&<p>\{p\.kind==='memory'\?memory\.rule:roundCheck\}<\/p>\}/);
  assert.match(phone, /\{!solo&&<p>기기는 활동 구역 밖에/);
  assert.match(phone, /\{!solo&&cuePick\}/);
  assert.match(phoneCss, /\.phone-play\[data-solo\] \.activity-progress\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
});

test('play intro text is 14px or larger', () => {
  assert.doesNotMatch(phoneCss, /font-size:13px/);
  // 규칙은 모든 활동이 함께 쓰는 세 줄(StartRules)이다. 번호도 본문과 같은 크기를 따른다.
  assert.doesNotMatch(read('src/presentation/components/StartRules.css'), /font-size:(\d|1[0-3])px/);
});

test('game page: no empty band above the play card, and the duplicate course back button is hidden', () => {
  const css = read('src/presentation/GamePlayPage.css');
  assert.match(css, /\.game-tools-layout \.gameplay-page\.has-game-toolbar \.phone-play:not\(\.phone-class\)\{margin-top:8px\}/);
  assert.match(css, /\.icon-toolbar-action:is\(\[title="활동 목록으로"\],\[title="코스로 돌아가기"\],\[title="오늘 수업으로"\]\)\{display:none!important\}/);
  assert.match(read('src/presentation/ActivityLibrary.css'), /\.activity-brand\{[^}]*min-height:44px/);
});

test('course start button fits the first phone screen: steps show numbers, the current one shows its name', () => {
  const css = read('src/presentation/SoloToday.css');
  assert.match(css, /@media \(max-width:520px\)\{/);
  assert.match(css, /\.solo-steps li:not\(\[aria-current="step"\]\) \.solo-step-label\{position:absolute/);
  assert.match(read('src/presentation/SoloToday.tsx'), /<span className="solo-step-label">/);
});

test('mission icons show the movement, not an unrelated object', () => {
  const unrelated = new Set(['Satellite', 'Vault', 'Magnet', 'Mail', 'Layers', 'Map', 'Send', 'Factory', 'BatteryCharging']);
  for (const p of SOLO_MISSIONS) assert.ok(!unrelated.has(PHONE_PLAY_VISUALS[p.id].icon), `${p.id} ${p.name}: ${PHONE_PLAY_VISUALS[p.id].icon}`);
  assert.equal(PHONE_PLAY_VISUALS['phone-play-018'].icon, 'ArrowUpFromLine');
  assert.equal(PHONE_PLAY_VISUALS['phone-play-015'].icon, 'Footprints');
});

test('activity list: one fold for every filter, chosen ones on the same row, and the search label is for screen readers', async () => {
  const { ActivityLibrary } = await import('../src/presentation/ActivityLibrary');
  const page = nodesOf(await renderPage(createElement(ActivityLibrary), '/hub?minutes=5'));
  const row = page.find(n => n.classes.includes('activity-conditions'))!;
  assert.deepEqual(page.filter(n => n.parents.at(-1) === row).map(n => n.tag), ['details', 'ul']);
  assert.ok(page.filter(n => 'data-chosen' in n.attrs).every(n => n.parents.includes(row)));
  assert.equal(styleOf(cssOf('src/presentation/ActivityLibrary.tsx'), row, 'flex-wrap').at({ width: 390, height: 844 }), 'wrap');
  assert.deepEqual(page.filter(n => n.classes.includes('sr-only') && n.parents.some(p => p.classes.includes('activity-search-top'))).map(n => n.text), ['활동 찾기']);
});
