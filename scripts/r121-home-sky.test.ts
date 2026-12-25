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
  assert.equal(title.parents.at(-1), sky);
  assert.ok(home.indexOf(art) < home.indexOf(title));
  for (const f of ['public/images/home-hero-900.webp', 'public/images/home-hero-1600.webp']) assert.ok(existsSync(f), f);
});
test('text side is lightened (and darkened in dark mode) so the title stays readable', () => {
  const title = home.find(n => n.tag === 'h1')!;
  for (const [dark, color] of [[false, '246,251,255'], [true, '22,26,30']] as const) for (const screen of [TV, PC]) {
    const veil = styleOf(css, sky, 'background', 'before', dark).at(screen) ?? '';
    const stops = [...veil.matchAll(/rgba\(([\d,]+),([\d.]+)\) (\d+)%/g)].map(m => ({ color: m[1], alpha: Number(m[2]), at: Number(m[3]) }));
    assert.match(veil, /^linear-gradient\(90deg,/);
    assert.ok(stops.length >= 3 && stops.every(s => s.color === color), veil);
    // 제목은 배너 왼쪽의 정한 폭 안에서 줄을 바꾼다. 그 끝까지 글 뒤가 반 넘게 덮여 있고, 오른쪽 그림은 덮지 않는다.
    const reach = Number(/^(\d+)%$/.exec(styleOf(css, title, 'max-width', '', dark).at(screen) ?? '')?.[1]);
    const next = stops.findIndex(s => s.at >= reach), a = stops[next - 1], b = stops[next];
    assert.ok(a.alpha + (b.alpha - a.alpha) * (reach - a.at) / (b.at - a.at) >= 0.5, `${reach}%: ${veil}`);
    assert.deepEqual([stops.at(-1)!.alpha, stops.at(-1)!.at <= 70], [0, true], veil);
  }
});
test('on phones the picture makes room for the question and the answers; tall tablets keep it as a strip above the question', () => {
  // round 176: 폰에서는 글씨를 키워도 질문과 단추 네 개가 한 화면에 들어오게 그림을 빼고, 자리가 남는 세로 태블릿에서만 띠로 보여 준다.
  for (const screen of [PHONE, FLAT_PHONE]) {
    assert.equal(styleOf(css, art, 'display').at(screen), 'none');
    // 그림이 없는 폰에서는 글 뒤에 하늘색 판도 남지 않는다(어두운 화면 포함).
    for (const dark of [false, true]) {
      assert.equal(styleOf(css, sky, 'display', 'before', dark).at(screen), 'none');
      assert.equal(styleOf(css, sky, 'background', '', dark).at(screen), 'none');
    }
  }
  assert.equal(styleOf(css, art, 'display').at(TALL_TABLET), 'block');
  assert.equal(styleOf(css, art, 'height').at(TALL_TABLET), '240px');
  assert.equal(styleOf(css, art, 'position').at(TALL_TABLET), 'relative', '글 뒤가 아니라 글 위의 띠');
  assert.equal(styleOf(css, art, 'position').at(PC), 'absolute');
});
