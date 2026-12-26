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
test('on phones and tall tablets the picture is a strip above the title; only a phone lying on its side drops it', () => {
  // round 179: 휴대폰에도 그림을 띠로 돌려놓았다. 높이가 모자란 눕힌 폰에서만 뺀다.
  assert.equal(styleOf(css, art, 'display').at(FLAT_PHONE), 'none');
  for (const screen of [PHONE, TALL_TABLET]) {
    assert.equal(styleOf(css, art, 'display').at(screen), 'block');
    // round 181: 안내가 세 줄이 되어 띠를 더 낮췄다(116px·28vw → 80px·22vw).
    assert.equal(styleOf(css, art, 'height').at(screen), 'clamp(80px,22vw,240px)', '폰에서 첫 입구가 밀려나지 않게 낮은 띠');
    assert.equal(styleOf(css, art, 'position').at(screen), 'relative', '글 뒤가 아니라 글 위의 띠');
  }
  // 글이 그림 아래로 내려온 화면에서는 글 뒤에 하늘색 판이 남지 않는다(어두운 화면 포함).
  for (const screen of [PHONE, FLAT_PHONE, TALL_TABLET]) for (const dark of [false, true]) {
    assert.equal(styleOf(css, sky, 'display', 'before', dark).at(screen), 'none');
    assert.equal(styleOf(css, sky, 'background', '', dark).at(screen), 'var(--ui-paper)');
  }
  assert.equal(styleOf(css, art, 'position').at(PC), 'absolute');
});
