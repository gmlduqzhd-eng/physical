import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createElement } from 'react';
import { homeNodes, linksOf, nodesOf, renderPage } from './home-for-test';

test('the intro video button is on the home banner and in the first-time box of the manual', async () => {
  // round 179: 소개 영상 단추가 처음 화면의 배너로 돌아왔다. 이용 안내의 '처음 쓰는 선생님' 칸에도 그대로 있다.
  const { Manual } = await import('../src/presentation/Manual');
  const page = nodesOf(await renderPage(createElement(Manual), '/manual'));
  const button = page.find(n => 'data-intro-video' in n.attrs);
  assert.ok(button);
  assert.equal(button.tag, 'button');
  assert.equal(button.text, '▶ 소개 영상 보기 (4분)');
  assert.ok(button.parents.some(p => p.tag === 'aside' && p.attrs['aria-label'] === '처음 쓰는 선생님 안내'));
  assert.ok(!button.parents.some(p => p.tag === 'details'), '펼치지 않아도 보인다');
  const home = await homeNodes();
  assert.ok(linksOf(home).includes('/manual'));
  const onHome = home.filter(n => 'data-intro-video' in n.attrs);
  assert.deepEqual(onHome.map(n => [n.tag, n.text]), [['button', '▶ 처음이라면? 소개 영상 (4분)']]);
  assert.ok(onHome[0].parents.some(p => p.classes.includes('home-sky')), '배너 안');
});
test('intro video loads only when opened, and stops when closed', () => {
  const src = readFileSync('src/presentation/components/IntroVideo.tsx', 'utf8');
  assert.match(src, /preload="none"/);
  // 썸네일도 창을 열 때만 받는다
  assert.doesNotMatch(src, /poster=\{INTRO_VIDEO\.poster\}/);
  assert.match(src, /video\.current\.poster = INTRO_VIDEO\.poster/);
  assert.match(src, /onClose=\{\(\) => video\.current\?\.pause\(\)\}/);
  assert.match(src, /aria-label="소개 영상 닫기"/);
  // 본문 안에 두면 '글씨 크게'의 확대가 창에도 걸려 닫기 단추가 화면 밖으로 나간다.
  assert.match(src, /createPortal\(node, document\.body\)/);
  assert.match(src, /\{inBody\(<dialog id="intro-video-dialog"/);
});
test('video files exist, are web-sized, and are not precached by the service worker', () => {
  for (const f of ['public/media/intro.mp4', 'public/media/intro-poster.jpg']) assert.ok(existsSync(f), f);
  assert.ok(statSync('public/media/intro.mp4').size < 20 * 1024 * 1024);
  const sw = readFileSync('public/sw.js', 'utf8');
  assert.doesNotMatch(sw, /\/media\//);
});
