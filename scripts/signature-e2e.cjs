// Plays every signature TV game from the start screen to the recorded result in a real browser.
// Usage: node scripts/signature-e2e.cjs [baseUrl]   (default http://127.0.0.1:4173, the `vite preview` port CI uses)
// Checks per game and viewport: start button → (demo, only when asked for) → tutorial → play → climax → result with TV buttons and the keyboard
// (Space once in the tutorial, twice in the main game and the last round), the phases come in order,
// no horizontal overflow (and no vertical overflow on the 1280x800 TV), the result ceremony shows, the play is recorded once by itself,
// and the page throws no errors.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '..');
const { chromium } = createRequire(path.join(repo, 'package.json'))(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.argv[2] || 'http://127.0.0.1:4173';
const out = path.resolve(process.env.TEST_OUTPUT_DIR || path.join(repo, 'test-results', 'signature-e2e'));
fs.mkdirSync(out, { recursive: true });
// Same list as SIGNATURE_GAMES (src/domain/signatureGames.ts); kept literal so this script needs no TS loader in CI.
const GAMES = ['sig-signal-captain', 'sig-boss-raid', 'sig-move-bingo', 'sig-memory-relay', 'sig-mirror-pair', 'sig-stage-show'];
const RUNS = [
  { name: 'tv', viewport: { width: 1280, height: 800 }, teams: 4, checkVertical: true, demo: true },
  { name: 'phone', viewport: { width: 390, height: 844 }, teams: 2, checkVertical: false, demo: false },
];
// Read from the game modules so this list cannot drift: a module with `special:true` has a special move (combo gauge),
// one with `scoreButtons:false` has a read-only scoreboard (points come from the board, not the 1~4 keys).
const moduleSource = id => fs.readFileSync(path.join(repo, 'src/presentation/components/minigames/signature/modules', `${id}.tsx`), 'utf8');
const SPECIAL = new Set(GAMES.filter(id => /\bspecial:\s*true\b/.test(moduleSource(id))));
const READ_ONLY_SCORES = new Set(GAMES.filter(id => /\bscoreButtons:\s*false\b/.test(moduleSource(id))));
assert.ok(SPECIAL.size >= 1 && READ_ONLY_SCORES.size >= 1, 'module flags were read (special / scoreButtons)');
// Games whose scoreboard is off until the teacher turns it on (scoreboard:'optional' in the domain definition).
const OPTIONAL_SCORES = new Set(GAMES.filter(id => /\bscoreboard:\s*'optional'/.test(fs.readFileSync(path.join(repo, 'src/domain/signature', `${id}.ts`), 'utf8'))));
assert.ok(OPTIONAL_SCORES.has('sig-signal-captain'), 'domain flag was read (scoreboard)');
// round 182: 점수판이 아예 없고 판을 선생님이 단추로 넘기는 놀이(비밀 법칙 탐정). 팀 수·점수 키·마지막 승부가 없어 playOne 대신 secretLaw()가 끝까지 해 봅니다.
const LAW_ID = 'sig-secret-law';
const lawSource = fs.readFileSync(path.join(repo, 'src/domain/signature', `${LAW_ID}.ts`), 'utf8');
const NO_SCORES = new Set(/\bscoreboard:\s*'none'/.test(lawSource) ? [LAW_ID] : []);
const LAWS = [...lawSource.matchAll(/\{id:'[a-z-]+',text:'([^']+)',hint:'([^']+)'\}/g)].map(m => ({ text: m[1], hint: m[2] }));
assert.ok(NO_SCORES.has(LAW_ID) && LAWS.length >= 12 && LAWS.length <= 20, `domain data was read (scoreboard none, ${LAWS.length} laws)`);
// Phase names in the order every game must pass through (src/domain/funLoop.ts FUN_PHASE_LABEL).
const PHASE_ORDER = ['연습 판', '본게임', '마지막 승부'];
const only = process.argv[3] ? process.argv[3].split(',') : null;

async function overflow(page) {
  return page.evaluate(() => ({
    x: document.documentElement.scrollWidth - innerWidth,
    y: document.documentElement.scrollHeight - innerHeight,
  }));
}

/** Poll until check() is true or the time runs out (no fixed sleeps for things that should happen). */
async function poll(check, timeoutMs, stepMs = 50) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    if (await check()) return true;
    if (Date.now() >= end) return false;
    await new Promise(r => setTimeout(r, stepMs));
  }
}

// round 177: 선생님 화면은 꼭 쓰는 단추만 보이고 나머지는 닫힌 '더보기' 안에 있습니다. 저절로 열리지 않는지 보고 눌러서 엽니다.
async function openMore(page, selector) {
  const more = page.locator(selector);
  assert.equal(await more.count(), 1, `${selector}: one 더보기`);
  assert.equal(await more.getAttribute('open'), null, `${selector}: 더보기 starts closed`);
  await more.locator('> summary').click();
}
/** 점수판을 켤 때만 쓰는 놀이(신호 대장): 시작 화면의 열린 '더보기'에서 점수판을 켭니다. 켜기 전에는 팀 수도 묻지 않습니다. */
async function turnScoresOn(page, tag) {
  const box = page.locator('.fun-options').getByRole('checkbox', { name: /^점수판 켜기/ });
  assert.equal(await box.isChecked(), false, `${tag}: the scoreboard starts off`);
  assert.equal(await page.locator('.fun-choice').count(), 0, `${tag}: no team count while the scoreboard is off`);
  await box.check();
}
/** 접지 않고 보이는 단추 이름(닫힌 더보기 안은 빼고 읽습니다). */
const shownButtons = (page, selector) => page.locator(selector).locator('button, summary').evaluateAll(list => list
  .filter(e => { const d = e.closest('details:not([open])'); return e.getClientRects().length && (!d || e.matches('details > summary') && e.parentElement === d); })
  .map(e => (e.getAttribute('aria-label') || e.textContent).replace(/\s+/g, ' ').trim()));

// 처음 쓰는 선생님 1분 안내(round 176): 처음 온 기기에서도 저절로 뜨지 않습니다(대표 게임 화면·오늘 수업 화면).
// '1분 안내 다시 보기'를 누르면 그때마다 뜨고, Esc와 닫기 단추로 닫히고, 초점은 누른 단추로 돌아옵니다. 닫은 뒤 새로 열어도 저절로 뜨지 않습니다.
async function guideOnRequest(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const backdrop = page.locator('.tqg-backdrop');
  const start = page.getByRole('button', { name: '▶ 수업 시작', exact: true });
  // 화면이 다 그려진 뒤에도 1.5초 동안 지켜봅니다(전에는 안내가 늦게 불러오는 조각이라 바로 보면 놓칠 수 있었어요).
  const staysClosed = async where => {
    for (let t = 0; t < 6; t++) {
      if (await backdrop.count()) throw new Error(`guideOnRequest: 누르지 않았는데 안내가 떴어요 (${where})`);
      await page.waitForTimeout(250);
    }
  };
  try {
    await page.goto(`${base}/play/sig-signal-captain`, { waitUntil: 'networkidle' });
    await page.locator('.fun-intro .fun-primary').first().waitFor({ state: 'visible', timeout: 10000 });
    await staysClosed('첫 방문 · 대표 게임');
    await page.goto(`${base}/today`, { waitUntil: 'networkidle' });
    await start.waitFor({ timeout: 10000 });
    await staysClosed('첫 방문 · 오늘 수업');
    await page.locator('[data-today-change] > summary').click();
    const again = page.getByRole('button', { name: /1분 안내 다시 보기/ });
    for (const [how, close] of [['Esc', () => page.keyboard.press('Escape')], ['닫기 단추', () => backdrop.getByRole('button', { name: /닫기/ }).click()]]) {
      await again.click();
      await backdrop.waitFor({ state: 'visible', timeout: 5000 });
      assert.equal(await backdrop.getByRole('dialog').getAttribute('aria-modal'), 'true', `guideOnRequest: modal dialog (${how})`);
      assert.equal(await backdrop.locator('.tqg-step').count(), 3, `guideOnRequest: three steps (${how})`);
      assert.ok(await page.evaluate(() => !!document.activeElement?.closest('.tqg-dialog')), `guideOnRequest: focus is inside the dialog (${how})`);
      await close();
      await backdrop.waitFor({ state: 'detached', timeout: 5000 });
      assert.ok(await poll(async () => /1분 안내 다시 보기/.test(await page.evaluate(() => document.activeElement?.textContent || '')), 3000), `guideOnRequest: focus returns to the button (${how})`);
    }
    await page.reload({ waitUntil: 'networkidle' });
    await start.waitFor({ timeout: 10000 });
    await staysClosed('닫은 뒤 새로 열기');
    // 안내를 여는 주소(?guide=1)로 들어온 것은 청한 것이므로 바로 뜹니다.
    await page.goto(`${base}/today?guide=1`, { waitUntil: 'networkidle' });
    await backdrop.waitFor({ state: 'visible', timeout: 5000 });
    await page.keyboard.press('Escape');
    await backdrop.waitFor({ state: 'detached', timeout: 5000 });
    assert.deepEqual(errors, [], 'guideOnRequest: no page errors');
  } finally {
    await context.close();
  }
}

// '오늘 수업' 중 게임을 하다가 맨 위 막대의 '다음 ▶'을 누르면 확인 창이 뜹니다.
// 창이 떠 있는 동안: 게임 시간이 멈추고, Space·P·숫자 키가 게임에 닿지 않고, Esc로 닫히며 게임이 다시 움직여야 합니다.
// 연습 판만 하고 끝낸 판은 저절로 기록되지 않아야 합니다.
async function lessonConfirm(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  // 본게임이 날마다 화면 게임과 공·도구 활동으로 번갈아 나오므로, 대표 게임을 확인하는 이 장면은 준비물 없는 게임(noGear)으로 고정합니다.
  await context.addInitScript(() => { try { localStorage.setItem('physical_today_settings_v1', JSON.stringify({ grade: '3~4학년군', space: '교실', minutes: 40, teams: 2, noGear: true })); } catch { /* 무시 */ } });
  await context.route('**/*', route => /\.supabase\.co\//.test(route.request().url()) ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : route.continue());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(`${base}/today`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '▶ 수업 시작', exact: true }).click();
    await page.waitForURL(/\/play\//, { timeout: 10000 });
    const bar = page.locator('.today-bar');
    await bar.waitFor({ timeout: 5000 });
    // 준비운동은 시작하지 않았으므로 묻지 않고 본게임으로 넘어갑니다.
    await bar.locator('.today-bar-next').click();
    await page.waitForURL(/\/play\/sig-/, { timeout: 10000 });
    await page.locator('.fun-intro .fun-primary').waitFor({ timeout: 10000 });
    const lessonGame = page.url().match(/\/play\/(sig-[a-z-]+)/)[1], scored = !NO_SCORES.has(lessonGame);
    if (OPTIONAL_SCORES.has(lessonGame)) { await openMore(page, '.fun-options'); await turnScoresOn(page, 'lessonConfirm'); }
    await page.locator('.fun-intro .fun-primary').click();
    const arena = page.locator('.fun-arena');
    await arena.waitFor();
    assert.ok(await poll(async () => await arena.getAttribute('data-phase') === 'tutorial', 5000), 'lessonConfirm: tutorial started');
    const next = bar.locator('.today-bar-next');
    assert.equal((await next.innerText()).trim(), '다음 ▶', 'lessonConfirm: the bar button keeps its one name while playing');
    // 넘어온 직후 0.9초 안의 '다음 ▶'은 두 번 누름으로 보고 받지 않습니다(사람보다 빠르게 누르지 않게 기다립니다).
    await page.waitForTimeout(1000);
    await next.click();
    const ask = page.locator('.today-bar-ask');
    await ask.waitFor({ timeout: 3000 });
    assert.equal(await ask.getAttribute('aria-modal'), 'true', 'lessonConfirm: modal dialog');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === 'true', 3000), 'lessonConfirm: the game is paused while asking');
    assert.ok(await page.evaluate(() => !!document.activeElement?.closest('.today-bar-ask')), 'lessonConfirm: focus is inside the dialog');
    // 점수판이 없는 놀이가 오늘의 본게임이면 점수 대신 점수판이 끝까지 없는지 봅니다.
    const scoreNow = async () => scored ? page.locator('.fun-team-score').first().innerText() : String(await page.locator('.fun-scoreboard, .fun-team-score').count());
    const scoreBefore = await scoreNow();
    if (!scored) assert.equal(scoreBefore, '0', 'lessonConfirm: a game without scores shows no scoreboard');
    await page.keyboard.press('1');
    await page.keyboard.press('p');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement?.closest('.today-bar-ask')), 'lessonConfirm: Tab stays inside the dialog');
    await page.waitForTimeout(300);
    assert.equal(await arena.getAttribute('data-phase'), 'tutorial', 'lessonConfirm: keys do not move the game');
    assert.equal(await arena.getAttribute('data-paused'), 'true', 'lessonConfirm: P does not resume behind the dialog');
    assert.equal(await scoreNow(), scoreBefore, 'lessonConfirm: 1 does not score behind the dialog');
    assert.equal(await ask.count(), 1, 'lessonConfirm: the dialog stays open');
    // 확인 창이 떠 있는 동안 덮개에는 '다시 시작'이 없고 '확인 창에서 골라 주세요'만 보입니다.
    // 덮개(무대)를 마우스로 눌러도(무대 전체가 inert) 게임은 멈춘 채, 확인 창은 그대로, 초점도 창 안에 남습니다.
    const cover = page.locator('.fun-paused[data-confirming]');
    assert.equal(await cover.count(), 1, 'lessonConfirm: the confirming cover is shown behind the dialog');
    assert.equal(await page.locator('.fun-paused button').count(), 0, 'lessonConfirm: no resume button on the cover while asking');
    assert.match(await cover.innerText(), /확인 창에서 골라 주세요/, 'lessonConfirm: the cover points to the dialog');
    const coverBox = await cover.boundingBox();
    await page.mouse.click(coverBox.x + coverBox.width / 2, coverBox.y + coverBox.height * 0.6);
    await page.waitForTimeout(300);
    assert.equal(await arena.getAttribute('data-paused'), 'true', 'lessonConfirm: a mouse click on the cover does not resume behind the dialog');
    assert.ok(await page.evaluate(() => !!document.activeElement?.closest('.today-bar-ask')), 'lessonConfirm: a click on the arena keeps focus in the dialog');
    assert.equal(await arena.getAttribute('inert'), '', 'lessonConfirm: the arena is inert while the dialog is open');
    assert.equal(await ask.count(), 1, 'lessonConfirm: the dialog stays open after the click');
    await page.keyboard.press('Escape');
    await ask.waitFor({ state: 'detached', timeout: 3000 });
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === null, 3000), 'lessonConfirm: Esc resumes the game');
    assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /^다음 ▶$/, 'lessonConfirm: focus returns to the bar button');
    // 일시정지 덮개의 '다시 시작', 음성 설정 단추에 초점이 있으면 Space는 그 버튼을 누릅니다(게임을 넘기지 않습니다).
    await page.keyboard.press('p');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === 'true', 3000), 'nativeSpace: P pauses');
    assert.ok(await poll(async () => await page.evaluate(() => !!document.activeElement?.closest('.fun-paused')), 3000), 'nativeSpace: focus moves to the resume button');
    await page.keyboard.press('Space');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === null, 3000), 'nativeSpace: Space on the resume button resumes');
    assert.equal(await arena.getAttribute('data-phase'), 'tutorial', 'nativeSpace: Space on the resume button does not advance the game');
    // 발표용 리모컨(PageDown)은 초점이 어디에 있든 덮개의 '다시 시작'을 누릅니다. 게임은 넘어가지 않습니다.
    await page.waitForTimeout(800);
    await page.keyboard.press('p');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === 'true', 3000), 'remoteResume: P pauses');
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('PageDown');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === null, 3000), 'remoteResume: PageDown resumes from the cover');
    assert.equal(await arena.getAttribute('data-phase'), 'tutorial', 'remoteResume: PageDown on the cover does not advance the game');
    await page.waitForTimeout(800);
    await page.locator('.fun-head .tv-voice-more').focus();
    await page.keyboard.press('Space');
    assert.ok(await poll(async () => await page.locator('.tv-voice-panel').count() === 1, 3000), 'nativeSpace: Space opens the voice settings');
    assert.equal(await arena.getAttribute('data-phase'), 'tutorial', 'nativeSpace: Space on the voice button does not advance the game');
    await page.keyboard.press('Escape');
    // 확인 창은 '취소'에 초점을 두고 엽니다: Space를 눌러도 게임이 끝나거나 다음 활동으로 넘어가지 않습니다.
    await next.click();
    await ask.waitFor({ timeout: 3000 });
    assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /^취소$/, 'lessonConfirm: the dialog opens with focus on 취소');
    const urlBefore = page.url();
    // 발표용 리모컨은 확인 창에서 아무것도 고르지 않습니다: 하던 판이 기록 없이 넘어가지 않습니다.
    await page.waitForTimeout(800);
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(300);
    assert.equal(page.url(), urlBefore, 'lessonConfirm: PageDown in the dialog does not leave the activity');
    assert.equal(await ask.count(), 1, 'lessonConfirm: PageDown leaves the dialog open');
    await page.keyboard.press('Space');
    await ask.waitFor({ state: 'detached', timeout: 3000 });
    await page.waitForTimeout(300);
    assert.equal(await arena.getAttribute('data-phase'), 'tutorial', 'lessonConfirm: Space in the dialog does not end or advance the game');
    assert.equal(page.url(), urlBefore, 'lessonConfirm: Space in the dialog does not leave the activity');
    assert.equal(await page.locator('.fun-result').count(), 0, 'lessonConfirm: Space in the dialog does not open the result');
    // '결과 보기'를 눌러야 결과로 갑니다.
    await next.click();
    await ask.waitFor({ timeout: 3000 });
    await ask.getByRole('button', { name: '결과 보기' }).click();
    await page.locator('.fun-result').waitFor({ timeout: 5000 });
    // 연습 판에서 끝냈으므로 기록하지 않습니다(묻는 단추도 없습니다).
    assert.equal(await page.locator('.fun-result[data-practice]').count(), 1, 'lessonConfirm: practice-only result');
    assert.equal(await page.locator('.fun-result button', { hasText: /기록하기/ }).count(), 0, 'lessonConfirm: a practice-only round cannot be recorded');
    assert.equal(await page.evaluate(() => (JSON.parse(localStorage.getItem('physical_class_progress_v1') || '{}').plays || []).length), 0, 'lessonConfirm: a practice-only round is not recorded');
    // 수업 중 결과 화면은 '한 판 더'와 '다음 ▶'뿐이고, 화면에 '다음 ▶'은 하나만 있습니다(막대의 단추는 숨습니다).
    assert.deepEqual(await shownButtons(page, '.fun-result'), ['🔁 한 판 더', '다음 ▶', '더보기'], 'lessonConfirm: two buttons and 더보기 on the lesson result');
    assert.equal(await page.locator('.today-bar .today-bar-next').count(), 0, 'lessonConfirm: the bar hides its own 다음 ▶ on the result');
    await page.locator('.fun-result [data-lesson-next]').click();
    await page.waitForURL(url => !/\/play\/sig-/.test(url.pathname), { timeout: 5000 });
    assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('physical_today_run_v1')).index), 2, 'lessonConfirm: 다음 ▶ moves one stage on');
    assert.deepEqual(errors, [], 'lessonConfirm: no page errors');
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'lesson-confirm-failure.png'), fullPage: true }).catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

// '■ 끝내기'는 두 번 눌러야 끝나고, 휴대폰 리모컨 창을 연 동안에는 판이 멈추고 Space로 게임이 넘어가지 않습니다.
async function controlGuards(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await context.route('**/*', route => /\.supabase\.co\//.test(route.request().url()) ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : route.continue());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(`${base}/play/sig-signal-captain`, { waitUntil: 'networkidle' });
    await page.locator('.fun-intro .fun-primary').click();
    const arena = page.locator('.fun-arena');
    assert.ok(await poll(async () => await arena.getAttribute('data-phase') === 'tutorial', 5000), 'controlGuards: tutorial started');
    // 끝내기('더보기' 안): 한 번 누르면 알리기만, 3초 안에 한 번 더 누르면 결과.
    const end = page.locator('.fun-controls button[data-command="end"]');
    assert.ok(!(await shownButtons(page, '.fun-controls')).some(t => /끝내기/.test(t)), 'controlGuards: 끝내기 is inside 더보기');
    await openMore(page, '.fun-controls-more');
    await end.click();
    await page.waitForTimeout(300);
    assert.equal(await arena.getAttribute('data-phase'), 'tutorial', 'controlGuards: one press of 끝내기 does not end the round');
    assert.match(await end.innerText(), /한 번 더 누르면 끝나요/, 'controlGuards: the button asks for a second press');
    assert.equal(await page.locator('.fun-skip-hint[data-kind="end"]').count(), 1, 'controlGuards: the end hint is shown');
    assert.ok(await poll(async () => /^■ 끝내기$/.test((await end.innerText()).trim()), 4500), 'controlGuards: the second press expires after 3 seconds');
    // 리모컨 창: 본게임에서 열면 판이 멈추고, Space(초점 없음)로 넘어가지 않고, 닫으면 다시 움직입니다.
    await page.locator('.fun-controls button[data-command="next"]').click();
    assert.ok(await poll(async () => await arena.getAttribute('data-phase') === 'play', 3000), 'controlGuards: main round');
    await page.locator('.fun-remote-btn').click();
    await page.locator('.fun-remote-panel').waitFor({ timeout: 3000 });
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === 'true', 3000), 'controlGuards: the round pauses while the remote panel is open');
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    assert.equal(await arena.getAttribute('data-phase'), 'play', 'controlGuards: Space does not skip while the remote panel is open');
    // Space on the 📱 button presses the button itself (closes the panel) instead of moving the game.
    await page.locator('.fun-remote-btn').focus();
    await page.keyboard.press('Space');
    await page.locator('.fun-remote-panel').waitFor({ state: 'detached', timeout: 3000 });
    assert.equal(await arena.getAttribute('data-phase'), 'play', 'controlGuards: Space on the remote button does not skip');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === null, 3000), 'controlGuards: closing the panel resumes the round');
    // 리모컨 창을 연 채 P로 다시 시작하면 창이 닫히고 판이 움직입니다(창 뒤에서 흐르지 않게).
    // 그 뒤 선생님이 직접 멈추고 창을 열었다 닫아도, 직접 건 일시정지는 그대로입니다.
    await page.locator('.fun-remote-btn').click();
    await page.locator('.fun-remote-panel').waitFor({ timeout: 3000 });
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === 'true', 3000), 'panelHold: opening pauses');
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('p');
    await page.locator('.fun-remote-panel').waitFor({ state: 'detached', timeout: 3000 });
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === null, 3000), 'panelHold: P with the panel open resumes and closes the panel');
    await page.keyboard.press('p');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === 'true', 3000), 'panelHold: manual pause');
    await page.locator('.fun-remote-btn').click();
    await page.locator('.fun-remote-panel').waitFor({ timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.locator('.fun-remote-panel').waitFor({ state: 'detached', timeout: 3000 });
    await page.waitForTimeout(300);
    assert.equal(await arena.getAttribute('data-paused'), 'true', 'panelHold: Esc closes the panel and keeps the teacher\'s own pause');
    await page.keyboard.press('p');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === null, 3000), 'panelHold: P resumes');
    // 게임 중 '← 목록'은 바로 나가지 않고 묻습니다(취소에 초점, 묻는 동안 멈춤, Esc는 취소).
    await page.locator('.fun-exit').click();
    const leaveAsk = page.locator('.fun-leave-ask');
    await leaveAsk.waitFor({ timeout: 3000 });
    assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /^취소$/, 'leaveAsk: focus on 취소');
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === 'true', 3000), 'leaveAsk: the round is held while asking');
    assert.ok(page.url().includes('/play/sig-signal-captain'), 'leaveAsk: still on the game');
    await page.keyboard.press('Escape');
    await leaveAsk.waitFor({ state: 'detached', timeout: 3000 });
    assert.ok(await poll(async () => await arena.getAttribute('data-paused') === null, 3000), 'leaveAsk: Esc cancels and resumes');
    // 끝내기 두 번이면 결과 발표. '더보기'가 닫혀 있으면 열고 누릅니다.
    if (!await end.isVisible()) await openMore(page, '.fun-controls-more');
    await end.click();
    await end.click();
    await page.locator('.fun-result').waitFor({ timeout: 5000 });
    assert.equal(await page.locator('.fun-result button', { hasText: /^활동 목록으로$/ }).count(), 1, 'controlGuards: outside a lesson the result still says 활동 목록으로');
    assert.deepEqual(errors, [], 'controlGuards: no page errors');
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'control-guards-failure.png'), fullPage: true }).catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

// 신호 대장(round 180): 점수판은 켤 때만 보이고, 함정과 거꾸로 카드의 답은 신호 끝에만 나옵니다. 판 끝에는 손들기만 크게 묻습니다.
async function signalCaptain(browser) {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    await context.route('**/*', route => /\.supabase\.co\//.test(route.request().url()) ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : route.continue());
    const page = await context.newPage();
    await page.clock.install();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const tag = `signalCaptain ${viewport.width}`;
    const shot = name => page.screenshot({ path: path.join(out, `signal-captain-${viewport.width}-${name}.png`) });
    const look = () => page.evaluate(() => {
      const arena = document.querySelector('.fun-arena');
      return { phase: arena?.dataset.phase, cue: document.querySelector('.fun-cue')?.textContent, sub: document.querySelector('.fun-cue-sub')?.textContent, text: arena?.innerText ?? '', overflow: document.documentElement.scrollWidth - innerWidth };
    });
    try {
      await page.goto(`${base}/play/sig-signal-captain`, { waitUntil: 'networkidle' });
      await shot('start');
      await page.locator('.fun-intro [data-step-next]').click();
      await page.clock.runFor(1000);
      await page.locator('.fun-controls button[data-command="next"]').click();
      // 반 초마다 봅니다. 답이 보인 신호는 바로 앞(20초 안)에 같은 신호가 답 없이 보인 적이 있어야 합니다.
      let answers = 0;
      const hidden = new Map(), kept = new Set();
      for (let i = 0; i < 900 && await page.locator('.fun-result').count() === 0; i++) {
        const v = await look(), key = `${v.phase}:${v.cue}`, answer = /^반대로 →/.test(v.sub ?? '') ? 'opposite' : /없었어요/.test(v.sub ?? '') ? 'trap' : null;
        assert.ok(v.overflow <= 1, `${tag}: no horizontal overflow`);
        assert.doesNotMatch(v.text.replace(/🏆 점수판 켜기/g, ''), /점수|콤보|황금|팀/, `${tag}: nothing about scores while the scoreboard is off`);
        if (!answer) hidden.set(key, i);
        else {
          answers++;
          assert.ok(i - (hidden.get(key) ?? -Infinity) < 40, `${tag}: "${v.cue}" was shown without hiding its answer first`);
          if (!kept.has(answer)) { kept.add(answer); await shot(`${answer}-answer`); }
        }
        await page.clock.runFor(500);
      }
      await page.locator('.fun-result').waitFor({ timeout: 5000 });
      await page.clock.runFor(500);
      assert.ok(answers > 8 && kept.has('opposite'), `${tag}: late answers were seen (${answers})`);
      await shot('result');
      assert.deepEqual((await page.locator('.fun-result h2').allInnerTexts()).map(t => t.trim()), ['🙋 세 번 넘게 안 속은 사람, 손!'], `${tag}: the result asks for hands`);
      assert.doesNotMatch(await page.locator('.fun-result').innerText(), /점수|\d점|우승|비겼/, `${tag}: no score words on the result`);
      assert.equal(await page.locator('.fun-result .fun-primary[data-step-next]').count(), 1, `${tag}: one next-step button on the result`);
      // 한 판 더 → 더보기에서 점수판을 켜면 점수판이 나오고, 끄면 다시 사라집니다.
      await page.locator('.fun-result button', { hasText: /한 판 더/ }).click();
      await page.clock.runFor(1500);
      const toggle = page.locator('.fun-controls button[data-command="scoreboard"]');
      await openMore(page, '.fun-controls-more');
      await toggle.click();
      await page.clock.runFor(300);
      assert.equal(await page.locator('.fun-scoreboard').count(), 1, `${tag}: 더보기 turns the scoreboard on`);
      await page.keyboard.press('1');
      await page.clock.runFor(300);
      assert.equal((await page.locator('.fun-team-score').first().innerText()).trim(), '1', `${tag}: key 1 scores once the scoreboard is on`);
      await shot('scoreboard-on');
      await openMore(page, '.fun-controls-more');
      await toggle.click();
      await page.clock.runFor(300);
      assert.equal(await page.locator('.fun-scoreboard').count(), 0, `${tag}: and off again`);
      assert.deepEqual(errors, [], `${tag}: no page errors`);
    } catch (error) {
      await page.screenshot({ path: path.join(out, `signal-captain-${viewport.width}-failure.png`), fullPage: true }).catch(() => {});
      throw error;
    } finally {
      await context.close();
    }
  }
}

// 비밀 법칙 탐정(round 182): 탐정이 뒤돈 5초 동안만 법칙이 보이고, 가린 뒤에는 화면 어디에도 없습니다.
// 두 판을 끝까지 합니다(세 번 틀려 힌트 → 알려 주기, 한 번에 맞히기). 들키면 새 법칙이 나오고, 결과에는 몇 번 만에 맞혔는지만 남습니다.
async function secretLaw(browser) {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    await context.route('**/*', route => /\.supabase\.co\//.test(route.request().url()) ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : route.continue());
    const page = await context.newPage();
    await page.clock.install();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const tag = `secretLaw ${viewport.width}x${viewport.height}`;
    const shot = name => page.screenshot({ path: path.join(out, `secret-law-${viewport.width}-${name}.png`) });
    const arena = page.locator('.fun-arena');
    /** 화면에 실린 법칙 글(보이는 글과 HTML 전체에서 찾습니다). */
    const lawsOnScreen = async () => { const html = await page.content(), text = await page.evaluate(() => document.body.innerText); return LAWS.filter(l => html.includes(l.text) || text.includes(l.text)).map(l => l.text); };
    const cue = async () => (await page.locator('.fun-cue').innerText()).trim();
    const act = name => page.locator(`.sig-law [data-law-action="${name}"]`);
    const fits = async label => {
      const o = await page.evaluate(() => { const a = document.querySelector('.fun-arena'); return { x: document.documentElement.scrollWidth - innerWidth, ax: a.scrollWidth - a.clientWidth, ay: a.scrollHeight - a.clientHeight }; });
      assert.ok(o.x <= 1 && o.ax <= 1, `${tag} ${label}: no horizontal overflow`);
      if (viewport.width === 1280) assert.ok(o.ay <= 2, `${tag} ${label}: the TV screen fits without scrolling (${o.ay}px over)`);
    };
    try {
      await page.goto(`${base}/play/${LAW_ID}`, { waitUntil: 'networkidle' });
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: no law on the start screen`);
      assert.deepEqual((await shownButtons(page, '.fun-intro')).slice(-2), ['▶ 시작', '더보기'], `${tag}: only 시작 and 더보기 on the start screen`);
      const startBox = await page.locator('.fun-intro .fun-primary').boundingBox();
      assert.ok(startBox && startBox.y + startBox.height <= viewport.height + 1, `${tag}: 시작 is inside the first screen`);
      assert.doesNotMatch(await page.locator('.fun-intro').innerText(), /표현|춤|점수|팀 수/, `${tag}: the start screen calls it a detective game and asks for no teams`);
      await shot('start');
      await page.locator('.fun-intro [data-step-next]').click();
      await page.clock.runFor(1000);
      assert.equal(await arena.getAttribute('data-phase'), 'tutorial', `${tag}: tutorial started`);
      assert.equal(await page.locator('.fun-scoreboard, .fun-team-score, .fun-timer, .fun-timebar').count(), 0, `${tag}: no scoreboard and no countdown`);
      const row = await shownButtons(page, '.fun-controls');
      assert.ok(row.length <= 3 && row.at(-1) === '더보기', `${tag}: short control row (${row})`);
      await fits('tutorial');
      await shot('tutorial');
      await page.locator('.fun-controls button[data-command="next"]').click();
      await page.clock.runFor(500);
      assert.equal(await arena.getAttribute('data-phase'), 'play', `${tag}: main round`);
      // 첫 판: 돌아서기 → 5초 보기 → 가리기 → 세 번 틀려 힌트 → 알려 주기.
      assert.equal(await cue(), '탐정은 뒤돌아요', `${tag}: detectives turn first`);
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: no law before the detectives have turned`);
      await fits('turn');
      await shot('turn');
      await act('ready').click();
      await page.clock.runFor(300);
      const first = await lawsOnScreen();
      assert.equal(first.length, 1, `${tag}: one law is shown`);
      assert.equal(await cue(), '탐정은 뒤돌아요', `${tag}: "탐정은 뒤돌아요" stays big while the law is up`);
      assert.match(await page.locator('.sig-law-card').innerText(), /비밀 법칙/, `${tag}: the law card is labelled`);
      const sizes = await page.evaluate(() => ({ cue: parseFloat(getComputedStyle(document.querySelector('.fun-cue')).fontSize), law: parseFloat(getComputedStyle(document.querySelector('.sig-law-card strong')).fontSize) }));
      assert.ok(sizes.cue >= 26 && sizes.law >= 26, `${tag}: both lines are large (${sizes.cue}px, ${sizes.law}px)`);
      await fits('show');
      await shot('show');
      await page.clock.runFor(4200);
      assert.deepEqual(await lawsOnScreen(), first, `${tag}: the law stays for five seconds`);
      await page.clock.runFor(700);
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: after five seconds the law is nowhere on the page`);
      assert.equal(await cue(), '법칙을 지키며 움직여요', `${tag}: everyone moves by the law`);
      assert.equal(await page.locator('.sig-law-hint').count(), 0, `${tag}: no hint yet`);
      await fits('move');
      await shot('move');
      for (let miss = 1; miss <= 3; miss++) {
        assert.equal(await page.locator('.sig-law-hint').count(), 0, `${tag}: no hint before the third miss`);
        await act('wrong').click();
        await page.clock.runFor(300);
        assert.deepEqual(await lawsOnScreen(), [], `${tag}: a wrong guess does not show the law`);
      }
      assert.equal((await page.locator('.sig-law-hint').innerText()).replace(/^힌트\s*/, '').trim(), LAWS.find(l => l.text === first[0]).hint, `${tag}: the hint of this law after three misses`);
      assert.match(await act('wrong').innerText(), /법칙 알려 주기/, `${tag}: the next miss tells the law`);
      await fits('hint');
      await shot('hint');
      await act('wrong').click();
      await page.clock.runFor(300);
      assert.deepEqual(await lawsOnScreen(), first, `${tag}: the law is told`);
      assert.equal(await cue(), '법칙을 알려 줄게요', `${tag}: told, not solved`);
      await fits('told');
      // 둘째 판: 다른 법칙, 한 번에 맞히기.
      await act('next').click();
      await page.clock.runFor(300);
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: the next round starts hidden`);
      assert.match(await page.locator('.fun-cue-sub').innerText(), /탐정 모둠을 바꿔요/, `${tag}: the detective group changes`);
      await act('ready').click();
      await page.clock.runFor(300);
      const second = await lawsOnScreen();
      assert.ok(second.length === 1 && second[0] !== first[0], `${tag}: a different law in the second round`);
      await page.clock.runFor(5200);
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: hidden again`);
      await act('right').click();
      await page.clock.runFor(300);
      assert.equal(await cue(), '한 번 만에 맞혔어요', `${tag}: solved at the first guess`);
      await fits('answer');
      await shot('answer');
      // 셋째 판: 탐정이 화면을 봤으면 새 법칙.
      await act('next').click();
      await act('ready').click();
      await page.clock.runFor(300);
      const third = await lawsOnScreen();
      await act('caught').click();
      await page.clock.runFor(300);
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: caught hides the law at once`);
      assert.match(await page.locator('.fun-cue-sub').innerText(), /새 법칙을 뽑았어요/, `${tag}: a new law was drawn`);
      await act('ready').click();
      await page.clock.runFor(300);
      const fourth = await lawsOnScreen();
      assert.ok(fourth.length === 1 && ![...first, ...second, ...third].includes(fourth[0]), `${tag}: the new law has not been shown before`);
      // 일시정지: 멈춘 화면에는 법칙이 없습니다.
      await page.keyboard.press('p');
      await page.locator('.fun-paused').waitFor();
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: a paused screen shows no law`);
      await page.keyboard.press('p');
      await page.locator('.fun-paused').waitFor({ state: 'detached' });
      await page.clock.runFor(5200);
      assert.deepEqual(await lawsOnScreen(), [], `${tag}: hidden after the pause`);
      // 끝내기 → 결과: 판마다 몇 번 만에 맞혔는지만 남고, 스스로 한 번 기록됩니다.
      const end = page.locator('.fun-controls button[data-command="end"]');
      await openMore(page, '.fun-controls-more');
      await end.click(); await end.click();
      await page.locator('.fun-result').waitFor({ timeout: 5000 });
      await page.clock.runFor(800);
      assert.deepEqual((await page.locator('.fun-result h2').allInnerTexts()).map(t => t.trim()), ['🙋 법칙을 직접 만들어 보고 싶은 사람, 손!'], `${tag}: the result asks for hands`);
      assert.deepEqual((await page.locator('.sig-law-result li em').allInnerTexts()).map(t => t.trim()), ['법칙을 알려 줬어요', '한 번 만에 맞혔어요', '시간이 다 됐어요'], `${tag}: how many guesses, plus the round that was cut short`);
      // 맞히던 도중에 끝났으면 그 판의 법칙도 알려 줍니다(탐정이 답을 모른 채 끝나지 않게).
      assert.equal(await page.locator('.sig-law-result li[data-law-open] span').count(), 1, `${tag}: the unfinished round shows its law`);
      assert.ok((await page.locator('.sig-law-result li[data-law-open] span').innerText()).trim().length > 4, `${tag}: the unfinished law has text`);
      assert.doesNotMatch(await page.locator('.fun-result').innerText(), /점수|\d점|우승|비겼|순위/, `${tag}: no score words on the result`);
      assert.equal(await page.locator('.fun-result .fun-primary[data-step-next]').count(), 1, `${tag}: one next-step button on the result`);
      const plays = () => page.evaluate(game => (JSON.parse(localStorage.getItem('physical_class_progress_v1') || '{}').plays || []).filter(p => p.id === game).length, LAW_ID);
      await page.clock.runFor(1000);
      assert.equal(await plays(), 1, `${tag}: one recorded play`);
      assert.deepEqual(await shownButtons(page, '.fun-result'), ['👍 또 할래요', '👎 별로였어요', '🔁 한 판 더', '활동 목록으로', '더보기'], `${tag}: result buttons`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, `${tag}: no horizontal overflow on the result`);
      await shot('result');
      assert.deepEqual(errors, [], `${tag}: no page errors`);
    } catch (error) {
      await page.screenshot({ path: path.join(out, `secret-law-${viewport.width}-failure.png`), fullPage: true }).catch(() => {});
      throw error;
    } finally {
      await context.close();
    }
  }
}

// 화면 자리 약속: 나가기는 왼쪽 위, '다음'은 오른쪽 아래(그 왼쪽이 일시정지), 남은 시간 막대, 팀 모양, 차례 표시, TV 모드.
async function layoutRules(browser) {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 360, height: 640 }, { width: 844, height: 390 }]) {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    await context.route('**/*', route => /\.supabase\.co\//.test(route.request().url()) ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : route.continue());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const tag = `layoutRules ${viewport.width}x${viewport.height}`;
    try {
      await page.goto(`${base}/play/sig-memory-relay?teams=4`, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('.fun-intro .fun-primary').count(), 1, `${tag}: one primary button on the start screen`);
      assert.deepEqual((await shownButtons(page, '.fun-intro')).slice(-2), ['▶ 시작', '더보기'], `${tag}: only 시작 and 더보기 on the start screen`);
      const startBox = await page.locator('.fun-intro .fun-primary').boundingBox();
      assert.ok(startBox && startBox.y + startBox.height <= viewport.height + 1, `${tag}: 시작 is inside the first screen`);
      await page.locator('.fun-intro .fun-primary').click();
      const arena = page.locator('.fun-arena');
      assert.ok(await poll(async () => await arena.getAttribute('data-phase') === 'tutorial', 5000), `${tag}: tutorial started`);
      const measure = () => page.evaluate(() => {
        const box = sel => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
        const a = document.querySelector('.fun-arena');
        // 닫힌 '더보기' 안의 단추는 빼고, '더보기' 자체는 줄에 있는 단추로 셉니다.
        const buttons = [...document.querySelectorAll('.fun-controls button, .fun-controls summary')].filter(e => e.tagName === 'SUMMARY' || !e.closest('details:not([open])')).map(e => { const b = e.getBoundingClientRect(); return { c: e.dataset.command, l: b.left, t: b.top, r: b.right, b: b.bottom }; });
        return { exit: box('.fun-dock .fun-exit'), bar: box('.fun-timebar i'), barLevel: document.querySelector('.fun-timebar')?.dataset.level, buttons, overflow: a.scrollWidth - a.clientWidth,
          shapes: [...document.querySelectorAll('.fun-scoreboard .fun-team-shape')].map(e => e.textContent), turn: a.dataset.turn ?? null, chip: document.querySelector('.fun-turn-chip')?.textContent ?? '',
          turnCells: document.querySelectorAll('.fun-scoreboard li[data-turn]').length, timerRole: document.querySelector('.fun-timer')?.getAttribute('role'), primaries: document.querySelectorAll('.fun-body .fun-primary, .fun-controls button[data-tone="primary"]').length };
      });
      const check = async label => {
        const m = await measure();
        assert.ok(m.overflow <= 1, `${tag} ${label}: no horizontal overflow`);
        assert.ok(m.exit && m.exit.l < viewport.width / 3 && m.exit.t < 130, `${tag} ${label}: the leave button is top-left`);
        const next = m.buttons.find(b => b.c === 'next'), pause = m.buttons.find(b => b.c === 'pause');
        const maxRight = Math.max(...m.buttons.map(b => b.r)), maxBottom = Math.max(...m.buttons.map(b => b.b));
        assert.ok(next && next.r >= maxRight - 1 && next.b >= maxBottom - 1, `${tag} ${label}: 다음 is the bottom-right control`);
        assert.ok(pause && Math.abs(pause.t - next.t) <= 2 && pause.r <= next.l + 1 && next.l - pause.r <= 14, `${tag} ${label}: 일시정지 sits just left of 다음`);
        assert.ok(m.bar && m.bar.r - m.bar.l > 4 && m.barLevel, `${tag} ${label}: the time bar is drawn`);
        assert.equal(m.timerRole, 'timer', `${tag} ${label}: the time readout is a timer`);
        assert.deepEqual(m.shapes, ['●', '▲', '■', '◆'], `${tag} ${label}: each team has its shape`);
        assert.ok(m.turn !== null && /팀 차례/.test(m.chip) && m.turnCells === 1, `${tag} ${label}: the team whose turn it is is named and marked`);
        assert.ok(m.primaries <= 1, `${tag} ${label}: at most one primary button`);
      };
      await check('standard');
      // TV 모드: 켜면 설명 줄이 숨고, Esc로 꺼진다(열린 창이 없을 때).
      const tvButton = page.locator('.fun-dock .fun-tv-btn');
      await tvButton.click();
      assert.ok(await poll(async () => await page.evaluate(() => document.documentElement.dataset.tvMode) === 'on', 3000), `${tag}: TV mode turns on`);
      assert.equal(await tvButton.getAttribute('aria-pressed'), 'true', `${tag}: the TV mode button shows it is on`);
      assert.equal(await page.locator('.fun-arena .fun-hint').evaluateAll(list => list.filter(e => e.getClientRects().length).length), 0, `${tag}: TV mode hides the small hint line`);
      await check('tv mode');
      // 전체 화면은 단추를 누른 뒤 조금 늦게 켜질 수 있다. 그 사이에 Esc를 보내면 앱은 '전체 화면이면 브라우저가 끝낸다'며 넘기는데,
      // 검사가 보내는 Esc는 브라우저의 전체 화면을 끝내지 못한다. 그래서 Esc 뒤에 전체 화면이 켜져 있을 때에만 전체 화면을 끝내는 길로 한 번 더 나간다.
      const fullscreen = () => page.evaluate(() => !!document.fullscreenElement), tvOff = wait => poll(async () => await page.evaluate(() => document.documentElement.dataset.tvMode) !== 'on', wait);
      let off;
      if (await fullscreen()) { await page.evaluate(() => document.exitFullscreen()); off = await tvOff(3000); }
      else { await page.keyboard.press('Escape'); off = await tvOff(1500); if (!off && await fullscreen()) { await page.evaluate(() => document.exitFullscreen()); off = await tvOff(3000); } }
      assert.ok(off, `${tag}: Esc (or leaving fullscreen) turns TV mode off`);
      assert.equal(await arena.getAttribute('data-phase'), 'tutorial', `${tag}: leaving TV mode does not change the round`);
      // 결과: 주 버튼 하나, 팀 모양, 나가기는 그대로 왼쪽 위.
      const end = page.locator('.fun-controls button[data-command="end"]');
      await openMore(page, '.fun-controls-more');
      await end.click(); await end.click();
      await page.locator('.fun-result').waitFor({ timeout: 5000 });
      assert.equal(await page.locator('.fun-result .fun-primary').count(), 1, `${tag}: one primary button on the result screen`);
      const exitBox = await page.locator('.fun-dock .fun-exit').boundingBox();
      assert.ok(exitBox && exitBox.x < viewport.width / 3 && exitBox.y < 130, `${tag}: the leave button stays top-left on the result screen`);
      assert.deepEqual(errors, [], `${tag}: no page errors`);
    } catch (error) {
      await page.screenshot({ path: path.join(out, `layout-rules-${viewport.width}-failure.png`), fullPage: true }).catch(() => {});
      throw error;
    } finally {
      await context.close();
    }
  }
}

async function playOne(browser, run, id) {
  const context = await browser.newContext({ viewport: run.viewport, serviceWorkers: 'block' });
  // No remote backend in this test: answer Supabase calls with empty data so nothing leaves the machine.
  await context.route('**/*', route => {
    const url = route.request().url();
    if (/\.supabase\.co\//.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    return route.continue();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const phases = [];
  let worst = { x: 0, y: 0 };
  const measure = async () => { const o = await overflow(page); worst = { x: Math.max(worst.x, o.x), y: Math.max(worst.y, o.y) }; };
  try {
    await page.goto(`${base}/play/${id}`, { waitUntil: 'networkidle' });
    // Team count is inside 더보기 on the start screen ("4팀 (청팀·홍팀·황팀·녹팀)", "2팀 (…)").
    await openMore(page, '.fun-options');
    if (OPTIONAL_SCORES.has(id)) await turnScoresOn(page, `${id} ${run.name}`);
    const teamButton = page.locator('.fun-choice button', { hasText: new RegExp(`^${run.teams}팀`) });
    await teamButton.first().click();
    assert.equal(await teamButton.first().getAttribute('aria-pressed'), 'true', `${id} ${run.name}: ${run.teams} teams selected`);
    const arena = page.locator('.fun-arena');
    if (run.demo) {
      // The demo is offered inside 더보기; the first control in the teacher bar then advances demo → tutorial.
      await page.locator('.fun-options button', { hasText: /^시범 보고 시작$/ }).click();
      assert.ok(await poll(async () => await arena.getAttribute('data-phase') === 'demo', 5000), `${id} ${run.name}: demo on request`);
      await measure();
      await page.locator('.fun-controls button').first().click();
    } else {
      // The big start button goes straight to the practice round (the rules are already on the start screen).
      await page.locator('.fun-intro .fun-primary').click();
    }
    assert.ok(await poll(async () => await arena.getAttribute('data-phase') === 'tutorial', 5000), `${id} ${run.name}: tutorial started`);
    await page.waitForTimeout(300);
    await measure();
    // In the teacher bar only 다음 · 일시정지 and the game's own buttons are out; the rest waits in the closed 더보기.
    const row = await shownButtons(page, '.fun-controls');
    assert.ok(row.length <= 4 && row.at(-1) === '더보기' && !row.some(t => /모든 팀|깜짝|끝내기/.test(t)), `${id} ${run.name}: short control row (${row})`);
    // Every signature game shows a scoreboard from the tutorial on (signal captain: once it is turned on), with one column per chosen team.
    const board = page.locator('.fun-scoreboard').first();
    await board.waitFor({ timeout: 5000 });
    assert.equal(await board.getAttribute('data-teams'), String(run.teams), `${id} ${run.name}: scoreboard teams`);
    assert.equal(await board.locator('.fun-team-score').count(), run.teams, `${id} ${run.name}: one score per team`);
    // Only the game with a special move shows the combo gauge (boss raid); the others never offer it.
    assert.equal(await page.locator('.fun-combo').count() > 0, SPECIAL.has(id), `${id} ${run.name}: combo gauge only where a special exists`);
    // Keyboard pause: the play area becomes inert and focus lands on the resume button; P again resumes.
    await page.keyboard.press('p');
    await page.locator('.fun-paused').waitFor();
    assert.equal(await page.locator('.fun-body').getAttribute('inert'), '', `${id} ${run.name}: paused play area is inert`);
    assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /다시 시작/, `${id} ${run.name}: focus on resume`);
    await page.keyboard.press('p');
    await page.locator('.fun-paused').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.fun-body').getAttribute('inert'), null, `${id} ${run.name}: resumed`);
    // Give a point with the keyboard (1~4 = that team +1) to a team whose TV +1 button is on (turn games allow only
    // the team on turn); the score must go up by one. Read-only boards have no ± buttons and ignore the key.
    const scoreOf = async team => Number(await board.locator('.fun-team-score').nth(team).innerText());
    if (READ_ONLY_SCORES.has(id)) {
      assert.equal(await board.locator('.fun-plus').count(), 0, `${id} ${run.name}: read-only board has no +1 buttons`);
      const before = await scoreOf(0);
      await page.keyboard.press('1');
      // Nothing should happen here, so there is nothing to poll for: look again after a moment.
      await page.waitForTimeout(400);
      assert.equal(await scoreOf(0), before, `${id} ${run.name}: key 1 does not change a read-only board`);
    } else {
      const plus = board.locator('.fun-plus');
      // Turn games open scoring after a short "watch first" moment (memory relay shows the order first): wait for it.
      let team = -1;
      for (let wait = 0; wait < 60 && team < 0; wait++) {
        for (let t = 0; t < run.teams; t++) if (await plus.nth(t).isEnabled()) { team = t; break; }
        if (team < 0) await page.waitForTimeout(250);
      }
      assert.ok(team >= 0, `${id} ${run.name}: some team can score in the tutorial`);
      // Turn games can move on between the check above and the key press: retry on whichever team is on turn now.
      let scored = false;
      for (let attempt = 0; attempt < 3 && !scored; attempt++) {
        for (let t = 0; t < run.teams; t++) if (await plus.nth(t).isEnabled()) { team = t; break; }
        const before = await scoreOf(team);
        await page.keyboard.press(String(team + 1));
        scored = await poll(async () => await scoreOf(team) === before + 1, 2000);
      }
      assert.ok(scored, `${id} ${run.name}: key ${team + 1} gives that team +1`);
    }
    // Keyboard: Space is "next". The tutorial moves on with one press; the main game and the last round end the round
    // early, so the first press only shows "press once more" and the second press (within 3s) moves on.
    const phaseName = async () => (await page.locator('.fun-phase').first().innerText().catch(() => '')).trim();
    const waitPhase = async name => assert.ok(await poll(async () => await phaseName() === name, 5000), `${id} ${run.name}: reached ${name} (now ${await phaseName()})`);
    await waitPhase(PHASE_ORDER[0]);
    phases.push(await phaseName());
    await page.keyboard.press('Space');
    await waitPhase(PHASE_ORDER[1]);
    phases.push(await phaseName());
    await measure();
    // round 177: 본게임과 마지막 승부를 더해 5초가 안 되면 연습으로 보고 기록하지 않으므로, 5초 넘게 하고 넘어갑니다.
    await page.waitForTimeout(5500);
    await page.keyboard.press('Space');
    await page.locator('.fun-skip-hint').waitFor({ timeout: 3000 });
    assert.equal(await phaseName(), PHASE_ORDER[1], `${id} ${run.name}: one Space does not skip the main game`);
    await page.keyboard.press('Space');
    await waitPhase(PHASE_ORDER[2]);
    phases.push(await phaseName());
    await measure();
    assert.equal(await page.locator('.fun-skip-hint').count(), 0, `${id} ${run.name}: the hint clears when the phase changes`);
    await page.keyboard.press('Space');
    await page.locator('.fun-skip-hint').waitFor({ timeout: 3000 });
    assert.equal(await page.locator('.fun-result').count(), 0, `${id} ${run.name}: one Space does not end the last round`);
    await page.keyboard.press('Space');
    await page.locator('.fun-result').waitFor({ timeout: 10000 });
    assert.deepEqual(phases, PHASE_ORDER, `${id} ${run.name}: phases in order`);
    await measure();
    await page.screenshot({ path: path.join(out, `${id}-${run.name}-result.png` ) });
    // The play is stored once by itself: nothing to press and nothing asked about who took part.
    assert.equal(await page.locator('.fun-result button', { hasText: /기록하기|지켜본/ }).count(), 0, `${id} ${run.name}: no participation question for the teacher`);
    const playsOf = () => page.evaluate(game => {
      try { return (JSON.parse(localStorage.getItem('physical_class_progress_v1') || '{}').plays || []).filter(p => p.id === game).length; }
      catch { return -1; }
    }, id);
    await poll(async () => await playsOf() >= 1, 3000);
    assert.equal(await playsOf(), 1, `${id} ${run.name}: one recorded play`);
    assert.deepEqual(await shownButtons(page, '.fun-result'), ['👍 또 할래요', '👎 별로였어요', '🔁 한 판 더', '활동 목록으로', '더보기'], `${id} ${run.name}: result buttons`);
    await page.waitForTimeout(500);
    assert.equal(await playsOf(), 1, `${id} ${run.name}: still one play`);
    assert.ok(worst.x <= 1, `${id} ${run.name}: no horizontal overflow (${worst.x}px)`);
    if (run.checkVertical) assert.ok(worst.y <= 2, `${id} ${run.name}: TV fits one screen (${worst.y}px over)`);
    assert.deepEqual(errors, [], `${id} ${run.name}: no page errors`);
    return { id, run: run.name, phases, overflow: worst };
  } catch (error) {
    await page.screenshot({ path: path.join(out, `${id}-${run.name}-failure.png`), fullPage: true }).catch(() => {});
    error.message = `${id} ${run.name}: ${error.message}`;
    throw error;
  } finally {
    await context.close();
  }
}

// 세로가 짧은 TV(round 190): 1366×768·1280×720에서 보스전·표현 무대의 글이 칸 밖으로 넘쳐 시계와 겹치거나 잘리지 않습니다.
// '더 크게'를 켜도 규칙의 마지막 줄과 타이머의 큰 숫자가 화면 안에 있습니다.
async function shortTv(browser) {
  const cutText = page => page.evaluate(() => {
    const cut = [];
    for (const e of document.querySelectorAll('.fun-arena *')) {
      if (!e.checkVisibility() || e.children.length || !e.innerText?.trim()) continue;
      const a = e.getBoundingClientRect();
      if (a.width < 3) continue;
      for (let q = e.parentElement; q && !q.matches('.fun-arena'); q = q.parentElement) {
        const s = getComputedStyle(q), z = q.getBoundingClientRect();
        if ((s.overflowY !== 'visible' || s.borderTopWidth !== '0px') && (a.bottom > z.bottom + 4 || a.top < z.top - 4)) { cut.push(e.innerText.slice(0, 24)); break; }
      }
    }
    return cut;
  });
  for (const viewport of [{ width: 1366, height: 768 }, { width: 1280, height: 720 }]) for (const scale of ['normal', 'xlarge']) {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    await context.addInitScript(s => { localStorage.setItem('physical_tv_mode_v1', 'on'); localStorage.setItem('physical_text_scale_v1', s); }, scale);
    await context.route('**/*', route => /\.supabase\.co\//.test(route.request().url()) ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : route.continue());
    const page = await context.newPage(), tag = `shortTv ${viewport.width}x${viewport.height} ${scale}`;
    const bottom = selector => page.locator(selector).last().evaluate(e => e.getBoundingClientRect().bottom);
    try {
      for (const id of ['sig-boss-raid', 'sig-stage-show']) {
        await page.goto(`${base}/play/${id}`, { waitUntil: 'networkidle' });
        assert.ok(await bottom('.fun-rule-card li') <= viewport.height, `${tag} ${id}: the last rule is inside the first screen`);
        await page.locator('.fun-intro [data-step-next]').click();
        for (const phase of ['tutorial', 'main']) {
          if (phase === 'main') await page.getByRole('button', { name: /본게임 시작/ }).click();
          for (let i = 0; i < 4; i++) {
            await page.waitForTimeout(500);
            assert.deepEqual(await cutText(page), [], `${tag} ${id} ${phase}: no text is cut off`);
          }
        }
      }
      await page.goto(`${base}/tools?tool=timer`, { waitUntil: 'networkidle' });
      assert.ok(await bottom('.tools-countdown strong') <= viewport.height, `${tag}: the big timer digits are inside the first screen`);
    } finally {
      await context.close();
    }
  }
}

(async () => {
  const started = Date.now();
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined, headless: true });
  const results = [];
  try {
    if (!only) { await guideOnRequest(browser); console.log('PASS guide-on-request'); }
    if (!only) { await lessonConfirm(browser); console.log('PASS lesson-confirm'); }
    if (!only) { await controlGuards(browser); console.log('PASS control-guards'); }
    if (!only) { await layoutRules(browser); console.log('PASS layout-rules'); }
    if (!only || only.includes('short-tv')) { await shortTv(browser); console.log('PASS short-tv'); }
    if (!only || only.includes('sig-signal-captain')) { await signalCaptain(browser); console.log('PASS signal-captain'); }
    if (!only || only.includes(LAW_ID)) { await secretLaw(browser); console.log('PASS secret-law'); }
    for (const run of RUNS) for (const id of GAMES) {
      if (only && !only.includes(id)) continue;
      const r = await playOne(browser, run, id);
      results.push(r);
      console.log('PASS', r.id, r.run, r.phases.join(' → '));
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ base, results }, null, 2));
  console.log(JSON.stringify({ passed: results.length, seconds: Math.round((Date.now() - started) / 1000) }));
})().catch(error => { console.error(error); process.exit(1); });
