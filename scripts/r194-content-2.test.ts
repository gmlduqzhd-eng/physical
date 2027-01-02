// round 194: 작전 세우고 다시 하기 8가지, 5~6학년 체력 수업 5가지, 대표 놀이 내용 늘리기.
import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSES,courseMinutes} from '../src/domain/courses/index';
import {GAMES} from '../src/domain/gamesData';
import {activityGroup} from '../src/domain/activityGroups';
import {LAYOUTS} from '../src/domain/layoutDiagrams';
import {RECORD_SHEETS} from '../src/domain/printCatalog';
import {EXAMPLE_QUESTIONS} from '../src/domain/peQuizBingo';
import {BINGO_QUIZ} from '../src/domain/signature/sig-move-bingo';
import {MORE_BINGO_QUIZ} from '../src/domain/signature/bingoQuizMore';
import {SCENE_CARDS} from '../src/domain/signature/sig-stage-show';
import {SIGNAL_CARDS,playCards,signalCaptainCue} from '../src/domain/signature/sig-signal-captain';
import {POSES} from '../src/domain/signature/types';
import {TODAY_SPACES,buildTodayPlan,stagePlanText,DEFAULT_TODAY} from '../src/domain/todayLesson';
import {courseTime,mainCandidates,mainOf,mainOrder} from '../src/domain/todayMains';
import {buildWeekPlan} from '../src/domain/weekPlan';
import {EMPTY_PROGRESS} from '../src/domain/classProgress';

const pack=(id:string)=>COURSES.filter(c=>c.pack===id);

test('작전 활동 여덟: 15~20분이고, 해 보기 → 모여서 정하기 → 다시 하기가 들어 있다',()=>{
 assert.equal(pack('long').length,8);
 for(const c of pack('long')){
  assert.ok(courseMinutes(c)>=15&&courseMinutes(c)<=20,`${c.id} ${courseMinutes(c)}`);
  assert.ok(c.stages.length>=4,c.id);assert.ok(c.stages.some(s=>/회의|연구|묻기/.test(s.title)),c.id);
  assert.ok(c.changes.length>=3&&c.easy&&c.hard&&c.seated&&c.noDevice&&c.safety.length,c.id);
 }
});

test('체력 수업 다섯: 5~6학년만, 재 보기 → 수준 고르기 → 다시 재 보기, 견주거나 체력이 는다고 약속하지 않는다',()=>{
 const list=pack('fitness');assert.equal(list.length,5);
 for(const c of list){
  assert.deepEqual([...c.grades],['5~6학년군']);assert.equal(c.code6??c.code,'[6체01-02]');assert.ok(c.prints?.includes('fitness-record'),c.id);
  const all=JSON.stringify(c).replace(/(?:순위|등수)[^.]{0,20}않/g,'');
  // 심장 박동 탐험은 맥박을 세지 않고 느끼기만 한다(round 209).
  const look=c.id==='course-fit-cardio'?/느끼|느껴/:/재/;
  assert.ok(c.stages.some(s=>look.test(s.title))&&c.stages.some(s=>/다시/.test(s.title))&&/수준|단계/.test(all),c.id);
  assert.doesNotMatch(all,/체력이 (는|늘)|기록이 (반드시|꼭) (는|늘)|1등|꼴찌|순위|등수/,c.id);
 }
 const sheet=RECORD_SHEETS.find(s=>s.id==='fitness-record')!;assert.ok(!sheet.columns.some(c=>/이름/.test(c.label)));
 assert.ok(sheet.columns.reduce((n,c)=>n+c.width,0)<=180,'A4 세로 폭에 들어간다');
});

test('새 활동은 갈래와 자리 그림이 있다',()=>{
 for(const c of [...pack('long'),...pack('fitness')])assert.notEqual(activityGroup(GAMES.find(g=>g.type===c.id)!),undefined,c.id);
 for(const c of pack('long').filter(c=>c.id!=='course-long-rhythm'))assert.ok(LAYOUTS[c.id],c.id);
});

test('오늘 수업: 단계별 활동은 고를 수 있지만 앱이 먼저 권하지 않고, 걸리는 시간을 알려 준다',()=>{
 let picked=0;
 for(const grade of ['3~4학년군','5~6학년군'] as const)for(const space of TODAY_SPACES){
  const courses=mainCandidates(grade,space).filter(m=>m.kind==='course');
  assert.equal(mainCandidates(grade,space,true).filter(m=>m.kind==='course').length,0,'준비물 없이 하기에는 없다');
  for(let seed=0;seed<20;seed++)assert.ok(mainOrder(grade,space,false,seed).every(m=>m.kind!=='course'));
  for(const m of courses){
   picked++;assert.ok(m.gear.length>0,m.id);assert.ok(courseTime(m.id)!>=10,m.id);
   const plan=buildTodayPlan({...DEFAULT_TODAY,grade,space,mainId:m.id},3),main=plan.stages.find(s=>s.kind==='main')!;
   assert.equal(main.gameId,m.id);assert.match(stagePlanText(main),/^단계별로 · 약 \d+분$/);
  }
 }
 assert.ok(picked>=20,`${picked}`);assert.equal(courseTime('sig-boss-raid'),undefined);assert.equal(mainOf('course-out-map'),undefined,'미리 지점 카드를 붙여야 하는 지도 찾기는 뺀다');
 for(const grade of ['3~4학년군','5~6학년군'] as const)assert.ok(buildWeekPlan({...DEFAULT_TODAY,grade},8,EMPTY_PROGRESS,'2026-11-23').lessons.every(l=>mainOf(l.mainId)?.kind!=='course'));
});

test('빙고 문제 예순: 겹치지 않고, 보기 셋이 서로 다르다',()=>{
 assert.equal(BINGO_QUIZ.length,60);assert.equal(MORE_BINGO_QUIZ.length,35);
 assert.equal(new Set(BINGO_QUIZ.map(q=>q.prompt)).size,60);
 for(const q of MORE_BINGO_QUIZ){
  assert.equal(q.wrong.length,2,q.prompt);assert.equal(new Set([q.answer,...q.wrong]).size,3,q.prompt);
  assert.ok(q.prompt.endsWith('?')&&q.prompt.length<=32&&[q.answer,...q.wrong].every(x=>x.length<=18),q.prompt);
  assert.ok(!EXAMPLE_QUESTIONS.some(e=>e.prompt===q.prompt),q.prompt);
 }
});

test('장면 카드 서른: 번호와 제목이 겹치지 않고, 세 장면으로 이어진다',()=>{
 assert.equal(SCENE_CARDS.length,30);assert.equal(new Set(SCENE_CARDS.map(c=>c.id)).size,30);assert.equal(new Set(SCENE_CARDS.map(c=>c.title)).size,30);
 for(const c of SCENE_CARDS)assert.equal(c.hint.split(' → ').length,3,c.title);
});

test('신호 카드 열두 장: 모두 규칙과 읽을 말이 있고, 어느 판에서나 신호마다 할 동작이 규칙에 적혀 있다',()=>{
 assert.equal(SIGNAL_CARDS.length,12);assert.equal(new Set(SIGNAL_CARDS.map(c=>c.id)).size,12);
 for(const c of SIGNAL_CARDS){
  assert.ok(c.rule&&c.seatedRule&&c.say,c.id);
  assert.doesNotMatch(c.seatedRule,/뛰기|걷기|한 걸음/,`${c.id}: 앉아서 하는 규칙`);
  for(const s of c.signals??[]){
   assert.ok(POSES.includes(s.pose));
   if(c.id==='step')continue;
   if(c.id==='body'){assert.ok(c.rule.includes(s.say));continue;}
   assert.ok(c.rule.includes(`${s.say} = `),`${c.id} ${s.say}`);assert.ok(c.seatedRule.includes(`${s.say} = ${s.seated??s.do}`),`${c.id} ${s.say}`);assert.ok(c.rule.includes(s.do),`${c.id} ${s.say}`);
  }
 }
 const ctx=(seed:number,index:number,seated:boolean)=>({phase:'play' as const,index,seed,reversed:false,frozen:false,seated,teams:2,state:{} as never});
 const seen=new Set<string>();
 for(let seed=1;seed<=60;seed++)for(const seated of [false,true])playCards(seed).forEach((card,k)=>{for(let i=1;i<6;i++){const cue=signalCaptainCue(ctx(seed,k*6+i,seated));seen.add(card.id);assert.ok(cue.text&&cue.say&&cue.pose&&cue.move,card.id);if(seated)assert.doesNotMatch(`${cue.sub}${cue.move}`,/콩콩 뛰기|한 걸음/,card.id);}});
 assert.equal(seen.size,11);
});
