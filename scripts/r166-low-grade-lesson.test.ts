import test from 'node:test';
import assert from 'node:assert/strict';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {activityFit} from '../src/domain/activityFit';
import {LOW_PLAYS,LOW_PLAY_BY_ID,lowPlayNeedsGear} from '../src/domain/lowPlays';
import {KID_MOVES} from '../src/presentation/components/low/kidPoses';
import {isLowOnly} from '../src/domain/featuredGames';
import {STAMPS_PER_BOARD,STAMP_BOARDS,countsForStamp,stampLine,stampView} from '../src/domain/lowStamps';
import {EMPTY_PROGRESS,type ClassProgress} from '../src/domain/classProgress';
import {buildWeekPlan} from '../src/domain/weekPlan';
import {CLASSROOM_SPACE,DEFAULT_TODAY,GYM_SPACE,LOW_STAGE_MINUTES,TODAY_MINUTES,TODAY_SPACES,advanceRun,buildTodayPlan,isShortLesson,isShortRun,lowPlayCandidates,lowRainTargets,mainCandidates,parseRun,rainTargets,stagePath,stagePlanText,startRun,swapLowToSpace,type TodaySettings} from '../src/domain/todayLesson';

const BY_ID=new Map(AVAILABLE_GAMES.map(g=>[g.type,g]));
const low=(rest:Partial<TodaySettings>={}):TodaySettings=>({...DEFAULT_TODAY,grade:'1~2학년',...rest});
const SEEDS=[0,1,2,3,7,42,12345,999999];

test('1~2학년 수업: 5~7분 놀이를 4~7개 잇고 시간의 합이 고른 수업 시간과 같다',()=>{
 for(const minutes of TODAY_MINUTES){
  const m=LOW_STAGE_MINUTES[minutes],each=[m.warmup,...m.plays,m.cooldown];
  assert.equal(each.reduce((a,b)=>a+b,m.reflect),minutes);assert(each.every(n=>n>=5&&n<=7));assert.equal(each.length,{30:4,40:6,45:7}[minutes]);
 }
});
test('모든 장소·시간에서 그곳에서 할 수 있는 놀이만 고르고, 한 수업에 같은 묶음이 겹치지 않는다',()=>{
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const seed of SEEDS){
  const s=low({space,minutes}),plan=buildTodayPlan(s,seed);
  assert.deepEqual(plan,buildTodayPlan(s,seed),'같은 씨앗이면 같은 수업');
  assert.deepEqual(plan.stages.map(x=>x.kind),['warmup',...LOW_STAGE_MINUTES[minutes].plays.map(()=>'play'),'cooldown','reflect']);
  assert.equal(plan.stages.reduce((a,x)=>a+x.minutes,0),minutes);
  // 놀이 한 번은 2~3분이라, 몇 번 해야 계획한 시간이 되는지 함께 적는다.
  assert.match(stagePlanText(plan.stages[0]),new RegExp(`^한 번 약 [23]분 · [12]번 · 약 ${plan.stages[0].minutes}분$`));
  const ids=plan.stages.flatMap(x=>x.gameId??[]);assert.equal(new Set(ids).size,ids.length);
  for(const id of ids){const g=BY_ID.get(id)!;assert(g,id);assert(g.grades.includes('1~2학년'),id);assert(activityFit(g).spaces.includes(space),`${id} ${space}`);}
  const packs=plan.stages.filter(x=>x.kind==='play').map(x=>LOW_PLAY_BY_ID.get(x.gameId!)!.pack);assert.equal(new Set(packs).size,packs.length);
  for(const st of plan.stages){const p=LOW_PLAY_BY_ID.get(st.gameId??'');if(p&&st.kind==='play'&&lowPlayNeedsGear(p))assert.match(st.note,/준비물:/,`${p.id} 준비물을 미리 알린다`);}
  assert.deepEqual(parseRun(JSON.parse(JSON.stringify(startRun(plan,1)))),startRun(plan,1),'새로고침해도 이어진다');
 }
 for(const space of TODAY_SPACES)for(const pack of ['animal','street','story','ball','learn'] as const)assert(lowPlayCandidates(pack,space).length>=2,`${pack} ${space}`);
});
test('본게임을 직접 고르면 전처럼 본게임 하나를 길게 하고, 여러 차시로 짜도 짧은 놀이를 이으며, 다른 학년은 그대로다',()=>{
 const main=mainCandidates('1~2학년',TODAY_SPACES[0])[0];
 assert(!isShortLesson(low({mainId:main.id})));assert.equal(buildTodayPlan(low({mainId:main.id}),1).stages[1].gameId,main.id);
 assert(isShortLesson(low({mainId:'없는 게임'})));assert(!isShortLesson(DEFAULT_TODAY));
 for(const l of buildWeekPlan(low(),3,EMPTY_PROGRESS,'2026-12-21').lessons)assert.deepEqual(l.plan.stages.map(x=>x.kind),['warmup','play','play','play','play','cooldown','reflect']);
 for(const l of buildWeekPlan(DEFAULT_TODAY,3,EMPTY_PROGRESS,'2026-12-21').lessons)assert.equal(l.plan.stages[1].kind,'main');
});
test('비 오는 날: 남은 놀이 가운데 그곳에서 못 하는 것만 바꾸고, 마친 단계는 그대로 둔다',()=>{
 let swapped=0;
 for(const seed of SEEDS){
  const field=startRun(buildTodayPlan(low({space:'운동장'}),seed),1000);
  assert(isShortRun(field));assert.deepEqual(rainTargets(field),[]);assert.deepEqual(lowRainTargets(field),[GYM_SPACE,CLASSROOM_SPACE]);
  const run=advanceRun(field,'done',2000),next=swapLowToSpace(run,CLASSROOM_SPACE);
  assert.equal(next.plan.settings.space,CLASSROOM_SPACE);assert.deepEqual(next.plan.stages[0],run.plan.stages[0]);
  for(const [i,s] of next.plan.stages.entries()){
   if(i<1||!s.gameId)continue;
   assert(activityFit(BY_ID.get(s.gameId)!).spaces.includes(CLASSROOM_SPACE),s.gameId);assert(stagePath(s,2));
   const before=run.plan.stages[i];
   if(activityFit(BY_ID.get(before.gameId!)!).spaces.includes(CLASSROOM_SPACE))assert.deepEqual(s,before);else swapped++;
  }
  const ids=next.plan.stages.flatMap(x=>x.gameId??[]);assert.equal(new Set(ids).size,ids.length);
  assert(parseRun(JSON.parse(JSON.stringify(next))));assert.deepEqual(lowRainTargets(next),[]);
 }
 assert(swapped>0,'바뀌는 경우를 실제로 보았다');
});
test('골목놀이는 빠지는 사람이 없고, 배우기는 화면과 같은 쪽으로 움직인다',()=>{
 const text=(p:typeof LOW_PLAYS[number])=>[p.goal,...p.rules,...p.steps.flatMap(s=>[s.cue,s.say]),p.easy,p.hard,...p.safety].join(' ');
 for(const p of LOW_PLAYS.filter(x=>x.pack==='street'))assert.doesNotMatch(text(p),/술래|탈락|아웃|진 사람|벌칙/,p.id);
 for(const id of ['low-learn-side','low-learn-clock'])assert(LOW_PLAY_BY_ID.get(id)!.rules.includes('화면과 같은 쪽을 해요.'),id);
 // 화면 왼쪽(x가 작은 쪽)이 학생의 왼쪽이다.
 assert(KID_MOVES.handLeft.b.lHand[1]<0&&KID_MOVES.handLeft.b.lHand[0]<50);assert(KID_MOVES.handRight.b.rHand[1]<0&&KID_MOVES.handRight.b.rHand[0]>50);
 assert(KID_MOVES.footLeft.b.lFoot[0]<30&&KID_MOVES.footRight.b.rFoot[0]>70);
 // 시계: 긴바늘은 12, 짧은바늘은 3시 오른쪽·9시 왼쪽·6시 아래.
 assert(KID_MOVES.clock3.a.rHand[0]>90&&KID_MOVES.clock9.a.lHand[0]<10&&KID_MOVES.clock6.a.rHand[1]>75);
 for(const k of ['clock3','clock6'] as const)assert(KID_MOVES[k].a.lHand[1]<0);assert(KID_MOVES.clock9.a.rHand[1]<0);
});
test('모으기와 가르기: 두 수를 더한 값이 바로 뒤의 답과 맞다',()=>{
 const steps=LOW_PLAY_BY_ID.get('low-learn-split')!.steps;
 for(const [i,s] of steps.entries()){
  const m=s.emoji.match(/^(\d)\+(\d)$/);if(!m)continue;
  const sum=Number(m[1])+Number(m[2]),after=steps[i+1]?.emoji;
  if(/^\d$/.test(after??''))assert.equal(Number(after),sum,s.emoji);else assert.equal(sum,4,`${s.emoji}는 4를 가른 것`);
 }
});
const plays=(n:number,id='low-animal-parade'):ClassProgress=>({...EMPTY_PROGRESS,plays:Array.from({length:n},(_,i)=>({id,at:i+1}))});
test('도장판: 그림마다 12조각이고 조각 이름과 자리가 겹치지 않는다',()=>{
 for(const b of STAMP_BOARDS){
  assert.equal(b.pieces.length,STAMPS_PER_BOARD,b.id);assert.equal(new Set(b.pieces.map(p=>p.name)).size,STAMPS_PER_BOARD);assert.equal(new Set(b.pieces.map(p=>p.emoji)).size,STAMPS_PER_BOARD,b.id);
  for(const p of b.pieces)assert(p.x>=8&&p.x<=92&&p.y>=10&&p.y<=90,`${b.id} ${p.name}`);
  for(const [i,p] of b.pieces.entries())for(const q of b.pieces.slice(i+1))assert(Math.hypot((p.x-q.x)*1.6,p.y-q.y)>=14,`${b.id}: ${p.name}·${q.name}`);
 }
});
test('도장판: 1~2학년만 하는 놀이만 세고, 다 채우면 완성한 그림을 보여 준 뒤 새 그림으로 넘어간다',()=>{
 assert(LOW_PLAYS.every(p=>countsForStamp(p.id)));assert.equal(AVAILABLE_GAMES.filter(g=>countsForStamp(g.type)).length,AVAILABLE_GAMES.filter(isLowOnly).length);
 assert(!countsForStamp('sig-signal-captain'));assert.equal(stampView(plays(5,'sig-signal-captain')).total,0);
 const none=stampView(EMPTY_PROGRESS);assert.equal(none.filled,0);assert(!none.complete);assert.match(stampLine(none),/첫 그림/);
 const five=stampView(plays(5),5);assert.deepEqual([five.filled,five.no,five.fresh],[5,1,[4]]);assert.match(stampLine(five),/7개만 더/);
 const full=stampView(plays(12),11);assert(full.complete);assert.deepEqual([full.filled,full.no,full.finished,full.fresh],[12,1,1,[10,11]]);assert.equal(stampLine(full),STAMP_BOARDS[0].done);
 const next=stampView(plays(13),12);assert.deepEqual([next.filled,next.no,next.fresh,next.board.id],[1,2,[0],STAMP_BOARDS[1].id]);
 assert.equal(stampView(plays(12*STAMP_BOARDS.length+1)).board.id,STAMP_BOARDS[0].id,'그림을 다 쓰면 처음 그림부터');
});
