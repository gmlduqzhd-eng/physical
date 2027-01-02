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
// round 176: /start-lesson은 없앴다(오늘 수업으로 간다). 거기 있던 '세 순간'은 /guide로, 다른 준비 방법은 /today의 '바꾸기' 안으로 옮겨 그 화면들을 잰다.
const ROUTES = ['/', '/guide', '/hub', '/today', '/today?new=1', '/tools', '/solo', '/solo/more', '/solo/kind/battle', '/solo/friends', '/solo/kind/make', '/solo/play/solo-battle-rps', '/solo/play/solo-record-cups', '/solo/play/solo-make-dance', '/manual', '/checks', '/checks?tab=sound', '/checks?tab=display', '/privacy', '/teacher'];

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

    // round 203: 휴대폰·태블릿에서 놀이를 시작하고 진행하는 화면.
    //  ▶ 시작은 스크롤하지 않아도 보이고, 위쪽은 폰에서 한 줄이며, 로그인한 선생님의 단추 이름이 잘리지 않는다.
    //  대표 놀이는 이름이 다 보이고, 세운 화면에서는 신호 칸이 남는 높이를 쓰고, 눕힌 폰에서는 판이 점수 칸에 가려지지 않는다.
    const PLAY_SCREENS = [{ width: 360, height: 640 }, { width: 390, height: 664 }, { width: 844, height: 340 }, { width: 744, height: 1026 }, { width: 820, height: 1106 }, { width: 1024, height: 1292 }];
    for (const { width, height } of PLAY_SCREENS) {
      const at = `${width}x${height}`, short = height < 500, phone = short || width < 600, upright = height > width;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      await context.route(url => url.pathname === '/api/teacher', route => route.fulfill({ json: { authenticated: true } }));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const route of ['/', '/hub', '/today']) {
        await page.goto(base + route); await page.locator('.teacher-status-chip').waitFor({ timeout: 15000 }); await page.evaluate(() => document.fonts.ready);
        const cut = await page.locator('.icon-toolbar span').evaluateAll(all => all.filter(e => e.getBoundingClientRect().width > 2 && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
        if (cut.length) failures.push(`${at} ${route}: 로그인한 선생님의 위쪽 단추 이름이 잘려요(${cut.join(', ')})`);
      }
      if (phone) for (const id of ['course-again-roll', 'course-again-balance', 'think-go-stop']) {
        await page.goto(`${base}/play/${id}`);
        const start = page.locator('[data-course-start], [data-think-start]'); await start.waitFor({ timeout: 15000 });
        const box = await start.boundingBox();
        if (box.y + box.height > height + 1) failures.push(`${at} ${id}: '▶ 시작'이 첫 화면에 없어요`);
        const head = await page.evaluate(() => document.querySelector('.gameplay-toolbar').getBoundingClientRect().bottom);
        if (head > 64) failures.push(`${at} ${id}: 놀이 위쪽이 한 줄이 아니에요(${Math.round(head)}px)`);
      }
      for (const id of ['sig-surprise-freeze', 'sig-boss-raid', 'sig-move-bingo', 'sig-memory-relay', 'sig-stage-show']) {
        await page.goto(`${base}/play/${id}`); await page.locator('.fun-start').click();
        for (let i = 0; i < 4 && !(await page.locator('.fun-arena[data-phase="play"]').count()); i++) { await page.locator('.fun-controls [data-command="next"]').first().click(); await page.waitForTimeout(900); }
        const seen = await page.evaluate(() => {
          const arena = document.querySelector('.fun-arena'), box = s => arena.querySelector(s)?.getBoundingClientRect(), title = arena.querySelector('.fun-head h1'), signal = box('.fun-signal'), panel = box('.fun-panel');
          const words = document.createRange(); words.selectNodeContents(title); const name = words.getBoundingClientRect();
          const dock = [...document.querySelectorAll('.fun-dock button')].map(e => e.getBoundingClientRect()).some(r => name.left < r.right && r.left < name.right && name.top < r.bottom && r.top < name.bottom);
          const cells = [...arena.querySelectorAll('.sig-bingo-cell, .sig-mem-tile, .sig-boss')].map(e => e.getBoundingClientRect().bottom), board = (box('.fun-scoreboard') ?? box('.fun-controls')).top;
          return { cut: title.scrollWidth > title.clientWidth + 1 || dock, signal: signal.height / innerHeight, panel: !!panel, scroll: arena.scrollHeight - arena.clientHeight, hidden: cells.filter(b => b > board + 2).length };
        });
        if (seen.cut) failures.push(`${at} ${id}: 놀이 이름이 잘리거나 단추에 가려요`);
        if (upright && !seen.panel && seen.signal < .55) failures.push(`${at} ${id}: 신호 칸이 화면의 ${Math.round(seen.signal * 100)}%뿐이에요`);
        if (short && (seen.scroll > 2 || seen.hidden)) failures.push(`${at} ${id}: 눕힌 폰에서 판이 점수 칸 아래로 들어가요(${seen.hidden}칸, ${seen.scroll}px)`);
      }
      // 아이폰은 글씨가 16px보다 작은 고르기 칸을 누르면 화면을 저절로 키운다.
      for (const id of ['phone-play-018', 'expedition-boss']) {
        await page.goto(`${base}/play/${id}`); await page.locator('select').first().waitFor({ state: 'attached', timeout: 15000 });
        const small = await page.locator('select').evaluateAll(all => all.filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).length);
        if (small) failures.push(`${at} ${id}: 글씨가 16px보다 작은 고르기 칸이 있어요(${small}개)`);
      }
      // 수업 막대의 '다음 ▶'이 묻는 줄: 눕힌 폰과 태블릿에서는 물음과 단추 셋이 한 줄에 있다.
      if (width > 520) {
        await page.goto(base + '/today?new=1'); await page.locator('[data-lesson-start], button:has-text("수업 시작"), a:has-text("수업 시작")').first().click();
// 첫 활동은 그날 계획에 따라 달라지므로 늘 같은 놀이로 바꿔 잰다.
        await page.locator('.today-bar').waitFor({ timeout: 15000 });
        await page.evaluate(() => { const run = JSON.parse(sessionStorage.physical_today_run_v1); run.plan.stages[run.index].gameId = 'sig-signal-captain'; sessionStorage.physical_today_run_v1 = JSON.stringify(run); });
        await page.goto(`${base}/play/sig-signal-captain`); await page.locator('.fun-start').click(); await page.locator('.fun-arena').waitFor({ timeout: 15000 }); await page.waitForTimeout(3000);
        await page.locator('.today-bar [data-lesson-next], .today-bar-next').first().click(); await page.locator('.today-bar-ask').waitFor();
        const rows = await page.locator('.today-bar-ask > :is(span, button)').evaluateAll(all => new Set(all.map(e => { const r = e.getBoundingClientRect(); return Math.round((r.top + r.height / 2) / 12); })).size);
        if (rows > 1) failures.push(`${at}: 수업 막대의 확인 줄이 ${rows}줄로 흩어져요`);
      }
      if (errors.length) failures.push(`${at} 놀이 화면: ${errors.join(' | ')}`);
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
