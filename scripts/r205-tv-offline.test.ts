import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { HEAVY_PARTS, PLAY_PARTS, PRECACHE_DATA } from '../vite.config';
import { MAX_PARTICIPATION_HASH_LENGTH, participationCuesSchema, participationLink, readParticipationCues } from '../src/domain/participationCues';
import { parseParticipationCues } from '../src/domain/participationCuesRead';
import { wantsActivities } from '../src/application/offlineReady';

const read = (path: string) => readFileSync(path, 'utf8');

test('참여 안내 읽기: 가벼운 읽기가 준비실에서 만들 때의 형식과 똑같이 받고 똑같이 거절한다', () => {
  const good = { activityId: 'low-story-rain', mission: '비 소리에 맞춰요', roles: ' 기록 한 명 ', waiting: '응원해요' };
  const cases: unknown[] = [good, { ...good, mission: '' }, { ...good, mission: '   ' }, { ...good, mission: '가\n나' }, { ...good, mission: '\n가' }, { ...good, mission: '가'.repeat(100) }, { ...good, mission: '가'.repeat(101) },
    { ...good, mission: ` ${'가'.repeat(100)} ` }, { ...good, activityId: '' }, { ...good, activityId: 'a'.repeat(101) }, { ...good, activityId: 3 }, { ...good, extra: 1 }, { ...good, roles: undefined }, { activityId: 'x' }, null, [], [good], 'x', 1];
  for (const value of cases) {
    const made = participationCuesSchema.safeParse(value);
    assert.deepEqual(parseParticipationCues(value), made.success ? made.data : null, JSON.stringify(value));
  }
  const longest = { activityId: 'a', mission: '가'.repeat(100), roles: '나'.repeat(100), waiting: '다'.repeat(100) }, hash = new URL(participationLink('https://x.test', longest)).hash;
  assert.ok(hash.length <= MAX_PARTICIPATION_HASH_LENGTH); assert.deepEqual(readParticipationCues(hash, 'a'), longest); assert.equal(readParticipationCues(hash, 'b'), null);
});

test('활동 화면은 검사 도구(zod)와 수업방 연결 파일을 처음에 받지 않는다', () => {
  assert.match(read('src/presentation/GamePlayPage.tsx'), /participationCuesRead'/);
  assert.doesNotMatch(read('src/domain/participationCuesRead.ts'), /^import/m);
  for (const hook of ['useClassroomActivityStatus', 'useGuidedSubmission', 'useSyncQueue']) assert.doesNotMatch(read(`src/application/${hook}.ts`), /^import (?!type)[^\n]*data\/(?:supabase|scoreRepository)/m, hook);
  assert.match(read('src/application/serverLink.ts'), /retryableLoad\(\(\)=>import\('\.\.\/data\/supabase'\)/);
  // 수업방이면 점수를 보내기 전에 미리 받아 두고, 못 받았으면 보낼 때마다 새로 받는다.
  assert.match(read('src/application/useSyncQueue.ts'), /if \(enabled\) void repository\.load\(\)/);
  assert.match(read('src/application/useSyncQueue.ts'), /repository\.prepareRetry\(\), await repository\.load\(\)/);
});

test('불러오는 동안에는 기기에 있는 글꼴을 쓴다(큰 글꼴 파일이 화면 파일과 다투지 않게)', () => {
  assert.match(read('src/presentation/Readability.css'), /:is\(\.loading-text,\.skip-link\)\{font-family:system-ui/);
  assert.match(read('src/App.tsx'), /loading-text/); assert.match(read('src/presentation/components/minigames/lazyActivities.tsx'), /activity-loading loading-text/);
});

test('활동 미리 받기: 놀이 화면은 모두 넣고, 카메라·QR처럼 크고 인터넷이 필요한 부품은 뺀다', () => {
  for (const name of ['CoursesPage', 'flagship/FlagshipActivity', 'components/low/LowPlayAny', 'components/course/CoursePlay', 'components/think/ThinkPlay', 'components/solo/SoloPlay', 'components/minigames/StretchTimer', 'components/minigames/common/PhonePlay', 'ClassScreenPage', 'LowHomeCards']) assert.ok(PLAY_PARTS.test(`/r/src/presentation/${name}.tsx`), name);
  for (const name of ['AdminControlPanel', 'Manual', 'ScoreBoard', 'GameHub']) assert.ok(!PLAY_PARTS.test(`/r/src/presentation/${name}.tsx`), name);
  for (const name of ['CameraQrPanel', 'PoseControls']) assert.ok(HEAVY_PARTS.test(`/r/src/presentation/components/${name}.tsx`), name);
  for (const path of ['/today', '/hub', '/hub/low', '/hub/courses', '/week', '/solo']) assert.ok(wantsActivities(path), path);
  // 학생이 수업방에 들어오는 화면과 놀이 화면에서는 저절로 받지 않는다.
  for (const path of ['/', '/lobby', '/join', '/play/low-story-rain', '/solo/play/solo-sound-explore', '/hub/extras', '/mission']) assert.ok(!wantsActivities(path), path);
  const today = read('src/presentation/TodayLesson.tsx');
  assert.equal(today.match(/<ActivitiesOffline\/>/g)!.length, 1);
});

test('활동 미리 받기: 부르면 활동만 받고, 새로 배포되면 새 활동 화면도 받는다', async () => {
  const origin = 'https://physical.test', key = (v: string | { url: string }) => new URL(typeof v === 'string' ? v : v.url, origin).href;
  const store = new Map<string, Response>(), fetched: string[] = [];
  const cache = {
    async put(k: string | { url: string }, v: Response) { store.set(key(k), v.clone()); }, async match(k: string | { url: string }) { return store.get(key(k))?.clone(); },
    async keys() { return [...store.keys()].map(url => ({ url })); }, async delete(k: string | { url: string }) { return store.delete(key(k)); },
  };
  const lists: Record<string, string[]> = { '/sw-precache.json': [], '/sw-plays.json': ['/assets/play-1.js', '/assets/play-1.css'], '/sw-all.json': ['/assets/play-1.js', '/assets/print-1.js'] };
  let broken = 'play-1.css';
  const network = async (r: string | { url: string }) => {
    const url = key(r), path = new URL(url).pathname; fetched.push(path);
    if (path === '/') return new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } });
    if (lists[path]) return new Response(JSON.stringify(lists[path]), { headers: { 'Content-Type': 'application/json' } });
    return broken && path.endsWith(broken) ? new Response('', { status: 404 }) : new Response('bytes', { headers: { 'Content-Type': 'text/javascript' } });
  };
  const listeners: Record<string, (event: unknown) => void> = {};
  vm.runInNewContext(read('public/sw.js'), {
    self: { location: { origin }, addEventListener(n: string, h: (e: unknown) => void) { listeners[n] = h; }, async skipWaiting() {}, clients: { async claim() {} } },
    fetch: network, caches: { async open() { return cache; }, async keys() { return ['physical-v3']; }, async delete() { return true; } }, URL, Response, Promise, Set, JSON, Date,
  });
  const run = async (name: string) => { let task: Promise<unknown> | undefined; listeners[name]({ waitUntil(p: Promise<unknown>) { task = p; } }); await task; };
  const ask = async () => {
    const replies: { type: string; total?: number; failed?: number }[] = []; let task: Promise<unknown> | undefined;
    listeners.message({ data: { type: 'cache-plays' }, ports: [{ postMessage: (m: never) => replies.push(JSON.parse(JSON.stringify(m))) }], waitUntil(p: Promise<unknown>) { task = p; } });
    await task; return replies.at(-1);
  };
  await run('install'); await run('activate');
  assert.ok(!fetched.includes('/sw-plays.json'), '부르기 전에는 받지 않는다');
  assert.deepEqual(await ask(), { type: 'cache-plays-done', total: 2, failed: 1 });
  assert.ok(!store.has(origin + '/__sw-offline-plays'), '다 못 받았으면 준비됐다고 적지 않는다');
  broken = '';
  assert.deepEqual(await ask(), { type: 'cache-plays-done', total: 2, failed: 0 });
  assert.ok(store.has(origin + '/__sw-offline-plays') && !store.has(origin + '/__sw-offline-all'));
  assert.ok(!store.has(origin + '/assets/print-1.js'), '모든 화면 받기는 선생님이 눌렀을 때만');
  const mark = async () => JSON.parse(await store.get(origin + '/__sw-offline-plays')!.clone().text());
  assert.deepEqual(await mark(), ['/assets/play-1.js', '/assets/play-1.css'], '무엇을 받아 두었는지 적는다');
  lists['/sw-plays.json'] = ['/assets/play-2.js']; lists['/sw-all.json'] = ['/assets/play-2.js', '/assets/print-1.js'];
  await run('install'); await run('activate');
  assert.ok(store.has(origin + '/assets/play-2.js') && !store.has(origin + '/assets/play-1.js'));
  assert.deepEqual(await mark(), ['/assets/play-2.js']);
});

test('활동 미리 받기: 새 버전이 설치되는 사이에 예전 서비스워커가 받아 둔 새 활동 파일은 지우지 않는다', async () => {
  const origin = 'https://physical.test', key = (v: string | { url: string }) => new URL(typeof v === 'string' ? v : v.url, origin).href;
  const store = new Map<string, Response>([[origin + '/assets/old.js', new Response('old')]]);
  const cache = {
    async put(k: string | { url: string }, v: Response) { store.set(key(k), v.clone()); }, async match(k: string | { url: string }) { return store.get(key(k))?.clone(); },
    async keys() { return [...store.keys()].map(url => ({ url })); }, async delete(k: string | { url: string }) { return store.delete(key(k)); },
  };
  const lists: Record<string, string[]> = { '/sw-precache.json': [], '/sw-plays.json': ['/assets/new-play.js'], '/sw-all.json': ['/assets/new-play.js'] };
  const listeners: Record<string, (event: unknown) => void> = {};
  vm.runInNewContext(read('public/sw.js'), {
    self: { location: { origin }, addEventListener(n: string, h: (e: unknown) => void) { listeners[n] = h; }, async skipWaiting() {}, clients: { async claim() {} } },
    fetch: async (r: string) => { const path = new URL(key(r)).pathname; return lists[path] ? new Response(JSON.stringify(lists[path]), { headers: { 'Content-Type': 'application/json' } }) : new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }); },
    caches: { async open() { return cache; }, async keys() { return ['physical-v3']; }, async delete() { return true; } }, URL, Response, Promise, Set, JSON, Date,
  });
  const run = async (name: string) => { let task: Promise<unknown> | undefined; listeners[name]({ waitUntil(p: Promise<unknown>) { task = p; } }); await task; };
  await run('install');
  store.set(origin + '/assets/new-play.js', new Response('예전 서비스워커가 받음')); // 설치와 교체 사이
  await run('activate');
  assert.ok(store.has(origin + '/assets/new-play.js')); assert.ok(!store.has(origin + '/assets/old.js'));
});

test('활동 미리 받기: 예전 서비스워커에게 오래 매달리지 않고, 실제로 받은 것을 확인한 뒤에만 된다고 말한다', () => {
  const src = read('src/application/offlineReady.ts');
  assert.match(src, /type === 'cache-plays' \? 6000 : 180_000/); assert.match(read('public/sw.js'), /reply\(\{ type: `\$\{name\}-start` \}\)/);
  assert.match(src, /\[PLAYS_LIST_URL, PRECACHE_LIST_URL\]\.map\(listed\)/);
  assert.match(src, /addEventListener\('controllerchange', changed\)/);
  for (const name of ['scoreRepository', 'supabase']) assert.ok(PRECACHE_DATA.test(`/r/src/data/${name}.ts`), name);
  // 화면 읽기가 바뀐 글을 읽게, 비어 있을 때도 없애지 않는다.
  assert.doesNotMatch(read('src/presentation/TodayLesson.css'), /\.today-offline:empty\{display:none/);
});

test('교실 TV의 시작 화면: 넓고 높은 화면에서만 키우고, 글씨 크게와 두 번 곱하지 않는다', () => {
  const css = read('src/presentation/Readability.css');
  assert.match(css, /@media \(min-width:1600px\) and \(min-height:900px\)\{\n {2}html body :is\(\.low-play\[data-phase=intro\]/);
  // 고른 글씨 크기보다 작아지지 않는다.
  assert.match(css, /zoom:calc\(max\(var\(--start-zoom,1\),var\(--play-zoom,1\)\)\/var\(--play-zoom,1\)\)/);
  assert.match(css, /\.game-prepare-inner\{zoom:max\(var\(--start-zoom,1\),var\(--play-zoom,1\)\)\}/);
  assert.match(read('src/presentation/components/minigames/common/PhysicalActivityLayout.tsx'), /className="activity-intro /);
});
