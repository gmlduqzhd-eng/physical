import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { cssOf, isControl, nodesOf, openPart, renderPage, styleOf, type HtmlNode } from './home-for-test';
import { AVAILABLE_GAMES, type GameDef } from '../src/domain/gamesData';
import { FEATURED_GAMES } from '../src/domain/featuredGames';
import { QUICK_SITUATIONS, orderedSituations, type QuickSituationId } from '../src/domain/quickSituations';
import { fitsSituation } from '../src/domain/quickPicks';
import { matchesFit } from '../src/domain/activityFit';
import { fitsStage } from '../src/domain/lessonStage';
import { fitsGrade } from '../src/domain/gradeQuery';
import { WEEKLY_THEMES, inTheme, weeklyTheme } from '../src/domain/weeklyThemes';
import { playableWith } from '../src/domain/ownedGear';
import { PHONE_PLAY_BY_ID } from '../src/domain/phonePlayCatalog';
import { SOLO_ACTIVITIES } from '../src/domain/activityShelves';
import { drawUndone } from '../src/application/doneActivities';
import { activitySearch } from '../src/domain/activitySearch';
import { matchShortcuts } from '../src/domain/featureShortcuts';

/**
 * round 178: 활동 찾기를 검색칸 · 상황 단추 한 줄 · '조건' 하나 · 카드만 남겼다.
 * 새로 고를 것이 생기면 목록 위에 단추를 더하지 말고 '조건' 안에 넣는다. 아래 수를 늘려서 통과시키지 않는다.
 */
const MAX_BEFORE_CARDS = 10;

const LIBRARY = 'src/presentation/ActivityLibrary.tsx';
const read = (path: string) => readFileSync(path, 'utf8');
const enc = encodeURIComponent;
const has = (nodes: readonly HtmlNode[], attr: string) => nodes.filter(n => attr in n.attrs);
const cards = (nodes: readonly HtmlNode[]) => has(nodes, 'data-game-card').map(n => n.attrs['data-game-card']);
const chips = (nodes: readonly HtmlNode[]) => has(nodes, 'data-chosen').map(n => n.attrs['data-chosen']);
const inFold = (n: HtmlNode) => n.parents.some(p => 'data-conditions' in p.attrs);
/** 보이는 채운 단추(접힌 조건과 카드의 '자세히' 안은 빼고). */
const filled = (nodes: readonly HtmlNode[]) => nodes.filter(n => isControl(n) && n.classes.includes('primary') && !inFold(n) && !n.parents.some(p => 'data-card-more' in p.attrs)).map(n => n.text);
/** 목록에 적힌 수('N개 중 12개 표시' 또는 'N개 모두 표시'). */
const total = (nodes: readonly HtmlNode[]) => Number(has(nodes, 'data-list-count')[0]?.text.match(/^\d+/)?.[0] ?? 0);
async function open(path: string, solo = false) {
  const { ActivityLibrary } = await import('../src/presentation/ActivityLibrary');
  return nodesOf(await renderPage(createElement(ActivityLibrary, { solo }), path));
}

/** 목록을 실제로 열어 눌러 본다. 즐겨찾기·해 봤어요는 이 검사 안의 값으로 대신한다. */
async function use(path: string, { stars = [], props = {} }: { stars?: string[]; props?: { solo?: boolean; onSelect?: (g: GameDef) => void; exclude?: (g: GameDef) => boolean } } = {}) {
  const favorites = new Set(stars);
  const part = await openPart(LIBRARY, 'ActivityPicker', { path, props, parts: {
    useActivityFavorites: { FAVORITES_KEY: 'physical_favorites', useActivityFavorites: () => ({ favorites, isFavorite: (id: string) => favorites.has(id), toggleFavorite: (id: string) => { if (!favorites.delete(id)) favorites.add(id); } }) },
    storageSync: { useStorageWatch: () => {} },
    doneActivities: { drawUndone, useDoneActivities: () => ({ isDone: () => false, toggleDone: () => {}, doneKey: 'done' }) },
  } });
  const only = (attr: string, value?: string) => (e: { props: Record<string, unknown> }) => attr in e.props && (value === undefined || e.props[attr] === value);
  let focused = 0;
  return {
    ...part,
    /** 상황 단추 줄에 넘긴 일을 그대로 부른다(단추 자체는 아래 QuickPicks 검사가 누른다). */
    situation: (id: QuickSituationId | null) => part.act(all => (all.find(e => 'onChoose' in e.props)!.props.onChoose as (id: QuickSituationId | null) => void)(id)),
    draw: () => part.act(all => (all.find(e => 'onDraw' in e.props)!.props.onDraw as () => void)()),
    tap: (attr: string, value?: string) => part.press(only(attr, value)),
    pick: (label: string, value: string) => part.act(all => (all.find(e => e.type === 'select' && e.props['aria-label'] === label)!.props.onChange as (e: object) => void)({ target: { value } })),
    /** 초점이 '조건'으로 돌아온 횟수. */
    watchFocus: () => part.act(all => { const fold = all.find(e => e.type === 'summary') as unknown as { ref?: { current: unknown }; props: { ref?: { current: unknown } } }; (fold.props.ref ?? fold.ref)!.current = { focus: () => { focused++; } }; }),
    focused: () => focused,
  };
}

test('활동 찾기: 제목 → 검색칸 → 상황 단추 → 조건 → 카드 차례이고, 카드 앞에 누를 것이 열 개를 넘지 않는다', async () => {
  for (const path of ['/hub', '/hub?view=all', '/hub?collection=phone', `/hub?grade=${enc('3~4학년군')}&where=${enc('교실')}`]) {
    const hub = await open(path), first = hub.findIndex(n => 'data-game-card' in n.attrs);
    const at = [hub.findIndex(n => n.tag === 'h1' && n.text === '활동 찾기'), hub.findIndex(n => n.tag === 'input' && n.attrs.type === 'search'), hub.findIndex(n => n.classes.includes('quick-picks')), hub.findIndex(n => 'data-conditions' in n.attrs), first];
    assert.ok(at.every(i => i >= 0), `${path} ${at}`);
    assert.deepEqual([...at].sort((a, b) => a - b), at, path);
    // 닫힌 '조건' 안과 고른 조건을 지우는 칩은 빼고 센다.
    const before = hub.slice(at[0], first).filter(n => isControl(n) && !(inFold(n) && n.tag !== 'summary') && !('data-chosen' in n.attrs) && !('data-clear-all' in n.attrs));
    assert.ok(before.length <= MAX_BEFORE_CARDS, `${path}: ${before.map(n => n.text || n.tag).join(' | ')}`);
    assert.deepEqual(before.filter(n => n.tag === 'a'), [], '카드 앞에 다른 화면으로 가는 링크를 두지 않는다');
  }
  // 소개 문장과 아래쪽의 다른 화면 모음도 없다.
  const hub = await open('/hub');
  assert.equal(hub.filter(n => n.classes.includes('forest-lead')).length, 0);
  assert.ok(!hub.some(n => /^h[1-6]$/.test(n.tag) && /더 찾기|대백과|지난번에 한 활동/.test(n.text)));
  assert.deepEqual(filled(hub), [], '처음에는 채운 단추가 없다(하나 뽑기를 눌러야 하나 생긴다)');
});

test('고르는 것은 모두 접어 둔 조건 하나에 있고, 주소로 골라 들어와도 저절로 펼치지 않는다', async () => {
  const hub = await open(`/hub?where=${enc('교실')}&stage=main&gear=mine&collection=phone&fav=1`);
  const folds = hub.filter(n => 'data-conditions' in n.attrs);
  assert.equal(folds.length, 1); assert.ok(!('open' in folds[0].attrs));
  const selects = hub.filter(n => n.tag === 'select'), names = selects.map(n => n.attrs['aria-label'] ?? n.parents.at(-1)!.text.split(' ')[0]);
  for (const name of ['어디서', '몇 명이', '몇 분', '활동 영역', '수업 단계', '정렬', '놀이 분류', '활동 강도', '필요 공간']) assert.ok(names.includes(name), name);
  for (const start of ['학년', '사용 기기']) assert.ok(selects.some(n => n.parents.at(-1)!.text.startsWith(start)), start);
  for (const n of selects) assert.ok(inFold(n), n.attrs['aria-label']);
  const inside = hub.filter(n => n.tag === 'button' && inFold(n)).map(n => n.text);
  for (const name of [/함께 협동해요/, /몸을 움직여요/, /리듬을 표현해요/, /준비물 없는 놀이만/, /가진 준비물로만/, /즐겨찾기만/, /이번 주 테마/]) assert.equal(inside.filter(t => name.test(t)).length, 1, String(name));
  const sorts = hub.filter(n => n.tag === 'option' && n.parents.at(-1)!.attrs['aria-label'] === '정렬').map(n => n.text);
  assert.deepEqual(sorts, ['추천 순', '최근에 한 것 먼저', '짧은 것 먼저', '긴 것 먼저', '안 해 본 것 먼저']);
});

test('카드에는 이름 · 한 줄 규칙 · 인원과 시간 · 별 · 활동 열기 · 자세히만 보인다', async () => {
  const hub = await open('/hub'), card = has(hub, 'data-game-card')[0], inside = hub.filter(n => n.parents.includes(card));
  const more = has(inside, 'data-card-more')[0], seen = inside.filter(n => !n.parents.includes(more) || n.tag === 'summary' && n.parents.at(-1) === more);
  const name = seen.find(n => n.tag === 'h3')!.text;
  assert.doesNotMatch(name, /›/, '제목 옆에 꺽쇠를 붙이지 않는다');
  assert.deepEqual(seen.filter(isControl).map(n => n.attrs['aria-label'] ?? n.text), [name, `${name} 즐겨찾기`, '활동 열기', `${name} 자세히`]);
  assert.equal(has(seen, 'data-card-rule').length, 1); assert.match(has(seen, 'data-card-meta')[0].text, /인원 .+시간 \d+분/);
});

test('상황 단추: 누르면 그 상황 번호를, 눌린 것을 다시 누르면 풀림을 알리고, 하나 뽑기는 맨 끝에 있다', async () => {
  const told: (string | null)[] = []; let drawn = 0;
  const row = (chosen: QuickSituationId | null) => openPart('src/presentation/components/QuickPicks.tsx', 'QuickPicks', { props: { chosen, onChoose: (id: QuickSituationId | null) => told.push(id), onDraw: () => { drawn++; } } });
  const free = await row(null), page = await free.page();
  assert.deepEqual(has(page, 'data-quick-situation').map(n => n.attrs['data-quick-situation']), orderedSituations(new Date().getMonth() + 1).map(s => s.id));
  assert.ok(page.every(n => n.tag !== 'button' || !('aria-pressed' in n.attrs) || n.attrs['aria-pressed'] === 'false'));
  assert.equal(page.filter(n => n.tag === 'button').at(-1)!.text, '🎲 하나 뽑기');
  for (const s of QUICK_SITUATIONS) await free.press(e => e.props['data-quick-situation'] === s.id);
  assert.deepEqual(told, QUICK_SITUATIONS.map(s => s.id));
  await free.press(e => 'data-draw-one' in e.props); assert.equal(drawn, 1);
  told.length = 0;
  const pressed = await row('rain');
  assert.deepEqual((await pressed.page()).filter(n => n.attrs['aria-pressed'] === 'true').map(n => n.attrs['data-quick-situation']), ['rain']);
  await pressed.press(e => e.props['data-quick-situation'] === 'rain'); await pressed.press(e => e.props['data-quick-situation'] === 'five');
  assert.deepEqual(told, [null, 'five']);
});

test('상황을 고르면 그 자리에서 목록이 걸러지고 주소에 남으며, 풀면 처음 목록으로 돌아온다', async () => {
  const hub = await use('/hub'), plain = cards(await hub.page());
  for (const { id } of QUICK_SITUATIONS) {
    await hub.situation(id);
    assert.equal(hub.address(), `/hub?situation=${id}`);
    const page = await hub.page(), want = FEATURED_GAMES.filter(g => fitsSituation(g, id));
    assert.ok(want.length >= 3, id); assert.equal(total(page), want.length, id);
    assert.ok(cards(page).every(c => want.some(g => g.type === c)), id);
    assert.deepEqual(page.filter(n => n.attrs['aria-pressed'] === 'true' && 'data-quick-situation' in n.attrs).map(n => n.attrs['data-quick-situation']), [id]);
    assert.deepEqual(chips(page), [], '눌린 단추가 보여 주므로 칩을 또 두지 않는다');
  }
  await hub.situation(null);
  assert.equal(hub.address(), '/hub'); assert.deepEqual(cards(await hub.page()), plain);
});

test('예전 주소가 모두 그대로 열린다: 고른 조건이 칩으로 보이고, 목록의 수가 조건과 같다', async () => {
  const theme = WEEKLY_THEMES.find(t => t.id !== weeklyTheme(new Date()).id)!, low = '1~2학년', mid = '3~4학년군';
  const ALL = AVAILABLE_GAMES, BEST = FEATURED_GAMES, phone = ALL.filter(g => PHONE_PLAY_BY_ID.has(g.type)), play = (g: GameDef) => PHONE_PLAY_BY_ID.get(g.type)!;
  const category = play(phone[0]).category, space = play(phone[0]).space;
  const table: [string, string[], readonly GameDef[], (g: GameDef) => boolean][] = [
    ['', [], BEST, () => true],
    ['view=all', [], ALL, () => true],
    [`where=${enc('교실')}`, ['where'], BEST, g => matchesFit(g, { space: '교실', people: '전체', time: '전체' })],
    [`purpose=${enc('교실에서 해요')}`, ['where'], BEST, g => matchesFit(g, { space: '교실', people: '전체', time: '전체' })],
    [`who=${enc('모둠')}`, ['who'], BEST, g => matchesFit(g, { space: '전체', people: '모둠', time: '전체' })],
    ['minutes=5', ['minutes'], BEST, g => matchesFit(g, { space: '전체', people: '전체', time: '5분 이하' })],
    [`purpose=${enc('함께 협동해요')}`, ['purpose'], BEST, g => g.playMode === '협동'],
    [`purpose=${enc('리듬을 표현해요')}`, ['purpose'], BEST, g => g.domain === '표현'],
    ['gear=mine', ['gear'], BEST, g => playableWith(g, new Set())],
    ['stage=warmup', ['stage'], ALL, g => fitsStage(g, 'warmup')],
    ['stage=cooldown', ['stage'], ALL, g => fitsStage(g, 'cooldown')],
    [`theme=${theme.id}`, ['theme'], ALL, g => inTheme(g, theme.id)],
    [`theme=${theme.id}&view=all`, ['theme'], ALL, g => inTheme(g, theme.id)],
    ['situation=rain', [], BEST, g => fitsSituation(g, 'rain')],
    ['order=short', ['order'], BEST, () => true], ['order=long', ['order'], BEST, () => true], ['order=fresh', ['order'], BEST, () => true],
    [`domain=${enc('표현')}`, ['domain'], BEST, g => g.domain === '표현'],
    [`grade=${enc(mid)}`, ['grade'], BEST, g => fitsGrade(g, mid)],
    [`grade=${enc(low)}`, ['grade'], ALL, g => fitsGrade(g, low)],
    [`device=${enc('태블릿 PC')}`, ['device'], BEST, g => g.devices.includes('태블릿 PC')],
    ['collection=phone', ['collection'], phone, () => true],
    [`collection=phone&category=${enc(category)}`, ['collection', 'category'], phone, g => play(g).category === category],
    [`collection=phone&intensity=${enc('보통')}`, ['collection', 'intensity'], phone, g => play(g).intensity === '보통'],
    [`collection=phone&space=${enc(space)}`, ['collection', 'space'], phone, g => play(g).space === space],
  ];
  for (const [query, want, pool, fits] of table) {
    const page = await open(`/hub?${query}`), count = pool.filter(fits).length;
    assert.ok(count > 0, query); assert.equal(total(page), count, query); assert.deepEqual(chips(page), want, query);
    assert.ok(cards(page).every(id => pool.some(g => g.type === id && fits(g))), query);
  }
  // 검색어 주소
  const found = await open(`/hub?q=${enc('술래')}`);
  assert.equal(found.find(n => n.tag === 'input' && n.attrs.type === 'search')!.attrs.value, '술래'); assert.ok(total(found) > 0 && total(found) < ALL.length);
  // 짧은 것·긴 것 먼저는 순서가 서로 반대쪽에서 시작한다.
  const minutes = (page: readonly HtmlNode[]) => has(page, 'data-card-meta').map(n => Number(n.text.match(/시간 (\d+)분/)![1]));
  const up = minutes(await open('/hub?order=short')), down = minutes(await open('/hub?order=long'));
  assert.deepEqual(up, [...up].sort((a, b) => a - b)); assert.deepEqual(down, [...down].sort((a, b) => b - a)); assert.ok(up[0] < down[0]);
});

test('모르는 값이 적힌 옛 북마크는 없는 것으로 보고 처음 목록을 보여 준다', async () => {
  const plain = cards(await open('/hub'));
  for (const query of ['where=gym2', 'who=x', 'minutes=x', 'situation=snow', 'stage=x', 'theme=x', 'order=x', 'domain=x', 'grade=x', 'device=x', 'purpose=x', 'fav=0', 'gear=x', 'collection=x']) {
    const page = await open(`/hub?${query}`);
    assert.deepEqual(chips(page), [], query); assert.deepEqual(cards(page), plain, query);
  }
});

test('조건을 고르면 주소와 칩에 남고, 칩은 하나씩 지우며, 지운 뒤 초점은 조건으로 돌아온다', async () => {
  const hub = await use('/hub?view=all');
  await hub.watchFocus();
  assert.equal(has(await hub.page(), 'data-clear-all').length, 0);
  await hub.pick('어디서', '교실'); await hub.pick('정렬', 'short');
  assert.deepEqual(chips(await hub.page()), ['where', 'order']); assert.equal(has(await hub.page(), 'data-clear-all').length, 1);
  await hub.tap('data-chosen', 'where');
  assert.equal(hub.address(), '/hub?view=all&order=short'); assert.equal(hub.focused(), 1);
  assert.equal(has(await hub.page(), 'data-clear-all').length, 0, '하나만 남으면 그 칩으로 충분하다');
  await hub.pick('수업 단계', 'warmup'); await hub.situation('classroom'); await hub.tap('data-fav-toggle');
  await hub.act(all => (all.find(e => e.type === 'input' && e.props.type === 'search')!.props.onChange as (e: object) => void)({ target: { value: '술래' } }));
  assert.match(decodeURIComponent(hub.address()), /q=술래/);
  await hub.tap('data-clear-all');
  // 보관함 보기는 조건이 아니라서 남는다.
  assert.equal(hub.address(), '/hub?view=all'); assert.equal(hub.focused(), 2);
  const page = await hub.page();
  assert.equal(page.find(n => n.tag === 'input' && n.attrs.type === 'search')!.attrs.value, ''); assert.deepEqual(chips(page), []); assert.equal(total(page), AVAILABLE_GAMES.length);
});

test('준비물 없는 놀이만: 켜면 주소에 남고, 끄면 그 안에서 고른 분류·강도·공간도 함께 지운다', async () => {
  const hub = await use('/hub');
  await hub.press(e => e.type === 'button' && e.props['aria-pressed'] === false && JSON.stringify(e.props.children).includes('준비물 없는 놀이만'));
  assert.equal(hub.address(), '/hub?collection=phone');
  await hub.pick('활동 강도', '보통'); assert.deepEqual(chips(await hub.page()), ['collection', 'intensity']);
  await hub.tap('data-chosen', 'collection');
  assert.equal(hub.address(), '/hub'); assert.equal(cards(await hub.page()).length, 12);
});

test('즐겨찾기만: 보관함 활동까지 모으고, 방금 별을 끈 카드는 그 자리에 남아 다시 켤 수 있다', async () => {
  const archived = AVAILABLE_GAMES.find(g => !FEATURED_GAMES.includes(g))!.type, best = FEATURED_GAMES[3].type;
  const hub = await use('/hub', { stars: [archived, best] });
  await hub.tap('data-fav-toggle');
  assert.equal(hub.address(), '/hub?fav=1'); assert.deepEqual(cards(await hub.page()).sort(), [archived, best].sort());
  const star = (id: string) => hub.press(e => e.type === 'button' && e.props.className === 'activity-fav' && String(e.props['aria-label']).startsWith(AVAILABLE_GAMES.find(g => g.type === id)!.name));
  await star(archived);
  let page = await hub.page();
  assert.ok(cards(page).includes(archived)); assert.equal(page.find(n => n.classes.includes('activity-fav') && n.parents.some(p => p.attrs['data-game-card'] === archived))!.attrs['aria-pressed'], 'false');
  await star(archived); assert.equal(cards(await hub.page()).length, 2);
  // 껐다가 다시 켜면 별을 끈 것은 빠진다.
  await star(archived); await hub.tap('data-fav-toggle'); await hub.tap('data-fav-toggle');
  assert.deepEqual(cards(await hub.page()), [best]);
  const none = await use('/hub?fav=1'); page = await none.page();
  assert.equal(cards(page).length, 0); assert.match(has(page, 'data-no-favorites')[0].text, /☆를 누르면/);
});

test('이번 주 테마는 조건 안에서 켜고 끄며, 다른 주 테마 주소에서는 눌린 것으로 보이지 않는다', async () => {
  const now = weeklyTheme(new Date()), other = WEEKLY_THEMES.find(t => t.id !== now.id)!;
  const hub = await use('/hub');
  await hub.tap('data-theme-toggle');
  assert.equal(hub.address(), `/hub?theme=${now.id}`);
  const page = await hub.page();
  assert.equal(has(page, 'data-theme-toggle')[0].attrs['aria-pressed'], 'true'); assert.equal(total(page), AVAILABLE_GAMES.filter(g => inTheme(g, now.id)).length);
  await hub.tap('data-theme-toggle'); assert.equal(hub.address(), '/hub');
  assert.equal(has(await open(`/hub?theme=${other.id}`), 'data-theme-toggle')[0].attrs['aria-pressed'], 'false');
  // 어느 주에 열어도 고를 것이 넉넉하다(추천 활동만 보면 하나뿐인 테마가 있어 보관함까지 찾는다).
  for (const t of WEEKLY_THEMES) assert.ok(AVAILABLE_GAMES.filter(g => inTheme(g, t.id)).length >= 10, t.id);
});

test('하나 뽑기: 지금 목록에서 하나를 보여 주고, 채운 단추는 그때 하나만 생긴다', async () => {
  const hub = await use('/hub?situation=classroom');
  await hub.draw();
  const page = await hub.page(), picked = has(page, 'data-picked')[0].attrs['data-picked'];
  assert.ok(fitsSituation(AVAILABLE_GAMES.find(g => g.type === picked)!, 'classroom'));
  assert.deepEqual(filled(page), ['활동 열기']);
  await hub.tap('data-draw-again'); assert.notEqual(has(await hub.page(), 'data-picked')[0].attrs['data-picked'], picked);
  // 고른 조건에 맞지 않게 된 뽑은 활동은 사라진다. 맞는 활동이 없으면 뽑기 단추도 없다.
  await hub.act(all => (all.find(e => e.type === 'input' && e.props.type === 'search')!.props.onChange as (e: object) => void)({ target: { value: '없는활동이름zz' } }));
  const empty = await hub.page(); assert.equal(has(empty, 'data-picked').length, 0); assert.equal(has(empty, 'data-draw-one').length, 0);
});

test('수업방 만들기에서 고를 때도 모양이 같고, 카드나 뽑은 활동에서 바로 고른다', async () => {
  const chosen: string[] = [], exclude = (g: GameDef) => g.type.startsWith('sig-');
  const picker = await use('/teacher/setup?situation=classroom', { props: { onSelect: g => { chosen.push(g.type); }, exclude } });
  let page = await picker.page();
  assert.equal(has(page, 'data-quick-situation').length, QUICK_SITUATIONS.length); assert.equal(has(page, 'data-conditions').length, 1);
  assert.equal(total(page), FEATURED_GAMES.filter(g => !exclude(g) && fitsSituation(g, 'classroom')).length);
  assert.ok(cards(page).every(id => !id.startsWith('sig-')));
  assert.equal(page.filter(n => n.tag === 'button' && n.text === '이 활동 선택').length, cards(page).length); assert.deepEqual(filled(page), [], '카드마다 채운 단추를 두지 않는다');
  await picker.draw(); page = await picker.page(); assert.deepEqual(filled(page), ['이 활동 선택']);
  const picked = has(page, 'data-picked')[0].attrs['data-picked'];
  await picker.press(e => e.type === 'button' && e.props.className === 'primary');
  assert.deepEqual(chosen, [picked]);
  // 고르는 화면에서는 활동을 여는 링크가 없다(만들던 수업방을 잃지 않게).
  assert.equal(page.filter(n => n.tag === 'a' && /^\/(play|hub)/.test(n.attrs.href)).length, 0);
});

test('혼자 하기(/solo)는 상황 단추 없이 접힌 조건만 같고, 채운 단추는 5분 코스 시작 하나다', async () => {
  const solo = await open('/solo', true);
  assert.equal(has(solo, 'data-quick-situation').length, 0); assert.equal(has(solo, 'data-draw-one').length, 0);
  assert.equal(has(solo, 'data-conditions').length, 1); assert.equal(has(solo, 'data-solo-course-link').length, 1);
  assert.equal(total(solo), SOLO_ACTIVITIES.length);
  for (const attr of ['data-stage-filter', 'data-gear-toggle', 'data-theme-toggle']) assert.equal(has(solo, attr).length, 0, attr);
  const css = cssOf(LIBRARY), fill = (n: HtmlNode, dark: boolean) => styleOf(css, n, 'background', '', dark).at({ width: 390, height: 844 });
  const records = solo.find(n => n.tag === 'a' && n.attrs.href === '/records' && n.parents.some(p => p.classes.includes('forest-hero-actions')))!;
  for (const dark of [false, true]) assert.equal(fill(records, dark), 'var(--ui-paper)');
});

test('없앤 자리에만 있던 원리 체험은 대표 원정 카드에서 열린다', async () => {
  const { FlagshipCollection } = await import('../src/presentation/flagship/FlagshipCollection');
  const links = nodesOf(await renderPage(createElement(FlagshipCollection), '/expeditions')).filter(n => n.tag === 'a' && n.attrs.href.startsWith('/try/'));
  assert.deepEqual(links.map(n => [n.attrs.href, n.text]), [['/try/map', '원리 체험하기 →'], ['/try/loop', '원리 체험하기 →']]);
});

test('쓰지 않게 된 조각은 파일도, 부르는 곳도, 모양도 남지 않았다', () => {
  for (const name of ['HubMoreSections.tsx', 'MyActivities.tsx', 'MyActivities.css', 'FeaturedExperiences.tsx']) assert.ok(!existsSync(`src/presentation/components/${name}`), name);
  const page = read(LIBRARY), css = ['src/presentation/ActivityLibrary.css', 'src/presentation/components/QuickPicks.css', 'src/presentation/EntryCards.css', 'src/presentation/PlayExperiences.css', 'src/presentation/ForestTheme.css', 'src/presentation/ui.css'].map(read).join('\n');
  assert.doesNotMatch(page, /HubMoreSections|MyActivities|FeaturedExperiences|libraryLead/);
  assert.doesNotMatch(css, /hub-more|my-activities|featured-experiences|library-places|quick-picks-(?:list|more|situations)/);
  // 없앤 수업 방식 고르기 화면(/teacher)의 카드 모양과, 예전 학생 입장 카드의 모양.
  assert.doesNotMatch(css + read('src/presentation/LessonShell.css'), /\.lesson-(?:new|resume|aids|icon|action|secondary|section-label|steps)\b|\.student-choice/);
});

test('이름으로만 갈 수 있게 된 특별 활동 화면은 그 안의 기능 이름 어느 것으로 찾아도 바로가기에 나온다', () => {
  for (const q of ['특별 활동', '3분 챌린지', '땀방이 키우기', '체육 MBTI', '쿨다운 루틴', '모션 감지', '2인 배틀', '청백 배틀', '스테이션', '배지', '배지 도감', '별명', '활동 뽑기', '워밍업 룰렛']) {
    const hits = matchShortcuts(q, 4, AVAILABLE_GAMES.some(activitySearch(q)));
    assert.ok(hits.some(s => s.to === '/hub/extras'), `${q}: ${hits.map(s => s.id)}`);
  }
});

test('상황 단추 때문에 검색 결과가 없으면 그렇게 말하고, 누르면 검색어는 남긴 채 상황만 풀린다', async () => {
  const hub = await use(`/hub?situation=classroom&q=${enc('축구')}`), page = await hub.page(), drop = has(page, 'data-drop-situation');
  assert.equal(cards(page).length, 0); assert.equal(drop.length, 1);
  const count = Number(drop[0].text.match(/^‘교실에서’ 빼고 찾기 \((\d+)개\)$/)![1]); assert.ok(count > 0);
  assert.equal(page.some(n => n.tag === 'p' && /맞는 활동이 없어요/.test(n.text)), false, '학년이나 다른 조건 탓으로 돌리지 않는다');
  await hub.watchFocus(); await hub.tap('data-drop-situation'); assert.equal(hub.focused(), 1, '누른 단추가 사라져도 키보드 위치는 조건에 남는다');
  assert.equal(decodeURIComponent(hub.address()), '/hub?q=축구'); assert.equal(total(await hub.page()), count);
  // 상황과 관계없이 없는 말이면 단추도 없다.
  assert.equal(has(await open(`/hub?situation=classroom&q=${enc('없는활동이름')}`), 'data-drop-situation').length, 0);
});

test('이 기기에서 연 활동이 없으면 최근 순으로 골라도 그렇게 말하고, 보관함까지 펼치지 않는다', async () => {
  const page = await open('/hub?order=recent');
  assert.match(has(page, 'data-no-recent')[0].text, /아직 이 기기에서 연 활동이 없어요/); assert.equal(total(page), total(await open('/hub')));
  assert.equal(has(await open('/hub'), 'data-no-recent').length, 0);
});

test('화면이 다시 그려지기 전에 이어서 골라도 방금 지운 조건이 되살아나지 않는다(활동 찾기·종목 교실)', async () => {
  const hub = await use('/hub?fav=1&where=' + enc('교실'), { stars: ['sig-move-bingo'] });
  // 같은 그림에서 두 번 누른다: 즐겨찾기 칩을 지우고 곧바로 정렬을 고른다.
  await hub.act(all => {
    (all.find(e => e.props['data-chosen'] === 'fav')!.props.onClick as () => void)();
    (all.find(e => e.type === 'select' && e.props['aria-label'] === '정렬')!.props.onChange as (e: object) => void)({ target: { value: 'recent' } });
  });
  assert.equal(decodeURIComponent(hub.address()), '/hub?where=교실&order=recent');
  // 반 목록과 반별 메달은 다른 파일의 훅이라(round 209) 여기서는 빈 것으로 대신한다. 조건 고르기와는 상관없다.
  const medalStore = { ...(await import('../src/application/medalStore')), useTally: () => ({ key: 'physical_class_medals_v1', tally: {}, setTally() {} }) };
  const roster = await import('../src/application/classRosterStore'), classRosterStore = { ...roster, useClassRoster: roster.getRoster };
  const sports = await openPart('src/presentation/SportsClassroom.tsx', 'SportsClassroom', { path: '/sports?grade=1-2', parts: { storageSync: { useStorageWatch: () => {} }, medalStore, classRosterStore } });
  await sports.act(all => {
    (all.find(e => e.type === 'select' && e.props['aria-label'] === '학년군')!.props.onChange as (e: object) => void)({ target: { value: 'all' } });
    (all.filter(e => e.type === 'button' && 'aria-pressed' in e.props).at(-1)!.props.onClick as () => void)();
  });
  assert.match(sports.address(), /^\/sports\?filter=[a-z-]+$/);
});
