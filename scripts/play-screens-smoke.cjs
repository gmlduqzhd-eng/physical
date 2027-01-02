// 휴대폰·태블릿에서 놀이를 시작하고 진행하는 화면을 잰다(round 203, 로컬 미리보기 전용).
//  ▶ 시작은 스크롤하지 않아도 보이고, 위쪽은 폰에서 한 줄이며, 로그인한 선생님의 단추 이름이 잘리지 않는다.
//  대표 놀이는 이름이 다 보이고, 세운 화면에서는 신호 칸이 남는 높이를 쓰고, 눕힌 폰에서는 판이 점수 칸에 가려지지 않는다.
// 로그인 표시는 서버 주소가 들어간 앱에만 있다. 그래서 VITE_SUPABASE_URL을 가짜 주소로 넣어 만든 미리보기에서 돌린다.
//   node scripts/play-screens-smoke.cjs http://127.0.0.1:4174
const { chromium } = require('playwright');

const base = (process.argv[2] || process.env.AUDIT_URL || 'http://127.0.0.1:4174').replace(/\/$/, '');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)) throw new Error('로컬 미리보기 주소에서만 돌려요: ' + base);
const PLAY_SCREENS = [{ width: 360, height: 640 }, { width: 390, height: 664 }, { width: 844, height: 340 }, { width: 744, height: 1026 }, { width: 820, height: 1106 }, { width: 1024, height: 1292 }];

(async () => {
  const channel = process.env.BROWSER_CHANNEL;
  const browser = await chromium.launch({ headless: true, ...(channel && channel !== 'chromium' ? { channel } : {}) });
  const failures = [], left = [...PLAY_SCREENS];
  const measure = async ({ width, height }) => {
  const at = `${width}x${height}`, short = height < 500, phone = short || width < 600, upright = height > width;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.route(url => url.pathname === '/api/teacher', route => route.fulfill({ json: { authenticated: true } }));
    await context.route(url => url.hostname.endsWith('supabase.co'), route => route.abort());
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
  };
  // 화면 크기끼리는 서로 상관이 없어 둘씩 나눠 잰다.
  try { await Promise.all([0, 1].map(async () => { for (let next; (next = left.shift());) await measure(next); })); }
  finally { await browser.close(); }
  if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
  console.log(JSON.stringify({ base, screens: PLAY_SCREENS.length }));
})().catch(error => { console.error(error); process.exit(1); });
