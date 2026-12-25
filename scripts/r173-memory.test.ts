/** 답이 보이면 놀이가 되지 않는 놀이(몸짓 전달·신체 암호·다음 동작 맞히기): 화면·낭독기·말 어디에도 답이 새지 않는지 검사한다. */
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import {PHONE_PLAYS,PHONE_PLAY_BY_ID,type PhonePlay} from '../src/domain/phonePlayCatalog.js';
import {classRoundView} from '../src/domain/phoneClassMode.js';
import {deviceSecretRound,relayLookMs,relayTurnMs,secretKind} from '../src/domain/phonePlaySecret.js';
import {moveFigures,moveHint} from '../src/domain/moveFigures.js';
import {phoneBriefSpeech,phoneCueSpeech,phoneRuleSpeech} from '../src/domain/phonePlaySpeech.js';
import {seatedPlay} from '../src/domain/phoneTaskRules.js';
import {phoneNextHint,phoneRoundCues} from '../src/domain/phonePlayProgression.js';
import {parsePhoneResume,phoneAgain} from '../src/application/playResumePhone.js';

type Any=any;
const LEVELS=['쉬운 방법','기본 방법','추가 도전'],ROUNDS=[0,1,2];
const byId=(n:string)=>PHONE_PLAY_BY_ID.get(`phone-play-${n}`)!;
const SECRET=PHONE_PLAYS.filter(p=>p.secret),HIDDEN=SECRET.filter(p=>p.secret!.kind!=='guess');
/** 가린 동안의 글과 말에는 동작 이름은커녕 몸 부위도 나오지 않는다(말로 바꾼 '손을 모아요'도 걸리게 낱말로 본다). */
const BODY=/손|팔|발|걸음|가슴|무릎|고개|다리|허리/;
const meaningsOf=(p:PhonePlay)=>Object.values(p.meanings??{});
function clean(p:PhonePlay,text:string,where:string){
 assert.doesNotMatch(text,BODY,`${p.id} ${where}: ${text}`);
 for(const word of [...p.cues,...meaningsOf(p)])assert(!text.includes(word),`${p.id} ${where}: 답이 보여요: ${text}`);
}

/**
 * 규칙에 기억하기·전하기·맞히기가 들어 있어도 동작을 보여 주기로 정한 놀이와 그 까닭.
 * 새 놀이가 아래 검사에 걸리면: 화면에 답이 보여도 놀이가 되는지 먼저 따져 보고, 되면 여기에 까닭을 적고 안 되면 phonePlayKid에 secret을 단다.
 */
const SHOWN_ON_PURPOSE:Readonly<Record<string,string>>={
 '006':'순서를 먼저 보여 주고 하는 동안에는 한 동작을 ?로 가린다',
 '014':'화면 순서를 거꾸로 하는 놀이라 순서가 보여야 한다',
 '015':'순서를 보며 익힌다(추가 도전에서 가린다)',
 '019':'순서를 보며 익힌다(추가 도전에서 가린다)',
 '028':'화면 순서를 좌우만 바꾸어 하는 놀이라 순서가 보여야 한다',
 '029':'화면이 알려 주는 장면을 말없이 몸으로 하는 놀이라 장면이 보여야 한다',
 '033':'세 동작 뒤 네 번째 박자는 저마다 고른다',
 '044':'순서를 보며 익힌다(추가 도전에서 가린다)',
 '059':'기억할 것은 처음 걸은 빠르기이고, 화면은 빠르기를 보여 주지 않는다',
 '065':'맞출 것은 함께 시작하는 때이고, 무엇을 할지는 보여도 된다',
 '091':'움직이기 전의 느낌은 저마다 기억한다',
 '097':'오늘 한 동작을 저마다 떠올린다',
 '099':'손 물결을 차례로 이어 가는 놀이라 가릴 답이 없다',
};
test('기억하고·전하고·맞히는 놀이는 모두 답을 가리거나, 보여 주는 까닭이 정해져 있다',()=>{
 const text=(p:PhonePlay)=>[p.name,p.goal,...p.rules,...p.rule3,...p.rounds].join(' ');
 const guessing=PHONE_PLAYS.filter(p=>p.kind==='memory'||/기억|떠올|전달|전해|암호|비밀|수수께끼|맞[혀히힌]|알아맞|추측|보지 않|몰래|말 ?없이|눈으로만/.test(text(p)));
 assert(guessing.length>=16,guessing.map(p=>p.id.slice(-3)).join());
 const open=guessing.filter(p=>!p.secret&&!SHOWN_ON_PURPOSE[p.id.slice(-3)]).map(p=>`${p.id} ${p.name}`);
 assert.deepEqual(open,[],'secret을 달거나 SHOWN_ON_PURPOSE에 까닭을 적어 주세요');
 for(const id of Object.keys(SHOWN_ON_PURPOSE)){assert(byId(id),id);assert(!byId(id).secret,id);assert(guessing.includes(byId(id)),`${id}: 이제 필요 없는 줄이에요`);}
 assert.deepEqual(SECRET.map(p=>`${p.id.slice(-3)} ${p.secret!.kind}`),['066 relay','077 code','085 guess']);
 // 일부러 보여 주는 기억 놀이는 예전처럼 순서와 지금 할 차례를 계속 보여 준다.
 for(const p of PHONE_PLAYS.filter(p=>p.kind==='memory'&&!p.secret))for(const r of ROUNDS)for(const level of LEVELS.slice(0,2)){
  const v=classRoundView(p,r,level,false);assert.equal(v.secret,undefined,p.id);assert(v.sequence.length>=2&&v.reveal.length>=2,p.id);assert(v.cues.some(c=>p.cues.includes(c)),p.id);
 }
});

test('가리는 과제의 큰 글씨·신호·규칙 줄·읽는 말에는 답이 없고, 그림도 붙지 않는다',()=>{
 let checked=0;
 for(const raw of HIDDEN)for(const level of LEVELS)for(const seated of [false,true])for(const round of ROUNDS)for(const cueSeconds of [15,19.5,24])for(const taskSeconds of [30,45,90]){
  const p=seatedPlay(raw,seated),v=classRoundView(raw,round,level,seated,0,cueSeconds,taskSeconds),where=`${level} ${seated?'앉아서 ':''}${round+1}과제`;
  if(!secretKind(p,round)){assert.equal(v.secret,undefined,where);continue;}
  const s=v.secret!;assert(s,`${p.id} ${where}`);checked++;
  assert.deepEqual([v.sequence,v.reveal,v.steps,v.choices,v.plan,v.memory],[[],[],[],[],undefined,false],where);
  const spoken=phoneBriefSpeech(p,round,{seated,order:s.order,secret:s.say});
  for(const text of [v.brief,...v.cues,...v.rules,...s.ready,s.readyRule,s.say,s.sign,spoken,...v.cues.map(c=>phoneCueSpeech(p,c))])clean(p,text,where);
  for(const text of [v.brief,...v.cues]){assert.deepEqual(moveFigures(text),[],text);assert.equal(moveHint(text),null,text);}
  if(s.kind==='relay'){
   assert.equal(s.order.length,level==='쉬운 방법'?2:level==='추가 도전'?4:3);assert.deepEqual(s.table,[]);
   for(const move of s.order){assert(moveFigures(move).length>0,`${move}: 그림이 있어야 해요`);if(seated)assert.doesNotMatch(move,/발|걸음/,move);}
   assert.match(s.ready.join(' '),seated?/첫 친구만 화면을 봐요.*눈을 감아요/:/첫 친구만 화면을 봐요.*뒤로 돌아요/);
  }else{
   // 암호 표는 세 동작이 늘 같은 순서다: 과제나 차례가 바뀌어도 달라지지 않아 무엇을 보냈는지 알려 주지 않는다.
   assert.deepEqual(s.order,[]);assert.deepEqual(s.table,level==='추가 도전'?[]:p.cues.map(move=>({move,meaning:p.meanings![move]})));// 암호는 그림만 보고도 가려야 하므로, 뜻이 다른 동작의 그림이 서로 닮지 않게 한다(손뼉과 손 모으기는 거의 같은 자세다).
   const poses=s.table.map(m=>JSON.stringify(moveFigures(m.move)).replace('"clap"','"handsChest"'));assert(s.table.every(m=>m.meaning)&&!poses.includes('[]'));assert.equal(new Set(poses).size,poses.length,poses.join());
   if(seated)for(const m of s.table)assert.doesNotMatch(m.move,/발|걸음/,m.move);
   // 모둠은 셋부터라, 네 번째 차례부터는 그 번호 친구가 없을 때 누가 보낼지 알려 준다.
   v.rules.forEach((rule,i)=>assert.equal(/친구가 없으면/.test(rule),i>2,rule));
   assert(v.cues.length*cueSeconds>=taskSeconds,`${cueSeconds}/${taskSeconds}: 한 과제 안에서 같은 번째 친구가 두 번 나오지 않아요`);assert.equal(new Set(v.cues).size,v.cues.length);
  }
 }
 assert(checked>=100,String(checked));
 // 과제마다 첫 친구가 볼 순서가 다르다.
 for(const level of LEVELS)assert.equal(new Set(ROUNDS.map(r=>classRoundView(byId('066'),r,level,false).secret!.order.join())).size,3);
 // 첫 과제(뜻 익히기)는 예전 그대로 동작과 뜻을 보여 준다.
 const learn=classRoundView(byId('077'),0,'기본 방법',false);assert.deepEqual(learn.cues,byId('077').cues);assert.match(learn.rules[0],/안녕/);
});

test('다음 동작 맞히기: 좋은 방법(곧 답)을 띄우거나 읽지 않고, 순서는 ? 신호로만 묻는다',()=>{
 const p=byId('085'),answer=p.options![0];
 for(const level of LEVELS)for(const r of ROUNDS){
  const v=classRoundView(p,r,level,false);assert.equal(v.plan,undefined);assert.equal(v.secret?.kind,'guess');
  assert(![v.brief,...v.cues,...v.rules,phoneBriefSpeech(p,r,{plan:!!v.plan})].some(t=>t.includes(answer)),answer);
 }
 // 틀린 방법을 감추려고 좋은 방법을 보여 주는 다른 판단 놀이는 그대로다.
 assert.equal(classRoundView(byId('070'),0,'기본 방법',false).plan,byId('070').options![0]);
});

// === 화면을 실제로 돌린다: 그려진 나무에 든 모든 글(자식 부품에 넘긴 값과 이름표까지)과 읽은 말을 본다 ===
const nodeRequire=createRequire(import.meta.url);
function world(voiceOn=true){
 let now=0,active:Any,nextId=0,busyUntil=-1;const timers=new Map<number,Any>(),said:{at:number;text:string}[]=[];
 const same=(a:Any,b:Any)=>a&&b&&a.length===b.length&&a.every((v:Any,i:number)=>Object.is(v,b[i]));
 const hooks:Any={
  useState(initial:Any){const a=active,i=a.cursor++;if(!(i in a.states))a.states[i]=typeof initial==='function'?initial():initial;return [a.states[i],(n:Any)=>{const v=typeof n==='function'?n(a.states[i]):n;if(!Object.is(v,a.states[i])){a.states[i]=v;a.dirty=true;}}];},
  useRef(initial:Any){const a=active,i=a.cursor++;return a.states[i]??(a.states[i]={current:initial});},
  useMemo(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.memo[i];if(!old||!same(old.deps,deps))a.memo[i]={deps,value:fn()};return a.memo[i].value;},
  useCallback:(fn:Any,deps:Any)=>hooks.useMemo(()=>fn,deps),
  useEffect(fn:Any,deps:Any){const a=active,i=a.cursor++,old=a.effects[i];if(!old||!same(old.deps,deps))a.queue.push(()=>{old?.cleanup?.();a.effects[i]={deps,cleanup:fn()};});},
  createContext:(value:Any)=>({_value:value}),useContext:(c:Any)=>c._value,useSyncExternalStore:(_s:Any,get:Any)=>get(),
 };hooks.useLayoutEffect=hooks.useEffect;
 const voice={prefs:{on:voiceOn,rate:'normal',volume:'normal',talk:'all'},status:'ok',stop:()=>{busyUntil=-1;},busy:()=>now<busyUntil,fresh(){},say:(text:string)=>{if(!voiceOn)return false;said.push({at:now,text});busyUntil=now+text.length*120;return true;}};
 const timer=(fn:Any,ms:number,repeat:boolean)=>{const id=++nextId;timers.set(id,{fn,ms:Math.max(1,ms),at:now+Math.max(1,ms),repeat});return id;};
 const events={addEventListener(){},removeEventListener(){}};
 const win:Any={...events,scrollTo(){},setInterval:(f:Any,ms:number)=>timer(f,ms,true),clearInterval:(id:number)=>timers.delete(id),setTimeout:(f:Any,ms:number)=>timer(f,ms,false),clearTimeout:(id:number)=>timers.delete(id)};
 const stub:Record<string,Any>={ActivityPauseContext:{useActivityPause:()=>false},useTvVoice:{useTvVoice:()=>voice},voicePrefs:{setVoiceOn(){}},soundEffects:new Proxy({},{get:(_t,key)=>key==='fxAudible'?()=>true:()=>0}),
  useWakeLock:{useWakeLock(){}},useStepFocus:{useStepFocus(){},canSpeak:()=>true},useFitSignal:{useFitSignal(){}},ThemeContext:{useTheme:()=>({isDark:false,toggleTheme(){}})},todayLessonActivity:{useReportLessonActivity(){}},playResume:{clearPlayResume(){},savePlayResume(){},loadPlay:()=>null}};
 const cache=new Map<string,Any>();
 function load(file:string):Any{
  file=path.resolve(file);if(cache.has(file))return cache.get(file);const exports={};cache.set(file,exports);
  const context={exports,console,Date,/* 새 판의 씨앗을 0으로 고정한다. */ Math:Object.create(Math,{random:{value:()=>0}}),Set,Map,performance:{now:()=>now},navigator:{onLine:true},document:{...events,hidden:false},window:win,queueMicrotask:(f:Any)=>f(),...win,require(name:string):Any{
   if(name==='react')return hooks;if(name==='react/jsx-runtime'){const jsx=(type:Any,props:Any)=>({type,props});return {jsx,jsxs:jsx,Fragment:'fragment'};}
   const base=name.split('/').at(-1)!;if(name.startsWith('.')&&stub[base])return stub[base];if(name.endsWith('.css'))return {};
   if(name.startsWith('.')){const t=path.resolve(path.dirname(file),name.replace(/\.js$/,''));return load(existsSync(`${t}.ts`)?`${t}.ts`:`${t}.tsx`);}
   return nodeRequire(name);
  }};
  vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,context,{filename:file});return exports;
 }
 let a:Any;
 const flush=()=>{let limit=0;while(a.dirty){if(++limit>40)throw Error('render loop');active=a;a.cursor=0;a.queue=[];a.dirty=false;a.root=a.fn(a.props);for(const e of a.queue)e();}return a.root;};
 const nodes=(root:Any):Any[]=>root==null||typeof root!=='object'?[]:Array.isArray(root)?root.flatMap(nodes):[root,...nodes(root.props?.children)];
 const text=(root:Any):string=>root==null||typeof root==='boolean'?'':Array.isArray(root)?root.map(text).join(''):typeof root==='object'?text(root.props?.children):String(root);
 /** 나무 안의 모든 글자열. 자식 부품에 넘긴 값(동작 목록·그림 글·이름표)도 화면에 나오는 것으로 본다. */
 const strings=(root:Any,skip:(n:Any)=>boolean):string[]=>root==null||typeof root==='function'?[]:typeof root!=='object'?[String(root)]:Array.isArray(root)?root.flatMap(x=>strings(x,skip)):skip(root)?[]:Object.entries(root).filter(([k])=>k!=='type').flatMap(([,v])=>strings(v,skip));
 const isOrder=(n:Any)=>typeof n?.type==='function'&&n.type.name==='MoveOrder';
 return {said,load,text,
  mount(fn:Any,props:Any){a={fn,props,states:[],memo:[],effects:[],queue:[],cursor:0,dirty:true,root:null};flush();},
  advance(ms:number){const end=now+ms;for(;;){const pair=[...timers].filter(([,t])=>t.at<=end).sort((x,y)=>x[1].at-y[1].at)[0];if(!pair)break;now=pair[1].at;if(pair[1].repeat)pair[1].at+=pair[1].ms;else timers.delete(pair[0]);pair[1].fn();flush();}now=end;flush();},
  button(name:string){return nodes(flush()).find(n=>n.type==='button'&&text(n).includes(name));},
  click(name:string){const b=this.button(name);assert(b&&!b.props.disabled,`단추 ${name}: ${nodes(a.root).filter(n=>n.type==='button').map(text).join(' | ')}`);b.props.onClick();flush();},
  check(label:string){const l=nodes(flush()).find(n=>n.type==='label'&&text(n).includes(label)),box=nodes(l).find(n=>n.type==='input');assert(box,label);box.props.onChange({target:{checked:true}});flush();},
  choose(label:string,value:string){nodes(flush()).find(n=>n.type==='select'&&n.props['aria-label']===label).props.onChange({target:{value}});flush();},
  get now(){return now;},
  get phase():string{return flush().props['data-phase'];},
  get round():number{return flush().props['data-round'];},
  /** 지금 그려진 처음 순서(번호 있는 목록)와 암호 표. */
  get order():string[]|undefined{const list=nodes(flush()).find(n=>isOrder(n)&&!n.props.table)?.props.moves;return list&&Array.from(list,(m:Any)=>m.move);},
  get table():string[]|undefined{const list=nodes(flush()).find(n=>isOrder(n)&&n.props.table)?.props.moves;return list&&Array.from(list,(m:Any)=>`${m.move}=${m.meaning}`);},
  /** 순서·암호 표 말고 화면과 낭독기에 있는 모든 글. */
  get rest(){return strings(flush(),isOrder).join(' ');},
  /** 순서와 암호 표까지 모두 든 글. */
  get all(){return strings(flush(),()=>false).join(' ');},
 };
}
const DIR='src/presentation/components/minigames/common/';
function klass(id:string,props:Any={},voice=true){
 const w=world(voice);w.mount(w.load(`${DIR}PhonePlayClass.tsx`).PhonePlayClass,{play:w.load('src/domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get(`phone-play-${id}`),taskSeconds:45,seated:false,level:'기본 방법',sound:true,pace:1,onLeave(){},enqueueAction(){},rolesReady:true,...props});
 return w;
}
const until=(w:ReturnType<typeof klass>,phase:string,round:number)=>{for(let i=0;i<1200&&!(w.phase===phase&&w.round===round);i++)w.advance(250);assert.deepEqual([w.phase,w.round],[phase,round]);};
/** 한 판을 0.5초마다 본다. 화면 밖 글(class 이름 등)에는 한글 몸 부위가 없으므로 나무 전체를 그대로 검사한다. */
function relayRun(props:Any={},voice=true){
 const p=byId('066'),w=klass('066',props,voice),seen:string[]=[],lookMs=[0,0,0],compareMs=[0,0,0];
 while(w.phase!=='record'){
  const {phase,round}=w;if(seen.at(-1)!==`${phase}${round}`)seen.push(`${phase}${round}`);
  if(phase==='look'||phase==='compare'){
   assert.deepEqual(w.order,classRoundView(p,round,props.level??'기본 방법',!!props.seated).secret!.order,`${phase} ${round}`);
   (phase==='look'?lookMs:compareMs)[round]+=500;
  }else{assert.equal(w.order,undefined,`${phase} ${round}`);if(phase!=='rules')clean(p,w.all,`${phase} ${round}`);}
  w.advance(500);assert(w.now<600_000,'끝나지 않아요');
 }
 for(const s of w.said)clean(p,s.text,'읽는 말');
 return {w,seen,lookMs,compareMs,total:w.now/1000};
}

test('몸짓 전달(반 전체): 돌아서기 → 첫 친구만 보기 → 가리고 전하기 → 비교하기를 세 번 하고, 그 밖의 때에는 순서가 어디에도 없다',()=>{
 for(const [props,voice] of [[{},true],[{level:'쉬운 방법',taskSeconds:30},true],[{level:'추가 도전',pace:1.6},true],[{seated:true},true],[{sound:false},false]] as [Any,boolean][]){
  const {w,seen,lookMs,compareMs,total}=relayRun(props,voice),label=JSON.stringify(props);
  assert.deepEqual(seen,['rules0','countdown0',...ROUNDS.flatMap(r=>[`brief${r}`,`look${r}`,`active${r}`,`compare${r}`])],label);
  const moves=props.level==='쉬운 방법'?2:props.level==='추가 도전'?4:3;
  for(const r of ROUNDS){assert(lookMs[r]>=moves*2000,`${label}: 외울 시간 ${lookMs[r]}`);assert(compareMs[r]>=6000,label);assert(relayTurnMs(r)>=5000);}
  // 수업 계획은 한 판을 2분 40초~3분 30초로 셈한다.
  if(!props.level)assert(total>=160&&total<=210,`${label}: 한 판 ${total}초`);
  if(voice)assert(w.said.some(s=>s.text.includes('첫 친구만 화면을 봐요'))&&w.said.some(s=>s.text.includes('처음 순서와 같은지 비교해요')),label);else assert.equal(w.said.length,0);
 }
 assert(relayLookMs(3,1.6)>relayLookMs(3)&&relayLookMs(4)>relayLookMs(3)&&relayLookMs(3,.8)===relayLookMs(3));
 // 동작은 방법마다 2·3·4개라, 규칙 카드와 목표는 몇 개인지 말하지 않는다(몇 개인지는 과제 안내가 알려 준다).
 clean(byId('066'),phoneRuleSpeech(byId('066'),{all:true}),'규칙');assert.doesNotMatch([...byId('066').rule3,byId('066').goal].join(' '),/[두세네] 동작|동작 \d/);
});

test('몸짓 전달(반 전체): 멈추면 순서를 감추고, 정답 보기는 켜고 끌 수 있으며 단계가 바뀌면 닫힌다. 건너뛰어도 비교는 한다',()=>{
 const p=byId('066'),w=klass('066'),order=(r:number)=>classRoundView(p,r,'기본 방법',false).secret!.order;
 until(w,'brief',0);assert(!w.button('정답 보기'));w.advance(1000);w.click('잠깐 멈추기');clean(p,w.all,'멈춘 안내');w.click('이어서 하기');w.click('보여 주기');
 assert.equal(w.phase,'look');assert(w.button('시작').props.disabled,'두 번 눌러 순서를 건너뛰지 않게 해요');w.advance(3000);assert.deepEqual(w.order,order(0));
 // 덜 돌아섰을 때 멈추면 순서가 사라지고, 이어서 하면 처음부터 다시 보여 준다.
 w.click('잠깐 멈추기');clean(p,w.all,'보다가 멈춤');w.advance(5000);w.click('이어서 하기');assert.deepEqual(w.order,order(0));w.advance(relayLookMs(3)-1500);assert.equal(w.phase,'look');w.advance(2000);assert.equal(w.phase,'active');
 clean(p,w.all,'전하는 중');w.click('정답 보기');assert.deepEqual(w.order,order(0));w.click('정답 가리기');clean(p,w.all,'정답 가림');
 w.click('정답 보기');w.click('잠깐 멈추기');clean(p,w.all,'열어 둔 채 멈춤');assert(w.button('정답 보기').props.disabled);w.click('이어서 하기');clean(p,w.all,'이어서 해도 닫혀 있어요');
 w.click('정답 보기');w.click('비교하기');assert.equal(w.phase,'compare');assert.deepEqual(w.order,order(0));w.advance(1000);w.click('잠깐 멈추기');assert.deepEqual(w.order,order(0),'비교는 멈추고 이야기할 수 있어요');w.advance(20_000);assert.equal(w.phase,'compare');w.click('이어서 하기');w.click('다음 과제로');
 assert.deepEqual([w.phase,w.round],['brief',1]);clean(p,w.all,'다음 과제 안내');
 until(w,'active',1);assert(w.button('정답 보기'),'앞 과제에서 연 정답이 닫혀 있어요');
 // 마지막 과제도 비교한 다음에 기록으로 간다.
 until(w,'active',2);w.advance(1000);w.click('비교하기');assert.deepEqual(w.order,order(2));w.advance(1000);w.click('마치고 기록하기');assert.equal(w.phase,'record');
});

test('새로고침 뒤 이어 해도 순서가 새지 않고, 그 과제를 돌아서기부터 다시 해 비교까지 한다',()=>{
 const resume={mode:'class',round:1,seated:false,level:'기본 방법',pace:1,sound:true,taskSeconds:45,seed:1,movedMs:1000,bingo:Array(9).fill(false)};
 const w=klass('066',{resume}),seen:string[]=[];
 while(w.phase!=='record'){const k=`${w.phase}${w.round}`;if(seen.at(-1)!==k)seen.push(k);if(!/look|compare/.test(k))clean(byId('066'),w.all,k);w.advance(500);assert(w.now<400_000);}
 assert.deepEqual(seen.filter(k=>!k.startsWith('rules')),['countdown1',...[1,2].flatMap(r=>[`brief${r}`,`look${r}`,`active${r}`,`compare${r}`])]);
});

test('신체 암호(반 전체): 뜻을 익힌 다음 과제부터는 암호 표만 있고 지금 보낸 암호는 화면에도 말에도 없다',()=>{
 for(const level of LEVELS){
  const p=byId('077'),w=klass('077',{level}),table=p.cues.map(c=>`${c}=${p.meanings![c]}`),cues=new Set<string>();let from=0,learned=false;
  while(w.phase!=='record'){
   const {phase,round}=w;
   if(round===0){if(phase==='active'&&BODY.test(w.rest)&&w.rest.includes('안녕'))learned=true;}
   else{if(!from)from=w.now;assert.equal(w.order,undefined);assert.deepEqual(w.table,level==='추가 도전'?undefined:table,`${level} ${phase} ${round}`);clean(p,w.rest,`${level} ${phase} ${round}`);if(phase==='active')cues.add(`${round} ${/\S+ 번째 친구가/.exec(w.rest)?.[0]}`);}
   w.advance(500);assert(w.now<600_000);
  }
  assert.equal(learned,level!=='추가 도전','첫 과제는 예전처럼 동작과 뜻을 보여 줘요(추가 도전만 가린 순서)');assert.equal(cues.size,6,[...cues].join());
  const later=w.said.filter(s=>s.at>=from);assert(later.length>=6);for(const s of later)clean(p,s.text,'읽는 말');
  assert(later.some(s=>s.text==='두 번째 친구가 암호를 보내요.'),'다음 친구 차례를 말로 알려요');
 }
});

test('기기 1대: 순서는 단추를 누른 첫 친구만 보고, 하는 동안 가렸다가 마친 뒤 비교한다',()=>{
 for(const p of HIDDEN)for(const level of LEVELS)for(const r of ROUNDS)for(const seated of [false,true]){
  assert.equal(deviceSecretRound(p,r,level,1,seated),null,'혼자 연습할 때는 가리지 않아요');
  const s=deviceSecretRound(p,r,level,4,seated);assert.equal(!!s,!!secretKind(p,r),`${p.id} ${r}`);if(!s)continue;
  assert.equal(s.seat,r+1);for(const text of [...s.ready,...s.cues,...s.rules,s.turn,s.prompt,...s.cues.map(c=>phoneCueSpeech(p,c))])clean(p,text,`기기 1대 ${level}`);
 }
 const p=byId('066'),w=world();
 w.mount(w.load(`${DIR}PhonePlay.tsx`).PhonePlay,{play:w.load('src/domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get('phone-play-066'),groupId:'t',onExit(){},enqueueAction(){}});
 const order=deviceSecretRound(p,0,'기본 방법',4)!.order;
 w.choose('함께할 인원','4');clean(p,w.text(w.button('반 전체')),'시작 화면');w.click('기기 1대로 하기');
 assert.equal(w.phase,'plan');assert.equal(w.order,undefined);clean(p,w.rest,'준비');assert.match(w.rest,/폰은 첫 친구만 봐요/);
 w.click('첫 친구만 순서 보기');assert.deepEqual(w.order,order);w.click('순서 가리기');assert.equal(w.order,undefined);w.click('첫 친구만 순서 보기');
 w.click('폰 내려놓고 활동 시작');let active=0;
 while(w.phase!=='record'){assert.equal(w.order,undefined,w.phase);clean(p,w.all,w.phase);if(w.phase==='active'&&++active===4){w.click('정답 보기');assert.deepEqual(w.order,order);w.click('잠깐 쉬기');clean(p,w.all,'쉬는 중');w.click('이어서 하기');}w.advance(500);assert(w.now<200_000);}
 assert(active>10);assert.equal(w.order,undefined,'마지막 친구가 고르기 전에는 처음 순서를 보여 주지 않아요');
 w.click('처음 순서 보기');assert.deepEqual(w.order,order);w.click('처음 순서 가리기');for(const move of order)w.click(move);assert.deepEqual(w.order,order,'다 고르면 처음 순서와 비교해요');
});

// === 2026-12 다시 살핀 것: 한 번 더 · 앉아서 · 방법(쉬움·어려움)마다 말과 화면이 맞는지 ===
const FEET=/발|걸음|걷|걸어|서고|서요|뒤로 돌/;
test("'한 번 더': 방금 다 함께 비교해 본 순서가 다음 판에는 하나도 다시 나오지 않는다",()=>{
 const p=byId('066'),orders=(level:string,seated:boolean,seed:number)=>ROUNDS.map(r=>classRoundView(p,r,level,seated,seed).secret!.order.join());
 for(const level of LEVELS)for(const seated of [false,true])for(const seed of [0,1,8,777]){
  const next=phoneAgain({step:3,data:{mode:'class',taskSeconds:45,seated,level,sound:true,pace:1,movedMs:0,bingo:[],seed}},p)!;
  const first=orders(level,seated,seed),again=orders(level,seated,next.seed);
  assert.equal(new Set([...first,...again]).size,6,`${level} ${seated} ${seed}: ${first} / ${again}`);
 }
 // 화면도 씨앗을 쓴다: 보여 주는 순서와 비교하는 순서가 같고, 앞 판과 다르다.
 const w=klass('066',{resume:{mode:'class',round:0,seated:false,level:'기본 방법',pace:1,sound:true,taskSeconds:45,seed:1,movedMs:0,bingo:[]}});
 until(w,'look',0);const shown=w.order;until(w,'compare',0);assert.deepEqual(w.order,shown);assert.deepEqual(shown,classRoundView(p,0,'기본 방법',false,1).secret!.order);assert.notDeepEqual(shown,classRoundView(p,0,'기본 방법',false,0).secret!.order);
});

test('다음 동작 맞히기: 어느 방법이든, 앉아서도 2·3번 과제에는 ?가 있고 동작을 먼저 보여 준다',()=>{
 const p=byId('085'),ask='다음 동작은? 몸으로';
 for(const level of LEVELS)for(const r of ROUNDS){
  const views=[...[false,true].map(seated=>classRoundView(p,r,level,seated)),...(['core','small','seated'] as const).map(way=>({cues:phoneRoundCues(p,r,level,[],way),rules:[] as readonly string[]}))];
  for(const {cues,rules} of views){
   const moves=cues.filter(c=>p.cues.includes(c)||c===ask);
   assert.equal(moves.includes(ask),r>0,`${level} ${r+1}: ${cues}`);assert(moves.indexOf(ask)!==0);
   // 규칙대로 번갈아 나오고, 되풀이해도 어긋나지 않는다(?는 앞 동작의 다음이라 답이 하나다).
   const done:string[]=[];for(const c of [...moves,...moves])done.push(c===ask?p.cues.find(x=>x!==done.at(-1))!:c);
   done.forEach((c,i)=>assert(!i||c!==done[i-1],`${level} ${r+1}: ${done}`));
   // ?가 나오지 않는 과제에서는 ? 이야기를 하지 않는다.
   for(const rule of rules)assert.equal(rule.includes('?'),r>0,rule);
  }
 }
});

test('앉아서 하는 세 놀이: 반 전체도 기기 1대도 앉은 동작만 나오고, 과제마다 할 일이 다르다',()=>{
 for(const p of SECRET){
  const q=seatedPlay(p,true);assert(p.seatedWay,p.id);assert.equal(seatedPlay(p,false),p);
  assert.doesNotMatch([...q.cues,...q.rule3,...q.rules,...Object.keys(q.meanings??{})].join(' '),FEET,p.id);
  if(p.meanings)assert.deepEqual([Object.keys(q.meanings!),meaningsOf(q)],[q.cues,meaningsOf(p)]);
  for(const level of LEVELS){
   const views=ROUNDS.map(r=>classRoundView(p,r,level,true));
   assert.equal(new Set(views.map(v=>[v.brief,...v.cues,...(v.secret?.order??[])].join())).size,3,`${p.id} ${level}`);
   for(const v of views)assert.doesNotMatch([v.brief,...v.cues,...v.rules,...v.reveal,...(v.secret?.order??[]),...(v.secret?.table??[]).map(m=>m.move)].join(' '),FEET);
   for(const r of ROUNDS){const s=deviceSecretRound(p,r,level,4,true);if(s)assert([...s.order,...s.table.map(m=>m.move)].every(m=>q.cues.includes(m)),`${p.id} ${r}`);}
  }
 }
});

test('신체 암호(반 전체 앉아서): 뜻을 익힌 뒤 차례대로 보내고 풀며, 규칙 카드와 준비 안내도 앉은 방법이다',()=>{
 for(const level of LEVELS){
  const w=klass('077',{seated:true,level}),big=new Map<string,Set<string>>();let learned='';
  while(w.phase!=='record'){
   const {phase,round}=w;assert.doesNotMatch(w.all,FEET,`${level} ${phase} ${round}`);
   if(phase==='rules'||phase==='countdown')assert.match(w.rest,/모둠끼리 한 사람씩 번호를 정해요/);
   if(phase==='rules')assert.match(w.rest,/팔 올리기=가자/);
   if(phase!=='rules'&&round===0)learned+=w.rest;
   if(phase==='active'&&round){assert.equal(!!w.table,level!=='추가 도전');const set=big.get(String(round))??new Set();set.add(/\S+ 번째 친구가 (?:헷갈리는 )?암호를 보내요/.exec(w.rest)![0]);big.set(String(round),set);}
   w.advance(500);assert(w.now<600_000);
  }
  // 쉬운 방법이어도 다음 과제에 쓸 세 동작과 뜻을 모두 익힌다.
  for(const word of ['손 모으기','팔 옆으로','팔 올리기','뜻: 안녕','뜻: 좋아','뜻: 가자'])assert(learned.includes(word),`${level}: ${word}`);
  assert.deepEqual([...big].map(([r,set])=>[r,set.size]),[['1',3],['2',3]]);
  for(const s of w.said)assert.doesNotMatch(s.text,FEET,s.text);
 }
});

/** 기기 1대로 세 과제를 끝까지 하고 목표를 확인한다. 적힌 기록(이어 하기에 쓰는 것)과 화면 글을 돌려준다. */
function deviceRun(id:string,{seated=false,level='기본 방법',solo=false}:{seated?:boolean;level?:string;solo?:boolean}={}){
 const w=world(),sent:Any[]=[],texts:string[]=[];
 w.mount(w.load(`${DIR}PhonePlay.tsx`).PhonePlay,{play:w.load('src/domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get(`phone-play-${id}`),solo,groupId:'t',onExit(){},enqueueAction:(x:Any)=>sent.push(x)});
 w.choose('도전 방법',level);if(seated)w.check('앉아서 참여하기');
 w.click(solo?'놀이 방법 익히기':'기기 1대로 하기');
 const p=seatedPlay(byId(id),seated),see=()=>{texts.push(w.all);};
 for(const r of ROUNDS){
  assert.equal(w.phase,'plan');see();const secret=solo?null:deviceSecretRound(p,r,level,3,seated);
  if(secret){w.click('만 순서 보기');see();assert.deepEqual(w.order,secret.order);}
  w.click('폰 내려놓고 활동 시작');while(w.phase!=='record'){see();w.advance(1000);assert(w.now<900_000);}see();
  if(p.kind==='memory')for(const move of classOrder(p,r,level))w.click(move);see();
  if(solo)w.click('해냈어요');else{w.check('이번 목표를');w.click('목표 확인');}
 }
 assert.equal(w.phase,'done');assert.equal(sent.length,1);assert.equal(sent[0].payload.amount,300,'고른 답이 맞은 답으로 기록돼요');
 return {texts,metrics:Object.values(sent[0].payload.details.metrics).join(' ') as string,said:w.said.map(s=>s.text)};
}
const classOrder=(p:PhonePlay,r:number,level:string)=>Array.from({length:level==='쉬운 방법'?2:level==='추가 도전'?4:3},(_,i)=>p.cues[(i+r)%p.cues.length]);

test('기기 1대·혼자 앉아서: 보여 주는 순서·그림·고르는 단추·정답·기록이 모두 앉은 동작이다',()=>{
 for(const level of LEVELS)for(const [id,solo] of [['066',false],['077',false],['066',true],['077',true],['085',true]] as [string,boolean][]){
  const {texts,metrics}=deviceRun(id,{seated:true,level,solo});
  for(const text of texts)assert.doesNotMatch(text,/발 ?디딤|한 걸음|서고|뒤로 돌/,`${id} ${level}: ${text}`);
  if(id==='085')assert(texts.some(t=>t.includes('다음 동작은? 몸으로')));else assert.match(metrics,id==='066'?/기억 순서 .*손뼉 한 번/:/기억 순서 .*팔 올리기/);
 }
 // 서서 할 때는 예전 동작 그대로다.
 assert.match(deviceRun('077').metrics,/작은 발 디딤/);assert.match(deviceRun('066').metrics,/제자리 한 걸음/);
});

test('이어 하기: 앉아서 한 새 기록도, 앉아서 했지만 서서 하는 동작으로 적힌 예전 기록도 버리지 않는다',()=>{
 for(const id of ['066','077'])for(const level of LEVELS){
  const p=byId(id),record=(way:PhonePlay)=>({round:0,outcome:'complete',elapsedMs:p.seconds*1000,count:0,answer:classOrder(way,0,level),participants:[1,2,3],easy:level==='쉬운 방법',challenge:level==='추가 도전'});
  const read=(seated:boolean,way:PhonePlay)=>parsePhoneResume({step:1,data:{mode:'device',players:3,seated,level,pace:1,sound:true,bingo:[],records:[record(way)]}},p,false);
  const sat=seatedPlay(p,true);
  assert(read(true,sat),`${id} ${level} 앉은 기록`);assert(read(true,p),`${id} ${level} 예전 기록`);assert(read(false,p));
  // 두 동작만 적는 쉬운 방법의 첫 과제는 서서 할 때와 앉아서 할 때가 같다. 셋부터는 서서 한 판에 앉은 동작이 있으면 틀린 기록이다.
  assert.equal(!!read(false,sat),level==='쉬운 방법',`${id} ${level}`);
  assert.equal(read(true,{...p,cues:[...p.cues].reverse()}),null,'틀린 순서는 그대로 거른다');
 }
});

test('이어가기 안내와 고르기 제목: 답을 말하게 하지 않고, 과제 이름에 틀린 조사를 붙이지 않는다',()=>{
 const p=byId('077');
 for(const outcome of ['complete','partial','rest','observe'] as const)for(const r of [0,1])assert.doesNotMatch(phoneNextHint(p,outcome,r).replace(p.rules[2],''),/뜻을 말/);
 assert.doesNotMatch(p.easy,/뜻을 말/);
 const w=world();w.mount(w.load(`${DIR}PhonePlay.tsx`).PhonePlay,{play:w.load('src/domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get('phone-play-085'),solo:false,groupId:'t',onExit(){},enqueueAction(){}});
 w.click('기기 1대로 하기');assert.match(w.all,/어떤 방법으로 할까요/);assert.doesNotMatch(w.rest,/요’을/);
});
