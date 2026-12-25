import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test("an activity opened from today's lesson calls its exit '오늘 수업으로' (it goes back to /today)", () => {
  const src = read('src/presentation/GamePlayPage.tsx');
  assert.match(src, /const fromToday = !soloMode && !hasBattle && !!safeCatalogReturn\?\.startsWith\('\/today'\);/);
  assert.match(src, /fromCourse \? '코스로 돌아가기' : fromToday \? '오늘 수업으로' : '활동 목록으로'/);
  assert.match(src, /exitLabel=\{fromCourse\?'코스로 돌아가기':fromToday\?'오늘 수업으로':undefined\}/);
  // 겹치는 머리말 돌아가기 단추는 새 이름도 함께 숨긴다.
  assert.match(read('src/presentation/GamePlayPage.css'), /\[title="오늘 수업으로"\]\)\{display:none!important\}/);
});

test('the lesson bar has one way forward and the app decides done or skipped', () => {
  const bar = read('src/presentation/components/TodayLessonBar.tsx');
  const next = read('src/presentation/components/lessonNext.ts');
  assert.match(bar, />다음 ▶<\/button>/);
  assert.doesNotMatch(bar, /다음 단계|'skipped'|'done'\)/);
  assert.match(next, /advanceRun\(run,stepStatus\(run,plays\),now\)/);
});

test('lesson bar height is one variable; wide screens get a taller bar with 44px+ buttons', () => {
  const css = read('src/presentation/TodayLesson.css');
  assert.match(css, /body:has\(\.today-bar\)\{--today-bar-h:54px;padding-top:var\(--today-bar-h\)\}/);
  assert.match(css, /\.today-bar button\{flex:none;min-height:44px;/);
  assert.match(css, /@media \(min-width:1280px\)\{body:has\(\.today-bar\)\{--today-bar-h:64px\}\.today-bar\{font-size:19px;gap:12px\}\.today-bar button\{min-height:46px;/);
  // 막대 높이에 기대는 다른 화면도 같은 변수를 쓴다(높이를 바꿔도 겹치지 않게).
  for (const [file, rule] of [
    ['src/presentation/components/fun/fun.css', /body:has\(\.today-bar\) \.fun-intro\{top:var\(--today-bar-h,48px\)\}/],
    ['src/presentation/components/minigames/common/PhonePlay.css', /\.phone-play\.phone-class\{top:var\(--today-bar-h,48px\)\}/],
    ['src/presentation/GamePlayPage.css', /\.game-result-overlay\{top:var\(--today-bar-h,48px\)\}/],
  ] as const) assert.match(read(file), rule, file);
  for (const file of ['src/presentation/TodayLesson.css', 'src/presentation/components/fun/fun.css', 'src/presentation/components/minigames/common/PhonePlay.css', 'src/presentation/GamePlayPage.css'])
    assert.doesNotMatch(read(file), /today-bar\)[^{]*\{[^}]*(top|margin-top|padding-top):48px/, file);
});

test('on phones the bar keeps the stage name: dots and the extra words are hidden', () => {
  const css = read('src/presentation/TodayLesson.css');
  assert.match(css, /@media \(max-width:520px\)\{[^\n]*\.today-bar \.today-bar-word\{display:none\}\}/);
  assert.match(read('src/presentation/components/TodayLessonBar.tsx'), /📋<span className="today-bar-word"> 오늘 수업<\/span> \{run\.index\+1\}\/\{total\} · \{STAGE_LABEL\[stage\.kind\]\}/);
  assert.match(read('src/presentation/components/TodayLessonBar.css'), /@media \(max-width:520px\)\{\.today-bar-dots\{display:none\}\}/);
});

test('phone play header drops the description line; no text under 14px on these screens', () => {
  const theme = read('src/presentation/GameTheme.css');
  assert.match(theme, /\.gameplay-toolbar \.game-toolbar-title small,\.game-toolbar-title small\{font-size:14px\}/);
  assert.match(theme, /@media\(max-width:480px\)\{\.gameplay-toolbar \.game-toolbar-title small\{display:none\}\}/);
  assert.match(read('src/presentation/components/StartLabel.css'), /\.start-label-sub\{font-size:max\(14px,\.72em\);/);
  assert.doesNotMatch(read('src/presentation/components/TvVoiceToggle.css'), /font-size:13px/);
  assert.doesNotMatch(read('src/presentation/components/TodayLessonBar.css'), /font-size:13px/);
  assert.match(read('src/presentation/components/minigames/common/PhonePlay.css'), /\.pc-tv\{[^}]*font-size:clamp\(14px,/);
});

test('signature demo fills the TV screen: content centred, figure sized to the screen height', () => {
  const fun = read('src/presentation/components/fun/fun.css');
  assert.match(fun, /\.fun-demo\{justify-content:center\}/);
  assert.match(fun, /@media \(min-width:1024px\)\{[^\n]*\.fun-demo \.fun-demo-figure \.fun-figure\{width:auto;height:clamp\(180px,38vh,440px\)\}/);
});

test('class-run header: icon-only buttons get visible words on wide screens', () => {
  const pc = read('src/presentation/components/minigames/common/PhonePlayClass.tsx');
  assert.match(pc, /<span className="pc-theme-text" aria-hidden="true">\{isDark\?'밝게':'어둡게'\}<\/span>/);
  assert.match(read('src/presentation/components/TvVoiceToggle.tsx'), /<GearIcon\/><span className="tv-voice-more-text" aria-hidden="true">설정<\/span>/);
  const css = read('src/presentation/components/minigames/common/PhonePlay.css');
  assert.match(css, /\.phone-class \.pc-theme-text\{display:none\}/);
  assert.match(css, /@media\(min-width:1024px\)\{[^\n]*\.phone-class \.pc-theme-text\{display:inline;[^\n]*\.phone-class \.tv-voice-more-text\{display:inline;/);
  assert.match(read('src/presentation/components/TvVoiceToggle.css'), /\.phone-play \.tv-voice \.tv-voice-more\{display:inline-flex;align-items:center;justify-content:center;width:auto;min-height:44px;/);
});
