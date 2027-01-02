import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { OPEN_PAGES, withPreloads } from '../vite.config';
import { chunkOf } from '../vite.chunks';

const read = (path: string) => readFileSync(path, 'utf8');
const at = (...names: string[]) => new Set(names.map(name => name === 'entry' ? name : `/r/src/presentation/${name}.tsx`));

test('화면 파일 묶기: 처음 화면과 학생 휴대폰은 활동 자료 묶음을 받지 않는다', () => {
  const part = '/r/src/domain/part.ts';
  assert.equal(chunkOf(part, at('entry', 'ActivityLibrary')), 'app');
  assert.equal(chunkOf('/r/node_modules/react-dom/index.js', at('entry')), 'react');
  assert.equal(chunkOf('/r/node_modules/lucide-react/x.js', at('ActivityLibrary')), 'icons');
  assert.equal(chunkOf(part, at('ActivityLibrary', 'TodayLesson', 'LowPlayground')), 'lessons');
  // 화면 하나만 쓰면 그 화면 파일에 둔다. 가벼워야 하는 화면이 쓰는 부품은 큰 묶음에 넣지 않는다.
  assert.equal(chunkOf(part, at('ActivityLibrary')), null);
  for (const light of ['UnifiedHomePage', 'Lobby', 'QuickJoin', 'MobileMissionView']) assert.equal(chunkOf(part, at('ActivityLibrary', 'TodayLesson', 'LowPlayground', light)), null, light);
});

test('화면 파일 묶기: 시작할 때 쓰는 모양은 한 파일에, 화면마다 쓰는 모양은 그 화면에 둔다', () => {
  assert.equal(chunkOf('/r/src/index.css', at('entry')), 'app');
  assert.equal(chunkOf('/r/src/presentation/GameHub.css', at('ActivityLibrary', 'TodayLesson', 'LowPlayground')), null);
});

test('자주 여는 주소는 그 화면의 파일을 미리 받는 HTML로 이어진다(모든 주소를 받는 줄은 맨 끝에 하나)', () => {
  const rewrites = JSON.parse(read('vercel.json')).rewrites as { source: string; destination: string }[];
  const own = rewrites.slice(0, -1);
  assert.deepEqual(own.map(rule => rule.destination).sort(), OPEN_PAGES.map(page => `/${page.file}`).filter(file => file !== '/index.html').sort());
  assert.equal(rewrites.at(-1)!.destination, '/index.html');
  // 어떤 주소가 어떤 HTML로 가는지. 신체 놀이(sig-)는 신체 놀이 파일까지 미리 받는다.
  const goes = (path: string) => rewrites.find(rule => new RegExp(`^${rule.source.replace(/:\w+/g, '[^/]+')}$`).test(path))?.destination;
  for (const [path, file] of [['/today', 'today'], ['/hub', 'hub'], ['/hub/low', 'low'], ['/play/sig-move-bingo', 'play-sig'], ['/play/low-animal-parade', 'play-low'], ['/play/course-out-target', 'play-course'], ['/play/phone-play-001', 'play-phone'], ['/solo/play/solo-sound-explore', 'play-solo'], ['/play/jump', 'play'], ['/hub/courses', 'courses'], ['/solo', 'solo'], ['/lobby', 'lobby'], ['/join', 'join'], ['/hub/extras', 'index'], ['/records', 'index']]) assert.equal(goes(path), `/${file}.html`, path);
  assert.equal(goes('/api/health'), undefined);
  for (const page of OPEN_PAGES) for (const screen of page.screens) assert.ok(existsSync(`src/presentation/${screen}.tsx`), screen);
});

test('미리 받기 줄은 머리글 안에 한 번씩만 들어가고, 이미 있는 파일은 다시 적지 않는다', () => {
  const html = '<head>\n    <script type="module" crossorigin src="/assets/index-a.js"></script>\n  </head><body></body>';
  const out = withPreloads(html, ['assets/index-a.js', 'assets/Hub-b.js', 'assets/Hub-c.css']);
  assert.match(out, /<link rel="modulepreload" crossorigin href="\/assets\/Hub-b\.js">/);
  assert.match(out, /<link rel="preload" as="style" crossorigin href="\/assets\/Hub-c\.css">/);
  assert.equal(out.match(/index-a\.js/g)!.length, 1);
  assert.ok(out.indexOf('Hub-c.css') < out.indexOf('</head>'));
});

test('즐겨찾기 화면은 다른 화면에 있는 것을 되풀이하지 않는다', () => {
  const hub = read('src/presentation/GameHub.tsx');
  for (const gone of [/오늘의 추천 게임/, /AccessQrDialog/, /hub-menu/, /지도안 생성기/, /'\/teacher-ai'/]) assert.doesNotMatch(hub, gone);
  for (const kept of [/<WarmupRoulette/, /<StationCircuitMode/, /<BadgeArchiveModal/, /<ThemeZone/, /<RecentGameRecords/]) assert.match(hub, kept);
});

test('안내 문구: 선생님이 할 수 없는 일(서버 실행)을 시키지 않는다', () => {
  const session = read('src/application/teacherSession.ts');
  assert.doesNotMatch(session, /서버를 실행/); assert.match(session, /인터넷을 확인하고/);
});
