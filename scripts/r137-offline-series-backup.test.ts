import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildBackup, parseBackup, backupSummary } from '../src/domain/classBackup';
import { EMPTY_ROSTER } from '../src/domain/classRoster';
import { contentKey, isEmptyBackup } from '../src/domain/cloudSync';

const read = (p: string) => readFileSync(p, 'utf8');

test('sports, safety and pool screens are precached; the offline note is on today and sports', () => {
  assert.match(read('vite.config.ts'), /GamePlayPage\|SportsClassroom\|SafetyClassroom\|PoolPrepPage\|/);
  assert.match(read('src/presentation/TodayLesson.tsx'), /<OfflineReady compact\/>/);
  assert.match(read('src/presentation/SportsClassroom.tsx'), /<OfflineReady compact\/><\/section><\/FlowShell>/);
  assert.match(read('src/presentation/components/OfflineReady.tsx'), /compact\?'📶 인터넷 없이 쓸 준비됨'/);
});

test('series progress travels in the backup; old files still load; empty progress keeps the old shape', () => {
  const plain = buildBackup(EMPTY_ROSTER, () => ({ progress: null, journey: null }), 't');
  assert.equal('series' in plain.classes[0], false, 'no series key when nothing is done');
  assert.equal(isEmptyBackup(plain), true);
  const withSeries = buildBackup(EMPTY_ROSTER, () => ({ progress: null, journey: null, series: { 'badminton-3': [2, 1, 9], junk: [1] } }), 't');
  assert.deepEqual(withSeries.classes[0].series, { 'badminton-3': [1, 2] });
  assert.equal(isEmptyBackup(withSeries), false, 'series progress alone is worth uploading');
  assert.notEqual(contentKey(plain), contentKey(withSeries));
  const parsed = parseBackup(JSON.parse(JSON.stringify(withSeries)))!;
  assert.deepEqual(parsed.data.get('default')!.series, { 'badminton-3': [1, 2] });
  assert.match(backupSummary(parsed), /연속 차시 2개/);
  const old = parseBackup(JSON.parse(JSON.stringify(plain)))!;
  assert.deepEqual(old.data.get('default')!.series, {});
  assert.doesNotMatch(backupSummary(old), /연속 차시/);
  const store = read('src/application/classBackupStore.ts');
  assert.match(store, /series:readJson\(classStorageKey\(SERIES,id\)\)/);
  assert.match(store, /put\(classStorageKey\(SERIES,id\),Object\.keys\(d\.series\)\.length\?d\.series:undefined\)/, 'an old file clears stale progress');
});
