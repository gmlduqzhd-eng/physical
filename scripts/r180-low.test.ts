// 1~2학년 얼음 놀이와 교실 수업(계산): 멈추는 때를 흩은 한 판, 교실에서 빠진 놀이, 겹치지 않는 수업, 두 번까지만 되풀이, 책상 두는 법.
import test from 'node:test';
import assert from 'node:assert/strict';
import {activityFit} from '../src/domain/activityFit';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {EMPTY_PROGRESS} from '../src/domain/classProgress';
import {LOW_DESKS,desksFor} from '../src/domain/lowDesks';
import {LOW_PLAYS,LOW_PLAY_BY_ID,isFreezeStep,lowPlayNeedsGear,lowPlaySeconds,lowWatchSeconds} from '../src/domain/lowPlays';
import {LOW_MIX_GAP,LOW_MIX_ICES,LOW_MIX_MOVE,lowRun,lowRunLength,lowRunSeconds} from '../src/domain/lowRun';
import {lowPlayResult} from '../src/domain/lowPlayResult';
import {parseLowResume} from '../src/application/playResume';
import {
 CLASSROOM_SPACE,DEFAULT_TODAY,FIELD_SPACE,GYM_SPACE,LOW_MAX_ROUNDS,LOW_SETUP_SECONDS,LOW_STAGE_MINUTES,LOW_TURN_SECONDS,TODAY_MINUTES,TODAY_SPACES,
 advanceRun,buildTodayPlan,currentStage,isShortRun,lowAgain,lowLessonPace,lowPlayCandidates,lowRainTargets,lowStageRounds,pacedStage,pacedStages,parseRun,planDesks,stageCandidates,startRun,swapLowToSpace,todayPlan,type TodayPlan,type TodaySettings,
} from '../src/domain/todayLesson';
import {buildWeekPlan} from '../src/domain/weekPlan';

const FREEZE=LOW_PLAY_BY_ID.get('low-animal-freeze')!,SEEDS=400,MIN=60_000,T0=new Date(2026,11,21,10,0).getTime();
const GRADE='1~2학년' as TodaySettings['grade'];
const low=(over:Partial<TodaySettings>={}):TodaySettings=>({...DEFAULT_TODAY,grade:GRADE,space:CLASSROOM_SPACE,...over});
const ids=(plan:TodayPlan)=>plan.stages.flatMap(s=>s.gameId??[]);
const ONLY_WIDE=['low-street-gate','low-street-circle'];

// ── 동물 얼음 놀이 한 판 ──────────────────────────────

test('얼음 놀이: 같은 씨앗이면 늘 같은 판, 씨앗이 다르면 차례와 멈추는 때가 다르다',()=>{
 for(const seed of [0,1,77,2**32-1])assert.deepEqual(lowRun(FREEZE,seed),lowRun(FREEZE,seed));
 const moves=(seed:number)=>lowRun(FREEZE,seed).filter(s=>!isFreezeStep(s)),keys=(f:(s:number)=>string)=>new Set(Array.from({length:SEEDS},(_,seed)=>f(seed))).size;
 assert.ok(keys(seed=>moves(seed).map(s=>s.seconds).join())>SEEDS*.9,'움직이는 시간');assert.ok(keys(seed=>moves(seed).map(s=>s.at).join())>SEEDS*.5,'동물 차례');
 // 첫 얼음이 나오는 때도 한곳에 몰리지 않는다: 4~11초가 모두 나오고, 한 값이 절반을 넘지 않는다.
 const first=Array.from({length:SEEDS},(_,seed)=>moves(seed)[0].seconds),count=(n:number)=>first.filter(x=>x===n).length;
 for(let n=LOW_MIX_MOVE.min;n<=LOW_MIX_MOVE.max;n++)assert.ok(count(n)>0&&count(n)<SEEDS/2,`${n}초 ${count(n)}번`);
});

test('얼음 놀이: 움직이는 시간은 4~11초, 바로 앞과 비슷한 길이·같은 동물이 이어지지 않고, 동물이 모두 나온다',()=>{
 const animals=FREEZE.steps.flatMap((s,i)=>isFreezeStep(s)?[]:[i]),whole=lowPlaySeconds(FREEZE);
 assert.deepEqual({...LOW_MIX_MOVE},{min:4,max:11});assert.ok(LOW_MIX_GAP>=2);
 for(let seed=0;seed<SEEDS;seed++){
  const run=lowRun(FREEZE,seed);assert.equal(run.length,lowRunLength(FREEZE));assert.equal(run.length,LOW_MIX_ICES*2);
  // 움직이기와 얼음이 번갈아 나오고, 얼음 말은 그 동물의 것이다. 번호(at)는 자료의 자리라 해 본 동작을 그대로 센다.
  run.forEach((s,i)=>{assert.equal(isFreezeStep(s),i%2===1);assert.equal(s.cue,FREEZE.steps[s.at].cue);assert.equal(s.say,FREEZE.steps[s.at].say);if(i%2)assert.equal(s.at,run[i-1].at+1);});
  const moves=run.filter(s=>!isFreezeStep(s));
  for(const [i,m] of moves.entries()){
   assert.ok(m.seconds>=LOW_MIX_MOVE.min&&m.seconds<=LOW_MIX_MOVE.max,`${seed}: ${m.seconds}초`);
   if(i){assert.ok(Math.abs(m.seconds-moves[i-1].seconds)>=LOW_MIX_GAP,`${seed}: ${moves[i-1].seconds}→${m.seconds}`);assert.notEqual(m.at,moves[i-1].at);}
  }
  assert.deepEqual([...new Set(moves.map(m=>m.at))].sort((a,b)=>a-b),animals,'동물이 모두 나온다');assert.equal(new Set(moves.slice(0,animals.length).map(m=>m.at)).size,animals.length,'모두 한 번씩 나온 뒤에 다시 부른다');
  // 한 판의 길이는 수업 시간 계산(lowPlaySeconds)과 10% 안에서 같다.
  assert.equal(lowRunSeconds(run),run.reduce((n,s)=>n+s.seconds+lowWatchSeconds(s),0));
  assert.ok(Math.abs(lowRunSeconds(run)-whole)<=whole*.1,`${seed}: ${lowRunSeconds(run)}초 / ${whole}초`);
 }
});

test('섞지 않는 놀이는 자료에 적힌 차례와 시간 그대로다',()=>{
 for(const p of LOW_PLAYS.filter(x=>!x.mix&&!x.bear)){assert.deepEqual(lowRun(p,5),p.steps.map((s,at)=>({...s,at})),p.id);assert.equal(lowRunLength(p),p.steps.length);}
 assert.deepEqual(LOW_PLAYS.filter(p=>p.mix).map(p=>p.id),[FREEZE.id]);
});

test('얼음 놀이 글: 멈추는 때를 미리 알려 주는 옛 설명이 없다',()=>{
 const game=AVAILABLE_GAMES.find(g=>g.type===FREEZE.id)!;
 const said=JSON.stringify([FREEZE.goal,FREEZE.rules,FREEZE.easy,FREEZE.hard,FREEZE.seated,FREEZE.steps.map(s=>[s.cue,s.say]),game]);
 assert.doesNotMatch(said,/\d+\s*초|곧 얼음|다음은 얼음|차례대로/);assert.match(FREEZE.rules.join(' '),/언제 멈출지 몰라요/);
 // 가짜 신호('어름', '얼룩말' 같은 것)는 넣지 않는다: 멈추라는 말은 모두 '얼음!'이고 다른 말에는 '얼'이나 '멈'이 없다.
 for(const s of FREEZE.steps)if(isFreezeStep(s))assert.match(s.cue,/얼음!$/);else assert.doesNotMatch(s.cue+s.say,/얼|멈/);
});

test('이어 하기: 씨앗까지 읽어 하던 판을 그대로 잇고, 씨앗이 없는 예전 값도 읽는다',()=>{
 const data={done:[0,1,9],round:0,hard:false,seated:true,slow:false,movedMs:9000},steps=FREEZE.steps.length,run=lowRunLength(FREEZE);
 const back=parseLowResume({step:12,data:{...data,seed:4_000_000_000}},steps,run)!;assert.equal(back.step,12);assert.equal(back.seed,4_000_000_000);assert.deepEqual(back.done,[0,1,9]);
 assert.deepEqual(lowRun(FREEZE,back.seed!),lowRun(FREEZE,4_000_000_000));
 const old=parseLowResume({step:3,data},steps,run)!;assert.equal(old.step,3);assert.equal('seed' in old,false);
 for(const seed of [-1,1.5,2**32,'7',null])assert.equal('seed' in parseLowResume({step:3,data:{...data,seed}},steps,run)!,false,String(seed));
 assert.equal(parseLowResume({step:run,data},steps,run),null);assert.deepEqual(parseLowResume({step:3,data:{...data,done:[0,steps,99]}},steps,run)!.done,[0],'자료에 없는 번호는 버린다');
 // 섞지 않는 놀이는 전처럼 자료의 동작 수까지만 받는다.
 assert.equal(parseLowResume({step:steps,data},steps),null);
 assert.ok(lowPlayResult(FREEZE,{done:steps,seated:false,movedMs:60_000,confirmed:true}));
});

// ── 교실에서 하지 않는 놀이 ──────────────────────────────

test('대문 놀이와 손잡고 둥글게는 교실에서 권하지 않는다: 활동 찾기·후보·비 오는 날·수업이 모두 같은 답이다',()=>{
 for(const id of ONLY_WIDE){
  const spaces=activityFit(AVAILABLE_GAMES.find(g=>g.type===id)!).spaces;assert.ok(!spaces.includes(CLASSROOM_SPACE),id);assert.ok(spaces.includes(GYM_SPACE)&&spaces.includes(FIELD_SPACE),`${id}: 넓은 곳에서는 그대로`);
  assert.ok(lowPlayCandidates('street',GYM_SPACE).some(p=>p.id===id));assert.ok(!lowPlayCandidates('street',CLASSROOM_SPACE).some(p=>p.id===id));
 }
 assert.equal(lowPlayCandidates('street',CLASSROOM_SPACE,true).length,0,'교실의 준비물 없는 골목놀이는 없다(그래서 그 묶음은 건너뛴다)');
});

/** 교실의 놀이 자리에 오는 동물 놀이: 자리에서 바로 하는 것과, 책상을 밀고 하는 동물 얼음 놀이. */
const AT_SEAT=(id:string)=>LOW_DESKS.get(id)==='keep'||id==='low-animal-freeze';
test('비 오는 날 교실로: 못 하는 놀이는 자리에서 바로 할 수 있는 놀이로 바뀌고, 겹치지 않는다',()=>{
 let swapped=0;
 for(const from of [GYM_SPACE,FIELD_SPACE])for(const noGear of [undefined,true] as const)for(const minutes of TODAY_MINUTES)for(let seed=0;seed<SEEDS;seed++){
  const run=startRun(buildTodayPlan(low({space:from,minutes,noGear}),seed),T0);assert.ok(lowRainTargets(run).includes(CLASSROOM_SPACE));
  const next=swapLowToSpace(run,CLASSROOM_SPACE),list=ids(next.plan),why=`${from} ${minutes} ${noGear} ${seed}: ${list}`;
  assert.equal(new Set(list).size,list.length,why);assert.equal(next.plan.stages.length,run.plan.stages.length);
  for(const [i,s] of next.plan.stages.entries())if(s.gameId){
   assert.ok(activityFit(AVAILABLE_GAMES.find(g=>g.type===s.gameId)!).spaces.includes(CLASSROOM_SPACE),`${why} → ${s.gameId}`);assert.equal(s.minutes,run.plan.stages[i].minutes);
   if(ONLY_WIDE.includes(run.plan.stages[i].gameId!)){swapped++;if(noGear)assert.ok(AT_SEAT(s.gameId),why);}
  }
 }
 assert.ok(swapped>50,`바꿔 본 놀이 ${swapped}개`);
});

// ── 수업 짜기 ──────────────────────────────

test('수업 짜기: 모든 장소·시간·준비물에서 씨앗 400개 모두 오류 없이 짜이고, 한 수업에 같은 놀이가 두 번 나오지 않는다',()=>{
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const noGear of [undefined,true] as const)for(let seed=0;seed<SEEDS;seed++){
  const settings=low({space,minutes,noGear}),plan=buildTodayPlan(settings,seed),why=`${space} ${minutes} ${noGear??false} ${seed}`,list=ids(plan);
  assert.equal(plan.stages.reduce((n,s)=>n+s.minutes,0),minutes,why);assert.equal(plan.stages.length,LOW_STAGE_MINUTES[minutes].plays.length+3,why);
  assert.equal(new Set(list).size,list.length,`${why}: ${list}`);assert.deepEqual(plan.stages.map(s=>s.kind),['warmup',...LOW_STAGE_MINUTES[minutes].plays.map(()=>'play'),'cooldown','reflect'],why);
  for(const id of list)assert.ok(activityFit(AVAILABLE_GAMES.find(g=>g.type===id)!).spaces.includes(space),`${why}: ${id}`);
  if(noGear)for(const id of list){const p=LOW_PLAY_BY_ID.get(id);assert.ok(!p||!lowPlayNeedsGear(p),`${why}: ${id}`);}
  if(space===CLASSROOM_SPACE)for(const s of plan.stages)if(s.kind==='play'&&LOW_PLAY_BY_ID.get(s.gameId!)!.pack==='animal')assert.ok(AT_SEAT(s.gameId!),`${why}: 놀이 자리의 동물 놀이는 자리에서 바로 하는 것과 동물 얼음 놀이뿐`);
 }
});

test('수업 짜기: 지난 수업의 놀이를 빼고 골라도 오류와 겹침이 없다',()=>{
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const noGear of [undefined,true] as const){
  const settings=low({space,minutes,noGear});let history:string[]=[];
  for(let day=1;day<=28;day++){const plan=todayPlan(`2026-12-${String(day).padStart(2,'0')}`,settings,day%3,0,history),list=ids(plan);assert.equal(new Set(list).size,list.length,`${space} ${minutes} ${noGear} ${day}: ${list}`);history=[...list,...history];}
 }
});

test('시간: 같은 놀이는 많아야 두 번, 합은 고른 시간과 같고 단계마다 남거나 모자라는 시간이 2분을 넘지 않는다',()=>{
 assert.equal(LOW_MAX_ROUNDS,2);
 for(const minutes of TODAY_MINUTES){const m=LOW_STAGE_MINUTES[minutes];assert.equal(m.warmup+m.cooldown+m.reflect+m.plays.reduce((a,b)=>a+b,0),minutes);for(const n of [m.warmup,...m.plays])assert.ok(n>=5&&n<=7,`${minutes}: ${n}분`);}
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const noGear of [undefined,true] as const)for(let seed=0;seed<SEEDS;seed++)
  for(const s of buildTodayPlan(low({space,minutes,noGear}),seed).stages){
   const p=s.gameId?LOW_PLAY_BY_ID.get(s.gameId):undefined;if(!p)continue;
   const rounds=lowStageRounds(s),used=(LOW_SETUP_SECONDS+rounds*(lowPlaySeconds(p)+LOW_TURN_SECONDS))/60;assert.ok(rounds===2,`${p.id} ${s.minutes}분: ${rounds}번`);
   assert.ok(Math.abs(s.minutes-used)<=2,`${p.id} ${s.minutes}분에 ${used.toFixed(1)}분`);
  }
});

test('늦거나 이를 때: 다시 나눈 시간에서도 두 번을 넘기지 않고, 정해진 시각까지 남은 단계를 모두 넣는다',()=>{
 for(const minutes of TODAY_MINUTES)for(let seed=0;seed<40;seed++)for(const late of [-4,0,5,12]){
  let run=startRun(buildTodayPlan(low({space:GYM_SPACE,minutes}),seed),T0);
  run=advanceRun(run,'done',T0+(run.plan.stages[0].minutes+late)*MIN);
  const now=run.stageStartedAt,left=minutes-(now-T0)/MIN,stages=pacedStages(run,now).slice(run.index),stage=pacedStage(run)!;
  assert.ok(stages.reduce((n,s)=>n+s.minutes,0)<=left+.01,`${minutes} ${seed} ${late}`);
  for(const s of stages)if(s.gameId&&LOW_PLAY_BY_ID.has(s.gameId)){assert.ok(lowStageRounds(s)<=2);assert.equal(lowAgain(s,2,0),false,'두 번 했으면 넘어간다');}
  const pace=lowLessonPace(run)!;assert.equal(pace.rounds,lowStageRounds(stage));assert.equal(pace.minutes,stage.minutes);
 }
});

test('예전에 저장한 수업(놀이 셋, 7분씩)도 그대로 읽어 이어서 한다',()=>{
 const now=buildTodayPlan(low(),3),pick=['low-story-forest','low-learn-shape','low-street-gate'],stage=(id:string,kind:'warmup'|'play',minutes:number)=>{const p=LOW_PLAY_BY_ID.get(id)!;return {kind,minutes,title:p.name,gameId:id,emoji:p.emoji,note:p.goal};};
 const old={settings:now.settings,seed:3,reflection:now.reflection,stages:[stage('low-animal-parade','warmup',7),...pick.map(id=>stage(id,'play',7)),{...now.stages.at(-2)!,minutes:7},{...now.stages.at(-1)!,minutes:5}]};
 let run=parseRun(JSON.parse(JSON.stringify({plan:old,index:1,startedAt:T0,stageStartedAt:T0+7*MIN,results:[{status:'done',seconds:420}]})))!;
 assert.ok(run,'읽힌다');assert.ok(isShortRun(run));assert.equal(run.plan.stages.length,6);assert.deepEqual(ids(run.plan).slice(1,4),pick,'교실에서 빠진 놀이가 들어 있던 수업도 바꾸지 않는다');
 for(let i=1;i<6;i++){const s=pacedStage(run)!;assert.ok(s.minutes>0,`${i}번째 단계`);if(s.gameId&&LOW_PLAY_BY_ID.has(s.gameId)){assert.ok(lowStageRounds(s)<=2);assert.ok(lowLessonPace(run)!.rounds<=2);}run=advanceRun(run,'done',run.stageStartedAt+s.minutes*MIN);}
 assert.equal(currentStage(run),undefined);assert.ok(run.finishedAt!-T0<=40*MIN+1);
});

test('여러 차시: 모든 장소·시간·준비물·차시 수에서 차시마다 겹치는 놀이가 없고, 교실에는 넓은 곳 놀이가 없다',()=>{
 for(const week of ['2026-12-21','2027-03-08'])for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const noGear of [undefined,true] as const)for(const n of [2,4,8] as const){
  const plan=buildWeekPlan(low({space,minutes,noGear}),n,EMPTY_PROGRESS,week);assert.equal(plan.lessons.length,n);
  for(const l of plan.lessons){const list=ids(l.plan);assert.equal(new Set(list).size,list.length,`${week} ${space} ${minutes} ${noGear} ${n}`);if(space===CLASSROOM_SPACE)assert.ok(!list.some(id=>ONLY_WIDE.includes(id)));assert.equal(l.plan.stages.reduce((a,s)=>a+s.minutes,0),minutes);}
 }
});

// ── 책상 두는 법 ──────────────────────────────

test('책상: 교실에서 나올 수 있는 활동은 모두 어느 쪽인지 적혀 있고, 걷거나 던지는 놀이는 밀기다',()=>{
 const inRoom=LOW_PLAYS.filter(p=>activityFit(AVAILABLE_GAMES.find(g=>g.type===p.id)!).spaces.includes(CLASSROOM_SPACE)).map(p=>p.id),cool=[...stageCandidates('cooldown',GRADE,CLASSROOM_SPACE).map(g=>g.type),'stretch'];
 assert.deepEqual([...inRoom,...cool].filter(id=>!LOW_DESKS.has(id)),[],'빠진 활동');assert.deepEqual([...LOW_DESKS.keys()].filter(id=>!inRoom.includes(id)&&!cool.includes(id)),[],'교실에서 하지 않는 활동은 적지 않는다');
 // '걷기·날기·던지기·굴리기'가 글에 있는데 '그대로'라고 적은 놀이가 없다.
 for(const id of inRoom)if(LOW_DESKS.get(id)==='keep'){const p=LOW_PLAY_BY_ID.get(id)!;assert.ok(!lowPlayNeedsGear(p),id);for(const s of p.steps)assert.doesNotMatch(s.say,/던져|굴려|돌아다녀|누워/,`${id}: ${s.say}`);
  // 걷자고 하는 놀이는 규칙이나 그 말에 '제자리'가 있다: 책상 사이를 걸어 다니지 않게.
  const still=/제자리/.test([...p.rules,...p.safety].join(' '));for(const s of p.steps)if(/걸어/.test(s.say))assert.ok(still||/제자리/.test(s.say),`${id}: ${s.say}`);}
});

test('책상: 모두 자리에서 되는 날만 그대로, 하나라도 빈 바닥이 필요하면 밀기. 교실이 아니거나 3~6학년이면 없다',()=>{
 assert.equal(desksFor(['low-animal-fastslow','low-learn-count','low-calm-wave']),'keep');assert.equal(desksFor(['low-animal-fastslow','low-story-sea','low-calm-wave']),'push');assert.equal(desksFor(['low-animal-freeze','low-learn-count','low-calm-wave']),'push','얼음 놀이는 걸어 다닌다');assert.equal(desksFor(['없는 활동']),'push','짐작이 갈리면 밀기');
 const seen=new Set<string>();
 for(const noGear of [undefined,true] as const)for(let seed=0;seed<SEEDS;seed++){const plan=buildTodayPlan(low({minutes:30,noGear}),seed),desks=planDesks(plan)!;assert.equal(desks,ids(plan).every(id=>LOW_DESKS.get(id)==='keep')?'keep':'push');seen.add(desks);}
 assert.deepEqual([...seen].sort(),['keep','push'],'두 그림이 모두 쓰인다');
 for(const space of [GYM_SPACE,FIELD_SPACE])assert.equal(planDesks(buildTodayPlan(low({space}),1)),undefined);
 assert.equal(planDesks(buildTodayPlan({...DEFAULT_TODAY,space:CLASSROOM_SPACE},1)),undefined);
});
