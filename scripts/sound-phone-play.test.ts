/** 준비물 없는 놀이의 소리와 말: 자연스러운 문장인지, 한순간에 소리가 하나만 나는지 검사한다. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import {PHONE_PLAYS,PHONE_PLAY_BY_ID,phonePlayerRange,type PhonePlay} from '../src/domain/phonePlayCatalog.js';
import {classCueIntervalMs,classCueMs,classRoundView,deviceMemorySignals} from '../src/domain/phoneClassMode.js';
import {phoneRoles,phoneRoundCues,phoneTeamMotion} from '../src/domain/phonePlayProgression.js';
import {adaptClassicPlay,fitGroupCues,isClassicPlay} from '../src/domain/phonePlayClassicsMode.js';
import {estimateSpeechMs} from '../src/domain/phonePlayBriefs.js';
import {withSeatedRound} from '../src/domain/phoneTaskRules.js';
import {handWrittenCue,naturalize,phoneBriefSpeech,phoneCueMoment,phoneCueSpeech,phoneRuleSpeech,phoneSeatedSpeech,SPEECH_MAX} from '../src/domain/phonePlaySpeech.js';
import {speechText} from '../src/application/speechAnnouncer.js';
import {VOICE_LINES} from '../src/application/voiceLines.js';

const LEVELS=['쉬운 방법','기본 방법','추가 도전'],ROUNDS=[0,1,2];
const byId=(n:string)=>PHONE_PLAY_BY_ID.get(`phone-play-${n}`)!;
/** 한 놀이가 반 전체·기기 1대에서 화면에 띄울 수 있는 신호 모두. */
function screenCues(source:PhonePlay){
 const out=new Set<string>(),range=phonePlayerRange(source);
 for(const level of LEVELS)for(const round of ROUNDS){
  for(let seed=0;seed<8;seed++)classRoundView(source,round,level,false,seed).cues.forEach(c=>out.add(c));
  for(let players=range.min;players<=range.max;players++){
   const p=adaptClassicPlay(source,level==='쉬운 방법',players);
   if(p.kind==='memory')deviceMemorySignals(p,round,level).cues.forEach(c=>out.add(c));
   else if(p.id==='phone-play-008')out.add(phoneRoles(p,players,round).map(r=>`${r.seat}번 ${r.role}`).join(' · '));
   else if(p.kind==='team'&&!isClassicPlay(p.id))out.add(phoneTeamMotion(p,round));
   else fitGroupCues(p,[...phoneRoundCues(p,round,level),...(p.kind==='create'?p.cues:[]),...(p.kind==='decision'?phoneRoundCues(p,round,level,[],'small'):[])],players).forEach(c=>out.add(c));
  }
 }
 return [...out];
}
const briefs=(p:PhonePlay,seated:boolean)=>LEVELS.flatMap(level=>ROUNDS.map(round=>{const v=classRoundView(p,round,level,seated,3);return phoneBriefSpeech(adaptClassicPlay(p,level==='쉬운 방법',Infinity),round,{seated,order:v.memory?v.reveal:[],plan:!!v.plan});}));
/** 문장 하나의 끝: 해요체이거나 짧은 구령. '팔 펴기'·'차례 정하기' 같은 이름표로 끝나지 않는다. */
const sentences=(t:string)=>t.split(/(?<=[.!?])\s+/);
function natural(where:string,text:string,max=SPEECH_MAX){
 assert.doesNotMatch(text,/[:：=+○→·•()「」"…☀☁]|좋은 방법은|\d번 과제/,`${where}: ${text}`);
 assert.match(text,/[.!?]$/,`${where}: 문장으로 끝나요: ${text}`);
 assert.ok(text.length<=max,`${where}: ${text.length}자 > ${max}: ${text}`);
 for(const s of sentences(text))if(s.endsWith('.'))assert.match(s,/(요|죠)\.$/,`${where}: 해요체: ${s}`);
 // 읽기 직전 다듬기를 거쳐도 기호가 남거나 문장이 사라지지 않는다.
 assert.ok(speechText(text,Infinity).length>=text.replace(/\s/g,'').length*.9,`${where}: ${text}`);
}
test('65가지 놀이의 신호는 모두 손으로 쓴 말이 있고, 이름표가 아니라 문장·구령으로 읽는다',()=>{
 assert.equal(PHONE_PLAYS.length,65);let count=0;
 for(const p of PHONE_PLAYS)for(const cue of screenCues(p)){
  assert.ok(handWrittenCue(p.id,cue),`${p.id} 신호 "${cue}"의 읽는 말을 phonePlaySpeech.ts에 적어요`);
  const spoken=phoneCueSpeech(p,cue);count++;
  natural(p.id,spoken);
  assert.doesNotMatch(spoken,/기[.!]$/,`${p.id}: ${spoken}`);
 }
 assert.ok(count>300);
});
test('신호를 읽는 말에 화면 글의 숫자·번호·방향·몸 부위가 그대로 남는다',()=>{
 const NUM:Record<string,string>={한:'한|하나',두:'두|둘|둘이',세:'세|셋',네:'네|넷'};
 for(const p of PHONE_PLAYS)for(const cue of screenCues(p)){
  const spoken=phoneCueSpeech(p,cue);
  for(const word of ['오른','왼','뒤꿈치','앞줄','뒷줄','가운데','무릎','어깨','동그라미','지그재그','세모','네모','천천히','느리게','크게','짝','술래','출동','거꾸로'])if(cue.includes(word))assert.ok(spoken.includes(word),`${p.id} '${word}': ${cue} → ${spoken}`);
  for(const [word,re] of Object.entries(NUM))if(new RegExp(`(^|\\s)${word} (걸음|시|번|발|팔)`).test(cue))assert.match(spoken,new RegExp(re),`${p.id}: ${cue} → ${spoken}`);
  for(const m of cue.matchAll(/(\d)번(?= 구석|이 신호|부터| 팔 펴기| 제자리| 손| 먼저)/g))assert.ok(spoken.includes(`${m[1]}번`),`${p.id}: ${cue} → ${spoken}`);
  if(/멈추기|멈춤/.test(cue))assert.match(spoken,/멈/,`${p.id}: ${cue} → ${spoken}`);
  if(/쉬기|쉼/.test(cue))assert.match(spoken,/쉬/,`${p.id}: ${cue} → ${spoken}`);
 }
});
test('과제 안내는 "첫 번째! …"로 말하고, 서서·앉아서 모두 60자를 넘지 않는다',()=>{
 for(const p of PHONE_PLAYS)for(const seated of [false,true])briefs(p,seated).forEach((text,i)=>{
  natural(`${p.id} ${seated?'앉아서':'서서'}`,text);
  assert.ok(text.startsWith(['첫 번째!','두 번째!','세 번째!'][i%3]),text);
  if(!seated)assert.doesNotMatch(text.replace(/^\S+ 번째! /,''),/기[.!]$/,text);
 });
 // 기억 놀이는 안내에서 순서를 끝까지 읽는다.
 for(const p of PHONE_PLAYS.filter(x=>x.kind==='memory')){const v=classRoundView(p,0,'추가 도전',false);const text=phoneBriefSpeech(p,0,{order:v.reveal});assert.ok(text.split(', ').length>=v.reveal.length,`${p.id}: ${text}`);}
});
test('좋은 방법은 첫 과제에서 한 번만 읽고, 이름표 말투로 읽지 않는다',()=>{
 const plays=PHONE_PLAYS.filter(p=>p.kind==='decision');assert.equal(plays.length,7);
 for(const p of plays){
  const [first,second,third]=ROUNDS.map(round=>phoneBriefSpeech(p,round,{plan:true}));
  const plain=phoneBriefSpeech(p,0),tip=first.slice(plain.length).trim();
  assert.ok(first.startsWith(plain)&&tip.length>5,first);natural(p.id,first);
  assert.ok(!second.includes(tip)&&!third.includes(tip));
 }
});
test('규칙은 놀이 이름과 핵심 한 문장, "모두 읽기"면 세 줄을 다 읽는다',()=>{
 for(const p of PHONE_PLAYS){
  const short=phoneRuleSpeech(p),all=phoneRuleSpeech(p,{all:true}),seated=phoneRuleSpeech(p,{seated:true});
  const core=short.slice(seated.indexOf(' 오늘은 앉아서')+1);
  natural(p.id,short,70);natural(p.id,seated,75);natural(p.id,all,150);
  assert.ok(sentences(short).length<=5&&core.length<=36,`${p.id}: ${core.length}자 ${core}`);
  assert.ok(all.length>short.length,p.id);
  assert.match(seated,/앉아서/);assert.doesNotMatch(seated.replace(/^.*?오늘은/,''),/걸어|걷|걸음/,seated);
 }
});
test('앉아서 하는 말은 "앉"이 들어간 한 문장이고, 과제마다 되풀이하지 않는다',()=>{
 for(const p of PHONE_PLAYS){
  const line=phoneSeatedSpeech(withSeatedRound(p,0));natural(p.id,line);assert.match(line,/앉/);assert.doesNotMatch(line,/대안/);
  const [a,b,c]=ROUNDS.map(round=>phoneBriefSpeech(p,round,{seated:true}));
  assert.ok(a.includes(line)&&!b.includes(line)&&!c.includes(line),p.id);
  assert.doesNotMatch(b+c,/걸어|걷기|뛰|발만|둘째 줄|셋째 줄/,`${p.id}: ${b} ${c}`);
 }
});
test('번호 놀이는 역할 57자를 한꺼번에 읽지 않는다',()=>{
 const p=byId('008'),cue=classRoundView(p,0,'기본 방법',false).cues[0];
 assert.ok(cue.length>40);
 assert.equal(phoneCueSpeech(p,cue),'1번은 제자리에서 걷고, 2번은 작게 팔을 펴고, 3번은 손을 모아요.');
 const six=phoneRoles(p,6,1).map(r=>`${r.seat}번 ${r.role}`).join(' · ');
 assert.equal(phoneCueSpeech(p,six),'화면에서 내 번호를 찾아 그 동작만 해요.');
});
test('반 전체 신호는 다음 신호가 나오기 전에 다 읽을 수 있다(시작 호루라기 0.7초 포함)',()=>{
 for(const p of PHONE_PLAYS)for(const level of LEVELS)for(const round of ROUNDS)for(let seed=0;seed<4;seed++){
  const v=classRoundView(p,round,level,false,seed);if(v.cues.length<2)continue;
  const gap=classCueIntervalMs(classCueMs(p.id),40,v.cues.length,v.memory);
  for(const cue of v.cues)assert.ok(estimateSpeechMs(phoneCueSpeech(p,cue))+700<=gap,`${p.id}: ${gap}ms ${phoneCueSpeech(p,cue)}`);
 }
});
test('표에 없는 글도 기호 없이 다듬되, 확실하지 않은 끝은 바꾸지 않는다',()=>{
 assert.equal(naturalize('작은 걸음 + 팔 펴기'),'작은 걸음, 팔 펴요.');
 assert.equal(naturalize('팔로 별 만들기'),'팔로 별 만들어요.');
 assert.equal(naturalize('손 모으기: 멈춤'),'손 모으기, 멈춤.');
 assert.equal(naturalize('이야기'),'이야기.');
});

// === 언제 읽고 언제 손뼉만 칠지 ===
const base={seated:false,started:false,resumed:false,voiceOn:true,sound:true,all:false,heard:()=>false};
test('글이 그대로면 조용하고, 무작위 신호가 이어질 때만 "한 번 더!"라고 읽는다',()=>{
 const tag=byId('103');assert.deepEqual(phoneCueMoment({...base,play:tag,cue:'걷기만!',previous:'걷기만!'}),{});
 assert.deepEqual(phoneCueMoment({...base,play:tag,cue:'걷기만!',previous:'걷기만!',voiceOn:false}),{});
 const bird=byId('011');assert.deepEqual(phoneCueMoment({...base,play:bird,cue:'새',previous:'새'}),{say:'한 번 더! 새!'});
 for(const all of [false,true])assert.deepEqual(phoneCueMoment({...base,all,play:tag,cue:tag.seated,previous:tag.seated,seated:true}),{});
});
test('듣고 맞히는 신호는 매번 읽고, 되풀이되는 동작 신호는 cue로 넘긴다',()=>{
 for(const n of ['001','011','102','006','015','101','076'])assert.equal(phoneCueMoment({...base,play:byId(n),cue:'팔 펴기',previous:'손 모으기',heard:()=>true}).cue,undefined,n);
 for(const n of ['042','053','060'])assert.equal(phoneCueMoment({...base,play:byId(n),cue:'팔 펴기',previous:'손 모으기'}).cue,true,n);
});
test('말을 껐으면 손뼉 하나, 소리도 껐으면 조용하다. 호루라기와 손뼉이 겹치지 않는다',()=>{
 const play=byId('053'),m={...base,play,cue:'양팔 벌리기',previous:'제자리 두 걸음',voiceOn:false};
 assert.deepEqual(phoneCueMoment(m),{clap:true});
 assert.deepEqual(phoneCueMoment({...m,sound:false}),{});
 assert.deepEqual(phoneCueMoment({...m,started:true}),{});
 assert.deepEqual(phoneCueMoment({...m,voiceOn:true,started:true,heard:()=>true}),{});
});
test('손뼉을 낼 수 없으면(소리 끔·효과음 끔) 이미 읽은 신호도 다시 읽는다',()=>{
 const play=byId('053'),m={...base,play,cue:'양팔 벌리기',previous:'제자리 두 걸음',sound:false,heard:()=>true};
 for(const started of [false,true])assert.deepEqual(phoneCueMoment({...m,started}),{say:'양팔을 벌려요.'},'손뼉으로 대신하는 cue로 넘기지 않아요');
 // 앉은 방법은 방금 과제 안내에서 읽었으므로 되풀이하지 않고 시작만 알린다.
 assert.deepEqual(phoneCueMoment({...m,cue:play.seated,previous:undefined,seated:true,started:true}),{say:VOICE_LINES.go});
});

// === 화면을 실제로 돌려 소리 순서를 적는다 ===
const nodeRequire=createRequire(import.meta.url);
type Any=any;
interface WorldOptions {voice?:boolean;talk?:'less'|'all';/** 말 한 마디 길이(ms). */ speak?:(text:string)=>number;/** 효과음 설정(끄면 호루라기·손뼉이 나지 않는다). */ fx?:boolean;/** 진짜 안내기(useTvVoice·speechAnnouncer)를 가짜 speechSynthesis에 이어 쓴다: '말 …'은 정말로 소리가 난 때, '다 읽음 …'은 끝까지 읽은 때다. */ real?:boolean}
function world({voice=true,talk='less',speak=text=>text.length*120,fx=true,real=false}:WorldOptions={}){
 const log:string[]=[],env={now:0,paused:false,hidden:false},timers=new Map<number,Any>(),listeners=new Map<string,Set<Any>>();
 const prefs={on:voice,rate:'normal',volume:'normal',talk},heard=new Set<string>();let voicePaused=false,busyUntil=-1,nextId=0,active:Any;
 const at=(entry:string)=>log.push(`${(env.now/1000).toFixed(1)} ${entry}`);
 const same=(a:Any,b:Any)=>a&&b&&a.length===b.length&&a.every((v:Any,i:number)=>Object.is(v,b[i]));
 const hooks:Any={
  useState(initial:Any){const a=active,i=a.cursor++;if(!(i in a.states))a.states[i]=typeof initial==='function'?initial():initial;return [a.states[i],(n:Any)=>{const v=typeof n==='function'?n(a.states[i]):n;if(!Object.is(v,a.states[i])){a.states[i]=v;a.dirty=true;}}];},
  useRef(initial:Any){const a=active,i=a.cursor++;return a.states[i]??(a.states[i]={current:initial});},
  useMemo(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.memo[i];if(!old||!same(old.deps,deps))a.memo[i]={deps,value:fn()};return a.memo[i].value;},
  useCallback:(fn:Any,deps:Any)=>hooks.useMemo(()=>fn,deps),
  useEffect(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.effects[i];if(!old||!same(old.deps,deps))a.queue.push(()=>{old?.cleanup?.();a.effects[i]={deps,cleanup:fn()};});},
  createContext:(value:Any)=>({_value:value}),useContext:(c:Any)=>c._value,useSyncExternalStore:(_s:Any,get:Any)=>get(),
 };hooks.useLayoutEffect=hooks.useEffect;
 const stop=()=>{busyUntil=-1;},busy=()=>env.now<busyUntil,fresh=()=>heard.clear();
 const say=(text:string,opts:Any={})=>{if(!prefs.on||voicePaused)return false;if(opts.cue&&prefs.talk!=='all'&&heard.has(text)){at('손뼉');return false;}if(opts.cue)heard.add(text);at(`말 ${text}`);busyUntil=env.now+speak(text);return true;};
 const useTvVoice=({paused=false}:{paused?:boolean}={})=>{const stopped=paused||env.paused;hooks.useEffect(()=>{voicePaused=stopped;if(stopped)stop();},[stopped]);return {prefs,status:'ok',say,stop,busy,fresh};};
 const NAMES:Record<string,string>={sfxCountdown:'똑',sfxGo:'시작',sfxStop:'끝',sfxChange:'손뼉',sfxTap:'버튼',sfxPop:'팝',sfxWhistle:'호루라기',sfxSuccess:'성공'};
 // 말이 기다려야 하는 신호 소리의 길이(soundEffects.ts와 같다).
 const HOLD:Record<string,number>={sfxGo:550,sfxStop:1150,sfxSuccess:750};let signalUntil=-1;
 const effects:Any=new Proxy({},{get:(_t,key:string)=>key==='fxAudible'?()=>fx:key==='msUntilSignalEnds'?()=>Math.max(0,signalUntil-env.now):()=>{if(!NAMES[key]||!fx)return;at(NAMES[key]);if(HOLD[key])signalUntil=env.now+HOLD[key];}});
 const timer=(fn:Any,ms:number,repeat:boolean)=>{const id=++nextId;timers.set(id,{fn,ms:Math.max(1,ms),at:env.now+Math.max(1,ms),repeat});return id;};
 const events={addEventListener:(n:string,fn:Any)=>{const set=listeners.get(n)??new Set();set.add(fn);listeners.set(n,set);},removeEventListener:(n:string,fn:Any)=>listeners.get(n)?.delete(fn)};
 const win:Any={...events,scrollTo(){},setInterval:(f:Any,ms:number)=>timer(f,ms,true),clearInterval:(id:number)=>timers.delete(id),setTimeout:(f:Any,ms:number)=>timer(f,ms,false),clearTimeout:(id:number)=>timers.delete(id),speechSynthesis:{cancel(){},speak:(u:Any)=>at(`옛말 ${u.text}`)}};
 if(real){
  let playing:Any=null;const quiet=()=>{if(playing){timers.delete(playing.from);timers.delete(playing.to);playing=null;}};
  win.SpeechSynthesisUtterance=function(this:Any,t:string){this.text=t;};
  win.speechSynthesis={get speaking(){return !!playing;},pending:false,getVoices:()=>[{lang:'ko-KR',name:'Yuna',localService:true}],addEventListener(){},cancel:quiet,
   speak(u:Any){quiet();playing={from:timer(()=>{at(`말 ${u.text}`);u.onstart?.();},30,false),to:timer(()=>{playing=null;at(`다 읽음 ${u.text}`);u.onend?.();},30+speak(u.text),false)};}};
 }
 class Clock extends Date{static now(){return 1e12+env.now;}}
 const cache=new Map<string,Any>();
 function load(file:string):Any{file=path.resolve(file);if(cache.has(file))return cache.get(file);const exports={};cache.set(file,exports);
  const context={exports,console,Date:Clock,Math,Set,Map,performance:{now:()=>env.now},navigator:{onLine:true},document:{...events,get hidden(){return env.hidden;}},window:win,queueMicrotask:(f:Any)=>f(),SpeechSynthesisUtterance:function(this:Any,t:string){this.text=t;},...win,
   require(name:string):Any{
    if(name==='react')return hooks;if(name==='react/jsx-runtime')return {jsx:(type:Any,props:Any,key:Any)=>({type,props,key}),jsxs:(type:Any,props:Any,key:Any)=>({type,props,key}),Fragment:'fragment'};
    if(name.endsWith('ActivityPauseContext'))return {useActivityPause:()=>env.paused};
    if(!real&&name.endsWith('/useTvVoice'))return {useTvVoice};
    if(!real&&name.endsWith('/voicePrefs'))return {setVoiceOn:(on:boolean)=>{prefs.on=on;}};
    if(name.endsWith('/soundEffects'))return effects;
    if(name.endsWith('/useWakeLock'))return {useWakeLock(){}};
    if(name.endsWith('/useStepFocus'))return {useStepFocus(){},canSpeak:()=>true};
    if(name.endsWith('/useFitSignal'))return {useFitSignal(){}};
    if(name.endsWith('/ThemeContext'))return {useTheme:()=>({isDark:false,toggleTheme(){}})};
    if(name.endsWith('/todayLessonActivity'))return {useReportLessonActivity(){}};
    if(name.endsWith('/playResume'))return {clearPlayResume(){},savePlayResume(){},loadPlay:()=>null};
    if(name.endsWith('.css'))return {};
    if(name.startsWith('.')){const t=path.resolve(path.dirname(file),name.replace(/\.js$/,''));return load(existsSync(`${t}.ts`)?`${t}.ts`:existsSync(`${t}.tsx`)?`${t}.tsx`:t);}
    return nodeRequire(name);
   }};
  vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,context,{filename:file});return exports;
 }
 let a:Any;
 const flush=()=>{let limit=0;while(a.dirty){if(++limit>40)throw Error('render loop');active=a;a.cursor=0;a.queue=[];a.dirty=false;a.root=a.fn(a.props);for(const e of a.queue)e();}return a.root;};
 const nodes=(root:Any):Any[]=>root==null||typeof root!=='object'?[]:Array.isArray(root)?root.flatMap(nodes):[root,...nodes(root.props?.children)];
 const text=(root:Any):string=>root==null||typeof root==='boolean'?'':Array.isArray(root)?root.map(text).join(''):typeof root==='object'?text(root.props?.children):String(root);
 return {log,env,prefs,load,effects,nodes,text,say,
  get voicePaused(){return voicePaused;},
  mount(fn:Any,props:Any){a={fn,props,states:[],memo:[],effects:[],queue:[],cursor:0,dirty:true,root:null};flush();},
  render:flush,
  advance(ms:number){const end=env.now+ms;for(;;){const pair=[...timers].filter(([,t])=>t.at<=end).sort((x,y)=>x[1].at-y[1].at)[0];if(!pair)break;env.now=pair[1].at;if(pair[1].repeat)pair[1].at+=pair[1].ms;else timers.delete(pair[0]);pair[1].fn();flush();}env.now=end;flush();},
  click(name:string){const b=nodes(flush()).find(n=>n.type==='button'&&text(n).includes(name));assert.ok(b,`단추 ${name}: ${nodes(a.root).filter(n=>n.type==='button').map(text).join(' | ')}`);b.props.onClick();flush();},
  input(label:string,checked:boolean){const l=nodes(flush()).find(n=>n.type==='label'&&text(n).includes(label));nodes(l).find(n=>n.type==='input').props.onChange({target:{checked}});flush();},
  /** 시각 없이 소리만. */ sounds:()=>log.map(x=>x.slice(x.indexOf(' ')+1))};
}
const CLASS='src/presentation/components/minigames/common/PhonePlayClass.tsx',DEVICE='src/presentation/components/minigames/common/PhonePlay.tsx';
function klass(id:string,options:WorldOptions={},props:Any={}){
 const w=world(options),play=w.load('src/domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get(`phone-play-${id}`),sent:Any[]=[];
 w.mount(w.load(CLASS).PhonePlayClass,{play,taskSeconds:30,seated:false,level:'기본 방법',sound:true,pace:1,onLeave(){},enqueueAction:(x:Any)=>sent.push(x),rolesReady:true,...props});
 return {...w,w,sent};
}
/** 같은 시각에 난 소리(말은 신호 소리가 끝나기를 기다렸다가 나오므로 뺀다). */
function oneSoundAtATime(log:string[]){const at=log.filter(x=>!x.includes('말 ')).map(x=>x.split(' ')[0]);assert.equal(new Set(at).size,at.length,log.join('\n'));}

test('반 전체: 규칙 한 문장 → 똑·똑·똑 → 첫 번째! → 시작 → … → 끝 → 선생님을 봐요',()=>{
 const {w,sent}=klass('047');w.advance(150_000);
 const s=w.sounds();
 assert.equal(s[0],`말 ${phoneRuleSpeech(byId('047'))}`);
 assert.deepEqual(s.slice(1,4),['똑','똑','똑']);
 assert.equal(s[4],`말 ${phoneBriefSpeech(byId('047'),0)}`);
 assert.equal(s[5],'시작');assert.match(s[6],/^말 /);
 assert.equal(s.filter(x=>x==='똑').length,3);assert.equal(s.filter(x=>x==='시작').length,3);assert.equal(s.filter(x=>x==='끝').length,3);
 assert.deepEqual(s.slice(-2),['끝',`말 ${VOICE_LINES.look}`]);
 assert.ok(!s.includes('팝')&&!s.includes('호루라기')&&!s.includes('버튼'));
 oneSoundAtATime(w.log);
 const knocks=w.log.filter(x=>x.endsWith('똑')).map(x=>Number(x.split(' ')[0]));
 assert.ok(Math.abs(knocks[1]-knocks[0]-1)<.25&&Math.abs(knocks[2]-knocks[1]-1)<.25,String(knocks));
 // 마무리 말은 기록을 받는 화면(GamePlayPage)이 한다. 이 화면이 따로 말하면 두 번 들린다.
 const before=w.log.length;w.click('모두 함께 했어요');assert.equal(sent.length,1);assert.equal(w.log.length,before);
});
/** GamePlayPage.commitResult가 하는 대로: 성공 소리 먼저, 이어서 '수고했어요!'. 진짜 안내기를 함께 쓴다. */
function withPage(id:string,options:WorldOptions={},props:Any={}){
 const run:Any=klass(id,{real:true,...options},{enqueueAction(){const fx=run.w.effects;if(fx.msUntilSignalEnds()<=0)fx.sfxSuccess();run.w.load('src/application/useTvVoice.ts').tvAnnouncer().say(VOICE_LINES.thanks,{long:true,priority:true});},...props});
 return run.w;
}
test('진짜 안내기: 세 과제가 끝나면 "멈추고 선생님을 봐요", 기록하면 "수고했어요!"가 끝까지, 한 번씩만 들린다',()=>{
 const page=readFileSync('src/presentation/GamePlayPage.tsx','utf8');
 assert.match(page,/speak\([^\n]*VOICE_LINES\.thanks, true\)/,'마무리 말은 GamePlayPage가 해요');
 for(const [id,outcome] of [['047','모두 함께 했어요'],['104','일부만 했어요'],['006','쉬거나 지켜봤어요']]){
  const w=withPage(id);let limit=0;while(w.sounds().filter((x:string)=>x==='끝').length<3&&limit++<400)w.advance(500);
  w.advance(6000);let s=w.sounds();
  assert.deepEqual(s.slice(s.lastIndexOf('끝')),['끝',`말 ${VOICE_LINES.look}`,`다 읽음 ${VOICE_LINES.look}`],id);
  const n=w.log.length;w.click(outcome);w.advance(6000);s=w.sounds().slice(n);
  assert.deepEqual(s,['성공',`말 ${VOICE_LINES.thanks}`,`다 읽음 ${VOICE_LINES.thanks}`],id);
 }
});
test('진짜 안내기: 효과음을 끄면 과제 1·2가 끝날 때도 말로 멈추게 하고, 그 말이 끝난 뒤 다음 과제를 안내한다',()=>{
 for(const id of ['016','103']){
  const {w}=klass(id,{real:true,fx:false});w.advance(170_000);const s:string[]=w.sounds(),stop=`말 ${VOICE_LINES.stop}`;
  assert.equal(s.filter(x=>x===stop).length,2,`${id}: ${s.join(' / ')}`);
  for(const round of [1,2]){const next=s.findIndex(x=>x.startsWith(`말 ${['','두','세'][round]} 번째!`));assert.deepEqual(s.slice(next-2,next),[stop,`다 읽음 ${VOICE_LINES.stop}`],id);}
  assert.ok(s.includes(`다 읽음 ${VOICE_LINES.look}`),id);
  // 호루라기가 나면 말하지 않는다.
  const on=klass(id,{real:true}).w;on.advance(170_000);assert.ok(!on.sounds().includes(stop),id);
 }
});
test('진짜 안내기: "멈추고 선생님을 봐요"를 읽는 중에 기록해도 마무리 말이 이어진다',()=>{
 const w=withPage('047');let limit=0;while(!w.sounds().includes(`말 ${VOICE_LINES.look}`)&&limit++<2000)w.advance(100);
 const n=w.log.length;w.click('모두 함께 했어요');w.advance(6000);assert.deepEqual(w.sounds().slice(n),['성공',`말 ${VOICE_LINES.thanks}`,`다 읽음 ${VOICE_LINES.thanks}`]);
});
test('진짜 안내기: 효과음이나 이 놀이의 소리를 꺼도 신호가 바뀔 때마다 말로 알린다',()=>{
 for(const [options,props] of [[{fx:false},{}],[{},{sound:false}]] as const){
  const {w}=klass('065',{real:true,...options},{taskSeconds:45,...props});w.advance(200_000);
  assert.ok(!w.sounds().some(x=>['손뼉','시작','끝'].includes(x)));
  const last=w.log.findIndex(x=>x.endsWith(`말 ${VOICE_LINES.look}`));assert.ok(last>0);
  // 규칙과 카운트다운(10초)은 빼고, 첫 과제 안내부터 본다.
  const said=w.log.slice(w.log.findIndex(x=>x.includes('첫 번째!')),last+1).filter(x=>x.includes(' 말 ')).map(x=>Number(x.split(' ')[0]));
  said.forEach((t,i)=>{if(i)assert.ok(t-said[i-1]<7.5,`${said[i-1]}초부터 ${t}초까지 아무 말이 없어요`);});
 }
 // 효과음이 켜져 있으면 예전처럼 처음만 읽고 손뼉으로 넘긴다.
 const {w}=klass('065',{real:true},{taskSeconds:45});w.advance(200_000);assert.ok(w.sounds().includes('손뼉'));
});
test('진짜 안내기: 효과음을 끄고 앉아서 할 때는 앉은 방법을 되풀이하지 않고 "시작!"이라고 한다',()=>{
 const {w}=klass('103',{real:true,fx:false},{seated:true});w.advance(150_000);const s=w.sounds().filter(x=>x.startsWith('말 '));
 assert.equal(s.filter(x=>x.includes(phoneSeatedSpeech(byId('103')))).length,1);assert.equal(s.filter(x=>x===`말 ${VOICE_LINES.go}`).length,3);
});
test('반 전체: 읽는 중에는 카운트다운을 시작하지 않되 8초까지만 기다린다. 말을 껐으면 기다리지 않는다',()=>{
 const first=(options:WorldOptions)=>{const {w}=klass('047',options);w.advance(40_000);return Number(w.log.find(x=>x.endsWith('똑'))!.split(' ')[0]);};
 assert.ok(Math.abs(first({voice:false})-10)<.3);
 assert.ok(Math.abs(first({speak:()=>14_000})-14)<.4);
 assert.ok(Math.abs(first({speak:()=>60_000})-18)<.4);
});
test('반 전체: "바로 시작"은 읽던 말을 끊고 바로 센다',()=>{
 const {w}=klass('047',{speak:()=>60_000});w.advance(2000);w.click('바로 시작');w.advance(200);
 assert.equal(w.sounds().at(-1),'똑');assert.ok(Number(w.log.at(-1)!.split(' ')[0])<2.5);
});
test('반 전체: 앉아서 할 때는 앉은 방법을 한 번만 읽고 손뼉을 되풀이하지 않는다',()=>{
 for(const talk of ['less','all'] as const){
  const {w}=klass('103',{talk},{seated:true});w.advance(140_000);const line=phoneSeatedSpeech(byId('103'));
  assert.equal(w.sounds().filter(x=>x.includes(line)).length,talk==='all'?4:1);assert.ok(!w.sounds().includes('손뼉'));
 }
});
test('반 전체: 되풀이되는 동작 신호는 처음만 읽고 다음부터 손뼉, 끝나는 순간에는 새 신호를 읽지 않는다',()=>{
 const {w}=klass('053');w.advance(150_000);const s=w.sounds(),said=s.filter(x=>x==='말 양팔을 벌려요.');
 assert.equal(said.length,1);assert.ok(s.includes('손뼉'));oneSoundAtATime(w.log);
 // 끝 호루라기 바로 다음 말은 다음 과제 안내이거나 '선생님을 봐요'다.
 s.forEach((x,i)=>{if(x==='끝')assert.match(s[i+1],/^말 (두 번째!|세 번째!|멈추고 선생님을)/);});
 const all=klass('053',{talk:'all'}).w;all.advance(150_000);assert.ok(all.sounds().filter(x=>x==='말 양팔을 벌려요.').length>1);
});
test('반 전체: 말을 끄면 신호가 바뀔 때마다 손뼉 하나, 효과음을 끄면 조용하다',()=>{
 const {w}=klass('047',{voice:false});w.advance(150_000);
 assert.ok(w.sounds().filter(x=>x==='손뼉').length>=6);assert.ok(!w.sounds().some(x=>x.includes('말')));oneSoundAtATime(w.log);
 const mute=klass('047',{voice:false},{sound:false}).w;mute.advance(150_000);assert.deepEqual(mute.log,[]);
});
test('반 전체: 멈췄다 이어 하면 시작 소리와 지금 신호를 다시 알려 주고, 멈춘 채 그만두면 말이 막힌 채 남지 않는다',()=>{
 let left=0;const {w}=klass('047',{},{onLeave(){left++;}});w.advance(24_000);w.click('잠깐 멈추기');const n=w.log.length;w.advance(9000);assert.equal(w.log.length,n);
 w.click('이어서 하기');assert.deepEqual(w.sounds().slice(n).map(x=>x.slice(0,2)),['시작','말 ']);
 w.click('잠깐 멈추기');assert.equal(w.voicePaused,true);const m=w.log.length;w.click('그만두기');
 assert.equal(left,1);assert.equal(w.voicePaused,false);assert.equal(w.log.length,m);
});

function device(id:string,options:WorldOptions={}){
 const w=world(options),play=w.load('src/domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get(`phone-play-${id}`);
 w.mount(w.load(DEVICE).PhonePlay,{play,solo:true,groupId:'t',onExit(){},enqueueAction(){}});return w;
}
test('폰: 처음에는 말하지 않고 똑·똑·똑 → 시작 호루라기 → 바뀔 때 손뼉 → 끝 호루라기. 단추 소리를 신호로 쓰지 않는다',()=>{
 const w=device('047');w.click('놀이 방법 익히기');w.click('폰 내려놓고 활동 시작');w.advance(120_000);const s=w.sounds();
 assert.deepEqual(s.slice(0,4),['똑','똑','똑','시작']);assert.equal(s.filter(x=>x==='시작').length,1);assert.equal(s.at(-1),'끝');assert.equal(s.filter(x=>x==='끝').length,1);
 assert.ok(s.slice(4,-1).length>=2&&s.slice(4,-1).every(x=>x==='손뼉'),s.join());assert.ok(!s.includes('버튼'));oneSoundAtATime(w.log);
});
test('폰: 읽어 주기를 켜면 꺼 둔 공용 음성도 켜지고, 공용 안내기로 자연스럽게 읽는다',()=>{
 const w=device('047',{voice:false});w.input('신호 읽어 주기',true);assert.equal(w.prefs.on,true);
 w.click('놀이 방법 익히기');w.click('폰 내려놓고 활동 시작');w.advance(120_000);const said=w.sounds().filter(x=>x.includes('말 '));
 assert.ok(said.length>=2&&said.every(x=>x.startsWith('말 ')),said.join());for(const x of said)natural('047',x.slice(2));
});
test('폰: 앉아서 할 때는 앉은 방법을 한 번만 읽는다("앉은 대안으로 해요"를 붙이지 않는다)',()=>{
 for(const id of ['047','015']){const w=device(id);w.input('신호 읽어 주기',true);w.input('앉아서 참여하기',true);w.click('놀이 방법 익히기');w.click('폰 내려놓고 활동 시작');w.advance(120_000);
  assert.deepEqual(w.sounds(),['똑','똑','똑','시작',`말 ${phoneSeatedSpeech(byId(id))}`,'끝']);}
});
test('폰: 쉬었다 이어 하면 짧은 호루라기로 알린다. 화면이 음성 기능을 직접 부르지 않는다',()=>{
 const w=device('047');w.click('놀이 방법 익히기');w.click('폰 내려놓고 활동 시작');w.advance(6000);w.click('잠깐 쉬기');const n=w.log.length;w.advance(8000);assert.equal(w.log.length,n);w.click('이어서 하기');
 assert.deepEqual(w.sounds().slice(n),['시작']);
 for(const f of [CLASS,DEVICE])assert.doesNotMatch(readFileSync(f,'utf8'),/speechSynthesis|SpeechSynthesisUtterance|AudioContext/);
 assert.doesNotMatch(readFileSync(DEVICE,'utf8'),/setVoice\('speech/);
});
test('폰: 연습에서 읽은 신호는 진짜 과제에서 처음부터 다시 읽는다',()=>{
 const w=device('053',{real:true});w.input('신호 읽어 주기',true);w.click('놀이 방법 익히기');
 w.click('짧게 연습하기');w.advance(20_000);const practice=w.sounds().filter(x=>x.startsWith('말 '));assert.ok(practice.length>=1);
 w.click('연습 마치고 현재 과제로');const n=w.log.length;w.click('폰 내려놓고 활동 시작');w.advance(120_000);const real=w.sounds().slice(n);
 for(const line of practice)assert.ok(real.includes(line),`${line}: ${real.join()}`);
 assert.deepEqual(real.slice(0,5),['똑','똑','똑','시작',practice[0]]);
});

// === 어색했던 말 ===
test('폰: 효과음을 껐으면 끝도 말로 알리고, 켜져 있으면 호루라기만 낸다',()=>{
 const run=(fx:boolean)=>{const w=device('047',{fx});w.input('신호 읽어 주기',true);w.click('놀이 방법 익히기');w.click('폰 내려놓고 활동 시작');w.advance(120_000);return w.sounds();};
 const mute=run(false),loud=run(true);
 assert.equal(mute.filter(x=>x===`말 ${VOICE_LINES.stop}`).length,1,mute.join());assert.ok(!loud.includes(`말 ${VOICE_LINES.stop}`));assert.ok(loud.includes('끝'));
});

test('듣고 바로 알아들을 수 있게 고친 말',()=>{
 const cue=(n:string,text:string)=>phoneCueSpeech(byId(n),text),brief=(n:string,round:number,seated=false)=>briefs(byId(n),seated)[3+round];
 // 지금 할 말로: '…하면'은 규칙에서만.
 for(const c of ['손 낮추기: 천천히','손 모으기: 멈춤','손 펴기: 다시'])assert.doesNotMatch(cue('069',c),/면/);
 assert.match(cue('069','손 모으기: 멈춤'),/멈춰요!$/);assert.equal(brief('069',0),'첫 번째! 신호를 보고 천천히 걸어요.');
 // '숫자만큼 걸어요'처럼 걸음 수로 들리지 않게.
 assert.match(phoneRuleSpeech(byId('101')),/숫자만큼 친구와 모여요\. 뛰지 말고 걸어요\.$/);
 assert.match(phoneRuleSpeech(byId('102')),/두 시라고 하면 두 걸음 가요\. 밥 먹을 시간이면 얼음!$/);
 assert.match(phoneRuleSpeech(byId('001')),/^출동할 때만 움직이기!/);
 // 쉬는 친구에게 계속 움직이라고 하지 않는다.
 assert.match(brief('089',0),/친구가 쉬면, 나머지는 작게 하며 기다려요\.$/);
 // '발견'은 발로 하는 말이 아니다: 앉아서도 장면 이름을 읽는다.
 assert.match(brief('029',1,true),/작은 문을 발견하는 장면/);assert.match(brief('016',2,true),/편한 크기로/);
 for(const round of [1,2])assert.match(brief('006',round,true),/비밀이에요\. 기억해서 해 봐요\.$/);
 assert.match(brief('081',0),/^첫 번째! 발은 제자리에 두고, 친구와 닿지 않아요\./);
 assert.match(phoneSeatedSpeech(byId('045')),/친구와 닿지 않게/);assert.match(phoneSeatedSpeech(byId('103')),/^앉아서 해요\. 술래가/);
 assert.equal(cue('016','오른발 끝으로 앞 → 옆'),'오른발 끝으로 앞에서 옆으로 이어 그려요.');
 assert.doesNotMatch(briefs(byId('015'),false).join(' '),/[른왼]발 살짝/);assert.doesNotMatch(briefs(byId('053'),false).join(' '),/(로|서) 세요/);
});
test('네 번째 박자 채우기를 앉아서 할 때도 첫 과제는 네 번째에 멈추고, 다음 과제부터 새 손 모양을 한다',()=>{
 const p=byId('033');
 for(const round of ROUNDS){
  const v=classRoundView(p,round,'기본 방법',true),q=withSeatedRound(p,round),said=phoneCueSpeech(q,v.cues[0]);natural('033',said);
  if(round===0){assert.match(v.cues[0],/네 번째는 멈춰요\.$/);assert.match(said,/네 번째는 멈춰요\.$/);assert.ok(phoneBriefSpeech(p,0,{seated:true}).endsWith(said));}
  else{assert.match(v.cues[0],/새 손 모양/);assert.match(said,/새 손 모양/);}
 }
});
test('네 번째 박자 채우기: 첫 과제는 화면·안내·신호가 모두 "멈춰요"라고 한다',()=>{
 const p=byId('033');
 for(const level of LEVELS)for(const round of ROUNDS){
  const v=classRoundView(p,round,level,false),device=deviceMemorySignals(p,round,level).cues.at(-1)!,said=phoneBriefSpeech(p,round,{order:v.reveal});
  assert.equal(device,v.cues.at(-1));natural('033',said);
  if(round===0){assert.equal(device,'네 번째: 멈춤');assert.match(said,/네 번째는 멈춰요\.$/);assert.equal(phoneCueSpeech(p,device),'네 번째는 멈춰요.');}
  else{assert.match(said,/내가 고른 몸짓이에요\.$/);assert.doesNotMatch(v.rules.at(-1)!,/멈춤/);}
 }
});
