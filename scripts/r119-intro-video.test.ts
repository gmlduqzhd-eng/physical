import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { createElement } from 'react';
import { homeNodes, linksOf, nodesOf, renderPage } from './home-for-test';

test('the intro video button is on the home banner and in the manual, once each, and no other screen talks about it', async () => {
  // round 189: 선생님의 요청으로 두 곳 모두에 다시 켰다(round 180에 내렸었다).
  const { Manual } = await import('../src/presentation/Manual');
  const home = await homeNodes(), manual = nodesOf(await renderPage(createElement(Manual), '/manual'));
  assert.ok(linksOf(home).includes('/manual'));
  for (const [name, page, label] of [['처음 화면', home, '▶ 처음이라면? 소개 영상 (1분)'], ['이용 안내', manual, '▶ 소개 영상 보기 (1분)']] as const) {
    assert.deepEqual(page.filter(n => 'data-intro-video' in n.attrs).map(n => [n.tag, n.text]), [['button', label]], name);
    assert.equal(page.filter(n => n.tag === 'video').length, 1, name);
  }
  // 다른 화면의 글은 이 단추를 따로 가리키지 않는다(단추의 자리 <IntroVideo …/>와 주석은 빼고 본다).
  for (const file of globSync('src/**/*.{ts,tsx}').filter(f => !f.endsWith('IntroVideo.tsx'))) {
    const words = readFileSync(file, 'utf8').replace(/<IntroVideo[^>]*\/>|\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '');
    assert.doesNotMatch(words, /소개 영상/, file);
  }
});
test('one switch brings the button back to both places, and the button itself still works as before', async () => {
  const src = readFileSync('src/presentation/components/IntroVideo.tsx', 'utf8');
  assert.match(src, /const INTRO_VIDEO_READY: boolean = true;/);
  assert.match(src, /return INTRO_VIDEO_READY \? <IntroVideoButton label=\{label\}\/> : null;/);
  // 자리는 두 곳에 그대로 남아 있다: 배너의 글 칸과 '처음 쓰는 선생님' 칸.
  assert.match(readFileSync('src/presentation/UnifiedHomePage.tsx', 'utf8'), /<div className="home-sky-text">.*<IntroVideo label="[^"]+"\/><\/div>/);
  assert.match(readFileSync('src/presentation/Manual.tsx', 'utf8'), /<div className="manual-first-links">.*<IntroVideo\/>/);
  const { IntroVideoButton } = await import('../src/presentation/components/IntroVideo');
  const nodes = nodesOf(await renderPage(createElement(IntroVideoButton), '/manual')), [button, ...more] = nodes.filter(n => 'data-intro-video' in n.attrs);
  assert.equal(more.length, 0);
  assert.deepEqual([button.tag, button.text, button.attrs['aria-controls']], ['button', '▶ 소개 영상 보기 (1분)', 'intro-video-dialog']);
  assert.equal(nodes.filter(n => n.tag === 'dialog' && n.attrs.id === 'intro-video-dialog').length, 1);
});
test('intro video loads only when opened, and stops when closed', () => {
  const src = readFileSync('src/presentation/components/IntroVideo.tsx', 'utf8');
  assert.match(src, /preload="none"/);
  // 썸네일도 창을 열 때만 받는다
  assert.doesNotMatch(src, /poster=\{INTRO_VIDEO\.poster\}/);
  assert.match(src, /video\.current\.poster = INTRO_VIDEO\.poster/);
  assert.match(src, /onClose=\{\(\) => video\.current\?\.pause\(\)\}/);
  // 닫기 단추와 창 바깥은 close 신호를 기다리지 않고 바로 멈춘다.
  assert.match(src, /const close = \(\) => \{ video\.current\?\.pause\(\); dialog\.current\?\.close\(\); \};/);
  assert.equal(src.match(/current\?\.close\(\)|currentTarget\.close\(\)/g)?.length, 1);
  assert.match(src, /aria-label="소개 영상 닫기"/);
  // 본문 안에 두면 '글씨 크게'의 확대가 창에도 걸려 닫기 단추가 화면 밖으로 나간다.
  assert.match(src, /createPortal\(node, document\.body\)/);
  assert.match(src, /\{inBody\(<dialog id="intro-video-dialog"/);
});
test('video files exist, are web-sized, and are not precached by the service worker', () => {
  for (const f of ['public/media/intro.mp4', 'public/media/intro-720.mp4', 'public/media/intro-poster.jpg']) assert.ok(existsSync(f), f);
  // 배포하는 것은 줄인 영상뿐이다. 원본은 저장소에만 둔다.
  assert.match(readFileSync('src/presentation/components/IntroVideo.tsx', 'utf8'), /src: '\/media\/intro-720\.mp4'/);
  assert.ok(readFileSync('.vercelignore', 'utf8').split(/\r?\n/).includes('public/media/intro.mp4'));
  assert.ok(readFileSync('.vercelignore', 'utf8').split(/\r?\n/).every(line => line.startsWith('#') || !/intro-720|intro-poster/.test(line)));
  assert.ok(statSync('public/media/intro-720.mp4').size < 6 * 1024 * 1024);
  const sw = readFileSync('public/sw.js', 'utf8');
  assert.doesNotMatch(sw, /\/media\//);
});
