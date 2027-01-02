// 휴대폰·태블릿 크기에서 주요 화면이 옆으로 넘치지 않고, 오류 없이 열리는지 본다(로컬 미리보기 전용).
// 처음 화면은 입구 셋이 첫 화면에 들어오고 단추가 다시 늘지 않는지도 센다(round 176, round 179에 새 모양으로 바꿨다).
// 혼자 하기(/solo)는 주소에 수업방 정보가 붙어 있어도 수업 서버를 부르지 않는지도 함께 본다.
// 예전 mobile-device-audit·solo-mode-smoke가 보던 것 가운데 지금 화면에도 맞는 부분만 남겼다.
//   node scripts/mobile-layout-smoke.cjs http://127.0.0.1:4173
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const base = (process.argv[2] || process.env.AUDIT_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)) throw new Error('로컬 미리보기 주소에서만 돌려요: ' + base);
/**
 * 처음 화면: 배너 → 입구 셋 → 오늘 해 볼 활동 → 앱이 맡는 일·이런 날엔. 새 기능이 생겨도 여기에는 단추를 더하지 않는다(전에는 한 줄씩 늘어 8개가 31개가 되었다).
 * MAX는 화면에 보이는 누를 것의 수('본문으로 건너뛰기' 빼고)다. 늘려서 통과시키지 말고 새 단추를 활동 찾기·수업 도구·이용 안내로 옮긴다.
 * inside는 스크롤하지 않은 첫 화면에 통째로 들어와야 하는 입구의 수, cards는 그림 카드의 그림까지 첫 화면에 보이는지다. phone은 폰·태블릿처럼(터치, 폰 화면 배율) 여는 크기다.
 */
const TITLE = '오늘 체육, 바로 시작해요', MAX = 28; // round 189: 소개 영상 단추를 다시 켜서 27개에서 하나 늘었다.
/** 배너의 안내 한 줄(맑은 하늘 시안에서 세 줄을 하나로 줄였다). 무슨 앱인지 처음 온 선생님이 읽는 글이라 어느 크기에서나 배너 안에 다 보여야 한다. */
const LINES = ['TV만 켜면 40분 수업이 준비돼요.'];
// round 200: 어느 기기에서나 입구 셋의 차례가 같다. 세운 폰에서도 셋이 모두 첫 화면에 들어온다(폭 320px의 아주 작은 폰만 첫 입구까지).
const DOORS = { '혼자 해보기': '/solo', '수업 시작': '/today?new=1', '학생 들어가기': '/lobby' };
const FIRST_SCREENS = [
  { width: 1920, height: 1080, inside: 3, cards: true }, { width: 1366, height: 768, inside: 3, cards: true }, { width: 1280, height: 720, inside: 3, cards: true },
  { width: 390, height: 844, inside: 3, phone: true }, { width: 390, height: 664, inside: 3, phone: true }, { width: 360, height: 640, inside: 3, phone: true }, { width: 320, height: 568, inside: 1, phone: true },
  // 모양이 바뀌는 경계: 눕힌 폰은 900px보다 넓어도 낮고, 900px를 막 넘은 창은 셋이 나란하다.
  { width: 915, height: 412, inside: 3, phone: true }, { width: 901, height: 700, inside: 3 }, { width: 820, height: 1180, inside: 3, cards: true, phone: true },
  // 교실 TV: TV 모드에 글씨 '더 크게'까지 켜도 입구 셋이 첫 화면에 들어온다. 폰에서 TV 모드를 켜도 이름이 잘리지 않는다.
  { width: 1366, height: 625, inside: 3, tv: true, scale: 'xlarge' }, { width: 1024, height: 768, inside: 3, tv: true, scale: 'xlarge' }, { width: 390, height: 844, inside: 3, phone: true, tv: true },
];
const VIEWPORTS = [[320, 568], [360, 800], [390, 844], [430, 932], [667, 375], [844, 390], [768, 1024]];
// round 176: /start-lesson은 없앴다(오늘 수업으로 간다). 거기 있던 '세 순간'은 /manual(이용 안내)로, 다른 준비 방법은 /today의 '바꾸기' 안으로 옮겨 그 화면들을 잰다.
const ROUTES = ['/', '/manual/student', '/hub', '/today', '/today?new=1', '/tools', '/solo', '/solo/more', '/solo/kind/battle', '/solo/friends', '/solo/kind/make', '/solo/play/solo-battle-rps', '/solo/play/solo-record-cups', '/solo/play/solo-make-dance', '/manual', '/checks', '/checks?tab=sound', '/checks?tab=display', '/privacy', '/teacher'];

(async () => {
  const channel = process.env.BROWSER_CHANNEL;
  const browser = await chromium.launch({ headless: true, ...(channel && channel !== 'chromium' ? { channel } : {}) });
  const failures = [], firstScreens = [];
  let checked = 0;
  try {
    for (const [width, height] of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      // 활동 찾기의 '⭐ 즐겨찾기만'과 '최근에 한 것 먼저'도 함께 재도록 네 개씩 넣어 둔다.
      await context.addInitScript(() => { try { localStorage.setItem('physical_background_music_v1', 'off'); for (const key of ['physical_recent_activities_v1', 'physical_favorites']) localStorage.setItem(key, JSON.stringify(['sig-signal-captain', 'sig-boss-raid', 'sig-move-bingo', 'sig-memory-relay'])); } catch { /* 저장이 막혀도 계속 */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const route of ROUTES) {
        errors.length = 0;
        await page.goto(base + route, { waitUntil: 'domcontentloaded' });
        await page.locator('main, [role="main"], h1').first().waitFor({ timeout: 15000 });
        await page.waitForTimeout(250);
        // 접어 둔 '바꾸기' 안도 옆으로 넘치지 않는지 펼쳐서 잰다(전에는 모두 펼쳐져 있어 함께 재던 칸이다).
        if (route.startsWith('/today')) { await page.locator('[data-today-change] > summary').click(); await page.locator('[data-today-change][open] [data-week-link]').waitFor(); }
        // round 178: 지난 활동·즐겨찾기 줄은 '조건' 안의 정렬과 단추가 되었다. 조건을 펼치고 상황·즐겨찾기를 눌러, 칩까지 다 보이는 채로 넘침을 잰다.
        // (줄이 화면보다 길어 좁은 폰에서 페이지가 169px 넘친 적이 있다. 이제 상황 단추와 칩은 다음 줄로 넘어간다.)
        if (route === '/hub') {
          await page.locator('[data-conditions] > summary').click(); await page.locator('[data-fav-toggle]').click(); await page.locator('[data-chosen="fav"]').waitFor();
          const kept = await page.locator('[data-game-card]').count();
          if (kept !== 4) failures.push(`${width}x${height} /hub: 즐겨찾기만 보기에 활동이 ${kept}개예요(4개여야 해요)`);
          await page.locator('[data-fav-toggle]').click(); await page.locator('[data-sort]').selectOption('recent'); await page.locator('[data-chosen="order"]').waitFor();
          const last = await page.locator('[data-game-card]').evaluateAll(cards => cards.slice(0, 4).map(c => c.dataset.gameCard));
          if (last.join() !== 'sig-signal-captain,sig-boss-raid,sig-move-bingo,sig-memory-relay') failures.push(`${width}x${height} /hub: 최근에 한 것이 맨 앞이 아니에요(${last.join()})`);
          await page.locator('[data-quick-situation="classroom"]').click(); await page.locator('[data-clear-all]').waitFor();
          const out = await page.locator('.activity-tools-scope :is(button, select, summary)').evaluateAll((all, width) => all.filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > width + 1); }).map(e => e.textContent.trim().slice(0, 20)), width);
          if (out.length) failures.push(`${width}x${height} /hub: 화면 밖으로 나간 단추가 있어요(${out.join(', ')})`);
        }
        // 폰 화면에서는 내용이 넘치면 innerWidth도 함께 늘어나(축소해서 다 보여 준다) 견주어도 늘 0이다. 그래서 기기 폭과 견준다.
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth) - width;
        if (overflow > 1) failures.push(`${width}x${height} ${route}: 옆으로 ${overflow}px 넘쳐요`);
        if (errors.length) failures.push(`${width}x${height} ${route}: ${errors.join(' | ')}`);
        checked++;
      }
      await context.close();
    }

    // 기록이 쌓인 우리 반 기록: 휴대폰에서 활동 이름이 한두 글자씩 끊기지 않고, 숫자는 한 줄이며, 내보내기 단추가 하나만 남는 줄이 없다.
    for (const [width, scale] of [[320, 'normal'], [360, 'normal'], [412, 'large'], [360, 'xlarge']]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      await context.addInitScript(scale => {
        localStorage.setItem('physical_text_scale_v1', scale);
        const ids = ['phone-play-001', 'phone-play-015', 'musical_freeze', 'course-out-target', 'sig-signal-captain'], now = Date.now();
        localStorage.setItem('physical_class_progress_v1', JSON.stringify({ version: 2, reasons: [], plays: ids.flatMap(id => [1, 2, 3].map(n => ({ id, at: now - n, play: id + n }))), votes: ids.flatMap(id => [1, 2, 3, 9].map(n => ({ id, at: now - n, vote: n === 1 ? 'down' : 'up', play: id + n }))) }));
      }, scale);
      const page = await context.newPage();
      for (const route of ['/class-progress', '/class-progress?tab=term']) {
        const at = `${width}(${scale}) ${route}`;
        await page.goto(base + route, { waitUntil: 'domcontentloaded' });
        await page.locator('.cp-count-table tbody tr').nth(4).waitFor({ timeout: 15000 });
        await page.evaluate(() => document.fonts.ready);
        const bad = await page.evaluate(() => {
          const lines = e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter(b => b.width > 1).map(b => Math.round(b.bottom / 8))).size; };
          const rows = [...document.querySelectorAll('.cp-count-table tbody tr')], buttons = [...document.querySelectorAll('.export-menu button')].map(b => Math.round(b.getBoundingClientRect().top));
          return { names: rows.filter(r => lines(r.querySelector('th')) > 2 || r.querySelector('th').clientWidth < r.clientWidth * .9).map(r => r.querySelector('th').textContent), numbers: [...document.querySelectorAll('.cp-count-table td')].filter(d => d.offsetWidth && lines(d) > 1).length, alone: buttons.filter(y => buttons.filter(o => o === y).length < 2).length };
        });
        if (bad.names.length) failures.push(`${at}: 활동 이름이 좁은 칸에서 끊겨요(${bad.names.join(', ')})`);
        if (bad.numbers) failures.push(`${at}: 숫자 칸 ${bad.numbers}개가 두 줄이에요`);
        if (bad.alone) failures.push(`${at}: 내보내기 단추가 혼자 남은 줄이 있어요`);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth) - width;
        if (overflow > 1) failures.push(`${at}: 옆으로 ${overflow}px 넘쳐요`);
      }
      await context.close();
    }

    // 처음 화면: 입구가 첫 화면에 들어오고, 모든 단추가 크고 가려지지 않으며, 누를 것이 다시 늘지 않는다.
    for (const { width, height, inside, cards = false, phone = false, tv = false, scale } of FIRST_SCREENS) {
      const size = `${width}x${height}${tv ? ' TV 모드' : ''}${scale ? ' 더 크게' : ''}`, at = `${size} 처음 화면`;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
      await context.addInitScript(({ tv, scale }) => { if (tv) localStorage.setItem('physical_tv_mode_v1', 'on'); if (scale) localStorage.setItem('physical_text_scale_v1', scale); }, { tv, scale });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/', { waitUntil: 'networkidle' });
      await page.locator('h1').first().waitFor({ timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      const seen = await page.evaluate(({ width, height }) => {
        // 그려진 것은 모두 센다(투명하거나 화면 밖에 두어도 Tab으로 닿으면 누를 것이다).
        const drawn = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
        const name = e => (e.querySelector('strong')?.innerText || e.getAttribute('aria-label') || e.innerText || e.textContent).trim().replace(/\s+/g, ' ');
        const controls = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])')].filter(e => drawn(e) && !e.matches('.skip-link'));
        const page = document.documentElement;
        const first = [...document.querySelectorAll('[data-home-door]')].filter(drawn).map(e => { const r = e.getBoundingClientRect(); return { name: name(e), to: e.getAttribute('href'), inside: r.left >= 0 && r.top >= 0 && r.right <= width && r.bottom <= height }; });
        const art = [...document.querySelectorAll('.home-picture-art')].map(e => e.getBoundingClientRect().bottom);
        // 글자가 실제로 그려지는 자리. 칸(요소)의 크기만 재면 칸보다 긴 글자가 나가거나 잘려도 모른다.
        const spills = (e, box) => { const range = document.createRange(), texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let t; (t = texts.nextNode());) if (t.data.trim() && drawn(t.parentElement)) { range.selectNodeContents(t); const own = t.parentElement.getBoundingClientRect(); for (const r of range.getClientRects()) if (r.width > 1 && (r.right > box.right + 1 || r.left < box.left - 1 || r.bottom > box.bottom + 1 || r.right > own.right + 1)) return true; } return false; };
        // 머리글 단추의 이름도 TV 모드에서 잘린 적이 있다.
        const head = [...document.querySelectorAll('header .icon-toolbar :is(a, button)')].filter(e => drawn(e) && spills(e, e.getBoundingClientRect())).map(name);
        // 아래쪽 단추는 그 자리로 내려가서 잰다.
        const each = controls.filter(e => e.closest('main')).map(e => {
          e.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          // 이름이 칸 밖으로 나가 잘리거나 옆 칸을 덮지 않는지.
          const cut = spills(e, r) || [e, ...e.querySelectorAll('*')].some(x => drawn(x) && !x.closest('svg') && (x.getBoundingClientRect().right > r.right + 1 || x.getBoundingClientRect().left < r.left - 1));
          return { name: name(e), height: r.height, width: r.width, wide: r.left >= 0 && r.right <= width, open: !!hit && (e === hit || e.contains(hit)), cut };
        });
        window.scrollTo(0, 0);
        const sky = document.querySelector('.home-sky').getBoundingClientRect(), words = document.querySelector('.home-sky-text').getBoundingClientRect(), lines = [...document.querySelectorAll('.home-sky-text p > span')].map(e => ({ text: e.innerText.trim(), cut: !drawn(e) || spills(e, sky) || spills(e, words) || sky.bottom > height }));
        return { lines, title: document.querySelector('h1').innerText.trim().replace(/\s+/g, ' '), controls: controls.map(name), first, art, each, head, side: page.scrollWidth - width };
      }, { width, height });
      if (seen.title !== TITLE) failures.push(`${at}: 제목이 달라요(${seen.title})`);
      if (JSON.stringify(seen.lines.map(l => l.text)) !== JSON.stringify(LINES)) failures.push(`${at}: 배너의 안내가 달라요(${seen.lines.map(l => l.text).join(' / ')})`);
      for (const l of seen.lines) if (l.cut) failures.push(`${at}: 배너의 '${l.text}'가 첫 화면의 배너 밖으로 나가요`);
      const got = Object.fromEntries(seen.first.map(a => [a.name, a.to]));
      if (JSON.stringify(got) !== JSON.stringify(DOORS)) failures.push(`${at}: 입구가 달라요(${JSON.stringify(got)})`);
      const missing = seen.first.slice(0, inside).filter(a => !a.inside);
      if (missing.length) failures.push(`${at}: 첫 화면에 다 들어오지 않는 입구가 있어요(${missing.map(a => a.name).join(', ')})`);
      if (cards && !(seen.art.length === 4 && seen.art.every(bottom => bottom <= height))) failures.push(`${at}: 그림 카드의 그림이 첫 화면에 다 보이지 않아요(${seen.art.join()})`);
      if (seen.controls.length > MAX) failures.push(`${at}: 누를 것이 ${seen.controls.length}개로 늘었어요(많아도 ${MAX}개): ${seen.controls.join(' · ')}`);
      if (seen.controls.length < 20) failures.push(`${at}: 누를 것이 ${seen.controls.length}개뿐이에요. 세는 방법을 확인해 주세요`);
      for (const a of seen.each) {
        if (a.height < 44 || a.width < 44) failures.push(`${at}: '${a.name}' 단추가 작아요(${a.width}x${a.height})`);
        if (!a.wide) failures.push(`${at}: '${a.name}' 단추가 창 옆으로 나가요`);
        if (!a.open) failures.push(`${at}: '${a.name}' 단추를 다른 것이 가려요`);
        if (a.cut) failures.push(`${at}: '${a.name}' 글이 칸 밖으로 나가요`);
      }
      if (seen.head.length) failures.push(`${at}: 머리글 단추의 이름이 잘려요(${seen.head.join(', ')})`);
      if (seen.side > 1) failures.push(`${at}: 옆으로 ${seen.side}px 넘쳐요`);
      if (errors.length) failures.push(`${at}: ${errors.join(' | ')}`);
      firstScreens.push(`${size}:${seen.controls.length}`);
      await context.close();
    }

    // 혼자 하기: 수업방 주소가 붙어 있어도 수업 서버(Supabase)·교사 API를 부르지 않는다.
    const solo = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const calls = [];
    await solo.route(url => /supabase\.(co|in)|\/api\/teacher/.test(url.href), route => { calls.push(route.request().method() + ' ' + route.request().url()); return route.fulfill({ status: 503, body: '{}' }); });
    const soloPage = await solo.newPage();
    const soloErrors = [];
    soloPage.on('pageerror', error => soloErrors.push(error.message));
    await soloPage.goto(base + '/solo/play/stopwatch?room=11111111-1111-4111-8111-111111111111&group=22222222-2222-4222-8222-222222222222&guided=1&mission=test');
    await soloPage.getByRole('button', { name: /시작/ }).first().waitFor({ timeout: 15000 });
    await soloPage.waitForTimeout(1500);
    assert.equal(new URL(soloPage.url()).pathname, '/solo/play/stopwatch');
    if (calls.length) failures.push('혼자 하기가 수업 서버를 불렀어요: ' + calls.slice(0, 3).join(', '));
    if (soloErrors.length) failures.push('혼자 하기 오류: ' + soloErrors.join(' | '));
    await solo.close();
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
  console.log(JSON.stringify({ base, viewports: VIEWPORTS.length, routes: ROUTES.length, checked, firstScreens, soloIsolated: true }));
})().catch(error => { console.error(error); process.exit(1); });
