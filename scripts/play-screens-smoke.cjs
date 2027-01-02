// 휴대폰·태블릿에서 놀이를 시작하고 진행하는 화면을 잰다(round 203, 로컬 미리보기 전용).
//  ▶ 시작은 스크롤하지 않아도 보이고, 위쪽은 폰에서 한 줄이며, 로그인한 선생님의 단추 이름이 잘리지 않는다.
//  단계별 활동·들어가기·종목 교실·감정 온도계는 폰과 태블릿에서 접히고, 가운데에 있고, 글이 나뉘거나 잘리지 않는다.
//  교실 TV(1920×1080)에서는 시작 화면의 규칙이 멀리서도 읽히게 크고, ▶ 시작이 첫 화면 안에 있다.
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
      return { cut: title.scrollWidth > title.clientWidth + 1 || dock, signal: signal.height / innerHeight, panel: !!panel, scroll: arena.scrollHeight - arena.clientHeight, hidden: cells.filter(b => b > board + 2).length, press: [...arena.querySelectorAll('.sig-bingo-actions button, .sig-stage-cards li')].filter(e => e.getBoundingClientRect().bottom > board + (e.tagName === 'LI' ? 20 : 2)).length, keys: [...arena.querySelectorAll('kbd')].filter(e => e.offsetWidth).length };
    });
    if (seen.cut) failures.push(`${at} ${id}: 놀이 이름이 잘리거나 단추에 가려요`);
    if (upright && !seen.panel && seen.signal < .55) failures.push(`${at} ${id}: 신호 칸이 화면의 ${Math.round(seen.signal * 100)}%뿐이에요`);
    if (seen.press) failures.push(`${at} ${id}: 누를 단추나 장면 카드 ${seen.press}개가 점수 칸 아래에 있어요`);
    if (seen.keys) failures.push(`${at} ${id}: 손가락으로 쓰는 기기에 자판 표시가 ${seen.keys}개 보여요`);
    if (short && (seen.scroll > 2 || seen.hidden)) failures.push(`${at} ${id}: 눕힌 폰에서 판이 점수 칸 아래로 들어가요(${seen.hidden}칸, ${seen.scroll}px)`);
  }
  // 세운 폰, 네 팀: 연습에서 누를 단추, 문제를 고른 뒤의 단추가 점수 칸 위에 있고, 칸을 빠르게 두 번 눌러도 점수나 정답이 나오지 않는다. TV 모드에서도 판이 눌리지 않는다.
  if (upright && width < 600) {
    const below = sel => page.evaluate(sel => { const top = document.querySelector('.fun-scoreboard').getBoundingClientRect().top; return [...document.querySelectorAll(sel)].filter(e => e.offsetWidth && e.getBoundingClientRect().bottom > top + 2).length; }, sel);
    // 앞에서 하던 판이 남아 있으면 '이어 하기'가 먼저 나온다: 지우고 네 팀으로 새로 연다.
    const four = async id => {
      await page.goto(base + '/privacy'); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await page.goto(`${base}/play/${id}?teams=4`); await page.locator('.fun-start').click();
      await page.locator('.fun-scoreboard[data-teams="4"]').waitFor({ timeout: 15000 });
    };
    const next = async () => { await page.locator('.fun-controls [data-command="next"]').first().click(); await page.waitForTimeout(600); };
    await four('sig-stage-show');
    for (let i = 0; i < 4 && !(await page.locator('.fun-arena[data-phase="play"]').count()); i++) {
      if (await page.locator('.sig-stage-react button:enabled').count() && await below('.sig-stage-react button')) failures.push(`${at} 표현 무대 연습: 눌러 볼 단추가 점수 칸 아래에 있어요`);
      await next();
    }
    await four('sig-move-bingo');
    for (let i = 0; i < 4 && !(await page.locator('.fun-arena[data-phase="play"]').count()); i++) await next();
    const quiz = await page.locator('.sig-bingo-cell[data-kind="quiz"]').last().boundingBox();
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(quiz.x + quiz.width / 2, quiz.y + 8);
    await page.waitForTimeout(300);
    if (await page.locator('.sig-bingo-cell[data-owner], .sig-bingo-task button:disabled').count()) failures.push(`${at} 신체 빙고: 칸을 두 번 눌렀는데 점수나 정답이 나왔어요`);
    await page.locator('.sig-bingo-cell[data-kind="quiz"]').first().click(); await page.waitForTimeout(300);
    if (await below('.sig-bingo-actions button, .sig-bingo-task button')) failures.push(`${at} 신체 빙고: 문제를 고르면 단추가 점수 칸 아래로 밀려요`);
    await page.locator('.fun-tv-btn').click(); await page.waitForTimeout(400);
    const cell = await page.locator('.sig-bingo-cell').first().boundingBox();
    if (cell.width * 4 < width * .8 || await below('.sig-bingo-actions button')) failures.push(`${at} 신체 빙고(TV 모드): 칸이 ${Math.round(cell.width)}px로 눌리거나 단추가 가려요`);
    await page.evaluate(() => localStorage.clear());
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
  // 좁은 화면과 큰 글씨에서도 종목 이름은 글자 사이에서 나뉘지 않는다('농/구').
  if (width < 600) for (const scale of ['normal', 'xlarge']) {
    await page.evaluate(v => localStorage.setItem('physical_text_scale_v1', v), scale);
    for (const sport of ['basketball', 'badminton', 'skateboard']) {
      await page.goto(`${base}/sports/${sport}`); await page.locator('.sports-lesson h1').waitFor({ timeout: 15000 });
      const name = await page.locator('.sports-lesson h1').evaluate(h => {
        const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let node; while ((node = walk.nextNode()) && (node.parentElement.closest('small, [aria-hidden]') || !node.data.trim()));
        const r = document.createRange(); r.selectNodeContents(node); return { lines: new Set([...r.getClientRects()].filter(x => x.width > 2).map(x => Math.round(x.top))).size, over: document.documentElement.scrollWidth - innerWidth, sub: h.querySelector('small').offsetHeight / parseFloat(getComputedStyle(h.querySelector('small')).fontSize) };
      });
      if (name.sub > 4) failures.push(`${at} ${sport}(${scale}): 종목 이름 옆의 설명이 여러 줄로 좁게 눌려요`);
      if (name.lines > 1 || name.over > 1) failures.push(`${at} ${sport}(${scale}): 종목 이름이 ${name.lines}줄로 나뉘거나 옆으로 ${name.over}px 넘쳐요`);
    }
    await page.evaluate(() => localStorage.removeItem('physical_text_scale_v1'));
  }
  // 단계별 활동: 폰에서는 갈래를 접어 세 화면 안에 들어오고, 활동을 보고 돌아오면 그 갈래가 펴져 있다.
  await page.goto(base + '/hub/courses'); await page.locator('.courses-pack').first().waitFor({ timeout: 15000 });
  const folds = await page.locator('[data-courses-fold]').count(), tall = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  if (phone && (!folds || tall > (short ? 5 : 3))) failures.push(`${at} 단계별 활동: 접히지 않아 ${tall.toFixed(1)}화면이에요`);
  if (!phone && folds) failures.push(`${at} 단계별 활동: 넓은 화면에서 접혔어요`);
  if (phone && folds) {
    await page.locator('[data-courses-fold="folk"] > summary').click();
    const id = await page.locator('[data-courses-fold="folk"] [data-course-card]').last().getAttribute('data-course-card');
    await page.locator(`[data-course-card="${id}"]`).click(); await page.locator('[data-course-start]').waitFor({ timeout: 15000 });
    await page.locator('.gameplay-toolbar').getByRole('link').or(page.locator('.gameplay-toolbar').getByRole('button')).first().click(); await page.locator('.courses-pack').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(300);
    const back = await page.locator(`[data-course-card="${id}"]`).boundingBox();
    if (!back || back.y < 0 || back.y + back.height > height) failures.push(`${at} 단계별 활동: 돌아왔을 때 보던 활동이 보이지 않아요`);
  }
  // 인쇄물·소리 미리듣기: 폰에서는 갈래를 접고, 주소가 가리키는 갈래와 방금 보던 갈래는 펴져 있다.
  for (const [url, ready, limit] of [['/print', '.print-group', short ? 5 : 2], ['/checks?tab=sound', '.sound-check-kind', short ? 6 : 4]]) {
    await page.goto(base + url); await page.locator(ready).first().waitFor({ timeout: 15000 });
    const packs = await page.locator('details.pack-fold').count(), high = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
    if (phone && (!packs || high > limit)) failures.push(`${at} ${url}: 접히지 않아 ${high.toFixed(1)}화면이에요`);
    if (!phone && packs) failures.push(`${at} ${url}: 넓은 화면에서 접혔어요`);
  }
  if (phone) {
    await page.goto(base + '/print'); await page.locator('[data-print-group="sheets"] > summary').click();
    await page.locator('[data-print-group="sheets"] a[href*="number-sheet"]').first().click(); await page.locator('.print-page').waitFor({ timeout: 15000 });
    await page.locator('a.icon-toolbar-action[href="/print"]').click(); await page.locator('.print-group').first().waitFor({ timeout: 15000 });
    if (!await page.locator('[data-print-group="sheets"][open]').count()) failures.push(`${at} 인쇄물: 돌아왔을 때 보던 갈래가 닫혀 있어요`);
    await page.goto(base + '/print#print-work'); await page.locator('[data-print-group="work"]').waitFor({ timeout: 15000 });
    if (!await page.locator('[data-print-group="work"][open]').count()) failures.push(`${at} 인쇄물: 주소가 가리킨 갈래가 닫혀 있어요`);
    // 브라우저는 beforeprint가 끝나자마자 종이를 짜므로 기다리지 않고 바로 센다.
    if (await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); return document.querySelectorAll('details.pack-fold:not([open])').length; })) failures.push(`${at} 인쇄물: 종이로 뽑을 때 접힌 갈래가 남아요`);
    await page.goto(base + '/checks?tab=sound#teacher-voice-title'); await page.locator('[data-teacher-voice]').waitFor({ timeout: 15000 });
  }
  // 학생 들어가기: 적는 칸이 한쪽으로 치우치지 않는다.
  await page.goto(base + '/lobby'); await page.locator('.student-entry-panel .card').waitFor({ timeout: 15000 });
  const lean = await page.locator('.student-entry-panel .card').evaluate(e => { const r = e.getBoundingClientRect(); return Math.round(Math.abs(r.left - (innerWidth - r.right))); });
  if (lean > 4) failures.push(`${at} 학생 들어가기: 칸이 한쪽으로 ${lean}px 치우쳤어요`);
  // 감정 온도계: 감정 풀이가 잘리지 않고, 상황 고르기 칸이 한 줄을 다 쓴다.
  await page.goto(base + '/play/emotion-thermometer'); await page.locator('button:visible').filter({ hasText: /시작/ }).first().click(); await page.locator('label select').first().waitFor({ timeout: 15000 });
  const mood = await page.evaluate(() => { const box = [...document.querySelectorAll('label')].find(e => /상황/.test(e.textContent) && e.querySelector('select')); return { cut: [...box.parentElement.querySelectorAll('button span')].filter(e => e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).display !== 'inline').length, wide: box.querySelector('select').offsetWidth / box.parentElement.clientWidth }; });
  if (mood.cut || mood.wide < .8) failures.push(`${at} 감정 온도계: 풀이 ${mood.cut}개가 잘리거나 고르기 칸이 좁아요(${Math.round(mood.wide * 100)}%)`);
  if (errors.length) failures.push(`${at} 놀이 화면: ${errors.join(' | ')}`);
  await context.close();
  };
  // 교실 TV: 규칙 글씨가 크고(1080에서 27px 이상), ▶ 시작이 첫 화면 안에 있으며, 옆으로 넘치지 않는다. 주소 줄이 보이는 창에서도 시작은 보인다.
  const measureTv = async ({ width, height, least }) => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
    await context.route(url => url.hostname.endsWith('supabase.co'), route => route.abort());
    const page = await context.newPage(), at = `${width}x${height}(TV)`;
    for (const [id, rule] of [['low-story-rain', '.low-rules li'], ['solo-sound-explore', '.solo-intro p'], ['course-out-target', '.course-rules li'], ['course-ns-pickle', '.course-rules li'], ['think-plan-b', '.course-rules li'], ['sig-memory-relay', '.fun-rule-card li'], ['exp-tablet-07', '.expedition-activity dd,.expedition-activity li'], ['jump', '.mq-rules-three li'], ['emotion-thermometer', '.activity-intro ol li'], ['exp-tablet-20', '.game-prepare-rules3 li,.game-prepare-info>p']]) {
      await page.goto(`${base}/play/${id}`); await page.locator('button:visible').filter({ hasText: /시작/ }).first().waitFor({ timeout: 15000 }); await page.evaluate(() => document.fonts.ready);
      const seen = await page.evaluate(rule => {
        const start = [...document.querySelectorAll('button')].filter(e => e.offsetWidth > 40 && /시작/.test(e.innerText)).sort((a, b) => b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight)[0], text = document.querySelector(rule);
        let zoom = 1; for (let e = text; e; e = e.parentElement) zoom *= Number(getComputedStyle(e).zoom) || 1;
        return { start: start.getBoundingClientRect().bottom, text: text ? parseFloat(getComputedStyle(text).fontSize) * zoom : 0, side: document.documentElement.scrollWidth - innerWidth };
      }, rule);
      if (seen.start > height + 1) failures.push(`${at} ${id}: '▶ 시작'이 첫 화면에 없어요(${Math.round(seen.start)}px)`);
      if (seen.text < least) failures.push(`${at} ${id}: 규칙 글씨가 ${Math.round(seen.text)}px로 작아요`);
      if (seen.side > 0) failures.push(`${at} ${id}: 옆으로 ${seen.side}px 넘쳐요`);
    }
    await context.close();
  };
  // 화면 크기끼리는 서로 상관이 없어 둘씩 나눠 잰다.
  try { await Promise.all([0, 1].map(async () => { for (let next; (next = left.shift());) await measure(next); })); await Promise.all([{ width: 1920, height: 1080, least: 27 }, { width: 1920, height: 940, least: 24 }].map(measureTv)); }
  finally { await browser.close(); }
  if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
  console.log(JSON.stringify({ base, screens: PLAY_SCREENS.length }));
})().catch(error => { console.error(error); process.exit(1); });
