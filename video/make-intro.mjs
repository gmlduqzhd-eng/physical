#!/usr/bin/env node
// 1분 소개 영상. 앱을 로컬에서 띄워 실제 화면을 찍고, 하늘색 틀과 자막을 얹어 public/media 의 세 파일을 만든다.
//   node video/make-intro.mjs               # 빌드 → 녹화 → 합치기
//   node video/make-intro.mjs --no-build    # 이미 만든 video/out/dist 로
//   node video/make-intro.mjs --only=home   # 그 장면만 다시 찍고, 나머지는 앞서 찍은 것으로 합친다
// ffmpeg 자리는 FFMPEG 환경 변수로 알려 줄 수 있다. 사람 목소리도 AI 목소리도 넣지 않는다(자막과 앱의 메뉴 음악만).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..'), OUT = join(HERE, 'out'), DIST = join(OUT, 'dist'), MEDIA = join(ROOT, 'public/media');
const { chromium } = createRequire(import.meta.url)('playwright');
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg', PORT = 5200, BASE = `http://127.0.0.1:${PORT}`;
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
const W = 1920, H = 1080, FADE = 0.4, WIN = { x: 160, y: 150, w: 1600, h: 900 };
const wait = ms => new Promise(done => setTimeout(done, ms));
const run = (cmd, args, opts = {}) => { const r = spawnSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'], ...opts }); if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 6).join(' ')} … (${r.status})`); };

/** 커서를 눈으로 따라올 수 있게 천천히 옮겨 누른다. */
const glide = async (page, target, ms = 700) => {
  const box = await target.boundingBox(), to = { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 60) }, from = page.cursor ?? { x: 640, y: 420 };
  for (let i = 1; i <= 24; i++) { const k = i / 24, e = k * k * (3 - 2 * k); await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e); await wait(ms / 24); }
  page.cursor = to;
};
const tap = async (page, target, ms) => { await glide(page, target, ms); await wait(180); await target.click(); };
const button = (page, name) => page.getByRole('button', { name }).filter({ visible: true }).first();
/** 화면의 말이 바뀌는 때를 기다렸다가, 다음에 바뀌기 3초 앞까지 간다. 그래야 짧은 장면 안에 신호가 바뀌는 모습이 담긴다. */
const beforeNextCue = async (page, selector) => {
  const text = () => page.locator(selector).first().innerText().catch(() => ''), change = async () => { const now = await text(), from = Date.now(); while (await text() === now && Date.now() - from < 20_000) await wait(100); return Date.now(); };
  const first = await change(), second = await change(); await wait(Math.max(0, second - first - 3000));
};
/** 누를 것이 없는 장면에서는 커서가 글자를 가리지 않게 화면 구석으로 치운다. */
const park = page => page.mouse.move(1262, 704);
const startGame = async page => { await button(page, /시작/).click(); await wait(500); };

/**
 * 장면. 자막은 화면 위 띠에 크게 한 줄로 들어간다. ready는 찍기 전, act는 찍는 동안.
 * card가 있으면 앱 화면 대신 글 카드를 쓴다.
 */
const SCENES = [
  { id: 'title', sec: 4, card: ['땀방울 원정대', '초등 체육, 바로 시작해요'] },
  { id: 'home', sec: 6, say: '교실 TV나 컴퓨터에서 열고 ‘수업 시작’을 눌러요', path: '/', act: async page => { await wait(2600); await tap(page, page.locator('a:visible', { hasText: '수업 시작' }).first(), 1300); } },
  { id: 'today', sec: 8, say: '학년과 장소를 고르면 오늘 할 활동이 정해져요', path: '/today', act: async page => { await wait(900); await tap(page, button(page, /^5~6학년$/), 900); await wait(800); await tap(page, button(page, /^체육관/), 700); await wait(1100); await glide(page, button(page, /수업 시작/), 800); } },
  { id: 'rules', sec: 7, say: '놀이마다 규칙을 그림과 짧은 글로 보여 줘요', path: '/play/sig-signal-captain', act: async page => { await wait(4200); await tap(page, button(page, /시작/), 1000); } },
  { id: 'signal', sec: 8, say: '화면의 신호를 보고 몸으로 움직여요', path: '/play/sig-signal-captain', ready: async page => { await startGame(page); await button(page, /본게임 시작/).click(); await wait(3000); await park(page); await beforeNextCue(page, '.fun-signal'); }, act: async () => {} },
  { id: 'boss', sec: 8, say: '동작을 해낸 모둠의 점수를 누르면 보스가 물러나요', path: '/play/sig-boss-raid', ready: async page => { await startGame(page); await button(page, /본게임 시작/).click(); await wait(6000); }, act: async page => { const plus = page.locator('.fun-plus:visible'); for (const i of [0, 1, 0, 1]) { await wait(700); await tap(page, plus.nth(i), 600); } } },
  { id: 'low', sec: 7, say: '1~2학년은 그림과 소리를 따라 놀아요', path: '/play/low-animal-freeze', ready: async page => { await startGame(page); await park(page); await wait(4500); }, act: async () => {} },
  { id: 'find', sec: 7, say: '장소와 인원, 시간에 맞는 활동을 찾아요', path: '/hub', act: async page => { await wait(900); await tap(page, button(page, /교실에서/), 1000); await wait(1200); for (let i = 0; i < 24; i++) { await page.mouse.wheel(0, 12); await wait(60); } } },
  { id: 'end', sec: 6, card: ['설치하지 않고 바로 열어요', 'physical-pi.vercel.app'] },
];

const CURSOR = () => {
  const add = () => {
    if (document.getElementById('rec-cursor')) return;
    const dot = document.createElement('div'); dot.id = 'rec-cursor';
    dot.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:rgba(255,255,255,.92);border:4px solid #14233b;box-shadow:0 3px 10px rgba(0,0,0,.35);pointer-events:none;transform:translate(-100px,-100px)';
    document.documentElement.append(dot);
    addEventListener('mousemove', e => { dot.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    addEventListener('mousedown', () => { dot.animate([{ boxShadow: '0 0 0 0 rgba(42,104,214,.7)' }, { boxShadow: '0 0 0 34px rgba(42,104,214,0)' }], { duration: 450 }); }, true);
  };
  if (document.documentElement) add(); addEventListener('DOMContentLoaded', add);
};

/** 앱 화면을 받은 시각 그대로 모아 30fps 영상으로 만든다. */
async function record(browser, scene) {
  const dir = join(OUT, 'frames', scene.id); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25, serviceWorkers: 'block', reducedMotion: 'no-preference', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await context.addInitScript(CURSOR);
  await context.addInitScript(() => { localStorage.setItem('physical_theme_v1', 'light'); });
  // 녹화하는 컴퓨터에는 한국어 음성이 없어 '음성 안내 안 돼요'가 뜬다. 선생님 컴퓨터처럼 음성이 있는 것으로 둔다(소리는 찍지 않는다).
  await context.addInitScript(() => { const voice = { lang: 'ko-KR', name: 'Korean', voiceURI: 'ko', localService: true, default: true }; speechSynthesis.getVoices = () => [voice]; speechSynthesis.speak = () => {}; Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { get: () => voice, set() {} }); });
  await context.route(url => url.hostname !== '127.0.0.1', route => route.abort()); // 로컬 화면만 찍는다. 밖으로 나가는 요청은 모두 막는다.
  const page = await context.newPage();
  await page.goto(BASE + scene.path); await page.evaluate(() => document.fonts.ready); await wait(1800);
  await scene.ready?.(page);
  const cdp = await context.newCDPSession(page), frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { frames.push({ at: metadata.timestamp, data }); void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: WIN.w, maxHeight: WIN.h });
  const started = Date.now() / 1000;
  await Promise.race([scene.act(page).then(() => wait(60_000)), wait(scene.sec * 1000 + 200)]);
  await cdp.send('Page.stopScreencast').catch(() => {}); await context.close();
  const end = started + scene.sec, list = frames.filter(f => f.at < end);
  const lines = list.map((f, i) => { const name = `${String(i).padStart(4, '0')}.jpg`; writeFileSync(join(dir, name), Buffer.from(f.data, 'base64')); return `file '${name}'\nduration ${Math.max(0.001, (list[i + 1]?.at ?? end) - Math.max(f.at, started)).toFixed(4)}`; });
  writeFileSync(join(dir, 'list.txt'), `${lines.join('\n')}\nfile '${String(list.length - 1).padStart(4, '0')}.jpg'\n`);
  run(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', `scale=${WIN.w}:${WIN.h}:flags=lanczos,fps=30,format=yuv420p`, '-t', String(scene.sec), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', join(OUT, `${scene.id}-app.mp4`)]);
  console.log(`${scene.id}: 화면 ${list.length}장`);
}

/** 자막 틀(가운데 창 자리만 비운 그림)과 글 카드. 글꼴·색·물방울은 앱의 것을 쓴다. */
async function frame(browser, scene) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const fonts = readFileSync(join(ROOT, 'src/presentation/fontFaces.css'), 'utf8'), hole = `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}'><rect x='${WIN.x}' y='${WIN.y}' width='${WIN.w}' height='${WIN.h}' rx='28'/></svg>`;
  const css = `*{box-sizing:border-box;margin:0}html,body{width:${W}px;height:${H}px;overflow:hidden;background:transparent;font-family:ForestSans,HeaderPretendard,sans-serif;color:#14233b;word-break:keep-all}
  .sky{position:absolute;inset:0;background:linear-gradient(120deg,#f4f9ff 20%,#cbe8fb)}.cloud{position:absolute;border-radius:999px;background:#fff;opacity:.6}
  .say{position:absolute;left:${WIN.x}px;right:${WIN.x}px;top:0;height:${WIN.y}px;display:flex;align-items:center;gap:26px;font-size:56px;font-weight:900;letter-spacing:-.03em;white-space:nowrap}.say img{width:92px;height:92px}
  .cut{-webkit-mask:linear-gradient(#000 0 0),url("data:image/svg+xml,${encodeURIComponent(hole)}");-webkit-mask-composite:xor;mask-composite:exclude}
  .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;text-align:center}.card img{width:340px;height:340px}.card h1{font-size:128px;font-weight:900;letter-spacing:-.04em;line-height:1.2}.card p{font-size:60px;font-weight:700;color:#2a68d6}`;
  const clouds = '<i class="cloud" style="left:-90px;top:60px;width:420px;height:150px"></i><i class="cloud" style="right:-120px;bottom:40px;width:560px;height:190px"></i>';
  const html = `<!doctype html><meta charset="utf-8"><style>${fonts}${css}</style><div class="sky ${scene.card ? '' : 'cut'}">${clouds}${scene.card ? `<div class="card"><img src="/favicon.svg" alt=""><h1>${scene.card[0]}</h1><p>${scene.card[1]}</p></div>` : `<div class="say"><img src="/favicon.svg" alt=""><span>${scene.say}</span></div>`}</div>`;
  // 앱과 같은 주소에서 열어야 앱의 글꼴과 그림을 불러온다.
  await page.route('**/intro-frame', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  await page.goto(`${BASE}/intro-frame`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
  await page.screenshot({ path: join(OUT, `${scene.id}-frame.png`), omitBackground: true }); await page.close();
}

function compose(scene) {
  const png = join(OUT, `${scene.id}-frame.png`), out = join(OUT, `${scene.id}.mp4`), enc = ['-r', '30', '-t', String(scene.sec), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', out];
  if (scene.card) return run(FFMPEG, ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-i', png, ...enc]);
  run(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=white:s=${W}x${H}:r=30`, '-i', join(OUT, `${scene.id}-app.mp4`), '-loop', '1', '-framerate', '30', '-i', png, '-filter_complex', `[0][1]overlay=${WIN.x}:${WIN.y}[a];[a][2]overlay=0:0`, ...enc]);
}

mkdirSync(OUT, { recursive: true });
if (!process.argv.includes('--no-build')) run('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, env: { ...process.env, VITE_SUPABASE_URL: 'https://fixture.supabase.co', VITE_SUPABASE_ANON_KEY: 'fixture-anon' } });
const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
const browser = await chromium.launch({ args: ['--hide-scrollbars', '--mute-audio'] });
try {
  for (let i = 0; ; i++) { if (await fetch(BASE).then(r => r.ok, () => false)) break; if (i > 40) throw new Error('로컬 화면이 열리지 않았어요'); await wait(250); }
  for (const scene of SCENES) {
    if (only && !only.includes(scene.id) && existsSync(join(OUT, `${scene.id}.mp4`))) continue;
    if (!scene.card) await record(browser, scene);
    await frame(browser, scene); compose(scene);
  }
} finally { await browser.close(); server.kill(); }

// 이어 붙이기: 장면 사이를 0.4초씩 겹치고, 앱의 메뉴 음악을 낮게 깔아 끝에서 줄인다.
const total = SCENES.reduce((sum, s) => sum + s.sec, 0) - FADE * (SCENES.length - 1), inputs = SCENES.flatMap(s => ['-i', join(OUT, `${s.id}.mp4`)]), filters = [];
let last = '0:v', offset = 0;
SCENES.slice(1).forEach((s, i) => { offset += SCENES[i].sec - FADE; filters.push(`[${last}][${i + 1}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(2)}[v${i}]`); last = `v${i}`; });
filters.push(`[${SCENES.length}:a]atrim=0:${total},loudnorm=I=-21:TP=-3,afade=t=in:d=0.8,afade=t=out:st=${total - 3}:d=3[a]`);
run(FFMPEG, ['-y', '-loglevel', 'error', ...inputs, '-i', join(ROOT, 'src/assets/expedition-theme.mp3'), '-filter_complex', filters.join(';'), '-map', `[${last}]`, '-map', '[a]', '-t', String(total), '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', join(MEDIA, 'intro.mp4')]);
run(FFMPEG, ['-y', '-loglevel', 'error', '-i', join(MEDIA, 'intro.mp4'), '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '24', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-g', '150', '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', join(MEDIA, 'intro-720.mp4')]);
run(FFMPEG, ['-y', '-loglevel', 'error', '-ss', '2', '-i', join(MEDIA, 'intro.mp4'), '-frames:v', '1', '-q:v', '4', '-update', '1', join(MEDIA, 'intro-poster.jpg')]);
console.log(`길이 ${total.toFixed(1)}초`);
