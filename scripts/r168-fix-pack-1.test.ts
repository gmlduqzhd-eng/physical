import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {LOW_PLAYS,LOW_PLAY_BY_ID,LOW_WATCH_SECONDS,isFreezeStep,lowPlayNeedsGear,lowPlaySeconds,lowWatchSeconds,startsNow} from '../src/domain/lowPlays';
import {SEATED_KEYS,SEATED_MOVES,seatedText,spokenStep} from '../src/domain/lowWords';
import {KID_MOVES,kidFrames,seatedMove} from '../src/presentation/components/low/kidPoses';
import {DEFAULT_TODAY,LOW_SETUP_SECONDS,LOW_TURN_SECONDS,TODAY_MINUTES,TODAY_SPACES,buildTodayPlan,lowStageRounds,parseRun,planGear,stagePlanText,startRun,swapLowToSpace,type TodaySettings} from '../src/domain/todayLesson';
import {ROOM_SECONDS,extendedTimeModifier,roomSecondsLeft} from '../src/domain/roomTime';
import {markServiceWorker} from '../vite.config';

const low=(rest:Partial<TodaySettings>={}):TodaySettings=>({...DEFAULT_TODAY,grade:'1~2학년',...rest});
const SEEDS=Array.from({length:40},(_,i)=>i*977+3);
const steps=LOW_PLAYS.flatMap(p=>p.steps.map(s=>({p,s})));

test('1~2학년 수업: 적힌 횟수만큼 하면 계획한 시간이 실제로 채워진다',()=>{
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const seed of SEEDS){
  const plan=buildTodayPlan(low({space,minutes}),seed);
  for(const s of plan.stages){
   const p=LOW_PLAY_BY_ID.get(s.gameId??'');if(!p)continue;
   const n=lowStageRounds(s),used=(LOW_SETUP_SECONDS+n*(lowPlaySeconds(p)+LOW_TURN_SECONDS))/60;
   assert(n>=1&&n<=4,`${p.id} ${n}번`);assert(Math.abs(used-s.minutes)<=2,`${p.id} ${s.minutes}분 계획인데 ${used.toFixed(1)}분`);
   assert(stagePlanText(s).includes(`${n}번`));
  }
 }
});
test('오늘 챙길 것: 준비물이 있는 놀이만 모으고, 준비물 없이 짜면 비어 있다',()=>{
 let withGear=0;
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const seed of SEEDS){
  const plan=buildTodayPlan(low({space,minutes}),seed),need=plan.stages.map(s=>LOW_PLAY_BY_ID.get(s.gameId??'')).filter(p=>p&&lowPlayNeedsGear(p));
  assert.deepEqual(planGear(plan).map(g=>g.title),need.map(p=>p!.name));withGear+=need.length;
  const free=buildTodayPlan(low({space,minutes,noGear:true}),seed);
  assert.deepEqual(planGear(free),[],`${space} ${minutes} ${seed}`);assert.equal(free.stages.length,plan.stages.length);
  const ids=free.stages.flatMap(s=>s.gameId??[]);assert.equal(new Set(ids).size,ids.length);
  const run=startRun(free,1);assert.deepEqual(parseRun(JSON.parse(JSON.stringify(run))),run,'새로고침해도 고른 것이 남는다');
  if(space==='운동장')assert.deepEqual(planGear(swapLowToSpace(run,'교실').plan),[],'비가 와서 바꿔도 준비물이 생기지 않는다');
 }
 assert(withGear>0);assert.deepEqual(buildTodayPlan(low(),5).stages,buildTodayPlan(low({noGear:undefined}),5).stages);
 assert.equal(parseRun({...startRun(buildTodayPlan(low(),1),1),plan:{...buildTodayPlan(low(),1),settings:{...low(),noGear:'yes'}}}),null);
});
test('앉아서 하기: 큰 글씨도 문장도 걷기·뛰기·서기를 시키지 않는다',()=>{
 const texts=new Set(steps.flatMap(({s})=>[s.cue,s.say]));
 for(const k of SEATED_KEYS)assert(texts.has(k),`쓰지 않는 문장: ${k}`);
 for(const {p,s} of steps)for(const t of [s.cue,s.say])assert.doesNotMatch(seatedText(t),/걸어|걷|뛰|뛸|일어서|일어나|(^| )서요|서서|한 걸음/,`${p.id}: ${t} → ${seatedText(t)}`);
});
test('읽어 주는 말: 큰 글씨가 빠지지 않고, 같은 말을 두 번 하지 않으며, “얼음!”은 미리 보여 주지 않는다',()=>{
 const letters=(t:string)=>t.replace(/[^\p{L}\p{N}]/gu,'');
 for(const {p,s} of steps){
  const said=letters(spokenStep(s.cue,s.say));
  for(const w of s.cue.split(/\s+/).map(letters).filter(Boolean))assert(said.includes(w.replace(/(요|다)$/u,'').slice(0,2)),`${p.id}: ${s.cue} / ${spokenStep(s.cue,s.say)}`);
  assert.doesNotMatch(spokenStep(s.cue,s.say),/(\S{2,}[!.]) \1/u,p.id);
  assert.equal(lowWatchSeconds(s)===0,startsNow(s));assert.ok(!isFreezeStep(s)||startsNow(s));if(!startsNow(s))assert(lowWatchSeconds(s)>=LOW_WATCH_SECONDS);
 }
 assert(steps.filter(({s})=>isFreezeStep(s)).length>=7);
});
test('세어서 하는 동작: 말한 수와 그림이 움직이는 횟수가 같다',()=>{
 const num:Record<string,number>={한:1,하나:1,두:2,둘:2,세:3,셋:3,네:4,넷:4,다섯:5};
 let n=0;
 for(const {p,s} of steps){
  if(!s.count)continue;n++;
  const said=[...`${s.say}`.matchAll(/(한|두|세|네|다섯) 번/g)].map(m=>num[m[1]]);
  if(said.length)assert.deepEqual(s.count.map(c=>c[1]),said,`${p.id}: ${s.say}`);else{const all=[...s.say.matchAll(/하나|둘|다섯|셋|넷/g)].map(m=>num[m[0]]);assert.equal(s.count[0][1],Math.max(...all),`${p.id}: ${s.say}`);}
  for(const seated of [false,true]){
   const frames=kidFrames(s.move,seated,s.count),hits=s.count.reduce((a,c)=>a+c[1],0);
   assert.equal(frames.length,1+s.count.length+hits*2,`${p.id}`);assert(frames.reduce((a,f)=>a+f.seconds,0)<=s.seconds,`${p.id}: 동작 시간 안에 한 차례를 다 보여 준다`);
  }
 }
 assert(n>=14);
 // 몇 번 하라고 말하면 그림도 그만큼만 한다(한 번씩 번갈아 하는 것과 튀기는 횟수는 뺀다).
 for(const {p,s} of steps)if(/(두|세|네|다섯) 번/.test(s.say))assert(s.count,`${p.id}: ${s.say}`);
});
test('앉은 그림: 걷고 뛰는 동작은 발을 구르고, 앉아서 하는 말과 맞게 두 자세가 다르다',()=>{
 for(const [name,m] of Object.entries(KID_MOVES)){
  const k=seatedMove(m);assert.deepEqual(k.a.hip,k.b.hip,name);
  if(m.feet)assert.notDeepEqual([k.a.lFoot,k.a.rFoot],[k.b.lFoot,k.b.rFoot],name);
  // 머리에 올리고 버티기는 앉아서 가만히 있는 것이 맞다.
  if(!m.still&&name!=='bagHead')assert.notDeepEqual(k.a,k.b,name);
 }
 for(const {p,s} of steps){
  const say=seatedText(s.say),m=KID_MOVES[SEATED_MOVES[s.say]??s.move],k=seatedMove(m),lifted=(q:typeof k.a)=>[q.lFoot,q.rFoot].filter(f=>f[1]<112).length;
  if(/발을 (콩콩 )?굴러요/.test(say))assert(m.feet,`${p.id}: ${say} (${s.move})`);
  if(/한 발을 .*들어요|바꿔서 들어/.test(say))assert(lifted(k.a)===1&&lifted(k.b)===1,`${p.id}: ${say}`);
  if(/번갈아 짚어요/.test(say))assert.deepEqual(k.path!.map(lifted),[0,1,0,2,0]);
 }
 const said=new Set(steps.map(({s})=>s.say));for(const key of Object.keys(SEATED_MOVES))assert(said.has(key),key);
});
test('수업방 시간: 끝나고 한참 지나 +1분을 눌러도 지금부터 1분이고, 멈춤·줄이기도 맞다',()=>{
 const t0=Date.parse('2026-12-01T00:00:00Z'),started_at=new Date(t0).toISOString(),room={started_at,global_time_modifier:0};
 for(const after of [0,100,299,300,301,900,4000]){
  const now=t0+after*1000,before=roomSecondsLeft(room,now),next={...room,global_time_modifier:extendedTimeModifier(room,60,now)};
  assert.equal(roomSecondsLeft(next,now),before+60,`${after}초 뒤`);assert(Number.isInteger(next.global_time_modifier));
  assert.equal(roomSecondsLeft(next,now+20_000),before+40);
  assert.equal(roomSecondsLeft({...room,global_time_modifier:extendedTimeModifier(room,-60,now)},now),Math.max(0,before-60));
 }
 const paused={started_at:null,global_time_modifier:-ROOM_SECONDS};assert.equal(roomSecondsLeft(paused,t0),0);
 assert.equal(roomSecondsLeft({...paused,global_time_modifier:extendedTimeModifier(paused,60,t0)},t0),60);
 assert.equal(extendedTimeModifier(room,60,t0+100_000),60,'시간이 남아 있으면 전과 같이 그만큼만 더한다');
});
test('새 배포: 파일이 하나라도 달라지면 서비스워커 글이 바뀌고, 같으면 그대로다',()=>{
 const files=[['assets/a-1.js','a'],['index.html','<html>']] as const,one=markServiceWorker('self.x=1;\n',files);
 assert(one.startsWith('self.x=1;\n// build '));assert.equal(one,markServiceWorker('self.x=1;\n',[files[1],files[0]]));
 assert.notEqual(one,markServiceWorker('self.x=1;\n',[files[0],['index.html','<html >']]));assert.notEqual(one,markServiceWorker('self.x=1;\n',[...files,['fonts/f.woff2',new Uint8Array([1])]]));
});

test('선생님 공지와 멈춤 안내는 화면을 모두 덮는 진행 화면보다 앞에 있다',()=>{
 const css=readFileSync('src/presentation/GameTheme.css','utf8'),z=(file:string,sel:string)=>Number(new RegExp(`${sel}\\{[^}]*z-index:(\\d+)`).exec(file)![1]);
 const full=Math.max(z(readFileSync('src/presentation/components/minigames/common/PhonePlay.css','utf8'),'\\.phone-play\\.phone-class'),z(readFileSync('src/presentation/components/fun/fun.css','utf8'),'\\.fun-arena'));
 assert(z(css,'\\.activity-classroom-notice')>full);assert(z(css,'\\.activity-classroom-pause')>z(css,'\\.activity-classroom-notice'));
});

test('오프라인 준비를 마친 기기는 새 버전 파일을 다 받기 전까지 이전 첫 화면을 그대로 쓴다',async()=>{
 const origin='https://physical.test',store=new Map<string,Response>(),key=(k:string|{url:string})=>new URL(typeof k==='string'?k:k.url,origin).href;
 const cache={async put(k:string,v:Response){store.set(key(k),v.clone());},async match(k:string){return store.get(key(k))?.clone();},async keys(){return [...store.keys()].map(url=>({url}));},async delete(k:{url:string}){return store.delete(key(k));}};
 let build=1,holdAssets:Promise<void>|null=null;
 const page=()=>new Response(`<html><script type="module" src="/assets/index-${build}.js"></script></html>`,{headers:{'Content-Type':'text/html'}});
 const network=async(r:string|{url:string})=>{const url=key(r);if(url.endsWith('.json'))return new Response(JSON.stringify([`/assets/today-${build}.js`]),{headers:{'Content-Type':'application/json'}});if(url.includes('/assets/')){await holdAssets;return new Response('bytes',{headers:{'Content-Type':'text/javascript'}});}return page();};
 const on:Record<string,(e:unknown)=>void>={};
 vm.runInNewContext(readFileSync('public/sw.js','utf8'),{self:{location:{origin},addEventListener(n:string,h:(e:unknown)=>void){on[n]=h;},async skipWaiting(){},clients:{async claim(){}}},fetch:network,caches:{async open(){return cache;},async keys(){return ['physical-v3'];},async delete(){return true;}},URL,Response,Promise,Set,JSON,Date});
 const wait=(name:string,extra={})=>{let task:Promise<unknown>|undefined;on[name]({...extra,waitUntil(p:Promise<unknown>){task=p;}});return task!;};
 const open=async()=>{let reply:Promise<Response>|undefined;on.fetch({request:{method:'GET',mode:'navigate',url:origin+'/today',destination:'document'},respondWith(p:Promise<Response>){reply=p;}});return (await reply!).text();};
 const shell=()=>store.get(origin+'/')!.clone().text();
 await wait('install');await wait('activate');await wait('message',{data:{type:'cache-all'},ports:[{postMessage(){}}]});
 build=2;assert.match(await open(),/index-2/,'인터넷이 되면 새 화면을 보여 준다');assert.match(await shell(),/index-1/,'파일이 아직 이전 것이라 첫 화면도 이전 것을 남긴다');
 let release=()=>{};holdAssets=new Promise(r=>{release=r;});const installing=wait('install');await new Promise(r=>setTimeout(r,20));
 assert.match(await shell(),/index-1/,'받는 동안에도');release();await installing;await wait('activate');
 assert.match(await shell(),/index-2/);assert(store.has(origin+'/assets/today-2.js'));assert(!store.has(origin+'/assets/today-1.js'));
});
