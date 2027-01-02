import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// @ts-expect-error 형식 선언이 없는 작은 도우미(.mjs)다.
import { inlineScriptHashes } from './csp-report-only.mjs';

const read = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const vercel = JSON.parse(read('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const all = vercel.headers.find(rule => rule.source === '/(.*)')!.headers;
const header = (key: string) => all.find(item => item.key === key)?.value;

const parse = (csp: string) => new Map(csp.split(';').map(part => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values] as const));

test('막는 CSP를 켠다: 다른 곳의 스크립트·끼워 넣은 스크립트·바깥 연결은 막고, 수업방과 영상은 연다', () => {
  for (const key of ['Content-Security-Policy', 'Content-Security-Policy-Report-Only']) {
    const csp = header(key);
    assert.ok(csp, `${key} 헤더가 있어야 해요`);
    const directives = parse(csp!);
    assert.deepEqual(directives.get('default-src'), ["'self'"]);
    assert.deepEqual(directives.get('object-src'), ["'none'"]);
    assert.deepEqual(directives.get('base-uri'), ["'self'"]);
    assert.deepEqual(directives.get('form-action'), ["'self'"]);
    assert.deepEqual(directives.get('frame-ancestors'), ["'self'"]);
    const script = directives.get('script-src')!;
    assert.ok(script.includes("'self'"));
    assert.ok(!script.includes("'unsafe-inline'") && !script.includes('*') && !script.includes('https:') && !script.includes('data:') && !script.includes('blob:'), '스크립트는 느슨하게 열지 않아요');
    const connect = directives.get('connect-src')!;
    assert.ok(connect.includes('https://*.supabase.co') && connect.includes('wss://*.supabase.co'), '수업방 연결(Supabase)과 실시간(wss)을 허용해요');
    assert.ok(directives.get('frame-src')!.includes('https://www.youtube-nocookie.com'), '표현 활동의 영상 틀을 허용해요');
  }
});

test('unsafe-eval은 막는 CSP에만 둔다: 사파리 15·크롬 96까지는 wasm-unsafe-eval을 몰라 카메라 활동(WASM)이 막힌다', () => {
  const script = (key: string) => parse(header(key)!).get('script-src')!;
  assert.ok(script('Content-Security-Policy').includes("'unsafe-eval'") && script('Content-Security-Policy').includes("'wasm-unsafe-eval'"));
  assert.ok(!script('Content-Security-Policy-Report-Only').includes("'unsafe-eval'"), '보고만 하는 쪽은 더 엄격하게 두어, 앱이 eval을 쓰기 시작하면 콘솔에 보이게 해요');
  // 그 밖의 값은 두 헤더가 같다.
  assert.equal(header('Content-Security-Policy')!.replace(" 'unsafe-eval'", ''), header('Content-Security-Policy-Report-Only'));
});

test('index.html에 직접 적은 스크립트의 해시가 CSP에 모두 들어 있다(다르면 node scripts/csp-report-only.mjs)', () => {
  const csp = header('Content-Security-Policy-Report-Only')!;
  const hashes: string[] = inlineScriptHashes(read('index.html'));
  assert.equal(hashes.length, 3, '직접 적은 스크립트는 카카오 인앱 탈출·앱이 안 열릴 때 안내·서비스워커 등록 세 개예요');
  for (const hash of hashes) assert.ok(csp.includes(hash), `${hash}가 vercel.json에 없어요`);
  assert.equal((csp.match(/'sha256-/g) ?? []).length, hashes.length, '쓰지 않는 해시는 지워요');
});
