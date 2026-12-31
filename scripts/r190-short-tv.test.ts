import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');
const LARGE = ':is([data-text-scale="large"],[data-text-scale="xlarge"])';

test('세로가 짧은 TV에서 보스전과 표현 무대는 글씨를 화면 높이에 맞춰 줄인다', () => {
  const fun = read('src/presentation/components/fun/fun.css');
  const boss = fun.slice(fun.indexOf('의 보스전: 보스 칸이'));
  assert.match(boss, /@media \(min-width:961px\) and \(max-height:820px\)\{/);
  for (const size of ['', '\\[data-length=medium\\]', '\\[data-length=long\\]']) assert.match(boss, new RegExp(`:has\\(\\.sig-boss\\) \\.fun-cue${size}\\{font-size:clamp\\([^}]*vh`));
  const stage = read('src/presentation/components/minigames/signature/modules/sig-stage-show.css');
  assert.match(stage.slice(stage.lastIndexOf('@media')), /^@media \(min-width:961px\) and \(max-height:820px\)\{[\s\S]*body:has\(\.today-bar\) \.sig-stage-cards b/);
});

test('글씨를 크게 해도 규칙과 타이머 숫자가 첫 화면에 들어오도록 제목·틈·단추 줄을 줄인다', () => {
  const fun = read('src/presentation/components/fun/fun.css'), tools = read('src/presentation/ClassTools.css');
  assert.ok(fun.includes(`html[data-tv-mode="on"]${LARGE} .fun-intro h1{font-size:clamp(34px,3.6vw,60px)}`));
  assert.ok(fun.includes('html[data-tv-mode="on"][data-text-scale="xlarge"] body:has(.today-bar) .gameplay-content:has(.fun-intro){--play-zoom:1.14}'));
  // 제목은 눈에만 안 보이고 화면 읽기에는 남는다(고른 도구 이름은 탭에 보인다).
  assert.match(tools, /\.class-tools\[data-tool=timer\]>h1\{position:absolute;width:1px;height:1px;[^}]*clip-path:inset\(50%\)/);
  assert.ok(tools.includes(`html[data-tv-mode="on"]${LARGE} .tools-countdown strong{font-size:clamp(84px,min(20vw,22vh),260px)}`));
});

test('글씨를 크게 한 휴대폰: 집 카드는 그림을 위로, 확인 갈래는 글자만큼 나누고, 하늘 띠의 물방울은 작게', () => {
  assert.ok(read('src/presentation/LowHomeCards.css').includes(`@media screen and (max-width:520px){html${LARGE} .home-card-main{grid-template-columns:minmax(0,1fr)}`));
  assert.match(read('src/presentation/ChecksPage.css'), /\.checks-tabs a\{flex:1 1 auto;gap:4px;padding:8px 4px;white-space:nowrap\}/);
  const sky = read('src/presentation/SkyLook.css');
  assert.match(sky.slice(sky.lastIndexOf('@media(max-width:520px){')), /::after\{right:8px;width:44px;height:44px\}/);
});
