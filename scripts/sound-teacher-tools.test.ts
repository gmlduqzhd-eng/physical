import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {boardSound,running,timeJustEnded,type BoardState} from '../src/presentation/classroomSounds';
import {VOICE_LINES} from '../src/application/voiceLines';
import {speechText} from '../src/application/speechAnnouncer';

const root=path.resolve(import.meta.dirname,'..'),read=(file:string)=>readFileSync(path.join(root,file),'utf8'),nodeRequire=createRequire(import.meta.url);

/* ── 화면을 브라우저 없이 돌려, 소리와 말이 난 순서를 적는 작은 무대 ── */
type Any=any; // 가짜 React라 모양을 정하지 않는다.
function stage(voiceOn=true){
 const env={now:1_000_000,log:[] as string[],timers:new Map<number,Any>(),camera:{status:'tracking',count:0,energy:0,message:'',mode:'auto',stop(){},reset(){}} as Any};
 let nextTimer=0,active:Any;
 const same=(a:Any,b:Any)=>a&&b&&a.length===b.length&&a.every((v:Any,i:number)=>Object.is(v,b[i]));
 const hooks:Any={
  useState(initial:Any){const a=active,i=a.cursor++;if(!(i in a.states))a.states[i]=typeof initial==='function'?initial():initial;return[a.states[i],(n:Any)=>{const v=typeof n==='function'?n(a.states[i]):n;if(!Object.is(v,a.states[i])){a.states[i]=v;a.dirty=true;}}];},
  useRef(initial:Any){const a=active,i=a.cursor++;return a.states[i]??(a.states[i]={current:initial});},
  useMemo(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.memo[i];if(!old||!same(old.deps,deps))a.memo[i]={deps,value:fn()};return a.memo[i].value;},
  useCallback:(fn:Any,deps:Any)=>hooks.useMemo(()=>fn,deps),
  useEffect(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.effects[i];if(!old||!same(old.deps,deps))a.queue.push(()=>{old?.cleanup?.();a.effects[i]={deps,cleanup:fn()};});},
 };
 hooks.useLayoutEffect=hooks.useEffect;hooks.default=hooks;
 const timer=(fn:Any,ms:number,repeat:boolean)=>{const id=++nextTimer;env.timers.set(id,{fn,ms:Math.max(1,ms),at:env.now+Math.max(1,ms),repeat});return id;};
 const clear=(id:number)=>{env.timers.delete(id);};
 const win:Any={addEventListener(){},removeEventListener(){},setInterval:(f:Any,ms:number)=>timer(f,ms,true),clearInterval:clear,setTimeout:(f:Any,ms:number)=>timer(f,ms,false),clearTimeout:clear};
 class FakeDate extends Date{static now(){return env.now;}}
 const sounds=new Proxy({},{get:(_,name:string)=>name==='msUntilSignalEnds'?()=>0:(...args:Any[])=>{if(name.startsWith('sfx'))env.log.push([name,...args.filter(a=>typeof a!=='undefined')].join(':'));}});
 const voice={enabled:voiceOn,speak(text:string){if(voiceOn)env.log.push('말:'+text);return voiceOn;},stop(){},busy:()=>false,fresh(){}};
 const cache=new Map<string,Any>();
 const nothing=new Proxy(function(){},{get:(_,k)=>k==='then'?undefined:nothing,apply:()=>null}) as Any;
 function load(file:string):Any{
  if(cache.has(file))return cache.get(file);
  const exports:Any={};cache.set(file,exports);
  const require=(name:string):Any=>{
   if(name==='react')return hooks;
   if(name==='react/jsx-runtime'){const jsx=(type:Any,props:Any,key:Any)=>({type,props,key});return {jsx,jsxs:jsx,Fragment:'fragment'};}
   if(name==='react-router-dom')return {useSearchParams:()=>[new URLSearchParams(),()=>{}],useParams:()=>({gameType:'fitness'}),Link:'a'};
   if(name==='lucide-react')return new Proxy({},{get:()=>()=>null});
   if(/\.css$/.test(name))return {};
   if(name.endsWith('/soundEffects'))return sounds;
   if(name.endsWith('/useVoiceCoach'))return {useVoiceCoach:()=>voice};
   if(name.endsWith('/useAudio'))return {useAudio:()=>({playBeep(){env.log.push('옛 삐 소리');}})};
   if(name.endsWith('/useModalDialog'))return {useModalDialog:()=>({current:null})};
   if(name.endsWith('/useMotionCamera'))return {useMotionCamera:()=>env.camera};
   if(name.endsWith('/doneActivities'))return {useDoneActivities:()=>({isDone:()=>false,toggleDone(){},doneKey:'k'})};
   if(name.endsWith('/browserStorage'))return {readJsonStorage:()=>null,readStorage:()=>null,writeStorage(){},removeStorage(){}};
   if(!name.startsWith('.'))return nodeRequire(name);
   const base=path.resolve(path.dirname(file),name.replace(/\.js$/,'')),target=[base+'.ts',base+'.tsx',base].find(existsSync)!;
   // 규칙(domain)과 짧은 말 목록은 진짜를 쓰고, 다른 화면 조각은 비워 둔다.
   return /\/src\/domain\/|\/minigames\/[^/]+\/[a-z]\w*\.ts$|\/useRunningClock|\/activityDetail|\/voiceLines|\/softDisabled/.test(target)?load(target):nothing;
  };
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  vm.runInNewContext(js,{exports,require,console,Date:FakeDate,Math,URLSearchParams,window:win,document:{addEventListener(){},removeEventListener(){},hidden:false,activeElement:null,documentElement:{},body:{classList:{toggle(){},remove(){}}}},performance:{now:()=>env.now},setInterval:win.setInterval,clearInterval:clear,setTimeout:win.setTimeout,clearTimeout:clear,requestAnimationFrame(){}},{filename:file});
  return exports;
 }
 const actors:Any[]=[];
 function mount(fn:Any,props:Any={}){
  const a:Any={states:[],memo:[],effects:[],queue:[],cursor:0,dirty:true,props,tree:null};
  a.flush=()=>{for(let n=0;a.dirty;n++){assert(n<50,'render loop');a.dirty=false;active=a;a.cursor=0;a.queue=[];a.tree=fn(a.props);for(const run of a.queue)run();}return a;};
  a.set=(next:Any)=>{a.props={...a.props,...next};a.dirty=true;a.flush();};
  actors.push(a);return a.flush();
 }
 const nodes=(n:Any):Any[]=>n==null||typeof n==='boolean'?[]:Array.isArray(n)?n.flatMap(nodes):typeof n!=='object'?[]:[n,...nodes(n.props?.children)];
 const text=(n:Any):string=>n==null||typeof n==='boolean'?'':Array.isArray(n)?n.map(text).join(''):typeof n!=='object'?String(n):text(n.props?.children);
 return {env,mount,nodes,
  load:(file:string)=>load(path.join(root,file)),
  /** 화면 파일 안에서만 쓰는 부품(내보내지 않음)을 이름으로 찾아 따로 돌린다. */
  part(page:Any,name:string){const hit=nodes(page.tree).map(n=>n.type).find(t=>typeof t==='function'&&t.name===name);assert(hit,name);return mount(hit);},
  press(a:Any,label:RegExp){const b=nodes(a.tree).find(n=>n.type==='button'&&label.test(text(n)));assert(b,`button ${label}`);b.props.onClick();a.flush();},
  tapPlayer(a:Any,label:string){nodes(a.tree).find(n=>n.props?.['aria-label']===label)!.props.onPointerDown();a.flush();},
  advance(ms:number){const end=env.now+ms;for(let n=0;;n++){assert(n<20000);const due=[...env.timers].filter(([,t])=>t.at<=end).sort((x,y)=>x[1].at-y[1].at)[0];if(!due)break;env.now=due[1].at;if(due[1].repeat)due[1].at+=due[1].ms;else env.timers.delete(due[0]);due[1].fn();for(const a of actors)a.flush();}env.now=end;},
  take(){return env.log.splice(0);},
 };
}

test('the role-swap timer ticks once a second and marks the swap with one clap',()=>{
 const s=stage(),swap=s.part(s.mount(s.load('src/presentation/ClassTools.tsx').ClassTools),'RoleSwap');
 s.press(swap,/시작/);assert.deepEqual(s.take(),['sfxGo']);
 s.advance(60_500);
 const log=s.take(),until=log.indexOf('sfxChange')+1;
 assert.deepEqual(log.slice(0,until),['sfxTimerTick:3','sfxTimerTick:2','sfxTimerTick:1','sfxChange'],'every second is heard once (it used to tick twice)');
 s.press(swap,/일시정지/);assert.deepEqual(s.take(),['sfxStop']);
});

test('the countdown starts short, counts the last five seconds and ends with the long whistle',()=>{
 const s=stage(),page=s.mount(s.load('src/presentation/ClassTools.tsx').ClassTools),timer=s.part(page,'Countdown');
 s.press(timer,/시작/);s.advance(61_000);
 assert.deepEqual(s.take(),['sfxGo','sfxTimerTick:5','sfxTimerTick:4','sfxTimerTick:3','sfxTimerTick:2','sfxTimerTick:1','sfxStop']);
});

test('a race that is over sounds the end signal only, not an arrival note on top of it',()=>{
 const s=stage(),race=s.part(s.mount(s.load('src/presentation/ClassTools.tsx').ClassTools),'Race');
 const go=(label:string)=>{s.nodes(race.tree).find(n=>n.props?.['aria-label']===label)!.props.onClick();race.flush();};
 s.press(race,/출발!/);assert.deepEqual(s.take(),['sfxGo']);
 for(const n of [1,2,3]){s.advance(300);go(`${n}팀 도착`);}
 assert.deepEqual(s.take(),['sfxPop','sfxPop','sfxPop']);
 s.advance(300);go('4팀 도착');assert.deepEqual(s.take(),['sfxStop']);
});

test('beat practice counts in with wood knocks and accents the first beat of each bar',()=>{
 const src=read('src/presentation/ClassTools.tsx');
 assert.match(src,/if\(tick>-5\)sfxCountdown\(\)/);assert.match(src,/sfxBeat\(b%4===0\)/);
 assert.doesNotMatch(src,/sfxTap|sfxClick/,'button sounds are not movement signals');
});

test('class screen: start, pause, end and points have their own sounds; taking a point back is silent',()=>{
 const s=stage(),page=s.mount(s.load('src/presentation/ClassScreenPage.tsx').ClassScreenPage);
 const timer=s.part(page,'ScreenTimer');
 s.press(timer,/▶ 시작/);s.advance(1000);s.press(timer,/^멈춤$/);s.press(timer,/이어서/);
 assert.deepEqual(s.take(),['sfxGo','sfxStop','sfxGo']);
 s.advance(180_000);assert.equal(s.take().at(-1),'sfxStop');
 const scores=s.nodes(page.tree).find(n=>typeof n.type==='function'&&n.type.name==='ScreenScores')!;
 const board=s.mount(scores.type,{type:'fitness'});
 s.press(board,/^\+1$/);assert.deepEqual(s.take(),['sfxCoin']);
 s.press(board,/^−1$/);assert.deepEqual(s.take(),[]);
});

test('the lesson player speaks like a teacher: no titles, times or formal endings, sound before speech',()=>{
 const s=stage(),player=s.mount(s.load('src/presentation/components/ClassPlaylistPlayer.tsx').ClassPlaylistPlayer,{isOpen:true,onClose(){}});
 s.press(player,/수업 시작/);
 const started=s.take();assert.equal(started[0],'sfxGo');assert.equal(started.length,2);
 s.press(player,/일시정지/);s.take();s.press(player,/수업 시작/);assert.deepEqual(s.take(),['sfxGo'],'resuming does not repeat the explanation');
 s.advance(290_500);
 assert.deepEqual(s.take(),['말:'+VOICE_LINES.ten]);
 // 마지막 10초에 멈췄다 이어 해도 다시 말하지 않는다.
 s.press(player,/일시정지/);s.press(player,/수업 시작/);assert.deepEqual(s.take(),['sfxGo']);
 s.advance(10_000);
 const changed=s.take();assert.equal(changed[0],'sfxStop');assert.match(changed[1],/^말:/);assert.equal(changed.length,2);
 s.advance(3_000_000);
 const rest=s.take(),spoken=[...started,...changed,...rest].filter(l=>l.startsWith('말:')).map(l=>l.slice(2));
 assert.equal(rest.at(-2),'sfxGather','the whole lesson ends with the gong');
 for(const line of spoken){
  assert.doesNotMatch(line,/니다|[:&()]|단계|\d+분/,line);assert.match(line,/요[.!]$/,line);
  for(const sentence of line.split(/(?<=[.!])\s/))assert.ok(sentence.length<=25,sentence);
 }
});

test('skipping a step while the clock is stopped changes the screen quietly',()=>{
 const s=stage(),player=s.mount(s.load('src/presentation/components/ClassPlaylistPlayer.tsx').ClassPlaylistPlayer,{isOpen:true,onClose(){}});
 s.press(player,/다음 단계/);assert.deepEqual(s.take(),[]);
 s.press(player,/수업 시작/);const log=s.take();assert.equal(log[0],'sfxGo');assert.match(log[1],/익혀요/,'the current step is read when it really starts');
});

test('split battle: the start whistle blows when the flag really appears, and never after closing',()=>{
 const s=stage(),battle=s.mount(s.load('src/presentation/components/SplitBattleGame.tsx').SplitBattleGame,{isOpen:true,onClose(){}});
 s.press(battle,/깃발 먼저/);assert.deepEqual(s.take(),['말:'+VOICE_LINES.ready],'only "ready" before the flag');
 s.tapPlayer(battle,'플레이어 1');assert.deepEqual(s.take(),[]);
 s.advance(4100);assert.deepEqual(s.take(),['sfxGo']);
 s.tapPlayer(battle,'플레이어 2');
 const end=s.take();assert.match(end[0],/^sfxFanfare/);assert.deepEqual(end.slice(1),['말:홍팀이 이겼어요!']);
 s.press(battle,/다시하기/);s.take();battle.set({isOpen:false});s.advance(5000);assert.deepEqual(s.take(),[]);
});

test('split battle: games that are playable at once whistle at once, and the winning move makes one sound',()=>{
 const s=stage(),battle=s.mount(s.load('src/presentation/components/SplitBattleGame.tsx').SplitBattleGame,{isOpen:true,onClose(){}});
 s.press(battle,/먼저 완성/);assert.deepEqual(s.take(),['sfxGo'],'no late "ready, go" after the game has begun');
 for(let i=0;i<7;i++){s.tapPlayer(battle,'플레이어 1');s.advance(1900);}
 assert.deepEqual(s.take(),Array(7).fill('sfxPop'));
 s.tapPlayer(battle,'플레이어 1');const end=s.take();assert.equal(end.length,2);assert.match(end[0],/^sfxFanfare/);
});

test('the motion camera does not read every fifth count',()=>{
 const run=(voiceOn:boolean)=>{const s=stage(voiceOn),cam=s.mount(s.load('src/presentation/components/MotionCamChallenge.tsx').MotionCamChallenge,{isOpen:true,onClose(){}});for(let n=1;n<=100;n++){s.env.camera={...s.env.camera,count:n};cam.set({});}return s.take();};
 const log=run(true),spoken=log.filter(l=>l.startsWith('말:'));
 assert.deepEqual(spoken,['말:움직임을 10번 찾았어요!','말:움직임을 50번 찾았어요!','말:움직임을 100번 찾았어요!']);
 assert.equal(log.length,100,'one count, one sound');
 assert.deepEqual(run(false),Array(100).fill('sfxPop'),'with the voice off every count is still heard');
 assert.equal(speechText('움직임을 10번 찾았어요!'),'움직임을 열 번 찾았어요!');
});

test('the class TV chooses one sound per change',()=>{
 const base:BoardState={id:'r',status:'playing',whistle:false,left:120,scores:[{id:'a',score:10},{id:'b',score:0}]},to=(change:Partial<BoardState>):BoardState=>({...base,...change});
 assert.equal(boardSound(null,base),null,'opening a running board is quiet');
 assert.equal(boardSound(null,to({whistle:true})),'stop');
 assert.equal(boardSound(to({status:'waiting'}),base),'go');assert.equal(boardSound(to({status:'paused'}),base),'go');
 assert.equal(boardSound(base,to({status:'paused'})),'stop');assert.equal(boardSound(base,to({status:'tsunami'})),'stop');
 assert.equal(boardSound(base,to({whistle:true})),'stop');assert.equal(boardSound(to({whistle:true}),base),'go');
 assert.equal(boardSound(to({whistle:true,status:'paused'}),to({status:'paused'})),null,'releasing the whistle in a paused lesson is not a start');
 assert.equal(boardSound(base,to({status:'finished'})),'finish');assert.equal(boardSound(to({status:'paused'}),to({status:'finished'})),'result','already stopped: results only');
 assert.equal(boardSound(to({left:1}),to({left:0})),'stop');assert.equal(boardSound(to({left:300}),to({left:0})),null,'opening a lesson that ended earlier is quiet');
 assert.equal(boardSound(base,to({scores:[{id:'a',score:20},{id:'b',score:0}]})),'coin');
 assert.equal(boardSound(base,to({scores:[{id:'a',score:5},{id:'b',score:0}]})),null,'taking points back is silent');
 assert.equal(boardSound(base,to({scores:[...base.scores,{id:'c',score:30}]})),null,'a team that joins is not a point');
 assert.equal(boardSound(base,to({status:'finished',scores:[{id:'a',score:20},{id:'b',score:0}]})),'finish','one moment, one sound');
 assert.ok(timeJustEnded(1,0)&&!timeJustEnded(300,0)&&!timeJustEnded(0,0));
});

test('after time is up only extra time starts the class again',()=>{
 const over:BoardState={id:'r',status:'playing',whistle:false,left:0,scores:[]},to=(change:Partial<BoardState>):BoardState=>({...over,...change});
 assert.equal(boardSound(to({whistle:true}),over),null,'letting go of the whistle when time is over');
 assert.equal(boardSound(to({status:'paused'}),over),null);assert.equal(boardSound(to({status:'tsunami'}),over),null);
 assert.equal(boardSound(over,to({left:60})),'go','one more minute');
 assert.equal(boardSound(over,to({left:1})),null,'a corrected clock is not extra time');
 assert.equal(boardSound(over,to({status:'paused',left:60})),null);assert.equal(boardSound(to({whistle:true}),to({whistle:true,left:60})),null);
 // 시간을 더 주며 멈춤을 풀면 상태가 먼저, 시계가 다음에 바뀐다: 시작 소리는 한 번만 난다.
 const steps=[to({status:'paused'}),over,to({left:60}),to({left:59})];
 assert.deepEqual(steps.slice(1).map((now,i)=>boardSound(steps[i],now)),[null,'go',null]);
 // 선생님 리모컨도 같은 규칙을 쓴다.
 assert.ok(running({status:'playing',whistle:false,left:1})&&!running({status:'playing',whistle:false,left:0})&&!running({status:'paused',whistle:false,left:90}));
});

test('stopping a running clock always sounds like stopping, however it is stopped',()=>{
 const s=stage(),page=s.mount(s.load('src/presentation/ClassTools.tsx').ClassTools);
 const timer=s.part(page,'Countdown');
 s.press(timer,/처음으로/);assert.deepEqual(s.take(),[],'nothing was running');
 s.press(timer,/시작/);s.advance(1000);s.press(timer,/처음으로/);assert.deepEqual(s.take(),['sfxGo','sfxStop']);
 const race=s.part(page,'Race');
 s.press(race,/출발!/);s.advance(500);s.press(race,/^멈춤$/);s.press(race,/이어서 출발/);assert.deepEqual(s.take(),['sfxGo','sfxStop','sfxGo']);
 s.press(race,/^멈춤$/);s.take();s.press(race,/처음으로/);assert.deepEqual(s.take(),[]);
 const screen=s.part(s.mount(s.load('src/presentation/ClassScreenPage.tsx').ClassScreenPage),'ScreenTimer');
 s.press(screen,/▶ 시작/);s.advance(1000);s.press(screen,/^5분$/);assert.deepEqual(s.take(),['sfxGo','sfxStop']);
 s.press(screen,/처음으로/);s.press(screen,/^3분$/);assert.deepEqual(s.take(),[]);
});

test('in-game music stays off where the activity has its own beat or needs listening',async()=>{
 const {hasOwnSound}=await import('../src/presentation/inGameMusic');
 const {EXPEDITION_BY_ID}=await import('../src/domain/expeditionGames'),{createExpeditionRound}=await import('../src/domain/expeditionRules');
 for(const g of EXPEDITION_BY_ID.values()){
  if(g.kind!=='B')continue;
  const beats=Array.from({length:g.rounds},(_,r)=>createExpeditionRound(g,r,4)).some(r=>r.steps.some(step=>step.beats));
  if(beats)assert.ok(hasOwnSound(g.id),`${g.id} ${g.name}`);
 }
 const {EXPRESSION_GAMES}=await import('../src/presentation/components/minigames/expression/expressionGamesData');
 for(const g of EXPRESSION_GAMES)if(g.sound||g.videoInfo)assert.ok(hasOwnSound(g.id),g.id);
 for(const id of ['expedition-loop','dribble-rhythm','sound-goalball'])assert.ok(hasOwnSound(id),id);
 assert.ok(hasOwnSound('exp-tablet-42','exp-tablet-41')&&!hasOwnSound('exp-tablet-42','base'),'the chosen course counts');
 for(const id of ['fitness','zigzag','sig-signal-captain','low-animal-parade'])assert.ok(!hasOwnSound(id),id);
});

test('the play page: sound first, a short teacher line, stamps only when one was really added, music follows pause',()=>{
 const page=read('src/presentation/GamePlayPage.tsx');
 const at=page.indexOf('sfxSuccess(); else sfxPop()'),say=page.indexOf('VOICE_LINES.thanks, true)');assert.ok(at>0&&say>at);
 assert.match(page,/totalPlays\(readProgress\(\)\) > playsBefore \? '우리 반 도장을 하나 모았어요!' : VOICE_LINES\.thanks/);
 assert.doesNotMatch(page,/speak\([^\n]*(이 기기에 남겼어요|전송 상태)/);
 assert.match(page,/holdBgm\('game-page', musicHeld \|\| document\.hidden\)/);assert.match(page,/musicHeld = classroomActivity\.paused \|\| isCountingDown/);assert.match(page,/holdBgm\('game-page', false\)/);
});

test('teacher remote only clicks, except the whistle button; student phones have no meaningless beep',()=>{
 const remote=read('src/presentation/TeacherRemote.tsx'),mobile=read('src/presentation/MobileMissionView.tsx');
 assert.match(remote,/if \(!isWhistling\) sfxStop\(\);\s*else if \(running\(\{ status: currentRoom\.status, whistle: false, left: timeLeft \}\)\) sfxGo\(\);\s*else sfxTap\(\);/,'letting go of the whistle after time is up is not a start');assert.equal((remote.match(/sfx(?!Go|Stop|Tap)[A-Z]\w*\(/g)??[]).length,0);
 assert.match(mobile,/timeJustEnded\(leftBefore\.current, timeLeft\)/);
 for(const file of ['GamePlayPage','ClassScreenPage','ClassTools','ScoreBoard','TeacherRemote','MobileMissionView','components/ClassPlaylistPlayer','components/MotionCamChallenge','components/SplitBattleGame','components/QuickPinClassroom'])
  assert.doesNotMatch(read(`src/presentation/${file}.tsx`),/sfxWhistle|sfxWhoosh|sfxUrgentWarning|useAudio|playBeep|new AudioContext|speechSynthesis/,file);
});
