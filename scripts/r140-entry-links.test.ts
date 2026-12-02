import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('tools, sports and safety have a visible way in at the top of the activity page and on start-lesson', () => {
  const lib = read('src/presentation/ActivityLibrary.tsx');
  assert.match(lib, /\{!solo&&<nav className="library-places"/, 'teacher page only');
  for (const [place, to] of [['tools', '/tools'], ['sports', '/sports'], ['safety', '/safety']]) assert.match(lib, new RegExp(`<Link to="${to}" data-place="${place}">`));
  assert.ok(lib.indexOf('library-places') < lib.indexOf('<ActivityPicker'), 'above the search box and the list');
  const css = read('src/presentation/ActivityLibrary.css');
  assert.match(css, /\.library-places a\{[^}]*min-height:48px/);
  const start = read('src/presentation/StartLesson.tsx');
  assert.match(start, /to="\/tools" data-start-tools/); assert.match(start, /to="\/sports" data-start-sports/);
});

test('browser checks wait for conditions, not for a fixed moment', () => {
  const ideas = read('scripts/lesson-ideas-e2e.cjs');
  assert.doesNotMatch(ideas, /closeGuide/, 'the first-time guide is switched off up front instead of being raced');
  assert.match(ideas, /addInitScript\(\(\) => \{ try \{ localStorage\.setItem\('physical_teacher_guide_seen_v1', '1'\)/);
  assert.match(read('src/application/todayLessonStore.ts'), /const GUIDE_KEY='physical_teacher_guide_seen_v1'/, 'the key the check sets is the key the app reads');
  const account = read('scripts/records-account-e2e.cjs');
  assert.doesNotMatch(account, /waitForTimeout\(300\); assert\.deepEqual\(server\.summaryDays/);
  assert.match(account, /waitForResponse\(r => r\.url\(\)\.includes\('teacher_class_records'\) && r\.status\(\) === 404\)/);
  assert.match(account, /auto\.recordCalls\.slice\(readsBefore\)\.every\(c => !c\.next_payload\)/);
});
