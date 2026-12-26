// 남은 수업 시간: 늦거나 이르면 본게임 시간을 다시 맞추고, 모든 화면이 같은 것을 권한다. '새로 짜기'는 잠깐 되돌릴 수 있다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {loadLowRounds,saveLowRounds} from '../src/application/lowRounds';
import {movePlayResume} from '../src/application/playResume';
import {LOW_PLAY_BY_ID,LOW_SLOW_PACE,lowPlaySeconds} from '../src/domain/lowPlays';
import {DEFAULT_TODAY,GYM_SPACE,MAX_END_SHIFT,TODAY_GRADES,TODAY_MINUTES,advanceRun,buildTodayPlan,currentStage,endClockText,endRun,extendText,isStaleRun,keepRun,lastLessonPlayAt,leftOverReason,lessonEndAt,lessonOver,lessonPace,lessonPath,lowAgain,lowLessonPace,lowStageRounds,mainClockText,mainEnough,paceNote,pacedStage,pacedStages,parseRun,rainCandidates,recordsSince,remainingMinutes,restartLesson,restartText,runSeconds,shiftLessonEnd,stageBudget,stageMinute,stagePath,stagePlanText,stageRepeat,stageRepeatText,stageRounds,stageUsed,startRun,swapToClassroom,type TodayGrade,type TodayMinutes,type TodayRun} from '../src/domain/todayLesson';

const MIN=60_000,T0=new Date(2026,10,23,10,0).getTime(),at=(m:number)=>T0+m*MIN;
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const json=(x:unknown)=>JSON.parse(JSON.stringify(x));
const lesson=(minutes:TodayMinutes=40,grade:TodayGrade='3~4학년군',from=T0)=>startRun(buildTodayPlan({...DEFAULT_TODAY,grade,minutes,space:GYM_SPACE},7),from);
/** 앞 단계들을 적힌 분에 마친 수업. */
const after=(run:TodayRun,...ends:number[])=>ends.reduce((r,m)=>advanceRun(r,'done',at(m)),run);
const minutes=(run:TodayRun,now:number)=>pacedStages(run,now).map(s=>s.minutes);
const plan=(run:TodayRun)=>run.plan.stages.map(s=>s.minutes);
const total=(list:number[])=>list.reduce((a,x)=>a+x,0);

// ── 시간 맞추기 ─────────────────────────────────────

test('제시간이면 계획 그대로다: 1분 안쪽으로 늦거나 일러도 시간을 바꾸지 않는다',()=>{
 for(const g of TODAY_GRADES)for(const m of TODAY_MINUTES){
  const run=lesson(m,g.id),first=plan(run)[0];
  assert.deepEqual(minutes(run,at(3)),plan(run));assert.equal(pacedStage(run),currentStage(run),'바꿀 것이 없으면 같은 객체');
  for(const off of [-.9,0,.9])assert.deepEqual(minutes(after(run,first+off),at(first+off)),plan(run),`${g.id} ${m}분 ${off}`);
  assert.equal(remainingMinutes(run,T0),m);assert.equal(lessonEndAt(run),at(m));
 }
 assert.equal(paceNote(lesson(),25,25),'');
});

test('준비운동에 12분을 쓰면 본게임이 6분 줄고, 뒤 단계는 그대로 남는다',()=>{
 const run=lesson();
 // 준비운동 중에도 순서 줄은 앞으로 할 단계를 지금 시각으로 다시 맞춘다. 지금 단계의 시간은 바뀌지 않는다.
 assert.deepEqual(minutes(run,at(5)),[6,25,6,3]);assert.deepEqual(minutes(run,at(12)),[6,19,6,3]);
 const main=after(run,12);
 assert.equal(stageBudget(main),19);assert.deepEqual(minutes(main,at(12)),[6,19,6,3]);
 assert.equal(paceNote(main,25,19),'늦어져서 6분 줄였어요');
 for(const m of [12,20,30.9])assert.equal(stageBudget(main),19,`본게임을 하는 동안에는 그대로(${m}분)`);
 assert.equal(stagePlanText(pacedStages(main,at(12))[1]),'여러 판 · 약 19분');
 // 본게임을 더 끌면 그만큼 정리운동과 돌아보기가 줄지만, 3분과 1분은 남긴다.
 assert.deepEqual(minutes(main,at(33)).slice(2),[4,3]);assert.deepEqual(minutes(main,at(36)).slice(2),[3,1]);assert.deepEqual(minutes(main,at(39)).slice(2),[3,1]);
});

test('어떤 수업이 얼마나 늦어도: 남은 시간을 넘지 않고, 정리운동 3분·돌아보기 1분은 지키고, 음수가 없다',()=>{
 for(const g of TODAY_GRADES)for(const m of TODAY_MINUTES)for(let late=0;late<=m+20;late++){
  const run=lesson(m,g.id),first=plan(run)[0],now=at(first+late),next=after(run,first+late),list=minutes(next,now),rest=list.slice(1),left=remainingMinutes(next,now),where=`${g.id} ${m}분 ${late}분 늦음 → ${list}`;
  const [cool,reflect]=rest.slice(-2);
  assert.ok(cool>=3&&reflect>=1,where);assert.ok(list.every(x=>x>=0),where);
  // 본게임이나 놀이는 한 판 할 시간이 있거나, 아예 하지 않는다(1~2분짜리 본게임은 없다).
  for(const x of rest.slice(0,-2))assert.ok(x===0||x>=3,where);
  if(left>=4)assert.ok(total(rest)<=left,where);
  if(late===0)assert.deepEqual(list,plan(run));else assert.ok(total(rest)<=total(plan(run).slice(1)),where);
  // 본게임이 있는 수업: 한 판 할 시간이 남는 동안은 '남은 시간에서 뒤 단계를 뺀 만큼'이다.
  if(g.id!=='1~2학년'&&m-first-late-total(plan(run).slice(2))>=4)assert.equal(rest[0],m-first-late-total(plan(run).slice(2)),where);
 }
});

test('한 판도 못 할 만큼 늦으면 본게임은 0분이고, 막대는 곧바로 정리하라고 한다',()=>{
 const main=after(lesson(),34);
 assert.equal(stageBudget(main),0);assert.equal(lessonPace(main,at(34)),'wrap');assert.equal(stageUsed(main,at(34)),true);
 assert.equal(paceNote(main,25,0),'이번에는 할 시간이 없어요');assert.equal(mainClockText(main,at(34),0),'⏱ 본게임 1분째','0분 계획이라고 적지 않는다');
 // 8분이 남으면 정리운동과 돌아보기를 줄여서라도 한 판은 한다.
 assert.deepEqual(minutes(after(lesson(),32),at(32)).slice(1),[4,3,1]);assert.equal(stagePlanText({...currentStage(after(lesson(),32))!,minutes:4}),'한 판 · 약 4분');
});

test('일찍 마치면 남는 시간은 본게임이 쓴다',()=>{
 const main=after(lesson(),2);
 assert.deepEqual(minutes(main,at(2)),[6,29,6,3]);assert.equal(paceNote(main,25,29),'시간이 남아 4분 늘렸어요');
 // 본게임을 마친 뒤에는 정리운동을 늘리지 않는다.
 assert.deepEqual(minutes(after(lesson(),6,12),at(12)),[6,25,6,3]);
});

test('1~2학년 수업: 늦으면 남은 놀이가 골고루 짧아지고, 횟수도 함께 줄고, 일러도 두 번까지만 한다',()=>{
 const run=lesson(40,'1~2학년');assert.deepEqual(plan(run),[6,6,6,7,6,5,4]);
 const late=after(run,12);assert.deepEqual(minutes(late,at(12)),[6,5,4,5,5,5,4]);
 assert.equal(lowLessonPace(late)!.minutes,5);assert.equal(lowLessonPace(late)!.rounds,lowStageRounds(pacedStage(late)!));assert.ok(lowLessonPace(late)!.rounds<=lowStageRounds(currentStage(late)!));
 // 일찍 마쳐도 놀이마다 두 번 할 만큼까지만 늘리고, 정리운동과 돌아보기는 그대로 둔다.
 const early=minutes(after(run,1),at(1));assert.deepEqual(early,[6,7,6,7,7,5,4]);assert.ok(total(early.slice(1))<=39);
 for(const [i,s] of pacedStages(after(run,1,2,3),at(3)).entries())if(s.kind==='play'){assert.ok(s.minutes<=Math.ceil((60+2*(lowPlaySeconds(LOW_PLAY_BY_ID.get(s.gameId!)!)+20))/60),`${i}: ${s.minutes}`);assert.ok(lowStageRounds(s)<=2);}
 // 놀이를 다 할 시간이 없으면 뒤의 놀이부터 뺀다. 그래도 열면 한 번만 하게 하고 '계획 0분'이라고 적지 않는다.
 const veryLate=after(run,28),list=minutes(veryLate,at(28));assert.ok(list[1]>=3);assert.equal(list[3],0);
 const none=after(run,28,31,33,34);assert.equal(stageBudget(none),0);assert.deepEqual([lowLessonPace(none)!.rounds,lowLessonPace(none)!.minutes>=3],[1,true]);
 // 막대는 마지막 놀이에서만 정리하라고 한다.
 const time=stageBudget(after(run,6))+6;assert.equal(lessonPace(after(run,6),at(time+1)),'ok');
 assert.equal(lessonPace(after(run,6,13,19,25),at(30)),'ok');assert.equal(lessonPace(after(run,6,13,19,25),at(31)),'wrap');
});

test('막대: 본게임 시간을 다 쓰면 정리할 때, 끝나면 끝났다고만 하고 음수는 없다. 준비·정리운동에서는 재촉하지 않는다',()=>{
 const run=lesson(),main=after(run,12);
 assert.equal(lessonPace(run,at(20)),'ok');assert.equal(lessonPace(main,at(30.9)),'ok');assert.equal(lessonPace(main,at(31)),'wrap');
 assert.equal(lessonPace(after(run,12,31),at(39)),'ok');
 assert.equal(remainingMinutes(main,at(39.5)),1);assert.equal(lessonOver(main,at(39.99)),false);
 for(const m of [40,41,400]){assert.equal(remainingMinutes(main,at(m)),0);assert.equal(lessonPace(main,at(m)),'over');}
 // 기기 시계가 뒤로 가도 전체보다 많이 남았다고 하지 않는다.
 assert.equal(remainingMinutes(main,at(-60)),28);
});

test('끝나는 시각: 5분씩 앞뒤 30분까지 옮기고, 지난 시각으로는 앞당기지 않는다',()=>{
 const main=after(lesson(),6);
 assert.equal(endClockText(main,at(6)),'10시 40분에 끝나요');assert.equal(endClockText(main,at(41)),'10시 40분에 끝났어요');
 const less=shiftLessonEnd(main,-5,at(10));
 assert.equal(endClockText(less,at(10)),'10시 35분에 끝나요');assert.equal(remainingMinutes(less,at(10)),25);assert.equal(stageBudget(less),20);assert.equal(paceNote(less,25,20),'끝나는 시각에 맞춰 5분 줄였어요');
 assert.equal(endClockText(shiftLessonEnd(shiftLessonEnd(main,5,at(10)),15,at(10)),at(10)),'11시에 끝나요');
 let far=main;for(let i=0;i<20;i++)far=shiftLessonEnd(far,5,at(10));assert.equal(far.endShift,MAX_END_SHIFT);assert.equal(shiftLessonEnd(far,5,at(10)),far);assert.equal(remainingMinutes(far,at(6)),64);
 let near=main;for(let i=0;i<20;i++)near=shiftLessonEnd(near,-5,at(12));assert.equal(lessonEndAt(near),at(15));assert.equal(remainingMinutes(near,at(12)),3);
 // 끝난 뒤에도 종이 아직이면 늦출 수 있다.
 assert.equal(remainingMinutes(shiftLessonEnd(main,5,at(42)),at(42)),3);
 assert.equal(endClockText({...lesson(),startedAt:new Date(2026,10,23,12,20).getTime()},T0),'1시에 끝나요');
 // 비 오는 날 바꾸어도 옮긴 시각이 그대로다.
 const rain=swapToClassroom(less,rainCandidates(less)[0].id);assert.equal(rain.endShift,-5);assert.equal(remainingMinutes(rain,at(10)),25);
});

test('자정을 넘기는 수업도 남은 시간을 바로 센다. 다른 날 수업을 묻는 규칙은 그대로다',()=>{
 const from=new Date(2026,10,23,23,50).getTime(),run=lesson(40,'3~4학년군',from),next=from+20*MIN;
 assert.equal(remainingMinutes(run,next),20);assert.equal(endClockText(run,next),'12시 30분에 끝나요');
 assert.equal(isStaleRun(run,next),true);assert.equal(leftOverReason(run,{now:next}),null);
});

test('저장한 수업: 옮긴 시각은 읽어 오고, 예전 수업은 그대로 읽고, 엉뚱한 값은 버린다',()=>{
 const run=after(lesson(),6),full={...run,endShift:-5,keptEndAt:at(60)};
 assert.deepEqual(parseRun(json(full)),json(full));assert.deepEqual(parseRun(json(run)),json(run));assert.equal(remainingMinutes(parseRun(json(run))!,at(6)),34);
 for(const endShift of [31,-31,2.5,'5',null,1e9])assert.equal(parseRun({...json(run),endShift}),null,`endShift ${endShift}`);
 for(const keptEndAt of [0,-1,'x',null])assert.equal(parseRun({...json(run),keptEndAt}),null,`keptEndAt ${keptEndAt}`);
});

test('남아 있던 앞 수업을 이어 하면 남은 단계만큼 새로 세고, 0분이 이어지지 않는다',()=>{
 const run={...after(lesson(),6),cls:'a'};
 // 끝난 지 오래된 수업, 다른 날 수업
 for(const now of [at(80),at(24*60)]){const kept=keepRun(shiftLessonEnd(run,5,at(7)),{now,cls:'b'});assert.equal(remainingMinutes(kept,now),34);assert.deepEqual(minutes(kept,now),[6,25,6,3]);assert.equal(kept.endShift??0,0);assert.ok(parseRun(json(kept)));}
 // 방금까지 하던 수업을 종이 친 뒤 이어 하면 본게임을 그만큼 더 한다.
 const on=keepRun(run,{now:at(46),cls:'a',lastPlayAt:at(44)});assert.equal(on.stageStartedAt,run.stageStartedAt);assert.equal(remainingMinutes(on,at(46)),34);assert.equal(stageBudget(on),25,'쉬는 시간까지 더한 65분이 아니다');assert.equal(paceNote(on,25,stageBudget(on)),'');assert.equal(stageMinute(on,at(46)),1);
 // 아직 끝나지 않은 수업은 끝나는 시각이 그대로다.
 assert.equal(lessonEndAt(keepRun(run,{now:at(20),cls:'b'})),at(40));
 // 묻는 규칙은 옮긴 시각을 따른다.
 assert.equal(leftOverReason(run,{now:at(45),cls:'a'}),'over');const more=shiftLessonEnd(run,10,at(30));assert.equal(leftOverReason(more,{now:at(54),cls:'a'}),null);assert.equal(leftOverReason(more,{now:at(55),cls:'a'}),'over');
});

test('기록은 실제로 걸린 시간 그대로다(다시 맞춘 시간이나 옮긴 시각이 섞이지 않는다)',()=>{
 const run=shiftLessonEnd(after(lesson(),12),-5,at(13)),done=endRun(run,at(30),'done');
 assert.deepEqual(done.results.map(r=>r.seconds),[720,1080,0,0]);assert.equal(runSeconds(done),1800);assert.deepEqual(plan(done),[6,25,6,3]);
 assert.deepEqual(pacedStages(done,at(30)),done.plan.stages);
});

test('정리운동을 늦게 시작하면 결과 카드의 권유와 글도 줄어든 시간을 따른다',()=>{
 const cool=after(lesson(),6,35),id=currentStage(cool)!.gameId!,once=[{id,at:at(38)}];
 assert.equal(stageBudget(cool),3);assert.equal(pacedStages(cool,at(35))[3].minutes,2);
 const r=stageRepeat(cool,once,at(38))!;assert.deepEqual([r.again,r.used,r.plan],[false,true,3]);assert.equal(stageRepeatText(currentStage(cool)!,r),'계획한 3분을 다 썼어요');
 // 제시간에 시작했으면 두 번 한다.
 const calm=after(lesson(),6,31),again=stageRepeat(calm,[{id:currentStage(calm)!.gameId!,at:at(34)}],at(34))!;assert.deepEqual([again.again,again.plan],[true,undefined]);
});

test("1~2학년 놀이: '오늘 수업' 화면과 놀이 끝 화면이 같은 규칙으로 한 번 더를 권한다",()=>{
 const src=read('src/presentation/components/low/LowPlay.tsx').match(/const more=(.+);/)![1];
 const screen=new Function('lesson','round','spent','play','lowPlaySeconds','pace',`return ${src.replaceAll('!!','')?src:''};`);
 const run=after(lesson(40,'1~2학년'),6),stage=pacedStage(run)!,play=LOW_PLAY_BY_ID.get(stage.gameId!)!,pace=lowLessonPace(run)!;
 let yes=0;for(let round=1;round<=4;round++)for(let sec=0;sec<=600;sec+=10){const a=screen(pace,round,sec*1000,play,lowPlaySeconds,1);yes+=Number(a);assert.equal(lowAgain(stage,round,sec*1000),a,`${round}번 ${sec}초`);}
 assert.ok(yes>0);assert.match(read('src/presentation/GamePlayPage.tsx'),/lowLessonPace\(todayRun\)/);
});

// ── 화면: 진짜 화면 파일을 가짜 저장소·시계 위에서 그린다 ─────────────────

type Fn=(...a:unknown[])=>unknown;
type Node={type:unknown;props:Record<string,unknown>};
type Drawn={tag:string;props:Record<string,unknown>;kids:(Drawn|string)[]};
type Shown={all:Drawn[];text:string;find:(q:RegExp)=>Drawn[];has:(attr:string)=>boolean;big:()=>string[]};
/** 마우스로 한 번 누름. '▶ 수업 시작'은 몇 번째 누름인지와 무엇으로 눌렀는지를 본다. */
const CLICK={detail:1,nativeEvent:{pointerType:'mouse'}};
const domain=new Map<string,unknown>();
/** 화면 파일과 저장소는 새로 읽어 돌리고, 순수 함수는 그대로 쓴다. 여기서 보지 않는 조각은 빈칸으로 둔다. */
async function app(start:TodayRun|null,now:number,{cls='a',path='/today'}:{cls?:string;path?:string}={}){
 for(const f of ['todayLesson','todayMains','lowPlays','todaySport','classProgress','lessonMapMoment','signatureGames'])if(!domain.has(f))domain.set(f,await import(`../src/domain/${f}`));
 const env={now,path,plays:[] as {id:string;at:number}[],cls,scrolled:0,low:{rounds:0} as {rounds:number;slow?:boolean},activity:null as Record<string,unknown>|null,focused:'',moved:[] as unknown[][]},timers=new Map<number,{at:number;fn:Fn}>(),bag=(m=new Map<string,string>())=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)});
 const sessionStorage=bag();if(start)sessionStorage.setItem('physical_today_run_v1',JSON.stringify(start));
 const cells=new Map<string,unknown[]>();
 let timer=0,seen=new Set<string>(),here:unknown[]=[],cursor=0,dirty=true,effects:Fn[]=[];
 const cell=(init:()=>unknown)=>{const c=here,i=cursor++;if(!(i in c))c[i]=init();return [c,i] as const;};
 const same=(a:unknown,b:unknown)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
 const React={
  useState:(init:unknown)=>{const [c,i]=cell(()=>typeof init==='function'?(init as Fn)():init);return [c[i],(n:unknown)=>{const v=typeof n==='function'?(n as Fn)(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useRef:(current:unknown)=>{const [c,i]=cell(()=>({current}));return c[i];},useMemo:(fn:Fn)=>fn(),useCallback:(fn:Fn)=>fn,
  useSyncExternalStore:(sub:Fn,get:Fn)=>{const [c,i]=cell(()=>null);if(!c[i])c[i]=sub(()=>{dirty=true;});return get();},
  useEffect:(fn:Fn,deps?:unknown[])=>{const [c,i]=cell(()=>({}));const slot=c[i] as {deps?:unknown[];off?:unknown};if(slot.deps&&same(slot.deps,deps))return;slot.deps=deps;effects.push(()=>{if(typeof slot.off==='function')slot.off();slot.off=fn();assert.ok(slot.off===undefined||typeof slot.off==='function','effect는 함수만 돌려준다(아니면 화면을 떠날 때 앱이 멈춘다)');});},
 };
 const jsx=(type:unknown,props:Record<string,unknown>,key?:unknown)=>({type,props,key}),blank=new Proxy({},{get:()=>()=>null}),loaded=new Map<string,Record<string,unknown>>();
 const setTimeout=(fn:Fn,ms:number)=>{timers.set(++timer,{at:env.now+ms,fn});return timer;},clearTimeout=(id:number)=>timers.delete(id);
 const listen={addEventListener(){},removeEventListener(){}},focusOn=(q:string)=>({focus:()=>{env.focused=q;}}),document={visibilityState:'visible',getElementById:focusOn,querySelector:focusOn,...listen},window={/* 요즘 Chrome의 scrollTo는 Promise를 돌려준다. */async scrollTo(){env.scrolled++;},requestAnimationFrame:(fn:Fn)=>fn(),setTimeout,clearTimeout,...listen,localStorage:bag()};
 const real=/\/(TodayLesson|TodayLessonBar|LessonMainMore|LessonRound|LessonAgainCard|UndoNotice|LessonTimeFix|lessonNext|pressGuard|todayLessonStore|todayLessonUndo|todayLessonRestart)$/;
 const load=(file:string):Record<string,unknown>=>{
  if(loaded.has(file))return loaded.get(file)!;
  const exports:Record<string,unknown>={};loaded.set(file,exports);
  const require=(n:string):unknown=>n==='react'?React:n==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:n==='react-dom'?{createPortal:(x:unknown)=>x}
   :n==='react-router-dom'?{Link:'a',useNavigate:()=>(to:string)=>{env.path=to;dirty=true;},useLocation:()=>({pathname:env.path.split('?')[0]}),useSearchParams:()=>[new URLSearchParams(env.path.split('?')[1]??''),()=>{}]}
   :n.endsWith('/classRosterStore')?{currentClassId:()=>env.cls,useClassRoster:()=>({classes:[],current:env.cls})}
   :n.endsWith('/classProgressStore')?{readProgress:()=>({plays:env.plays}),useClassProgress:()=>({plays:env.plays,votes:[]}),newPlayId:()=>'x',recordPlay(){}}
   :n.endsWith('/useNow')?{useNow:()=>env.now}:n.endsWith('/lowRounds')?{loadLowRounds:()=>env.low}:n.endsWith('/playResume')?{movePlayResume:(...a:unknown[])=>void env.moved.push(a)}:n.endsWith('/useModalDialog')?{useModalDialog:()=>({current:null})}
   :n.endsWith('/FlowShell')?{FlowShell:'main'}:n.endsWith('/todayLessonActivity')?{useLessonActivity:()=>env.activity,getLessonActivity:()=>env.activity,setLessonConfirming(){},useReportLessonActivity(){}}
   :n.endsWith('/todayLessonPrefs')?{loadTodaySettings:()=>({...DEFAULT_TODAY,space:GYM_SPACE}),loadTodayShuffle:()=>0,loadTodayMainStep:()=>0,saveTodaySettings(){},saveTodayShuffle(){}}
   :n.includes('/domain/')?domain.get(n.split('/').at(-1)!)??blank:real.test(n)?load(['.ts','.tsx'].map(x=>resolve(dirname(file),n)+x).find(existsSync)!):n.endsWith('.css')?{}:blank;
  vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require,URLSearchParams,performance:{now:()=>env.now},sessionStorage,document,window,Date:class extends Date{static now(){return env.now;}}},{filename:file});
  return exports;
 };
 const get=(name:string)=>load(resolve(import.meta.dirname,`../src/presentation/${name}.tsx`))[name.split('/').at(-1)!] as Fn;
 const expand=(n:unknown,key:string):(Drawn|string)[]=>{
  if(n===null||n===undefined||typeof n==='boolean')return [];
  if(typeof n!=='object')return [String(n)];
  if(Array.isArray(n))return n.flatMap((x,i)=>expand(x,`${key}.${(x as {key?:unknown})?.key??i}`));
  const {type,props}=n as Node;
  if(type==='fragment')return expand(props.children,key);
  if(typeof type==='function'){const id=`${key}/${type.name}:${String((n as {key?:unknown}).key??'')}`;seen.add(id);if(!cells.has(id))cells.set(id,[]);here=cells.get(id)!;cursor=0;return expand((type as Fn)(props),id);}
  return [{tag:String(type),props,kids:expand(props.children,`${key}/${String(type)}`)}];
 };
 /** 화면에서 빠진 조각은 하던 일(타이머)을 치운다. */
 const leave=(id:string)=>{for(const c of cells.get(id)!){const off=(c as {off?:unknown}|null)?.off;if(typeof off==='function')off();}cells.delete(id);};
 let tree:(Drawn|string)[]=[];
 const draw=(view:string,props:Record<string,unknown>={})=>{for(let n=0;dirty;n++){assert.ok(n<30,'끝없이 다시 그린다');dirty=false;effects=[];seen=new Set();tree=expand(jsx(get(view),props),view);for(const id of [...cells.keys()])if(!seen.has(id))leave(id);for(const e of effects)e();}return tree;};
 const text=(n:Drawn|string):string=>typeof n==='string'?n:n.kids.map(text).join('');
 const walk=(list:(Drawn|string)[]):Drawn[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
 let view='TodayLesson',props:Record<string,unknown>={},last:Shown;
 const show=(v=view,p=props):Shown=>{if(v!==view||p!==props){for(const id of [...cells.keys()])leave(id);view=v;props=p;}dirty=true;const all=walk(draw(view,props));return last={all,text:tree.map(text).join(''),find:(q:RegExp)=>all.filter(n=>n.tag==='button'&&q.test(text(n))),has:(attr:string)=>all.some(n=>attr in n.props),big:()=>all.filter(n=>n.tag==='button'&&String(n.props.className).includes('today-big')).map(text)};};
 const run=()=>{const raw=sessionStorage.getItem('physical_today_run_v1');return raw?JSON.parse(raw) as TodayRun:null;};
 return {env,show,run,save:(r:TodayRun|null)=>{(load(resolve(import.meta.dirname,'../src/application/todayLessonStore.ts')).saveTodayRun as Fn)(r);},
  click:(q:RegExp)=>{const b=show().find(q);assert.equal(b.length,1,`단추 ${q}`);assert.ok(!b[0].props.disabled,`막힌 단추 ${q}`);(b[0].props.onClick as Fn)(CLICK);return show();},
  /** 시간만 흐른다: 타이머가 바꾼 것이 없으면 화면도 그대로다. */ wait:(ms:number)=>{env.now+=ms;for(const [id,t] of [...timers])if(t.at<=env.now){timers.delete(id);t.fn();}return dirty?show():last;}};
}

test('늦은 본게임: 수업 화면·결과 줄·수업 도구 줄·막대가 같은 시간으로 같은 것을 권한다',async()=>{
 const run=after(lesson(),12),id=currentStage(run)!.gameId!;
 // 본게임은 31분까지다. 28분이 넘으면 새 판을 할 시간이 없어 다음 단계를 권하고(막대는 아직 재촉하지 않는다), 31분에는 막대도 정리하라고 한다.
 for(const [m,wrap,enough] of [[14,false,false],[27.9,false,false],[28.1,false,true],[30.9,false,true],[31,true,true],[35,true,true]] as const){
  const a=await app(run,at(m));a.env.plays=[{id,at:at(13)}];
  const screen=a.show();assert.match(screen.text,new RegExp(`지금 ${stageMinute(run,at(m))}분째 · 계획 19분 \\(늦어져서 6분 줄였어요\\)`));assert.match(screen.text,/여러 판 · 약 19분 \(늦어져서 6분 줄였어요\)/);
  assert.match(screen.big()[0],enough?/^다음 ▶$/:/^🔁 한 판 더/,`${m}분`);assert.equal(/다른 본게임으로 한 판 더/.test(screen.text),!enough);assert.equal(/이제 정리할 시간이에요/.test(screen.text),wrap);assert.equal(/이만하면 충분해요\. 다음 단계로 가요/.test(screen.text),enough&&!wrap);
  const more=a.show('components/LessonMainMore',{gameId:id});assert.match(more.text,new RegExp(`본게임 ${stageMinute(run,at(m))}분째 · 계획 19분 · 1판 했어요`));assert.equal(/계획한 시간을 다 썼어요/.test(more.text),wrap);assert.equal(/이만하면 충분해요/.test(more.text),enough&&!wrap);assert.equal(more.has('data-lesson-more-main'),!enough);assert.equal(more.all.some(n=>n.props['data-enough']===true),enough);
  // 수업 화면에서 한 판이 끝난 자리도 같은 때에 같은 단추를 눈에 띄게 둔다.
  const end=a.show('components/LessonRound',{gameId:id,onAgain(){}});assert.deepEqual([...end.find(/^🔁 한 판 더$/),...end.find(/^다음 ▶$/)].map(b=>b.props.className==='primary'),[!enough,enough],`${m}분`);
  a.env.path=`/play/${id}`;const bar=a.show('components/TodayLessonBar',{}),timer=bar.all.find(n=>n.props.role==='timer')!;
  assert.equal(timer.props['data-pace'],wrap?'wrap':'ok');assert.equal(timer.props['aria-label'],`${wrap?'이제 정리할 시간이에요. ':''}수업 끝까지 ${remainingMinutes(run,at(m))}분 남았어요`);assert.equal(timer.props['aria-live'],'off');
 }
});

test('본게임을 한 판도 기록하지 않았어도 시간을 다 쓰면 다음 단계를 권하고, 할 시간이 없으면 그렇게 말한다',async()=>{
 const used=(await app(after(lesson(),12),at(31))).show();assert.match(used.big()[0],/^다음 ▶$/);assert.equal(used.find(/열기$/).length,1);
 const none=(await app(after(lesson(),34),at(34))).show();assert.match(none.text,/본게임 할 시간이 없어요/);assert.match(none.big()[0],/^다음 ▶$/);assert.doesNotMatch(none.text,/(계획|약) 0분/);
 // 준비운동은 늦어도 한 번은 한다.
 const warm=(await app(lesson(),at(12))).show();assert.match(warm.big()[0],/열기$/);assert.match(warm.text,/한 번만 해요/);
});

test("수업 시간이 끝나면 그렇게 말하고 '수업 끝내기'를 하나만 크게 둔다",async()=>{
 const a=await app(after(lesson(),12),at(43)),end=a.show();
 assert.match(end.text,/수업 시간이 끝났어요/);assert.deepEqual(end.big(),['수업 끝내기']);assert.equal(end.find(/마치기|끝내기/).length,1);assert.doesNotMatch(end.text,/-\d+분|0분 남음/);
 a.env.path='/hub';const bar=a.show('components/TodayLessonBar',{}).all.find(n=>n.props.role==='timer')!;assert.equal(bar.props['aria-label'],'수업 시간이 끝났어요');
 a.env.path='/today';a.show('TodayLesson',{});a.click(/^수업 끝내기$/);assert.deepEqual(a.run()!.results.map(r=>r.seconds),[720,31*60,0,0]);
});

test("끝나는 시각 단추: '−5분'·'+5분'이 저장되고, 못 옮기는 쪽은 막힌다",async()=>{
 const a=await app(after(lesson(),6),at(32));
 a.click(/^−5분$/);assert.equal(a.run()!.endShift,-5);assert.match(a.show().text,/10시 35분에 끝나요/);
 assert.equal(a.show().find(/^−5분$/)[0].props.disabled,true,'10시 30분은 이미 지났다');
 a.click(/^\+5분$/);a.click(/^\+5분$/);assert.match(a.show().text,/10시 45분에 끝나요 · ⏳ 13분 남음/);
});

// ── '새로 짜기' 되돌리기 ─────────────────────────────

const drops:[string,TodayRun,number,RegExp,string,string?][]=[
 ['하던 수업 그만하기',{...after(lesson(),6),cls:'a',extraMains:['sig-boss-raid'],endShift:5},at(20),/그만하고 새로 짜기/,'today-stage-title'],
 ['앞 수업이 남아 있을 때',{...after(lesson(),6),cls:'b'},at(20),/새 수업 시작/,'today-left-title'],
 ['다른 날 하던 수업',{...after(lesson(),6),cls:'a'},at(24*60),/오늘 수업 새로 짜기/,'today-stale-title'],
];
test('새로 짜기: 어디에서 눌러도 30초 동안 되돌릴 수 있고, 수업은 그대로 돌아온다',async()=>{
 for(const [name,run,now,button,title] of drops){
  const a=await app(run,now);assert.ok(a.show().all.some(n=>n.props.id===title),name);
  const setup=a.click(button);assert.equal(a.run(),null,name);assert.ok(setup.all.some(n=>n.props.id==='today-title'),name);assert.equal(setup.all.filter(n=>'data-undo-notice' in n.props).length,1,name);assert.match(setup.text,/30초 안에 되돌릴 수 있어요/);assert.equal(a.env.scrolled,1,'되돌리기가 보이게 맨 위로');
  a.wait(29_000);const back=a.click(/되돌리기/);assert.deepEqual(a.run(),json(run),name);assert.ok(back.all.some(n=>n.props.id===title),name);assert.ok(!back.has('data-undo-notice'));
 }
});

test('비 오는 날 교실로 바꾼 수업도 바꾼 그대로 돌아온다',async()=>{
 const base=after(lesson(),6),run=swapToClassroom(base,rainCandidates(base)[0].id),a=await app(run,at(20));assert.ok(run.rainFrom);
 a.click(/그만하고 새로 짜기/);a.click(/되돌리기/);assert.deepEqual(a.run(),json(run));
});

test('되돌리기는 30초 뒤에 사라지고, 다른 화면에 다녀와도 처음 누른 때부터 센다',async()=>{
 const a=await app(after(lesson(),6),at(20));a.click(/그만하고 새로 짜기/);
 assert.ok(!a.wait(30_000).has('data-undo-notice'));assert.equal(a.run(),null);
 const b=await app(after(lesson(),6),at(20));b.click(/그만하고 새로 짜기/);b.show('components/LessonMainMore',{gameId:'x'});b.env.now+=20_000;
 assert.ok(b.show('TodayLesson',{}).has('data-undo-notice'));assert.ok(!b.wait(10_000).has('data-undo-notice'));
 const c=await app(after(lesson(),6),at(20));c.click(/그만하고 새로 짜기/);c.show('components/LessonMainMore',{gameId:'x'});c.env.now+=40_000;assert.ok(!c.show('TodayLesson',{}).has('data-undo-notice'));
});

test('그사이 새 수업을 시작했거나 반을 바꿨으면 되돌리기를 감추고, 새 수업을 덮어쓰지 않는다',async()=>{
 // 치우자마자 누른 것은 두 번 누름으로 보아 시작하지 않는다(round 176). 1초쯤 뒤에 누른다.
 const a=await app({...after(lesson(),6),cls:'a'},at(20));a.click(/그만하고 새로 짜기/);assert.ok(a.click(/^▶ 수업 시작$/).has('data-undo-notice'));assert.equal(a.run(),null);a.wait(1000);a.click(/^▶ 수업 시작$/);
 const fresh=a.run()!;assert.equal(fresh.startedAt,at(20)+1000);a.env.path='/today';assert.ok(!a.show().has('data-undo-notice'));
 // 새 수업을 곧바로 치워도 되돌아오는 것은 앞 수업이 아니라 방금 치운 수업이다.
 a.env.now+=5000;a.click(/그만하고 새로 짜기/);a.click(/되돌리기/);assert.deepEqual(a.run(),fresh);
 // 새 수업을 시작한 뒤에는 그 수업이 끝나 계획 화면으로 돌아와도 예전 되돌리기가 다시 나오지 않는다.
 const d=await app({...after(lesson(),6),cls:'a'},at(20));d.click(/그만하고 새로 짜기/);d.wait(1000);d.click(/^▶ 수업 시작$/);assert.ok(d.run());d.save(null);d.env.path='/today';assert.ok(!d.show().has('data-undo-notice'));
 const b=await app({...after(lesson(),6),cls:'a'},at(20));b.click(/그만하고 새로 짜기/);b.env.cls='b';assert.ok(!b.show().has('data-undo-notice'));
 b.env.cls='a';assert.ok(!b.show().has('data-undo-notice'),'반을 되돌려도 다시 나타나지 않는다');assert.equal(b.run(),null);
});

test('막대는 저절로 다시 그려지되 그 조각만 다시 그리고, 저장소를 건드리거나 소리를 내지 않는다',()=>{
 const bar=read('src/presentation/components/TodayLessonBar.tsx'),part=bar.slice(bar.indexOf('function LessonLeft'),bar.indexOf('/**\n * 앱 전체에 하나 둔다'));
 assert.match(part,/useNow\(15000\)/);assert.equal((bar.match(/useNow\(/g)??[]).length,1,'시계는 남은 시간 조각에만 있다');
 assert.doesNotMatch(part,/saveTodayRun|navigate|speak|sfx|role="(status|alert)"|aria-live="(polite|assertive)"/);assert.equal((bar.match(/<LessonLeft run=\{run\}\/>/g)??[]).length,2,'지금 단계 화면과 다른 화면 모두');
});

// ── 늦거나 미리 누른 수업 ─────────────────────────────

test('본게임 시간이 3분도 남지 않았거나, 한 판만 하기로 한 짧은 본게임에서 한 판을 했으면 이만하면 충분하다',()=>{
 const main=after(lesson(),6);// 본게임 25분: 31분까지
 for(const [m,rounds,enough] of [[10,0,false],[10,3,false],[28,1,false],[28.1,1,true],[28.1,0,true],[31,0,true],[45,1,true]] as const)assert.equal(mainEnough(main,rounds,at(m)),enough,`${m}분 ${rounds}판`);
 const late=after(lesson(),25);assert.equal(stageBudget(late),6);assert.match(stagePlanText(pacedStage(late)!),/^한 판 · 약 6분$/);
 for(const [m,rounds,enough] of [[25,0,false],[29,0,false],[27,1,true],[29.5,1,true],[31,0,true]] as const)assert.equal(mainEnough(late,rounds,at(m)),enough,`${m}분 ${rounds}판`);
 // 끝나는 시각을 뒤로 옮기면 다시 한 판을 권한다.
 assert.equal(mainEnough(shiftLessonEnd(main,10,at(29)),1,at(29)),false);
});

test("늦어서 '한 판만' 하기로 한 본게임: 한 판을 기록하면 어느 화면도 한 판 더를 권하지 않는다",async()=>{
 const run=after(lesson(),25),id=currentStage(run)!.gameId!,a=await app(run,at(25));
 const first=a.show();assert.match(first.text,/약 6분 동안 한 판만 해요/);assert.match(first.big()[0],/열기$/);
 a.env.now=at(29);a.env.plays=[{id,at:at(29)}];const then=a.show();
 assert.match(then.text,/이만하면 충분해요\. 다음 단계로 가요\./);assert.deepEqual(then.big(),['다음 ▶']);assert.doesNotMatch(then.text,/시간이 남았어요|다른 본게임으로 한 판 더/);assert.equal(then.find(/^🔁 한 판 더/).length,1,'그래도 하고 싶으면 작은 단추로 할 수 있다');
 const more=a.show('components/LessonMainMore',{gameId:id});assert.match(more.text,/이만하면 충분해요/);assert.doesNotMatch(more.text,/오늘 수업으로/);assert.ok(!more.has('data-lesson-more-main'));
 // 한 판도 못 하고 시간이 거의 갔을 때도 여는 단추를 크게 두지 않는다.
 const late=(await app(after(lesson(),6),at(29))).show();assert.match(late.text,/본게임 시간이 거의 끝났어요\. 다음 단계로 가요\./);assert.deepEqual(late.big(),['다음 ▶']);assert.equal(late.find(/열기$/).length,1);
 // 대표 게임의 결과 화면은 같은 때에 '한 판 더 하거나'를 감춘다.
 assert.match(read('src/presentation/components/fun/fun.css'),/\.lesson-more\[data-enough\]\) \.fun-note-next\{display:none\}/);assert.match(read('src/presentation/components/fun/ResultCeremony.tsx'),/again='한 판 더'[\s\S]*className="fun-note-next"> \{again\} 하거나/);
});

test("수업 화면(공·도구 본게임): 다음 단계로 가라고 할 때는 '다음 판은 이렇게'를 함께 적지 않는다",async()=>{
 const base=lesson(),i=1,tool='exp-phone-33',run=after({...base,plan:{...base.plan,stages:base.plan.stages.map((s,k)=>k===i?{...s,gameId:tool,title:'공 굴리기'}:s)}},6);
 for(const [m,idea] of [[20,true],[27.9,true],[28.5,false],[33,false],[41,false]] as const){
  // 한 판은 시계가 끝나는 순간 저절로 기록된다(ClassScreenPage). 끝난 자리와 '더보기'가 같은 때에 같은 것을 권한다.
  const a=await app(run,at(m));a.env.path=`/hub/screen/${tool}`;a.env.plays=[{id:tool,at:at(12)}];
  const card=a.show('components/LessonRound',{gameId:tool,onAgain(){}});assert.match(card.text,/^🎉 1판째 끝! 모두 멈춰요/);assert.equal(/다음 판은 이렇게/.test(card.text),idea,`${m}분`);assert.deepEqual(card.all.filter(n=>n.tag==='button').length,2);assert.equal(card.find(/^🔁 한 판 더$/).length,1);
  assert.equal(/다른 본게임 고르기/.test(a.show('components/LessonMainMore',{gameId:tool}).text),idea,`${m}분`);
 }
});

test("미리 눌러 둔 수업: '지금부터 40분'은 첫 단계를 3분 넘게 띄워 두고 아무것도 기록하지 않았을 때만 나온다",()=>{
 const run=lesson(),go=(m:number,rounds=0,playing=false,r=run)=>restartLesson(r,{now:at(m),rounds,playing});
 assert.equal(go(0),undefined);assert.equal(go(2.9),undefined);assert.ok(go(3));assert.equal(go(10,1),undefined,'한 번 했으면 정말 시작한 수업이다');
 // 하는 중이면 시작하기 전까지 기다린 시간만 본다.
 assert.equal(go(8,0,true,{...run,playedAt:at(1)}),undefined);assert.ok(go(8,0,true,{...run,playedAt:at(5)}));
 // 다음 단계로 넘어갔거나 끝난 수업에는 없다.
 assert.equal(restartLesson(after(run,6),{now:at(20),rounds:0}),undefined);assert.equal(restartLesson(endRun(run,at(20)),{now:at(20),rounds:0}),undefined);
 for(const m of [3,10,29,38,75]){
  const next=go(m)!;assert.equal(lessonEndAt(next),at(m+40),`${m}분`);assert.deepEqual(minutes(next,at(m)),plan(run));assert.equal(lessonPace(next,at(m)),'ok');assert.equal(stageMinute(next,at(m)),1);assert.deepEqual(parseRun(json(next)),json(next));
  assert.equal(recordsSince(next),T0,'먼저 누른 뒤에 남긴 기록도 이 수업의 것이다');assert.equal(go(m,0,false,next),undefined,'누르면 단추가 사라진다');
 }
 // 선생님이 옮긴 시각이 있어도 끝나는 시각은 '지금 + 40분'이다(옮긴 만큼이 또 더해지지 않는다).
 for(const by of [-15,-5,5,30])assert.equal(lessonEndAt(go(10,0,false,shiftLessonEnd(run,by,at(1)))!),at(50),`${by}분`);
 assert.equal(restartText(go(10)!),'지금부터 40분 · 10시 50분까지');assert.equal(restartText(restartLesson(lesson(30),{now:at(5),rounds:0})!),'지금부터 30분 · 10시 35분까지');
 // 시간이 다 지나도록 첫 단계에 있으면 한 번 기록한 뒤에도 고칠 수 있고, 기록한 것은 계속 센다.
 const id=run.plan.stages[0].gameId!,plays=[{id,at:at(39)}],over=go(41,1)!;
 assert.equal(lessonEndAt(over),at(81));assert.equal(stageRounds(over,plays),1);assert.deepEqual(minutes(over,at(41)),plan(run));assert.equal(stageMinute(over,at(41)),1);assert.deepEqual(parseRun(json(over)),json(over));
 assert.equal(stageBudget(advanceRun(over,'done',at(45))),27,'이어 센 뒤의 다음 단계도 새로 정한 끝에 맞춘다');
 for(const clockAt of [0,-1,'x',null])assert.equal(parseRun({...json(run),clockAt}),null,`clockAt ${clockAt}`);
});

test("미리 눌러 둔 수업을 '오늘 수업' 화면에서 고친다: 단추에 끝나는 시각이 적혀 있고, 누르면 처음부터 다시 센다",async()=>{
 const a=await app({...lesson(),cls:'a',endShift:-5},at(2));assert.ok(!a.show().has('data-restart'));
 a.env.now=at(10);const s=a.show();assert.equal(s.find(/^지금부터 40분 · 10시 50분까지$/).length,1);assert.match(s.text,/수업 전에 시작을 미리 눌러 두었나요\? 지금부터 다시 세고, 끝나는 시각도 바뀌어요\./);assert.match(s.big()[0],/열기$/,'큰 단추는 그대로 활동 열기다');
 const id=a.run()!.plan.stages[0].gameId!,then=a.click(/^지금부터 40분/),run=a.run()!;
 assert.match(then.text,/10시 50분에 끝나요 · ⏳ 40분 남음/);assert.ok(!then.has('data-restart'));assert.deepEqual([run.startedAt,run.stageStartedAt,run.recordsSince,run.cls],[at(10),at(10),T0,'a']);assert.deepEqual(plan(run),[6,25,6,3]);
 assert.deepEqual(a.env.moved,[[id,T0,at(10)]],"하던 놀이의 '이어 하기'도 옮긴다");assert.equal(a.env.focused,'today-stage-title');
 // 다른 단계에서는 나오지 않는다.
 assert.ok(!(await app(after(lesson(),6),at(20))).show().has('data-restart'));
 // 계획한 시간이 다 지났어도 고칠 수 있고, 큰 단추는 하나다.
 const b=await app(lesson(),at(42)),end=b.show();assert.match(end.text,/시작을 누르고 계획한 시간이 지났어요\. 수업을 이제 시작하면 지금부터 다시 세어요\./);assert.deepEqual(end.big(),['지금부터 40분 · 11시 22분까지']);assert.equal(end.find(/^수업 끝내기$/).length,1);
 const on=b.click(/^지금부터 40분/);assert.doesNotMatch(on.text,/끝났어요|지났어요/);assert.match(on.big()[0],/열기$/);assert.equal(remainingMinutes(b.run()!,at(42)),40);
});

test("미리 눌러 둔 수업을 활동 화면의 막대에서 고친다. 제시간에 하는 수업에는 단추가 없고, 끝났다고 할 때는 늘 고칠 길이 있다",async()=>{
 const run=lesson(),id=run.plan.stages[0].gameId!,open=async(r:TodayRun,m:number,phase?:string)=>{const a=await app(r,at(m));a.env.path=`/play/${currentStage(r)?.gameId}`;if(phase)a.env.activity={gameId:currentStage(r)?.gameId,phase};return a;};
 const bar='components/TodayLessonBar',props={},fixes=(a:Awaited<ReturnType<typeof app>>)=>[...a.show(bar,props).all.filter(n=>'data-time-fix' in n.props).map(n=>n.kids.join(''))];
 assert.deepEqual(fixes(await open(run,1)),[]);assert.deepEqual(fixes(await open(run,10)),['지금부터 40분 · 10시 50분까지']);
 // 제시간에 시작한 준비운동: 하는 동안에도, 다 하고 기록만 남았을 때도, 기록한 뒤에도 나오지 않는다.
 for(const [start,shown] of [[.5,0],[5,1]] as const){const busy=await open(run,start,'playing');busy.show(bar,props);busy.env.now=at(start+3);assert.equal(fixes(busy).length,shown,`${start}분에 시작`);}
 assert.deepEqual(fixes(await open(run,4,'result')),[]);
 const done=await open(run,5);done.env.plays=[{id,at:at(4)}];assert.deepEqual(fixes(done),[]);
 for(const [r,m] of [[after(run,6),12],[after(run,6),32],[after(run,6,31),35]] as const)assert.deepEqual(fixes(await open(r,m)),[]);
 // 누르면 놀던 활동 그대로, 시간만 다시 센다. 초점은 남은 시간으로 간다(이어 누른 Enter가 단계를 넘기지 않게).
 const a=await open(run,10);a.show(bar,{});const path=a.env.path;a.click(/^지금부터 40분/);
 assert.equal(a.env.path,path);assert.equal(remainingMinutes(a.run()!,at(10)),40);assert.equal(a.env.focused,'.today-bar-left');assert.deepEqual(fixes(a),[]);
 // 수업 시간이 끝났다고 할 때: 첫 단계면 다시 세고, 뒤 단계면 끝나는 시각을 늦춘다.
 assert.deepEqual(fixes(await open(run,55)),['지금부터 40분 · 11시 35분까지']);assert.deepEqual(fixes(await open(run,55,'result')),['지금부터 40분 · 11시 35분까지']);
 for(const r of [after(run,6),after(run,6,31),after(lesson(40,'1~2학년'),7,14)]){
  const b=await open(r,41);assert.deepEqual(fixes(b),['5분 더 · 10시 45분까지']);const s=b.click(/^5분 더/);assert.equal(lessonOver(b.run()!,at(41)),false);assert.equal(s.all.find(n=>n.props.role==='timer')!.props['aria-label'],`${lessonPace(b.run()!,at(41))==='wrap'?'이제 정리할 시간이에요. ':''}수업 끝까지 4분 남았어요`);
 }
 // 다른 화면에 가 있을 때도 단계 이름을 누르면 오늘 수업 화면이다. 거기에 끝나는 시각 단추가 있다.
 const c=await app(after(run,6),at(41));c.env.path='/hub';const away=c.show(bar,{});assert.deepEqual(away.all.filter(n=>'data-lesson-home' in n.props).map(n=>[n.tag,n.props.to,n.props['aria-label']]),[['a','/today','오늘 수업 보기']]);assert.deepEqual(fixes(c),[]);
});

test('끝난 수업을 늦추면 한 번에 지금보다 뒤로 가고, 30분을 넘겨도 된다',()=>{
 const main=after(lesson(),6);
 for(const m of [40,42,43.5,58,69,75,130]){
  const next=shiftLessonEnd(main,5,at(m)),left=(lessonEndAt(next)-at(m))/MIN;
  assert.ok(left>=2&&left<7.01,`${m}분: ${left}분 남음`);assert.equal((lessonEndAt(next)-at(40))%(5*MIN),0,'5분 단위');assert.ok(parseRun(json(next)),`${m}분`);
 }
 assert.equal(shiftLessonEnd(main,5,at(42)).endShift,5);assert.equal(extendText(shiftLessonEnd(main,5,at(42))),'5분 더 · 10시 45분까지');
 // 앞당기는 것과, 끝나기 전의 30분 상한은 전과 같다.
 assert.equal(shiftLessonEnd(main,-5,at(42)),main);const cap={...main,endShift:MAX_END_SHIFT};assert.equal(shiftLessonEnd(cap,5,at(50)),cap);
 // 늘어난 까닭은 이어 한 수업과 구별해 적는다.
 const far=shiftLessonEnd({...main,endShift:25},5,at(71));assert.ok(far.keptEndAt);assert.match(paceNote(far,25,60),/^끝나는 시각에 맞춰 35분 늘렸어요$/);assert.match(paceNote({...far,keptAt:at(45)},25,60),/^이어 해서 35분 늘렸어요$/);
});

test("할 시간이 없는 단계는 활동을 열지 않고 '오늘 수업' 화면에서 까닭을 말한다",async()=>{
 const late=after(lesson(),34),fine=after(lesson(),6);
 assert.equal(stageBudget(late),0);assert.equal(lessonPath(late),'/today');assert.equal(lessonPath(fine),stagePath(currentStage(fine)!,2));
 assert.equal(lessonPath(after(lesson(),6,31,37)),'/today','돌아보기');assert.equal(lessonPath(endRun(fine,at(9))),'/today');
 // 막대에서 넘기면
 const a=await app(lesson(),at(34));a.env.path=`/play/${lesson().plan.stages[0].gameId}`;a.show('components/TodayLessonBar',{});a.click(/^다음 ▶$/);
 assert.equal(a.env.path,'/today');assert.equal(a.run()!.index,1);const s=a.show('TodayLesson',{});assert.match(s.text,/본게임 할 시간이 없어요\. 다음 단계로 넘어가요\./);
 // 거기서 넘기면 정리운동은 바로 열린다.
 a.env.now+=1000;a.click(/^다음 ▶$/);assert.match(a.env.path,/^\/play\//);assert.equal(a.run()!.index,2);
 // '오늘 수업' 화면에서 넘길 때도 같고, 두 번 이어 눌러도 그 말을 보기 전에 지나가지 않는다.
 const b=await app(lesson(),at(34));b.click(/^다음 ▶$/);assert.equal(b.env.path,'/today');b.click(/^다음 ▶$/);assert.equal(b.run()!.index,1);b.env.now+=1000;b.click(/^다음 ▶$/);assert.equal(b.run()!.index,2);
 // 1~2학년도 같다. 넘어가는 길은 하나(lessonNext)다: 막대·활동 끝 화면·오늘 수업 화면이 모두 이것을 부른다.
 const low=after(lesson(40,'1~2학년'),14,24,33.5);assert.equal(stageBudget(low),0);assert.equal(lessonPath(low),'/today');
 for(const f of ['GamePlayPage','TodayLesson','ClassScreenPage','components/LessonRound','components/minigames/signature/SignaturePlay','components/TodayLessonBar']){const src=read(`src/presentation/${f}.tsx`);assert.doesNotMatch(src,/advanceRun\(/,f);if(f!=='ClassScreenPage')assert.match(src,/useLessonNext\(\)/,f);}
});

test('방금 연 0분 단계도 열자마자 시간을 다 쓴 것으로 본다(화면 시계는 15초마다 바뀐다)',()=>{
 const none=after(lesson(),34);assert.equal(stageUsed(none,at(34)-14_000),true);assert.equal(mainEnough(none,0,at(34)-14_000),true);assert.equal(lessonPace(none,at(34)-14_000),'wrap');
 assert.equal(stageUsed(after(lesson(),6),at(6)-14_000),false);
});

test('준비·정리운동: 한 번 더 하면 수업이 끝나 뒤 단계를 못 할 때는 권하지 않는다',()=>{
 const cool=after(lesson(30),5,23.75),id=currentStage(cool)!.gameId!,once=(run:TodayRun,m:number)=>stageRepeat(run,[{id,at:at(m)}],at(m))!;
 assert.equal(stageBudget(cool),5);assert.equal(once(cool,27.15).again,false,'한 번 더 하면 30분이 넘고 돌아보기를 못 한다');assert.match(stageRepeatText(currentStage(cool)!,once(cool,27.15)),/이만하면 충분해요/);
 // 제시간에 시작한 정리운동은 전처럼 두 번 하고, 끝나는 시각을 늦추면 다시 권한다.
 assert.equal(once(after(lesson(30),5,23),26.4).again,true);assert.equal(once(shiftLessonEnd(cool,5,at(27)),27.15).again,true);
});

test('종이 친 뒤 이어 한 수업: 앞서 한 판은 계속 세고, 이 단계의 시간은 이어 한 때부터 계획대로 센다',async()=>{
 const run={...after(lesson(),6),cls:'a'},id=currentStage(run)!.gameId!,plays=[{id,at:at(37)}],kept=keepRun(run,{now:at(50),cls:'a',lastPlayAt:at(37)});
 assert.equal(kept.stageStartedAt,run.stageStartedAt);assert.equal(kept.clockAt,at(50));assert.equal(stageRounds(kept,plays),1);assert.deepEqual(minutes(kept,at(50)),plan(run));assert.deepEqual(parseRun(json(kept)),json(kept));
 const a=await app(kept,at(50));a.env.plays=plays;const s=a.show();assert.match(s.text,/지금 1분째 · 계획 25분 · 1판 했어요/);assert.doesNotMatch(s.text,/69분|이어 해서|늘렸어요/);assert.match(s.big()[0],/^🔁 한 판 더/);assert.match(s.text,/11시 24분에 끝나요 · ⏳ 34분 남음/);
 // 다음 단계로 넘어가면 그 단계의 시작부터 센다. 기록은 실제로 걸린 시간이다.
 const next=advanceRun(kept,'done',at(75));assert.equal(stageMinute(next,at(76)),2);assert.equal(stageBudget(next),6);assert.equal(next.results[1].seconds,69*60);
});

test("1~2학년 '천천히 하기': 빠르기를 함께 적어 두고, 놀이의 끝 화면과 '오늘 수업' 화면이 같은 빠르기로 한 번 더를 정한다",async()=>{
 const src=read('src/presentation/components/low/LowPlay.tsx'),rule=src.match(/const more=(.+);/)![1],screen=new Function('lesson','round','spent','play','lowPlaySeconds','pace',`return ${rule};`);
 assert.match(src,/pace=slow\?LOW_SLOW_PACE:1/);assert.equal((src.match(/saveLowRounds\([^\n]+slow\}\)/g)??[]).length,2,'한 번을 마칠 때와 기록할 때');
 const run=after(lesson(40,'1~2학년'),7),stage=pacedStage(run)!,play=LOW_PLAY_BY_ID.get(stage.gameId!)!,pace=lowLessonPace(run)!;
 let differ=0;for(let sec=0;sec<=600;sec+=5){const slow=screen(pace,1,sec*1000,play,lowPlaySeconds,LOW_SLOW_PACE);assert.equal(lowAgain(stage,1,sec*1000,LOW_SLOW_PACE),slow,`${sec}초`);differ+=Number(slow!==lowAgain(stage,1,sec*1000));}
 assert.ok(differ>0,'빠르기를 모르면 두 화면이 달랐다');
 // 화면: 보통 빠르기로는 한 번 더 할 수 있지만 천천히로는 안 되는 때
 let sec=0;while(!(lowAgain(stage,1,sec*1000)&&!lowAgain(stage,1,sec*1000,LOW_SLOW_PACE)))sec+=5;
 for(const [slow,big] of [[true,/^다음 ▶$/],[undefined,/^🔁 한 번 더/]] as const){const a=await app(run,at(7)+sec*1000);a.env.low={rounds:1,slow};assert.match(a.show().big()[0],big);}
});

test('저장: 놀이의 빠르기는 예전에 적은 값과 섞여도 되고, 이어 하기 자리는 그 활동의 것만 옮긴다',()=>{
 const m=new Map<string,string>(),had=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v)}});
 try{
  saveLowRounds('low-a',5,{rounds:1,done:[0],recorded:false,slow:true});assert.equal(loadLowRounds('low-a',5).slow,true);assert.equal(loadLowRounds('low-a',6).rounds,0);
  m.set('physical_low_rounds_v1',JSON.stringify({stage:'low-a:5',rounds:2,done:[],recorded:true}));assert.deepEqual(loadLowRounds('low-a',5),{rounds:2,done:[],recorded:true});
  const keep=(stage:number)=>JSON.stringify({v:1,id:'x',at:9,stage,cls:'a',step:2,data:{n:1}});
  m.set('play-resume:class:x',keep(5));m.set('play-resume:class:y',keep(5));m.set('play-resume:class:z','깨진 값');
  movePlayResume('x',5,8);movePlayResume('z',5,8);movePlayResume('없음',5,8);
  assert.equal(m.get('play-resume:class:x'),keep(8));assert.equal(m.get('play-resume:class:y'),keep(5));assert.equal(m.get('play-resume:class:z'),'깨진 값');
  movePlayResume('y',4,8);assert.equal(m.get('play-resume:class:y'),keep(5),'다른 단계의 것은 두어 이어 하기를 권하지 않게 한다');
 }finally{if(had)Object.defineProperty(globalThis,'sessionStorage',had);else delete (globalThis as {sessionStorage?:unknown}).sessionStorage;}
});

test('시간 단추를 두 번 눌러도 단계가 넘어가지 않고, 단추 자리도 바로 비지 않는다',async()=>{
 const bar='components/TodayLessonBar';
 for(const [run,m,press,phase] of [[lesson(),10,/^지금부터 40분/,undefined],[after(lesson(),6),41,/^5분 더/,'result'],[after(lesson(),6),41,/^5분 더/,'playing']] as const){
  const a=await app(run,at(m)),here=currentStage(run)!.gameId!;let recorded=0;a.env.path=`/play/${here}`;if(phase)a.env.activity={gameId:here,phase,record:()=>{recorded++;}};a.show(bar,{});
  const path=a.env.path,s=a.click(press),end=lessonEndAt(a.run()!);
  // 두 번째로 누른 손가락 아래에는 눌리지 않는 같은 단추가 그대로 있다.
  const kept=s.all.filter(n=>'data-time-held' in n.props);assert.equal(kept.length,1);assert.equal(kept[0].props.disabled,true);assert.equal(kept[0].props.className,'today-bar-fix');assert.match(kept[0].kids.join(''),press);
  a.env.now+=150;const next=a.show().all.find(n=>n.props.className==='today-bar-next')!;(next.props.onClick as Fn)(CLICK);const skip=a.show().all.find(n=>n.props.className==='today-bar-skip');if(skip)(skip.props.onClick as Fn)(CLICK);
  assert.ok(!a.show().all.some(n=>n.props.role==='alertdialog'),'묻지도 않는다');assert.equal(a.run()!.index,run.index);assert.equal(recorded,0);assert.equal(a.env.path,path);assert.equal(lessonEndAt(a.run()!),end);
  // 잠시 뒤에는 자리가 비고, 다음 단계도 눌린다.
  const later=a.wait(900);assert.equal(later.all.filter(n=>n.props.className==='today-bar-fix').length,0);
  if(!phase){a.click(/^다음 ▶$/);assert.equal(a.run()!.index,run.index+1);}
 }
});

test("다 하고 '다음 ▶'을 안 누른 수업은 종이 울려도 다시 세라고 하지 않는다",async()=>{
 const run=lesson(),id=run.plan.stages[0].gameId!,main=run.plan.stages[1].gameId!,taught=[{id,at:at(3.5)},{id:main,at:at(30)}];
 const a=await app(run,at(41));a.env.plays=taught;const end=a.show();
 assert.ok(!end.has('data-restart'));assert.deepEqual(end.big(),['수업 끝내기']);assert.match(end.text,/수업 시간이 끝났어요\. 여기서 마쳐도/);
 a.env.path=`/play/${id}`;assert.deepEqual([...a.show('components/TodayLessonBar',{}).all.filter(n=>'data-time-fix' in n.props).map(n=>n.kids.join(''))],['5분 더 · 10시 45분까지']);
 // 방금 준비운동을 한 반은 이제 막 시작한 수업일 수 있다.
 const b=await app(run,at(41));b.env.plays=[{id,at:at(39)}];assert.deepEqual(b.show().big(),['지금부터 40분 · 11시 21분까지']);
 // 준비운동은 기록하지 않고 본게임을 했으면, 끝나기 전에도 미리 눌러 둔 수업이 아니다. 지난 수업의 기록은 세지 않는다.
 const c=await app(run,at(20));c.env.plays=[{id:main,at:at(15)}];assert.ok(!c.show().has('data-restart'));c.env.plays=[{id:main,at:at(-60)}];assert.ok(c.show().has('data-restart'));
 assert.equal(lastLessonPlayAt(run,[...taught,{id,at:at(-5)}]),at(30));assert.equal(lastLessonPlayAt(run,[{id,at:at(-5)}]),0);
});

test('막대의 시간 단추는 좁은 화면에서 아랫줄에 놓이고(눕힌 휴대폰은 한 줄), 활동 화면도 그만큼 내려간다',()=>{
 const css=read('src/presentation/components/TodayLessonBar.css'),fix=read('src/presentation/components/LessonTimeFix.tsx');
 assert.match(css,/\(max-width:1023px\) and \(min-height:481px\),\(max-width:639px\)\{\s*body:has\(\.today-bar \.today-bar-fix\)\{--today-bar-h:104px\}/);assert.doesNotMatch(fix,/speak|sfx|useEffect/,'저절로 고치거나 소리 내지 않는다');
});
