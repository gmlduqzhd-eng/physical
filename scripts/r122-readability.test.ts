import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/presentation/Readability.css', 'utf8');
test('wide screens (TV) enlarge the content boxes, not the game screens', () => {
  assert.match(css, /@media \(min-width:1600px\)\{\s*html body :is\(\.flow\.activity-tools-scope \.flow-wrap,\.unified-home>\.shell,\.hub-page\)\{zoom:1\.2\}/);
  assert.match(css, /@media \(min-width:2300px\)\{[^}]*zoom:1\.5/);
  assert.match(readFileSync('src/main.tsx', 'utf8'), /import '\.\/presentation\/Readability\.css'/);
});
test('game start screens (before play) are enlarged on TV, play screens are not', () => {
  assert.match(css, /@media \(min-width:1600px\)\{\s*html body :is\(\.fun-intro,\.phone-play\[data-phase=intro\]:not\(\.phone-class\),\.tqg-dialog\)\{zoom:1\.3\}/);
  assert.doesNotMatch(css, /data-phase=active\][^}]*zoom/);
});
test('small text is lifted to 14px and tap targets to 44px', () => {
  assert.match(css, /html body \.forest-brand-name small\{font-size:14px\}/);
  assert.match(css, /html body \.unified-home footer \.ys-credit\{font-size:14px\}/);
  assert.match(css, /html body \.hub-page \.hub-tabs button\{min-height:48px;font-size:16px\}/);
  assert.match(css, /html body \.flow input\[type=checkbox\],html body \.flow input\[type=radio\]\{width:24px;height:24px\}/);
});
test('headers look the same: no tagline in the flow header, brand + 처음으로 in the play collection', () => {
  assert.match(readFileSync('src/presentation/FlowShell.tsx', 'utf8'), /<ForestBrand\/>/);
  const hub = readFileSync('src/presentation/GameHub.tsx', 'utf8');
  assert.match(hub, /className="hub-brand activity-brand" aria-label="땀방울 원정대 처음으로"><ForestBrand\/>/);
  assert.match(hub, /title="처음으로" onClick=\{\(\) => navigate\('\/'\)\}><Home aria-hidden="true"\/><span>처음으로<\/span>/);
});
test('phone situation buttons are all visible (four columns, no sideways scroll)', () => {
  const picks = readFileSync('src/presentation/components/QuickPicks.css', 'utf8');
  assert.match(picks, /^\.quick-picks\{display:flex;flex-wrap:wrap;/m);
  assert.match(picks, /@media\(max-width:640px\)\{\s*\.quick-picks\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.doesNotMatch(picks, /nowrap|overflow-x/);
});
test('unknown activity address offers a way forward', () => {
  const play = readFileSync('src/presentation/GamePlayPage.tsx', 'utf8');
  assert.match(play, /data-game-not-found>이 활동을 찾을 수 없어요/);
  assert.match(play, /onClick=\{\(\) => navigate\('\/hub'\)\}[^>]*>활동 찾기로 가기<\/button>/); // round 176: '활동 고르기'에서 이름을 바꿈
  assert.match(play, /FEATURED_GAMES\.slice\(0, 4\)/);
});
