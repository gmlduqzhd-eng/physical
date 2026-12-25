// 남은 수업 시간: 늦거나 이르면 본게임 시간을 다시 맞추고, 모든 화면이 같은 것을 권한다. '새로 짜기'는 잠깐 되돌릴 수 있다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {LOW_PLAY_BY_ID,lowPlaySeconds} from '../src/domain/lowPlays';
import {DEFAULT_TODAY,GYM_SPACE,MAX_END_SHIFT,TODAY_GRADES,TODAY_MINUTES,advanceRun,buildTodayPlan,currentStage,endClockText,endRun,isStaleRun,keepRun,leftOverReason,lessonEndAt,lessonOver,lessonPace,lowAgain,lowLessonPace,lowStageRounds,mainClockText,paceNote,pacedStage,pacedStages,parseRun,rainCandidates,remainingMinutes,runSeconds,shiftLessonEnd,stageBudget,stageMinute,stagePlanText,stageRepeat,stageRepeatText,stageUsed,startRun,swapToClassroom,type TodayGrade,type TodayMinutes,type TodayRun} from '../src/domain/todayLesson';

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

test('1~2학년 수업: 늦으면 남은 놀이가 골고루 짧아지고, 횟수도 함께 줄고, 일러도 네 번까지만 한다',()=>{
 const run=lesson(40,'1~2학년');assert.deepEqual(plan(run),[7,7,7,7,7,5]);
 const late=after(run,12);assert.deepEqual(minutes(late,at(12)),[7,5,5,6,7,5]);
 assert.equal(lowLessonPace(late)!.minutes,5);assert.equal(lowLessonPace(late)!.rounds,lowStageRounds(pacedStage(late)!));assert.ok(lowLessonPace(late)!.rounds<=lowStageRounds(currentStage(late)!));
 const early=minutes(after(run,1),at(1));assert.equal(total(early.slice(1)),39);assert.deepEqual(early.slice(4),[7,5]);
 for(const [i,s] of pacedStages(after(run,1,2,3),at(3)).entries())if(s.kind==='play'){assert.ok(s.minutes<=Math.ceil((60+4*(lowPlaySeconds(LOW_PLAY_BY_ID.get(s.gameId!)!)+20))/60),`${i}: ${s.minutes}`);assert.ok(lowStageRounds(s)<=4);}
 // 놀이를 다 할 시간이 없으면 뒤의 놀이부터 뺀다. 그래도 열면 한 번만 하게 하고 '계획 0분'이라고 적지 않는다.
 const veryLate=after(run,28),list=minutes(veryLate,at(28));assert.ok(list[1]>=3);assert.equal(list[3],0);
 const none=after(run,28,33,34);assert.equal(stageBudget(none),0);assert.deepEqual([lowLessonPace(none)!.rounds,lowLessonPace(none)!.minutes>=3],[1,true]);
 // 막대는 마지막 놀이에서만 정리하라고 한다.
 const time=stageBudget(after(run,7))+7;assert.equal(lessonPace(after(run,7),at(time+1)),'ok');
 assert.equal(lessonPace(after(run,7,14,21),at(27)),'ok');assert.equal(lessonPace(after(run,7,14,21),at(28)),'wrap');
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
 const on=keepRun(run,{now:at(46),cls:'a',lastPlayAt:at(44)});assert.equal(on.stageStartedAt,run.stageStartedAt);assert.equal(remainingMinutes(on,at(46)),34);assert.equal(stageBudget(on),65);assert.match(paceNote(on,25,65),/^이어 해서 40분 늘렸어요$/);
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
 const run=after(lesson(40,'1~2학년'),12),stage=pacedStage(run)!,play=LOW_PLAY_BY_ID.get(stage.gameId!)!,pace=lowLessonPace(run)!;
 let yes=0;for(let round=1;round<=4;round++)for(let sec=0;sec<=600;sec+=10){const a=screen(pace,round,sec*1000,play,lowPlaySeconds,1);yes+=Number(a);assert.equal(lowAgain(stage,round,sec*1000),a,`${round}번 ${sec}초`);}
 assert.ok(yes>0);assert.match(read('src/presentation/GamePlayPage.tsx'),/lowLessonPace\(todayRun\)/);
});

// ── 화면: 진짜 화면 파일을 가짜 저장소·시계 위에서 그린다 ─────────────────

type Fn=(...a:unknown[])=>unknown;
type Node={type:unknown;props:Record<string,unknown>};
type Drawn={tag:string;props:Record<string,unknown>;kids:(Drawn|string)[]};
type Shown={all:Drawn[];text:string;find:(q:RegExp)=>Drawn[];has:(attr:string)=>boolean;big:()=>string[]};
const domain=new Map<string,unknown>();
/** 화면 파일과 저장소는 새로 읽어 돌리고, 순수 함수는 그대로 쓴다. 여기서 보지 않는 조각은 빈칸으로 둔다. */
async function app(start:TodayRun|null,now:number,{cls='a',path='/today'}:{cls?:string;path?:string}={}){
 for(const f of ['todayLesson','todaySport','classProgress','lessonMapMoment','signatureGames'])if(!domain.has(f))domain.set(f,await import(`../src/domain/${f}`));
 const env={now,path,plays:[] as {id:string;at:number}[],cls,scrolled:0},timers=new Map<number,{at:number;fn:Fn}>(),bag=(m=new Map<string,string>())=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)});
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
 const listen={addEventListener(){},removeEventListener(){}},document={visibilityState:'visible',getElementById:()=>null,...listen},window={/* 요즘 Chrome의 scrollTo는 Promise를 돌려준다. */async scrollTo(){env.scrolled++;},requestAnimationFrame:(fn:Fn)=>fn(),setTimeout,clearTimeout,...listen,localStorage:bag()};
 const real=/\/(TodayLesson|TodayLessonBar|LessonMainMore|LessonRound|LessonAgainCard|UndoNotice|todayLessonStore|todayLessonUndo)$/;
 const load=(file:string):Record<string,unknown>=>{
  if(loaded.has(file))return loaded.get(file)!;
  const exports:Record<string,unknown>={};loaded.set(file,exports);
  const require=(n:string):unknown=>n==='react'?React:n==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:n==='react-dom'?{createPortal:(x:unknown)=>x}
   :n==='react-router-dom'?{Link:'a',useNavigate:()=>(to:string)=>{env.path=to;dirty=true;},useLocation:()=>({pathname:env.path.split('?')[0]}),useSearchParams:()=>[new URLSearchParams(env.path.split('?')[1]??''),()=>{}]}
   :n.endsWith('/classRosterStore')?{currentClassId:()=>env.cls,useClassRoster:()=>({classes:[],current:env.cls})}
   :n.endsWith('/classProgressStore')?{readProgress:()=>({plays:env.plays}),useClassProgress:()=>({plays:env.plays,votes:[]}),newPlayId:()=>'x',recordPlay(){}}
   :n.endsWith('/useNow')?{useNow:()=>env.now}:n.endsWith('/lowRounds')?{loadLowRounds:()=>({rounds:0})}:n.endsWith('/useModalDialog')?{useModalDialog:()=>({current:null})}
   :n.endsWith('/FlowShell')?{FlowShell:'main'}:n.endsWith('/todayLessonActivity')?{useLessonActivity:()=>null,getLessonActivity:()=>null,setLessonConfirming(){},useReportLessonActivity(){}}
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
  click:(q:RegExp)=>{const b=show().find(q);assert.equal(b.length,1,`단추 ${q}`);assert.ok(!b[0].props.disabled,`막힌 단추 ${q}`);(b[0].props.onClick as Fn)();return show();},
  /** 시간만 흐른다: 타이머가 바꾼 것이 없으면 화면도 그대로다. */ wait:(ms:number)=>{env.now+=ms;for(const [id,t] of [...timers])if(t.at<=env.now){timers.delete(id);t.fn();}return dirty?show():last;}};
}

test('늦은 본게임: 수업 화면·결과 줄·수업 도구 줄·막대가 같은 시간으로 같은 것을 권한다',async()=>{
 const run=after(lesson(),12),id=currentStage(run)!.gameId!;
 for(const [m,wrap] of [[14,false],[30.9,false],[31,true],[35,true]] as const){
  const a=await app(run,at(m));a.env.plays=[{id,at:at(13)}];
  const screen=a.show();assert.match(screen.text,new RegExp(`지금 ${stageMinute(run,at(m))}분째 · 계획 19분 \\(늦어져서 6분 줄였어요\\)`));assert.match(screen.text,/여러 판 · 약 19분 \(늦어져서 6분 줄였어요\)/);
  assert.match(screen.big()[0],wrap?/^다음 단계/:/^🔁 한 판 더/,`${m}분`);assert.equal(/다른 본게임으로 한 판 더/.test(screen.text),!wrap);assert.equal(/이제 정리할 시간이에요/.test(screen.text),wrap);
  const more=a.show('components/LessonMainMore',{gameId:id});assert.match(more.text,new RegExp(`본게임 ${stageMinute(run,at(m))}분째 · 계획 19분 · 1판 했어요`));assert.equal(/계획한 시간을 다 썼어요/.test(more.text),wrap);assert.equal(more.has('data-lesson-more-main'),!wrap);
  assert.match(a.show('components/LessonRound',{gameId:id}).text,/계획 19분/);
  a.env.path=`/play/${id}`;const bar=a.show('components/TodayLessonBar',{}),timer=bar.all.find(n=>n.props.role==='timer')!;
  assert.equal(timer.props['data-pace'],wrap?'wrap':'ok');assert.equal(timer.props['aria-label'],`${wrap?'이제 정리할 시간이에요. ':''}수업 끝까지 ${remainingMinutes(run,at(m))}분 남았어요`);assert.equal(timer.props['aria-live'],'off');
 }
});

test('본게임을 한 판도 기록하지 않았어도 시간을 다 쓰면 다음 단계를 권하고, 할 시간이 없으면 그렇게 말한다',async()=>{
 const used=(await app(after(lesson(),12),at(31))).show();assert.match(used.big()[0],/^다음 단계/);assert.equal(used.find(/열기$/).length,1);
 const none=(await app(after(lesson(),34),at(34))).show();assert.match(none.text,/본게임 할 시간이 없어요/);assert.match(none.big()[0],/^다음 단계/);assert.doesNotMatch(none.text,/(계획|약) 0분/);
 // 준비운동은 늦어도 한 번은 한다.
 const warm=(await app(lesson(),at(12))).show();assert.match(warm.big()[0],/열기$/);assert.match(warm.text,/한 번만 해요/);
});

test("수업 시간이 끝나면 그렇게 말하고 '여기서 수업 마치기'를 하나만 크게 둔다",async()=>{
 const a=await app(after(lesson(),12),at(43)),end=a.show();
 assert.match(end.text,/수업 시간이 끝났어요/);assert.deepEqual(end.big(),['여기서 수업 마치기']);assert.equal(end.find(/마치기/).length,1);assert.doesNotMatch(end.text,/-\d+분|0분 남음/);
 a.env.path='/hub';const bar=a.show('components/TodayLessonBar',{}).all.find(n=>n.props.role==='timer')!;assert.equal(bar.props['aria-label'],'수업 시간이 끝났어요');
 a.env.path='/today';a.show('TodayLesson',{});a.click(/여기서 수업 마치기/);assert.deepEqual(a.run()!.results.map(r=>r.seconds),[720,31*60,0,0]);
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
 const a=await app({...after(lesson(),6),cls:'a'},at(20));a.click(/그만하고 새로 짜기/);a.click(/오늘 수업 시작/);
 const fresh=a.run()!;assert.equal(fresh.startedAt,at(20));a.env.path='/today';assert.ok(!a.show().has('data-undo-notice'));
 // 새 수업을 곧바로 치워도 되돌아오는 것은 앞 수업이 아니라 방금 치운 수업이다.
 a.env.now+=5000;a.click(/그만하고 새로 짜기/);a.click(/되돌리기/);assert.deepEqual(a.run(),fresh);
 // 새 수업을 시작한 뒤에는 그 수업이 끝나 계획 화면으로 돌아와도 예전 되돌리기가 다시 나오지 않는다.
 const d=await app({...after(lesson(),6),cls:'a'},at(20));d.click(/그만하고 새로 짜기/);d.click(/오늘 수업 시작/);d.save(null);d.env.path='/today';assert.ok(!d.show().has('data-undo-notice'));
 const b=await app({...after(lesson(),6),cls:'a'},at(20));b.click(/그만하고 새로 짜기/);b.env.cls='b';assert.ok(!b.show().has('data-undo-notice'));
 b.env.cls='a';assert.ok(!b.show().has('data-undo-notice'),'반을 되돌려도 다시 나타나지 않는다');assert.equal(b.run(),null);
});

test('막대는 저절로 다시 그려지되 그 조각만 다시 그리고, 저장소를 건드리거나 소리를 내지 않는다',()=>{
 const bar=read('src/presentation/components/TodayLessonBar.tsx'),part=bar.slice(bar.indexOf('function LessonLeft'),bar.indexOf('/** 다음 단계로 넘어온 직후'));
 assert.match(part,/useNow\(15000\)/);assert.equal((bar.match(/useNow\(/g)??[]).length,1,'시계는 남은 시간 조각에만 있다');
 assert.doesNotMatch(part,/saveTodayRun|navigate|speak|sfx|role="(status|alert)"|aria-live="(polite|assertive)"/);assert.equal((bar.match(/<LessonLeft run=\{run\}\/>/g)??[]).length,2,'지금 단계 화면과 다른 화면 모두');
});
