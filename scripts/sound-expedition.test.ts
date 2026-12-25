import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import ts from 'typescript';
import './render-for-test';
import {getMergedGame,isAvailableGame} from '../src/domain/gameLifecycle';
import {EXPEDITION_GAMES} from '../src/domain/expeditionGames';
import {expeditionRehearsal} from '../src/domain/expeditionRevamps';
import {PRACTICE_DONE_LINE,PREVIEW_LINE,SPOKEN_MAX,expeditionSay,politeVerb,spokenLine} from '../src/domain/expeditionSpeech';
import {CALM_QUESTS,questSay} from '../src/domain/expeditionQuestSpeech';
import {FLAGSHIP_IDS,FLAGSHIP_SAY} from '../src/domain/flagship';
import {MERGED_MOVEMENT_IDS,makeMergedMovementRound} from '../src/domain/mergedMovementVariants';
import {QUEST_IDS,makeQuestRound} from '../src/domain/movementQuests';
import {estimateSpeechMs} from '../src/domain/phonePlayBriefs';
import {splitQuestCue} from '../src/domain/questCueView';
import {SCREEN_FINISH_LINE,SCREEN_LESSONS,SCREEN_ROUND_MS,sharedScreenCue,sharedScreenIntro} from '../src/domain/sharedScreen';
import {buildExpedition} from '../src/application/playResumeExpedition';
import {VOICE_LINES} from '../src/application/voiceLines';
import {EXPRESSION_GAMES} from '../src/presentation/components/minigames/expression/expressionGamesData';
import {expressionSay} from '../src/presentation/components/minigames/expression/expressionSay';

const root=path.resolve(import.meta.dirname,'..'),read=(file:string)=>readFileSync(path.join(root,file),'utf8'),nodeRequire=createRequire(import.meta.url);
const MINI='src/presentation/components/minigames/';

/* ── 읽는 말 전수 검사 ── */
/** 소리 내어 읽기에 어색하지 않은 말인지: 기호·이름표·시스템 말이 없고, 짧고, 말끝이 맺어진다. */
function natural(line:string,where:string){
 const tell=`${where}: ${line}`;
 assert(line.trim(),`${where}: 읽을 말이 없다`);assert.equal(line,line.trim(),tell);
 assert.doesNotMatch(line,/[:●▲■◆★♥○△□◇→←↔·×…()（）{}[\]]|undefined|NaN| {2}/,`기호 — ${tell}`);
 assert.doesNotMatch(line,/기록|입력|확인해 주세요|저장|전송|기기|화면|버튼|센서|점수|라운드/,`시스템 말 — ${tell}`);
 assert(line.length<=SPOKEN_MAX,`${line.length}자 — ${tell}`);
 // 이름표 말끝('던지기', '옆걸음')이 문장 끝에 남지 않는다.
 for(const sentence of line.split(/(?<=[.!?])\s+/)){assert.match(sentence,/[.!?]$/,`맺음 — ${tell}`);assert.doesNotMatch(sentence,/[가-힣]기[.!?]$/,`이름표 말끝 — ${tell}`);}
}
/** 외치는 말('초록!')만 있지 않고 해요체 문장이 하나는 있다. */
const politeEnd=(line:string,where:string)=>assert.match(line,/요[.!?]/,`해요체 — ${where}: ${line}`);

test('every step of the available expeditions has a short natural line, standing and easy',()=>{
 const games=EXPEDITION_GAMES.filter(g=>g.kind==='B'&&isAvailableGame(g.id));assert(games.length>=26);
 for(const game of games)for(let round=0;round<game.rounds;round++)for(const players of [game.players,4])for(let seed=1;seed<=6;seed++){
  if(game.spec[0]==='S'&&players!==game.players)continue;
  const plan=buildExpedition(game,round,players,{seed,gentle:seed%2===0,pace:1});
  for(const step of [...plan.steps,...expeditionRehearsal(plan).steps])for(const easy of [false,true]){
   const line=expeditionSay(game.spec,step,easy),where=`${game.spec} ${easy?'쉬운 동작':'기본'}`;
   natural(line,where);if(game.spec!=='S03')politeEnd(line,where);
   // 쉬운 동작은 지금 할 일을 대신하는 말이지, 모든 단계에 똑같이 붙는 안내문이 아니다.
   assert(!line.includes(game.alternative.slice(0,12)),where);
  }
  // 색·방향이 있는 단계는 쉬운 동작에서도 어느 쪽인지 말해 준다(박자 단계는 박자만).
  for(const step of plan.steps)if(!step.beats)for(const [word,said] of [['빨강','빨'],['파랑','파'],['노랑','노'],['초록','초록']] as const)if(step.instruction.includes(word)&&!/멈추기/.test(step.instruction))assert(expeditionSay(game.spec,step,true).includes(said),`${game.spec}: ${step.instruction}`);
 }
});
test('the lines the owner asked for are spoken as a teacher would say them',()=>{
 const step=(instruction:string)=>({title:'',instruction});
 assert.equal(expeditionSay('S10',step('지형에 맞게 이동해요: 평지: 큰 걸음')),'평지예요. 크게 걸어요!');
 assert.equal(expeditionSay('S07',step('걸어서 콘 상태를 바꿔요: 빨강 ● 콘 세우기')),'빨간 콘을 세워요.');
 assert.match(expeditionSay('S31',step('콩주머니 배송: 회수 신호: 모두 멈춘 뒤 공 가져오기')),/^모두 멈춰요!/,'안전한 순서가 그대로 남는다');
 assert.equal(expeditionSay('S03',step('거꾸로! 오른쪽 · 부른 쪽의 반대로 옆걸음')),'거꾸로! 오른쪽!');
 for(const line of [PREVIEW_LINE,PRACTICE_DONE_LINE])natural(line,'진행');
});
test('labels without a hand-written line are turned into 해요체, not read as labels',()=>{
 for(const [stem,said] of [['던지','던져요'],['멈추','멈춰요'],['걷','걸어요'],['받','받아요'],['보','봐요'],['모으','모아요'],['구르','굴러요'],['고르','골라요'],['잇','이어요'],['딛','디뎌요'],['쉬','쉬어요'],['돌아오','돌아와요'],['이동하','이동해요'],['놓','놓아요']])assert.equal(politeVerb(stem),said);
 assert.equal(spokenLine('빨강 ● 표적에 던지기'),'빨간 표적에 던져요.');assert.equal(spokenLine('초록 ◆'),'초록 쪽으로 가요.');
 for(const game of EXPEDITION_GAMES.filter(g=>g.kind==='B'&&!isAvailableGame(g.id)))for(let round=0;round<game.rounds;round++)for(const step of buildExpedition(game,round,game.players,{seed:3,gentle:false,pace:1}).steps)for(const easy of [false,true]){
  const line=expeditionSay(game.spec,step,easy);assert(line);assert.doesNotMatch(line,/[:●▲■◆→]| · /,`${game.spec}: ${line}`);assert(line.length<=SPOKEN_MAX,`${game.spec}: ${line}`);
 }
});
test('every step of the available expression activities has its own line, also for small movement',()=>{
 const games=EXPRESSION_GAMES.filter(g=>isAvailableGame(g.id));assert(games.length>=35);
 for(const game of games)game.steps.forEach((step,i)=>{
  const say=expressionSay(game.id,i,step),small=expressionSay(game.id,i,step,true);
  for(const line of [say,small])natural(line,`${game.id} ${i+1}`);
  // 작은 동작도 지금 할 동작을 말한다: 제목과 '자리에서 작은 동작으로'만 되풀이하지 않는다.
  assert.doesNotMatch(small,/자리에서 작은 팔·손 동작으로/);
  assert.notEqual(small,`앉아서 작게 해 봐요. ${say}`,`${game.id} ${i+1}: 직접 쓴 말이 있어야 한다`);
 });
 for(const game of EXPRESSION_GAMES)game.steps.forEach((step,i)=>assert(expressionSay(game.id,i,step,true).length<=SPOKEN_MAX));
});
test('every signal of the 25 quests is a natural line in every setting; the rhythm quest stays wordless',()=>{
 const ids=QUEST_IDS.filter(id=>isAvailableGame(id));assert.equal(ids.length,25);
 const settings=[false,true].flatMap(seated=>[false,true].flatMap(practice=>[2,3,4].flatMap(players=>[1,2,7].map(seed=>({seated,practice,players,seed,gentle:true})))));
 for(const id of ids)for(const s of settings)for(let round=0;round<3;round++){
  const first=makeQuestRound(id,round,s);
  for(const choice of [undefined,...first.choices.map(c=>c.id)])makeQuestRound(id,round,s,choice).cues.forEach((cue,i)=>{
   const main=splitQuestCue(cue).main,line=questSay(id,main,{seated:s.seated,first:i===0});
   if(id==='dribble-rhythm'){assert.equal(line,'');return;}
   natural(line,`${id} [${main}]`);politeEnd(line,id);
   const spot=/^(\d)번/.exec(main)?.[1];if(spot)assert(line.includes(`${spot}번`),`번호를 빠뜨리지 않는다: ${id} ${main} → ${line}`);
   for(const side of ['왼','오른'])if(main.startsWith(side)&&!/받는 친구/.test(main))assert(line.includes(side),`${main} → ${line}`);
   if(/모두 멈춘 뒤/.test(main))assert.match(line,/^모두 멈춰요!/);
  });
 }
 for(const id of CALM_QUESTS)assert(ids.includes(id as typeof ids[number]));
 for(const id of MERGED_MOVEMENT_IDS)for(const seated of [false,true])for(const cue of makeMergedMovementRound(id,0,{seated,practice:true,players:2,seed:1,gentle:true}).cues){
  const line=questSay('',splitQuestCue(cue).main,{seated});assert.doesNotMatch(line,/[:●▲■◆→]| · |[가-힣]기[.!?]/,`${id}: ${line}`);politeEnd(line,id);
 }
});
test('shared screen and flagship lines are natural, and 출동 is only said when it is time to move',()=>{
 for(const {id} of SCREEN_LESSONS)for(const seated of [false,true])for(let round=0;round<3;round++){
  natural(sharedScreenIntro(id,round,seated),id);
  for(let t=0;t<SCREEN_ROUND_MS;t+=300){const cue=sharedScreenCue(id,round,t,seated);
   if(id==='rhythm'){assert.equal(cue.say,'','박자 놀이는 박자 소리만 낸다');continue;}
   natural(cue.say,id);if(id==='signals')assert.equal(cue.say.startsWith('출동!'),cue.active);
   if(seated)assert.doesNotMatch(cue.say,/발을/);}
 }
 natural(SCREEN_FINISH_LINE,'finish');for(const id of FLAGSHIP_IDS)natural(FLAGSHIP_SAY[id],id);
});

/* ── 화면을 브라우저 없이 돌려, 소리와 말이 난 순서를 적는 작은 무대 ── */
type Any=any; // 가짜 React라 모양을 정하지 않는다.
/** speechMs: 한 번 말하는 데 걸리는 시간(붙잡아 두기 검사용). */
function stage({voiceOn=true,speechMs=0,resume=null}:{voiceOn?:boolean;speechMs?:number;/** 이 탭에 남아 있던 하던 자리. */resume?:unknown}={}){
 const env={now:1_000_000,log:[] as string[],at:[] as number[],timers:new Map<number,Any>(),classPaused:false,talkingUntil:0,on:voiceOn,/** 놀이 음악·말을 붙잡은 곳(화면이 넘긴 값 그대로). */ musicHeld:false,voicePaused:false};let nextTimer=0,active:Any;
 const push=(entry:string)=>{env.log.push(entry);env.at.push(env.now);};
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
 const win:Any={addEventListener(){},removeEventListener(){},scrollTo(){},scrollBy(){},location:{search:''},setInterval:(f:Any,ms:number)=>timer(f,ms,true),clearInterval:clear,setTimeout:(f:Any,ms:number)=>timer(f,ms,false),clearTimeout:clear};
 class FakeDate extends Date{static now(){return env.now;}}
 const sounds=new Proxy({},{get:(_,name:string)=>name==='msUntilSignalEnds'?()=>0:(...args:Any[])=>{if(name.startsWith('sfx'))push([name,...args].join(':'));}});
 const pauses=(o?:{paused?:boolean})=>{env.voicePaused=!!o?.paused;};
 const say=(text:string)=>{if(!env.on||env.voicePaused)return false;push('말:'+text);env.talkingUntil=env.now+speechMs;return true;};
 const stop=()=>{env.talkingUntil=0;},busy=()=>env.now<env.talkingUntil,fresh=()=>{},prefs=()=>({on:env.on,talk:'less',rate:'normal',volume:'normal'});
 const cache=new Map<string,Any>(),nothing=new Proxy(function(){},{get:(_,k)=>k==='then'?undefined:nothing,apply:()=>null}) as Any;
 function load(file:string):Any{
  if(cache.has(file))return cache.get(file);
  const exports:Any={};cache.set(file,exports);
  const require=(name:string):Any=>{
   if(name==='react')return hooks;
   if(name==='react/jsx-runtime'){const jsx=(type:Any,props:Any,key:Any)=>({type,props,key});return {jsx,jsxs:jsx,Fragment:'fragment'};}
   if(name==='react-router-dom')return {useSearchParams:()=>[new URLSearchParams(env.lesson?{lesson:env.lesson}:{}),()=>{}],Link:'a'};
   if(name==='lucide-react')return new Proxy({},{get:()=>()=>null});
   if(/\.css$/.test(name))return {};
   if(name.endsWith('/soundEffects'))return sounds;
   if(name.endsWith('/fxPrefs'))return {getFxPrefs:()=>({on:true,level:'normal'})};
   if(name.endsWith('/useVoiceCoach'))return {useVoiceCoach:(o?:Any)=>{pauses(o);return {enabled:env.on,speak:say,stop,busy,fresh};}};
   if(name.endsWith('/useTvVoice'))return {useTvVoice:(o?:Any)=>{pauses(o);return {prefs:prefs(),status:'ok',say,stop,busy,fresh};},useBgmHold:(on:boolean)=>{env.musicHeld=on;}};
   if(name.endsWith('/voicePrefs'))return {setVoiceOn:(on:boolean)=>{env.on=on;}};
   if(name.endsWith('/ActivityPauseContext'))return {useActivityPause:()=>env.classPaused};
   if(name.endsWith('/BackgroundMusicContext'))return {useBackgroundMusic:()=>({suppress(){}})};
   if(name.endsWith('/useModalDialog'))return {useModalDialog:()=>({current:null})};
   if(name.endsWith('/useGameTimeouts'))return {useGameTimeouts:()=>hooks.useCallback((f:Any,ms:number)=>win.setTimeout(f,ms),[])};
   if(name.endsWith('/useStepFocus'))return {canSpeak:()=>true,useStepFocus(){}};
   if(/\/playResume(Quest)?$/.test(name))return {loadPlay:()=>resume,clearPlayResume(){},savePlayResume(){},parseQuestResume:()=>null,parseExpressionResume:()=>null,isCount:()=>true,isPace:()=>true,isRecordOf:()=>true};
   if(name.endsWith('/stickyTop'))return {stickyTopBottom:()=>0};
   if(!name.startsWith('.'))return nodeRequire(name);
   const base=path.resolve(path.dirname(file),name.replace(/\.js$/,'')),target=[base+'.ts',base+'.tsx',base].find(existsSync)!;
   return /\/src\/domain\/|\/minigames\/[^/]+\/[a-z]\w*\.ts$|\/playResumeExpedition|\/voiceLines|\/expeditionExpressionData/.test(target)?load(target):nothing;
  };
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const document={addEventListener(){},removeEventListener(){},hidden:false};
  vm.runInNewContext(js,{exports,require,console,Date:FakeDate,Math:Object.assign(Object.create(Math),{random:()=>0.31}),URLSearchParams,window:win,document,crypto:globalThis.crypto,queueMicrotask:(f:Any)=>f(),performance:{now:()=>env.now},setInterval:win.setInterval,clearInterval:clear,setTimeout:win.setTimeout,clearTimeout:clear},{filename:file});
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
 return {env:env as typeof env&{lesson?:string},mount,nodes,text,load:(file:string)=>load(path.join(root,file)),
  press(a:Any,label:RegExp|string){const b=nodes(a.tree).find(n=>n.type==='button'&&(typeof label==='string'?n.props.className?.includes(label):label.test(text(n))));assert(b,`button ${label}: ${nodes(a.tree).filter(n=>n.type==='button').map(text).join(' / ')}`);b.props.onClick();a.flush();},
  check(a:Any,label:string,checked=true){const l=nodes(a.tree).find(n=>n.type==='label'&&text(n).includes(label));assert(l,label);nodes(l).find(n=>n.type==='input').props.onChange({target:{checked}});a.dirty=true;a.flush();},
  advance(ms:number){const end=env.now+ms;for(let n=0;;n++){assert(n<40000);const due=[...env.timers].filter(([,t])=>t.at<=end).sort((x,y)=>x[1].at-y[1].at)[0];if(!due)break;env.now=due[1].at;if(due[1].repeat)due[1].at+=due[1].ms;else env.timers.delete(due[0]);due[1].fn();for(const a of actors)a.flush();}env.now=end;},
  take(){env.at.splice(0);return env.log.splice(0);},
 };
}
const KNOCKS=['sfxCountdown','sfxCountdown','sfxCountdown'];
/** 같은 순간에 효과음이 둘 이상 나지 않는다. */
const oneAtATime=(s:ReturnType<typeof stage>)=>{const fx=s.env.at.filter((_,i)=>s.env.log[i].startsWith('sfx'));assert.equal(new Set(fx).size,fx.length,'한 순간에 소리 하나: '+s.env.log.join(' '));};
const expedition=(spec:string,opts:Parameters<typeof stage>[0]={})=>{const s=stage(opts),game=EXPEDITION_GAMES.find(g=>g.spec===spec)!,a=s.mount(s.load(MINI+'expedition/ExpeditionActivity.tsx').ExpeditionActivity,{game,groupId:'t',solo:true,enqueueAction(){}});return {s,a,game};};

test('expedition: three knocks, the whistle, one line per step, then the end whistle and one closing line',()=>{
 const {s,a}=expedition('S10');s.press(a,'expedition-primary');s.advance(3000);
 assert.deepEqual(s.env.log.slice(0,5),[...KNOCKS,'sfxGo','말:평지예요. 크게 걸어요!']);oneAtATime(s);s.take();
 s.advance(8100);assert.deepEqual(s.take(),['말:좁은 길이에요. 옆으로 걸어요!'],'말이 나오면 다른 소리는 내지 않는다');
 s.press(a,/일시정지/);s.advance(5000);assert.deepEqual(s.take(),[]);
 s.press(a,/계속하기/);assert.deepEqual(s.take(),['말:좁은 길이에요. 옆으로 걸어요!'],'이어 할 때는 호루라기 없이 할 일만 다시');
 s.advance(8100);s.take();s.advance(8100);
 assert.deepEqual(s.take(),['sfxStop','말:'+VOICE_LINES.done]);
});
test('expedition with the voice off still claps on every change, and the sound button silences everything',()=>{
 const {s,a}=expedition('S10',{voiceOn:false});s.press(a,'expedition-primary');s.advance(27_500);
 assert.deepEqual(s.take(),[...KNOCKS,'sfxGo','sfxChange','sfxChange','sfxStop']);
 const quiet=expedition('S10');quiet.s.press(quiet.a,'expedition-primary');quiet.s.press(quiet.a,/소리 끄기/);quiet.s.take();quiet.s.advance(27_500);
 assert.deepEqual(quiet.s.take(),[]);
});
test('expedition rhythm: the task is read before the start, then only beats with the first beat of the bar accented',()=>{
 const {s,a}=expedition('S12',{speechMs:4000});s.press(a,'expedition-primary');s.advance(3900);
 assert.deepEqual(s.take(),['말:네 칸에서 박자에 맞춰 발을 옮겨요.'],'다 읽을 때까지 초읽기를 미룬다');
 s.advance(3200);assert.deepEqual(s.take(),[...KNOCKS,'sfxGo']);
 s.advance(23_500);const beats=s.take();
 assert(beats.every(x=>x.startsWith('sfxBeat')),beats.join());assert.equal(beats.length,31,'첫 박자는 시작 호루라기가 대신한다');
 assert.deepEqual(beats.map((x,i)=>x==='sfxBeat:true'?i+1:0).filter(Boolean),[8,16,24]);
 s.advance(900);assert.equal(s.take()[0],'sfxStop');
});
test('expedition rhythm and timing: a first instruction cut by a pause is read again before the count',()=>{
 for(const spec of ['S12','S29']){
  const {s,a}=expedition(spec,{speechMs:4000});s.press(a,'expedition-primary');const line=s.take()[0];assert.match(line,/^말:/,spec);
  s.advance(1500);s.press(a,/일시정지/);s.advance(5000);assert.deepEqual(s.take(),[],spec);
  s.press(a,/계속하기/);assert.deepEqual(s.take(),[line],spec);s.advance(3900);assert.deepEqual(s.take(),[],`${spec}: 다 읽을 때까지 초읽기를 미룬다`);
  s.advance(3200);assert.deepEqual(s.take().slice(0,4),[...KNOCKS,'sfxGo'],spec);
 }
 // 다 읽은 뒤에 멈췄으면 다시 읽지 않는다.
 const {s,a}=expedition('S12',{speechMs:2000});s.press(a,'expedition-primary');s.advance(3200);s.take();s.press(a,/일시정지/);s.advance(1000);s.press(a,/계속하기/);assert.ok(!s.take().some(x=>x.startsWith('말:')));
});
test('a voice that never reports its end cannot hold the start for more than eight seconds',()=>{
 const {s,a}=expedition('S12',{speechMs:1e9});s.press(a,'expedition-primary');s.advance(11_300);assert(s.take().includes('sfxGo'));
});
test('expedition: changing step in a rhythm game is one sound, the clap standing in for beat one',()=>{
 for(const voiceOn of [false,true]){
  const {s,a}=expedition('S18',{voiceOn});s.press(a,'expedition-primary');s.advance(60_000);oneAtATime(s);
  const at=(what:string)=>s.env.at.filter((_,i)=>s.env.log[i]===what),beats=s.env.at.filter((_,i)=>s.env.log[i].startsWith('sfxBeat'));
  if(voiceOn)assert.equal(at('sfxChange').length,0);
  else{assert(at('sfxChange').length>0);for(const t of at('sfxChange'))assert(!beats.some(b=>Math.abs(b-t)<200),`손뼉 바로 옆에 북소리가 없다: ${s.env.log.join(' ')}`);}
 }
});
test('pausing inside an activity also stops the music, and never blocks the closing line',()=>{
 const e=expedition('S10');e.s.press(e.a,'expedition-primary');e.s.advance(4000);assert.equal(e.s.env.musicHeld,false);
 e.s.press(e.a,/일시정지/);assert.equal(e.s.env.musicHeld,true);e.s.press(e.a,/계속하기/);assert.equal(e.s.env.musicHeld,false);
 // 멈춘 채 '쉬어요'로 마지막 판을 마쳐도, 이어서 결과 화면이 하는 말은 막히지 않는다.
 e.s.press(e.a,/일시정지/);assert.equal(e.s.env.voicePaused,false);
 const q=quest('zigzag');q.s.press(q.a,'mq-primary');q.s.advance(5000);assert.equal(q.s.env.voicePaused,false);
 q.s.press(q.a,/일시정지/);assert.equal(q.s.env.voicePaused,true);q.s.press(q.a,/작전 다시 고르기/);assert.equal(q.s.env.voicePaused,false);
 const x=expressive('seed_sprout');assert.equal(x.s.env.musicHeld,true,'3-2-1을 세는 동안에는 음악도 쉰다');x.s.advance(4000);assert.equal(x.s.env.musicHeld,false);
 x.s.press(x.a,/다음 단계/);x.s.press(x.a,/다음 단계/);x.s.press(x.a,/일시정지/);assert.equal(x.s.env.voicePaused,true);x.s.take();
 x.s.press(x.a,/활동 마치고/);assert.deepEqual(x.s.take(),['sfxStop','말:'+VOICE_LINES.done]);
});
test('expedition: the easy movement replaces the line instead of being added to it',()=>{
 const {s,a}=expedition('S10');const easy=s.nodes(a.tree).some(n=>n.type==='button'&&/쉬운 동작/.test(s.text(n)));
 if(easy)s.press(a,/쉬운 동작/);else assert.fail('쉬운 동작 단추');
 s.press(a,'expedition-primary');s.advance(3200);assert.equal(s.take().at(-1),'말:평지예요. 팔을 크게 저어요!');
});

const expressive=(id:string,opts:Parameters<typeof stage>[0]={})=>{const s=stage(opts),game=EXPRESSION_GAMES.find(g=>g.id===id)!,a=s.mount(s.load(MINI+'common/ExpressionActivityLayout.tsx').ExpressionActivityLayout,{game,onComplete(){}});return {s,a,game};};
test('expression: one sound per moment, own words for small movement, and no second record sound',()=>{
 const {s,a}=expressive('seed_sprout');s.advance(3100);
 assert.deepEqual(s.take(),[...KNOCKS,'sfxGo','말:작게 웅크려 씨앗이 돼요.']);
 s.press(a,/다음 단계/);assert.deepEqual(s.take(),['말:두 손을 머리 위로! 떡잎이 나왔어요.']);
 s.check(a,'앉아서 또는 작은 팔');assert.deepEqual(s.take(),['말:두 손을 살짝 벌려 떡잎을 만들어요.']);
 s.press(a,/다음 단계/);s.take();s.press(a,/활동 마치고/);assert.deepEqual(s.take(),['sfxStop','말:'+VOICE_LINES.done]);
 const off=expressive('seed_sprout',{voiceOn:false});off.s.advance(3100);off.s.press(off.a,/다음 단계/);assert.deepEqual(off.s.take(),[...KNOCKS,'sfxGo','sfxChange']);
 assert.doesNotMatch(read(MINI+'common/ExpressionActivityLayout.tsx'),/sfxSuccess|sfxTap/,'기록 소리는 결과를 받는 화면이 한 번 낸다');
});
test('expression: exactly one count and one start whistle, however it is started',()=>{
 const whistles=(log:string[])=>log.filter(x=>x==='sfxGo').length;
 // 활동 페이지는 표현 활동 앞에서 따로 세지 않는다(세면 첫 호루라기에 잘못 출발한다).
 const page=read('src/presentation/GamePlayPage.tsx');
 assert.match(page,/countsInside = EXPRESSION_GAMES\.some\(game => game\.id === gameType\)/);assert.match(page,/setIsCountingDown\(!countsInside && /);
 const wait=expressive('weather_dance');wait.s.advance(5000);assert.deepEqual(wait.s.take().slice(0,4),[...KNOCKS,'sfxGo']);
 const skip=expressive('weather_dance');skip.s.advance(500);skip.s.press(skip.a,/건너뛰기/);
 assert.deepEqual(skip.s.take(),['sfxCountdown','sfxGo','말:이슬비가 와요. 발끝과 손가락으로 톡톡!']);skip.s.advance(4000);assert.deepEqual(skip.s.take(),[]);
 const resumed=expressive('weather_dance',{resume:{step:2,seconds:[20,20,0,0],total:40,group:1,small:false,pace:1,video:false}});resumed.s.advance(3000);assert.deepEqual(resumed.s.take(),[],'이어 할지 고르기 전에는 조용하다');
 resumed.a.dirty=true;const card=resumed.s.nodes(resumed.a.tree).find(n=>n.props?.onResume);assert(card);card.props.onResume();resumed.a.flush();resumed.s.advance(3100);
 assert.deepEqual(resumed.s.take(),[...KNOCKS,'sfxGo','말:번쩍, 쾅! 그대로 멈춰요.']);
 // 하는 중에 멈췄다가 이어 해도 호루라기는 다시 나지 않는다.
 resumed.s.press(resumed.a,/일시정지/);resumed.s.press(resumed.a,/계속 진행/);assert.equal(whistles(resumed.s.take()),0);
 // 건너뛴 뒤 다시 하면 셋부터 모두 두드린다.
 for(let i=0;i<3;i++)skip.s.press(skip.a,/다음 단계/);skip.s.press(skip.a,/활동 마치고/);
 skip.s.press(skip.a,/쉬었음으로 기록하기/);skip.s.take();
 skip.s.press(skip.a,/다시 하기/);skip.s.advance(3100);assert.deepEqual(skip.s.take().slice(0,4),[...KNOCKS,'sfxGo']);
});
test('expression beat player waits for the instruction and never blows a whistle',()=>{
 const s=stage(),{ExpressionSoundPlayer}=s.load(MINI+'expression/ExpressionSoundPlayer.tsx');let talking=true;const busy=()=>talking;
 const a=s.mount(ExpressionSoundPlayer,{sound:{kind:'beat',bpm:[100,120]},step:0,running:true,busy});
 s.advance(3000);assert.deepEqual(s.take(),[]);talking=false;s.advance(2500);
 const beats=s.take();assert.equal(beats[0],'sfxBeat:true');assert.equal(beats.indexOf('sfxBeat:true',1),4,'네 박자에 한 번 세게');
 talking=true;a.set({step:1});s.advance(8600);assert(s.take().length>0,'말이 안 끝나도 8초 뒤에는 시작한다');
});

const quest=(gameId:string,opts:Parameters<typeof stage>[0]={})=>{const s=stage(opts),a=s.mount(s.load(MINI+'common/MovementQuest.tsx').MovementQuest,{gameId,solo:true});return {s,a};};
test('movement quest: silent voice by default, claps on change, whistles at both ends',()=>{
 const {s,a}=quest('red_green');s.press(a,'mq-primary');s.advance(3100);
 assert.deepEqual(s.take(),[...KNOCKS,'sfxGo'],'읽어 주기는 처음에 꺼져 있다');
 s.advance(120_000);const log=s.take();assert.equal(log.at(-1),'sfxStop');assert(log.length>2&&log.slice(0,-1).every(x=>x==='sfxChange'),log.join());
});
test('movement quest: turning the reading on uses the shared voice (also switching it on) and drops the claps',()=>{
 const {s,a}=quest('red_green',{voiceOn:false});s.check(a,'동작 읽어 주기');assert.equal(s.env.on,true);
 s.press(a,'mq-primary');s.advance(3100);const start=s.take();
 assert.equal(start[3],'sfxGo');assert.match(start[4],/^말:(초록|노랑|빨강)! /);oneAtATime(s);
 s.advance(120_000);const log=s.take();assert.deepEqual(log.slice(-2),['sfxStop','말:'+VOICE_LINES.done]);
 for(let i=1;i<log.length;i++)assert(!(log[i].startsWith('말:')&&log[i]===log[i-1]),'같은 말을 잇달아 읽지 않는다');
});
test('movement quest: when the time is up only the end signal comes, no extra cue',()=>{
 for(const [id,opts] of [['red_green',{}],['memory',{}],['dribble-rhythm',{}],['red_green',{read:true}],['red_green',{read:true,practice:true}]] as [string,{read?:boolean;practice?:boolean}][]){
  const {s,a}=quest(id);if(opts.read)s.check(a,'동작 읽어 주기');
  if(opts.practice){s.press(a,/작전 고르고 시작/);s.press(a,/짧게 연습하기/);}else s.press(a,'mq-primary');
  s.advance(200_000);const end=s.env.log.lastIndexOf('sfxStop'),at=s.env.at[end];
  assert(end>0,id);assert.equal(s.env.log.filter(x=>x==='sfxStop').length,1);
  assert.deepEqual(s.env.log.filter((_,i)=>i!==end&&Math.abs(s.env.at[i]-at)<1000),opts.read&&!opts.practice?['말:'+VOICE_LINES.done]:[],`${id}: ${s.env.log.slice(-5).join(' ')}`);
 }
});
test('calm quests never whistle or clap: one soft sound, or only the voice',()=>{
 for(const id of CALM_QUESTS)for(const variantId of [undefined,...MERGED_MOVEMENT_IDS.filter(v=>getMergedGame(v)?.target===id)]){
  const run=(on:boolean)=>{const s=stage(),a=s.mount(s.load(MINI+'common/MovementQuest.tsx').MovementQuest,{gameId:id,variantId,solo:true});if(on)s.check(a,'동작 읽어 주기');
   const direct=s.nodes(a.tree).some(n=>n.type==='button'&&/작전 고르고 시작/.test(s.text(n)));s.press(a,'mq-primary');if(!direct){s.nodes(a.tree).filter(n=>n.type==='button'&&n.props['aria-pressed']===false).at(-1)?.props.onClick();a.dirty=true;a.flush();s.press(a,'mq-primary');}
   s.advance(200_000);oneAtATime(s);return s.take();};
  const quiet=run(false),spoken=run(true);
  assert.deepEqual(quiet.slice(0,4),[...KNOCKS,'sfxPop'],id);assert(quiet.length>5&&quiet.slice(3).every(x=>x==='sfxPop'),`${id}: ${quiet.join(' ')}`);
  assert(spoken.slice(3).every(x=>x.startsWith('말:')||x==='sfxPop'),`${id}: ${spoken.join(' ')}`);assert.equal(spoken.at(-1),'말:'+VOICE_LINES.done);
 }
});
test('quest lines fit their signal, so the next signal does not cut the part that matters',()=>{
 for(const id of QUEST_IDS.filter(x=>isAvailableGame(x)))for(const seated of [false,true])for(let round=0;round<3;round++){
  const s={seated,practice:true,players:3,seed:1,gentle:true};
  for(const choice of [undefined,...makeQuestRound(id,round,s).choices.map(c=>c.id)]){const p=makeQuestRound(id,round,s,choice);
   p.cues.forEach((cue,i)=>{const line=questSay(id,splitQuestCue(cue).main,{seated,first:i===0});assert(estimateSpeechMs(line)<=p.cueMs+100,`${id}: ${line} ${estimateSpeechMs(line)} > ${p.cueMs}`);});}
 }
 const one=(cue:string,first=false)=>questSay('one_leg',cue,{first});
 assert.equal(one('오른쪽 발로 지지 · 다른 발은 발끝 대기 · 팔 옆으로',true),'오른발로 서요. 왼발은 발끝만!');
 // 기본 속도(3.5초)에서도 한 발 서기의 모든 신호가 다음 신호 앞에 끝난다.
 for(let round=0;round<3;round++)for(const choice of [undefined,...makeQuestRound('one_leg',round,{seated:false,practice:true,players:3,seed:1,gentle:false}).choices.map(c=>c.id)]){const p=makeQuestRound('one_leg',round,{seated:false,practice:true,players:3,seed:1,gentle:false},choice);p.cues.forEach((cue,i)=>{const line=one(splitQuestCue(cue).main,i===0);assert(estimateSpeechMs(line)<=p.cueMs,`${line} ${estimateSpeechMs(line)} > ${p.cueMs}`);});}
 // 앉아서 할 때는 걸어가서 줍지 않는다(말과 화면 모두).
 for(const id of ['target','badminton-drop-clear'] as const){const p=makeQuestRound(id,0,{seated:true,practice:true,players:3,seed:1,gentle:true}),cue=p.cues.find(c=>c.includes('모두 멈춘'))!;assert.match(cue,/도우미가 주워 와요/);assert.equal(questSay(id,splitQuestCue(cue).main,{seated:true}),'모두 멈춰요! 다 멈추면 도우미가 주워 와요.');}
 assert.equal(one('왼쪽 발로 지지 · 다른 발은 발끝 대기 · 팔 앞으로'),'왼발로 서요. 팔은 앞으로!');
 assert.match(questSay('pulse-detective','손목 안쪽에 두 손가락을 가볍게 대보기 · 목 누르지 않기'),/^목은 누르지 말고/,'안전한 말을 먼저 한다');
 assert.match(questSay('squat','중간 선반으로 물건 옮기기'),/^물건을 /);
});
test('lines name what to move and where: ball, balloon, marker, arm, chant and dance',()=>{
 const step=(instruction:string)=>({title:'',instruction});
 for(const easy of [false,true]){
  for(const where of ['왼쪽','가운데','오른쪽'])assert.match(expeditionSay('S32',step(where),easy),/공을/);
  for(const n of [1,2,3])assert.match(expeditionSay('S35',step(`${n}번`),easy),/풍선을 띄워요!$/);
 }
 assert.equal(expeditionSay('S03',step('거꾸로! 오른쪽'),true),'거꾸로! 팔을 오른쪽으로!');
 for(const rule of ['글자의 뜻','글자의 색'])assert.match(expeditionSay('T06',step(`이번 규칙: ${rule}.`)),/그 색 표식에 한 사람씩/);
 const own=(id:string,i:number,small=false)=>expressionSay(id,i,EXPRESSION_GAMES.find(g=>g.id===id)!.steps[i],small);
 for(const small of [false,true]){assert.match(own('world_folk_dance',1,small),/마임 마임이에요/);assert.match(own('cheerleading_team',1,small),/구호를 외쳐요/);assert.match(own('exp-tablet-12',1,small),/내 번호의 새 일/);assert.match(own('exp-tablet-17',0,small),/^이름 글자마다/);}
 assert.match(EXPRESSION_GAMES.find(g=>g.id==='world_folk_dance')!.steps[1].title,/마임 마임/);
 assert.doesNotMatch(FLAGSHIP_SAY['expedition-rescue'],/각도|겨누어/);
});
test('movement quest: the rhythm quest plays beats only',()=>{
 const {s,a}=quest('dribble-rhythm');s.press(a,'mq-primary');s.advance(3100);assert.equal(s.take().at(-1),'sfxGo');
 s.advance(120_000);const log=s.take();assert.equal(log.pop(),'sfxStop');assert(log.every(x=>x.startsWith('sfxBeat')));assert.equal(log.indexOf('sfxBeat:true'),7);
});

const screen=(lesson:string,read_:boolean,opts:Parameters<typeof stage>[0]={})=>{const s=stage(opts);s.env.lesson=lesson;const a=s.mount(s.load('src/presentation/SharedScreenLesson.tsx').SharedScreenLesson);
 if(read_)s.check(a,'신호를 음성으로도 읽기');const boxes=s.nodes(a.tree).filter(n=>n.type==='input'&&n.props.type==='checkbox');boxes.at(-1)!.props.onChange({target:{checked:true}});a.flush();return {s,a};};
const startScreen=(s:ReturnType<typeof stage>,a:Any)=>{const b=s.nodes(a.tree).find(n=>n.type==='button'&&n.props.className==='primary');assert(b);b.props.onClick();a.flush();};
test('shared screen rhythm: words only before the round, then beats on the lit counts',()=>{
 const {s,a}=screen('rhythm',true,{speechMs:3000});startScreen(s,a);s.advance(6200);
 assert.deepEqual(s.take(),['말:불빛이 켜지면 손바닥을 펴요. 꺼지면 쉬어요.',...KNOCKS,'sfxGo']);
 s.advance(19_500);const beats=s.take();assert(beats.length>10&&beats.every(x=>x.startsWith('sfxBeat')),beats.join());assert(beats.includes('sfxBeat:true'));
 s.advance(1500);assert.deepEqual(s.take(),['sfxStop','말:'+VOICE_LINES.swap]);
});
test('shared screen signals: read every time, or one clap each when the voice is off',()=>{
 const on=screen('signals',true);startScreen(on.s,on.a);on.s.advance(3100);assert.equal(on.s.take().at(-1),'말:출동! 손바닥을 펴요!');
 on.s.advance(12_000);const log=on.s.take();assert.equal(log.length,4);assert(log.every(x=>x.startsWith('말:')));
 const off=screen('signals',false);startScreen(off.s,off.a);off.s.advance(3100);assert.deepEqual(off.s.take(),[...KNOCKS,'sfxGo']);
 off.s.advance(12_000);assert.deepEqual(off.s.take(),Array(4).fill('sfxChange'));
});

test('flagship rhythm: the shared drum counts in and accents the first beat; it is silent until switched on',()=>{
 const s=stage(),group=(id:string,loop:number[])=>({id,name:id,done:false,loop,quality:0,members:3,ship:{checkpoint:0,bumps:0}}),snapshot={game:'expedition-loop',status:'playing',serverTime:s.env.now,startedAt:s.env.now,groupId:'a',level:1,groups:[group('a',[]),group('b',[0,1,0,0,0,0,0,0])]};
 const a=s.mount(s.load('src/presentation/flagship/LoopGame.tsx').LoopGame,{snapshot,send(){},disabled:false});
 s.advance(4800);assert.deepEqual(s.take(),[],'처음에는 꺼져 있다');
 s.press(a,/리듬 소리/);s.advance(4800);assert.deepEqual(s.take(),['sfxPop'],'다른 모둠의 박자는 실로폰');
 s.press(a,/4박 준비/);s.advance(7100);const log=s.take().filter(x=>x!=='sfxPop');assert.equal(log.indexOf('sfxBeat:true'),4,'네 번 세고 첫 박을 세게: '+log.join());assert.equal(log.filter(x=>x==='sfxBeat:true').length,1);
});
test('no screen of this group makes its own sound or voice any more',()=>{
 for(const file of [MINI+'expedition/ExpeditionActivity.tsx',MINI+'common/ExpressionActivityLayout.tsx',MINI+'common/MovementQuest.tsx',MINI+'expression/ExpressionSoundPlayer.tsx','src/presentation/SharedScreenLesson.tsx','src/presentation/flagship/StudentActionCue.tsx','src/presentation/flagship/LoopGame.tsx','src/presentation/flagship/QuickExperience.tsx','src/presentation/flagship/ExpeditionEnding.tsx','src/application/useOutdoorMode.ts'])
  assert.doesNotMatch(read(file),/AudioContext|createOscillator|speechSynthesis|SpeechSynthesisUtterance|useAudio|playBeep|sfxWhistle|sfxTap|sfxClick/,file);
 assert.doesNotMatch(read('src/application/useOutdoorMode.ts'),/speak/,'부르는 곳이 없던 읽어 주기는 지웠다');
});
