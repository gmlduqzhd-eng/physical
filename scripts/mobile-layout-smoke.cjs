// 휴대폰·태블릿 크기에서 주요 화면이 옆으로 넘치지 않고, 오류 없이 열리는지 본다(로컬 미리보기 전용).
// 처음 화면은 한 화면에 다 들어오고 단추가 다시 늘지 않는지도 센다(round 176).
// 혼자 하기(/solo)는 주소에 수업방 정보가 붙어 있어도 수업 서버를 부르지 않는지도 함께 본다.
// 예전 mobile-device-audit·solo-mode-smoke가 보던 것 가운데 지금 화면에도 맞는 부분만 남겼다.
//   node scripts/mobile-layout-smoke.cjs http://127.0.0.1:4173
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const base = (process.argv[2] || process.env.AUDIT_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)) throw new Error('로컬 미리보기 주소에서만 돌려요: ' + base);
/**
 * 처음 화면: 질문 하나와 그 답만 둔다. 새 기능이 생겨도 여기에는 단추를 더하지 않는다(전에는 한 줄씩 늘어 8개가 31개가 되었다).
 * max는 화면에 보이는 누를 것의 수('본문으로 건너뛰기' 빼고)다. 늘려서 통과시키지 말고 새 단추를 활동 찾기·수업 도구·이용 안내로 옮긴다.
 * scroll이 false인 크기에서는 위아래로도 밀리지 않아야 한다. phone은 폰·태블릿처럼(터치, 폰 화면 배율) 여는 크기다.
 */
const WIDE = { title: '몇 학년 체육이에요?', max: 12, answers: { '1~2학년': '/today?grade=1~2학년', '3~4학년': '/today?grade=3~4학년군', '5~6학년': '/today?grade=5~6학년군', '학생 들어가기': '/lobby', '활동 찾기': '/hub', '수업 도구': '/tools?tool=timer' } };
const NARROW = { title: '누구예요?', max: 10, answers: { '학생이에요': '/lobby', '선생님이에요': '/today?new=1', '활동 찾기': '/hub', '수업 도구': '/tools?tool=timer' } };
const FIRST_SCREENS = [
  { width: 1366, height: 768, ...WIDE, scroll: false }, { width: 1280, height: 720, ...WIDE, scroll: true },
  { width: 390, height: 844, ...NARROW, phone: true, scroll: false }, { width: 360, height: 640, ...NARROW, phone: true, scroll: true },
  // 묻는 것이 바뀌는 경계: 눕힌 폰은 900px보다 넓어도 낮아서 '누구예요?'이고(답 단추가 모두 첫 화면 안), 900px를 막 넘은 창은 학년을 묻는다.
  { width: 915, height: 412, ...NARROW, phone: true, scroll: true }, { width: 901, height: 700, ...WIDE, scroll: true },
];
const VIEWPORTS = [[320, 568], [360, 800], [390, 844], [430, 932], [667, 375], [844, 390], [768, 1024]];
// round 176: /start-lesson은 없앴다(오늘 수업으로 간다). 거기 있던 '세 순간'은 /guide로, 다른 준비 방법은 /today의 '바꾸기' 안으로 옮겨 그 화면들을 잰다.
const ROUTES = ['/', '/guide', '/hub', '/today', '/today?new=1', '/tools', '/solo', '/manual', '/checks', '/checks?tab=sound', '/checks?tab=display', '/privacy', '/teacher'];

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

    // 처음 화면: 한 화면에 다 들어오고, 답 단추가 모두 크고 가려지지 않으며, 누를 것이 다시 늘지 않는다.
    for (const { width, height, title, max, answers, scroll, phone = false } of FIRST_SCREENS) {
      const at = `${width}x${height} 처음 화면`;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/', { waitUntil: 'networkidle' });
      await page.locator('h1').first().waitFor({ timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      const seen = await page.evaluate(({ width, height }) => {
        // 그려진 것은 모두 센다(투명하거나 화면 밖에 두어도 Tab으로 닿으면 누를 것이다).
        const drawn = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
        const name = e => (e.getAttribute('aria-label') || e.innerText || e.textContent).trim().replace(/\s+/g, ' ');
        const controls = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])')].filter(e => drawn(e) && !e.matches('.skip-link'));
        const page = document.documentElement;
        return {
          title: document.querySelector('h1').innerText.trim(),
          controls: controls.map(name),
          answers: controls.filter(e => e.closest('main')).map(e => {
            const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return { name: name(e), to: decodeURIComponent(e.getAttribute('href') || ''), height: r.height, inside: r.left >= 0 && r.top >= 0 && r.right <= width && r.bottom <= height, open: !!hit && (e === hit || e.contains(hit)) };
          }),
          down: page.scrollHeight - height, side: page.scrollWidth - width,
        };
      }, { width, height });
      if (seen.title !== title) failures.push(`${at}: 질문이 달라요(${seen.title})`);
      const got = Object.fromEntries(seen.answers.map(a => [a.name, a.to]));
      if (JSON.stringify(got) !== JSON.stringify(answers)) failures.push(`${at}: 답 단추가 달라요(${JSON.stringify(got)})`);
      if (seen.controls.length > max) failures.push(`${at}: 누를 것이 ${seen.controls.length}개로 늘었어요(많아도 ${max}개): ${seen.controls.join(' · ')}`);
      for (const a of seen.answers) {
        if (a.height < 44) failures.push(`${at}: '${a.name}' 단추가 ${a.height}px로 낮아요`);
        if (!a.inside) failures.push(`${at}: '${a.name}' 단추가 창 밖으로 나가요`);
        if (!a.open) failures.push(`${at}: '${a.name}' 단추를 다른 것이 가려요`);
      }
      if (!scroll && seen.down > 1) failures.push(`${at}: 위아래로 ${seen.down}px 밀려요`);
      if (seen.side > 1) failures.push(`${at}: 옆으로 ${seen.side}px 넘쳐요`);
      if (errors.length) failures.push(`${at}: ${errors.join(' | ')}`);
      firstScreens.push(`${width}x${height}:${seen.controls.length}`);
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
