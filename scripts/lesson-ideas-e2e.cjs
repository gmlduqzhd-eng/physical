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

let passed = 0; const pass = name => { passed++; console.log(`PASS ${name}`); };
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
      await p.waitForSelector('[data-rain-open]'); await p.click('[data-rain-open]');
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
      // 단계마다 다음 화면(활동 화면의 '다음 단계' 띠는 늦게 불러오는 조각)이 그려질 때까지 기다린다.
      // 전에는 0.2초만 기다려서, 느린 연결에서는 버튼이 아직 없다고 보고 멈췄다.
      const done = p.locator('[data-rain-done]'), next = p.locator('button', { hasText: /다음 단계|오늘 수업 마치기/ }).first();
      for (let i = 0; i < 12; i++) {
        await done.or(next).first().waitFor({ state: 'visible', timeout: 20000 }).catch(async () => { throw new Error(`다음 단추가 없어요: ${p.url()} · ${(await p.locator('button:visible, h1:visible').allInnerTexts()).join(' | ').slice(0, 400)}`); });
        if (await done.count()) break;
        // 단계가 바뀐 직후 0.9초 안의 누름은 앱이 두 번 누름으로 보고 넘기지 않는다. 넘어갔는지 보고, 그대로면 사람처럼 다시 누른다.
        const from = p.url(); await next.click({ timeout: 5000 }).catch(() => {});
        await p.waitForFunction(u => location.href !== u || !!document.querySelector('[data-rain-done]'), from, { timeout: 3000 }).catch(() => {});
      }
      await p.waitForSelector('[data-rain-done]'); assert.match(await p.textContent('[data-rain-done]'), /원래 본게임/);
      // 수업 끝: 집에서 이어 하기 QR(활동 번호만 담긴 혼자 5분 코스 주소)
      assert.match(await p.getAttribute('[data-followup]', 'data-followup'), /^\/solo\/today\?from=/);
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
      await p.goto(base + '/today', { waitUntil: 'networkidle' }); await p.click('[data-rain-open]');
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
      assert.equal(await p.locator('[data-manual-toc] a').count(), 10); assert.equal(await p.locator('[data-manual-fold][open]').count(), 0);
      await p.click('[data-manual-toc] a[href="#manual-helpers"]'); await p.waitForSelector('[data-manual-fold="helpers"][open]');
      assert.ok(await p.locator('[data-manual-helpers] h4').first().isVisible()); assert.equal(await p.locator('[data-manual-fold][open]').count(), 1);
      await p.click('[data-manual-all]'); assert.equal(await p.locator('[data-manual-fold][open]').count(), 10);
      await p.goto(base + '/manual#manual-safety', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-manual-fold="safety"][open]');
      await p.goto(base + '/guide', { waitUntil: 'networkidle' }); assert.equal(await p.locator('[data-guide-helpers] li a').count(), 6);
    });
    await scene(browser, 'phone activity list: one-line cards in the first screen, details on demand, more section folded', { width: 390, height: 800 }, async p => {
      await p.goto(base + '/games', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
      const first = await p.$eval('[data-game-card]', e => ({ top: e.getBoundingClientRect().top, h: e.getBoundingClientRect().height }));
      assert.ok(first.top < 800, `first card in the first screen (${first.top})`); assert.ok(first.h <= 140, `one-line card (${first.h})`);
      assert.equal(await p.locator('[data-game-card] .card-open').first().isVisible(), false);
      const link = await p.$eval('[data-game-card] .activity-name-link', e => e.getBoundingClientRect().height); assert.ok(link >= 44, `name is a full tap target (${link})`);
      await p.click('[data-game-card] summary'); assert.ok(await p.locator('[data-game-card] .card-open').first().isVisible(), 'details show the open button');
      assert.equal(await p.locator('[data-hub-more] nav').first().isVisible(), false);
      await p.click('[data-hub-more-toggle]'); assert.ok(await p.locator('[data-hub-more] nav').first().isVisible());
      assert.ok(await noOverflow(p));
      await p.goto(base + '/games#encyclopedia-title', { waitUntil: 'networkidle' }); await p.waitForSelector('#encyclopedia-title', { state: 'visible' });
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
    await scene(browser, 'phone: tools, sports and safety are one tap from the activity page, and tools from the first screen', { width: 390, height: 800 }, async p => {
      await p.goto(base + '/games', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
      for (const place of ['tools', 'sports', 'safety']) {
        const box = await p.locator(`[data-place="${place}"]`).boundingBox();
        assert.ok(box && box.y < 800, `${place} link is in the first screen (${box && box.y})`); assert.ok(box.height >= 44, `${place} link is a full tap target`);
      }
      const first = await p.$eval('[data-game-card]', e => e.getBoundingClientRect().top); assert.ok(first < 800, `an activity card is still in the first screen (${first})`);
      assert.ok(await noOverflow(p));
      await p.click('[data-place="tools"]'); await p.waitForURL(/\/tools$/); await p.waitForSelector('[data-tools-group]');
      await p.goto(base + '/solo', { waitUntil: 'networkidle' }); assert.equal(await p.locator('[data-library-places]').count(), 0, 'not on the solo page');
      // round 176: 수업 방식 고르기 화면(/start-lesson)을 없앴다. 도구는 처음 화면에서, 종목·안전은 처음 화면 → 활동 찾기 두 번에 닿는다. 예전 주소는 오늘 수업으로 간다.
      await p.goto(base + '/', { waitUntil: 'networkidle' });
      const tools = await p.locator('[data-home-tools]').boundingBox(); assert.ok(tools && tools.y + tools.height <= 800 && tools.height >= 44, `the tools link is a full tap target in the first screen (${JSON.stringify(tools)})`);
      await p.click('[data-home-tools]'); await p.waitForURL(/\/tools\?tool=timer$/); await p.locator('[data-tool-panel="timer"]').waitFor();
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('[data-home-hub]'); await p.waitForURL(/\/hub$/); await p.click('[data-place="sports"]'); await p.waitForURL(/\/sports$/);
      for (const old of ['/start-lesson', '/start-lesson?choose=1']) { await p.goto(base + old, { waitUntil: 'networkidle' }); await p.waitForURL(u => u.pathname === '/today'); await p.getByRole('button', { name: '▶ 수업 시작', exact: true }).waitFor(); }
    });
    await scene(browser, 'phone student without a password: home → solo page → 5-minute course → stamp, level follows the feeling', { width: 390, height: 800 }, async p => {
      // round 176: 처음 화면에는 '학생이에요'만 있고, 비밀번호 없는 학생의 5분 코스는 학생 입장 화면(/lobby)에 있다.
      // 그 링크는 서버가 있는 빌드에서만 보여 classroom-journeys가 눌러 본다. 여기서는 서버 없이도 되는 길(활동 찾기 → 더 찾기 → 혼자 해보기)을 따라간다.
      await p.goto(base + '/', { waitUntil: 'networkidle' });
      const student = await p.locator('[data-home-student="narrow"]').boundingBox();
      assert.ok(student && student.y + student.height < 800 && student.height >= 44, `the student button is a full tap target in the first screen (${student && student.y})`);
      assert.equal(await p.locator('[data-home-student="narrow"]').getAttribute('href'), '/lobby');
      assert.ok(await noOverflow(p));
      await p.click('[data-home-hub]'); await p.waitForURL(/\/hub$/); await p.click('[data-hub-more-toggle]'); await p.click('[data-hub-more-link="solo"]'); await p.waitForURL(/\/solo$/);
      const solo = await p.locator('[data-solo-course-link]').boundingBox();
      assert.ok(solo && solo.y + solo.height < 800 && solo.height >= 44, `the course link is a full tap target in the first screen of the solo page (${solo && solo.y})`);
      assert.ok(await noOverflow(p));
      await p.click('[data-solo-course-link]'); await p.waitForURL(/\/solo\/today$/); await p.waitForSelector('[data-solo-step="warmup"]');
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
      await p.goto(base + '/solo', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]');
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
      const row = await p.evaluate(() => { const t = document.querySelector('[data-fit-toggle]').getBoundingClientRect(), m = document.querySelector('.activity-filter-more>summary').getBoundingClientRect(); return Math.abs(t.top - m.top) < 4 && t.height >= 44 && m.height >= 44; });
      assert.ok(row, 'the two filter buttons share one row');
      assert.ok(await noOverflow(p));
    });
    // round 176: 처음 온 선생님이 PC에서 두 번만 눌러 첫 활동을 연다(학년 → ▶ 수업 시작). 그 사이에 창이 끼어들지 않고, 뒤로 오면 하던 수업이 보인다.
    await scene(browser, 'first visit on a PC: a grade and ▶ open the first activity in two presses, nothing in the way, and back is the running lesson', { width: 1366, height: 768 }, async p => {
      const run = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1') || 'null'));
      const windows = '.tqg-backdrop, dialog[open], [role="dialog"]:visible, [role="alertdialog"]:visible';
      // 늦게 불러오는 조각이 창을 띄울 수 있어 잠깐 지켜본다.
      const clear = async where => { for (let i = 0; i < 6; i++) { assert.equal(await p.locator(windows).count(), 0, `no dialog on ${where}`); await p.waitForTimeout(250); } };
      const start = p.getByRole('button', { name: '▶ 수업 시작', exact: true });
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await clear('the first screen'); assert.equal(await p.evaluate(() => localStorage.getItem('physical_today_settings_v1')), null, 'nothing is saved on this device yet');
      await p.locator('[data-home-grade="5~6학년군"]').click(); await p.waitForURL(u => u.pathname === '/today' && u.searchParams.get('grade') === '5~6학년군'); // 첫 번째 누르기
      await start.waitFor(); await clear('the plan'); assert.equal(await p.locator('.today-quick [aria-pressed="true"]').first().innerText(), '5~6학년');
      const box = await start.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 768 && box.height >= 44, `▶ is in the first screen (${JSON.stringify(box)})`);
      assert.equal(await p.locator('.today-card button.primary:visible').count(), 1, 'one filled button on the plan');
      assert.match(await p.locator('.today-stages').innerText(), /따로 없어요/, 'the first plan of a new device needs no gear');
      const first = await p.locator('.today-stages li .today-stage-text').first().innerText();
      await start.click(); await p.waitForURL(/\/play\//); await p.waitForSelector('.today-bar'); // 두 번째 누르기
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
      // 다른 학년을 누르면 앞 수업을 치우지 않고 묻는다. 이어 하기를 고르면 하던 수업으로 돌아온다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.locator('[data-home-grade="1~2학년"]').click(); await p.waitForSelector('[data-left-over="grade"]'); assert.match(await p.locator('[data-left-over]').innerText(), /5~6학년/);
      await p.waitForTimeout(600); // '이어 하기'는 방금 누른 학년과 같은 자리에 온다. 0.5초 안에 이어 누르면 두 번 누르기로 보고 받지 않을 수 있다.
      await p.getByRole('button', { name: '이어 하기', exact: true }).click(); await running('the running lesson goes on');
      // 같은 학년을 누르면 묻지 않고 하던 수업으로 돌아온다. 거기서 마친 수업은 새로고침해도 새 계획이 아니라 끝 화면이다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.locator('[data-home-grade="5~6학년군"]').click(); await running('the same grade goes back to the running lesson');
      const ended = async why => { await p.waitForSelector('.today-card h1'); assert.match(await p.locator('.today-card h1').innerText(), /오늘 수업을 마쳤어요/, why); assert.equal(await start.count(), 0, why); };
      await p.locator('[data-end-here]').click(); await p.waitForFunction(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1')).finishedAt > 0); await p.waitForSelector('#today-summary-title'); await ended('the end screen');
      await p.reload({ waitUntil: 'networkidle' }); await ended('the end screen stays after a reload');
      // 마친 뒤 처음 화면에서 같은 학년을 다시 누르면 끝 화면이 아니라 새 계획이다. 마친 수업은 작은 링크로 다시 본다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.locator('[data-home-grade="5~6학년군"]').click(); await start.waitFor(); await p.click('[data-last-lesson]'); await start.waitFor({ state: 'detached' }); await p.getByRole('button', { name: '새 수업 짜기', exact: true }).click(); await start.waitFor(); assert.equal(await run(), null);
      // 학년 단추를 두 번 눌러도 그 학년의 계획만 열리고 수업이 저절로 시작되지 않는다.
      await p.addInitScript(() => { window.__press = []; addEventListener('click', e => window.__press.push({ on: e.target.closest('a, button')?.innerText.trim(), at: performance.now() }), true); });
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.locator('[data-home-grade="3~4학년군"]').dblclick(); await start.waitFor(); await p.waitForTimeout(300);
      assert.equal(decodeURIComponent(new URL(p.url()).search), '?grade=3~4학년군', 'a double press on a grade only opens the plan'); assert.equal(await run(), null, 'a double press on a grade does not start the lesson');
      // 좁은 창에서는 '선생님이에요'가 있던 자리에 ▶가 온다. 화면이 바뀌는 사이의 둘째 누름이 ▶에 닿아도 시작되지 않아야 한다.
      // 두 누름 사이가 0.45초를 넘으면(느린 컴퓨터) 두 번 누르기가 아니므로 처음부터 다시 누른다.
      await p.setViewportSize({ width: 390, height: 844 }); const play = await start.boundingBox();
      for (let turn = 0, quick = false; turn < 5 && !quick; turn++) {
        await p.locator('header a[href="/"]').first().click(); const door = p.locator('[data-home-teacher]'); await door.waitFor(); await p.waitForTimeout(600);
        const box = await door.boundingBox(), x = play.x + play.width / 2, y = (Math.max(play.y, box.y) + Math.min(play.y + play.height, box.y + box.height)) / 2;
        await p.evaluate(() => { window.__press = []; }); await p.mouse.click(x, y); await start.waitFor();
        await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 });
        const [first, second] = await p.evaluate(() => window.__press); assert.deepEqual([first.on, second.on], ['선생님이에요', '▶ 수업 시작'], 'both presses are on the same spot');
        quick = second.at - first.at < 450; if (quick) assert.equal(await run(), null, `the second press of a double press does not start the lesson (${Math.round(second.at - first.at)}ms)`);
        else { await p.evaluate(() => sessionStorage.removeItem('physical_today_run_v1')); await p.goto(base + '/today?new=1', { waitUntil: 'networkidle' }); }
      }
      await p.waitForTimeout(600); await start.click(); await p.waitForURL(/\/play\//); assert.equal((await run()).plan.settings.grade, '3~4학년군', 'one press later starts it');
    });
    // round 176: 처음 화면은 질문 하나만 남겼다. 거기 있던 칸들은 새 자리에서 똑같이 눌러져야 한다(처음 화면에 다시 늘지 않는지는 mobile-layout-smoke가 센다).
    await scene(browser, 'what the app takes over, hard-day buttons, three moments and a sample term sheet are in tools, the activity page and the guide', { width: 1280, height: 900 }, async p => {
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('[data-home-tools]'); await p.waitForURL(/\/tools/);
      await p.goto(base + '/tools', { waitUntil: 'networkidle' });
      for (const place of ['[data-tool="timer"]', '[data-tool="role-swap"]', '[data-tool="groups"]', '[data-tools-records] a[href="/class-progress?tab=term"]']) assert.ok(await p.locator(place).isVisible(), `${place} is on the tools page`);
      await p.goto(base + '/hub', { waitUntil: 'networkidle' });
      for (const day of ['classroom', 'noprep', 'five']) assert.ok(await p.locator(`[data-quick-situation="${day}"]`).isVisible(), `${day} is a button on the activity page`);
      await p.click('[data-quick-situation="noprep"]'); assert.equal(await p.locator('[data-quick-pick]').count(), 3);
      await p.click('.quick-picks-more a'); await p.waitForURL(/\/hub\?collection=phone/); await p.waitForSelector('[data-game-card]');
      await p.goto(base + '/guide', { waitUntil: 'networkidle' });
      assert.equal(await p.locator('[data-guide-moments] [data-moment]').count(), 3);
      assert.deepEqual(await p.$$eval('[data-guide-moments] a', links => links.map(a => a.getAttribute('href'))), ['/play/sig-signal-captain', '/tools?tool=role-swap', '/class-progress?tab=term&sample=1']);
      await p.click('[data-guide-term-sample]'); await p.waitForURL(/tab=term&sample=1/); await p.waitForSelector('[data-term-sample]');
      assert.equal(await p.textContent('[data-term-plays]'), '18판'); assert.equal(await p.locator('.cp-share').count(), 0, 'the sample cannot be printed or exported');
      await p.click('[data-term-sample-close]'); await p.waitForSelector('[data-term-sample-open]');
      assert.equal(await p.locator('[data-term-sample]').count(), 0);
      await p.setViewportSize({ width: 390, height: 800 }); await p.goto(base + '/', { waitUntil: 'networkidle' }); assert.ok(await noOverflow(p));
      await p.goto(base + '/guide', { waitUntil: 'networkidle' }); assert.ok(await noOverflow(p));
    });
    await scene(browser, 'recent and favourite activities, the weekly theme, the intro video, the demo and the address QR are one step from the first screen', { width: 1280, height: 900 }, async p => {
      // 지난번에 한 활동 · 즐겨찾기: 활동 찾기 맨 위 한 줄(아무것도 없으면 보이지 않는다).
      await p.goto(base + '/hub', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-game-card]'); assert.equal(await p.locator('[data-my-activities]').count(), 0);
      await p.locator('.activity-fav').first().click(); await p.goto(base + '/play/sig-move-bingo', { waitUntil: 'networkidle' });
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('[data-home-hub]'); await p.waitForURL(/\/hub$/); await p.waitForSelector('[data-my-row="favorites"] a');
      const mine = await p.locator('[data-my-row="recent"] a').first().boundingBox(), card = await p.locator('[data-game-card]').first().boundingBox();
      assert.ok(mine && mine.height >= 44 && mine.y + mine.height < card.y, `last activity comes before the list (${JSON.stringify([mine, card])})`);
      await p.locator('[data-my-row="recent"] a').first().click(); await p.waitForURL(/\/play\/sig-move-bingo\?returnTo=/);
      // 이번 주 테마: 활동 찾기 아래 '더 찾기'.
      await p.goto(base + '/hub', { waitUntil: 'networkidle' }); await p.click('[data-hub-more-link="theme"]'); await p.waitForURL(/\/hub\?theme=[^&]+&view=all/); await p.waitForSelector('[data-game-card]');
      // 소개 영상과 예시 수업: 이용 안내.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.locator('.unified-home header a[href="/manual"]').click(); await p.waitForURL(/\/manual$/);
      await p.click('[data-intro-video="link"]'); await p.waitForSelector('#intro-video-dialog[open] video'); await p.click('.intro-video-close'); await p.locator('#intro-video-dialog[open]').waitFor({ state: 'detached' });
      await p.click('[data-manual-demo]'); await p.waitForURL(/\/demo$/); await p.waitForSelector('h1');
      // 앱 주소 QR: 처음 화면 머리글의 '더보기' 안. 닫으면 초점이 '더보기'로 돌아온다.
      await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.click('.more-trigger'); await p.getByRole('button', { name: '앱 주소 QR', exact: true }).click(); await p.waitForSelector('#access-qr-dialog[open] img');
      await p.locator('#access-qr-dialog button').first().click(); await p.locator('#access-qr-dialog[open]').waitFor({ state: 'detached' });
      await p.waitForFunction(() => document.activeElement?.classList.contains('more-trigger'));
    });
    for (const [device, viewport] of [['TV', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
      await scene(browser, `low-grade plays (${device}): open from the playground, watch first, follow, pause, record and come back`, viewport, async p => {
        await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-low-card]');
        assert.equal(await p.locator('[data-low-card]').count(), 63, '58 low-grade plays and 5 expression plays'); assert.ok(await noOverflow(p));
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
      await p.click('[data-low-toggle]'); assert.equal(await p.locator('text=뛰지 않고 걸어요.').count(), 0, 'the original rules come back');
    });
    for (const [device, viewport] of [['TV', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
      await scene(browser, `1-2 grade lesson (${device}): five short plays, record one, the stamp board fills and the lesson goes on`, viewport, async p => {
        await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.click('[data-low-today]'); await p.waitForURL(/\/today/);
        await openChange(p); await p.waitForSelector('[data-low-lesson]'); assert.equal(await p.locator('.today-stages li').count(), 6, 'warm-up, three short plays, cool-down, look back');
        await p.click('.today-big'); await p.waitForURL(/\/play\/low-animal-/); await p.click('[data-low-start]');
        for (let i = 0; i < 24 && !(await p.locator('[data-low-record]').count()); i++) await p.click('[data-low-next]');
        await p.click('[data-low-record]'); await p.waitForSelector('[data-stamp-board="1"]');
        assert.equal(await p.locator('.stamp-picture li[data-on]').count(), 1); assert.equal(await p.locator('.result-score-value').count(), 0, 'no score for the youngest');
        assert.ok(await noOverflow(p));
        await p.click('.lesson-next'); await p.waitForURL(/\/play\/low-(street|story|ball|learn)-/);
        await p.goto(base + '/hub/low/board', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-stamp-board="1"]'); assert.ok(await noOverflow(p));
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
      assert.match(await p.locator('.today-stages li').first().innerText(), /한 번 약 [23]분 · [1-4]번 · 약 \d분/);
      const nothing = async why => { assert.match(await p.locator('[data-low-gear]').innerText(), /따로 챙길 것이 없어요/, why); assert.equal(await p.locator('[data-low-gear] li').count(), 0, why); assert.equal(await p.locator('.today-stages li').count(), 6); };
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
      await scene(browser, `low lesson (${device}): once more a little harder comes first, and the lesson bar stamps before moving on`, viewport, async p => {
        await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.click('[data-low-today]'); await p.click('.today-big'); await p.waitForURL(/\/play\/low-animal-/); await p.click('[data-low-start]');
        const run = async () => { for (let i = 0; i < 24 && !(await p.locator('[data-low-record]').count()); i++) await p.click('[data-low-next]'); };
        await run(); assert.match(await p.locator('[data-low-rounds]').innerText(), /번 가운데 1번 했어요/);
        assert.equal(await p.locator('.low-start[data-low-again]').count(), 1, 'another round is the main button while there is time');
        await p.click('[data-low-again]'); await p.waitForSelector('.low-way'); await run(); assert.match(await p.locator('[data-low-rounds]').innerText(), /번 가운데 2번 했어요/);
        assert.match(await p.locator('.today-bar-next').innerText(), /했어요 · 다음 단계/); await p.click('.today-bar-next'); await p.waitForURL(/\/play\/low-(street|story|ball|learn)-/);
        await p.goto(base + '/hub/low/board', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-stamp-board="1"]');
        assert.equal(await p.locator('.stamp-picture').first().locator('li[data-on]').count(), 1, 'one play, one stamp');
      });
    }
    await scene(browser, 'low lesson on a short phone: once more is in the first screen, rounds survive a reload, a double press moves one stage', { width: 390, height: 664 }, async p => {
      await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); await p.click('[data-low-today]'); await p.click('.today-big'); await p.click('[data-low-start]');
      const run = async () => { for (let i = 0; i < 24 && !(await p.locator('[data-low-record]').count()); i++) await p.click('[data-low-next]'); };
      await run(); await p.waitForTimeout(300); const again = await p.locator('[data-low-again]').boundingBox(); assert.ok(again.y >= 0 && again.y + again.height <= 664, JSON.stringify(again));
      await p.reload({ waitUntil: 'networkidle' }); await p.click('[data-low-start]'); await run(); assert.match(await p.locator('[data-low-rounds]').innerText(), /번 가운데 2번 했어요/);
      await p.goto(base + '/today', { waitUntil: 'networkidle' }); assert.match(await p.locator('.today-clock').innerText(), /2번 했어요/);
      const index = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1')).index);
      // 그날 첫 놀이의 계획 횟수(2번 또는 3번)에 따라 큰 단추가 '한 번 더'이거나 '다음 단계'이다. 누른 뒤의 단계에서 한 칸만 가는지 본다.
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
        await p.goto(base + '/play/phone-play-010', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: /반 전체/ }).first().click();
        for (let i = 0; i < 40; i++) {
          const r = await p.evaluate(() => { const s = document.querySelector('.phone-class'), g = s && s.querySelector('.pc-signal'); return g && { phase: s.dataset.phase, over: g.scrollHeight - g.clientHeight, low: s.querySelector('.pc-controls').getBoundingClientRect().bottom - innerHeight }; });
          if (r) assert.ok(r.over <= 2 && r.low <= 0, `${r.phase}: ${JSON.stringify(r)}`);
          if (r && r.phase === 'active') return;
          const next = p.locator('.pc-controls .pp-primary').first(); if (await next.count()) await next.click({ timeout: 1000 }).catch(() => {}); await p.waitForTimeout(150);
        }
        assert.fail('the activity never started');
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
        await p.goto(base + '/hub/screen/zigzag', { waitUntil: 'networkidle' }); await inside('.class-screen-team button.primary, .class-screen-clock');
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
      await p.goto(base + '/class-progress?tab=map', { waitUntil: 'networkidle' }); await p.locator('[data-steps-hint] a').click(); await p.waitForURL(/journey/); await p.waitForSelector('.journey-status'); assert.match(await p.locator('h1').innerText(), /우리 반 원정 지도/);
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
      await p.getByRole('button', { name: /반 전체/ }).first().click(); await p.waitForSelector('.pc-ladder li'); const li = await p.locator('.pc-ladder li').count(); assert.equal(await p.locator('.pc-ladder li .move-figure').count(), li); assert.equal(await p.locator('.pc-ladder li[aria-current="step"]').count(), 1);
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
      await p.waitForURL(/\/hub\/screen\//); await p.waitForSelector('[data-lesson-round="playing"]'); await p.locator('[data-lesson-record]').dblclick(); await p.waitForSelector('[data-lesson-round="recorded"]');
      const plays = () => p.evaluate(() => JSON.parse(localStorage.getItem('physical_class_progress_v1') || '{"plays":[]}').plays.map(x => x.id)); assert.equal((await plays()).filter(x => x === id).length, 1);
      assert.ok(await p.locator('[data-lesson-more-main]').count() >= 1); await p.locator('[data-lesson-back]').click(); await p.waitForFunction(() => /1판 했어요/.test(document.querySelector('.today-clock')?.textContent || ''));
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
      await p.goto(base + '/hub/low', { waitUntil: 'networkidle' }); const cards = () => p.locator('[data-low-card]').count(); await p.locator('[data-low-card]').first().waitFor(); const all = await cards(); await p.locator('[data-low-ground-nogear]').click(); await p.waitForSelector('[data-low-ground-nogear][aria-pressed="true"]'); await p.waitForFunction(n => { const now = document.querySelectorAll('[data-low-card]').length; return now > 0 && now < n; }, all); await p.locator('[data-low-ground-nogear]').click(); await p.waitForFunction(n => document.querySelectorAll('[data-low-card]').length === n, all);
      await p.locator('[data-low-ground-draw]').click(); await p.waitForSelector('[data-low-picked]'); const one = await p.locator('[data-low-picked]').getAttribute('data-low-picked'); await p.locator('[data-low-ground-draw]').click(); await p.waitForFunction(id => document.querySelector('[data-low-picked]')?.getAttribute('data-low-picked') !== id, one);
      const id = 'low-calm-hug', back = () => p.waitForFunction(id => [...document.querySelectorAll(`[data-low-card="${id}"]`)].some(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), id);
      await p.locator(`[data-low-card="${id}"]`).last().click(); await p.locator('[data-low-start]').click(); for (let i = 0; i < 40 && !await p.locator('[data-low-record]').count(); i++) { await p.locator('[data-low-next],[data-low-record]').first().click(); await p.waitForTimeout(150); }
      await p.locator('[data-low-record]').click(); await p.locator('.result-return', { hasText: '저학년 놀이터로' }).click(); await p.waitForURL(/\/hub\/low$/); await back(); await p.waitForSelector(`[data-low-card="${id}"] [data-low-done]`);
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
    await scene(browser, 'high contrast: the chosen button looks different', { width: 1280, height: 800 }, async p => {
      await p.emulateMedia({ forcedColors: 'active' }); await p.goto(base + '/today', { waitUntil: 'networkidle' }); await p.waitForSelector('.today-choice button[aria-pressed=true]');
      const w = q => p.locator(q).first().evaluate(e => parseFloat(getComputedStyle(e).borderTopWidth)); assert.ok(await w('.today-choice button[aria-pressed=true]') > await w('.today-choice button[aria-pressed=false]'));
    });
    await scene(browser, 'class screen: the start button never covers the clock, at any text size', { width: 667, height: 375 }, async p => {
      await p.goto(base + '/hub/screen/target', { waitUntil: 'networkidle' }); await p.locator('.class-screen-presets button', { hasText: '15분' }).click(); assert.match(await p.locator('.class-screen-clock').innerText(), /15:00/);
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
    await scene(browser, 'from one ball activity to another: a clean card, its own score, and the first vote stays', { width: 1280, height: 900 }, async p => {
      await settings(p, '5~6학년군', '체육관·강당'); await p.goto(base + '/today?main=exp-phone-33', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-today-main="exp-phone-33"]', { state: 'attached' });
      await p.locator('.today-big').click(); await p.waitForSelector('.today-bar'); await p.waitForTimeout(1200); await p.locator('.today-bar-next').click(); await p.waitForURL(/\/hub\/screen\/exp-phone-33/);
      assert.match(await p.locator('[data-class-gear]').innerText(), /짝당/); const score = () => p.locator('.class-screen-score').first().innerText(); await p.locator('.class-screen-team .primary').first().click(); assert.match(await score(), /1/);
      await p.locator('[data-lesson-record]').click(); await p.waitForSelector('[data-lesson-round="recorded"]'); await p.locator('[data-lesson-round] button:has-text("👍")').first().click();
      const saved = () => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('physical_class_progress_v1')); return { plays: v.plays.map(x => x.id), votes: v.votes.map(x => [x.id, x.vote]) }; }); const first = await saved(); assert.deepEqual(first.plays, ['exp-phone-33']); assert.equal(first.votes.length, 1);
      const more = p.locator('[data-lesson-more-main]').first(), id = await more.getAttribute('data-lesson-more-main'); await more.click(); await p.waitForURL(u => u.pathname === `/hub/screen/${id}`);
      await p.waitForSelector('[data-lesson-round="playing"]'); assert.doesNotMatch(await score(), /1/); assert.deepEqual((await saved()).votes, first.votes);
      await p.locator('[data-lesson-record]').click(); await p.waitForSelector('[data-lesson-round="recorded"]'); assert.deepEqual((await saved()).plays, ['exp-phone-33', id]);
      await p.locator('[data-lesson-again]').focus(); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.activeElement?.classList.contains('lesson-more-clock')); await p.keyboard.press('Enter'); assert.equal((await saved()).plays.length, 2);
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
      const lesson = { sport: 'soccer', stage: 4, teams: 2, level: 'basic', scores: [2, 1, null, null], awarded: false };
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
    console.log(JSON.stringify({ passed }));
  } finally { await browser.close(); }
})().catch(error => { console.error('FAIL', error.message); process.exit(1); });
