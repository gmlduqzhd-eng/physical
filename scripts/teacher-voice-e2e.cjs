// 우리 선생님 목소리를 실제 브라우저(가짜 마이크)에서 눌러 본다: 녹음 → 듣기 → 새로고침해도 남기 → 파일로 저장 → 지우기 → 가져오기 → 모두 지우기.
// 쓰는 법: node scripts/teacher-voice-e2e.cjs <baseUrl> [screenshotDir]   (기본 http://127.0.0.1:4173)
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '..');
const { chromium } = createRequire(path.join(repo, 'package.json'))(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.argv[2] || 'http://127.0.0.1:4173').replace(/\/$/, '');
const shots = process.argv[3];
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'teacher-voice-'));

let passed = 0; const pass = name => { passed++; console.log(`PASS ${name}`); };

/** 가짜 마이크에 넣을 소리: 1.2초마다 0.6초씩 말하듯 커졌다 작아진다. silent면 아무 소리도 없다. */
function micFile(name, silent) {
  const rate = 48000, samples = rate * 6, wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples && !silent; i++) {
    const t = (i / rate) % 1.2; if (t >= 0.6) continue;
    let v = 0; for (let k = 1; k <= 12; k++) v += Math.sin(2 * Math.PI * 170 * k * i / rate) / k;
    wav.writeInt16LE(Math.round(9000 * v * Math.abs(Math.sin(2 * Math.PI * 4 * t)) / 2), 44 + i * 2);
  }
  const file = path.join(temp, name); fs.writeFileSync(file, wav); return file;
}
const launch = (extra = []) => chromium.launch({ ...(process.env.BROWSER_CHANNEL && process.env.BROWSER_CHANNEL !== 'chromium' ? { channel: process.env.BROWSER_CHANNEL } : {}), headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=user-gesture-required', ...extra] });
async function open(browser, viewport = { width: 1280, height: 900 }, init) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  await context.addInitScript(() => {
    // 녹음이 소리로 나왔는지와 마이크를 껐는지 본다.
    window.__starts = []; window.__tracks = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) { window.__starts.push(this.buffer?.duration ?? 0); return start.apply(this, args); };
    const media = navigator.mediaDevices, ask = media?.getUserMedia?.bind(media);
    if (ask) media.getUserMedia = async options => { const stream = await ask(options); window.__tracks.push(...stream.getTracks()); return stream; };
  });
  if (init) await context.addInitScript(init);
  const page = await context.newPage(); const errors = [], sent = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if ((r.postDataBuffer()?.length ?? 0) > 1000) sent.push(`${r.method()} ${r.url()}`); });
  await page.goto(`${base}/sound-check`, { waitUntil: 'networkidle' });
  // 휴대폰에서는 녹음 칸이 접혀 있다. 제목을 눌러 편다.
  await page.waitForSelector('[data-teacher-voice]', { state: 'attached' });
  const fold = page.locator('details:has([data-teacher-voice]):not([open]) > summary'); if (await fold.count()) await fold.click();
  await page.waitForSelector('[data-teacher-voice]');
  return { context, page, errors, sent };
}
const row = id => `[data-voice-line="${id}"]`;
const count = async (page, n) => page.waitForSelector(`[data-voice-count="${n}"]`, { state: 'attached', timeout: 15000 });
const micOff = page => page.evaluate(() => window.__tracks.length > 0 && window.__tracks.every(t => t.readyState === 'ended'));
async function record(page, id, ms) {
  await page.click(`${row(id)} [data-voice-record]`);
  await page.waitForSelector(`${row(id)}[data-step="rec"]`);
  assert.match(await page.textContent(`${row(id)} [data-voice-record]`), /멈추기/);
  if (ms) { await page.waitForTimeout(ms); await page.click(`${row(id)} [data-voice-record]`); }
  await page.waitForSelector('[data-voice-note]', { timeout: 15000 });
}
const stored = page => page.evaluate(() => new Promise((done, fail) => {
  const r = indexedDB.open('physical-teacher-voice', 1); r.onerror = () => fail(r.error);
  r.onsuccess = () => { const q = r.result.transaction('clips').objectStore('clips').getAll(); q.onsuccess = () => { done(q.result.map(c => ({ id: c.id, bytes: c.wav.byteLength }))); r.result.close(); }; };
}));

(async () => {
  const browser = await launch([`--use-file-for-fake-audio-capture=${micFile('voice.wav')}`]);
  try {
    const { context, page, errors, sent } = await open(browser);
    assert.match(page.url(), /\/checks\?tab=sound/);
    await count(page, 0);

    // 녹음 → 저장 → 듣기
    await record(page, 'go', 1800);
    await count(page, 1); assert.match(await page.textContent('[data-voice-note]'), /시작!.*녹음했어요/);
    assert.ok(await micOff(page), 'the microphone is off after a take');
    const [first] = await stored(page); assert.equal(first.id, 'go');
    assert.ok(first.bytes > 44 + 48000 * 0.3 && first.bytes < 44 + 48000 * 2.4, `trimmed clip: ${first.bytes} bytes`);
    await page.evaluate(() => { window.__starts = []; });
    await page.click(`${row('go')} [data-voice-play]`); await page.waitForSelector(`${row('go')}[data-step="play"]`);
    const length = (first.bytes - 44) / 48000;
    assert.ok((await page.evaluate(() => window.__starts)).some(d => Math.abs(d - length) < 0.01), 'the recorded sound itself is played');
    await page.waitForSelector(`${row('go')}:not([data-step])`);
    pass('record a line, microphone off, replay it');

    // 멈추기를 누르지 않아도 5초에 멈춘다
    const began = Date.now(); await record(page, 'stop'); await count(page, 2);
    assert.ok(Date.now() - began < 9000 && Date.now() - began > 4500, 'stops by itself after 5 seconds');
    pass('a take stops by itself after 5 seconds');

    // 새로고침해도 남아 있다
    await page.reload({ waitUntil: 'networkidle' }); await count(page, 2);
    assert.match(await page.textContent(row('go')), /녹음했어요/);
    await page.click(`${row('go')} [data-voice-play]`); await page.waitForSelector(`${row('go')}[data-step="play"]`);
    if (shots) await page.screenshot({ path: path.join(shots, 'teacher-voice-1280.png'), fullPage: true });
    pass('recordings are still there after a reload');

    // 파일로 저장
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-voice-export]')]);
    const file = path.join(temp, 'voice.json'); await download.saveAs(file);
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual([saved.kind, saved.version, saved.clips.map(c => c.id).sort()], ['physical-teacher-voice', 1, ['go', 'stop']]);
    pass('export to one file');

    // 하나 지우고 되돌리고 다시 지우기
    await page.click(`${row('go')} [data-voice-delete]`); await count(page, 1);
    await page.click('[data-voice-undo]'); await count(page, 2);
    await page.click(`${row('go')} [data-voice-delete]`); await count(page, 1);
    assert.deepEqual((await stored(page)).map(c => c.id), ['stop']);
    pass('delete one line, undo, delete again');

    // 깨진 파일은 아무것도 바꾸지 않는다
    const input = '[data-teacher-voice] input[type=file]';
    const broken = path.join(temp, 'broken.json'); fs.writeFileSync(broken, JSON.stringify({ ...saved, clips: [saved.clips[0], { ...saved.clips[1], wav: 'AAAA' }] }));
    await page.setInputFiles(input, broken); await page.waitForSelector('[data-voice-note][data-bad]');
    assert.match(await page.textContent('[data-voice-note]'), /파일이 깨져 있어요/); await count(page, 1);
    // 있는 녹음을 바꾸기 전에 묻는다
    await page.setInputFiles(input, file); await page.waitForSelector('[data-voice-import-ok]');
    assert.match(await page.textContent('.teacher-voice-ask'), /이미 있는 1개는 파일의 녹음으로 바뀌고/); await count(page, 1);
    await page.click('[data-voice-import-ok]'); await count(page, 2);
    pass('import asks before replacing, a broken file changes nothing');

    // 스위치
    await page.click('.teacher-voice-switch'); assert.match(await page.textContent('.teacher-voice-switch'), /꺼짐/);
    await page.reload({ waitUntil: 'networkidle' }); await count(page, 2); assert.match(await page.textContent('.teacher-voice-switch'), /꺼짐/);
    await page.click('.teacher-voice-switch'); assert.match(await page.textContent('.teacher-voice-switch'), /켜짐/);
    pass('the switch is remembered');

    // 두 탭: 다른 탭에서 지우면 이 탭도 따라간다
    const other = await context.newPage(); await other.goto(`${base}/checks?tab=sound`, { waitUntil: 'networkidle' }); await count(other, 2);
    await other.click(`${row('stop')} [data-voice-delete]`); await count(other, 1); await count(page, 1);
    pass('another tab follows');
    // 모두 지우기
    await page.click('[data-voice-clear]'); await page.click('[data-voice-clear-ok]'); await count(page, 0); await count(other, 0);
    assert.deepEqual(await stored(page), []); assert.equal(await page.evaluate(() => localStorage.getItem('physical_teacher_voice_v1')), null);
    pass('clear everything');

    // 기기 정보 지우기
    await page.setInputFiles(input, file); await count(page, 2);
    await page.goto(`${base}/privacy`, { waitUntil: 'networkidle' }); page.on('dialog', d => d.accept());
    await page.click('button:has-text("기기 정보 지우기")'); await page.waitForTimeout(500);
    const left = await stored(page); assert.deepEqual(left, [], 'device clear removes the recordings');
    pass('device clear removes the recordings');
    assert.match(await page.textContent('p[role="status"]'), /지웠어요/);

    // 다른 탭이 들고 있던 녹음(되돌리기·가져오려던 파일)도 기기 정보를 지우면 사라진다: 하나뿐인 녹음을 지운 직후여도
    await other.goto(`${base}/checks?tab=sound`, { waitUntil: 'networkidle' }); await count(other, 0);
    await other.setInputFiles(input, file); await count(other, 2);
    await other.click(`${row('go')} [data-voice-delete]`); await count(other, 1); await other.click(`${row('stop')} [data-voice-delete]`); await count(other, 0);
    await other.waitForSelector('[data-voice-undo]');
    await page.click('button:has-text("기기 정보 지우기")'); await page.waitForFunction(() => /지웠어요/.test(document.querySelector('p[role="status"]').textContent));
    await other.waitForSelector('[data-voice-undo]', { state: 'detached' }); assert.deepEqual(await stored(other), []);
    await other.setInputFiles(input, file); await count(other, 2); await other.setInputFiles(input, file); await other.waitForSelector('[data-voice-import-ok]');
    await page.click('button:has-text("기기 정보 지우기")'); await count(other, 0); assert.equal(await other.locator('[data-voice-import-ok]').count(), 0);
    pass('another tab gives up the recordings it still held after a device clear');
    assert.deepEqual(errors, [], 'page errors'); assert.deepEqual(sent, [], 'nothing was uploaded');
    await context.close();

    // 화면 크기: 옆으로 넘치지 않고, 단추가 44px보다 작지 않다
    for (const [width, height, tv] of [[360, 780], [768, 1024], [1920, 1080], [1920, 1080, true]]) {
      const small = await open(browser, { width, height }, tv ? () => { localStorage.setItem('physical_tv_mode_v1', 'on'); document.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.tvMode = 'on'; }); } : undefined);
      await record(small.page, 'ready', 1500); await count(small.page, 1);
      const wide = await small.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, `${width}px overflows by ${wide}px`);
      const tiny = await small.page.$$eval('.sound-check button', all => all.map(b => ({ text: b.textContent, box: b.getBoundingClientRect() })).filter(b => b.box.height && (b.box.height < 43.5 || b.box.width < 43.5)).map(b => b.text));
      assert.deepEqual(tiny, [], `${width}px: buttons under 44px`);
      if (shots) await small.page.screenshot({ path: path.join(shots, `teacher-voice-${width}${tv ? '-tv' : ''}.png`), fullPage: true });
      assert.deepEqual(small.errors, []); await small.context.close();
    }
    pass('360, 768 and 1920 wide: no overflow, 44px buttons');

    // 키보드: 누른 단추가 사라져도 초점은 가까운 단추에 남는다
    const keys = await open(browser), focused = selector => keys.page.waitForFunction(s => document.activeElement === document.querySelector(s), selector, { timeout: 5000 });
    const press = async selector => { await keys.page.focus(selector); await keys.page.keyboard.press('Enter'); };
    const voiceInput = '[data-teacher-voice] input[type=file]', saveButton = '[data-voice-export]';
    await keys.page.setInputFiles(voiceInput, path.join(temp, 'voice.json')); await count(keys.page, 2);
    await Promise.all([keys.page.waitForEvent('download'), press(saveButton)]); await keys.page.waitForFunction(() => /파일로 저장했어요/.test(document.querySelector('[data-voice-note]')?.textContent ?? '')); await focused(saveButton);
    await press(`${row('go')} [data-voice-delete]`); await count(keys.page, 1); await focused(`${row('go')} [data-voice-record]`);
    await press('[data-voice-undo]'); await count(keys.page, 2); await focused(`${row('go')} [data-voice-record]`);
    await keys.page.setInputFiles(voiceInput, path.join(temp, 'voice.json')); await focused('[data-voice-import-ok]'); await keys.page.keyboard.press('Enter'); await focused('[data-voice-import]');
    await press('[data-voice-clear]'); await keys.page.waitForSelector('[data-voice-clear-ok]'); await keys.page.keyboard.press('Enter'); await focused('[data-voice-clear]');
    await press('[data-voice-clear]'); await press('[data-voice-clear-ok]'); await count(keys.page, 0); await focused('[data-voice-import]');
    // 꺼 둔 채 모두 지워도, 다시 넣으면 켜져 있다
    await keys.page.setInputFiles(voiceInput, path.join(temp, 'voice.json')); await count(keys.page, 2); await keys.page.click('.teacher-voice-switch'); assert.match(await keys.page.textContent('.teacher-voice-switch'), /꺼짐/);
    await press('[data-voice-clear]'); await press('[data-voice-clear-ok]'); await count(keys.page, 0); await keys.page.setInputFiles(voiceInput, path.join(temp, 'voice.json')); await count(keys.page, 2);
    assert.match(await keys.page.textContent('.teacher-voice-switch'), /켜짐/);
    // 브라우저가 저장 자리를 비웠으면 알려 준다
    await keys.page.evaluate(() => new Promise((done, fail) => { const r = indexedDB.open('physical-teacher-voice', 1); r.onsuccess = () => { const tx = r.result.transaction('clips', 'readwrite'); tx.objectStore('clips').clear(); tx.oncomplete = () => { r.result.close(); done(); }; tx.onabort = fail; }; }));
    await keys.page.reload({ waitUntil: 'networkidle' }); await keys.page.waitForSelector('[data-voice-lost]'); assert.match(await keys.page.textContent('[data-voice-lost]'), /녹음 2개가 사라졌어요/);
    if (shots) await keys.page.screenshot({ path: path.join(shots, 'teacher-voice-lost.png') });
    await press('[data-voice-lost] button'); await keys.page.waitForSelector('[data-voice-lost]', { state: 'detached' }); await focused('[data-voice-import]');
    assert.deepEqual(keys.errors, []); await keys.context.close();
    pass('keyboard focus stays, the switch comes back on, and lost recordings are reported');

    // 녹음을 지우지 못하면 지웠다고 하지 않고, 다음에 열 때 먼저 지운다
    const stuck = await open(browser);
    await stuck.page.setInputFiles(voiceInput, path.join(temp, 'voice.json')); await count(stuck.page, 2);
    await stuck.page.goto(`${base}/privacy`, { waitUntil: 'networkidle' });
    await stuck.page.evaluate(() => {
      const make = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (names, mode) { if (mode === 'readwrite') throw new DOMException('x', 'UnknownError'); return make.call(this, names, mode); };
      IDBFactory.prototype.deleteDatabase = () => { throw new DOMException('x', 'UnknownError'); };
    });
    for (let n = 0; n < 2; n++) { await stuck.page.click('button:has-text("기기 정보 지우기")'); await stuck.page.waitForFunction(() => /녹음은 아직 지우지 못했어요/.test(document.querySelector('p[role="status"]').textContent)); }
    assert.equal((await stored(stuck.page)).length, 2);
    if (shots) await stuck.page.screenshot({ path: path.join(shots, 'privacy-stuck.png'), fullPage: true });
    await stuck.page.goto(`${base}/checks?tab=sound`, { waitUntil: 'networkidle' }); await count(stuck.page, 0);
    await stuck.page.waitForFunction(() => localStorage.getItem('physical_teacher_voice_clearing_v1') === null); assert.deepEqual(await stored(stuck.page), []);
    assert.deepEqual(stuck.errors, []); await stuck.context.close();
    pass('a failed delete is told, and the recordings are gone at the next visit');

    // 한국어 목소리가 없는 기기: 놀이 화면에서 선생님 녹음을 듣고 끌 수 있다
    const foreign = await open(browser, undefined, "speechSynthesis.getVoices=()=>[{lang:'en-US',name:'English',voiceURI:'en',localService:true,default:true}];");
    await foreign.page.setInputFiles(voiceInput, path.join(temp, 'voice.json')); await count(foreign.page, 2);
    assert.match(await foreign.page.textContent('.sound-check-voice-name'), /선생님이 녹음한 말만 나와요/);
    await foreign.page.goto(`${base}/play/sig-signal-captain`, { waitUntil: 'networkidle' });
    const toggle = foreign.page.locator('.tv-voice-toggle').first();
    if (!await toggle.count()) { await foreign.page.locator('button:has-text("시작")').first().click(); }
    await toggle.waitFor(); await foreign.page.waitForFunction(() => /선생님 목소리 켜짐/.test(document.querySelector('.tv-voice-toggle').textContent));
    await foreign.page.locator('.tv-voice-more').first().click(); await foreign.page.evaluate(() => { window.__starts = []; });
    await foreign.page.click('.tv-voice-test'); await foreign.page.waitForTimeout(400); assert.ok((await foreign.page.evaluate(() => window.__starts)).length > 0, 'the recording is heard');
    if (shots) await foreign.page.screenshot({ path: path.join(shots, 'toggle-only-teacher.png') });
    await toggle.click(); assert.match(await toggle.textContent(), /선생님 목소리 꺼짐/); assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(foreign.errors, []); await foreign.context.close();
    pass('recordings can be heard and turned off where there is no Korean voice');

    // 그만두기: 화면을 떠나면 마이크를 끄고 저장하지 않는다
    const leave = await open(browser);
    await leave.page.click(`${row('go')} [data-voice-record]`); await leave.page.waitForSelector(`${row('go')}[data-step="rec"]`);
    await leave.page.click('[data-check-tab-link="display"]'); await leave.page.waitForTimeout(700);
    assert.ok(await micOff(leave.page)); assert.deepEqual(await stored(leave.page), []); assert.deepEqual(leave.errors, []); await leave.context.close();
    pass('leaving the page while recording turns the microphone off and saves nothing');

    // 안 되는 경우마다 까닭을 말하고 화면은 그대로 쓸 수 있다
    const deny = name => `navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('x','${name}'));`;
    for (const [name, script, text] of [
      ['permission denied', deny('NotAllowedError'), /마이크를 쓰지 못하게 되어 있어요/], ['no microphone', deny('NotFoundError'), /마이크를 찾지 못했어요/],
      ['no MediaRecorder', 'delete window.MediaRecorder;', /이 브라우저에서는 녹음할 수 없어요/], ['not https', "Object.defineProperty(window,'isSecureContext',{value:false});", /https로 시작하는지/],
      ['storage full', "IDBObjectStore.prototype.put=function(){throw new DOMException('x','QuotaExceededError');};", /남은 자리가 모자라/],
    ]) {
      const bad = await open(browser, undefined, script);
      await bad.page.click(`${row('go')} [data-voice-record]`);
      if (name === 'storage full') { await bad.page.waitForSelector(`${row('go')}[data-step="rec"]`); await bad.page.waitForTimeout(1500); await bad.page.click(`${row('go')} [data-voice-record]`); }
      await bad.page.waitForSelector('[data-voice-note][data-bad]'); assert.match(await bad.page.textContent('[data-voice-note]'), text, name); assert.match(await bad.page.textContent('[data-voice-note]'), /원래 목소리로 나와요/);
      assert.equal(await bad.page.isEnabled(`${row('go')} [data-voice-record]`), true); assert.deepEqual(bad.errors, [], name); await bad.context.close();
    }
    const blocked = await open(browser, undefined, "IDBFactory.prototype.open=function(){throw new DOMException('x','SecurityError');};");
    await blocked.page.waitForSelector('.teacher-voice-note[data-bad]'); assert.match(await blocked.page.textContent('.teacher-voice-note'), /이 창에서는 녹음을 저장할 수 없어요/);
    assert.equal(await blocked.page.isEnabled(`${row('go')} [data-voice-record]`), false); assert.deepEqual(blocked.errors, []); await blocked.context.close();
    pass('denied, no microphone, no recorder, not https, full and blocked storage are explained');
  } finally { await browser.close(); }

  const quiet = await launch([`--use-file-for-fake-audio-capture=${micFile('silent.wav', true)}`]);
  try {
    const { page, errors } = await open(quiet);
    await record(page, 'go', 1200); assert.match(await page.textContent('[data-voice-note]'), /말소리가 잘 들리지 않았어요/); await count(page, 0); assert.ok(await micOff(page)); assert.deepEqual(errors, []);
    pass('a silent take is refused');
  } finally { await quiet.close(); fs.rmSync(temp, { recursive: true, force: true }); }
  console.log(`${passed} scenes passed`);
})().catch(error => { console.error(error); process.exitCode = 1; });
