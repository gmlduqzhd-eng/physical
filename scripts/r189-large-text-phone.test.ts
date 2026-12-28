import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

test('좁은 화면의 오늘 수업 단계 줄은 이름을 윗줄 가득, 시간을 아랫줄에 둔다', () => {
  const css = read('src/presentation/TodayLesson.css'), tsx = read('src/presentation/TodayLesson.tsx');
  // 단계 이름('준비운동 ·')과 활동 이름(그림 + 제목)은 각각 한 덩어리로 줄이 바뀐다.
  assert.match(tsx, /<span className="today-stage-kind"><b>\{STAGE_LABEL\[s\.kind\]\}<\/b> ·<\/span> <span className="today-stage-name">/);
  assert.match(css, /\.today-stage-kind\{white-space:nowrap\}/);
  assert.match(css, /\.today-stage-name\{display:inline-block;max-width:100%;word-break:keep-all/);
  const phone = css.slice(css.lastIndexOf('@media(max-width:520px){'));
  assert.match(phone, /\.today-stages li\{grid-template-columns:36px minmax\(0,1fr\)/);
  assert.match(phone, /\.today-stages li>\.today-stage-min\{grid-column:2;max-width:none;text-align:left/);
  // 글씨를 크게 한 세로 태블릿도 같은 배치를 쓴다.
  assert.match(css, /@media\(min-width:521px\) and \(max-width:820px\)\{\s*html:is\(\[data-text-scale="large"\],\[data-text-scale="xlarge"\]\) \.today-stages li\{grid-template-columns:36px minmax\(0,1fr\)/);
});

test('글씨를 크게 한 휴대폰의 활동 카드는 설명을 두 줄까지 보여 주고, 제목은 낱말 단위로 줄을 바꾼다', () => {
  const css = read('src/presentation/ActivityLibrary.css');
  const phone = css.slice(css.indexOf('@media(max-width:640px){'));
  // 보통 글씨에서는 한 줄 그대로(카드 여러 장이 첫 화면에 들어온다).
  assert.match(phone, /\n \.flow\.activity-tools-scope \.catalog-card-compact:not\(:has\(details\[open\]\)\) \.activity-oneline\{[^}]*-webkit-line-clamp:1;line-clamp:1\}/);
  assert.match(phone, /html:is\(\[data-text-scale="large"\],\[data-text-scale="xlarge"\]\) [^{]*:not\(:has\(details\[open\]\)\) \.activity-oneline\{-webkit-line-clamp:2;line-clamp:2;word-break:keep-all\}/);
  assert.match(css, /\.catalog-card-compact h3\{[^}]*word-break:keep-all;text-wrap:balance/);
});

test('소개 영상 단추가 있어도 입구가 첫 화면에 들어온다: 휴대폰 TV 모드에서는 단추를, 아주 낮은 휴대폰에서는 단추를 배너 그림 위에 얹는다', () => {
  assert.match(read('src/presentation/HomeDoors.css'), /@media\(max-width:700px\) and \(max-height:600px\)\{html:not\(\[data-tv-mode="on"\]\) \.unified-home \.home-sky-text \.intro-video-link\{position:absolute;left:12px;bottom:10px;z-index:1;min-height:44px/);
  assert.match(read('src/presentation/HomeDoors.css'), /@media\(max-width:700px\)\{html\[data-tv-mode="on"\] \.unified-home \.home-sky-text \.intro-video-link\{display:none\}\}/);
});
