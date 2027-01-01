import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {activityFit} from '../src/domain/activityFit';
import {activityDetail} from '../src/presentation/activityDetail';
import {EMPTY_PROGRESS,sportRecordId,type ClassProgress} from '../src/domain/classProgress';
import {SPORT_EVENTS} from '../src/domain/sportsClassroom';
import {sportForToday} from '../src/domain/todaySport';
import {FIELD_SPACE,mainCandidates,mainOf,mainOrder,recommendedMains} from '../src/domain/todayMains';
import {CLASSROOM_SPACE,DEFAULT_TODAY,GYM_SPACE,TODAY_GRADES,TODAY_MINUTES,TODAY_SPACES,addExtraMain,advanceRun,buildTodayPlan,currentStage,historyBefore,isShortLesson,isStageGame,localDayKey,mainPath,otherKindStep,otherMains,parsePlannedLesson,parseRun,parseTodaySettings,planGear,rainCandidates,stageRounds,startRun,swapMainKind,swapToSpace,todayPlan,todaySeed,type TodayRun,type TodaySettings} from '../src/domain/todayLesson';
import {buildWeekPlan,lessonPath,parsePinnedWeek,pinWeek,pinnedPlan,weekHeaders,weekRows} from '../src/domain/weekPlan';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const UPPER=['3~4학년군','5~6학년군'] as const,WEEK='2026-12-21';
const DAYS=Array.from({length:30},(_,i)=>localDayKey(new Date(2026,10,2+i,9).getTime()));
const mainId=(p:{stages:readonly {kind:string;gameId?:string}[]})=>p.stages.find(s=>s.kind==='main')?.gameId;
const set=(rest:Partial<TodaySettings>={}):TodaySettings=>({...DEFAULT_TODAY,...rest});
const json=(x:unknown)=>JSON.parse(JSON.stringify(x));
/** 본게임 단계에 들어간 수업. */
const atMain=(settings:TodaySettings,seed=3):TodayRun=>advanceRun(startRun(buildTodayPlan(settings,seed),1000),'done',2000);

test('본게임 후보는 실제로 있는 활동이고 학년·공간이 맞으며, 3~6학년은 어느 곳에서나 두 갈래가 모두 있다',()=>{
 const games=new Map(AVAILABLE_GAMES.map(g=>[g.type,g]));
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES){
  const list=mainCandidates(grade,space);
  assert(list.some(m=>m.kind==='screen'),`${grade} ${space}`);
  assert.equal(list.some(m=>m.kind==='tool'),grade!=='1~2학년',`${grade} ${space}`);
  assert(mainCandidates(grade,space,true).every(m=>m.kind==='screen'&&!m.gear.length));
  for(const m of list.filter(x=>x.kind==='tool')){
   const g=games.get(m.id);assert(g,m.id);
   assert(!g.grades?.length||(g.grades as readonly string[]).includes(grade));assert(activityFit(g).spaces.includes(space));
   assert(m.gear.every(x=>/· (모둠당|짝당|한 줄당)$|인원보다|^선택/.test(x)),`${m.id}: 챙길 것마다 양의 기준을 적는다 ${m.gear}`);assert(!/라운드|교대음/.test([...m.gear,m.how,...(m.rules??activityDetail(g).rules)].join()),`${m.id}: 수업 화면에 없는 라운드·교대 소리를 말하지 않는다`);assert(m.gear.length>0&&m.kit.length>0,`${m.id} 챙길 것`);
   for(const text of [m.how,m.reflection,m.seatedNote])assert(text&&text.trim().length>8,m.id);
   assert(activityDetail(g).rules.length>=2,`${m.id}: 수업 화면에 보일 규칙`);
  }
 }
});

test('본게임 순서는 두 갈래를 번갈아 두고, 운동장은 공·도구 활동부터 권한다',()=>{
 for(const grade of UPPER)for(const space of TODAY_SPACES){
  const firsts=new Set<string>();
  for(let seed=0;seed<40;seed++){
   const order=mainOrder(grade,space,false,seed);
   // round 194: 단계별 활동은 고를 수는 있지만 앱이 권하는 차례에는 넣지 않는다.
   assert.ok(order.every(m=>m.kind!=='course'));
   assert.equal(new Set(order.map(m=>m.id)).size,recommendedMains(grade,space).length,'빠지거나 겹치는 후보가 없다');
   assert.notEqual(order[0].kind,order[1].kind);firsts.add(order[0].kind);
   if(space===FIELD_SPACE)assert.equal(order[0].kind,'tool');
  }
  if(space!==FIELD_SPACE)assert.equal(firsts.size,2,`${grade} ${space}: 날에 따라 두 갈래가 모두 나온다`);
 }
});

test('지난번에 한 본게임은 오늘 권하지 않고, 실내에서는 다른 갈래를 권한다. 후보가 하나뿐이면 그대로 권한다',()=>{
 for(const grade of UPPER)for(const space of TODAY_SPACES)for(const day of DAYS)for(const last of mainCandidates(grade,space)){
  const plan=todayPlan(day,set({grade,space}),0,0,['stretch',last.id]);
  assert.notEqual(mainId(plan),last.id);
  if(space!==FIELD_SPACE)assert.notEqual(mainOf(mainId(plan))!.kind,last.kind);
 }
 // 준비물 없이 하면 화면 게임만 남지만 지난번 것은 여전히 피하고, 공·도구 활동은 나오지 않는다.
 for(const grade of UPPER)for(const space of TODAY_SPACES)for(const day of DAYS)for(let n=0;n<9;n++){
  const last=mainCandidates(grade,space,true)[0].id,plan=todayPlan(day,set({grade,space,noGear:true}),n,0,[last]);
  assert.equal(mainOf(mainId(plan))!.kind,'screen');assert.deepEqual(planGear(plan),[]);if(n===0)assert.notEqual(mainId(plan),last);
 }
 // 모두 최근에 했어도 계획은 나온다.
 const all=mainCandidates('3~4학년군',CLASSROOM_SPACE).map(m=>m.id);
 assert.notEqual(mainId(todayPlan(DAYS[0],set({space:CLASSROOM_SPACE}),0,0,all)),all[0]);
 // 갈래를 바꾸는 단추로 끝까지 넘겨도 지난번 것은 맨 뒤에 남아 있어 고를 수 있다.
 assert.equal(mainOrder('3~4학년군',CLASSROOM_SPACE,false,1,all).at(-1)!.id,all[0]);
});

test('지난 기록은 오늘 0시보다 앞선 것만 본다: 오늘 기록해도 오늘 계획은 그대로다',()=>{
 const day='2026-11-05',noon=new Date(2026,10,5,12).getTime(),DAY=86400000;
 const past=[{id:'target',at:noon-DAY},{id:'exp-phone-33',at:noon-3*DAY},{id:'target',at:noon-5*DAY}];
 assert.deepEqual(historyBefore(past,day),['target','exp-phone-33']);
 assert.deepEqual(historyBefore([...past,{id:'sig-boss-raid',at:noon},{id:'stretch',at:new Date(2026,10,5).getTime()}],day),['target','exp-phone-33']);
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES){
  const s=set({grade,space}),before=todayPlan(day,s,0,0,historyBefore(past,day));
  const played=before.stages.flatMap(x=>x.gameId?[{id:x.gameId,at:noon}]:[]);
  assert.deepEqual(todayPlan(day,s,0,0,historyBefore([...past,...played],day)),before);
  assert.notDeepEqual(todayPlan('2026-11-06',s,0,0,historyBefore([...past,...played],'2026-11-06')).stages.map(x=>x.gameId),before.stages.map(x=>x.gameId));
 }
});

test('1~2학년 짧은 놀이도 지난 시간에 한 놀이를 되도록 빼고, 모두 해 봤어도 계획이 나온다',()=>{
 for(const space of TODAY_SPACES)for(const noGear of [undefined,true])for(const minutes of TODAY_MINUTES){
  const s=set({grade:'1~2학년',space,noGear,minutes});assert(isShortLesson(s));
  let history:string[]=[];
  for(const day of DAYS){
   const ids=todayPlan(day,s,0,0,history).stages.flatMap(x=>x.gameId?[x.gameId]:[]),last=new Set(history.slice(0,ids.length));
   if(history.length)assert(ids.filter(id=>last.has(id)).length<=1,`${space} ${day}: ${ids.join()}`);
   if(noGear)assert.deepEqual(planGear(todayPlan(day,s,0,0,history)),[]);
   history=[...new Set([...ids,...history])];
  }
 }
});

test('한 번에 다른 갈래로 바꾸고, 준비·정리운동은 그대로다. 다른 활동으로를 누르면 본게임도 바뀐다',()=>{
 for(const grade of UPPER)for(const space of TODAY_SPACES)for(const day of DAYS.slice(0,10)){
  const s=set({grade,space}),a=todayPlan(day,s,0,0,[]),step=otherKindStep(day,s,0,0,[],mainId(a));
  assert(step!==undefined);
  const b=todayPlan(day,s,0,step,[]);
  assert.notEqual(mainOf(mainId(a))!.kind,mainOf(mainId(b))!.kind);assert.equal(b.reflection,mainOf(mainId(b))!.reflection);
  for(const kind of ['warmup','cooldown'])assert.deepEqual(b.stages.find(x=>x.kind===kind),a.stages.find(x=>x.kind===kind));
  assert.notEqual(mainId(todayPlan(day,s,1,0,[])),mainId(a));
  assert.equal(otherKindStep(day,{...s,noGear:true},0,0,[],mainId(todayPlan(day,{...s,noGear:true},0,0,[]))),undefined,'화면 게임만 있으면 바꾸기가 없다');
 }
 for(const minutes of TODAY_MINUTES)for(const teams of [1,2,3,4])for(const step of [0,1])assert.equal(mainId(todayPlan(DAYS[0],set({minutes,teams}),1,step,[])),mainId(todayPlan(DAYS[0],set(),1,step,[])),'시간·팀 수를 바꿔도 본게임은 그대로');
 const chosen=todayPlan(DAYS[0],set({mainId:'target'}),4,2,['target']);
 assert.equal(mainId(chosen),'target','직접 고른 본게임이 먼저다');
 assert.notEqual(mainId(todayPlan(DAYS[0],set({mainId:'target',noGear:true}),0,0,[])),'target','준비물 없이 하면 공 활동은 고를 수 없다');
});

test('여러 차시 계획: 두 갈래가 섞이고, 어떤 기록이 있어도 연 차시가 계획표와 똑같고, 준비물이 표에 나온다',()=>{
 const progress:ClassProgress={...EMPTY_PROGRESS,plays:[{id:'target',at:10,play:'a'},{id:'sig-boss-raid',at:20,play:'b'}]};
 for(const grade of UPPER)for(const space of TODAY_SPACES)for(const noGear of [undefined,true])for(const p of [EMPTY_PROGRESS,progress]){
  const plan=buildWeekPlan(set({grade,space,noGear}),8,p,WEEK),pin=parsePinnedWeek(JSON.parse(JSON.stringify(pinWeek(plan,1000))),WEEK,parseTodaySettings);assert(pin);
  for(const l of [...plan.lessons,...pinnedPlan(pin).lessons]){
   const open=parsePlannedLesson(new URL(lessonPath(l),'https://x.test').searchParams);assert(open);
   assert.deepEqual(buildTodayPlan(open.settings,open.seed).stages,l.plan.stages);assert.equal(mainId(l.plan),plan.lessons[l.no-1].mainId);
  }
  const kinds=plan.lessons.slice(0,4).map(l=>mainOf(l.mainId)!.kind);
  if(noGear)assert(plan.lessons.every(l=>mainOf(l.mainId)!.kind==='screen'));else assert(kinds.includes('tool'));
  if(!noGear&&space!==FIELD_SPACE)assert(kinds.includes('screen'));
  if(!noGear&&space===FIELD_SPACE)assert.equal(kinds[0],'tool');
  const col=weekHeaders(plan).indexOf('준비물');assert(col>0);
  weekRows(plan).forEach((r,i)=>assert.equal(r[col],mainOf(plan.lessons[i].mainId)!.gear.join(' / ')||'-'));
 }
 // 공 활동을 '준비물 없는' 차시 주소로 억지로 열 수 없다.
 const tool=lessonPath(buildWeekPlan(set({space:FIELD_SPACE}),3,EMPTY_PROGRESS,WEEK).lessons[0]).split('?')[1];
 assert(parsePlannedLesson(new URLSearchParams(tool)));assert.equal(parsePlannedLesson(new URLSearchParams(`${tool}&gear=none`)),null);
});

test('예전에 정해 둔 3~6학년 계획(화면 게임만)은 순서와 본게임이 그대로다',()=>{
 const ids=['sig-boss-raid','sig-memory-relay','sig-signal-boss'].filter(id=>mainCandidates('3~4학년군',CLASSROOM_SPACE).some(m=>m.id===id));
 assert(ids.length>=2);
 for(const noGear of [undefined,true]){
  const old={weekKey:WEEK,pinnedAt:1000,settings:{grade:'3~4학년군',space:CLASSROOM_SPACE,minutes:40,teams:2,...(noGear?{noGear}:{})},lessons:ids.map((id,i)=>({mainId:id,reason:'new',seed:i*7919+5}))};
  const pin=parsePinnedWeek(old,WEEK,parseTodaySettings);assert(pin);
  assert.deepEqual(pinnedPlan(pin).lessons.map(l=>mainId(l.plan)),ids);
 }
});

test('공·도구 본게임도 진행·저장·판 수가 대표 게임과 같고, 수업 화면으로 열린다',()=>{
 let run=atMain(set({mainId:'target'}));
 assert.equal(currentStage(run)?.gameId,'target');assert(isStageGame(run,'target'));
 assert.equal(mainPath('target',2),'/hub/screen/target?returnTo=%2Ftoday');assert.match(mainPath('sig-boss-raid',3),/^\/play\/sig-boss-raid\?returnTo=%2Ftoday&teams=3$/);
 run=addExtraMain(run,'sig-boss-raid');assert(isStageGame(run,'sig-boss-raid'));
 assert.deepEqual(parseRun(json(run)),json(run),'새로고침해도 그대로 이어진다');
 assert.equal(stageRounds(run,[{id:'target',at:1500},{id:'target',at:2500},{id:'sig-boss-raid',at:2600},{id:'stretch',at:2700}]),2,'이 단계에서 한 본게임만 센다');
});

test('결과 화면의 다른 본게임은 두세 개이고, 꺼내 둔 준비물로 할 수 있는 것만 권한다',()=>{
 for(const grade of UPPER)for(const space of TODAY_SPACES)for(const m of mainCandidates(grade,space)){
  const run=atMain(set({grade,space,mainId:m.id})),list=otherMains(run,3,m.id);
  assert(list.length>=2&&list.length<=3,`${grade} ${space} ${m.id}`);assert(!list.includes(m));
  assert(list.filter(x=>x.kind==='tool').every(x=>x.kit.every(k=>m.kit.includes(k))));
  assert(list.some(x=>x.kind==='screen'));
  assert(otherMains(atMain(set({grade,space,noGear:true}))).every(x=>x.kind==='screen'));
 }
});

test('시작한 뒤에도 갈래를 한 번에 바꾸고, 비 오는 날 바꾸기는 그대로 되며 돌아보기 질문도 맞춘다',()=>{
 const run=atMain(set({space:FIELD_SPACE,mainId:'pass-gate-rescue'})),swapped=swapMainKind(run);assert(swapped);
 const now=mainOf(currentStage(swapped)?.gameId)!;assert.equal(now.kind,'screen');assert.equal(swapped.plan.reflection,now.reflection);
 assert.equal(swapped.stageStartedAt,run.stageStartedAt);assert.deepEqual(parseRun(json(swapped)),json(swapped));
 assert.equal(swapMainKind(atMain(set({noGear:true}))),undefined);
 // 다시 누르면 처음에 고른(또는 계획한) 본게임으로 돌아온다.
 for(const space of TODAY_SPACES)for(const m of mainCandidates('5~6학년군',space)){const from=atMain(set({grade:'5~6학년군',space,mainId:m.id})),once=swapMainKind(from)!,twice=swapMainKind(once)!;assert.equal(currentStage(twice)?.gameId,m.id);assert.equal(twice.plan.reflection,m.reflection);assert.equal(currentStage(swapMainKind(twice)!)?.gameId,currentStage(once)?.gameId);}
 for(const grade of UPPER)for(const space of [GYM_SPACE,CLASSROOM_SPACE])for(const m of mainCandidates(grade,FIELD_SPACE)){
  const out=atMain(set({grade,space:FIELD_SPACE,mainId:m.id})),list=rainCandidates(out,space);
  assert(list.length>=2&&list.length<=3);assert(list.every(g=>g.kind==='screen'||g.id===m.id),'새 준비물이 드는 활동은 권하지 않는다');
  if(m.kind==='tool')assert.equal(list[0].kind,'screen');
  const pick=list.at(-1)!,moved=swapToSpace(out,pick.id,space);
  assert.equal(currentStage(moved)?.gameId,pick.id);assert.equal(moved.plan.settings.space,space);assert.equal(moved.plan.stages.at(-1)!.note,pick.reflection);assert.equal(moved.rainFrom,m.id);
 }
});

test('종목 수업 링크는 학년·장소에 맞는 실제 종목이고, 같은 날이면 같고, 지난번 종목은 피한다',()=>{
 const G={'1~2학년':'1-2','3~4학년군':'3-4','5~6학년군':'5-6'} as const,P={[CLASSROOM_SPACE]:'교실',[GYM_SPACE]:'강당',[FIELD_SPACE]:'운동장'};
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES)for(const day of DAYS){
  const e=sportForToday(grade,space,day);assert(e&&SPORT_EVENTS.includes(e));
  assert(e.grades.includes(G[grade])&&e.place.includes(P[space]),`${grade} ${space} ${e.name}`);
  assert.equal(sportForToday(grade,space,day),e);
  assert.notEqual(sportForToday(grade,space,day,['target',sportRecordId(e.id)]),e);
 }
});

test('씨앗값은 예전과 같다(오늘 만들어 둔 계획의 준비·정리운동이 바뀌지 않는다)',()=>{
 let h=2166136261;for(const c of '2026-11-22|3~4학년군|교실|40|2|0'){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
 assert.equal(todaySeed('2026-11-22',{grade:'3~4학년군',space:'교실',minutes:40,teams:2}),(h>>>0)%1e9);
});

test('화면 연결: 막대가 수업 화면을 알아보고, 결과 화면과 수업 화면에 다른 본게임이 붙는다',()=>{
 const bar=read('src/presentation/components/TodayLessonBar.tsx'),screen=read('src/presentation/ClassScreenPage.tsx'),sig=read('src/presentation/components/minigames/signature/SignaturePlay.tsx'),today=read('src/presentation/TodayLesson.tsx');
 assert(bar.includes('(?:play|hub\\/screen)'));assert.match(read('src/presentation/components/lessonNext.ts'),/activity&&activity\.phase!=='recorded'\)\{activity\.record\?\.\(\)/);
 assert.match(screen,/over&&stage&&run\?<LessonRound gameId=\{id\} onAgain=\{again\}\/>/);assert.match(screen,/<summary>더보기<\/summary>[\s\S]*<LessonMainMore gameId=\{id\}\/>/);assert.match(sig,/recorded&&<LessonMainMore gameId=\{game\.id\}\/>/);
 assert.match(today,/planned\?buildTodayPlan\(settings,seed\):todayPlan\(day,settings,shuffle,step,history\)/,'계획한 차시에는 지난 기록을 섞지 않는다');
 assert.match(today,/<optgroup key=\{kind\} label=\{MAIN_KIND\[kind\]\.label\}>/);assert(!today.includes('4~6분쯤'));
 assert(read('src/App.tsx').includes("||pathname.startsWith('/sports/')"),'수업 중에 종목 수업을 열어도 돌아갈 막대가 있다');
 for(const f of ['components/LessonRound.tsx','components/LessonMainMore.tsx','TodayLesson.css'])assert(!/#[0-9a-f]{3,8}\b/i.test(read(`src/presentation/${f}`).split('/* 오늘 본게임:').at(-1)!),f);
});

test('다른 본게임은 지금 꺼내 둔 양으로 할 수 있는 것만 권한다',()=>{
 const ids=(mainId:string)=>otherMains(atMain(set({grade:'5~6학년군',space:FIELD_SPACE,mainId})),9,mainId).filter(m=>m.kind==='tool').map(m=>m.id);
 // 모둠에 공 하나·표식 둘인 활동에서 사람 수만큼의 표식이나 둘에 하나씩인 공이 드는 활동으로 보내지 않는다.
 for(const from of ['exp-tablet-31','pass-gate-rescue','target'])assert(!ids(from).some(id=>['exp-phone-33','exp-phone-37'].includes(id)),from);
 assert(!ids('exp-tablet-31').includes('pass-gate-rescue'));
 // 둘에 하나씩 공을 꺼낸 활동에서는 모둠 활동으로도 이어 갈 수 있다.
 assert(ids('exp-phone-33').includes('pass-gate-rescue'));
});
