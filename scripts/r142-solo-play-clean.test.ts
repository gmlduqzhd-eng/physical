import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SOLO_MISSIONS, courseMission, dailyMission } from '../src/domain/soloCourse';

const read = (p: string) => readFileSync(p, 'utf8');
const page = read('src/presentation/GamePlayPage.tsx');
const phone = read('src/presentation/components/minigames/common/PhonePlay.tsx');

test('solo plays count only the anonymous activity stat, never the class progress', () => {
  assert.match(page, /import \{countActivityPlay\} from '\.\.\/application\/activityStats';/);
  assert.match(page, /if\(gameType\)\{if\(soloMode\|\|hasBattle\)countActivityPlay\(gameType\);else if\(!idle\)recordPlay\(/);
  // 선생님 반응·반 원정 지도 칸은 혼자 해 보기 끝 화면에 없다(대표 게임 결과 발표도 같다).
  assert.match(page, /const teacherView=!soloMode&&!hasBattle;/);
  assert.match(page, /\{teacherView&&!lessonStage&&<ClassFeedbackSlot/);
  assert.equal((page.match(/<ClassFeedbackSlot/g) || []).length, 1);
  assert.match(read('src/presentation/components/minigames/signature/SignaturePlay.tsx'), /afterRecord=\{solo\?undefined:/);
  assert.match(page, /<SignaturePlay key=\{key\} solo=\{soloMode\}/);
});

test('solo end screen is short: no long score text, and the course gets its own return button', () => {
  assert.match(page, /\{!soloMode&&<p className="text-sm leading-relaxed mb-4">이 점수는/);
  assert.match(page, /\{soloMode\?'이번 점수':'참여·감상·화면 규칙 점수/);
  assert.match(page, /const fromCourse = soloMode && !!safeCatalogReturn\?\.startsWith\('\/solo\/today'\);/);
  // 힘든 정도는 코스 끝 '어땠어요?'가 묻는다. 쿨다운·자세한 결과·기록 확인도 코스에서는 뺀다.
  assert.match(page, /\{!quietResult&&!fromCourse&&<div className="w-full bg-slate-800\/60/);
  assert.match(page, /\{!quietResult&&!fromCourse&&<button\n\s*onClick=\{\(\) => setShowCooldownModal\(true\)\}/);
  assert.match(page, /\{!fromCourse&&!\(teacherView&&isPhonePlay\(gameType\|\|''\)\)&&<button onClick=\{\(\) => setShowDetailedResult\(true\)\}/);
  assert.match(page, /data-course-return>코스로 돌아가기 ▶<\/button>/);
  assert.match(page, /exitLabel=\{fromCourse\?'코스로 돌아가기':fromToday\?'오늘 수업으로':undefined\}/);
});

test('TV mode button is hidden in solo mode', () => {
  assert.match(page, /!showDetailedResult && !hasBattle && !soloMode && <TvModeButton/);
});

test('solo self-check is three big buttons, with no checkbox and no observe option', () => {
  assert.match(phone, /const soloRecord=solo&&players===1&&phase==='record'&&!practice;/);
  assert.match(phone, /if\(soloRecord\)\{setQuick\(true\);setMoved\(true\);setChecked\(true\);setParticipants\(\[1\]\);\}/);
  assert.match(phone, /\{!soloRecord&&<><label className="pp-notice"><input type="checkbox" checked=\{quick\}/);
  assert.match(phone, /\{soloRecord\?<h2>이번 과제, 어땠어요\?<\/h2>:/);
  assert.match(phone, /\{soloRecord\?<h2>이번 과제, 어땠어요\?<\/h2>:/);
  for (const id of ['done', 'again', 'rest']) assert.match(phone, new RegExp(`data-solo-record="${id}"`));
  assert.match(phone, /'✅ 해냈어요'/);
  assert.match(phone, /🔁 한 번 더/);
  assert.match(phone, /😮‍💨 이번엔 쉴래요/);
  // 목표가 맞지 않으면(기억 순서 등) 정직하게 '도전했어요'로 남긴다.
  assert.match(phone, /save\(completeReady\?'complete':'partial'\)/);
  assert.match(phone, /\{!solo&&<button onClick=\{\(\)=>save\('observe'\)\}>/);
});

test('the course never picks a cool-down play as the mission (it already ends with a breath)', () => {
  assert.ok(SOLO_MISSIONS.length >= 20);
  for (const p of SOLO_MISSIONS) assert.notEqual(p.category, '정리·이완', p.id);
  for (let d = 1; d <= 60; d++) {
    const day = `2026-12-${String(((d - 1) % 28) + 1).padStart(2, '0')}`;
    assert.notEqual(dailyMission(day).category, '정리·이완');
  }
  // 수업에서 정리·이완 놀이를 했어도 코스 미션은 다른 영역에서 고른다.
  const after = courseMission('2026-12-04', 'phone-play-091');
  assert.notEqual(after.play.category, '정리·이완');
  assert.equal(after.from, null);
});

test('course timer says how to do the next move, and claps for the change when voice is off', () => {
  const today = read('src/presentation/SoloToday.tsx');
  assert.match(today, /const voice=useTvVoice\(\);/);
  assert.match(today, /const say=\(text:string\)=>voice\.say\(text,\{priority:true,tone:'calm'\}\);/);
  assert.match(today, /if\(!say\(`이번에는 \$\{moveSpeech\(moves\[index\+1\]\)\}`\)\)sfxChange\(\);/);
  assert.match(today, /const start=\(\)=>\{unlockAudio\(\);/);
});
