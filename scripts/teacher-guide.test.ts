import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {ALL_STANDARDS} from '../src/data/curriculumStandards';
import {teacherGuide} from '../src/domain/teacherGuide';
import {OTHER_GRADE_STANDARD,REVIEWED_STANDARDS,reviewedCodes} from '../src/domain/reviewedStandards';

const known=new Set(ALL_STANDARDS.map(s=>s.code));

test('every live activity has a teacher guide with real standards, three questions and an honest source label',()=>{
 for(const g of AVAILABLE_GAMES){
  const guide=teacherGuide(g);
  assert.equal(guide.questions.length,3,g.type);
  for(const s of guide.standards){
   // r181: 사람이 견주어 맞는 번호가 없다고 정한 학년군만 비어 있다('none').
   if(s.source==='none'){assert.equal(s.standards.length,0,g.type);assert(reviewedCodes(g.type,g.achievement.code),g.type);}else assert(s.standards.length>=1,g.type);
   for(const st of s.standards){assert(known.has(st.code),`${g.type} ${st.code}`);assert.equal(st.gradeGroup,s.grade,g.type);if(!REVIEWED_STANDARDS[g.type])assert.equal(st.domain,g.domain,g.type);}
   // r181: '활동 자료' 번호는 활동에 적힌 번호이거나, 다른 학년군용으로 따로 정해 둔 번호다.
   if(s.source==='data'){assert.equal(s.standards.length,1,g.type);
    // r195: 활동 자료에 번호가 없던 추천 활동은 고시 문장과 견주어 따로 정해 둔 번호다.
    if(REVIEWED_STANDARDS[g.type]){assert(REVIEWED_STANDARDS[g.type].includes(s.standards[0].code),g.type);continue;}
    const own=ALL_STANDARDS.find(x=>x.code===g.achievement.code)!;assert.equal(s.standards[0].code,own.gradeGroup===s.grade?own.code:OTHER_GRADE_STANDARD[g.type],g.type);}
  }
  assert.equal(guide.standards.length,(['3~4학년군','5~6학년군'] as const).filter(x=>g.grades.includes(x)).length,g.type);
  if(g.grades.includes('1~2학년'))assert(guide.lowGradeTheme,g.type);else assert.equal(guide.lowGradeTheme,null,g.type);
 }
});

test('codes written in the activity data are kept, and missing ones are marked as suggestions',()=>{
 const strategy=teacherGuide(AVAILABLE_GAMES.find(g=>g.type==='space-occupier')!);
 assert.equal(strategy.standards.find(s=>s.grade==='3~4학년군')?.source,'data');
 // r181: 서로 다른 섬에 서기는 5~6학년군에 맞는 번호가 없어 비우고, 빈 곳으로 셔틀 보내기는 정해 둔 전략형 번호를 쓴다.
 assert.equal(strategy.standards.find(s=>s.grade==='5~6학년군')!.source,'none');
 const net=teacherGuide(AVAILABLE_GAMES.find(g=>g.type==='badminton-drop-clear')!).standards.find(s=>s.grade==='5~6학년군')!;
 assert.equal(net.source,'data');assert.equal(net.standards.length,1);assert(net.standards.every(s=>s.subArea.includes('전략형')));
 const fox=teacherGuide(AVAILABLE_GAMES.find(g=>g.type==='phone-play-102')!);
 assert.match(fox.questions[0],/밥 먹을 시간/);
 // r195: 견주어 정한 학년군은 그 번호만 쓰고 나머지는 비운다. 아직 견주어 보지 않은 활동만 추천으로 표시한다.
 assert.deepEqual(fox.standards.map(s=>[s.grade,s.source]),[['3~4학년군','data'],['5~6학년군','none']]);
 const unchecked=AVAILABLE_GAMES.find(g=>!reviewedCodes(g.type,g.achievement.code)&&g.grades.includes('3~4학년군'))!;
 assert(teacherGuide(unchecked).standards.every(s=>s.source==='suggested'),unchecked.type);
});

test('the activity library shows the guide to teachers only',async()=>{
 const {renderHtml}=await import('./render-for-test');
 const {createElement}=await import('react');
 const {ActivityPicker}=await import('../src/presentation/ActivityLibrary');
 assert.match(await renderHtml(createElement(ActivityPicker,{})),/class="teacher-guide"/,'teacher library cards carry the guide');
 assert.doesNotMatch(await renderHtml(createElement(ActivityPicker,{solo:true})),/class="teacher-guide"/,'solo (student) cards do not');
});

test('fallback standards fit the activity, and nothing contradicts the suggestions',()=>{
 const pick=(id:string)=>teacherGuide(AVAILABLE_GAMES.find(g=>g.type===id)!);
 for(const id of ['phone-play-102','phone-play-103'])assert(!pick(id).standards.some(s=>s.standards.some(x=>x.subArea.includes('측정'))),id);
 assert(!pick('partner-robot-lab').standards.some(s=>s.standards.some(x=>x.subArea.includes('전통'))));
 assert.match(pick('partner-robot-lab').questions[0],/블록/);
 for(const g of AVAILABLE_GAMES)assert.doesNotMatch(g.achievement.desc,/임의로 부여하지/,g.type);
 assert.equal(teacherGuide(AVAILABLE_GAMES[0]),teacherGuide(AVAILABLE_GAMES[0]),'guides are cached per activity');
});

test('the sports scoreboard asks before clearing and records the start without an undo entry',()=>{
 const source=readFileSync(new URL('../src/presentation/SportsClassroom.tsx',import.meta.url),'utf8');
 assert.match(source,/setConfirmClear\(\{\}\)/);assert.match(source,/이번 경기 기록과 되돌리기 목록을 모두 지울까요/);
 assert.match(source,/const kind=scoreChange\(scores,next\);if\(kind==='same'\)return;if\(kind==='change'\)setUndoStack/);
});
