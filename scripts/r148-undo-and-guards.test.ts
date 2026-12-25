import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

// 이 파일은 따로 도는 프로세스라 window를 가짜로 둔다(가상 데이터만 쓴다).
const store = new Map<string, string>();
let failKey: RegExp | null = null;
(globalThis as { window?: unknown }).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { if (failKey?.test(k)) throw new Error('QuotaExceededError'); store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};

test('반 기록 모두 지우기는 지우기 전 기록을 돌려주고, 되돌리면 그대로 되살아난다', async () => {
  const s = await import('../src/application/classProgressStore');
  s.recordPlay('sig-boss-raid', 1_000, 'p-one');
  s.recordVote('sig-boss-raid', 'up', 1_001, 'p-one');
  s.recordPlay('sig-move-bingo', 2_000, 'p-two');
  const snap = s.clearProgress();
  assert.equal(snap.progress.plays.length, 2);
  assert.equal(s.readProgress().plays.length, 0);
  assert.equal(JSON.parse(store.get(s.CLASS_PROGRESS_KEY)!).plays.length, 0, '저장소도 비었다');
  assert.equal(s.restoreProgress(snap), true);
  assert.equal(s.readProgress().plays.length, 2);
  assert.equal(s.readProgress().votes.length, 1);
  assert.equal(JSON.parse(store.get(s.CLASS_PROGRESS_KEY)!).plays.length, 2, '되살린 기록이 저장소에도 있다');
});

test('지운 뒤 새로 생긴 기록(다른 탭·TV 판)은 되돌릴 때 사라지지 않고 합쳐진다', async () => {
  const s = await import('../src/application/classProgressStore');
  s.clearProgress();
  s.recordPlay('sig-boss-raid', 10_000, 'p-old');
  const snap = s.clearProgress();
  s.recordPlay('sig-move-bingo', 20_000, 'p-new');
  s.recordVote('sig-move-bingo', 'up', 20_001, 'p-new');
  assert.equal(s.restoreProgress(snap), true);
  const now = s.readProgress();
  assert.deepEqual(now.plays.map((p) => p.play).sort(), ['p-new', 'p-old']);
  assert.equal(now.votes.length, 1);
  s.clearProgress();
});

test('반을 바꾼 뒤에는 앞 반에서 지운 기록을 지금 반에 덮어쓰지 않는다', async () => {
  const s = await import('../src/application/classProgressStore');
  const r = await import('../src/application/classRosterStore');
  s.recordPlay('sig-boss-raid', 3_000, 'p-three');
  const snap = s.clearProgress();
  r.createClass('5학년 2반'); // 새 반을 만들면 그 반으로 바뀐다
  assert.notEqual(r.currentClassId(), 'default');
  assert.equal(s.restoreProgress(snap), false);
  assert.equal(s.readProgress().plays.length, 0, '새 반 기록은 그대로(비어 있음)');
  r.chooseClass('default');
});

test('반 지우기는 되돌리기 정보를 돌려주고, 되돌리면 반과 그 반의 기록(주간 계획 포함)이 돌아온다', async () => {
  const r = await import('../src/application/classRosterStore');
  const { classStorageKey } = await import('../src/domain/classRoster');
  r.createClass('6학년 1반');
  const id = r.currentClassId();
  const keys = r.CLASS_DATA_KEYS.map((base) => classStorageKey(base, id));
  keys.forEach((k, i) => store.set(k, JSON.stringify({ 가상: i })));
  const before = JSON.stringify(r.getRoster());
  const token = r.deleteClass(id);
  assert.ok(token);
  assert.ok(keys.every((k) => !store.has(k)), '지울 때 기록은 바로 지운다');
  assert.ok(!r.getRoster().classes.some((c) => c.id === id));
  assert.equal(r.restoreClass(token!), 'ok');
  assert.equal(JSON.stringify(r.getRoster()), before, '반 목록·고른 반이 지우기 전과 같다');
  keys.forEach((k, i) => assert.equal(store.get(k), JSON.stringify({ 가상: i })));
  assert.equal(r.deleteClass('default'), null, '기본 반은 지우지 않는다');
});

test('지운 뒤 반 목록이 바뀌었으면(새 반 추가) 되돌리기는 덮어쓰지 않고 거절한다', async () => {
  const r = await import('../src/application/classRosterStore');
  r.createClass('4학년 3반');
  const token = r.deleteClass(r.currentClassId())!;
  r.createClass('3학년 1반');
  const now = JSON.stringify(r.getRoster());
  assert.equal(r.restoreClass(token), 'changed');
  assert.equal(JSON.stringify(r.getRoster()), now);
});

test('지운 뒤 다른 반을 골라 봐도(목록은 그대로) 되돌릴 수 있다', async () => {
  const r = await import('../src/application/classRosterStore');
  r.createClass('2학년 2반');
  const id = r.currentClassId();
  const token = r.deleteClass(id)!;
  r.chooseClass('default');
  assert.equal(r.restoreClass(token), 'ok');
  assert.ok(r.getRoster().classes.some((c) => c.id === id));
});

test('되살리다 저장이 막히면 쓴 기록을 거두고 반 목록도 그대로 둔다', async () => {
  const r = await import('../src/application/classRosterStore');
  const { classStorageKey } = await import('../src/domain/classRoster');
  r.createClass('1학년 1반');
  const id = r.currentClassId();
  const keys = r.CLASS_DATA_KEYS.map((base) => classStorageKey(base, id));
  keys.forEach((k) => store.set(k, '[]'));
  const token = r.deleteClass(id)!;
  const after = JSON.stringify(r.getRoster());
  failKey = new RegExp(r.CLASS_DATA_KEYS[2]); // 세 번째 기록을 쓸 때 저장 공간이 꽉 참
  assert.equal(r.restoreClass(token), 'storage');
  failKey = null;
  assert.ok(keys.every((k) => !store.has(k)), '반쯤 쓴 기록이 남지 않는다');
  assert.equal(JSON.stringify(r.getRoster()), after);
  assert.equal(r.restoreClass(token), 'ok', '저장 공간이 생기면 다시 되돌릴 수 있다');
});

test('세 곳의 지우기 확인 문구는 30초 되돌리기를 알리고, 되돌리기 알림을 쓴다', () => {
  const undo = read('src/presentation/components/UndoNotice.tsx');
  assert.match(undo, /export const UNDO_SECONDS=30;/);
  assert.match(undo, /data-undo>↶ 되돌리기<\/button>/);
  assert.match(undo, /role="status"/);
  const css = read('src/presentation/components/UndoNotice.css');
  assert.match(css, /\.undo-notice\[data-undo-notice\]>button\[data-undo\]\{min-height:44px;min-width:44px;/);
  assert.match(css, /\.undo-notice\{flex:1 1 100%;/, '반 고르기 줄 옆에 끼지 않고 한 줄을 차지한다');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,6}\b/, '색은 토큰만');
  for (const f of ['src/presentation/ClassProgressPage.tsx', 'src/presentation/ClassJourney.tsx', 'src/presentation/components/ClassSwitcher.tsx']) {
    const src = read(f);
    assert.match(src, /지운 뒤 이 화면에서 \{UNDO_SECONDS\}초 안에는 되돌릴 수 있어요/, f);
    assert.doesNotMatch(src, /되돌릴 수 없어요\.<\/p>/, f);
    assert.match(src, /<UndoNotice /, f);
  }
  // 반을 지우면 원정 지도 화면이 새로 그려지므로, 되돌리기 정보는 컴포넌트 밖(모듈)에 둔다.
  assert.match(read('src/presentation/components/ClassSwitcher.tsx'), /^let lastDeleted:\{token:DeletedClass;name:string;at:number\}\|null=null;/m);
});

test('원정 지도: 두 번 탭은 한 번만 찍고, 저장이 막히면 알린다', () => {
  const src = read('src/presentation/ClassJourney.tsx');
  assert.match(src, /export const STAMP_GAP_MS=800;/);
  assert.match(src, /if\(now-lastStamp\.current<STAMP_GAP_MS\)return;lastStamp\.current=now;setUndoNote\(''\);setWiped\(null\);/, '새 도장을 찍으면 되돌리기를 닫는다(새 도장을 덮어쓰지 않게)');
  assert.match(src, /setWiped\(\{stamps,at:Date\.now\(\)\}\);setUndoNote\(''\);setSaveFailed\(false\);removeStorage\(JOURNEY_KEY\)/);
  assert.match(src, /<UndoNotice key=\{wiped\.at\}/);
  assert.match(read('src/presentation/ClassProgressPage.tsx'), /<UndoNotice key=\{undo\.at\}/);
  assert.match(src, /setSaveFailed\(!writeStorage\(JOURNEY_KEY,JSON\.stringify\(next\)\)\)/);
  assert.match(src, /saveFailed&&<p className="journey-save-warning" role="alert" data-save-failed>/);
  assert.match(read('src/presentation/ClassJourney.css'), /\.journey-save-warning\{[^}]*border:2px solid var\(--ui-danger\);[^}]*font-size:15px/);
});

test('접는 칸 제목(summary)은 44px 이상: 오늘 수업·활동 고르기·이용 안내·교사 홈·반 기록·표현 활동', () => {
  assert.match(read('src/presentation/TodayLesson.css'), /\.today-settings summary\{[^}]*min-height:44px/);
  const lib = read('src/presentation/ActivityLibrary.css');
  assert.match(lib, /\.flow\.activity-tools-scope summary\{[^}]*min-height:44px;padding-block:10px;box-sizing:border-box\}/);
  assert.match(lib, /\.flow:is\(\.activity-tools-scope,\.guided-classroom\) \.activity-conditions \.activity-filter-more>summary\{[^}]*min-height:44px/);
  assert.match(read('src/presentation/LessonShell.css'), /\.lesson-more summary\{[^}]*min-height:44px/);
  assert.match(read('src/presentation/ClassProgressPage.css'), /\.cp-rules summary\{[^}]*min-height:44px/);
  assert.match(read('src/presentation/components/minigames/common/ExpressionActivity.css'), /\.expression-now-detail summary\{[^}]*min-height:44px/);
  for (const [f, re] of [
    ['src/presentation/TodayLesson.css', /summary\{[^}]*min-height:(\d+)px/g],
    ['src/presentation/LessonShell.css', /summary\{[^}]*min-height:(\d+)px/g],
    ['src/presentation/ActivityLibrary.css', /summary\{[^}]*min-height:(\d+)px/g],
  ] as const) {
    for (const m of read(f).matchAll(re)) assert.ok(Number(m[1]) >= 44, `${f}: summary min-height ${m[1]}px`);
  }
});

test('14px 미만 글씨 정리와 밝은 화면 추천 카드 대비, 320px 교사 홈 넘침', () => {
  assert.match(read('src/presentation/flagship/flagship.css'), /\.flagship \.pose-preview-caption\{font-size:14px\}/);
  assert.match(read('src/presentation/flagship/flagship.css'), /\.flagship \.pose-checks li\{font-size:14px;/);
  assert.match(read('src/presentation/Readability.css'), /^:where\(summary\)\{min-height:44px\}$/m);
  assert.match(read('src/presentation/SoundCheckPage.css'), /\.sound-check-list li>div span\{color:var\(--sc-muted\);font-size:max\(14px,\.85em\)\}/);
  assert.match(read('src/presentation/Readability.css'), /html\[data-design=forest\]:not\(\.dark-theme\) body \.hub-page :is\(\[class~="bg-emerald-950\/30"\],\[class~="bg-blue-950\/30"\],\[class~="bg-purple-950\/30"\]\)\{background-color:var\(--ui-paper\)!important\}/);
  // round 178: 교사 홈이 없어지고 모둠 폰 수업이 바로 열린다. 지난 설정·수업방 칸도 좁으면 한 칸으로 줄고 긴 이름은 줄을 바꾼다.
  assert.match(read('src/presentation/ClassroomSetup.css'), /\.setup-list\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,260px\),1fr\)\)/);
  assert.match(read('src/presentation/ClassroomSetup.css'), /\.setup-list>\*\{[^}]*white-space:normal;overflow-wrap:anywhere\}/);
});

test('활동 목록은 펼칠 때만 점검 기록을 확인하고, 서버 연결 모듈을 처음부터 받지 않는다', () => {
  const lib = read('src/presentation/ActivityLibrary.tsx');
  assert.match(lib, /<details onToggle=\{e=>\{if\(e\.currentTarget\.open\)setOpened\(true\);\}\}><summary>규칙·안전·교육과정 보기<\/summary>/);
  assert.match(lib, /\{opened&&<ActivityReviewRecord game=\{g\}\/>\}/);
  const rec = read('src/presentation/components/ActivityReviewRecord.tsx');
  assert.doesNotMatch(rec, /^import \{ supabase \}/m);
  assert.match(rec, /const \{supabase\}=await import\('\.\.\/\.\.\/data\/supabase'\);/);
});

test('기록 파일 가져오기: 깨진 파일·남의 파일·새 버전·너무 큰 파일은 거절하고, 같은 파일을 두 번 가져와도 결과가 같다', async () => {
  const b = await import('../src/application/classBackupStore');
  const { BACKUP_KIND, BACKUP_VERSION, MAX_BACKUP_BYTES } = await import('../src/domain/classBackup');
  assert.equal(b.readBackupText('{깨진'), null);
  assert.equal(b.readBackupText(JSON.stringify({ kind: 'other', version: 1, classes: [] })), null);
  assert.equal(b.readBackupText(JSON.stringify({ kind: BACKUP_KIND, version: BACKUP_VERSION + 1, classes: [{ id: 'default', name: '우리 반' }] })), null);
  assert.equal(b.readBackupText('x'.repeat(MAX_BACKUP_BYTES + 1)), null);
  const file = JSON.stringify({ kind: BACKUP_KIND, version: 1, savedAt: '2026-12-19T00:00:00Z', current: 'default', classes: [{ id: 'default', name: '우리 반', progress: { version: 2, plays: [{ id: 'sig-boss-raid', at: 5_000, play: 'p-file' }], votes: [], reasons: [] }, journey: [] }] });
  const parsed = b.readBackupText(file)!;
  assert.ok(parsed);
  // 시계를 고정해 백업 시각 표시까지 포함한 저장소 전체가 똑같아야 한다(밀리초가 바뀌어도 흔들리지 않게).
  const realNow = Date.now;
  Date.now = () => 1_797_652_410_000;
  try {
    assert.equal(b.applyBackup(parsed), true);
    const once = JSON.stringify([...store.entries()].sort());
    assert.ok(once.includes('physical_class_backup_mark_v1'));
    assert.equal(b.applyBackup(b.readBackupText(file)!), true);
    assert.equal(JSON.stringify([...store.entries()].sort()), once);
  } finally {
    Date.now = realNow;
  }
});
