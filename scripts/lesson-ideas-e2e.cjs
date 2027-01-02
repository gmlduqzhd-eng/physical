// 보고서에서 가져온 세 가지를 실제 브라우저에서 눌러 본다: 모둠 이어 넘기, 비 오는 날 교실로 바꾸기, 배드민턴 3차시.
// 쓰는 법: node scripts/lesson-ideas-e2e.cjs [baseUrl] [screenshotDir]   (기본 http://127.0.0.1:4173)
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '..');
const { chromium } = createRequire(path.join(repo, 'package.json'))(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.argv[2] || 'http://127.0.0.1:4173').replace(/\/$/, '');
const shots = process.argv[3];
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

/** round 176: 계획 화면에서 시작에 꼭 필요하지 않은 것(준비물·시간·본게임·함께 쓰는 화면·도움말)은 '바꾸기'를 한 번 눌러야 보인다. */
const openChange = async page => {
  const box = page.locator('[data-today-change]'); await box.waitFor();
  if (await box.getAttribute('open') === null) await box.locator('summary').click();
  await page.locator('[data-today-change][open]').waitFor();
};

/**
 * 1~2학년 놀이를 끝 화면까지 넘긴다. 첫 동작은 정한 시간의 반을 정말로 한다: 하나도 하지 않고 넘기기만 하면 도장도 횟수도 남지 않는다(round 177).
 * 끝 화면에서는 두 번 누른 것으로 세지 않게 1초 쉰다.
 */
const playLow = async (page, end = '.low-done') => {
  const left = () => page.locator('.low-time span').innerText().then(t => parseInt(t, 10));
  if (await page.locator('.low-play[data-phase="watch"]').count()) await page.click('[data-low-next]');
  await page.waitForSelector('.low-play[data-phase="do"]'); const whole = await left();
  // 동물 얼음 놀이는 하는 동안 남은 초를 보이지 않는다(round 180). 가장 긴 동작(11초)의 반이 지날 때까지 기다린다.
  if (Number.isNaN(whole)) { assert.match(await page.locator('.low-time').innerText(), /^언제 멈출지 몰라요$/); assert.match(page.url(), /low-animal-freeze/); await page.waitForTimeout(6000); }
  else await page.waitForFunction(n => parseInt(document.querySelector('.low-time span').textContent, 10) <= n, Math.floor(whole / 2) - 1);
  for (let i = 0; i < 24 && !(await page.locator(end).count()); i++) await page.click('[data-low-next]');
  await page.waitForSelector(end); await page.waitForTimeout(1000);
};
/** 넘기지 않고 끝까지 한다: 모든 동작을 정한 시간의 반 넘게 한다. 시계를 앞으로 돌리므로 그 장면에서 먼저 page.clock.install()을 한다. */
const playLowThrough = async page => {
  for (let i = 0; i < 30 && !(await page.locator('.low-done').count()); i++) {
    if (await page.locator('.low-play[data-phase="watch"]').count()) { await page.click('[data-low-next]'); await page.waitForSelector('.low-play[data-phase="do"]'); }
    const left = parseInt(await page.locator('.low-time span').innerText(), 10); await page.clock.runFor((Number.isNaN(left) ? 6 : Math.ceil(left / 2) + 1) * 1000);
    if (await page.locator('.low-play[data-phase="do"]').count()) await page.click('[data-low-next]');
  }
  await page.waitForSelector('.low-done'); await page.clock.runFor(1000);
};

let passed = 0; const pass = name => { passed++; console.log(`PASS ${name}`); };
// The app drops a second press on the same spot within half a second of a page change (doublePress.ts). Press like a person, not faster.
const settle = async p => { await p.waitForSelector('.today-big'); await p.waitForTimeout(600); };
async function scene(browser, name, viewport, run) {
  const context = await browser.newContext({ viewport });
  // round 176: 1분 안내 창은 저절로 뜨지 않으므로 '본 것으로' 표시해 두지 않는다. 다시 저절로 뜨면 아래 장면들의 누르기가 막혀 드러난다(signature-e2e도 본다).
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try { await run(page, context); assert.deepEqual(errors, [], 'page errors'); pass(name); }
  finally { await context.close(); }
}
(async () => {
  const browser = await chromium.launch({ ...(process.env.BROWSER_CHANNEL && process.env.BROWSER_CHANNEL !== 'chromium' ? { channel: process.env.BROWSER_CHANNEL } : {}), headless: true });
  try {
    await scene(browser, 'rope relay: stop, continue from the count, rotate roles, restore after reload', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/today', { waitUntil: 'networkidle' });
      await openChange(p); await p.click('[data-rope-link]'); await p.waitForURL(/tool=rope-relay/);
      await p.selectOption('[data-rope-target]', '5');
      const team = n => `[data-rope-team="${n}"]`;
      assert.equal(await p.locator('.rope-team').count(), 4);
      assert.equal((await p.textContent(`${team(1)} [data-rope-left]`)).trim(), '5');
      assert.match(await p.textContent(`${team(1)} .rope-roles`), /1🪢 도전2🔢 세기3✏️ 기록4🔁 연습/);
      await p.click(`${team(1)} [data-rope-stop]`); await p.click(`${team(1)} [data-rope-count="3"]`);
      assert.equal((await p.textContent(`${team(1)} [data-rope-left]`)).trim(), '2', 'continues from the count it stopped at');
      assert.match(await p.textContent(team(1)), /3회부터 이어서/);
      // 다시 멈추면 지난 횟수보다 작은 수는 고를 수 없다
      await p.click(`${team(1)} [data-rope-stop]`); assert.equal(await p.locator(`${team(1)} [data-rope-count="2"]`).count(), 0);
      await p.click(`${team(1)} [data-rope-count="4"]`);
      await p.click(`${team(1)} [data-rope-complete]`);
      assert.equal((await p.textContent(`${team(1)} [data-rope-left]`)).trim(), '5', 'next member starts fresh');
      assert.match(await p.textContent(`${team(1)} .rope-head`), /2번째 도전 · 다음 3번째/);
      assert.match(await p.textContent(`${team(1)} .rope-roles`), /2🪢 도전3🔢 세기4✏️ 기록/);
      await p.click('[data-rope-undo]'); assert.match(await p.textContent(`${team(1)} .rope-head`), /1번째 도전/); await p.click(`${team(1)} [data-rope-complete]`);
      // 모둠 목표 조정
      await p.click('[data-rope-settings]'); await p.click(`${team(2)} [aria-label="2모둠 목표 줄이기"]`); assert.equal((await p.textContent(`${team(2)} [data-rope-left]`)).trim(), '4');
      // 새로고침해도 이어진다
      await p.reload({ waitUntil: 'networkidle' }); await p.click('text=이어서 하기');
      assert.match(await p.textContent(`${team(1)} .rope-head`), /2번째 도전/);
      for (let i = 0; i < 4; i++) await p.click(`${team(3)} [data-rope-complete]`);
      assert.equal(await p.getAttribute(team(3), 'data-done'), 'yes');
      assert.match(await p.textContent('[data-rope-summary]'), /완료한 모둠 1 \/ 4/);
      if (shots) await p.screenshot({ path: path.join(shots, 'rope-relay.png'), fullPage: true });
      await p.click('[data-rope-reset]'); assert.match(await p.textContent('[data-rope-summary]'), /완료한 모둠 0 \/ 4/);
      assert.equal(await p.evaluate(() => sessionStorage.getItem('physical_tools_rope_v1')), null, 'cleared at the end of class');
    });

    await scene(browser, 'rope relay at phone width: no sideways overflow', { width: 360, height: 780 }, async p => {
      await p.goto(base + '/tools?tool=rope-relay', { waitUntil: 'networkidle' });
      await p.click('[data-rope-team="1"] [data-rope-stop]');
      assert.ok(await noOverflow(p));
    });

    await scene(browser, 'rainy day: swap the main game to a classroom one mid-lesson', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/today', { waitUntil: 'networkidle' });
      await p.click('button[aria-pressed] >> text=체육관');
      await p.click('.today-primary'); await p.waitForURL(/\/play\//);
      await p.goto(base + '/today', { waitUntil: 'networkidle' });
      await p.waitForSelector('[data-stage-change]'); assert.equal(await p.locator('[data-rain-open]').isVisible(), false, 'rainy-day change is folded away'); await p.click('[data-stage-change] > summary'); await p.click('[data-rain-open]');
      const picks = await p.locator('[data-rain-pick]').count();
      assert.ok(picks >= 2 && picks <= 3, `two or three classroom games (${picks})`);
      assert.match(await p.textContent('[data-rain-swap]'), /남은 시간 약 \d+분/);
      assert.match(await p.textContent('[data-rain-swap]'), /좁은 교실/);
      const id = await p.getAttribute('[data-rain-pick]', 'data-rain-pick'); const name = (await p.textContent('[data-rain-pick] b')).trim();
      await p.click('[data-rain-pick]');
      assert.equal(await p.locator('[data-rain-swap]').count(), 0, 'no second swap once in the classroom');
      assert.match(await p.textContent('.today-stages'), new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(3)));
      const saved = await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('physical_today_run')) || 'null') || sessionStorage.getItem(Object.keys(sessionStorage).find(k => k.startsWith('physical_today_run'))) || 'null'));
      if (saved) { assert.equal(saved.plan.settings.space, '교실'); assert.ok(saved.rainFrom); assert.equal(saved.plan.stages.find(s => s.kind === 'main').gameId, id); }
      // 끝까지 넘기면 끝 화면에 교실로 바꿨다고 적힌다
      // 단계마다 다음 화면(활동 화면의 '다음 ▶' 막대는 늦게 불러오는 조각)이 그려질 때까지 기다린다.
      // 전에는 0.2초만 기다려서, 느린 연결에서는 버튼이 아직 없다고 보고 멈췄다.
      const done = p.locator('[data-rain-done]'), next = p.locator('button', { hasText: /^다음 ▶$|^수업 끝내기$/ }).first();
      let played = false;
      for (let i = 0; i < 12; i++) {
        await next.or(p.locator('#today-summary-title')).first().waitFor({ state: 'visible', timeout: 20000 }).catch(async () => { throw new Error(`다음 단추가 없어요: ${p.url()} · ${(await p.locator('button:visible, h1:visible').allInnerTexts()).join(' | ').slice(0, 400)}`); });
        if (await done.count()) break;
        // 바꾼 본게임은 정말로 시작한다(round 177: 열기만 하고 넘긴 활동은 한 것으로 치지 않는다). 하는 중에 넘기면 막대가 한 번 묻는다.
        if (!played && new URL(p.url()).pathname === `/play/${id}`) { await p.locator('button:visible', { hasText: /^▶ 시작/ }).first().click(); await p.waitForFunction(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1')).begunAt > 0); await p.waitForTimeout(1000); await next.click(); await p.locator('.today-bar-ask button', { hasText: /^다음 ▶$/ }).click({ delay: 0, timeout: 5000 }); played = true; await p.waitForFunction(u => location.pathname !== u, `/play/${id}`); continue; }
        // 단계가 바뀐 직후 0.9초 안의 누름은 앱이 두 번 누름으로 보고 넘기지 않는다. 넘어갔는지 보고, 그대로면 사람처럼 다시 누른다.
        const from = p.url(); await next.click({ timeout: 5000 }).catch(() => {});
        await p.waitForFunction(u => location.href !== u || !!document.querySelector('[data-rain-done]'), from, { timeout: 3000 }).catch(() => {});
      }
      await p.waitForSelector('#today-summary-title'); assert.equal(await p.locator('[data-rain-done]').isVisible(), false);
      // 단계가 바뀐 직후 0.9초 안의 누름은 앱이 두 번 누름으로 보고 넘긴다(끝 화면이 빨리 뜨는 본게임에서는 바로 누르면 접는 칸이 안 열린다). 사람처럼 잠깐 뒤에 누른다.
      await p.waitForTimeout(1000); await p.click('[data-summary-more] > summary');
      await p.waitForSelector('[data-rain-done]'); assert.match(await p.textContent('[data-rain-done]'), /원래 본게임/);
      // 수업 끝: 집에서 이어 하기 QR(활동 번호만 담긴 혼자 5분 코스 주소)
      assert.ok(played, 'the classroom game was started'); assert.equal(decodeURIComponent(await p.getAttribute('[data-followup]', 'data-followup')), `/solo/today?from=${id}`, 'only the game that was played goes home');
      await p.click('[data-followup-show]'); await p.waitForSelector('.today-followup-qr img[src^="data:image"]');
      assert.match(await p.textContent('.today-followup-qr figcaption'), /\/solo\/today\?from=/);
    });

    await scene(browser, 'badminton 3 lessons: open in order, banner, finish, next lesson', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/week', { waitUntil: 'networkidle' });
      await p.click('[data-series-open="badminton-3"]');
      assert.equal(await p.locator('[data-series-lesson]').count(), 3);
      assert.equal(await p.getAttribute('[data-series-lesson="1"]', 'data-next'), 'yes');
      await p.click('[data-series-go="2"]'); await p.waitForURL(/\/sports\/badminton\?series=badminton-3&lesson=2/);
      assert.match(await p.textContent('[data-series-banner]'), /배드민턴 3차시 · 2차시/);
      // 띠는 한 줄로 접혀 있고(학생이 볼 단계 내용이 먼저), '오늘의 미션' 단계에서 저절로 펼쳐진다
      assert.equal(await p.getAttribute('[data-series-banner]', 'data-open'), 'no');
      await p.click('[data-series-toggle]'); assert.match(await p.textContent('[data-series-banner]'), /지켜볼 동작/);
      await p.click('[data-series-toggle]'); assert.equal(await p.getAttribute('[data-series-banner]', 'data-open'), 'no');
      await p.reload({ waitUntil: 'networkidle' }); await p.click('.sports-stages li:nth-child(2) button');
      assert.equal(await p.getAttribute('[data-series-banner]', 'data-open'), 'yes', 'opens by itself on the mission stage');
      assert.match(await p.textContent('.sports-filters button[aria-pressed="true"]'), /기본 규칙/);
      await p.click('.sports-stages li:last-child button');
      await p.click('[data-series-finish]');
      assert.match(await p.textContent('[data-series-finished]'), /다음 차시: 3차시/);
      await p.goto(base + '/week', { waitUntil: 'networkidle' }); await p.click('[data-series-open="badminton-3"]');
      assert.equal(await p.getAttribute('[data-series-lesson="2"]', 'data-done'), 'yes');
      assert.equal(await p.getAttribute('[data-series-lesson="1"]', 'data-next'), 'yes', 'lesson 1 is still next until marked');
      await p.click('[data-series-done="1"]'); assert.equal(await p.getAttribute('[data-series-lesson="3"]', 'data-next'), 'yes');
      if (shots) await p.screenshot({ path: path.join(shots, 'badminton-series.png'), fullPage: true });
      await p.goto(base + '/sports/badminton?series=badminton-3&lesson=1', { waitUntil: 'networkidle' });
      await p.click('.sports-stages li:nth-child(2) button');
      assert.match(await p.textContent('.sports-filters button[aria-pressed="true"]'), /쉽게/);
      // 다른 종목 주소에 붙이면 띠가 나오지 않는다
      await p.goto(base + '/sports/soccer?series=badminton-3&lesson=1', { waitUntil: 'networkidle' });
      assert.equal(await p.locator('[data-series-banner]').count(), 0);
    });
    await scene(browser, 'rope relay on a 1080p TV: every group fits once running', { width: 1920, height: 1080 }, async p => {
      await p.goto(base + '/tools?tool=rope-relay', { waitUntil: 'networkidle' });
      await p.evaluate(() => document.documentElement.setAttribute('data-tv-mode', 'on'));
      await p.click('[data-rope-team="1"] [data-rope-complete]');
      await p.waitForSelector('[data-rope-settings]');
      assert.equal(await p.locator('.class-tools .tools-tabs').isVisible(), false, 'tool tabs folded');
      const bottoms = await p.$$eval('.rope-team', els => els.map(e => e.getBoundingClientRect().bottom));
      assert.equal(bottoms.length, 4); assert.ok(Math.max(...bottoms) <= 1080, `all groups on screen (${Math.max(...bottoms)})`);
      if (shots) await p.screenshot({ path: path.join(shots, 'rope-tv.png') });
      // 진행 중(접힌 채)에 다른 도구로 가도 그 도구의 탭과 제목은 접히지 않는다
      await p.goto(base + '/tools?tool=league', { waitUntil: 'networkidle' });
      assert.ok(await p.locator('.class-tools .tools-tabs').isVisible(), 'other tools are never folded');
      await p.goto(base + '/tools?tool=rope-relay', { waitUntil: 'networkidle' }); await p.click('text=이어서 하기');
      // 이어서 하면 이미 접혀 있을 수도 있다. 없는 단추를 30초 기다리지 않게, 둘 가운데 보이는 것을 보고 정한다.
      const folded = p.locator('[data-rope-settings]'), focus = p.locator('[data-rope-focus]'); await folded.or(focus).first().waitFor(); if (!await folded.count()) await focus.click(); await folded.waitFor();
      await p.click('[data-rope-settings]'); assert.ok(await p.locator('[data-rope-target]').isVisible());
    });

    await scene(browser, 'role swap and 8-beat maker', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/tools?tool=role-swap', { waitUntil: 'networkidle' });
      assert.equal(await p.getAttribute('[data-swap-team="1"]', 'data-role'), '도전');
      assert.equal(await p.getAttribute('[data-swap-team="2"]', 'data-role'), '준비');
      for (let i = 0; i < 3; i++) await p.click('[data-swap-now]');
      assert.match(await p.textContent('[data-swap-summary]'), /교대 3번 · 도전한 모둠 4 \/ 4 · ✅ 모든 모둠이 도전했어요/);
      await p.click('[data-swap-run]'); await p.click('[data-swap-pause]'); await p.waitForSelector('[data-swap-run]');
      await p.goto(base + '/tools?tool=beat-moves', { waitUntil: 'networkidle' });
      await p.selectOption('[data-beat-tempo]', '100'); await p.selectOption('select[aria-label="모둠 수"] >> visible=true', '2');
      const before = await p.getAttribute('[data-beat-team="1"] [data-beat-cell="0"]', 'aria-label');
      await p.click('[data-beat-team="1"] [data-beat-cell="0"]'); assert.notEqual(await p.getAttribute('[data-beat-team="1"] [data-beat-cell="0"]', 'aria-label'), before);
      await p.click('[data-beat-show]'); await p.waitForSelector('[data-beat-stage]');
      await p.waitForSelector('[data-beat-reflect]', { timeout: 30000 });
      assert.match(await p.textContent('[data-beat-reflect]'), /모두가 동작을 맡았나요/);
    });

    await scene(browser, 'rain from the field: choose the gym, then the classroom is still possible', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/today', { waitUntil: 'networkidle' });
      await p.click('button[aria-pressed] >> text=운동장'); await p.click('.today-primary'); await p.waitForURL(/\/play\//);
      await p.goto(base + '/today', { waitUntil: 'networkidle' }); await p.click('[data-stage-change] > summary'); await p.click('[data-rain-open]');
      assert.equal(await p.locator('[data-rain-space]').count(), 2);
      await p.click('[data-rain-space="체육관·강당"]'); await p.click('[data-rain-pick]');
      assert.match(await p.textContent('[data-rain-open]'), /교실로/);
    });

    await scene(browser, 'pool prep: write, check on TV, printable task', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/safety', { waitUntil: 'networkidle' }); await p.click('[data-pool-link]'); await p.waitForURL(/\/safety\/pool/);
      await p.fill('[data-pool-place]', '구민 수영장'); await p.fill('[data-pool-promises]', '호루라기에 바로 멈춰요');
      await p.click('[data-pool-tv]'); await p.click('[data-pool-show]');
      assert.match(await p.textContent('[data-pool-answer]'), /구민 수영장/);
      await p.click('[data-pool-next]'); await p.click('[data-pool-next]');
      await p.click('[data-pool-show]'); assert.match(await p.textContent('[data-pool-answer]'), /호루라기/);
      await p.reload({ waitUntil: 'networkidle' }); assert.equal(await p.inputValue('[data-pool-place]'), '구민 수영장', 'kept on this device');
      await p.emulateMedia({ media: 'print' }); await p.evaluate(() => document.body.classList.add('pool-printing'));
      assert.ok(await p.locator('.pool-print').isVisible()); assert.match(await p.textContent('.pool-print'), /다음에 선생님께 물어볼 질문/);
    });

    await scene(browser, 'volleyball and tee-ball series open their sports lessons', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/week', { waitUntil: 'networkidle' });
      await p.click('[data-series-open="volleyball-3"]'); await p.click('[data-series-go="3"]');
      await p.waitForURL(/\/sports\/volleyball\?series=volleyball-3&lesson=3/);
      assert.match(await p.textContent('[data-series-banner]'), /보자기 배구 3차시 · 3차시/);
      await p.click('.sports-stages li:nth-child(2) button'); assert.match(await p.textContent('.sports-filters button[aria-pressed="true"]'), /더 어렵게/);
      await p.goto(base + '/sports/baseball?series=teeball-3&lesson=1', { waitUntil: 'networkidle' });
      assert.match(await p.textContent('[data-series-banner]'), /티볼 3차시 · 1차시/);
    });
    await scene(browser, 'role swap and 8-beat show fit a 1080p TV', { width: 1920, height: 1080 }, async p => {
      await p.goto(base + '/tools?tool=role-swap', { waitUntil: 'networkidle' });
      await p.evaluate(() => document.documentElement.setAttribute('data-tv-mode', 'on'));
      await p.click('[data-swap-now]'); await p.waitForSelector('[data-swap-settings]');
      const swapBottom = Math.max(...await p.$$eval('.swap-team', els => els.map(e => e.getBoundingClientRect().bottom)));
      assert.ok(swapBottom <= 1080, `role cards on screen (${swapBottom})`);
      await p.click('[data-swap-settings]'); assert.ok(await p.locator('[data-swap-seconds]').isVisible());
      await p.goto(base + '/tools?tool=beat-moves', { waitUntil: 'networkidle' });
      await p.evaluate(() => document.documentElement.setAttribute('data-tv-mode', 'on'));
      await p.click('[data-beat-show]'); await p.waitForSelector('[data-beat-stage]');
      assert.equal(await p.locator('.class-tools .tools-tabs').isVisible(), false);
      const stage = await p.$eval('[data-beat-stage]', e => e.getBoundingClientRect().bottom); assert.ok(stage <= 1080, `stage on screen (${stage})`);
    });

    await scene(browser, 'search finds tools, safety and series that are not activities', { width: 1280, height: 900 }, async p => {
      for (const [q, id] of [['줄넘기', 'tool-rope-relay'], ['수영', 'pool-prep'], ['배드민턴', 'series-badminton-3']]) {
        await p.goto(base + '/games?q=' + encodeURIComponent(q), { waitUntil: 'networkidle' });
        await p.waitForSelector(`[data-shortcut="${id}"]`);
      }
      await p.click('[data-shortcut="series-badminton-3"]'); await p.waitForURL(/series=badminton-3/);
      // 이용 안내: 주제는 접혀 있고, 목차를 누르거나 자리표로 들어오면 그 칸만 펼쳐진다
      await p.goto(base + '/manual', { waitUntil: 'networkidle' }); assert.equal(await p.locator('[data-manual-helpers] h4').count(), 6);
      assert.equal(await p.locator('[data-manual-toc] a').count(), 14); assert.equal(await p.locator('[data-manual-fold][open]').count(), 0);
      await p.click('[data-manual-toc] a[href="#manual-helpers"]'); await p.waitForSelector('[data-manual-fold="helpers"][open]');
      assert.ok(await p.locator('[data-manual-helpers] h4').first().isVisible()); assert.equal(await p.locator('[data-manual-fold][open]').count(), 1);
      await p.click('[data-manual-all]'); assert.equal(await p.locator('[data-manual-fold][open]').count(), 14);
      await p.goto(base + '/manual#manual-safety', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-manual-fold="safety"][open]');
      assert.equal(await p.locator('[data-manual-helpers] a').count(), 6);
    });
    await scene(browser, 'phone activity list: one-line cards in the first screen, details on demand, conditions folded', { width: 390, height: 800 }, async p => {
      await p.goto(base + '/games', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
      const first = await p.$eval('[data-game-card]', e => ({ top: e.getBoundingClientRect().top, h: e.getBoundingClientRect().height }));
      assert.ok(first.top < 800, `first card in the first screen (${first.top})`); assert.ok(first.h <= 140, `one-line card (${first.h})`);
      assert.equal(await p.locator('[data-game-card] .card-open').first().isVisible(), false);
      const link = await p.$eval('[data-game-card] .activity-name-link', e => e.getBoundingClientRect().height); assert.ok(link >= 44, `name is a full tap target (${link})`);
      await p.click('[data-game-card] summary'); assert.ok(await p.locator('[data-game-card] .card-open').first().isVisible(), 'details show the open button');
      assert.equal(await p.locator('[data-sort]').isVisible(), false);
      await p.click('[data-conditions] > summary'); assert.ok(await p.locator('[data-sort]').isVisible());
      assert.ok(await noOverflow(p));
      // round 178: 활동 찾기 아래 '더 찾기'의 예전 자리표로 들어오면 머리글 '더보기'가 열린다.
      await p.goto(base + '/games#encyclopedia-title', { waitUntil: 'networkidle' }); await p.waitForSelector('.header-more-links a[href="/journey"]', { state: 'visible' });
      await p.keyboard.press('Escape'); await p.waitForURL(u => !u.hash);
      await p.waitForSelector('[data-game-card]'); await p.click('[data-game-card] .activity-name-link'); await p.waitForURL(/\/play\//);
    });
    {
      // 종목 연속 차시 진행이 보관 파일에 담겨 새 기기로 따라온다
      const fs = require('node:fs'), os = require('node:os');
      const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'series-backup-')), 'backup.json');
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
      await p.goto(base + '/week', { waitUntil: 'networkidle' }); await p.click('[data-series-open="badminton-3"]'); await p.click('[data-series-done="1"]'); await p.click('[data-series-done="2"]');
      // 학기 정리 한 장에도 연속 차시 진행이 나온다(다른 기록이 없어도)
      await p.goto(base + '/class-progress?tab=term', { waitUntil: 'networkidle' });
      assert.match(await p.textContent('[data-term-series]'), /배드민턴 3차시 2\/3차시/);
      await p.goto(base + '/class-progress', { waitUntil: 'networkidle' }); await p.click('.class-switcher-toggle');
      const [download] = await Promise.all([p.waitForEvent('download'), p.click('[data-class-backup]')]); await download.saveAs(file);
      assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).classes[0].series, { 'badminton-3': [1, 2] });
      await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle' }); await p.click('.class-switcher-toggle');
      await p.setInputFiles('[data-class-file]', file); await p.waitForSelector('[data-class-restore-yes]');
      assert.match(await p.textContent('.class-switcher-confirm'), /연속 차시 2개/); await p.click('[data-class-restore-yes]');
      await p.goto(base + '/week', { waitUntil: 'networkidle' }); await p.click('[data-series-open="badminton-3"]');
      assert.equal(await p.getAttribute('[data-series-lesson="2"]', 'data-done'), 'yes'); assert.equal(await p.getAttribute('[data-series-lesson="3"]', 'data-next'), 'yes');
      assert.deepEqual(errors, []); await ctx.close(); pass('series progress travels in the backup file');

      // 첫 화면만 연 기기에서 인터넷을 끊어도 종목 교실·안전 교실·수영장 가기 전이 열린다
      const off = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const q = await off.newPage();
      await q.goto(base + '/', { waitUntil: 'networkidle' }); await q.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 }); await q.waitForTimeout(4000);
      // 학생 입장 화면으로 먼저 들어온 기기에서도 끊겼을 때 '처음 화면으로'가 열린다(처음 화면도 미리 받아 둔다).
      const pupil = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), s = await pupil.newPage();
      await s.goto(base + '/lobby', { waitUntil: 'networkidle' }); await s.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 }); await s.waitForTimeout(4000); await pupil.setOffline(true);
      await s.goto(base + '/', { waitUntil: 'load' }).catch(() => {}); await s.locator('#home-title').waitFor(); assert.equal(await s.locator('[data-home-card]').count(), 4);
      await s.waitForFunction(() => { const i = document.querySelector('.home-sky-art img'); return i && i.complete; }); assert.ok(await s.evaluate(() => document.querySelector('.home-sky-art img').naturalWidth) > 0, 'the home picture is kept for offline on a phone too'); await pupil.close(); pass('home opens offline on a device that came in through the pupil entrance');
      await off.setOffline(true);
      for (const [route, title] of [['/sports', /종목/], ['/sports/badminton?series=badminton-3&lesson=1', /배드민턴/], ['/safety', /안전/], ['/safety/pool', /수영장 가기 전/]]) {
        await q.goto(base + route, { waitUntil: 'load' }).catch(() => {}); await q.waitForSelector('h1'); await q.waitForTimeout(600);
        assert.match(await q.textContent('h1'), title, `${route} opens offline`);
      }
      await off.close(); pass('sports, safety and pool screens open offline after one visit');
    }
    await scene(browser, 'the week plan prints as a clean sheet', { width: 794, height: 1123 }, async p => {
      await p.goto(base + '/week', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-week-print]');
      assert.equal(await p.locator('[data-week-print-meta]').isVisible(), false, 'the print heading is hidden on screen');
      await p.emulateMedia({ media: 'print' });
      assert.match(await p.textContent('[data-week-print-meta]'), /우리 반 체육 3차시 계획/); assert.ok(await p.locator('[data-week-print-meta]').isVisible());
      const shown = await p.$$eval('header, nav, button, .offline-ready, .class-switcher, a.week-open', els => els.filter(e => e.offsetParent && e.getBoundingClientRect().height > 0).length);
      assert.equal(shown, 0, 'no buttons, header or notes on the printed sheet');
      assert.equal(await p.locator('.week-lesson').count(), 3); assert.ok(await p.locator('.week-lesson').first().isVisible());
      assert.equal(await p.locator('[data-sport-series]').isVisible(), false, 'an unopened series section is left out');
    });
    await scene(browser, 'phone: sports and safety are in the header menu of the activity page, and tools are on the first screen', { width: 390, height: 800 }, async p => {
      await p.goto(base + '/games', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
      // round 178: 활동 찾기 위쪽의 바로가기 단추를 없애고, 자주 쓰지 않는 화면은 머리글 '더보기'에 모았다.
      await p.click('.more-trigger');
      for (const place of ['/sports', '/safety']) {
        const box = await p.locator(`.header-more-links a[href="${place}"]`).boundingBox();
        assert.ok(box && box.height >= 44, `${place} link is a full tap target (${JSON.stringify(box)})`);
      }
      await p.keyboard.press('Escape');
      const first = await p.$eval('[data-game-card]', e => e.getBoundingClientRect().top); assert.ok(first < 800, `an activity card is still in the first screen (${first})`);
      assert.ok(await noOverflow(p));
      // 수업 방식 고르기 화면(/start-lesson)은 round 176에 없앴다. 도구는 처음 화면의 '이런 일은 앱이 맡아요'에서, 종목·안전은 머리글 '더보기'에서 닿는다. 예전 주소는 오늘 수업으로 간다.
      await p.goto(base + '/', { waitUntil: 'networkidle' });
      const timer = await p.locator('[data-home-tool="timer"]').boundingBox(); assert.ok(timer && timer.height >= 44, `the timer tile is a full tap target (${JSON.stringify(timer)})`);
      await p.click('[data-home-tool="timer"]'); await p.waitForURL(/\/tools\?tool=timer$/); await p.locator('[data-tool-panel="timer"]').waitFor();
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('.more-trigger'); await p.click('.header-more-links a[href="/sports"]'); await p.waitForURL(/\/sports$/);
      for (const old of ['/start-lesson', '/start-lesson?choose=1']) { await p.goto(base + old, { waitUntil: 'networkidle' }); await p.waitForURL(u => u.pathname === '/today'); await p.getByRole('button', { name: '▶ 수업 시작', exact: true }).waitFor(); }
    });
    await scene(browser, 'phone student without a password: home → solo page → 5-minute course → stamp, level follows the feeling', { width: 390, height: 800 }, async p => {
      // round 200: 비밀번호 없는 학생은 처음 화면의 첫 입구 '혼자 해보기'로 바로 간다. 비밀번호가 있는 학생의 입구는 셋째다.
      // 학생 입장 화면(/lobby)의 5분 코스 링크는 서버가 있는 빌드에서만 보여 classroom-journeys가 눌러 본다.
      await p.goto(base + '/', { waitUntil: 'networkidle' });
      const student = await p.locator('[data-home-door="student"]:visible').boundingBox();
      assert.ok(student && student.y + student.height < 800 && student.height >= 44, `the student button is a full tap target in the first screen (${student && student.y})`);
      assert.equal(await p.locator('[data-home-door="student"]:visible').getAttribute('href'), '/lobby');
      assert.ok(await noOverflow(p));
      const alone = await p.locator('[data-home-door="solo"]').boundingBox(); assert.ok(alone && alone.y < student.y && alone.height >= 100, `playing alone is the first and widest door (${JSON.stringify(alone)})`);
      await p.click('[data-home-door="solo"]'); await p.waitForURL(/\/solo$/);
      // 활동 찾기에서 이름으로 찾아도 같은 곳이 열린다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('[data-home-all]'); await p.waitForURL(/\/hub$/); await p.fill('.activity-search-top input', '혼자 해보기'); await p.click('[data-shortcut="solo"]'); await p.waitForURL(/\/solo$/);
      // round 196: 혼자 해보기는 뽑기와 그림 여섯 개뿐이고, 5분 코스와 예전 목록은 '더 많은 놀이'에 있다.
      await p.waitForTimeout(600); await p.click('[data-solo-more-link]'); await p.waitForURL(/\/solo\/more$/);
      const solo = await p.locator('[data-solo-course-link]').boundingBox();
      assert.ok(solo && solo.y + solo.height < 800 && solo.height >= 44, `the course link is a full tap target in the first screen of the solo page (${solo && solo.y})`);
      assert.ok(await noOverflow(p));
      // 바로가기와 코스 단추의 자리가 겹쳐, 0.5초 안에 누르면 두 번 누르기로 보고 버린다(doublePress.ts).
      await p.waitForTimeout(600); await p.click('[data-solo-course-link]'); await p.waitForURL(/\/solo\/today$/); await p.waitForSelector('[data-solo-step="warmup"]');
      const startBox = await p.locator('[data-solo-start]').boundingBox();
      assert.ok(startBox.y + startBox.height <= 800, `course start is in the first screen (${startBox.y})`);
      assert.ok(await noOverflow(p));
      // 준비운동: 시작하면 초가 줄고, 다음으로 넘어갈 수 있다
      await p.click('[data-solo-start]'); await p.waitForSelector('[data-solo-timer="running"]');
      await p.click('[data-solo-next]'); await p.waitForSelector('[data-solo-step="mission"]');
      const mission = await p.getAttribute('[data-solo-step]', 'data-solo-mission');
      assert.match(await p.textContent('[data-solo-how]'), /오늘의 방법 · 기본/);
      assert.match(await p.getAttribute('a[data-solo-mission-open]', 'href'), new RegExp(`^/solo/play/${mission}\\?returnTo=%2Fsolo%2Ftoday$`));
      await p.click('a[data-solo-mission-open]'); await p.waitForURL(new RegExp(`/solo/play/${mission}`)); await p.waitForSelector('h1');
      await p.goBack(); await p.waitForSelector('[data-solo-mission-done]');
      await p.click('[data-solo-mission-done]'); await p.waitForSelector('[data-solo-step="cooldown"]');
      await p.click('[data-solo-skip]'); await p.waitForSelector('[data-solo-step="feel"]');
      await p.click('[data-solo-feel="easy"]'); await p.waitForSelector('[data-solo-step="done"]');
      assert.equal(await p.getAttribute('.solo-done [data-solo-stamps]', 'data-solo-stamps'), '1');
      assert.equal(await p.getAttribute('[data-solo-next-level]', 'data-solo-next-level'), 'hard');
      assert.match(await p.textContent('.solo-done h2'), /도장 쾅/);
      // 같은 날 다시 하면 도장은 그대로, 방법은 '어렵게'
      await p.click('[data-solo-restart]'); await p.click('[data-solo-skip]'); await p.waitForSelector('[data-solo-step="mission"]');
      assert.match(await p.textContent('[data-solo-how]'), /오늘의 방법 · 어렵게/);
      await p.click('button[data-solo-skip]'); await p.click('[data-solo-skip]'); await p.click('[data-solo-feel="hard"]');
      await p.waitForSelector('[data-solo-step="done"]'); assert.equal(await p.getAttribute('.solo-done [data-solo-stamps]', 'data-solo-stamps'), '1');
      assert.match(await p.textContent('.solo-done h2'), /한 번 더/);
      // 혼자 할 활동 목록: 맨 위 코스 입구, 카드는 '혼자'와 준비물, 준비물 없는 것부터
      await p.goto(base + '/solo/more', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
      assert.match(await p.textContent('[data-solo-entry] h2'), /오늘 코스를 마쳤어요/);
      const metas = await p.$$eval('[data-card-meta]', els => els.map(e => e.textContent));
      assert.ok(metas.length > 0 && metas.every(t => /혼자/.test(t) && !/반 전체/.test(t)), 'solo cards never say 반 전체');
      assert.match(metas[0], /준비물 없음/);
      assert.ok(await noOverflow(p));
      // 체육 시간 끝 QR로 들어오면 그 수업 활동을 이어 한다
      await p.goto(base + '/solo/today?from=sig-boss-raid,phone-play-001', { waitUntil: 'networkidle' });
      assert.equal(await p.getAttribute('[data-solo-step]', 'data-solo-mission'), 'phone-play-001');
      assert.equal(await p.getAttribute('[data-solo-from]', 'data-solo-from'), 'same');
      // 공용 기기: 도장 지우기
      p.once('dialog', d => d.accept()); await p.click('[data-solo-clear]');
      assert.equal(await p.getAttribute('[data-solo-stamps]', 'data-solo-stamps'), '0');
    });
    await scene(browser, 'phone solo mission from the course: three self-check buttons, short end screen, back to the course, no class record', { width: 390, height: 800 }, async p => {
      // 오늘의 미션은 정리·이완 놀이가 아니다(코스 끝에 이미 숨 고르기가 있다).
      await p.goto(base + '/solo/today', { waitUntil: 'networkidle' });
      const mission = await p.getAttribute('[data-solo-step]', 'data-solo-mission');
      assert.ok(!['phone-play-091', 'phone-play-093', 'phone-play-094', 'phone-play-098', 'phone-play-100'].includes(mission), `mission ${mission} is not a cool-down play`);
      await p.clock.install();
      await p.goto(base + '/solo/play/phone-play-001?returnTo=%2Fsolo%2Ftoday', { waitUntil: 'domcontentloaded' });
      await p.waitForSelector('[data-phone-play]');
      assert.equal(await p.locator('.game-toolbar-tv').count(), 0, 'no TV mode button when alone');
      assert.equal((await p.textContent('.pp-exit')).trim(), '코스로 돌아가기');
      // 코스에서 들어오면 규칙 첫 화면을 건너뛰고 과제 준비부터 시작한다(규칙은 코스 미션 카드가 이미 보여 줬다).
      assert.equal(await p.getAttribute('[data-phone-play]', 'data-phase'), 'plan');
      const backs = await p.evaluate(() => [...document.querySelectorAll('button,a')].filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none' && /코스로/.test((e.textContent || '') + (e.getAttribute('aria-label') || ''))).length);
      assert.equal(backs, 2, 'one back arrow at the top and one button at the bottom');
      const top = await p.locator('[data-phone-play]').boundingBox();
      assert.ok(top.y < 200, `no empty band above the play card (${top.y})`);
      for (let round = 0; round < 3; round++) {
        await p.waitForSelector('[data-phone-play][data-phase="plan"]');
        assert.equal(await p.getByRole('button', { name: /관찰 참여/ }).count(), 0, 'no observe option when alone');
        const go = await p.getByRole('button', { name: '폰 내려놓고 활동 시작' }).boundingBox();
        assert.ok(go.y + go.height <= 800, `start is in the first screen (${go.y})`);
        await p.getByRole('button', { name: '폰 내려놓고 활동 시작' }).click();
        await p.clock.runFor(4500); await p.clock.runFor(25000);
        await p.waitForSelector('[data-phone-play][data-phase="record"]');
        await p.waitForFunction(() => document.querySelector('[data-solo-record="done"]')?.textContent?.includes('해냈어요'));
        assert.deepEqual(await p.locator('.pp-solo-choices button').allTextContents(), ['✅ 해냈어요', '🔁 한 번 더', '😮‍💨 이번엔 쉴래요']);
        assert.equal(await p.locator('.phone-play input[type=checkbox]').count(), 0, 'no checkbox to tick when alone');
        const done = await p.locator('[data-solo-record="done"]').boundingBox();
        assert.ok(done && done.y + done.height <= 800 && done.height >= 44, `the main button is in the first screen (${done && done.y})`);
        await p.click('[data-solo-record="done"]');
      }
      await p.waitForSelector('.game-result-overlay');
      assert.equal(await p.locator('.class-feedback').count(), 0, 'no teacher feedback or class map slot');
      assert.equal(await p.getByText('얼마나 힘들었나요').count(), 0, 'the course asks how it felt at the end instead');
      assert.equal(await p.getByText('게임 상세 결과 보기').count(), 0);
      const kept = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('physical_class_progress')).map(k => localStorage.getItem(k)).join(''));
      assert.ok(!kept.includes('phone-play-001'), 'solo play is not written into the class progress');
      await p.click('[data-course-return]'); await p.waitForURL(/\/solo\/today$/);
      await p.waitForSelector('[data-solo-step]');
    });
    // round 196: 뽑기 한 장으로 놀이를 열고, 끝내면 새 친구가 도감에 들어간다. 예전 목록 주소는 조건을 들고 '더 많은 놀이'로 간다.
    await scene(browser, 'phone student alone: draw a card, play to the end, meet a friend, find it in the book', { width: 390, height: 800 }, async p => {
      await p.goto(base + '/solo', { waitUntil: 'networkidle' });
      assert.equal(await p.locator('[data-solo-card]').count(), 3); assert.equal(await p.locator('[data-solo-kind]').count(), 6);
      const last = await p.locator('[data-solo-kind]').last().boundingBox(); assert.ok(last.y + last.height <= 800, `six kinds fit the first screen (${last.y})`);
      assert.ok(await noOverflow(p));
      await p.click('[data-solo-card="2"]'); const go = p.locator('[data-solo-draw-go]'); const id = await go.getAttribute('data-solo-draw-go');
      await p.waitForTimeout(600); await go.click(); await p.waitForURL(new RegExp(`/solo/play/${id}`)); await p.waitForSelector(`[data-solo-play="${id}"][data-phase="intro"]`);
      await p.goto(base + '/solo/play/solo-record-sock', { waitUntil: 'networkidle' });
      const start = await p.locator('[data-solo-begin]').boundingBox(); assert.ok(start.y + start.height <= 800, `start is in the first screen (${start.y})`);
      await p.click('[data-solo-begin]'); await p.waitForTimeout(600); await p.click('[data-answer="3"]');
      for (let i = 0; i < 5; i++) { await p.waitForTimeout(420); await p.click(`[data-answer="${i < 2 ? 'yes' : 'no'}"]`); }
      await p.locator('[data-solo-play][data-phase="done"] h1').waitFor(); assert.match(await p.textContent('[data-solo-play] h1'), /5번 가운데 2번/);
      assert.ok(await p.locator('[data-solo-friend="solo-record-sock"][data-new]').isVisible(), 'a new friend is shown, not covered');
      const other = await p.locator('[data-solo-other]').boundingBox(); assert.ok(other.y + other.height <= 800, `next button is in the first screen (${other.y})`);
      assert.ok(await noOverflow(p));
      await p.waitForTimeout(1000); await p.click('[data-solo-again]'); await p.waitForSelector('[data-solo-play][data-phase="run"]');
      await p.click('[data-solo-hold]'); await p.locator('.solo-held').waitFor(); await p.click('.solo-held button'); await p.waitForSelector('.solo-held', { state: 'detached' });
      await p.goto(base + '/solo/friends', { waitUntil: 'networkidle' });
      assert.equal(await p.getAttribute('[data-solo-met]', 'data-solo-met'), '1'); assert.equal(await p.locator('[data-solo-friend-card][data-met]').count(), 1);
      await p.goto(base + '/solo?q=' + encodeURIComponent('줄넘기'), { waitUntil: 'networkidle' }); await p.waitForURL(/\/solo\/more\?q=/);
    });
    // round 196: 네 칸을 고르면 저절로 춤이 이어지고, 만든 춤이 이 기기의 '만들고 모으기'에 남는다.
    await scene(browser, 'phone student alone: fill four slots, dance to the end, find the dance under make', { width: 390, height: 800 }, async p => {
      await p.goto(base + '/solo/play/solo-make-dance', { waitUntil: 'networkidle' });
      await p.click('[data-solo-begin]'); await p.waitForTimeout(600);
      const card = await p.locator('[data-answer]').last().boundingBox(); assert.ok(card.y + card.height <= 800, `all move cards are in the first screen (${card.y})`);
      for (const id of ['star', 'clap', 'star', 'wave']) await p.click(`[data-answer="${id}"]`);
      await p.waitForSelector('[data-solo-run][data-step="dance"]'); const slot = await p.locator('.solo-slots').boundingBox(); assert.ok(slot.y + slot.height <= 800, `the four slots stay in view while dancing (${slot.y})`);
      assert.ok(await noOverflow(p));
      await p.locator('[data-solo-play][data-phase="done"]').waitFor({ timeout: 60000 });
      await p.goto(base + '/solo/kind/make', { waitUntil: 'networkidle' });
      assert.equal(await p.getAttribute('[data-solo-made]', 'data-solo-made'), '1'); assert.match(await p.textContent('[data-made="dance"]'), /별 → 손뼉 → 별 → 손 흔들기/);
      assert.equal(await p.getAttribute('[data-solo-grow]', 'data-solo-grow'), '1');
    });
    await scene(browser, 'phone: play intro text is 14px+, the brand link is a full tap target, mission icons fit, hub shows a card in the first screen', { width: 390, height: 800 }, async p => {
      await p.goto(base + '/solo/play/phone-play-018', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-phone-play][data-phase="intro"]');
      const small = await p.evaluate(() => [...document.querySelectorAll('[data-phone-play] *')].filter(el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && el.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(el).fontSize) < 14).map(el => el.textContent.trim().slice(0, 20)));
      assert.deepEqual(small, [], 'no text under 14px on the play intro');
      assert.equal(await p.getAttribute('[data-phone-play] [data-phone-icon]', 'data-icon-name'), 'ArrowUpFromLine', 'heel raise is not an envelope');
      await p.goto(base + '/solo', { waitUntil: 'networkidle' });
      const brand = await p.locator('a.activity-brand').boundingBox();
      assert.ok(brand && brand.height >= 44, `brand link height ${brand && brand.height}`);
      await p.goto(base + '/hub', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
      const card = await p.locator('[data-game-card]').first().boundingBox();
      assert.ok(card.y + card.height <= 800, `first recommended activity is in the first screen (${card.y})`);
      const folds = await p.locator('[data-conditions] > summary').evaluateAll(all => all.map(e => e.getBoundingClientRect().height));
      assert.ok(folds.length === 1 && folds[0] >= 44, `one fold holds every condition (${folds})`);
      assert.ok(await noOverflow(p));
    });
    // 처음 온 선생님이 PC에서 두 번만 눌러 첫 활동을 연다(처음 화면의 '수업 시작' → ▶ 수업 시작, 학년을 바꾸면 한 번 더). 그 사이에 창이 끼어들지 않고, 뒤로 오면 하던 수업이 보인다.
    await scene(browser, 'first visit on a PC: the lesson door and ▶ open the first activity in two presses, nothing in the way, and back is the running lesson', { width: 1366, height: 768 }, async p => {
      const run = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1') || 'null'));
      // round 177: 휴대폰 놀이는 들어가자마자 규칙 화면이다. 그 화면(.phone-class) 자체는 활동이지 그 위에 뜬 창이 아니다.
      const windows = '.tqg-backdrop, dialog[open], [role="dialog"]:not(.phone-class):visible, [role="alertdialog"]:visible';
      // 늦게 불러오는 조각이 창을 띄울 수 있어 잠깐 지켜본다.
      const clear = async where => { for (let i = 0; i < 6; i++) { assert.equal(await p.locator(windows).count(), 0, `no dialog on ${where}`); await p.waitForTimeout(250); } };
      const start = p.getByRole('button', { name: '▶ 수업 시작', exact: true }), lesson = p.locator('[data-home-door="lesson"]:visible');
      // 학년을 적은 주소. round 176~178의 처음 화면 학년 단추가 열던 것이라 즐겨찾기해 둔 선생님이 있을 수 있다.
      const byGrade = grade => p.goto(base + '/today?grade=' + encodeURIComponent(grade), { waitUntil: 'networkidle' });
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await clear('the first screen'); assert.equal(await p.evaluate(() => localStorage.getItem('physical_today_settings_v1')), null, 'nothing is saved on this device yet');
      await lesson.click(); await p.waitForURL(u => u.pathname === '/today' && u.searchParams.get('new') === '1'); // 첫 번째 누르기
      await start.waitFor(); await clear('the plan'); await p.locator('.today-quick').getByRole('button', { name: '5~6학년', exact: true }).click(); // 기억해 둔 학년이 없으니 학년을 고른다
      await p.waitForFunction(() => document.querySelector('.today-quick [aria-pressed="true"]')?.textContent.trim() === '5~6학년'); assert.equal(await p.locator('.today-quick [aria-pressed="true"]').first().innerText(), '5~6학년');
      const box = await start.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 768 && box.height >= 44, `▶ is in the first screen (${JSON.stringify(box)})`);
      assert.equal(await p.locator('.today-card button.primary:visible').count(), 1, 'one filled button on the plan');
      assert.match(await p.locator('.today-stages').innerText(), /따로 없어요/, 'the first plan of a new device needs no gear');
      const first = await p.locator('.today-stages li .today-stage-text').first().innerText();
      await start.click(); await p.waitForURL(/\/play\//); await p.waitForSelector('.today-bar'); // ▶ 누르기
      const activity = p.url(), begun = await run(); assert.equal(begun.plan.settings.grade, '5~6학년군'); assert.equal(begun.index, 0); assert.ok(first.includes(begun.plan.stages[0].title), `${first} is what opened`);
      await clear('the first activity'); assert.ok(await p.locator('.today-bar[data-quiet] .today-bar-next').isVisible(), 'the lesson bar stays quiet until the activity starts');
      assert.ok(await p.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('main, .gameplay-content')), 'the middle of the screen is the activity itself');
      // 뒤로: 새 계획이 아니라 하던 수업이 보이고, 큰 단추가 같은 활동을 다시 연다.
      const running = async why => {
        await p.waitForSelector('#today-stage-title'); await p.waitForURL(u => u.search === '', { timeout: 5000 }).catch(() => assert.fail(`${why}: ${p.url()}`)); // 주소는 화면이 그려진 직후에 비워진다
        assert.equal(await start.count(), 0, why); assert.match(await p.locator('.today-card .eyebrow').first().innerText(), /오늘 수업 · 1\/\d/, why); assert.equal((await run()).startedAt, begun.startedAt, why);
      };
      await p.goBack(); await running('back shows the running lesson'); await clear('the running lesson');
      await p.locator('.today-big').click(); await p.waitForURL(activity);
      // 다른 학년을 적은 주소로 오면 앞 수업을 치우지 않고 묻는다. 이어 하기를 고르면 하던 수업으로 돌아온다.
      await byGrade('1~2학년'); await p.waitForSelector('[data-left-over="grade"]'); assert.match(await p.locator('[data-left-over]').innerText(), /5~6학년/);
      await p.waitForTimeout(600); // 0.5초 안에 이어 누르면 두 번 누르기로 보고 받지 않을 수 있다.
      await p.getByRole('button', { name: '이어 하기', exact: true }).click(); await running('the running lesson goes on');
      // 처음 화면의 '수업 시작'이나 같은 학년의 주소로 오면 묻지 않고 하던 수업으로 돌아온다. 거기서 마친 수업은 새로고침해도 새 계획이 아니라 끝 화면이다.
      await byGrade('5~6학년군'); await running('the same grade goes back to the running lesson');
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await lesson.click(); await running('the lesson door goes back to the running lesson');
      // 앞 반 수업인지 알 수 있게 언제 시작한 몇 학년 수업인지 적혀 있다. 그냥 돌아온 화면에는 없다.
      assert.match(await p.locator('[data-resumed]').innerText(), /에 시작한 5~6학년 수업을 이어서 하고 있어요/);
      assert.equal(await p.getAttribute('#today-stage-title', 'aria-describedby'), 'today-resumed', 'the title read out on arrival says that this lesson was already running');
      // 미리 시작해 둔 수업에서 '지금부터 다시 세기'를 두 번 눌러도, 줄이 밀려 올라온 '수업 끝내기'가 눌려 수업이 끝나지 않는다.
      await p.evaluate(() => { const k = 'physical_today_run_v1', r = JSON.parse(sessionStorage.getItem(k)); r.startedAt -= 480000; r.stageStartedAt -= 480000; sessionStorage.setItem(k, JSON.stringify(r)); });
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await lesson.click(); await p.locator('[data-resumed]').waitFor(); await p.waitForTimeout(600);
      await p.locator('[data-restart]').dblclick(); await p.locator('[data-restart]').waitFor({ state: 'detached' }); assert.equal((await run()).finishedAt, undefined, 'a double press on starting the clock again does not end the lesson'); assert.ok(await p.locator('[data-resumed]').isVisible());
      const ended = async why => { await p.waitForSelector('.today-card h1'); assert.match(await p.locator('.today-card h1').innerText(), /오늘 수업을 마쳤어요/, why); assert.equal(await start.count(), 0, why); };
      await p.locator('[data-end-here]').click(); await p.waitForFunction(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1')).finishedAt > 0); await p.waitForSelector('#today-summary-title'); await ended('the end screen');
      await p.reload({ waitUntil: 'networkidle' }); await ended('the end screen stays after a reload');
      // 마친 뒤 처음 화면에서 '수업 시작'을 다시 누르면 끝 화면이 아니라 새 계획이다. 마친 수업은 작은 링크로 다시 본다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await lesson.click(); await start.waitFor(); await p.click('[data-last-lesson]'); await start.waitFor({ state: 'detached' }); await p.getByRole('button', { name: '새 수업 짜기', exact: true }).click(); await start.waitFor(); assert.equal(await run(), null);
      // '수업 시작'을 두 번 눌러도 계획만 열리고 수업이 저절로 시작되지 않는다. 학년은 지난번에 고른 그대로다.
      await p.addInitScript(() => { window.__press = []; addEventListener('click', e => window.__press.push({ on: (e.target.closest('a, button')?.querySelector('strong') ?? e.target.closest('a, button'))?.innerText.trim(), at: performance.now() }), true); });
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await lesson.dblclick(); await start.waitFor(); await p.waitForTimeout(300);
      assert.equal(new URL(p.url()).search, '?new=1', 'a double press on the door only opens the plan'); assert.equal(await run(), null, 'a double press on the door does not start the lesson');
      assert.equal(await p.locator('.today-quick [aria-pressed="true"]').first().innerText(), '5~6학년', 'the grade of the last lesson is remembered');
      // 옆으로 눕힌 폰에서는 '수업 시작'이 있던 자리에 ▶가 온다. 화면이 바뀌는 사이의 둘째 누름이 ▶에 닿아도 시작되지 않아야 한다.
      // 두 누름 사이가 0.45초를 넘으면(느린 컴퓨터) 두 번 누르기가 아니므로 처음부터 다시 누른다.
      await p.setViewportSize({ width: 915, height: 412 }); const play = await start.boundingBox();
      for (let turn = 0, quick = false; turn < 5 && !quick; turn++) {
        await p.locator('header a[href="/"]').first().click(); await lesson.waitFor(); await p.waitForTimeout(600);
        const box = await lesson.boundingBox(), x = (Math.max(play.x, box.x) + Math.min(play.x + play.width, box.x + box.width)) / 2, y = (Math.max(play.y, box.y) + Math.min(play.y + play.height, box.y + box.height)) / 2;
        await p.evaluate(() => { window.__press = []; }); await p.mouse.click(x, y); await start.waitFor();
        await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 });
        const [first, second] = await p.evaluate(() => window.__press); assert.deepEqual([first.on, second.on], ['수업 시작', '▶ 수업 시작'], 'both presses are on the same spot');
        quick = second.at - first.at < 450; if (quick) assert.equal(await run(), null, `the second press of a double press does not start the lesson (${Math.round(second.at - first.at)}ms)`);
        else { await p.evaluate(() => sessionStorage.removeItem('physical_today_run_v1')); await p.goto(base + '/today?new=1', { waitUntil: 'networkidle' }); }
      }
      await p.waitForTimeout(600); await start.click(); await p.waitForURL(/\/play\//); assert.equal((await run()).plan.settings.grade, '5~6학년군', 'one press later starts it');
    });
    // 그림 카드는 사흘에 한 바퀴 돈다. 어느 날에 검사하든 열두 장을 모두 눌러 본다. 주소가 먼저 바뀌므로 그 활동의 제목이 나올 때까지 본다(처음 화면의 카드 이름은 제목이 아니다).
    await scene(browser, 'home picture cards: all twelve open their own activity, and a screen left open overnight shows the new day when you come back', { width: 1280, height: 900 }, async p => {
      const at = d => new Date(2026, 11, 28 + d, 10), cards = () => p.locator('[data-home-card]').evaluateAll(all => all.map(a => [a.dataset.homeCard, a.querySelector('strong').textContent]));
      const seen = new Map(), days = []; await p.clock.setFixedTime(at(0));
      for (let d = 0; d < 3; d++) {
        if (d) { await p.clock.setFixedTime(at(d)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForFunction(id => document.querySelector('[data-home-card]').dataset.homeCard !== id, days[d - 1]); }
        else await p.goto(base + '/', { waitUntil: 'networkidle' });
        const list = await cards(); assert.equal(list.length, 4); days.push(list[0][0]);
        for (const [id, name] of list) {
          // round 180: 풍선 배구만 준비물을 보이고, 한 모둠의 차례를 불러 주는 활동 화면 대신 반 전체의 규칙·시계 화면으로 연다.
          const balloon = id === 'desk-balloon-volley', card = p.locator(`[data-home-card="${id}"]`); assert.equal(/준비물\s풍선/.test(await card.innerText()), balloon, id);
          seen.set(id, name); await card.click(); await p.waitForURL(u => u.pathname === (balloon ? '/hub/screen/' : '/play/') + id);
          await p.locator('h1, h2').filter({ hasText: name }).first().waitFor(); assert.equal(await p.locator('.home-doors').count(), 0, id);
          if (balloon) { assert.match(await p.locator('[data-class-how]').innerText(), /모둠마다 풍선 하나로 한꺼번에/); assert.ok(await p.getByRole('button', { name: '▶ 시작' }).isVisible()); }
          await p.goto(base + '/', { waitUntil: 'networkidle' });
        }
      }
      assert.equal(seen.size, 12, [...seen.keys()].join());
    });
    // '최근에 연 활동'의 이름을 받는 동안에도 자리를 잡아 두어, 아래 도구 단추가 누르려는 순간 밀리지 않는다(이름이 길고 즐겨찾기가 있을 때). 미리 받아 둔 파일을 쓰지 않게 서비스워커를 끈다.
    await scene(browser, 'home: the tools below do not move while the names of the last activities are loading', { width: 1280, height: 900 }, async p => {
      const slow = await browser.newContext({ serviceWorkers: 'block' });
      // 글씨를 키우거나 TV 모드를 켜도 같다. 넓은 화면에서는 셋째 활동까지 보이고, 좁은 화면에서는 Tab으로 옮기면 화면 안으로 들어온다.
      await slow.addInitScript(() => { localStorage.setItem('physical_recent_activities_v1', JSON.stringify(['musical_freeze', 'phone-play-031', 'phone-play-010'])); localStorage.setItem('physical_favorites', JSON.stringify(['phone-play-031'])); });
      try {
        for (const [width, height, text, tv] of [[390, 844], [390, 844, 'xlarge'], [390, 844, 'xlarge', 'on'], [360, 640, 'normal', 'on'], [820, 1180], [1024, 768], [1024, 768, 'xlarge'], [1366, 768], [1366, 768, 'xlarge', 'on']]) {
          const at = [width, text, tv].filter(Boolean).join(' '), q = await slow.newPage(); await q.addInitScript(([text, tv]) => { localStorage.setItem('physical_text_scale_v1', text || 'normal'); localStorage.setItem('physical_tv_mode_v1', tv || 'off'); }, [text, tv]); await q.setViewportSize({ width, height }); let open; const gate = new Promise(done => { open = done; });
          await q.route(/HomeMine-[^/]+\.js$/, async route => { await gate; await route.continue(); });
          await q.goto(base + '/', { waitUntil: 'domcontentloaded' }); await q.waitForSelector('.home-mine[aria-hidden]', { state: 'attached' }); await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(300);
          const top = () => q.locator('.home-panels').evaluate(e => Math.round(e.getBoundingClientRect().top + window.scrollY)), before = await top();
          open(); await q.waitForSelector('[data-home-mine="recent"]'); assert.equal(await q.locator('[data-home-mine-link]').count(), 3); await q.waitForTimeout(200); const after = await top();
          assert.ok(Math.abs(after - before) <= 1, `${at}: ${before} → ${after}`); assert.ok(await noOverflow(q), at);
          const inside = i => q.locator('[data-home-mine-link]').nth(i).evaluate(e => { const r = e.getBoundingClientRect(), box = e.closest('.home-mine').getBoundingClientRect(); return r.left >= box.left && r.right <= box.right; });
          if (width > 900) for (const i of [0, 1, 2]) assert.ok(await inside(i), `${at}: activity ${i + 1} is in the row`);
          else { await q.locator('[data-home-mine-link]').first().focus(); await q.keyboard.press('Tab'); await q.keyboard.press('Tab'); await q.waitForTimeout(150); assert.ok(await inside(2), `${at}: Tab brings the third activity into view`); }
          await q.close();
        }
      } finally { await slow.close(); }
    });
    // round 179: 처음 화면의 그림 카드·도구·이런 날엔이 실제로 그곳을 열고, 같은 것들이 제자리(수업 도구·활동 찾기·이용 안내)에도 있다(단추 수는 mobile-layout-smoke가 센다).
    await scene(browser, 'picture cards, what the app takes over and hard-day buttons open their places from home; tools, the activity page and the guide keep them too', { width: 1280, height: 900 }, async p => {
      const home = () => p.goto(base + '/', { waitUntil: 'networkidle' });
      for (const tool of ['timer', 'role-swap', 'groups', 'draw']) { await home(); await p.click(`[data-home-tool="${tool}"]`); await p.waitForURL(u => u.pathname === '/tools' && u.searchParams.get('tool') === tool); await p.locator(`[data-tool-panel="${tool}"]`).waitFor(); }
      await home(); await p.click('[data-home-tool="records"]'); await p.waitForURL(/\/class-progress$/); await p.locator('[data-tab-term]').waitFor();
      for (const day of ['rain', 'noprep', 'five']) { await home(); await p.click(`[data-home-day="${day}"]`); await p.waitForURL(u => u.pathname === '/hub' && u.searchParams.get('situation') === day); await p.waitForSelector(`[data-quick-situation="${day}"][aria-pressed="true"]`); assert.ok(await p.locator('[data-game-card]').count() >= 3, day); }
      await home(); await p.click('[data-home-low]'); await p.waitForURL(/\/hub\/low$/); await p.waitForSelector('[data-low-time-card]');
      await home(); await p.click('[data-home-all]'); await p.waitForURL(/\/hub$/); await p.waitForSelector('[data-game-card]');
      await home(); await p.click('[data-home-tools]'); await p.waitForURL(/\/tools$/);
      await p.goto(base + '/tools', { waitUntil: 'networkidle' });
      for (const place of ['[data-tool="timer"]', '[data-tool="role-swap"]', '[data-tool="groups"]']) assert.ok(await p.locator(place).isVisible(), `${place} is on the tools page`);
      await p.goto(base + '/class-progress', { waitUntil: 'networkidle' }); assert.ok(await p.locator('[data-tab-term]').isVisible(), 'the term sheet is a tab of the class records');
      await p.goto(base + '/hub', { waitUntil: 'networkidle' });
      for (const day of ['classroom', 'noprep', 'five']) assert.ok(await p.locator(`[data-quick-situation="${day}"]`).isVisible(), `${day} is a button on the activity page`);
      await p.click('[data-quick-situation="noprep"]'); await p.waitForURL(/\/hub\?situation=noprep/); await p.waitForSelector('[data-quick-situation="noprep"][aria-pressed="true"]'); assert.ok(await p.locator('[data-game-card]').count() >= 3);
      await p.click('[data-quick-situation="noprep"]'); await p.waitForURL(/\/hub$/); await p.waitForSelector('[data-quick-situation="noprep"][aria-pressed="false"]');
      await p.click('[data-conditions] > summary'); await p.getByRole('button', { name: /준비물 없는 놀이만/ }).click(); await p.waitForURL(/\/hub\?collection=phone/); await p.waitForSelector('[data-game-card]');
      await p.goto(base + '/manual#manual-moments', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-manual-fold="moments"][open]');
      assert.equal(await p.locator('[data-guide-moments] [data-moment]').count(), 3);
      assert.deepEqual(await p.$$eval('[data-guide-moments] a', links => links.map(a => a.getAttribute('href'))), ['/play/sig-surprise-freeze', '/tools?tool=role-swap', '/class-progress?tab=term&sample=1']);
      await p.click('[data-guide-term-sample]'); await p.waitForURL(/tab=term&sample=1/); await p.waitForSelector('[data-term-sample]');
      assert.equal(await p.textContent('[data-term-plays]'), '18판'); assert.equal(await p.locator('.cp-share').count(), 0, 'the sample cannot be printed or exported');
      await p.click('[data-term-sample-close]'); await p.waitForSelector('[data-term-sample-open]');
      assert.equal(await p.locator('[data-term-sample]').count(), 0);
      await p.setViewportSize({ width: 390, height: 800 }); await p.goto(base + '/', { waitUntil: 'networkidle' }); assert.ok(await noOverflow(p));
      for (const guide of ['/manual', '/manual/student']) { await p.goto(base + guide, { waitUntil: 'networkidle' }); assert.ok(await noOverflow(p), guide); }
    });
    await scene(browser, 'home remembers the last activities of this device; favourites, the weekly theme, the demo and the address QR are one step away; the intro video opens from the home banner and downloads nothing until then', { width: 1280, height: 900 }, async p => {
      // round 178: 지난번에 한 활동은 '최근에 한 것 먼저' 정렬, 즐겨찾기는 '⭐ 즐겨찾기만'으로 본다. 둘 다 활동 찾기의 '조건' 안에 있다.
      await p.goto(base + '/hub', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]'); const starred = await p.getAttribute('[data-game-card]', 'data-game-card');
      await p.locator('.activity-fav').first().click(); await p.goto(base + '/play/sig-move-bingo', { waitUntil: 'networkidle' });
      // round 179: 활동을 연 기기의 처음 화면에는 '최근에 연 활동' 한 줄이 생긴다. 처음 온 기기에는 없고, 그 줄에 쓰는 목록도 받지 않는다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-home-mine="recent"]'); assert.equal(await p.locator('[data-home-mine-link]').first().getAttribute('data-home-mine-link'), 'sig-move-bingo');
      await p.click('[data-home-favorites]'); await p.waitForURL(/\/hub\?fav=1$/); await p.waitForSelector('[data-chosen="fav"]');
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('[data-home-mine-link="sig-move-bingo"]'); await p.waitForURL(/\/play\/sig-move-bingo$/);
      await p.evaluate(() => { sessionStorage.setItem('keep', JSON.stringify({ ...localStorage })); localStorage.clear(); });
      const asked = []; const listen = r => asked.push(r.url()); p.on('request', listen); await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(300); p.off('request', listen);
      assert.equal(await p.locator('.home-mine').count(), 0); assert.ok(!asked.some(url => /HomeMine|homeCatalog|homeIndex/.test(url)), `a new device does not download the list (${asked.filter(url => /assets/.test(url)).length} files)`);
      await p.evaluate(() => { for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem('keep')))) localStorage.setItem(k, v); sessionStorage.removeItem('keep'); });
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('[data-home-all]'); await p.waitForURL(/\/hub$/);
      await p.click('[data-conditions] > summary'); await p.click('[data-fav-toggle]'); await p.waitForURL(/\/hub\?fav=1$/); await p.waitForSelector('[data-chosen="fav"]');
      assert.deepEqual(await p.$$eval('[data-game-card]', cards => cards.map(c => c.dataset.gameCard)), [starred]);
      await p.click('[data-chosen="fav"]'); await p.waitForURL(/\/hub$/); assert.equal(await p.evaluate(() => document.activeElement?.tagName), 'SUMMARY', 'focus stays by the conditions');
      await p.selectOption('[data-sort]', 'recent'); await p.waitForURL(/order=recent/); await p.waitForFunction(() => document.querySelector('[data-game-card]')?.dataset.gameCard === 'sig-move-bingo');
      await p.locator('.activity-name-link').first().click(); await p.waitForURL(/\/play\/sig-move-bingo\?returnTo=/);
      // 이번 주 테마도 '조건' 안에 있다.
      await p.goto(base + '/hub', { waitUntil: 'networkidle' }); await p.click('[data-conditions] > summary'); await p.click('[data-theme-toggle]'); await p.waitForURL(/\/hub\?theme=[^&]+$/); await p.waitForSelector('[data-chosen="theme"]'); await p.waitForSelector('[data-game-card]');
      // round 189: 소개 영상 단추는 처음 화면과 이용 안내에 하나씩 있다. 누르기 전에는 영상도 썸네일도 받지 않고, 닫으면 멈춘다.
      const media = []; const hear = r => { if (/\/media\//.test(r.url())) media.push(new URL(r.url()).pathname); }; p.on('request', hear);
      await p.goto(base + '/', { waitUntil: 'networkidle' }); assert.equal(await p.locator('[data-intro-video]:visible').count(), 1, 'one intro video button on home'); assert.deepEqual(media, []);
      await p.click('[data-intro-video]'); await p.waitForSelector('#intro-video-dialog[open]'); await p.waitForFunction(() => document.querySelector('#intro-video-dialog video').videoWidth > 0);
      assert.ok(media.includes('/media/intro-720.mp4') && media.includes('/media/intro-poster.jpg') && !media.includes('/media/intro.mp4'), media.join());
      await p.click('.intro-video-close'); assert.equal(await p.locator('#intro-video-dialog[open]').count(), 0); assert.equal(await p.$eval('#intro-video-dialog video', v => v.paused), true);
      // 이용 안내는 선생님용과 학생용 둘이다. 주소가 먼저 바뀌므로 단추가 보일 때까지 기다렸다 누른다. 예전 안내 주소도 이 둘로 열린다.
      await p.locator('.unified-home header a[href="/manual"]').click(); await p.waitForURL(/\/manual$/); await p.locator('[data-guide-for="student"]').waitFor(); assert.equal(await p.locator('[data-intro-video]:visible').count(), 1, 'one intro video button in the manual');
      p.off('request', hear);
      await p.click('[data-guide-for="student"]'); await p.waitForURL(/\/manual\/student$/); await p.waitForSelector('[data-student-way="alone"]');
      for (const [old, now] of [['/guide', '/manual'], ['/about', '/manual'], ['/demo', '/manual'], ['/try', '/manual/student']]) { await p.goto(base + old, { waitUntil: 'networkidle' }); await p.waitForURL(u => u.pathname === now); }
      // 앱 주소 QR: 처음 화면 머리글의 단추. 닫으면 초점이 그 단추로 돌아온다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('[data-home-qr]'); await p.waitForSelector('#access-qr-dialog[open] img');
      await p.locator('#access-qr-dialog button').first().click(); await p.locator('#access-qr-dialog[open]').waitFor({ state: 'detached' });
      await p.waitForFunction(() => document.activeElement?.matches('[data-home-qr]'));
    });
    for (const [device, viewport] of [['TV', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
      await scene(browser, `low-grade plays (${device}): open from the playground, watch first, follow, pause, record and come back`, viewport, async p => {
        await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-low-time-card]');
        // One group is open at a time. The page stays about two screens long; opening every group still shows all 78 cards.
        assert.ok(await p.evaluate(() => document.documentElement.scrollHeight / innerHeight) < 2.2, 'the first view is short');
        let all = 0; for (const group of await p.locator('[data-low-group]:not([data-low-group="now"])').evaluateAll(list => list.map(e => e.dataset.lowGroup))) { await p.click(`[data-low-group="${group}"]`); await p.waitForSelector(`[data-pack="${group}"]`); all += await p.locator('[data-low-card]').count(); }
        assert.equal(all, 78, '73 low-grade plays and 5 expression plays'); assert.ok(await noOverflow(p));
        await p.click('[data-low-group="ball"]');
        await p.locator('[data-low-card] >> text=바구니에 쏙').first().click(); await p.waitForURL(/\/play\/low-ball-basket/);
        await p.waitForSelector('[data-low-start]'); assert.ok(await noOverflow(p));
        await p.click('[data-low-start]'); await p.waitForSelector('[data-phase="watch"]');
        await p.waitForSelector('[data-phase="do"]', { timeout: 12000 });
        for (const control of ['[data-low-pause]', '[data-low-next]']) {
          const box = await p.locator(control).boundingBox();
          assert.ok(box && box.height >= 44 && box.y >= 0 && box.y + box.height <= viewport.height, `${control} is on the first screen`);
        }
        await p.click('[data-low-pause]'); await p.waitForSelector('text=잠깐 멈췄어요');
        const held = await p.locator('.low-time').innerText(); await p.waitForTimeout(1500);
        assert.equal(await p.locator('.low-time').innerText(), held, 'the timer holds while paused');
        await p.click('[data-low-pause]');
        for (let i = 0; i < 20 && !(await p.locator('[data-low-record]').count()); i++) await p.click('[data-low-next]');
        await p.waitForSelector('[data-low-record]'); assert.ok(await noOverflow(p));
        await p.locator('.game-toolbar-back').click(); await p.waitForURL(/\/hub\/low$/);
      });
    }
    await scene(browser, 'low grade in the activity list: archive included, low-only first, short rules on the class screen', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/hub?grade=' + encodeURIComponent('1~2학년'), { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
      assert.equal(await p.locator('[data-game-card]').first().locator('[data-low-only]').count(), 1); assert.equal(await p.locator('[data-low-link]').count(), 1);
      await p.goto(base + '/hub/screen/phone-play-103?low=1', { waitUntil: 'networkidle' }); await p.waitForSelector('text=뛰지 않고 걸어요.');
      await p.locator('[data-class-more] > summary').click(); await p.click('[data-low-toggle]'); assert.equal(await p.locator('text=뛰지 않고 걸어요.').count(), 0, 'the original rules come back');
    });
    for (const [device, viewport] of [['TV', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
      await scene(browser, `1-2 grade lesson (${device}): six short plays, record one, the stamp board fills and the lesson goes on`, viewport, async p => {
        await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.click('[data-low-today]'); await p.waitForURL(/\/today/);
        await openChange(p); await p.waitForSelector('[data-low-lesson]'); assert.equal(await p.locator('.today-stages li').count(), 7, 'warm-up, four short plays, cool-down, look back');
        await p.click('.today-big'); await p.waitForURL(/\/play\/low-animal-/); const first = new URL(p.url()).pathname; await p.click('[data-low-start]');
        await playLow(p);
        // round 177: 수업 중 끝 화면은 '한 번 더'와 '다음 ▶'뿐이다. '다음 ▶'이 도장을 찍고 바로 다음 단계로 간다(결과 카드를 거치지 않는다).
        const ends = p.locator('.low-done button, .low-done summary'); assert.deepEqual((await ends.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()), ['다음 ▶', '🔁 한 번 더']);
        // round 180: 한 동작만 하고 넘긴 판은 다음으로 가려던 것이라 '다음 ▶'이 큰 단추이고, 스페이스·리모컨도 그것을 누른다.
        assert.equal(await p.locator('.low-start[data-lesson-next="low"][data-step-next]').count(), 1, 'after skipping, 다음 ▶ is the main button');
        for (const box of await ends.evaluateAll(list => list.map(e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.height]; }))) assert.ok(box[0] >= 0 && box[1] <= viewport.height && box[2] >= 44, `both buttons are on the first screen ${box}`);
        assert.equal(await p.locator('.today-bar-next').count(), 0, 'one 다음 ▶ on the screen'); assert.ok(await noOverflow(p));
        await p.click('[data-lesson-next="low"]'); await p.waitForURL(u => u.pathname !== first && /^\/play\/low-(street|story|ball|learn|season|animal)-/.test(u.pathname)); assert.equal(await p.locator('.game-result-card').count(), 0);
        await p.goto(base + '/hub/low/board', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-stamp-board="1"]'); assert.ok(await noOverflow(p));
        assert.equal(await p.locator('.stamp-picture').first().locator('li[data-on]').count(), 1, 'one play, one stamp');
        const picture = await p.locator('.stamp-picture').first().boundingBox(); assert.ok(picture.y + picture.height <= viewport.height, 'the picture is on the first screen');
      });
    }
    for (const [device, viewport] of [['TV', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
      await scene(browser, `season picks and home cards (${device}): pick a time of year, choose cards, print one sheet of four`, viewport, async p => {
        await p.goto(base + '/hub/low', { waitUntil: 'networkidle' });
        await p.click('[data-low-time-pick="first-week"]'); await p.waitForSelector('[data-low-time="first-week"]');
        assert.equal(await p.locator('[data-low-time-card]').count(), 4); assert.equal(await p.locator('[data-low-time-card="low-season-friend"]').count(), 1);
        await p.click('[data-low-home]'); await p.waitForURL(/\/hub\/low\/home$/); await p.waitForSelector('[data-home-card]');
        assert.equal(await p.locator('[data-home-card]').count(), 4); assert.ok(await noOverflow(p));
        await p.click('[data-home-pick="walk"]'); assert.match(await p.locator('[data-home-print]').innerText(), /A4 2장/);
        for (const id of ['mirror', 'clap', 'balance', 'animal']) await p.click(`[data-home-pick="${id}"]`);
        await p.check('[data-home-same]'); assert.equal(await p.locator('[data-home-card="walk"]').count(), 4, 'one card fills the sheet');
        await p.emulateMedia({ media: 'print' }); assert.equal(await p.locator('.home-cards-tools').isVisible(), false);
        assert.equal((((await p.pdf({ preferCSSPageSize: true })).toString('latin1')).match(/\/Type\s*\/Page\b/g) || []).length, 1, 'exactly one A4 page');
        await p.emulateMedia({ media: 'screen' }); await p.click('[data-home-pick="walk"]'); assert.ok(await p.locator('[data-home-print]').isDisabled());
      });
    }
    // round 176: 준비물 단추를 '바꾸기' 안의 하나(data-gear-switch)로 합쳤고, 아무것도 고른 적 없는 기기는 준비물 없이 시작한다.
    await scene(browser, 'low lesson plan: rounds per play, a first plan without gear, and one switch for what to bring', { width: 1280, height: 800 }, async p => {
      await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.click('[data-low-today]'); await p.waitForSelector('[data-low-gear]');
      assert.match(await p.locator('.today-stages li').first().innerText(), /한 번 약 [23]분 · [12]번 · 약 \d분/);
      const nothing = async why => { assert.match(await p.locator('[data-low-gear]').innerText(), /따로 챙길 것이 없어요/, why); assert.equal(await p.locator('[data-low-gear] li').count(), 0, why); assert.equal(await p.locator('.today-stages li').count(), 7); };
      await nothing('a device that never chose anything starts without gear');
      // 준비물을 쓰기로 하면 챙길 것이 있는 계획이 나온다(없는 날도 있어 🔀로 넘겨 본다). 다시 누르면 곧바로 없어진다.
      await openChange(p); await p.click('[data-gear-switch="gear"]'); await p.waitForSelector('[data-gear-switch="none"]');
      for (let i = 0; i < 12 && !(await p.locator('[data-low-gear] li').count()); i++) await p.getByRole('button', { name: /다른 활동으로/ }).click();
      assert.ok(await p.locator('[data-low-gear] li').count() > 0, 'plays with gear come back');
      await p.click('[data-gear-switch="none"]'); await p.waitForSelector('[data-gear-switch="gear"]'); await nothing('one press takes the gear away');
      await p.reload({ waitUntil: 'networkidle' }); await nothing('the choice is remembered'); await openChange(p); assert.equal(await p.locator('[data-gear-switch="gear"]').count(), 1); assert.ok(await noOverflow(p));
      assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('physical_today_settings_v1')).noGear), true);
    });
    for (const [device, viewport] of [['TV', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
      await scene(browser, `low lesson (${device}): once more a little harder comes first, and 다음 ▶ stamps before moving on`, viewport, async p => {
        await p.clock.install();
        await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.click('[data-low-today]'); await settle(p); await p.click('.today-big'); await p.waitForURL(/\/play\/low-animal-/); const first = new URL(p.url()).pathname; await p.click('[data-low-start]');
        const run = () => playLowThrough(p);
        await run(); assert.match(await p.locator('[data-low-rounds]').innerText(), /번 가운데 1번 했어요/);
        assert.equal(await p.locator('.low-start[data-low-again]').count(), 1, 'another round is the main button while there is time');
        assert.match(await p.locator('.low-done h1').innerText(), /참 잘했어요/);
        await p.click('[data-low-again]'); await p.waitForSelector('.low-way'); await run(); assert.match(await p.locator('[data-low-rounds]').innerText(), /번 가운데 2번 했어요/);
        assert.equal(await p.locator('[data-lesson-next]').count(), 1, 'one 다음 ▶ on the screen'); await p.click('[data-lesson-next="low"]'); await p.waitForURL(u => u.pathname !== first && /^\/play\/low-(street|story|ball|learn|season|animal)-/.test(u.pathname));
        await p.goto(base + '/hub/low/board', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-stamp-board="1"]');
        assert.equal(await p.locator('.stamp-picture').first().locator('li[data-on]').count(), 1, 'one play, one stamp');
      });
    }
    await scene(browser, 'low lesson on a short phone: once more is in the first screen, rounds survive a reload, a double press moves one stage', { width: 390, height: 664 }, async p => {
      await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.click('[data-low-today]'); await settle(p); await p.click('.today-big'); await p.click('[data-low-start]');
      const run = () => playLow(p);
      await run(); const again = await p.locator('[data-low-again]').boundingBox(); assert.ok(again.y >= 0 && again.y + again.height <= 664, JSON.stringify(again));
      const go = await p.locator('[data-lesson-next="low"]').boundingBox(); assert.ok(go.y >= 0 && go.y + go.height <= 664 && go.height >= 44, JSON.stringify(go));
      await p.reload({ waitUntil: 'networkidle' }); await p.click('[data-low-start]'); await run(); assert.match(await p.locator('[data-low-rounds]').innerText(), /번 가운데 2번 했어요/);
      await p.goto(base + '/today', { waitUntil: 'networkidle' }); assert.match(await p.locator('.today-clock').innerText(), /2번 했어요/);
      const index = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1')).index);
      // 그날 첫 놀이의 계획 횟수(많아야 2번)와 지난 시간에 따라 큰 단추가 '한 번 더'이거나 '다음 단계'이다. 누른 뒤의 단계에서 한 칸만 가는지 본다.
      await p.click('.today-big'); await p.waitForSelector('[data-low-start]'); await p.waitForTimeout(1000); const from = await index(); await p.dblclick('.today-bar-next', { delay: 20 }); await p.waitForTimeout(400);
      assert.equal(await index(), from + 1, 'two quick presses are one step');
    });
    await scene(browser, 'low play sitting down: the words never ask for walking or jumping, and freeze comes at once', { width: 1280, height: 800 }, async p => {
      await p.goto(base + '/play/low-animal-freeze', { waitUntil: 'networkidle' }); await p.click('[data-low-seated]'); await p.click('[data-low-start]');
      for (let i = 0; i < 24 && !(await p.locator('[data-low-record]').count()); i++) {
        const words = (await p.locator('.low-stage h1, .low-say, .low-badge').allInnerTexts()).join(' '); assert.doesNotMatch(words, /걸어요|뛰어요|서요/);
        if (/얼음!/.test(await p.locator('.low-stage h1').innerText())) { assert.equal(await p.getAttribute('.low-play', 'data-phase'), 'do', 'no preview before freezing'); assert.match(words, /그대로 멈춰요/); assert.equal(await p.locator('.low-figure animate, .low-figure animateTransform').count(), 0, 'the child in the picture stands still too'); }
        await p.click('[data-low-next]');
      }
      assert.equal(await p.locator('[data-low-record]').count(), 1);
    });
    await scene(browser, 'printing two sheets of home cards: the skip link stays off the paper', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/hub/low/home', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-home-card]'); await p.click('[data-home-pick="walk"]');
      await p.emulateMedia({ media: 'print' }); assert.equal(await p.locator('.skip-nav:visible, .skip-link:visible').count(), 0);
    });
    for (const [width, height] of [[1366, 650], [1280, 600], [960, 540], [844, 390]]) {
      await scene(browser, `whole-class signal at ${width}x${height}: nothing is cut off`, { width, height }, async p => {
        await p.goto(base + '/play/phone-play-010', { waitUntil: 'networkidle' }); await p.waitForSelector('.phone-class[data-phase="rules"]'); // round 177: 들어가면 바로 규칙과 ▶ 시작이다
        for (let i = 0; i < 40; i++) {
          const r = await p.evaluate(() => { const s = document.querySelector('.phone-class'), g = s && s.querySelector('.pc-signal'); return g && { phase: s.dataset.phase, over: g.scrollHeight - g.clientHeight, low: s.querySelector('.pc-controls').getBoundingClientRect().bottom - innerHeight }; });
          if (r) assert.ok(r.over <= 2 && r.low <= 0, `${r.phase}: ${JSON.stringify(r)}`);
          if (r && r.phase === 'active') return;
          const next = p.locator('.pc-controls button', { hasText: /▶ 시작|바로 시작/ }).first(); if (await next.count()) await next.click({ timeout: 1000 }).catch(() => {}); await p.waitForTimeout(150);
        }
        assert.fail('the activity never started');
      });
    }
    // round 177: 눕힌 휴대폰의 수업에서 장소 안내·먼저 정할 것이 함께 있어도 규칙 세 줄이 눌려 사라지지 않고, '▶ 시작'은 늘 보인다.
    for (const [scale, width, height] of [['normal', 844, 390], ['xlarge', 844, 390], ['normal', 667, 375]]) {
      await scene(browser, `lesson on a phone lying down ${width}x${height} ${scale}: all three rules and the start button are on the screen`, { width, height }, async p => {
        await p.addInitScript(s => { if (s !== 'normal') localStorage.setItem('physical_text_scale_v1', s); }, scale);
        await p.goto(base + '/today', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: '▶ 수업 시작' }).click(); await p.waitForURL(/play|hub/);
        for (const id of ['phone-play-042', 'phone-play-102', 'phone-play-104']) {
          await p.evaluate(id => { const k = 'physical_today_run_v1', r = JSON.parse(sessionStorage.getItem(k)); r.plan.stages[0].gameId = id; sessionStorage.setItem(k, JSON.stringify(r)); }, id);
          await p.goto(base + `/play/${id}?returnTo=%2Ftoday`, { waitUntil: 'networkidle' }); await p.waitForSelector('.today-bar'); await p.waitForSelector('.pc-rules li');
          const m = await p.evaluate(() => { const box = document.querySelector('.pc-rules'), clip = getComputedStyle(box).overflowY === 'visible' ? Infinity : box.getBoundingClientRect().bottom, go = document.querySelector('.pc-go').getBoundingClientRect(); return { rules: [...box.querySelectorAll('li')].map(li => Math.round(li.getBoundingClientRect().bottom)), clip, top: Math.round(go.top), bottom: Math.round(go.bottom), high: innerHeight }; });
          assert.equal(m.rules.length, 3, id); assert.ok(m.rules.every(y => y <= m.clip + 1 && y <= m.top + 1) && m.top >= 0 && m.bottom <= m.high + 1, `${id}: ${JSON.stringify(m)}`);
        }
      });
    }
    // 2차 묶음: 계획 그대로 열기, 한 화면 점수판, 찾기, 진행 중 지도, 기록 보관, 두 탭
    for (const [grade, place] of [['1~2학년', '운동장'], ['3~4학년', '교실']]) {
      await scene(browser, `week plan ${grade}: the lesson that opens is the lesson on the card, and a reload keeps it`, { width: 1280, height: 800 }, async p => {
        await p.goto(base + '/week', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: grade, exact: true }).click(); await p.getByRole('button', { name: place, exact: true }).click();
        const card = await p.locator('.week-lesson').nth(1).innerText(); await p.locator('.week-lesson').nth(1).locator('.week-open').click(); await p.waitForSelector('[data-planned-lesson="2"]');
        const read = () => p.locator('.today-stages .today-stage-text').allInnerTexts(); const titles = await read(); assert.ok(titles.length >= 3, titles.join('|'));
        for (const title of titles.filter(t => !/^돌아보기/.test(t)).map(t => t.split(' · ').slice(1).join(' · ').replace(/^[^가-힣A-Za-z0-9]+/, '').trim())) assert.ok(title && card.includes(title), `${title} is on the card: ${card}`);
        await p.reload({ waitUntil: 'networkidle' }); assert.deepEqual(await read(), titles);
        await p.getByRole('button', { name: /다른 활동으로/ }).click(); await p.locator('[data-planned-lesson]').waitFor({ state: 'detached' }); // 주소가 바뀐 뒤에 다시 그려진다
        assert.equal(new URL(p.url()).search, '');
      });
    }
    for (const [width, height] of [[1280, 800], [1366, 650], [1920, 1080]]) {
      await scene(browser, `scores at ${width}x${height}: clock and every +1 are in the first screen`, { width, height }, async p => {
        const inside = async sel => { for (const one of sel.split(', ')) await p.locator(one).first().waitFor(); const r = await p.evaluate(q => { scrollTo(0, 0); return [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect().bottom); }, sel); assert.ok(r.length && r.every(b => b <= height + 1), `${sel} ${r}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); };
        await p.goto(base + '/sports/baseball', { waitUntil: 'networkidle' }); await p.locator('.sports-stages li').nth(3).locator('button').click();
        for (const n of ['2', '4']) { await p.getByLabel('팀 수').selectOption(n); await inside('.sports-match .sports-team button, .sports-match .sports-timer > strong'); }
        await p.goto(base + '/hub/screen/desk-balloon-volley', { waitUntil: 'networkidle' }); await inside('.class-screen-team [data-score-add], .class-screen-clock, .class-screen-run button'); // round 177: 점수판은 두 편이 겨루는 활동에만 처음부터 있다
        await p.goto(base + '/play/zigzag', { waitUntil: 'networkidle' }); await p.locator('.mq-primary').first().click(); await p.waitForSelector('[data-phase="active"] .mq-live-map', { timeout: 15000 });
        assert.equal(await p.locator('.mq-live-cells > [data-state="now"]').count(), 1); assert.match(await p.locator('.mq-live-cells > [data-state="blocked"]').first().innerText(), /막힘/); await inside('.mq-live-map, .mq-focus-actions');
      });
    }
    await scene(browser, 'a sport lesson is recorded once, by hand, with its own name', { width: 1280, height: 800 }, async p => {
      const plays = () => p.evaluate(() => (JSON.parse(localStorage.getItem('physical_class_progress_v1') || '{}').plays || []).map(x => x.id));
      await p.goto(base + '/sports/basketball', { waitUntil: 'networkidle' }); await p.locator('.sports-stages li').nth(4).locator('button').click(); assert.deepEqual(await plays(), []);
      await p.locator('[data-sport-record] button').dblclick(); await p.waitForSelector('[data-sport-record="done"]'); assert.deepEqual(await plays(), ['sport:basketball']);
      await p.reload({ waitUntil: 'networkidle' }); await p.locator('.sports-stages li').nth(5).locator('button').click(); await p.waitForSelector('[data-sport-record="done"]');
      // 다른 종목을 기록하고 돌아와도 기록한 것으로 남고, 같은 날 또 가르친 수업은 눌러서 새로 남긴다.
      const last = async id => { await p.goto(base + '/sports/' + id, { waitUntil: 'networkidle' }); await p.locator('.sports-stages li').nth(5).locator('button').click(); };
      await last('soccer'); await p.locator('[data-sport-record="ready"] button').click(); await p.waitForSelector('[data-sport-record="done"]'); await last('basketball'); await p.waitForSelector('[data-sport-record="done"]');
      await p.locator('[data-sport-record-again]').click(); await p.locator('[data-sport-record="ready"] button').click(); await p.waitForSelector('[data-sport-record="done"]'); assert.deepEqual(await plays(), ['sport:basketball', 'sport:soccer', 'sport:basketball']);
      await p.goto(base + '/class-progress?tab=term', { waitUntil: 'networkidle' }); assert.match(await p.locator('main').innerText(), /종목 · 농구/); assert.doesNotMatch(await p.locator('main').innerText(), /sport:/);
      await p.goto(base + '/class-progress?tab=map', { waitUntil: 'networkidle' }); await p.locator('[data-steps-hint] a').click(); await p.waitForURL(/journey/); await p.waitForSelector('.journey-status'); assert.match(await p.locator('h1').innerText(), /우리 반 수업 도장 지도/);
    });
    await scene(browser, 'search: a sport comes first, a lesson stage has results, one letter does not match words', { width: 1280, height: 800 }, async p => {
      const open = q => p.goto(base + '/hub?q=' + encodeURIComponent(q), { waitUntil: 'networkidle' });
      for (const [q, id] of [['태권도', 'taekwondo'], ['배구', 'volleyball'], ['롤러', 'roller']]) { await open(q); assert.equal(await p.locator('[data-search-shortcuts] a').first().getAttribute('data-sport-hit'), id, q); }
      await open('준비운동'); assert.ok(await p.locator('[data-game-card]').count() > 0); assert.equal(await p.locator('[data-stage-hit="warmup"]').count(), 1);
      await open('준비물'); assert.equal(await p.locator('[data-shortcut="rain"]').count(), 0); await open('비'); assert.equal(await p.locator('[data-shortcut="rain"]').count(), 1);
    });
    await scene(browser, 'two tabs: stamps and favourites from both stay', { width: 1100, height: 800 }, async (p, c) => {
      const q = await c.newPage(); await p.goto(base + '/journey', { waitUntil: 'networkidle' }); await q.goto(base + '/journey', { waitUntil: 'networkidle' });
      await p.locator('.journey-go').click(); await q.waitForFunction(() => /1 \/ 28/.test(document.querySelector('.journey-status')?.textContent || '')); await q.waitForTimeout(900); await q.locator('.journey-go').click();
      await p.waitForFunction(() => /2 \/ 28/.test(document.querySelector('.journey-status')?.textContent || ''));
      await p.goto(base + '/hub', { waitUntil: 'networkidle' }); await q.goto(base + '/hub', { waitUntil: 'networkidle' }); await p.locator('.activity-fav').nth(0).click(); await q.locator('.activity-fav').nth(1).click();
      await p.waitForFunction(() => document.querySelectorAll('.activity-fav[aria-pressed="true"]').length >= 2); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('physical_favorites')).length), 2);
    });
    await scene(browser, 'the ladder shows a figure on every card and marks the goal, even on a TV', { width: 1920, height: 1080 }, async p => {
      await p.addInitScript(() => localStorage.setItem('physical_tv_mode_v1', 'on')); await p.goto(base + '/play/phone-play-104', { waitUntil: 'networkidle' });
      assert.ok(await p.evaluate(() => { const r = document.querySelector('.phone-play').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }));
      await p.getByRole('button', { name: '시작', exact: true }).click(); await p.waitForSelector('.pc-ladder li'); const li = await p.locator('.pc-ladder li').count(); assert.equal(await p.locator('.pc-ladder li .move-figure').count(), li); assert.equal(await p.locator('.pc-ladder li[aria-current="step"]').count(), 1);
    });
    // 3차 묶음: 공·도구 본게임, 이어 하기, 저장 실패와 되돌리기, 저학년 놀이터, 가로 휴대폰, 큰 글씨, 키보드, 고대비.
    const settings = (p, grade, space) => p.addInitScript(v => { if (!localStorage.getItem('physical_today_settings_v1')) localStorage.setItem('physical_today_settings_v1', JSON.stringify(v)); }, { grade, space, minutes: 40, teams: 2 });
    // round 176: 본게임 갈래 단추와 '준비물 없는 게임으로만' 단추를 '바꾸기' 안의 하나(data-gear-switch)로 합쳤다. 챙길 것은 접지 않은 순서표에 그대로 보인다.
    await scene(browser, 'a ball main game: gear in sight, one switch to a game without gear and back, a round counts once', { width: 1280, height: 800 }, async p => {
      await settings(p, '3~4학년군', '운동장'); await p.goto(base + '/today', { waitUntil: 'networkidle' });
      await p.waitForSelector('.today-stages [data-main-kind="tool"]'); assert.ok(await p.locator('.today-stages [data-main-gear]').first().isVisible()); assert.ok((await p.locator('.today-stages [data-main-gear]').first().innerText()).replace('챙길 것', '').trim().length > 3);
      await openChange(p); assert.ok(await p.locator('[data-sport-link]').isVisible()); assert.equal(await p.locator('[data-gear-switch]').count(), 1, 'one switch, not two');
      await p.locator('[data-gear-switch="none"]').click(); await p.waitForSelector('.today-main [data-main-kind="screen"]'); await p.waitForSelector('.today-stages [data-main-kind="screen"]');
      await p.locator('[data-gear-switch="gear"]').click(); await p.waitForSelector('.today-main [data-main-kind="tool"]'); await p.waitForSelector('.today-stages [data-main-kind="tool"]');
      const id = await p.locator('[data-today-main]').getAttribute('data-today-main'); await p.reload({ waitUntil: 'networkidle' }); await p.waitForSelector(`[data-today-main="${id}"]`, { state: 'attached' }); // '바꾸기'가 접혀 있어 붙어 있는지만 본다
      await p.locator('.today-big').click(); await p.waitForSelector('.today-bar'); await p.waitForTimeout(1200); await p.locator('.today-bar-next').click(); // 두 번 눌림 막는 시간을 지난 뒤 누른다
      await p.waitForURL(/\/hub\/screen\//); // round 177: 기록 단추 없이, 판이 끝나는 순간 한 번 기록된다
      const go = p.locator('.class-screen-run button').first(); await go.click(); await p.waitForSelector('[data-class-screen-timer="running"]'); await p.waitForTimeout(1000); await go.click(); await p.waitForTimeout(1000); await p.locator('[data-round-end]').dblclick(); await p.waitForSelector('[data-lesson-round="recorded"]');
      const plays = () => p.evaluate(() => JSON.parse(localStorage.getItem('physical_class_progress_v1') || '{"plays":[]}').plays.map(x => x.id)); assert.equal((await plays()).filter(x => x === id).length, 1);
      assert.ok(await p.locator('[data-lesson-more-main]').count() >= 1); await p.locator('.today-bar [data-lesson-home]').click(); await p.waitForFunction(() => /1판 했어요/.test(document.querySelector('.today-clock')?.textContent || ''));
    });
    await scene(browser, 'the last main game is not picked again, and today stays the same after a record', { width: 1280, height: 800 }, async p => {
      await settings(p, '5~6학년군', '체육관·강당'); await p.goto(base + '/today', { waitUntil: 'networkidle' }); const main = async () => { await p.waitForSelector('[data-today-main]', { state: 'attached' }); return p.locator('[data-today-main]').getAttribute('data-today-main'); }; const first = await main();
      const add = (id, days) => p.evaluate(([id, days]) => { const k = 'physical_class_progress_v1', v = JSON.parse(localStorage.getItem(k) || '{"plays":[],"votes":[]}'); v.plays.push({ id, at: Date.now() - days * 864e5, play: 'e2e-' + id + days }); localStorage.setItem(k, JSON.stringify(v)); }, [id, days]);
      await add(first, 1); await p.reload({ waitUntil: 'networkidle' }); const second = await main(); assert.notEqual(second, first); await add(second, 0); await p.reload({ waitUntil: 'networkidle' }); assert.equal(await main(), second);
    });
    await scene(browser, 'reload in the middle: go on from the task you were at, or start over', { width: 1280, height: 800 }, async p => {
      const open = async () => { await p.goto(base + '/play/low-animal-parade', { waitUntil: 'networkidle' }); await p.locator('[data-low-start]').click(); await p.waitForSelector('[data-low-step="0"]'); await p.locator('[data-low-next]').click(); await p.waitForFunction(() => !/먼저 봐요/.test(document.querySelector('[data-low-step]')?.textContent || '')); await p.locator('[data-low-next]').click(); await p.waitForSelector('[data-low-step="1"]'); await p.reload({ waitUntil: 'networkidle' }); await p.waitForSelector('[data-play-resume]'); };
      await open(); assert.match(await p.locator('[data-play-resume]').innerText(), /2번째 동작부터 이어 하기/); await p.locator('.play-resume-go').click(); await p.waitForSelector('[data-low-step="1"]');
      await p.reload({ waitUntil: 'networkidle' }); await p.waitForSelector('[data-play-resume]'); await p.locator('.play-resume-new').click(); await p.locator('[data-play-resume]').waitFor({ state: 'detached' });
      await p.reload({ waitUntil: 'networkidle' }); await p.waitForSelector('[data-low-start]'); assert.equal(await p.locator('[data-play-resume]').count(), 0);
    });
    await scene(browser, 'the seconds are not read out every second, and the running screen has a heading', { width: 1280, height: 800 }, async p => {
      await p.clock.install(); await p.addInitScript(() => { window.__said = []; addEventListener('DOMContentLoaded', () => new MutationObserver(ms => { for (const m of ms) { const e = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('[aria-live]:not([aria-live="off"]),[role=status],[role=alert]'); if (e) window.__said.push(e.textContent); } }).observe(document.body, { childList: true, subtree: true, characterData: true })); });
      for (const [url, start] of [['/play/jump', '.mq-primary'], ['/play/exp-phone-08', '.expedition-primary']]) {
        await p.goto(base + url); await p.locator(start).first().click(); await p.clock.runFor(6000); await p.waitForSelector('[data-phase="active"]'); await p.evaluate(() => { window.__said = []; }); await p.clock.runFor(5000);
        const said = await p.evaluate(() => [...new Set(window.__said)]); assert.ok(said.length <= 2, `${url} ${said.join(' | ')}`); assert.ok(await p.getByRole('heading', { level: 1 }).count() >= 1, url);
      }
    });
    await scene(browser, 'storage full: a memo is not called saved, keeps its text, and saves later', { width: 1280, height: 800 }, async p => {
      await p.addInitScript(() => { window.__full = true; const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__full && this === localStorage) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
      await p.goto(base + '/hub', { waitUntil: 'networkidle' }); const card = p.locator('[data-game-card]').first(); await card.locator('[data-card-more]>summary').click(); const note = card.locator('[data-activity-note]'); await note.locator('summary').click(); await note.locator('textarea').first().fill('가상 메모예요'); await note.locator('button.primary').click();
      await note.locator('[data-save-failed]').waitFor(); assert.match(await note.locator('summary').innerText(), /저장 안 됨/); assert.equal(await note.locator('textarea').first().inputValue(), '가상 메모예요');
      await p.evaluate(() => { window.__full = false; }); await note.locator('[data-save-retry]').click(); await note.locator('[data-save-failed]').waitFor({ state: 'detached' }); assert.match(await p.evaluate(() => localStorage.getItem('physical_activity_notes_v1') || ''), /가상 메모예요/);
      // 칸이 열린 직후(열림 알림이 오기 전)에 적은 글도 지워지지 않는다.
      const other = p.locator('[data-game-card]').nth(1); await other.locator('[data-card-more]>summary').click();
      await other.locator('[data-activity-note]').evaluate(d => { d.open = true; const t = d.querySelector('textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, '바로 적은 글'); t.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.waitForTimeout(300); assert.equal(await other.locator('textarea').first().inputValue(), '바로 적은 글'); assert.ok(await other.locator('[data-activity-note] button.primary').isEnabled());
    });
    await scene(browser, 'importing a file shows now and file side by side, and undo brings everything back', { width: 1100, height: 900 }, async p => {
      await p.goto(base + '/class-progress', { waitUntil: 'networkidle' }); await p.locator('.class-switcher-toggle').click(); const [file] = await Promise.all([p.waitForEvent('download'), p.locator('[data-class-backup]').click()]); const saved = await file.path(); const buffer = require('node:fs').readFileSync(saved);
      await p.goto(base + '/journey', { waitUntil: 'networkidle' }); await p.locator('.journey-go').click(); await p.waitForFunction(() => /1 \/ 28/.test(document.querySelector('.journey-status')?.textContent || '')); const stamps = () => p.evaluate(() => localStorage.getItem('physical_class_journey_v1')); const before = await stamps();
      await p.goto(base + '/class-progress', { waitUntil: 'networkidle' }); await p.locator('.class-switcher-toggle').click(); await p.setInputFiles('[data-class-file]', { name: 'backup.json', mimeType: 'application/json', buffer }); await p.waitForSelector('[data-restore-compare]'); assert.match(await p.locator('[data-restore-compare]').innerText(), /도장 1개/); assert.match(await p.locator('[data-restore-compare]').innerText(), /도장 0개/);
      await p.locator('[data-class-restore-yes]').click(); await p.waitForSelector('[data-undo]'); assert.notEqual(await stamps(), before); await p.locator('[data-undo]').click(); await p.waitForSelector('[data-undo-done]'); assert.equal(await stamps(), before);
    });
    await scene(browser, 'low playground: without gear, draw one, done mark, and back to the same card', { width: 1280, height: 800 }, async p => {
      await p.goto(base + '/hub/low#ball', { waitUntil: 'networkidle' }); const cards = () => p.locator('[data-low-card]').count(); await p.locator('[data-low-card]').first().waitFor(); const all = await cards(); await p.locator('[data-low-ground-nogear]').click(); await p.waitForSelector('[data-low-ground-nogear][aria-pressed="true"]'); await p.waitForFunction(n => { const now = document.querySelectorAll('[data-low-card]').length; return now < n; }, all); if (!await cards()) await p.waitForSelector('[data-low-none]'); await p.locator('[data-low-ground-nogear]').click(); await p.waitForFunction(n => document.querySelectorAll('[data-low-card]').length === n, all);
      await p.locator('[data-low-ground-draw]').click(); await p.waitForSelector('[data-low-picked]'); const one = await p.locator('[data-low-picked]').getAttribute('data-low-picked'); await p.locator('[data-low-ground-draw]').click(); await p.waitForFunction(id => document.querySelector('[data-low-picked]')?.getAttribute('data-low-picked') !== id, one);
      const id = 'low-calm-hug', back = () => p.waitForFunction(id => [...document.querySelectorAll(`[data-low-card="${id}"]`)].some(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), id);
      await p.locator('[data-low-group="calm"]').click(); await p.locator(`[data-low-card="${id}"]`).last().click(); await p.locator('[data-low-start]').click(); for (let i = 0; i < 40 && !await p.locator('[data-low-record]').count(); i++) { await p.locator('[data-low-next],[data-low-record]').first().click(); await p.waitForTimeout(150); }
      await p.waitForTimeout(1000); await p.locator('[data-low-record]').click(); await p.locator('.result-return', { hasText: '저학년 놀이터로' }).click(); await p.waitForURL(/\/hub\/low$/); await back(); await p.waitForSelector(`[data-low-card="${id}"] [data-low-done]`);
    });
    await scene(browser, 'a phone on its side: the move, the figure and the button are all in sight', { width: 740, height: 360 }, async p => {
      await p.goto(base + '/play/low-animal-parade', { waitUntil: 'networkidle' }); const seen = () => p.waitForFunction(() => { const bar = document.querySelector('.gameplay-toolbar').getBoundingClientRect(), box = q => document.querySelector(q)?.getBoundingClientRect(), t = box('#low-title'), f = box('.low-figure'), n = box('[data-low-next]'); return t && f && n && t.top >= bar.bottom - 1 && f.bottom <= innerHeight + 1 && n.bottom <= innerHeight + 1; });
      await p.locator('[data-low-start]').click(); await seen(); await p.locator('[data-low-next]').click(); await seen(); assert.ok(await noOverflow(p));
    });
    await scene(browser, 'larger text also enlarges what you read on an activity page', { width: 768, height: 1024 }, async p => {
      const size = async () => { await p.goto(base + '/play/cpr-compression-110', { waitUntil: 'networkidle' }); await p.waitForSelector('.gameplay-content li'); return p.evaluate(() => { const e = document.querySelector('.gameplay-content li'); return parseFloat(getComputedStyle(e).fontSize) * (e.currentCSSZoom || 1); }); };
      const normal = await size(); await p.evaluate(() => localStorage.setItem('physical_text_scale_v1', 'xlarge')); const large = await size(); assert.ok(large / normal > 1.2, `${normal} → ${large}`); assert.ok(await noOverflow(p));
    });
    await scene(browser, 'keyboard: a new page starts at its title, and the dice roll again', { width: 1280, height: 800 }, async p => {
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.locator('a[href="/hub"]').first().focus(); await p.keyboard.press('Enter'); await p.waitForFunction(() => location.pathname === '/hub' && document.activeElement?.tagName === 'H1');
      await p.goto(base + '/tools?tool=dice', { waitUntil: 'networkidle' }); await p.locator('[data-tool-panel=dice] button.tools-go').focus();
      for (let i = 0; i < 2; i++) { await p.keyboard.press('Enter'); await p.waitForSelector('.tools-dice[data-rolling=yes]'); await p.waitForSelector('.tools-dice[data-rolling=no]'); assert.match(await p.evaluate(() => document.activeElement?.textContent || ''), /굴리기/); }
    });
    // round 178: 활동 찾기 아래 '더 찾기'와 수업 도구 위 상자들이 머리글 '더보기' 목록 하나로 모였다.
    for (const [device, viewport] of [['PC', { width: 1366, height: 768 }], ['small phone', { width: 360, height: 740 }]]) {
      await scene(browser, `header 더보기 (${device}): opens by keyboard, stays in the screen, closes after choosing, never on pupil screens`, viewport, async p => {
        await p.addInitScript(() => localStorage.setItem('physical_text_scale_v1', 'xlarge'));
        await p.goto(base + '/hub', { waitUntil: 'networkidle' }); assert.equal(await p.evaluate(() => document.documentElement.dataset.textScale), 'xlarge');
        const panel = p.locator('.header-more-popover'), links = panel.locator('.header-more-links a'), trigger = p.locator('.more-trigger');
        const on = () => p.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
        assert.equal(await panel.count(), 0, 'closed at first');
        await trigger.focus(); await p.keyboard.press('Enter'); await panel.waitFor();
        const names = (await links.allInnerTexts()).map(t => t.trim()); assert.ok(names.length >= 10 && names.length <= 13, `${names.length} names`); assert.equal(new Set(names).size, names.length);
        // 화면 안에 들어오고, 넘치는 만큼은 창 안에서 넘긴다. 옆으로는 넘치지 않고, 이름마다 44px가 넘는다.
        const box = await panel.boundingBox(); assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height, JSON.stringify(box)); assert.ok(await noOverflow(p));
        for (const size of await links.evaluateAll(all => all.map(a => ({ h: a.getBoundingClientRect().height, wide: a.scrollWidth - a.clientWidth })))) assert.ok(size.h >= 44 && size.wide <= 0, JSON.stringify(size));
        // Tab으로 닫기 → 이름들 → 링크 공유 → 앱 설치. 넘어간 이름은 늘 창 안에 보인다.
        await p.keyboard.press('Tab'); const order = [];
        for (let i = 0; i < names.length + 2; i++) { await p.keyboard.press('Tab'); order.push(await on()); const at = await p.evaluate(() => { const a = document.activeElement.getBoundingClientRect(), b = document.querySelector('.header-more-popover').getBoundingClientRect(); return a.top >= b.top && a.bottom <= b.bottom + 1; }); assert.ok(at, `${order.at(-1)} is in sight`); }
        assert.deepEqual(order, [...names, '링크 공유', '앱 설치']);
        await p.keyboard.press('Escape'); await panel.waitFor({ state: 'detached' }); assert.ok(await trigger.evaluate(b => b === document.activeElement), 'focus goes back to 더보기');
        await p.keyboard.press('Enter'); await panel.waitFor(); await links.filter({ hasText: names[2] }).focus(); await p.keyboard.press('Enter'); await p.waitForURL(/\/week$/); await panel.waitFor({ state: 'detached' }); await p.waitForLoadState('networkidle'); await p.locator('h1', { hasText: names[2] }).waitFor();
        // 지금 화면은 알려 주고, 눌러도 닫히기만 한다. 뒤로 가도 저절로 열리지 않는다.
        await trigger.click(); await panel.waitFor(); assert.deepEqual((await panel.locator('[aria-current="page"]').allInnerTexts()).map(t => t.trim()), [names[2]]); await panel.locator('[aria-current="page"]').click(); await panel.waitFor({ state: 'detached' });
        await p.goBack(); await p.waitForURL(/\/hub$/); assert.equal(await panel.count(), 0);
        for (const path of ['/lobby', '/join', '/solo', '/records', '/kiosk']) {
          await p.goto(base + path, { waitUntil: 'networkidle' }); if (await trigger.count()) { await trigger.click(); await panel.waitFor(); await panel.getByRole('button', { name: '링크 공유' }).waitFor(); }
          assert.equal(await links.count(), 0, `${path}: no list for pupils`);
        }
      });
    }
    await scene(browser, 'high contrast: the chosen button looks different', { width: 1280, height: 800 }, async p => {
      await p.emulateMedia({ forcedColors: 'active' }); await p.goto(base + '/today', { waitUntil: 'networkidle' }); await p.waitForSelector('.today-choice button[aria-pressed=true]');
      const w = q => p.locator(q).first().evaluate(e => parseFloat(getComputedStyle(e).borderTopWidth)); assert.ok(await w('.today-choice button[aria-pressed=true]') > await w('.today-choice button[aria-pressed=false]'));
    });
    await scene(browser, 'class screen: the start button never covers the clock, at any text size', { width: 667, height: 375 }, async p => {
      await p.goto(base + '/hub/screen/target', { waitUntil: 'networkidle' }); await p.locator('[data-class-more] > summary').click(); await p.locator('.class-screen-presets button', { hasText: '15분' }).click(); await p.locator('[data-class-more] > summary').click(); assert.match(await p.locator('.class-screen-clock').innerText(), /15:00/);
      for (const scale of ['normal', 'large', 'xlarge']) for (const [width, height] of [[320, 568], [360, 740], [390, 844], [600, 900], [640, 360], [667, 375], [740, 360], [768, 1024], [812, 375], [844, 390], [932, 430]]) {
        await p.setViewportSize({ width, height });
        const covered = await p.evaluate(scale => {
          if (scale === 'normal') document.documentElement.removeAttribute('data-text-scale'); else document.documentElement.setAttribute('data-text-scale', scale);
          const digits = document.createRange(); digits.selectNodeContents(document.querySelector('.class-screen-clock')); const a = digits.getBoundingClientRect();
          return [...document.querySelectorAll('.class-screen-run button')].map(b => b.getBoundingClientRect()).some(b => b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top) || a.left < 0 || a.right > innerWidth;
        }, scale);
        assert.equal(covered, false, `${scale} ${width}x${height}`);
      }
    });
    await scene(browser, 'from one ball activity to another: a clean clock, its own score, and one record for each round', { width: 1280, height: 900 }, async p => {
      await settings(p, '5~6학년군', '체육관·강당'); await p.goto(base + '/today?main=exp-phone-33', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-today-main="exp-phone-33"]', { state: 'attached' });
      await p.locator('.today-big').click(); await p.waitForSelector('.today-bar'); await p.waitForTimeout(1200); await p.locator('.today-bar-next').click(); await p.waitForURL(/\/hub\/screen\/exp-phone-33/);
      assert.match(await p.locator('[data-class-gear]').innerText(), /짝당/); const score = () => p.locator('.class-screen-score').first().innerText(), menu = () => p.locator('[data-class-more] > summary').click(), go = p.locator('.class-screen-run button').first();
      // round 177: 시작 전에는 '▶ 시작'과 '더보기'만 있고, 점수판은 더보기에서 연다. 판이 끝나면 저절로 한 번 기록되고 묻지 않는다.
      assert.deepEqual(await p.locator('.class-screen-grid button:visible, .class-screen-grid summary:visible').allInnerTexts(), ['▶ 시작', '더보기']); await menu(); await p.click('[data-board-toggle]'); await p.locator('[data-score-add]').first().click(); assert.match(await score(), /1/);
      const round = async () => { await go.click(); await p.waitForSelector('[data-class-screen-timer="running"]'); await p.waitForTimeout(1000); await go.click(); await p.waitForTimeout(1000); await p.locator('[data-round-end]').click(); await p.waitForSelector('[data-lesson-round="recorded"]'); };
      const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('physical_class_progress_v1')).plays.map(x => x.id)); await round(); assert.deepEqual(await saved(), ['exp-phone-33']); assert.doesNotMatch(await p.locator('.class-screen-page').innerText(), /👍|👎|기록하기/);
      const more = p.locator('[data-lesson-more-main]').first(), id = await more.getAttribute('data-lesson-more-main'); await more.click(); await p.waitForURL(u => u.pathname === `/hub/screen/${id}`);
      await p.waitForSelector('[data-class-screen-timer="fresh"]'); if (await p.locator('.class-screen-score').count()) assert.doesNotMatch(await score(), /1/);
      await round(); assert.deepEqual(await saved(), ['exp-phone-33', id]);
      await p.waitForTimeout(1000); await p.locator('[data-lesson-again]').focus(); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.activeElement?.classList.contains('class-screen-clock')); await p.keyboard.press('Enter'); await p.waitForTimeout(300); assert.equal(await p.locator('[data-class-screen-timer]').getAttribute('data-class-screen-timer'), 'fresh'); assert.equal((await saved()).length, 2);
    });
    await scene(browser, 'journey: a class that could not be saved is told, and an import from another class shows its undo', { width: 390, height: 844 }, async p => {
      await p.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__full && this === localStorage) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
      await p.goto(base + '/journey', { waitUntil: 'networkidle' }); await p.locator('.class-switcher-toggle').click(); await p.evaluate(() => { window.__full = true; });
      await p.locator('[data-class-new]').fill('가상 2반'); await p.locator('[data-class-add]').click(); await p.waitForFunction(() => /가상 2반/.test(document.querySelector('h1')?.textContent || '')); const warn = p.locator('.class-switcher [data-save-failed]'); await warn.first().waitFor();
      await p.evaluate(() => { window.__full = false; }); await warn.first().locator('[data-save-retry]').click(); await warn.first().waitFor({ state: 'detached' }); assert.match(await p.evaluate(() => localStorage.getItem('physical_classes_v1') || ''), /가상 2반/);
      if (!await p.locator('[data-class-backup]').isVisible()) await p.locator('.class-switcher-toggle').click(); const [file] = await Promise.all([p.waitForEvent('download'), p.locator('[data-class-backup]').click()]); const buffer = require('node:fs').readFileSync(await file.path());
      await p.locator('[data-class-select]').selectOption({ index: 0 }); await p.waitForFunction(() => !/가상 2반/.test(document.querySelector('h1')?.textContent || '')); if (!await p.locator('[data-class-restore]').isVisible()) await p.locator('.class-switcher-toggle').click();
      await p.setInputFiles('[data-class-file]', { name: 'backup.json', mimeType: 'application/json', buffer }); await p.locator('[data-class-restore-yes]').click(); await p.waitForFunction(() => /가상 2반/.test(document.querySelector('h1')?.textContent || ''));
      await p.waitForFunction(() => { const r = document.querySelector('[data-undo]')?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; });
    });
    await scene(browser, 'medals that could not be saved are not given twice after a retry', { width: 1280, height: 900 }, async p => {
      await p.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__full && this === localStorage) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
      const lesson = { sport: 'soccer', day: new Date().toLocaleDateString('sv-SE'), stage: 4, teams: 2, level: 'basic', scores: [2, 1, null, null], awarded: false };
      await p.goto(base + '/sports', { waitUntil: 'networkidle' }); await p.evaluate(v => sessionStorage.setItem('physical_sport_lesson_v1', JSON.stringify(v)), lesson); await p.goto(base + '/sports/soccer', { waitUntil: 'networkidle' });
      await p.evaluate(() => { window.__full = true; }); await p.getByRole('button', { name: '시상하고 우리 반 메달에 더하기' }).click(); await p.getByRole('button', { name: /아직 저장 전/ }).waitFor();
      // 새로고침 없이 종목 목록에 다녀온다.
      const away = async () => { await p.evaluate(() => { history.pushState({}, '', '/sports'); dispatchEvent(new PopStateEvent('popstate')); }); await p.waitForFunction(() => !document.querySelector('.sports-lesson')); };
      const back = async () => { await p.evaluate(() => { history.pushState({}, '', '/sports/soccer'); dispatchEvent(new PopStateEvent('popstate')); }); await p.waitForSelector('.sports-lesson .sports-podium'); };
      await away(); await back(); await p.getByRole('button', { name: /아직 저장 전/ }).waitFor();
      await away(); await p.evaluate(() => { window.__full = false; }); await p.locator('[data-save-retry]').first().click(); await p.waitForFunction(() => /"gold":1/.test(localStorage.getItem('physical_class_medals_v1') || '')); await back();
      const given = p.getByRole('button', { name: '우리 반 메달에 더했어요' }); await given.waitFor(); await given.click({ force: true }); await p.reload({ waitUntil: 'networkidle' }); await given.waitFor();
      assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('physical_class_medals_v1')), /"gold":2/);
    });
    await scene(browser, 'sport lesson clock, medals and progress: refresh keeps the race, classes never mix', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/sports', { waitUntil: 'networkidle' });
      await p.evaluate(() => localStorage.setItem('physical_classes_v1', JSON.stringify({ classes: [{ id: 'default', name: '가상 1반' }, { id: 'two', name: '가상 2반' }], current: 'default' })));
      const clock = () => p.locator('.sports-timer strong').innerText().then(t => { const m = /(?:(\d+)분 )?([\d.]+)초/.exec(t); return Number(m[1] || 0) * 60 + Number(m[2]); });
      const pickClass = id => p.evaluate(v => { const r = JSON.parse(localStorage.getItem('physical_classes_v1')); localStorage.setItem('physical_classes_v1', JSON.stringify({ ...r, current: v })); }, id);
      await p.goto(base + '/sports/relay', { waitUntil: 'networkidle' }); assert.equal(await p.locator('[data-sport-resume]').count(), 0);
      await p.getByRole('button', { name: /^4\. / }).click(); await p.getByRole('button', { name: '출발!' }).click(); await p.waitForTimeout(1200);
      const first = await clock(); assert(first >= 1, 'clock runs');
      // 다른 단계를 보고 와도, 새로고침해도 달리던 시계가 이어진다.
      await p.getByRole('button', { name: /^3\. / }).click(); await p.getByRole('button', { name: /^4\. / }).click(); assert(await clock() >= first, 'stage change keeps the race clock');
      await p.reload({ waitUntil: 'networkidle' }); await p.locator('[data-sport-resume]').waitFor(); const second = await clock(); assert(second >= first, `reload keeps the race clock: ${first} -> ${second}`);
      await p.getByRole('button', { name: '도착!' }).first().click(); await p.getByRole('button', { name: '도착!' }).first().click(); const done = await clock(); assert.equal(await p.locator('[data-sport-resume]').count(), 0);
      await p.reload({ waitUntil: 'networkidle' }); assert(Math.abs(await clock() - done) < .3, 'finished race stays');
      await p.getByRole('button', { name: /^5\. / }).click(); await p.getByRole('button', { name: '시상하고 우리 반 메달에 더하기' }).click(); await p.getByRole('button', { name: '우리 반 메달에 더했어요' }).waitFor();
      assert.match(await p.locator('.sports-medals caption').innerText(), /가상 1반/);
      // 다음 반: 앞 반의 단계·점수·메달을 이어받지 않는다.
      await pickClass('two'); await p.reload({ waitUntil: 'networkidle' }); assert.match(await p.locator('.sports-progress-label').innerText(), /1단계/); assert.equal(await p.locator('[data-sport-resume]').count(), 0);
      await p.getByRole('button', { name: /^5\. / }).click(); assert.equal(await p.locator('.sports-medals').count(), 0);
      // 앞 반으로 돌아오면 그대로 있고, '처음부터 새로'를 누르면 첫 단계부터 새로 한다(모은 메달은 남는다).
      await pickClass('default'); await p.reload({ waitUntil: 'networkidle' }); await p.locator('.sports-medals').waitFor(); await p.locator('[data-sport-resume]').getByRole('button', { name: '처음부터 새로' }).click();
      assert.match(await p.locator('.sports-progress-label').innerText(), /1단계/); await p.getByRole('button', { name: /^4\. / }).click(); assert.equal(await clock(), 0); assert.equal(await p.locator('.sports-score').first().innerText(), '대기');
      assert.match(await p.evaluate(() => localStorage.getItem('physical_class_medals_v1') || ''), /"gold":1/); assert.equal(await p.evaluate(() => localStorage.getItem('physical_class_medals_v1::two')), null);
    });
    console.log(JSON.stringify({ passed }));
  } finally { await browser.close(); }
})().catch(error => { console.error('FAIL', error.message); process.exit(1); });
