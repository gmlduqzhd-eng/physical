const fs = require('fs');
const path = require('path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '..');
const localRequire = createRequire(path.join(repo, 'package.json'));
const { chromium, webkit, devices } = localRequire(process.env.PLAYWRIGHT_MODULE || 'playwright');
const work = process.env.TEST_OUTPUT_DIR || path.join(repo, 'test-results', 'game-catalog');
// Options may stand anywhere: --shard=1/2 opens only that part of the catalog, --list prints the part without a browser.
const options = process.argv.slice(2).filter(value => value.startsWith('--'));
const [baseArgument, subsetArgument] = process.argv.slice(2).filter(value => !value.startsWith('--'));
const listOnly = options.includes('--list');
const shard = readShard(options.filter(value => value !== '--list'));
if (!listOnly) fs.mkdirSync(work, { recursive: true });
const base = baseArgument || 'http://127.0.0.1:5173';
const playPrefix = process.env.CATALOG_SOLO === '1' ? '/solo/play/' : '/play/';
const hubPath = process.env.CATALOG_SOLO === '1' ? '/solo/more' : '/hub';
const testSubset = subsetArgument ? subsetArgument.split(',') : null;
const engine = process.env.BROWSER_ENGINE || 'chromium';
if (!['chromium', 'webkit'].includes(engine)) throw new Error('BROWSER_ENGINE must be chromium or webkit');
const report = { base, engine, ...(shard && { shard: shard.part + '/' + shard.total }), started: new Date().toISOString(), scope: 'Catalog launch, real basic touch input, layout and return navigation; physical sensors and full game completion are not covered', cases: [] };
let activeBrowser;
// A mistyped shard must stop the check: opening nothing (or everything) quietly would look like a pass.
function readShard(rest) {
  if (!rest.length) return null;
  const match = rest.length === 1 && rest[0].match(/^--shard=([1-9]\d*)\/([1-9]\d*)$/);
  if (!match || Number(match[1]) > Number(match[2])) throw new Error('Unknown option ' + rest.join(' ') + ' (use --shard=1/2 with the part between 1 and the total, or --list)');
  return { part: Number(match[1]), total: Number(match[2]) };
}
function readGameInventory() {
  const ts = localRequire('typescript');
  const modules = new Map();
  function load(filename) {
    filename = path.resolve(filename);
    if (modules.has(filename)) return modules.get(filename);
    const exports = {};
    modules.set(filename, exports);
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText, {
      exports,
      require(name) { if (name.startsWith('.')) return load(path.resolve(path.dirname(filename), name.replace(/\.js$/, '') + '.ts')); return localRequire(name); },
    }, { filename });
    return exports;
  }
  return load(path.join(repo, 'src/domain/gamesData.ts')).GAMES.map(game => ({ type: game.type, name: game.name }));
}
(async () => {
  const allGames = readGameInventory();
  if (testSubset) {
    const unknown = testSubset.filter(type => !allGames.some(game => game.type === type));
    if (unknown.length) throw new Error('Unknown catalog game types: ' + unknown.join(', '));
  }
  const chosen = testSubset ? allGames.filter(game => testSubset.includes(game.type)) : allGames;
  // Take every n-th game, so slow families that stand together in the registry are spread over the shards.
  const games = shard ? chosen.filter((_, index) => index % shard.total === shard.part - 1) : chosen;
  if (!games.length) throw new Error('No catalog games to check' + (shard ? ' in shard ' + report.shard : ''));
  if (listOnly) return console.log(games.map(game => game.type).join('\n'));
  fs.writeFileSync(path.join(work, 'game-catalog-inventory.json'), JSON.stringify(allGames, null, 2));
  console.log('Catalog games: ' + games.length + (shard ? ' of ' + chosen.length + ' (shard ' + report.shard + ')' : ''));
  const browser = await (engine === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true }));
  activeBrowser = browser;
  const requestedViewport = process.env.CATALOG_VIEWPORT?.match(/^(\d+)x(\d+)$/);
  if (process.env.CATALOG_VIEWPORT && !requestedViewport) throw new Error('CATALOG_VIEWPORT must look like 390x844');
  const viewports = requestedViewport ? [{ width: Number(requestedViewport[1]), height: Number(requestedViewport[2]) }]
    : process.env.MOBILE_ONLY === '1' ? [{ width: 390, height: 844 }] : [{ width: 390, height: 844 }, { width: 1440, height: 900 }];
  for (const viewport of viewports) {
    const mobile = process.env.MOBILE_ONLY === '1' || viewport.width < 768;
    const device = mobile ? devices[engine === 'webkit' ? 'iPhone 13' : 'Pixel 7'] : {};
    // The offline cache has its own tests; without the service worker a slow first load cannot be mistaken for a broken game.
    const context = await browser.newContext({ ...device, viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
    // Round 176: the teacher guide no longer opens by itself (signature-e2e checks that), so nothing is switched off here;
    // a dialog that covered an activity again would block the first press below.
    const page = await context.newPage();
    const activate = (locator, timeout = 8000) => mobile ? locator.tap({ timeout }) : locator.click({ timeout });
    const touchGameControl = async locator => {
      if (!mobile) return activate(locator);
      // Moving game targets need a real coordinate tap: waiting for an animated
      // target to become stable would never finish. Verify the hit target first.
      await locator.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest' }));
      const target = await locator.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        return { x, y, reachable: element.contains(document.elementFromPoint(x, y)) };
      });
      if (!target.reachable) throw new Error('Game control is covered by another element');
      await page.touchscreen.tap(target.x, target.y);
    };
    let active;
    page.on('pageerror', error => active?.pageErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') active?.consoleErrors.push(message.text()); });
    page.on('dialog', dialog => dialog.dismiss());
    for (const game of games) {
      active = { game: game.type, name: game.name, engine, viewport, mobile, pageErrors: [], consoleErrors: [], status: 'pass' };
      try {
        await page.goto(base + playPrefix + encodeURIComponent(game.type), { waitUntil: 'domcontentloaded' });
        // Activities with their own introduction (phone plays, movement quests, expeditions, flagship,
        // safety lessons and a few stand-alone games) open straight into the game area; the others
        // show the shared preparation screen with a start button first.
        const normal = page.getByRole('button', { name: '시작 · 바로 시작', exact: true });
        // Round 177: a phone play opens straight on its rule screen, which covers the page (.phone-class); the area under it is empty.
        const content = page.locator('.gameplay-content:visible, .phone-class:visible').first();
        const retired = page.locator('[data-retired]');
        const opened = () => normal.or(content).or(retired).first().waitFor({ state: 'visible', timeout: 15000 });
        try { await opened(); } catch (error) {
          // One activity in a few hundred sometimes stays on the loading screen on a busy CI machine.
          // Record what was on screen and load it once more; a broken activity fails both times.
          active.firstLoad = { text: (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200), consoleErrors: active.consoleErrors.slice(-3) };
          console.log('RETRY ' + viewport.width + ' ' + game.type + ' ' + JSON.stringify(active.firstLoad));
          await page.goto(base + playPrefix + encodeURIComponent(game.type), { waitUntil: 'load' });
          await opened();
        }
        if (await retired.count()) {
          // A retired game shows a notice with a link to its replacement and never starts.
          active.retired = true;
          active.replacement = await retired.locator('a[href*="/play/"]').first().getAttribute('href');
          if (!active.replacement || active.pageErrors.length) active.status = 'fail';
          report.cases.push(active);
          if (active.status === 'fail') console.log('FAIL ' + viewport.width + ' ' + game.type + ' retired notice without a replacement link');
          continue;
        }
        active.redirectedTo = new URL(page.url()).pathname.split('/').pop() !== encodeURIComponent(game.type) ? new URL(page.url()).pathname + new URL(page.url()).search : undefined;
        active.sharedPreparation = await normal.isVisible();
        if (active.sharedPreparation) {
          await activate(normal);
          const skip = page.getByRole('button', { name: /준비 완료/ });
          const own = page.getByRole('button', { name: /^시작 · (원정|활동|안전 약속 확인)$/ });
          await skip.or(own).or(content).first().waitFor({ state: 'visible', timeout: 8000 });
          if (await skip.count()) await activate(skip);
          else if (await own.count()) { await activate(own.first()); await page.waitForTimeout(3300); }
        }
        await content.waitFor({ state: 'visible', timeout: 15000 });
        await page.waitForTimeout(350);
        active.layout = await page.evaluate(expectedWidth => ({
          width: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          text: document.body.innerText.slice(0, 160),
          visibleButtons: [...document.querySelectorAll('button')].filter(button => button.getBoundingClientRect().width > 0).length,
          overflowing: [...document.querySelectorAll('body *')].filter(el => {
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && (rect.left < -2 || rect.right > expectedWidth + 2) && getComputedStyle(el).position !== 'absolute';
          }).slice(0, 8).map(el => ({ tag: el.tagName, className: String(el.className).slice(0, 100), width: Math.round(el.getBoundingClientRect().width) })),
        }), viewport.width);
        // A real touch reaches a game control. This intentionally does not replace
        // game-specific completion or sensor tests with synthetic events.
        const controls = page.locator('.gameplay-content button:visible:not(:disabled)');
        for (const control of await controls.all()) {
          const name = (await control.innerText()).trim() || await control.getAttribute('aria-label') || '';
          // Display toggles (TV 모드, 글씨 크기) change the whole layout and persist on the device; they are not game controls.
          // The signature start card's own '← 목록' / '← 오늘 수업' leave button (shown on wide screens) is navigation too.
          if (/^\[|홈으로|나가기|돌아가기|다시|초기화|마이크|영상|유튜브|센서 권한|TV 모드|글씨|^← (목록|오늘 수업|활동 목록으로|그만두기)$/.test(name)) continue;
          await touchGameControl(control);
          active.touch = { target: name || 'unlabelled game button', outcome: 'activated' };
          await page.waitForTimeout(150);
          break;
        }
        if (!active.touch && /화면.*(?:탭|터치)/.test(await page.locator('.gameplay-content').innerText())) {
          const touchHeading = page.locator('.gameplay-content h1:visible').first();
          if (await touchHeading.count()) {
            await activate(touchHeading);
            active.touch = { target: 'game surface heading', outcome: 'activated' };
            await page.waitForTimeout(150);
          }
        }
        if (!active.touch) active.touch = { outcome: 'no standalone button; launch and navigation checked' };
        active.afterTouchWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        if (active.pageErrors.length || active.layout.documentWidth > viewport.width + 2 || active.afterTouchWidth > viewport.width + 2 || !active.layout.text.trim() || active.layout.text.includes('이 활동을 찾을 수 없어요')) {
          active.status = 'fail';
          await page.screenshot({ path: path.join(work, `catalog-fail-${engine}-${viewport.width}-${game.type}.png`), fullPage: true });
        }
        // The touched control may have opened an information dialog (for example the curriculum note of an
        // expression activity). Close it the way a person would before leaving the game.
        const infoDialog = page.locator('[role="dialog"][aria-modal="true"]:not([aria-labelledby="activity-check-title"]):not(.phone-class)').last();
        if (await infoDialog.count() && await infoDialog.isVisible()) {
          const close = infoDialog.getByRole('button', { name: /닫기|확인|돌아가기/ }).first();
          if (await close.count()) await activate(close); else await page.keyboard.press('Escape');
          await infoDialog.waitFor({ state: 'hidden', timeout: 3000 });
          active.closedDialog = true;
        }
        const activityDialog = page.locator('[role="dialog"][aria-labelledby="activity-check-title"]');
        const classRun = page.locator('.phone-class');
        if (await classRun.count()) {
          // A started phone play goes back to its rule screen first; the button there leaves for the activity list.
          if (await classRun.getAttribute('data-phase') !== 'rules') await activate(classRun.locator('.pc-leave'));
          await activate(classRun.getByRole('button', { name: '활동 목록으로' }));
        } else if (await activityDialog.count()) await activate(activityDialog.getByRole('button', { name: '활동 목록으로' }));
        else {
        const finishedHome = page.getByRole('button', { name: '활동 목록으로' }).or(page.getByRole('button', { name: '홈으로', exact: true }));
        try {
          // Signature games draw their own leave button in a dock at the start of <body> (#fun-dock-host); it sits
          // over the app toolbar's back button, so use it when it is there, as a teacher would.
          const dockLeave = page.locator('#fun-dock-host').getByRole('button', { name: /활동 목록으로|오늘 수업/ });
          if (await dockLeave.first().isVisible().catch(() => false)) await activate(dockLeave.first(), 2000);
          else await activate(finishedHome.last(), 2000);
        } catch (error) {
          // A game can finish while the toolbar tap is in flight. Select the new
          // result screen's home button instead of the now-covered toolbar.
          if (!await page.getByText('화면 게임 점수 · 신체 활동 증거 아님', { exact: true }).isVisible()) throw error;
          await activate(finishedHome.last());
        }
        // Leaving a signature game mid-round now asks first (결과 발표 보기 / 기록 없이 나가기 / 취소).
        // Answer it the way a teacher who just wants to go back would.
        const leaveAsk = page.locator('[role="alertdialog"][aria-labelledby="fun-leave-title"]');
        if (await leaveAsk.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) {
          await activate(leaveAsk.getByRole('button', { name: '기록 없이 나가기' }));
          active.answeredLeaveAsk = true;
        }
        }
        await page.waitForURL(url => url.pathname === hubPath, { timeout: 10000 });
        // The catalog is back when its activity cards are on screen (the hero heading has changed over time).
        await page.locator('[data-game-card]').first().waitFor({ state: 'visible', timeout: 10000 });
        active.returnToHub = true;
        if (active.pageErrors.length) active.status = 'fail';
      } catch (error) { active.status = 'fail'; active.error = error.message; }
      active.criticalConsoleErrors = active.consoleErrors.filter(message => /Uncaught error|Unable to preload|Failed to fetch dynamically imported module|ChunkLoadError|ErrorBoundary/.test(message));
      if (active.criticalConsoleErrors.length) active.status = 'fail';
      if (active.error || active.criticalConsoleErrors.length) await page.screenshot({ path: path.join(work, `catalog-fail-${engine}-${viewport.width}-${game.type}.png`), fullPage: true }).catch(() => {});
      report.cases.push(active);
      if (active.status === 'fail') console.log('FAIL ' + viewport.width + ' ' + game.type + ' ' + JSON.stringify({ errors: active.pageErrors, error: active.error, layout: active.layout }));
      if (report.cases.length % 20 === 0) console.log('Checked ' + report.cases.length + ', failures ' + report.cases.filter(test => test.status === 'fail').length);
      fs.writeFileSync(path.join(work, 'game-catalog-smoke-report.json'), JSON.stringify(report, null, 2));
    }
    await context.close();
  }
  await browser.close();
  report.finished = new Date().toISOString();
  report.passed = report.cases.filter(test => test.status === 'pass').length;
  report.failed = report.cases.filter(test => test.status === 'fail').length;
  report.retried = report.cases.filter(test => test.firstLoad).map(test => test.game);
  report.pageErrors = report.cases.reduce((total, test) => total + test.pageErrors.length, 0);
  report.consoleErrors = report.cases.reduce((total, test) => total + test.consoleErrors.length, 0);
  fs.writeFileSync(path.join(work, 'game-catalog-smoke-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ total: report.cases.length, passed: report.passed, failed: report.failed, retried: report.retried }));
  process.exitCode = report.failed ? 1 : 0;
})().catch(async error => { console.error(error); await activeBrowser?.close(); process.exitCode = 1; });
