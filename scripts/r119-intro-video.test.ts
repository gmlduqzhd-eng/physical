import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { createElement } from 'react';
import { homeNodes, linksOf, nodesOf, renderPage } from './home-for-test';

test('the intro video is taken down for now: not on the home banner, not in the manual, and nothing points to it', async () => {
  // round 180: 영상의 앞부분이 이제 없는 처음 화면을 가르쳐, 다시 만들 때까지 두 곳 모두에서 내렸다. 다시 켜면 이 검사를 '두 곳 모두에 있다'로 되돌린다.
  const { Manual } = await import('../src/presentation/Manual');
  const home = await homeNodes(), manual = nodesOf(await renderPage(createElement(Manual), '/manual'));
  assert.ok(linksOf(home).includes('/manual'));
  for (const [name, page] of [['처음 화면', home], ['이용 안내', manual]] as const) {
    assert.equal(page.filter(n => 'data-intro-video' in n.attrs || n.attrs.id === 'intro-video-dialog' || n.tag === 'video').length, 0, name);
    assert.ok(page.every(n => !/소개 영상/.test(`${n.text} ${n.attrs['aria-label'] ?? ''} ${n.attrs.title ?? ''}`)), `${name}: 소개 영상을 말하는 글도 없다`);
  }
  // 다른 화면의 글도 없는 단추를 가리키지 않는다(내려 둔 단추의 자리 <IntroVideo …/>와 주석은 빼고 본다).
  for (const file of globSync('src/**/*.{ts,tsx}').filter(f => !f.endsWith('IntroVideo.tsx'))) {
    const words = readFileSync(file, 'utf8').replace(/<IntroVideo[^>]*\/>|\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '');
    assert.doesNotMatch(words, /소개 영상/, file);
  }
});
test('one switch brings the button back to both places, and the button itself still works as before', async () => {
  const src = readFileSync('src/presentation/components/IntroVideo.tsx', 'utf8');
  assert.match(src, /const INTRO_VIDEO_READY: boolean = false;/);
  assert.match(src, /return INTRO_VIDEO_READY \? <IntroVideoButton label=\{label\}\/> : null;/);
  // 자리는 두 곳에 그대로 남아 있다: 배너의 글 칸과 '처음 쓰는 선생님' 칸.
  assert.match(readFileSync('src/presentation/UnifiedHomePage.tsx', 'utf8'), /<div className="home-sky-text">.*<IntroVideo label="[^"]+"\/><\/div>/);
  assert.match(readFileSync('src/presentation/Manual.tsx', 'utf8'), /<div className="manual-first-links">.*<IntroVideo\/>/);
  const { IntroVideoButton } = await import('../src/presentation/components/IntroVideo');
  const nodes = nodesOf(await renderPage(createElement(IntroVideoButton), '/manual')), [button, ...more] = nodes.filter(n => 'data-intro-video' in n.attrs);
  assert.equal(more.length, 0);
  assert.deepEqual([button.tag, button.text, button.attrs['aria-controls']], ['button', '▶ 소개 영상 보기 (4분)', 'intro-video-dialog']);
  assert.equal(nodes.filter(n => n.tag === 'dialog' && n.attrs.id === 'intro-video-dialog').length, 1);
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
