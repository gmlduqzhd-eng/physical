import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {AWAKE_ROUTES,awakeRule,type AwakeRule} from '../src/application/awakeRoutes';
import * as todayLesson from '../src/domain/todayLesson';

const root=path.resolve(import.meta.dirname,'..'),read=(file:string)=>readFileSync(path.join(root,file),'utf8'),nodeRequire=createRequire(import.meta.url);

/* ── 주소마다 켜 둘지 정했는가 ── */
const app=read('src/App.tsx');
/** App.tsx의 <Route …/> 한 줄마다 주소와 그 줄. */
const routes=[...app.matchAll(/<Route\b([^\n]*)/g)].map(m=>({path:m[1].match(/^ path="([^"]+)" element=/)?.[1],line:m[1]}));
/** 주소의 :자리에 값을 넣은 실제 주소. */
const sample=(route:string)=>route.replace(/:\w+/g,'soccer-1');

test('App.tsx의 모든 주소에 화면을 켜 둘지 정해 두었고, 없어진 주소는 표에 남지 않는다',()=>{
 assert(routes.length>60);
 for(const r of routes)assert(r.path,`주소를 읽지 못한 Route: ${r.line.slice(0,80)}`);
 const paths=routes.map(r=>r.path!);
 assert.deepEqual(paths.filter(p=>!(p in AWAKE_ROUTES)),[],'새 주소는 src/application/awakeRoutes.ts에서 켜 둘지 정한다');
 assert.deepEqual(Object.keys(AWAKE_ROUTES).filter(p=>!paths.includes(p)),[],'App.tsx에 없는 주소');
});

test('실제 주소로 물어도 표와 같은 답이 나오고, 모르는 주소는 켜 두지 않는다',()=>{
 for(const [route,rule] of Object.entries(AWAKE_ROUTES)){
  if(route==='*')continue;
  assert.equal(awakeRule(sample(route)),rule,route);
  if(route!=='/')assert.equal(awakeRule(`${sample(route)}/`),rule,`${route}/`);
 }
 for(const unknown of ['/nothing','/hub/screen','/sports/soccer/deep/more','/todayx'])assert.equal(awakeRule(unknown),'off',unknown);
});

test('손대지 않고 켜 두는 수업 화면은 켜고, 고르고 읽고 적고 인쇄하는 화면은 끈다',()=>{
 const want:Record<Exclude<AwakeRule,'screen'>,string[]>={
  on:['/hub/screen/fitness','/sports/soccer','/together','/safety/crowd','/board/r1','/teacher/room/r1','/remote','/remote/r1','/kiosk'],
  lesson:['/today'],
  off:['/','/hub','/games','/solo','/hub/low','/hub/low/board','/hub/low/home','/sports','/sports/soccer/deep','/safety','/week','/print','/print/signature-cards','/records','/class-progress','/journey','/lobby','/join','/board','/teacher','/teacher/setup','/manual','/guide','/privacy','/checks','/demo'],
 };
 for(const [rule,list] of Object.entries(want))for(const p of list)assert.equal(awakeRule(p),rule,p);
});

/** App.tsx에서 이 주소가 여는 화면 파일(감싸는 틀은 빼고, 나눠 받는 화면 가운데 마지막). */
const screenFile=(line:string)=>{
 const names=[...line.matchAll(/<([A-Z]\w+)/g)].map(m=>m[1]);
 return names.map(n=>app.match(new RegExp(`const ${n}\\s*=\\s*lazyWithRetry\\(\\(\\) => import\\('\\./([^']+)'\\)`))?.[1]).filter(Boolean).at(-1);
};
test('screen으로 정한 화면은 스스로 useWakeLock을 부르고, 스스로 부르는 화면은 모두 screen이다',()=>{
 const calls=(file:string)=>/\buseWakeLock\(/.test(read(file));
 const own=new Set<string>();
 for(const r of routes){
  const file=screenFile(r.line);if(!file)continue;
  const full=`src/${file}.tsx`;
  if(AWAKE_ROUTES[r.path!]==='screen'){own.add(full);assert(calls(full),`${r.path}: ${full}`);}
 }
 assert(own.size>=8);
 const all=(dir:string):string[]=>readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?all(`${dir}/${e.name}`):/\.tsx?$/.test(e.name)?[`${dir}/${e.name}`]:[]);
 // 휴대폰 놀이와 혼자 하는 놀이는 놀이 화면 안에서, 운동장 모드는 모둠 휴대폰 안에서 부른다.
 const inside=['src/application/useWakeLock.ts','src/application/KeepAwake.tsx','src/application/useOutdoorMode.ts','src/presentation/components/minigames/common/PhonePlayClass.tsx','src/presentation/components/solo/SoloPlay.tsx'];
 assert.deepEqual(all('src').filter(f=>calls(f)&&!own.has(f)&&!inside.includes(f)),[]);
});

/* ── 브라우저 없이 훅을 돌리는 작은 무대 ── */
type Any=any; // 가짜 React라 모양을 정하지 않는다.
/** request: 화면 켜 두기를 청할 때마다 부르는 함수. null이면 이 기능이 없는 브라우저. */
function stage(request:(()=>Promise<void>)|null=async()=>{}){
 const env={path:'/',visible:true,wall:1_700_000_000_000,tick:5_000,asked:0,held:new Set<Any>(),released:0,lazy:[] as Any[],listeners:new Map<string,Set<Any>>(),timers:new Map<number,Any>()};
 let active:Any,nextTimer=0;
 const same=(a:Any,b:Any)=>a&&b&&a.length===b.length&&a.every((v:Any,i:number)=>Object.is(v,b[i]));
 const hooks:Any={
  useState(initial:Any){const a=active,i=a.cursor++;if(!(i in a.states))a.states[i]=typeof initial==='function'?initial():initial;return[a.states[i],(v:Any)=>{if(!Object.is(v,a.states[i])){a.states[i]=v;a.dirty=true;}}];},
  useRef(initial:Any){const a=active,i=a.cursor++;return a.states[i]??(a.states[i]={current:initial});},
  useCallback(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.states[i];if(!old||!same(old.deps,deps))a.states[i]={deps,fn};return a.states[i].fn;},
  useEffect(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.effects[i];if(!old||!same(old.deps,deps))a.queue.push(()=>{old?.cleanup?.();a.effects[i]={deps,cleanup:fn()};});},
  useSyncExternalStore:(_:Any,get:Any)=>get(),
  lazy:(get:Any)=>{env.lazy.push(get);return 'lazy';},Suspense:'suspense',
 };
 const document={get visibilityState(){return env.visible?'visible':'hidden';},
  addEventListener(type:string,fn:Any){env.listeners.set(type,(env.listeners.get(type)??new Set()).add(fn));},removeEventListener(type:string,fn:Any){env.listeners.get(type)?.delete(fn);}};
 const navigator=request?{wakeLock:{async request(){env.asked++;await request();
  if(!env.visible)throw new DOMException('hidden','NotAllowedError');
  const done=new Set<Any>(),lock:Any={released:false,addEventListener(_:string,fn:Any){done.add(fn);},async release(){if(lock.released)return;lock.released=true;env.held.delete(lock);env.released++;done.forEach(fn=>fn());}};
  env.held.add(lock);return lock;}}}:{};
 const loaded=new Map<string,Any>(),saved=new Map<string,string>();
 const sessionStorage={getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>{saved.set(k,v);},removeItem:(k:string)=>{saved.delete(k);}};
 const load=(file:string):Any=>{
  if(loaded.has(file))return loaded.get(file);
  const exports:Any={};loaded.set(file,exports);
  const require=(name:string):Any=>name==='react'?hooks:name==='react/jsx-runtime'?{jsx:(type:Any)=>type,jsxs:(type:Any)=>type}:name==='react-router-dom'?{useLocation:()=>({pathname:env.path})}
   :name==='./awakeRoutes'?{awakeRule}:name==='../domain/todayLesson'?todayLesson:name.startsWith('./')?load(`src/application/${name.slice(2)}.ts`):nodeRequire(name);
  const js=ts.transpileModule(read(file),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const clock={setInterval:(fn:Any)=>{env.timers.set(++nextTimer,fn);return nextTimer;},clearInterval:(id:number)=>{env.timers.delete(id);}};
  vm.runInNewContext(js,{exports,require,document,navigator,sessionStorage,performance:{now:()=>env.tick},Date:{now:()=>env.wall},...clock,window:clock});
  return exports;
 };
 const settle=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
 const fire=async(type:string)=>{for(const fn of [...env.listeners.get(type)??[]])fn();await settle();};
 return {env,load,settle,
  mount(hook:Any,...args:Any[]){
   const a:Any={states:[],effects:[],queue:[],cursor:0,dirty:true,args,out:null};
   a.draw=()=>{for(let n=0;a.dirty;n++){assert(n<20,'그리기가 끝나지 않는다');a.dirty=false;active=a;a.cursor=0;a.queue=[];a.out=hook(...a.args);for(const run of a.queue)run();}return a;};
   a.set=async(...next:Any[])=>{a.args=next;a.dirty=true;a.draw();await settle();a.draw();};
   a.close=async()=>{for(const e of a.effects)e?.cleanup?.();await settle();};
   return a.draw();
  },
  tap:()=>fire('click'),
  async show(on:boolean){env.visible=on;if(!on)for(const lock of [...env.held])await lock.release();await fire('visibilitychange');},
  ticks(){for(const fn of [...env.timers.values()])fn();},
 };
}
const refuse=()=>Promise.reject(new DOMException('low battery','NotAllowedError'));

test('처음에 거절당하면 다음에 화면을 누를 때 한 번씩 다시 청하고, 켜지면 더 청하지 않는다',async()=>{
 let ok=false;const s=stage(()=>ok?Promise.resolve():refuse()),hook=s.mount(s.load('src/application/useWakeLock.ts').useWakeLock,true);
 await s.settle();assert.equal(s.env.asked,1);assert.equal(s.env.held.size,0);
 await s.tap();assert.equal(s.env.asked,2,'누를 때마다 한 번');
 ok=true;await s.tap();assert.equal(s.env.asked,3);assert.equal(s.env.held.size,1);assert.equal(hook.draw().out.isActive,true);
 await s.tap();await s.tap();assert.equal(s.env.asked,3,'이미 켜 두었으면 눌러도 청하지 않는다');
 await hook.close();assert.equal(s.env.held.size,0);
 await s.tap();assert.equal(s.env.asked,3,'화면을 떠난 뒤에는 듣지 않는다');
});

test('기기가 도중에 꺼 버려도 다음에 누를 때 다시 켜고, 켜 두지 않는 화면에서는 눌러도 청하지 않는다',async()=>{
 const s=stage(),{useWakeLock}=s.load('src/application/useWakeLock.ts');
 const off=s.mount(useWakeLock,false);await s.tap();assert.equal(s.env.asked,0);
 await off.set(true);assert.equal(s.env.held.size,1);
 for(const lock of [...s.env.held])await lock.release();
 await s.tap();assert.equal(s.env.held.size,1);assert.equal(s.env.asked,2);
 await off.set(false);assert.equal(s.env.held.size,0);
});

test('다른 화면을 보고 돌아오면 다시 켜고, 답을 기다리는 사이 떠나면 늦게 온 것은 바로 놓는다',async()=>{
 const s=stage(),{useWakeLock}=s.load('src/application/useWakeLock.ts'),a=s.mount(useWakeLock,true);
 await s.settle();await s.show(false);assert.equal(s.env.held.size,0);await s.tap();assert.equal(s.env.asked,1,'가려진 동안은 청하지 않는다');
 await s.show(true);assert.equal(s.env.held.size,1);assert.equal(s.env.asked,2);await a.close();
 let answer=()=>{};const slow=stage(()=>new Promise<void>(done=>{answer=done;})),b=slow.mount(slow.load('src/application/useWakeLock.ts').useWakeLock,true);
 await b.close();answer();await slow.settle();assert.equal(slow.env.asked,1);assert.equal(slow.env.held.size,0);assert.equal(slow.env.released,1);
});

test('두 곳에서 함께 켜 두어도 하나가 놓을 때 다른 하나는 그대로이고, 기능이 없는 브라우저에서도 조용하다',async()=>{
 const s=stage(),{useWakeLock}=s.load('src/application/useWakeLock.ts'),a=s.mount(useWakeLock,true),b=s.mount(useWakeLock,true);
 await s.settle();assert.equal(s.env.held.size,2);await a.close();assert.equal(s.env.held.size,1);await s.show(false);await s.show(true);assert.equal(s.env.held.size,1);await b.close();assert.equal(s.env.held.size,0);
 const old=stage(null),c=old.mount(old.load('src/application/useWakeLock.ts').useWakeLock,true);
 await old.tap();await old.show(false);await old.show(true);assert.equal(c.draw().out.isSupported,false);assert.equal(await c.out.requestWakeLock(),false);await c.close();
});

test('수업 화면끼리 옮기면 켜 둔 채로 이어지고, 목록으로 나가면 놓고 돌아오면 다시 켠다',async()=>{
 const s=stage(),{KeepAwake}=s.load('src/application/KeepAwake.tsx'),gate=s.mount(KeepAwake);
 const go=async(p:string)=>{s.env.path=p;await gate.set();return [s.env.asked,s.env.held.size];};
 assert.deepEqual(await go('/hub'),[0,0]);
 assert.deepEqual(await go('/hub/screen/fitness'),[1,1]);
 assert.deepEqual(await go('/sports/soccer'),[1,1],'옮길 때 껐다 켜지 않는다');
 assert.deepEqual(await go('/play/fitness'),[1,0],'놀이 화면은 스스로 켠다');
 assert.deepEqual(await go('/together'),[2,1]);
 assert.deepEqual(await go('/week'),[2,0]);
 await go('/today');assert.equal(gate.out,'suspense');assert.equal(s.env.held.size,0,'계획을 고르는 동안은 끈다');
 await go('/today/plan');assert.equal(gate.out,null);
 assert.match(app,/<FocusKeeper \/>\n\s*<KeepAwake \/>/);assert.equal(app.match(/<KeepAwake/g)?.length,1);
});

test('오늘 수업을 마치지 않고 띄워 두면 한 시간 뒤나 날짜가 바뀐 뒤에는 놓고, 이어 하거나 단계를 넘기면 다시 켠다',async()=>{
 const {DEFAULT_TODAY,advanceRun,buildTodayPlan,endRun,keepRun,leftOverReason,startRun}=todayLesson,MIN=60_000;
 const open=async(from:number)=>{
  const s=stage();s.load('src/application/KeepAwake.tsx');s.env.wall=from;
  const {default:TodayAwake}=await s.env.lazy[0](),store=s.load('src/application/todayLessonStore.ts');
  store.saveTodayRun(startRun(buildTodayPlan(DEFAULT_TODAY,7),from));
  const gate=s.mount(TodayAwake);await s.settle();
  return {s,run:()=>store.loadTodayRun(),
   async save(run:unknown){store.saveTodayRun(run);await gate.set();return s.env.held.size;},
   async wait(minutes:number){for(let i=0;i<minutes;i++){s.env.wall+=MIN;s.ticks();gate.draw();await s.settle();}return s.env.held.size;}};
 };
 const day=await open(new Date(2026,11,23,9,0).getTime());
 assert.equal(await day.wait(59),1);assert.equal(leftOverReason(day.run(),{now:day.s.env.wall}),'over','계획보다 길어진 것만으로는 끄지 않는다');
 assert.equal(await day.wait(3),0,'한 시간 넘게 아무 일도 없으면 놓는다');assert.equal(await day.wait(120),0);
 assert.equal(await day.save(keepRun(day.run(),{now:day.s.env.wall,cls:'a'})),1,'이어 하기');assert.equal(await day.wait(62),0);
 assert.equal(await day.save(advanceRun(day.run(),'done',day.s.env.wall)),1,'다음 단계');assert.equal(await day.wait(30),1);
 assert.equal(await day.save({...day.run(),playedAt:day.s.env.wall}),1);assert.equal(await day.wait(59),1,'그사이 놀이를 했으면 그때부터 센다');
 assert.equal(await day.save(endRun(day.run(),day.s.env.wall)),0,'마친 뒤');
 const night=await open(new Date(2026,11,23,23,50).getTime());
 assert.equal(await night.wait(9),1);assert.equal(await night.wait(2),0,'날짜가 바뀌면 놓는다');
});

test('필요한 때만 켜 두는 화면은 그때를 정확히 고른다',()=>{
 const want={
  'ClassTools.tsx':/useWakeLock\(!!tool\)/,'PoolPrepPage.tsx':/useWakeLock\(step==='tv'\)/,'SoloToday.tsx':/const running=startAt!==null;\n useWakeLock\(running\)/,
  'FunRemotePage.tsx':/useWakeLock\(valid&&!ended\)/,'GameHub.tsx':/useWakeLock\(activityOpen\)/,'AdminControlPanel.tsx':/useWakeLock\(activeTab === 'rooms' && !!selectedRoomId\)/,
 };
 for(const [file,call] of Object.entries(want))assert.match(read(`src/presentation/${file}`),call,file);
});

/* ── 잠들었다 깬 뒤의 시계 ── */
test('기기가 잠든 동안 멈추는 시계를 쓰더라도 경기 시계는 실제로 흐른 시간을 센다',async()=>{
 const s=stage(),clock=s.mount(s.load('src/application/useRunningClock.ts').useRunningClock,true,0);
 const pass=(awake:number,asleep=0)=>{s.env.tick+=awake;s.env.wall+=awake+asleep;s.ticks();return clock.draw().out.ms;};
 assert.equal(pass(10_000),10_000);
 await s.show(false);assert.equal(pass(100,60_000),70_100,'60초 잠들었다 깸');await s.show(true);assert.equal(clock.draw().out.ms,70_100);
 assert.equal(pass(5_000),75_100,'깬 뒤에도 이어서 센다');
 await clock.set(false,0);pass(9_000,9_000);assert.equal(clock.out.ms,75_100,'멈춘 동안은 세지 않는다');
 await clock.set(true,0);assert.equal(pass(1_000),76_100);
 // 인터넷 시각 맞추기로 벽시계가 조금 움직이거나 뒤로 가도 시계는 흔들리지 않는다.
 s.env.wall+=400;assert.equal(pass(100),76_200);s.env.wall-=3_600_000;assert.equal(pass(100),76_300);
 clock.out.reset();assert.equal(pass(100),100);await clock.close();assert.equal(s.env.timers.size,0);
});

test('화면이 보이는 동안 기기 시각을 앞으로 고쳐도 경기 시계는 뛰지 않는다',async()=>{
 const s=stage(),clock=s.mount(s.load('src/application/useRunningClock.ts').useRunningClock,true,0);
 const pass=(awake:number,asleep=0)=>{s.env.tick+=awake;s.env.wall+=awake+asleep;s.ticks();return clock.draw().out.ms;};
 for(const jump of [5_000,20_000,5*60_000,3_600_000]){const before=clock.out.read();assert.equal(pass(1_000,jump),before+1_000,`${jump/1000}초 앞으로`);}
 assert.equal(clock.out.read(),4_000,'도착 기록에 쓰는 값도 같다');
 // 고친 뒤에 다른 화면을 보고 와도(깨어 있었음) 그 시간만, 잠들었으면 잠든 시간까지 센다.
 await s.show(false);pass(3_000);await s.show(true);assert.equal(clock.draw().out.ms,7_000);
 await s.show(false);pass(0,30_000);await s.show(true);assert.equal(clock.draw().out.ms,37_000);assert.equal(pass(1_000),38_000);
 // 가려진 채로 되돌리거나 멈춰도 두 번 세지 않는다.
 await s.show(false);pass(0,10_000);clock.out.reset();assert.equal(pass(1_000,5_000),6_000);
 await clock.set(false,0);assert.equal(clock.out.ms,6_000);await s.show(true);await clock.set(true,0);assert.equal(pass(1_000,9_000),7_000);await clock.close();
});
