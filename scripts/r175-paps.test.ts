import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {createElement} from 'react';
import * as paps from '../src/domain/papsHelper';
import {CLASS_TOOLS,TOOL_GROUPS,formatCountdown} from '../src/domain/classTools';
import {matchShortcuts} from '../src/domain/featureShortcuts';
import {activityFit} from '../src/domain/activityFit';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {fitsStage} from '../src/domain/lessonStage';
import {homeGame} from '../src/domain/homeCatalog';
import {VOICE_LINES} from '../src/application/voiceLines';
import {speechText} from '../src/application/speechAnnouncer';

const {CURL_COUNTS,DEFAULT_SETUP,LEAD_START,PAPS_COOLDOWN,PAPS_NOTES,PAPS_STATIONS,PAPS_STEP,PAPS_TRAINING,PAPS_WARMUP,SHUTTLE_CARE,SHUTTLE_LEVELS,SHUTTLE_RULES,SHUTTLE_TOPS,STEP_BEATS,levelAfter,parsePapsSaved,shuttleAt,shuttleLapMs,shuttleResultText,signalRun,timeline,totalReps,viewAt}=paps;
type Setup=paps.PapsSetup;type Timeline=paps.Timeline;
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const shuttle=(top=13):Setup=>({...DEFAULT_SETUP,mode:'shuttle',top}),curl=(count=20):Setup=>({...DEFAULT_SETUP,mode:'curl',count}),step=(four=true):Setup=>({...DEFAULT_SETUP,mode:'step',four});
const seeded=(seed:number)=>()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};

/** 정해 준 때마다 시계를 불러, 실제로 소리가 나는 때(부른 때 + 미리 건 시간)를 모은다. */
function play(t:Timeline,ticks:Iterable<number>){
 const due=signalRun(t),heard:{kind:paps.SignalKind;at:number;calledAt:number}[]=[];
 for(const now of ticks){const s=due(now);if(s.brokenAt!==null)return {heard,brokenAt:s.brokenAt,brokeAt:now};for(const p of s.play)heard.push({kind:p.kind,at:now+p.inMs,calledAt:now});}
 return {heard,brokenAt:null,brokeAt:null};
}
function* every(ms:number,until:number,jitter:()=>number=()=>0){yield 0;for(let n=1,now=0;now<=until;n++)yield now=Math.max(now,n*ms+jitter());}
const endOf=(t:Timeline)=>t.at(t.size-1);

test('the shuttle timetable is 8.0, 9.0, then 0.5 km/h more per level, 72 ÷ speed seconds a lap',()=>{
 assert.deepEqual(SHUTTLE_LEVELS.map(l=>l.speed),[8,9,9.5,10,10.5,11,11.5,12,12.5,13,13.5,14,14.5]);
 assert.deepEqual(SHUTTLE_LEVELS.map(l=>(shuttleLapMs(l.level)/1000).toFixed(2)),['9.00','8.00','7.58','7.20','6.86','6.55','6.26','6.00','5.76','5.54','5.33','5.14','4.97']);
 assert.deepEqual(SHUTTLE_LEVELS.map(l=>l.laps),[7,8,8,9,9,10,10,11,11,11,12,12,13]);
 assert.deepEqual(SHUTTLE_LEVELS.map(l=>l.last),[7,15,23,32,41,51,61,72,83,94,106,118,131]);
 assert.equal(shuttleAt(0),0);assert.equal(shuttleAt(7),63_000);assert.equal(shuttleAt(8),71_000);assert.equal(shuttleAt(15),127_000);
 // 한 회씩 더해 간 값과 바로 계산한 값이 같다.
 let sum=0;for(let n=1;n<=131;n++){sum+=72_000/levelAfter(n-1).speed;assert.ok(Math.abs(shuttleAt(n)-sum)<1e-6,`${n}회`);}
 assert.deepEqual([...SHUTTLE_TOPS],[3,5,8,13],'짧은 연습(3·5단계)을 고를 수 있다');
 assert.deepEqual(SHUTTLE_TOPS.map(top=>totalReps(shuttle(top))),[23,41,72,131]);
});

test('131 laps on a slow, uneven timer: every signal once, in order, never drifting',()=>{
 const t=timeline(shuttle()),rng=seeded(11),{heard,brokenAt}=play(t,every(100,endOf(t)+2000,()=>rng()*400));
 assert.equal(brokenAt,null);assert.equal(heard.length,LEAD_START+1+131);
 heard.forEach((h,i)=>assert.ok(Math.abs(h.at-t.at(i))<=50,`${i}: ${h.at} / ${t.at(i)}`));
 const laps=heard.slice(LEAD_START+1);
 assert.ok(Math.abs(laps[130].at-(LEAD_START*1000+shuttleAt(131)))<1,'마지막 신호까지 늦어짐이 쌓이지 않는다');
 assert.deepEqual(heard.slice(0,6).map(h=>[h.kind,Math.round(h.at)]),[['tick',0],['tick',1000],['tick',2000],['tick',3000],['tick',4000],['start',5000]]);
 // 단계가 바뀌는 신호만 다르고, 마지막은 끝 신호 하나다.
 const faster=laps.flatMap((h,i)=>h.kind==='faster'?[i+1]:[]);
 assert.deepEqual(faster,SHUTTLE_LEVELS.slice(0,-1).map(l=>l.last));
 assert.equal(heard.filter(h=>h.kind==='end').length,1);assert.equal(heard.at(-1)!.kind,'end');
 assert.equal(laps.filter(h=>h.kind==='lap').length,131-12-1);
});

test('resuming restarts the same lap after a short count and keeps the rest of the timetable',()=>{
 const t=timeline(shuttle(),22,3);
 assert.deepEqual([0,1,2,3].map(i=>[t.kind(i),t.at(i)]),[['tick',0],['tick',1000],['tick',2000],['start',3000]]);
 assert.ok(Math.abs(t.at(4)-(3000+shuttleLapMs(3)))<1e-6,'23회째를 처음부터');assert.equal(t.kind(4),'faster','23회를 마치면 4단계');
 assert.ok(Math.abs(endOf(t)-(3000+shuttleAt(131)-shuttleAt(22)))<1e-6);
 const v=viewAt(t,3000+100);assert.equal(v.phase,'run');assert.equal(v.done,22);
 assert.deepEqual([viewAt(t,0).count,viewAt(t,1500).count,viewAt(t,2999).count],[3,2,1]);
});

test('a hidden tab that wakes once a second is still on time; missed signals are skipped, never fired in a burst',()=>{
 const t=timeline(shuttle()),slow=play(t,every(1000,endOf(t)+2000));
 assert.equal(slow.heard.length,LEAD_START+1+131);slow.heard.forEach((h,i)=>assert.ok(Math.abs(h.at-t.at(i))<1));
 // 11초 멎었다가 돌아오면 놓친 신호 하나는 버리고, 화면은 시각대로 맞춘다.
 const stall=play(t,[...every(100,60_000),71_500,71_600,...[...every(100,90_000)].filter(n=>n>71_600)]);
 assert.equal(stall.brokenAt,null);
 const gap=stall.heard.filter(h=>h.calledAt>60_000);
 assert.ok(!gap.some(h=>Math.abs(h.at-t.at(12))<300),'지나간 신호(68초)는 내지 않는다');
 assert.equal(gap.filter(h=>h.calledAt===71_500).length,0,'돌아오자마자 몰아 울리지 않는다');
 assert.ok(gap.some(h=>Math.abs(h.at-t.at(13))<1),'다음 신호는 제때');assert.equal(viewAt(t,71_500).done,7);
 // 오래(신호 둘 넘게) 끊기면 이어 가지 않고, 신호가 끊긴 회에서 멈춘다.
 const sleep=play(t,[...every(100,60_000),100_000,100_100]);
 assert.equal(sleep.brokeAt,100_000);assert.equal(sleep.brokenAt,viewAt(t,60_000).done);
 assert.ok(sleep.heard.every(h=>h.calledAt<=60_000));
});

test('a late end still sounds once, and a missed count-in or foot beat does not stop the run',()=>{
 const c=timeline(curl(10)),late=play(c,[...every(100,endOf(c)-2000),endOf(c)+700,endOf(c)+800]);
 assert.equal(late.brokenAt,null);assert.deepEqual(late.heard.filter(h=>h.kind==='end').map(h=>h.at),[endOf(c)+700]);
 assert.equal(viewAt(c,endOf(c)+700).phase,'end');
 const s=timeline(step()),r=play(s,[0,4600,...[...every(100,20_000)].filter(n=>n>4600&&(n<10_000||n>=13_000))]);
 assert.equal(r.brokenAt,null);
});

test('curl-ups: one signal every 3 seconds. Step test: 24 a minute for 3 minutes, in four even foot beats',()=>{
 for(const n of CURL_COUNTS){const t=timeline(curl(n));assert.equal(t.size,LEAD_START+n+1);for(let i=1;i<=n;i++)assert.equal(t.at(LEAD_START+i)-t.at(LEAD_START+i-1),3000);assert.equal(t.kind(t.size-1),'end');}
 assert.equal(viewAt(timeline(curl()),5000+3000*4+10).done,4,'다섯 번째를 하는 중');
 const one=timeline(step(false)),four=timeline(step(true));
 assert.equal(totalReps(step()),72);assert.equal(endOf(one)-5000,180_000);assert.equal(endOf(four)-5000,180_000);
 assert.equal(one.size,LEAD_START+72+1);assert.equal(four.size,LEAD_START+72*4+1);
 for(let i=LEAD_START;i<one.size-1;i++)assert.equal(one.at(i+1)-one.at(i),2500);
 for(let i=LEAD_START;i<four.size-1;i++){assert.ok(Math.abs(four.at(i+1)-four.at(i)-625)<1e-6);assert.equal(four.kind(i),(i-LEAD_START)%4?'beat':i===LEAD_START?'start':'step');}
 assert.deepEqual([...STEP_BEATS],['오른발 위','왼발 위','오른발 아래','왼발 아래']);
 assert.deepEqual([0,700,1300,1900].map(ms=>viewAt(four,5000+2500+ms).beat),[0,1,2,3]);
 assert.equal(formatCountdown(viewAt(four,5000).total/1000),'3:00');
});

test('only the place in the signal is kept in this tab, for an hour, and broken values are dropped',()=>{
 const now=1_000_000_000,ok={setup:shuttle(5),distance:20,done:12,savedAt:now-1000};
 assert.deepEqual(parsePapsSaved(ok,now),ok);assert.equal(parsePapsSaved({...ok,distance:17},now)?.distance,null);
 for(const bad of [null,[],{},{...ok,done:41},{...ok,done:-1},{...ok,done:1.5},{...ok,savedAt:now+5},{...ok,savedAt:now-3_600_001},{...ok,setup:{...ok.setup,top:4}},{...ok,setup:{...ok.setup,mode:'x'}},{...ok,setup:{...ok.setup,count:7}}])assert.equal(parsePapsSaved(bad,now),null,JSON.stringify(bad));
});

/* ── 화면을 브라우저 없이 돌린다: 걸린 소리와 저장한 값을 적는 작은 무대 ── */
type Any=any; // 가짜 React라 모양을 정하지 않는다.
function stage(stored:Any=null,tool='paps'){
 const env={now:1_000_000,visible:'visible',tool,store:new Map<string,string>(),local:0,sounds:[] as {kind:string;at:number;live:boolean}[],log:[] as string[],listeners:new Map<string,Any>()};
 if(stored)env.store.set('physical_tools_paps_v1',JSON.stringify(stored));
 const timers=new Map<number,{fn:Any;ms:number;at:number}>();let ids=0;
 const cell:Any={states:[],effects:[],queue:[],cursor:0,dirty:true};
 const same=(a:Any,b:Any)=>a&&b&&a.length===b.length&&a.every((v:Any,i:number)=>Object.is(v,b[i]));
 const hooks:Any={
  useState(init:Any){const i=cell.cursor++;if(!(i in cell.states))cell.states[i]=typeof init==='function'?init():init;return [cell.states[i],(n:Any)=>{const v=typeof n==='function'?n(cell.states[i]):n;if(!Object.is(v,cell.states[i])){cell.states[i]=v;cell.dirty=true;}}];},
  useRef(init:Any){const i=cell.cursor++;return cell.states[i]??(cell.states[i]={current:init});},
  useCallback(fn:Any,deps:Any){const i=cell.cursor++,old=cell.states[i];if(!old||!same(old.deps,deps))cell.states[i]={deps,fn};return cell.states[i].fn;},
  useEffect(fn:Any,deps:Any){const i=cell.cursor++,old=cell.effects[i];if(!old||!same(old.deps,deps))cell.queue.push(()=>{old?.off?.();cell.effects[i]={deps,off:fn()};});},
 };
 const sounds:Any={unlockAudio(){},sfxStop(){env.log.push('멈춤 호루라기');},sfxTimed(kind:string,inMs:number){const s={kind,at:env.now+inMs,live:true};env.sounds.push(s);return ()=>{if(s.at>env.now)s.live=false;};}};
 const jsx=(type:Any,props:Any)=>({type,props});
 const mods:Record<string,Any>={react:hooks,'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},'react-router-dom':{Link:'a',useSearchParams:()=>[new URLSearchParams({tool:env.tool}),(q:Any)=>{env.tool=q.tool;cell.dirty=true;}]},
  browserStorage:{readJsonStorage:(k:string,where:string)=>{assert.equal(where,'session');return JSON.parse(env.store.get(k)??'null');},writeStorage(k:string,v:string,where?:string){if(where!=='session')env.local++;env.store.set(k,v);},removeStorage(k:string){env.store.delete(k);}},
  fxPrefs:{useFxPrefs:()=>({on:true}),setFxPrefs(){}},soundEffects:sounds,useTvVoice:{useTvVoice:()=>voice},voiceLines:{VOICE_LINES},classTools:{formatCountdown},homeCatalog:{homeGame},papsHelper:paps,TvVoiceToggle:{TvVoiceToggle:'voice'}};
 const voice={say(text:string){env.log.push(`말:${text}`);},stop(){}};
 const js=ts.transpileModule(read('src/presentation/components/PapsHelper.tsx'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 class Clock extends Date{static now(){return env.now;}}
 const exports:Any={},doc:Any={get visibilityState(){return env.visible;},documentElement:{},body:{classList:{toggle(){},remove(){}}},addEventListener(n:string,f:Any){env.listeners.set(n,f);},removeEventListener(n:string){env.listeners.delete(n);}};
 vm.runInNewContext(js,{exports,require:(name:string)=>name.endsWith('.css')?{}:mods[name]??mods[name.split('/').at(-1)!],Date:Clock,Math,JSON,URLSearchParams,performance:{now:()=>env.now},document:doc,window:{scrollTo(){}},
  setInterval(fn:Any,ms:number){timers.set(++ids,{fn,ms,at:env.now+ms});return ids;},clearInterval(id:number){timers.delete(id);}});
 let tree:Any;
 const flush=()=>{for(let n=0;cell.dirty;n++){assert.ok(n<50,'render loop');cell.dirty=false;cell.cursor=0;cell.queue=[];tree=exports.PapsHelper({});for(const run of cell.queue)run();}};
 const nodes=(n:Any):Any[]=>n==null||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(nodes):[n,...nodes(typeof n.type==='function'?null:n.props?.children)];
 const props=()=>nodes(tree).find(n=>n.type?.name==='Stage')?.props;
 /** 큰 화면에 실제로 그려진 글. */
 const words=(n:Any):string=>n==null||typeof n==='boolean'?'':typeof n==='object'?Array.isArray(n)?n.map(words).join(''):words(n.props?.children):String(n);
 const face=()=>{const at=cell.cursor,n=nodes(tree).find(n=>n.type?.name==='Stage')!,parts=nodes(n.type(n.props)),part=(key:string)=>words(parts.find(p=>p.props&&key in p.props));cell.cursor=at;
  return {big:part('data-paps-big'),status:part('data-paps-status'),result:part('data-paps-result'),level:part('data-paps-level'),steps:part('data-paps-steps').trim(),resume:part('data-paps-resume')||part('data-paps-undo')};};
 flush();
 return {env,flush,props,face,
  start(){nodes(tree).find(n=>n.props&&'data-paps-start' in n.props)!.props.onClick();flush();},
  press(name:'onPause'|'onStop'|'onResume'|'onReset'){props()[name]();flush();},
  run(ms:number){const end=env.now+ms;for(;;){const due=[...timers.values()].filter(t=>t.at<=end).sort((a,b)=>a.at-b.at)[0];if(!due)break;env.now=due.at;due.at+=due.ms;due.fn();flush();}env.now=end;},
  jump(ms:number){env.now+=ms;for(const t of timers.values())if(t.at<env.now)t.at=env.now;},
  heard:(...kinds:string[])=>env.sounds.filter(s=>s.live&&s.at<=env.now&&kinds.includes(s.kind)),
  saved:()=>JSON.parse(env.store.get('physical_tools_paps_v1')??'null')};
}

test('the tool sounds each lap, says it gets faster after the signal, and pausing takes back armed signals',()=>{
 const s=stage();s.start();const t0=s.env.now;s.run(5000+63_000+400);
 assert.deepEqual(s.heard('start','lap','faster').map(x=>x.at-t0),[5000,...[1,2,3,4,5,6,7].map(n=>5000+9000*n)]);
 assert.deepEqual(s.heard('faster').map(x=>x.at-t0),[68_000]);
 assert.deepEqual(s.env.log,['말:준비!','말:빨라져요!'],'목소리는 출발 전과 빨라질 때만');
 s.run(6600);const armed=s.env.sounds.at(-1)!;assert.ok(armed.at>s.env.now&&armed.live,'다음 신호는 미리 걸려 있다');
 s.press('onPause');assert.equal(armed.live,false);assert.equal(s.props().phase,'paused');assert.equal(s.props().done,7);
 const count=s.env.sounds.length;s.run(60_000);assert.equal(s.env.sounds.length,count,'멈춘 동안 조용하다');
 s.press('onResume');const t1=s.env.now;s.run(3000+8000+100);
 assert.deepEqual(s.env.sounds.slice(count).filter(x=>x.at<=s.env.now).map(x=>[x.kind,Math.round(x.at-t1)]),[['tick',0],['tick',1000],['tick',2000],['start',3000],['lap',11_000]]);
});

test('stopping can be undone, reload stays paused, and leaving the tool stops the signal',()=>{
 const s=stage();s.start();s.run(5000+9000*2+500);s.press('onStop');
 assert.equal(s.props().phase,'stopped');assert.equal(s.saved(),null,'끝낸 신호는 남기지 않는다');
 s.press('onResume');s.run(3100);assert.equal(s.props().view.done,2);
 const kept=s.saved();assert.equal(kept.done,2);assert.equal(s.env.local,0,'이 탭에만');
 assert.deepEqual(Object.keys(kept).sort(),['distance','done','savedAt','setup']);assert.deepEqual(Object.keys(kept.setup).sort(),['count','four','mode','top']);
 const back=stage({...kept,savedAt:999_000});assert.equal(back.props().phase,'paused');back.run(30_000);assert.equal(back.env.sounds.length,0,'새로고침 뒤 저절로 이어 가지 않는다');
 s.press('onReset');assert.equal(s.props(),undefined);assert.equal(s.saved(),null);
 const away=stage();away.start();away.run(6000);away.env.tool='timer';away.run(200);assert.equal(away.props().phase,'paused');
 const n=away.env.sounds.length;away.run(60_000);assert.equal(away.env.sounds.length,n,'보이지 않는 도구는 신호를 내지 않는다');
});

test('after a long gap the tool waits at the lap where the signal broke off, without a burst',()=>{
 const s=stage();s.start();s.run(5000+9000*3+500);const n=s.env.sounds.length;
 s.jump(40_000);s.run(5000);
 assert.equal(s.props().phase,'paused');assert.equal(s.props().done,3);assert.match(s.props().notice,/화면이 가려져/);assert.equal(s.env.sounds.length,n);
});

test('the end of the step test says to sit down for the pulse, once',()=>{
 const s=stage({setup:step(),distance:null,done:70,savedAt:999_999});s.press('onResume');s.run(3000+5000+3000);
 assert.equal(s.props().phase,'done');assert.equal(s.heard('end').length,1);assert.deepEqual(s.env.log.slice(-1),['말:끝! 앉아서 맥박을 재요.']);assert.equal(s.saved(),null);
 for(const line of ['빨라져요!','끝! 이제 천천히 걸어요.','끝! 앉아서 맥박을 재요.'])assert.ok(speechText(line).length>2);
});

test('큰 숫자와 세는 법이 맞는다: 신호가 나면 숫자는 다음 회로 가고, 적을 횟수는 따로 나온다',()=>{
 const at=(done:number)=>5000+shuttleAt(done),s=stage({setup:shuttle(8),distance:null,done:0,savedAt:999_999});s.press('onReset');s.start();
 s.run(4000);assert.equal(s.face().result,'아직 센 횟수가 없어요.','초읽기');
 s.run(at(1)-4000-200);assert.deepEqual([s.face().big,s.face().result],['1회','아직 센 횟수가 없어요.']);
 s.run(400);assert.deepEqual([s.face().big,s.face().result],['2회','지금 그만두면 결과는 1회예요.'],'첫 회에는 두 번째로 늦을 수 없다');
 s.run(at(24)-at(1)-400);assert.equal(s.face().big,'24회');
 s.run(400);assert.deepEqual([s.face().big,s.face().result],['25회','지금 그만두면 결과는 24회예요. 방금 신호에 두 번째로 늦었으면 23회예요.'],'24회째 신호에 늦은 순간 화면은 이미 25회');
 // 일시정지: 큰 숫자는 다시 뛸 회, 결과는 마친 회.
 s.press('onPause');assert.deepEqual(s.face(),{big:'25회',status:'멈췄어요. 25회는 출발선에서 다시 시작해요.',result:'지금 그만두면 결과는 24회예요. 방금 신호에 두 번째로 늦었으면 23회예요.',level:'4단계',steps:'',resume:'▶ 25회째부터 이어서'});
 s.press('onResume');s.run(3000+shuttleLapMs(4)+200);assert.equal(s.face().big,'26회');assert.match(s.face().result,/결과는 25회예요\. .* 24회예요\.$/);
 // 그만하기: 큰 숫자도 마친 횟수로 바뀐다. 되돌리면 하던 회부터다.
 s.press('onStop');assert.deepEqual(s.face(),{big:'25회',status:'25회까지 하고 끝냈어요. 천천히 걸으며 숨을 골라요.',result:'끝까지 뛰었으면 결과는 25회예요. 마지막 신호에 두 번째로 늦었으면 24회예요.',level:'4단계',steps:'',resume:'↩ 되돌리기 · 26회째부터'});
 s.press('onResume');s.run(3100);assert.equal(s.face().big,'26회');
});

test('모든 회를 마쳤을 때와 한 회도 마치지 않았을 때도 끝 글과 세는 법이 맞는다',()=>{
 const all=stage({setup:shuttle(3),distance:20,done:22,savedAt:999_999});all.press('onResume');all.run(3000+shuttleLapMs(3)+300);
 assert.equal(all.props().phase,'done');assert.deepEqual([all.face().big,all.face().status,all.face().result],['끝!','23회까지 모두 했어요. 천천히 걸으며 숨을 골라요.','끝까지 뛰었으면 결과는 23회예요. 마지막 신호에 두 번째로 늦었으면 22회예요.']);
 for(const wait of [2000,5000+4000]){const none=stage();none.start();none.run(wait);none.press('onStop');assert.deepEqual([none.face().big,none.face().status,none.face().result],['0회','한 회도 마치지 않고 끝냈어요.','아직 센 횟수가 없어요.'],`${wait}ms`);}
 // 단계가 막 바뀐 뒤에 그만하면 마친 회의 단계를 보여 준다.
 const edge=stage({setup:shuttle(5),distance:null,done:6,savedAt:999_999});edge.press('onResume');edge.run(3000+9000+200);assert.equal(edge.face().level,'2단계');edge.press('onStop');assert.deepEqual([edge.face().level,edge.face().big],['1단계','7회']);
 const push=stage({setup:curl(20),distance:null,done:10,savedAt:999_999});push.press('onResume');push.run(3000+3000+500);assert.equal(push.face().big,'12번');push.press('onStop');
 assert.deepEqual([push.face().big,push.face().status,push.face().result],['11번','11번까지 하고 끝냈어요. 누운 채로 잠깐 쉬어요.','']);
 const foot=stage({setup:step(),distance:null,done:10,savedAt:999_999});assert.equal(foot.face().steps,'11번째');foot.press('onResume');foot.run(3000+2500+100);foot.press('onStop');assert.equal(foot.face().steps,'11번까지');assert.match(foot.face().status,/^11번까지 하고 끝냈어요\. 앉아서 맥박을 재요/);
});

test('적을 횟수는 세는 법대로 센 값과 같다: 두 번째로 늦은 학생과 그만둔 학생',()=>{
 const rng=seeded(5);
 /** 세는 법 그대로: 늦은 신호 번호들과 그만둔 회(그 회를 뛰는 중)로 결과를 낸다. */
 const byRule=(late:readonly number[],quit:number)=>{let counted=0,first=true;for(let lap=1;lap<quit;lap++){if(late.includes(lap)){if(!first)return {end:lap,result:lap-1,out:true};first=false;}counted=lap;}return {end:quit-1,result:counted,out:false};};
 for(let n=0;n<400;n++){
  const quit=2+Math.floor(rng()*130),late=[1,2].map(()=>1+Math.floor(rng()*quit)),{end,result,out}=byRule(late,quit);
  for(const ended of [false,true]){
   const [stay,second]=[...shuttleResultText(end,ended).matchAll(/(\d+)회예요/g)].map(m=>Number(m[1]));
   assert.equal(out?second:stay,result,`늦음 ${late} 그만둠 ${quit}: ${shuttleResultText(end,ended)}`);
  }
 }
 // 세는 법에 적은 보기도 같은 셈이다.
 assert.match(SHUTTLE_RULES.at(-1)!,/24회째에 두 번째로 늦으면 화면은 25회지만 결과는 23회예요/);assert.match(shuttleResultText(24),/늦었으면 23회예요/);
});

test('어지럽거나 아플 때는 어디에서나 멈추고 선생님께 알리라고만 한다',()=>{
 const lines=(read('src/domain/papsHelper.ts')+read('src/presentation/components/PapsHelper.tsx')).match(/[^'>`]*(?:어지럽|아프면|다치)[^'<`]*/g)??[];
 assert.ok(lines.length>=2,lines.join('|'));for(const line of lines)assert.match(line,/바로 멈추고 선생님께 알려요\.$/,line);
 assert.doesNotMatch(PAPS_NOTES.stop,/걸어|계속/);assert.equal(SHUTTLE_CARE[1],'끝나면 바로 앉지 말고 천천히 걸으며 숨을 골라요.','걷기는 잘 마친 뒤의 안내다');
 const screen=read('src/presentation/components/PapsHelper.tsx');assert.match(screen,/<p className="sports-muted">\{PAPS_NOTES\.stop\} \{PAPS_NOTES\.practice\}<\/p>/,'신호 화면 세 가지가 함께 쓰는 줄');
});

test('timed sounds are armed on the audio clock, differ by meaning, and can be taken back',async()=>{
 const started:{name:string;at:number;out:Any}[]=[],param=()=>({value:0,setValueAtTime(v:number){this.value=v;},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
 const node=(extra={})=>{const n:Any={to:null,off:false,connect(x:Any){n.to=x;n.off=false;return x;},disconnect(){n.off=true;},gain:param(),...extra};return n;};
 const ctx:Any={state:'running',currentTime:50,sampleRate:100,destination:node({end:true}),createGain:()=>node(),createBuffer:(_c:number,l:number)=>({getChannelData:()=>new Float32Array(l)}),createBiquadFilter:()=>node({frequency:param(),Q:param()}),createConvolver:()=>node(),createDynamicsCompressor:()=>node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}),
  createBufferSource(){const n=node({playbackRate:param(),buffer:null,start(at:number){if(n.buffer?.name)started.push({name:n.buffer.name,at,out:n});},stop(){}});return n;},
  createOscillator(){const n=node({frequency:param(),start(at:number){started.push({name:String(Math.round(n.frequency.value)),at,out:n});},stop(){}});return n;}};
 (globalThis as Any).window={AudioContext:function(){return ctx;}};
 const fx=await import(`../src/application/soundEffects.ts?${Math.random()}`) as typeof import('../src/application/soundEffects');
 fx.setSoundClips(name=>({name}) as Any);
 const names=(kind:Parameters<typeof fx.sfxTimed>[0],ms=0)=>{const from=started.length,cancel=fx.sfxTimed(kind,ms);return {list:started.slice(from),cancel};};
 const reaches=(n:Any)=>{while(n&&!n.end){if(n.off)return false;n=n.to;}return !!n;};
 const lap=names('lap',1200);assert.ok(lap.list.length&&lap.list.every(s=>Math.abs(s.at-51.2)<1e-9),'오디오 시계로 1.2초 뒤');
 assert.ok(lap.list.every(s=>reaches(s.out)));lap.cancel!();assert.ok(lap.list.every(s=>!reaches(s.out)),'거두면 나지 않는다');assert.equal(fx.msUntilSignalEnds(),0);
 const sound=(k:Parameters<typeof fx.sfxTimed>[0])=>names(k).list.map(s=>s.name.replace(/-\d$/,'')).join();
 const kinds=(['tick','start','lap','faster','step','beat','end'] as const).map(sound);assert.equal(new Set(kinds).size,7,kinds.join(' / '));
 assert.equal(kinds[1],'go');assert.equal(kinds[6],'stop');
 assert.ok(fx.msUntilSignalEnds()>900,'말은 신호가 끝난 뒤에 나온다');
 fx.setFxPrefs({on:false,level:'normal'});assert.equal(fx.sfxTimed('lap'),null,'효과음을 꺼 두면 내지 않는다');
});

test('the texts stay honest: practice signal, distance and pulse by the school, no results, no grade tables',async()=>{
 const {renderHtml}=await import('./render-for-test'),{PapsHelper}=await import('../src/presentation/components/PapsHelper');
 const html=await renderHtml(createElement(PapsHelper),'/tools?tool=paps');
 for(const text of ['연습용 신호예요. 공식 기록을 잴 때는 학교에서 쓰는 공식 음원을 틀어요. 신호 간격이 조금 다를 수 있어요.','거리는 올해 학교 안내를 따라요.','15m','20m','학생 기록은 적지도 저장하지도 않아요. 등급 기준은 나이스나 학교 안내에서 봐요.','어지럽거나 아프면 바로 멈추고 선생님께 알려요.',...SHUTTLE_RULES,...SHUTTLE_CARE])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/<(input|textarea|select)/,'학생 기록을 적는 칸이 없다');
 // 거리는 어느 쪽도 맞다고 하지 않으니 미리 골라 두지 않는다.
 assert.match(html,/aria-pressed="false"[^>]*><span>15m/);assert.match(html,/aria-pressed="false"[^>]*><span>20m/);
 const src=read('src/presentation/components/PapsHelper.tsx')+read('src/domain/papsHelper.ts');
 assert.doesNotMatch(src,/fetch\(|supabase|localStorage|enqueueAction|<input|<textarea|ExportMenu/i);assert.doesNotMatch(src,/\d\s*등급/);
 assert.match(PAPS_NOTES.pulse,/재는 방법은 학교 안내를 따라요/);assert.match(src,/\/print\?set=paps-record/);assert.match(src,/tool:'role-swap'/);
});

test('five stations plus the step test, and training activities that really exist for each factor',()=>{
 assert.deepEqual(PAPS_STATIONS.map(s=>s.name),['앉아윗몸앞으로굽히기','제자리멀리뛰기','악력','윗몸말아올리기','왕복오래달리기']);
 assert.match(PAPS_STATIONS[0].how,/2초.*0\.1cm/);assert.match(PAPS_STATIONS[1].how,/두 번.*더 멀리/);assert.match(PAPS_STATIONS[2].how,/번갈아 두 번씩.*0\.1kg/);assert.match(PAPS_STATIONS[3].how,/3초 신호/);assert.match(PAPS_STEP.how,/20\.3cm.*24번씩 3분.*맥박/);
 assert.deepEqual(new Set(PAPS_TRAINING.map(t=>t.factor)),new Set(PAPS_STATIONS.map(s=>s.factor)));
 const find=(id:string)=>AVAILABLE_GAMES.find(g=>g.type===id);
 for(const id of [PAPS_WARMUP,PAPS_COOLDOWN,...PAPS_TRAINING.flatMap(t=>t.games)]){assert.ok(homeGame(id),id);assert.ok(activityFit(find(id)!).spaces.some(s=>s.includes('체육관')),id);}
 assert.ok(fitsStage(find(PAPS_WARMUP)!,'warmup'));
 const about=(id:string)=>`${find(id)!.subCategory} ${find(id)!.name}`;
 for(const [factor,word] of [['유연성',/유연성/],['근력·근지구력',/근력/],['순발력',/순발력/]] as const)for(const id of PAPS_TRAINING.find(t=>t.factor===factor)!.games)assert.match(about(id),word,id);
});

test('the tool is in the list and found by the words teachers type, without false hits',()=>{
 const tool=CLASS_TOOLS.find(t=>t.id==='paps')!;assert.equal(tool.label,'팝스 도우미');
 assert.ok(TOOL_GROUPS.some(g=>(g.tools as readonly string[]).includes('paps')));assert.match(read('src/presentation/ClassTools.tsx'),/paps:PapsHelper/);
 const ids=(q:string)=>matchShortcuts(q).map(s=>s.id);
 for(const q of ['팝스','PAPS','paps','체력평가','학생건강체력평가','건강체력평가','왕복오래달리기','왕복 오래달리기','셔틀런','윗몸말아올리기','스텝검사','스텝 검사','악력','유연성','체력 측정','체력측정','오래달리기','앉아윗몸앞으로굽히기','앉아 윗몸 앞으로 굽히기','윗몸앞으로굽히기','제자리멀리뛰기','제자리 멀리뛰기','측정 순서','셔틀런소리'])assert.ok(ids(q).includes('tool-paps'),q);
 for(const q of ['달리기','이어달리기','줄넘기','체육','체조','건너기','제자리','멀리 던지기','앉아서','윗몸 돌리기','왕복 던지기','평가','기록','신호','균형'])assert.ok(!ids(q).includes('tool-paps'),q);
});

test('아프거나 어지러운 학생에게 작게 계속하라고 하지 않는다',()=>{
 for(const file of ['src/domain/physicalActivityPlans.ts','src/data/lessonGameCatalog.ts','src/presentation/components/minigames/PartnerRobotLab.tsx','src/domain/papsHelper.ts']){
  const text=readFileSync(file,'utf8');
  assert.doesNotMatch(text,/(아프면|통증이 (있으면|느껴지면)|어지러우면|어지럽거나 아프면)[^.!?'\n]*(작은 (동작|원)|고개만|걸어요)/,file);
 }
});
