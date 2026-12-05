import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('expression play fills a TV: wider card, big cue, 60px step buttons', () => {
  const css = read('src/presentation/components/minigames/common/ExpressionActivity.css');
  const tv = css.slice(css.indexOf('@media (min-width:1280px){'));
  assert.ok(tv.length > 30, 'TV block exists');
  assert.match(tv, /\.expression-activity\.max-w-4xl\{max-width:min\(1500px,88vw\)\}/);
  assert.match(tv, /\.expression-activity \.expression-now\{[^}]*min-height:min\(54vh,620px\)/);
  assert.match(tv, /\.expression-activity \.expression-cue\{font-size:clamp\(48px,4\.6vw,96px\)\}/);
  assert.match(tv, /\.expression-activity \.expression-step-controls>button\{min-height:60px;/);
  assert.match(tv, /\.expression-activity \.expression-countdown-number\{font-size:clamp\(140px,12vw,220px\)\}/);
});

test('safety lessons fill a TV instead of a 760px column', () => {
  const css = read('src/presentation/components/minigames/common/SafetyLesson.css');
  assert.match(css, /@media \(min-width:1280px\)\{\n \.movement-quest\.safety-lesson\{max-width:min\(1400px,84vw\);/);
  assert.match(css, /\.safety-lesson \.mq-choices button\{font-size:clamp\(28px,2\.1vw,38px\);min-height:88px\}/);
});

test('no text under 14px in the play screens touched here', () => {
  for (const f of [
    'src/presentation/components/minigames/common/MovementQuest.css',
    'src/presentation/components/minigames/expedition/ExpeditionActivity.css',
    'src/presentation/components/minigames/common/ActivityProgress.css',
    'src/presentation/components/fun/fun.css',
  ]) {
    // 작은 지도 글씨(10px)는 같은 파일 아래에서 14px로 덮어쓴다.
    const css = read(f).replace('.movement-quest .mq-map-mini small{font-size:10px;line-height:1.1}', '');
    assert.doesNotMatch(css, /font-size:1[0-3]px/, f);
  }
  for (const f of [
    'src/presentation/components/minigames/common/ExpressionActivityLayout.tsx',
    'src/presentation/components/minigames/common/PhysicalActivityLayout.tsx',
    'src/presentation/components/minigames/common/YouTubeExpressionPlayer.tsx',
    'src/presentation/components/common/ReadyCountdownOverlay.tsx',
  ]) assert.doesNotMatch(read(f), /\btext-xs\b|text-\[1[0-3]px\]/, f);
  assert.match(read('src/presentation/components/minigames/common/ActivityProgress.css'), /\.activity-progress small\{font-size:14px/);
});

test("the play toolbar's TV mode button is 44px tall with 14px text on phones", () => {
  const css = read('src/presentation/GamePlayPage.css');
  assert.match(css, /\.gameplay-toolbar \.game-toolbar-tv\{pointer-events:auto;flex:none;margin-left:auto;min-height:44px;/);
  assert.match(css, /@media \(max-width:480px\)\{\.gameplay-toolbar \.game-toolbar-tv\{font-size:14px;/);
});

test('small tap targets inside play are 44px', () => {
  const css = read('src/presentation/GamePlayPage.css');
  assert.match(css, /\.body-coding :is\(button,select\)\{min-height:44px\}/);
  assert.match(css, /\.activity-brief select\{min-height:44px;/);
  assert.match(read('src/presentation/components/fun/fun.css'), /\.fun-head \.tv-voice \.tv-voice-toggle\{min-width:44px;/);
  assert.match(read('src/presentation/components/common/ReadyCountdownOverlay.tsx'), /min-h-\[44px\] px-5 py-2\.5/);
  // 휴대폰 대표 게임 아래쪽 단추(연습 판 시작·일시정지·끝내기)
  assert.doesNotMatch(read('src/presentation/components/fun/fun.css'), /\.fun-controls button\{min-height:40px/);
});

test('stray review screenshots are gone from the repository root', () => {
  assert.equal(existsSync('r145-board.png'), false);
  assert.equal(existsSync('r145-tv-play.png'), false);
});
