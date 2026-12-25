// 오래된 아이폰·아이패드(iOS 15.4~16.3)와 조금 오래된 TV 브라우저에서도 앱이 열려야 한다.
// 1) 정규식 뒤보기(lookbehind)가 하나라도 있으면 그 파일이 통째로 안 열린다 → 소스와 빌드 결과에서 막고, 바꾼 규칙이 예전과 같은 말을 만드는지 비교한다.
// 2) 앱이 시작되지 못하면 빈 화면 대신 index.html의 안내가 나온다.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import viteConfig, { absoluteImports, OLDEST_BROWSERS } from '../vite.config.ts';
// @ts-expect-error 형식 선언이 없는 작은 도우미(.mjs)다.
import { inlineScriptHashes } from './csp-report-only.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const filesIn = (dir: string, ok: RegExp): string[] => readdirSync(join(ROOT, dir), { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? filesIn(join(dir, entry.name), ok) : ok.test(entry.name) ? [join(dir, entry.name)] : []);

/** Safari 15.4가 읽지 못하는 정규식: 뒤보기 (?<= (?<! (16.4부터), 부분 옵션 (?i:…) (26부터), v 옵션(17부터). */
const TOO_NEW = [/\(\?<[=!]/, /\(\?(?:[ims]+(?:-[ims]*)?|-[ims]+):/, /[=(,:[!&|?{};\n]\s*\/(?![*/\s])(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[dgimsuy]*v[dgimsuy]*(?=\s*[.,;)\]}\n])/];
const tooNew = (code: string) => TOO_NEW.map(rule => rule.exec(code)).find(Boolean);

test('검사 규칙이 뒤보기·새 옵션은 잡고, 보통 정규식과 이름 붙인 묶음은 잡지 않는다', () => {
  for (const bad of ['a=/(?<=b)c/', "new RegExp('(?<!\\\\d)1')", 'x=/(?i:a)b/;', 'x=/[a&&b]/v;', 'f(/\\p{L}/gv)']) assert.ok(tooNew(bad), bad);
  for (const good of ['a=/(?:b)c/gu;', 'x=/(?<name>b)/.exec(y)', 'x=/(?!b)(?=c)/;', "const p='/a/v';", 'const a=1/b/v;', "href='/tv'"]) assert.equal(tooNew(good), undefined, good);
});

test('소스에 오래된 사파리가 못 읽는 정규식이 없다(하나라도 있으면 그 파일이 통째로 안 열린다)', () => {
  const files = ['index.html', ...filesIn('src', /\.(?:ts|tsx|js)$/), ...filesIn('public', /^(?!vision_).*\.(?:js|html)$/)];
  assert.ok(files.length > 300);
  const found = files.flatMap(file => { const hit = tooNew(read(file)); return hit ? [`${file}: ${hit[0].trim()}`] : []; });
  assert.deepEqual(found, [], '뒤보기 대신 앞 글자를 묶음으로 잡거나, 찾은 뒤에 앞 글자를 확인해요');
});

test('빌드 결과(dist)가 있으면 남의 코드까지 모두 확인한다', t => {
  // 이 안내가 들어가기 전에 만든 옛 빌드는 보지 않는다.
  if (!existsSync(join(ROOT, 'dist/index.html')) || !read('dist/index.html').includes('start-help')) return t.skip('빌드 결과가 없어요');
  const chunks = filesIn('dist/assets', /\.js$/);
  assert.ok(chunks.length > 50);
  const all = chunks.map(file => [file, read(file)] as const);
  assert.deepEqual(all.flatMap(([file, code]) => { const hit = TOO_NEW[0].exec(code) ?? TOO_NEW[1].exec(code); return hit ? [`${file}: ${code.slice(hit.index - 30, hit.index + 30)}`] : []; }), []);
  assert.deepEqual(all.filter(([, code]) => /\bimport\(["'`]\.\//.test(code)).map(([file]) => file), [], '나중에 받는 화면은 /assets/로 시작하는 주소로 부른다');
  assert.ok(all.some(([, code]) => /import\(`\/assets\/[^`]+`\)[^;]{0,40}__vite__mapDeps\(\[\d/.test(code)), '주소를 바꾼 뒤에도 화면마다 함께 받을 CSS 목록이 남아 있다');
});

test('빌드는 정한 브라우저까지 맞추고, 나중에 받는 화면은 페이지 주소와 상관없는 주소로 부른다', () => {
  assert.equal((viteConfig as { build: { target: unknown } }).build.target, OLDEST_BROWSERS);
  assert.ok(OLDEST_BROWSERS.includes('safari15.4') && OLDEST_BROWSERS.includes('ios15.4') && OLDEST_BROWSERS.includes('chrome94'));
  assert.equal(absoluteImports('a(()=>import(`./Hub-1a.js`),b(["assets/x.css"]));import("./c.js")', '/assets/'), 'a(()=>import(`/assets/Hub-1a.js`),b(["assets/x.css"]));import("/assets/c.js")');
  for (const same of ['import{a}from"./x.js"', 'import(e)', 'import("/assets/x.js")', 'import("../x.js")']) assert.equal(absoluteImports(same, '/assets/'), same);
});

/* ---------- 바꾼 규칙이 예전 규칙과 같은지 ---------- */

/** [파일, 지금 줄, 뒤보기로 썼던 줄]. 그 줄을 일부러 바꿨다면 여기 짝도 함께 바꾼다. */
const BEFORE: readonly (readonly [string, string, string])[] = [
  ['presentation/activityDetail.ts', String.raw`text.match(/[\s\S]*?(?:[.!?](?=\s)|$)/g)!.map(`, String.raw`text.split(/(?<=[.!?])\s+/).map(`],
  ['presentation/components/minigames/expression/expressionSay.ts', String.raw`(/^[\s\S]*?[.!?](?=\s)/.exec(base)?.[0]??base)`, String.raw`base.split(/(?<=[.!?])\s/)[0]`],
  ['presentation/components/minigames/expression/expressionKidText.ts', String.raw`(/^[\s\S]*?[.!?요다](?=\s)/.exec(step.guide)?.[0]??step.guide)`, String.raw`step.guide.split(/(?<=[.!?요다])\s/)[0]`],
  ['application/speechAnnouncer.ts', String.raw`t.replace(/\s*[×xX]\s*2(?!\d)/g,timesWord(' 두 배')).replace(/\s*[×xX]\s*3(?!\d)/g,timesWord(' 세 배'))`, String.raw`t.replace(/(?<![A-Za-z])\s*[×xX]\s*2(?!\d)/g,' 두 배').replace(/(?<![A-Za-z])\s*[×xX]\s*3(?!\d)/g,' 세 배')`],
  ['application/speechText.ts', '(\\\\d{1,2})${tail}`', '(?<!\\\\d)(?<!\\\\d[.~～\\\\-–])(?<!\\\\d\\\\s?에서\\\\s?)(\\\\d{1,2})${tail}`'],
  ['application/speechText.ts', 'NOT_COUNT_BEFORE.test(text.slice(0, at)) ? m : ', 'at < 0 ? m : '],
  ['application/speechText.ts', String.raw`/\d+\s*번(?!\s*째)/g`, String.raw`/(?<!\d)\d{1,2}\s*번(?!\s*째)/g`],
  ['application/speechText.ts', String.raw`/([가-힣]기)\s+(\d{1,2})\s*번`, String.raw`/([가-힣]기)\s+(?<!\d)(?<!\d[.~～\-–])(?<!\d\s?에서\s?)(\d{1,2})\s*번`],
  ['application/speechText.ts', String.raw`text.match(/[\s\S]*?(?:[.!?](?=\s)|$)/g)!.map(`, String.raw`text.split(/(?<=[.!?])(?=\s)/).map(`],
  ['domain/phonePlaySpeech.ts', String.raw`/(^|\D)([1-5])번(?=[ 하]*하면)/`, String.raw`/()(?<!\d)([1-5])번(?=[ 하]*하면)/`],
  ['domain/quickPicks.ts', '(?:^|[^강])강?술래', '(?<!강강)술래'],
  ['domain/expeditionSpeech.ts', String.raw`[/^(?![\s\S]*제자리\s한 걸음$)([\s\S]*?)(?:\s|^)한 걸음$/,'$1 한 걸음 가요']`, String.raw`[/(?<!제자리)(?:\s|^)한 걸음$/,' 한 걸음 가요']`],
  ['domain/expeditionSpeech.ts', String.raw`clean.match(/[\s\S]*?(?:[.!?](?=\s)|$)/g)!.map(s=>s.trim()).map(`, String.raw`clean.split(/(?<=[.!?])\s+/).map(`],
  ['domain/expeditionSpeech.ts', String.raw`/^[\s\S]*?[.!?](?=\s)/.exec(base)?.[0]??base;`, String.raw`base.split(/(?<=[.!?])\s/)[0];`],
  ['domain/expeditionRules.ts', String.raw`(/^[\s\S]*?[.!?](?=\s)/.exec(body)?.[0]??body)`, String.raw`body.split(/(?<=[.!?])\s/)[0]`],
];

type Speak = Record<string, (text: string) => unknown>;
/** 한 소스 폴더에서, 글 하나를 받아 말·문장을 만드는 함수들을 불러온다. */
async function speakers(src: string): Promise<Speak> {
  const load = (path: string) => import(pathToFileURL(join(src, path)).href);
  const [say, tv, trip, rules, kid, dance, phone, picks, detail, games] = await Promise.all(['application/speechText.ts', 'application/speechAnnouncer.ts', 'domain/expeditionSpeech.ts', 'domain/expeditionRules.ts', 'presentation/components/minigames/expression/expressionKidText.ts', 'presentation/components/minigames/expression/expressionSay.ts', 'domain/phonePlaySpeech.ts', 'domain/quickPicks.ts', 'presentation/activityDetail.ts', 'domain/gamesData.ts'].map(load));
  return {
    수읽기: t => say.nativeCounts(t),
    TV신호: t => tv.speechText(t, 4000),
    원정줄: t => trip.spokenLine(t),
    원정제목: t => rules.stepHeadline(t),
    원정말: t => trip.expeditionSay('없는원정', { title: '제목이에요', instruction: t }, true),
    표현한줄: t => kid.stepCue({ guide: t, title: '제목' }),
    표현말: t => dance.expressionSay('없는활동', 0, { cue: t, guide: t, title: '제목' }, true),
    폰규칙: t => phone.phoneRuleSpeech({ id: '없는놀이', name: '놀이', rule3: [t, t, t] }, { all: true }),
    추운날: t => picks.fitsSituation({ ...games.GAMES[0], type: '없는활동', name: t.slice(0, 60), subCategory: '가' }, 'cold'),
    상세: t => detail.activityDetail({ ...games.GAMES[0], type: '없는활동', desc: t, rules: t, safety: [t], equipment: [t] }),
  };
}

/** 앱의 자료(domain·표현 활동)에 있는 모든 한글 글. */
async function appTexts(): Promise<Set<string>> {
  const texts = new Set<string>(), seen = new Set<unknown>();
  const walk = (value: unknown, depth: number) => {
    if (typeof value === 'string') { if (/[가-힣]/.test(value)) texts.add(value); return; }
    if (!value || typeof value !== 'object' || seen.has(value) || depth > 12) return;
    seen.add(value);
    for (const item of value instanceof Map ? [...value].flat() : Symbol.iterator in value ? [...value as Iterable<unknown>] : Object.values(value)) walk(item, depth + 1);
  };
  const expression = 'src/presentation/components/minigames/expression';
  for (const file of [...filesIn('src/domain', /\.ts$/), ...['expressionGamesData', 'expressionKidText', 'expressionClarity', 'expressionSay'].map(name => join(expression, `${name}.ts`))])
    walk({ ...await import(pathToFileURL(join(ROOT, file)).href) }, 0);
  return texts;
}
/** 규칙이 갈리는 자리를 일부러 붙인 글(늘 같은 차례로 만든다). */
function edgeTexts(count: number): string[] {
  const bits = ['1', '2', '3', '5', '10', '12', '100', '×', 'x', 'X', ' ', '  ', '\n', '\t', '번', '번째', '번 째', '명', '개', '개월', '바퀴', '에서', '~', '～', '-', '–', '.', '!', '?', ',', '강강', '강', '술래', '제자리', '한 걸음', '하면', '하 면', '뛰어요', '하기', '씩', '더', 'a', 'Max', '요', '다', '·', ': ', '앉기', '뛰기', '(', ')', '+', '까지', '예요', '🎉', '가', '\u00a0'];
  let seed = 173;
  const next = (n: number) => { seed = Math.imul(seed ^ seed >>> 15, seed | 1) + 0x6D2B79F5 | 0; return (seed >>> 3) % n; };
  return Array.from({ length: count }, () => Array.from({ length: 1 + next(8) }, () => bits[next(bits.length)]).join(''));
}
const CASES = ['', ' ', '강강술래', '강 술래', '강강 술래', '강강강술래', '얼음 술래', 'Max 3회', 'max x2', 'a ×2', '점수×2', '×3', '×23', '3~5명이 모여요', '3에서 5명', '1.5바퀴', '10명', '100명', '1명', '제자리 한 걸음', '앞으로 한 걸음', '한 걸음', '1번 걷기 · 2번 팔 펴기', '팔 벌려 높이 뛰기 5번!', '3번 하면 끝', '13번 하면 끝', '100번 뛰고 2번 뛰어요', '멈춰요. 앉아요! 끝?', '끝.  다음', '.\n가', '요 요 요'];

test('뒤보기를 없앤 규칙이 앱의 모든 글과 가장자리 글에서 예전과 똑같은 말을 만든다', async t => {
  const memory = new Map<string, string>();
  const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); }, removeItem: (k: string) => { memory.delete(k); } };
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: storage, configurable: true });
  const dir = mkdtempSync(join(tmpdir(), 'r173-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // 지금 소스를 베낀 뒤 바꾼 줄만 예전으로 되돌려, 같은 글을 두 소스에 넣어 본다.
  cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: path => !/\.\w+$/.test(path) || /\.(?:ts|tsx|json)$/.test(path) });
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), 'junction');
  for (const [file, now, before] of BEFORE) {
    const path = join(dir, 'src', file), code = readFileSync(path, 'utf8');
    assert.equal(code.split(now).length, 2, `${file}: 비교할 줄이 한 번 있어야 해요 — ${now}`);
    writeFileSync(path, code.replace(now, () => before));
  }
  const [before, now] = [await speakers(join(dir, 'src')), await speakers(join(ROOT, 'src'))];
  const real = await appTexts();
  assert.ok(real.size > 5000, `앱의 글이 너무 적어요: ${real.size}`);
  const texts = [...new Set([...CASES, ...real, ...edgeTexts(8000)])];
  for (const name of Object.keys(now)) {
    let changed = 0;
    for (const text of texts) {
      const [a, b] = [JSON.stringify(before[name](text)), JSON.stringify(now[name](text))];
      if (a !== b) assert.fail(`${name}(${JSON.stringify(text)}): 예전 ${a} / 지금 ${b}`);
      if (a !== JSON.stringify(text)) changed++;
    }
    assert.ok(changed > 100, `${name}: 규칙이 실제로 일한 글이 있어야 비교가 뜻이 있어요(${changed})`);
  }
});

/* ---------- 앱이 시작되지 못했을 때의 안내 ---------- */

const html = read('index.html');
const helpScript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(found => found[1]).find(code => code.includes('start-help'))!;

interface FakeNode { tagName: string; type?: string; id?: string; src?: string; text: string; css: string; role?: string; children: FakeNode[]; parentNode: FakeNode | null; firstChild: FakeNode | undefined; onclick?: () => void }
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1', TV = 'Mozilla/5.0 (Linux; Android 11; TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.141 Safari/537.36';
/** 안내 스크립트가 쓰는 만큼만 흉내 낸 페이지. */
function fakePage({ hasOwn = true, noModule = true, width = 390, dark = false, saved = null as string | null, agent = SAFARI } = {}) {
  const make = (tag: string): FakeNode => {
    const node = { tagName: tag.toUpperCase(), text: '', css: '', children: [] as FakeNode[], parentNode: null as FakeNode | null, get firstChild() { return this.children[0]; } } as FakeNode & Record<string, unknown>;
    node.style = { set cssText(value: string) { node.css = value; } };
    node.setAttribute = (name: string, value: string) => { node[name] = value; };
    node.appendChild = (child: FakeNode) => { child.parentNode = node; node.children.push(child); if (node === root) observers.forEach(run => run()); return child; };
    node.removeChild = (child: FakeNode) => { node.children = node.children.filter(item => item !== child); child.parentNode = null; };
    if (noModule && tag === 'script') node.noModule = false;
    return node;
  };
  const observers: (() => void)[] = [], root = make('div'), body = make('body'), timers: { run: () => void; ms: number }[] = [];
  const on: Record<string, ((event: unknown) => void)[]> = {};
  const listen = (type: string, run: (event: unknown) => void) => { (on[type] ??= []).push(run); };
  let parsed = false, reloads = 0;
  const document = { createElement: make, createTextNode: (text: string) => ({ ...make('#text'), text }), getElementById: (id: string) => id === 'root' && parsed ? root : null, body, addEventListener: listen };
  const context: Record<string, unknown> = {
    document, addEventListener: listen, innerWidth: width, navigator: { userAgent: agent }, location: { protocol: 'https:', host: 'x', reload: () => { reloads++; } }, setTimeout: (run: () => void, ms: number) => { timers.push({ run, ms }); },
    localStorage: { getItem: () => saved }, matchMedia: () => ({ matches: dark }),
    MutationObserver: class { run: () => void; constructor(run: () => void) { this.run = run; } observe() { observers.push(this.run); } disconnect() { observers.splice(observers.indexOf(this.run), 1); } },
  };
  context.window = context;
  vm.createContext(context);
  if (!hasOwn) vm.runInContext('delete Object.hasOwn', context);
  vm.runInContext(helpScript, context);
  const textOf = (node: FakeNode): string => node.text + node.children.map(textOf).join('\n');
  const box = () => body.children.find(node => node.id === 'start-help');
  const fire = (type: string, event: unknown = {}) => (on[type] ?? []).forEach(run => run(event));
  return {
    box, timers, fire, root, reloads: () => reloads, text: () => box() ? textOf(box()!) : null,
    parse() { parsed = true; fire('DOMContentLoaded'); },
    start() { (root as unknown as { appendChild: (node: FakeNode) => void }).appendChild(make('div')); },
    button: () => { const find = (node: FakeNode): FakeNode | undefined => node.tagName === 'BUTTON' ? node : node.children.map(find).find(Boolean); return find(box()!)!; },
    script: (src: string) => fire('error', { target: { tagName: 'SCRIPT', src } }),
    crash: (message: string, filename = 'https://x/assets/index-a.js') => fire('error', { target: context, filename, message }),
  };
}
const OLD = /오래돼서 열 수 없어요/, FAIL = /앱을 열지 못했어요/, SLOW = /여는 데 시간이 걸려요/;

test('안내 스크립트는 옛 문법(ES5)만 쓰고, CSP 해시가 vercel.json에 있다', () => {
  const code = helpScript.replace(/\/\/.*$/gm, '');
  for (const modern of [/=>/, /`/, /\b(?:let|const|class|async|await)\b/, /\?\.|\?\?/, /\.\.\./, /\.(?:remove|append|closest|includes|startsWith)\(/, /\binset\b/]) assert.doesNotMatch(code, modern);
  assert.equal(html.indexOf(helpScript) < html.indexOf('type="module"'), true, '앱 파일보다 먼저 듣고 있어야 한다');
  const csp = read('vercel.json');
  for (const hash of inlineScriptHashes(html) as string[]) assert.ok(csp.includes(hash), `${hash}가 vercel.json에 없어요(node scripts/csp-report-only.mjs)`);
});

test('오래된 브라우저: 문법 오류·기능 없음·모듈 모름이면 바로 무엇을 할지 알려 준다', () => {
  const syntax = fakePage(); syntax.parse(); syntax.crash("Uncaught SyntaxError: Unexpected token '{'");
  assert.match(syntax.text()!, OLD);
  for (const what of ['설정 → 일반 → 소프트웨어 업데이트', '크롬(Chrome)', '엣지(Edge)', '노트북을 TV에 연결', '다시 열기']) assert.ok(syntax.text()!.includes(what), what);
  const tv = fakePage({ hasOwn: false, agent: TV, width: 1920 }); tv.parse(); tv.crash("Uncaught SyntaxError: Unexpected token '||='"); assert.match(tv.text()!, OLD);
  const reject = fakePage({ hasOwn: false }); reject.parse(); reject.fire('unhandledrejection', { reason: new SyntaxError('Unexpected token') }); assert.match(reject.text()!, OLD);
  const none = fakePage({ hasOwn: false, noModule: false }); none.parse(); assert.match(none.text()!, OLD);
  // 페이지를 다 읽기 전에 난 오류도 잊지 않는다.
  const early = fakePage(); early.script('https://x/assets/index-a.js'); assert.equal(early.box(), undefined); early.parse(); assert.match(early.text()!, FAIL);
});

test('파일을 못 받으면 기기 탓을 하지 않고, 다시 열기를 누르면 새로 연다', () => {
  const page = fakePage(); page.parse(); page.script('https://x/assets/index-a.js');
  assert.match(page.text()!, FAIL); assert.doesNotMatch(page.text()!, OLD);
  assert.equal(page.box()!.role, 'alert');
  assert.equal(page.button().text + page.button().children.map(child => child.text).join(''), '다시 열기');
  assert.ok(Number(/min-height:(\d+)px/.exec(page.button().css)![1]) >= 44);
  page.button().onclick!(); assert.equal(page.reloads(), 1);
  const saved = fakePage(); saved.parse(); saved.crash("Uncaught SyntaxError: Unexpected end of JSON input"); assert.match(saved.text()!, FAIL, '저장된 자료가 깨진 것은 오래된 기기가 아니다');
});

test('오래된 TV라도 파일을 못 받은 것뿐이면 오래돼서 못 연다고 하지 않고, 인터넷을 먼저 말한다', () => {
  const tv = fakePage({ hasOwn: false, agent: TV, width: 1920 }); tv.parse();
  // 글을 읽지 못한 것이 아닌 오류는 앱이 열리는 중에도 날 수 있어 아무 말도 하지 않는다.
  tv.fire('unhandledrejection', { reason: new TypeError('Failed to fetch') }); tv.fire('unhandledrejection', { reason: 'SyntaxError: Unexpected end of JSON input' }); assert.equal(tv.box(), undefined);
  tv.script('https://x/assets/react-dom-a.js');
  assert.match(tv.text()!, FAIL); assert.match(tv.text()!, /인터넷 연결을 확인하고 '다시 열기'/); assert.doesNotMatch(tv.text()!, OLD); assert.doesNotMatch(tv.text()!, /아이폰/);
  // 옛 사파리는 문법 오류도 script 태그의 오류로만 알려 둘을 가를 수 없다. 인터넷을 먼저, 그래도 안 되면 업데이트를 말한다.
  const safari = fakePage({ hasOwn: false }); safari.parse(); assert.equal(safari.box(), undefined, '오류가 나기 전에는 기다린다'); safari.script('https://x/assets/index-a.js');
  const said = safari.text()!; assert.match(said, FAIL); assert.doesNotMatch(said, OLD);
  assert.ok(said.indexOf('인터넷 연결을 확인') > 0 && said.indexOf('인터넷 연결을 확인') < said.indexOf('설정 → 일반 → 소프트웨어 업데이트'), said);
  // 새 사파리는 업데이트할 일이 없으니 보통 안내를 보여 준다.
  const now = fakePage(); now.parse(); now.script('https://x/assets/index-a.js'); assert.doesNotMatch(now.text()!, /아이폰/);
});

test('느린 와이파이에서는 30초가 지나야 부드럽게 알리고, 앱이 열리면 사라진다', () => {
  const page = fakePage(); page.parse();
  assert.equal(page.box(), undefined); assert.equal(page.timers.length, 1); assert.ok(page.timers[0].ms >= 25_000);
  page.timers[0].run(); assert.match(page.text()!, SLOW); assert.doesNotMatch(page.text()!, OLD);
  page.script('https://x/assets/index-a.js'); assert.match(page.text()!, FAIL, '기다리다 오류가 나면 오류 안내로 바꾼다');
  page.start(); assert.equal(page.box(), undefined);
  const fail = fakePage(); fail.parse(); fail.script('https://x/assets/index-a.js'); fail.timers[0].run(); assert.match(fail.text()!, FAIL, '오류 안내를 시간 안내로 덮지 않는다');
  const oldButSlow = fakePage({ hasOwn: false }); oldButSlow.parse(); oldButSlow.timers[0].run(); assert.match(oldButSlow.text()!, SLOW, '오류가 없으면 오래된 기기라도 못 연다고 하지 않는다');
});

test('앱이 열렸거나 다른 곳에서 난 오류에는 안내가 나오지 않는다', () => {
  const open = fakePage({ hasOwn: false }); open.parse(); open.start();
  open.crash('Uncaught SyntaxError: x'); open.script('https://x/assets/Hub-a.js'); open.fire('unhandledrejection'); open.timers[0].run();
  assert.equal(open.box(), undefined);
  const other = fakePage(); other.parse();
  other.crash('Uncaught Error', 'chrome-extension://a/b.js'); other.script('https://www.youtube.com/iframe_api'); other.fire('error', { target: { tagName: 'IMG', src: 'https://x/assets/a.webp' } }); other.fire('unhandledrejection');
  // 주소에 /assets/·/src/가 들어 있어도 이 사이트의 파일이 아니면 앱과 상관없다.
  for (const url of ['chrome-extension://a/assets/b.js', 'https://other/assets/b.js', 'https://x.other/assets/b.js', 'http://x:81/src/b.js', 'https://other/?https://x/assets/b.js']) { other.script(url); other.crash('Uncaught SyntaxError: x', url); }
  assert.equal(other.box(), undefined);
  other.script('https://x/src/main.tsx'); assert.match(other.text()!, FAIL);
});

test('직접 고른 밝기를 먼저, 없으면 기기 밝기를 따르고 TV에서는 크게 보인다', () => {
  const css = (options: Parameters<typeof fakePage>[0]) => { const page = fakePage(options); page.parse(); page.script('https://x/assets/index-a.js'); return page; };
  assert.match(css({ dark: true }).box()!.css, /#171819/);
  assert.match(css({ dark: true, saved: 'light' }).box()!.css, /#faf8f2/);
  assert.match(css({ saved: 'dark' }).box()!.css, /#171819/);
  const size = (width: number) => { const sizes: number[] = []; const visit = (node: FakeNode) => { const found = /font-size:(\d+)px/.exec(node.css); if (found) sizes.push(Number(found[1])); node.children.forEach(visit); }; visit(css({ width }).box()!); return Math.min(...sizes); };
  assert.ok(size(390) >= 18); assert.ok(size(1920) >= 28);
});

test('조금 오래된 브라우저에 없는 기능은 앱이 켜질 때 채운다', () => {
  const lines = read('src/main.tsx').split('\n').filter(line => / \?\?= |^if \(!Array\.prototype\.at\)/.test(line)).map(line => line.replace('this: unknown[], index: number', 'index'));
  assert.equal(lines.length, 4);
  const context = vm.createContext({ AbortSignal: {}, AbortController, setTimeout: (run: () => void) => run() });
  vm.runInContext('delete Object.hasOwn;delete globalThis.structuredClone;delete Array.prototype.at', context);
  const out = vm.runInContext(`${lines.join('\n')}\nconst a={b:[1,{c:2}]},d=structuredClone(a);d.b[1].c=3;JSON.stringify([a,d,Object.hasOwn(a,'b'),Object.hasOwn(a,'toString'),AbortSignal.timeout(5).aborted,[1,2].at(-1),[1,2].at(0),[].at(-1)===undefined,(()=>{const seen=[];for(const key in [7])seen.push(key);return seen})()])`, context);
  assert.equal(out, '[{"b":[1,{"c":2}]},{"b":[1,{"c":3}]},true,false,true,2,1,true,["0"]]');
});
