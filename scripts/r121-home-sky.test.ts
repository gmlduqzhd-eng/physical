import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { cssOf, homeNodes, styleOf } from './home-for-test';

// round 176: 배너 모양은 HomeSkyBanner.css에서 HomeDoors.css(처음 화면의 질문과 단추)로 옮겼다.
const css = cssOf('src/presentation/UnifiedHomePage.tsx'), home = await homeNodes();
const node = (name: string) => { const found = home.filter(n => n.classes.includes(name)); assert.equal(found.length, 1, name); return found[0]; };
const sky = node('home-sky'), art = node('home-sky-art');
const TV = { width: 1920, height: 1080 }, PC = { width: 1366, height: 768 }, PHONE = { width: 390, height: 844 }, FLAT_PHONE = { width: 915, height: 412 }, TALL_TABLET = { width: 820, height: 1180 };

test('home title sits on the sky banner with the water-drop friends picture', () => {
  const [picture, ...others] = home.filter(n => n.tag === 'img' && n.parents.includes(art));
  assert.equal(others.length, 0);
  assert.equal(art.attrs['aria-hidden'], 'true');
  assert.ok(art.parents.includes(sky));
  assert.equal(picture.attrs.src, '/images/home-hero-1600.webp');
  assert.equal(picture.attrs.srcSet, '/images/home-hero-900.webp 900w, /images/home-hero-1600.webp 1600w');
  assert.equal(picture.attrs.decoding, 'async');
  // 질문은 같은 배너 안, 그림 다음에 있다.
  const title = home.find(n => n.tag === 'h1')!;
  assert.ok(title.parents.includes(sky) && !title.parents.includes(art));
  assert.ok(home.indexOf(art) < home.indexOf(title));
  for (const f of ['public/images/home-hero-900.webp', 'public/images/home-hero-1600.webp']) assert.ok(existsSync(f), f);
});
test('text side is lightened (and darkened in dark mode) so the title stays readable', () => {
  // 제목과 안내 두 줄이 함께 든 칸(.home-sky-text)의 폭으로 잰다.
  const words = node('home-sky-text');
  assert.ok(home.find(n => n.tag === 'h1')!.parents.includes(words));
  for (const [dark, color] of [[false, '246,251,255'], [true, '22,26,30']] as const) for (const screen of [TV, PC]) {
    const veil = styleOf(css, sky, 'background', 'before', dark).at(screen) ?? '';
    const stops = [...veil.matchAll(/rgba\(([\d,]+),([\d.]+)\) (\d+)%/g)].map(m => ({ color: m[1], alpha: Number(m[2]), at: Number(m[3]) }));
    assert.match(veil, /^linear-gradient\(90deg,/);
    assert.ok(stops.length >= 3 && stops.every(s => s.color === color), veil);
    // 글은 배너 왼쪽의 정한 폭 안에서 줄을 바꾼다. 안내 두 줄은 글씨를 키우면 그 끝까지 가므로, 칸의 오른쪽 끝(왼쪽 여백 40px을 더한 자리)까지 거의 다 덮는다(round 180). 오른쪽 그림은 덮지 않는다.
    const reach = Number(/^(\d+)%$/.exec(styleOf(css, words, 'max-width', '', dark).at(screen) ?? '')?.[1]);
    const bannerWidth = Math.min(screen.width * 0.909, 1396), edge = (40 + (bannerWidth - 80) * reach / 100) / bannerWidth * 100;
    const next = stops.findIndex(s => s.at >= edge), a = stops[next - 1], b = stops[next];
    assert.ok(a.alpha + (b.alpha - a.alpha) * (edge - a.at) / (b.at - a.at) >= 0.88, `${edge}%: ${veil}`);
    assert.deepEqual([stops.at(-1)!.alpha, stops.at(-1)!.at <= 70], [0, true], veil);
  }
});
// round 200: 폰과 세로 태블릿에서는 그림이 글 아래의 띠가 아니라 글 오른쪽에 있다(배너가 낮아져 입구 셋이 첫 화면에 들어온다).
test('on phones and tall tablets the picture sits beside the text and never makes the banner taller; only a phone lying on its side drops it', () => {
  assert.equal(styleOf(css, art, 'display').at(FLAT_PHONE), 'none');
  assert.equal(styleOf(css, sky, 'display', 'before').at(FLAT_PHONE), 'none', '그림이 없으면 덮는 판도 없다');
  for (const screen of [PHONE, TALL_TABLET]) {
    assert.equal(styleOf(css, art, 'display').at(screen), 'block');
    assert.equal(styleOf(css, art, 'position').at(screen), 'absolute', '배너 높이는 글이 정한다');
    assert.equal(styleOf(css, sky, 'min-height').at(screen), '0');
    const start = Number(/^0 0 0 (\d+)%$/.exec(styleOf(css, art, 'inset').at(screen) ?? '')?.[1]);
    assert.ok(start >= 40, '그림은 오른쪽에만');
    // 글 뒤는 그림이 시작하는 자리를 지나서까지 빈틈없이 덮고, 배너가 끝나기 전에 걷혀 그림이 보인다.
    for (const dark of [false, true]) {
      const veil = styleOf(css, sky, 'background', 'before', dark).at(screen) ?? '', solid = [...veil.matchAll(/rgb\([^)]*\) (\d+)%/g)].map(m => Number(m[1])), clear = Number(/rgba\([^)]*,0\) (\d+)%\)$/.exec(veil)?.[1]);
      assert.ok(Math.max(...solid) >= start && clear <= 80, veil);
    }
  }
  assert.equal(styleOf(css, art, 'position').at(PC), 'absolute');
});
