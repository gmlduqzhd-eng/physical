// 1~2학년 놀이·혼자 하는 코스·준비와 정리 도구: 한 순간에 소리 하나, 선생님이 말하듯 읽기.
// 화면을 가짜 시계 위에서 실제로 돌려 '언제 무슨 소리와 말이 나는지'를 적어 보고 검사한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {LOW_PLAYS,LOW_PLAY_BY_ID,LOW_WATCH_SECONDS,isFreezeStep,lowWatchSeconds} from '../src/domain/lowPlays';
import {SPOKEN_KEYS,seatedText,spokenStep} from '../src/domain/lowWords';
import {SOLO_COOLDOWN,SOLO_WARMUP,moveSpeech} from '../src/domain/soloCourse';
import {VOICE_LINES} from '../src/application/voiceLines';

type Fn=(...args:never[])=>unknown;
type Node={type:unknown;props:Record<string,unknown>};
const nodeRequire=createRequire(import.meta.url);

/** 화면 하나를 가짜 시계·가짜 소리로 돌린다. log에는 소리(이름)와 말('말:…')이 난 차례대로 쌓인다. */
function stage(file:string,name:string,props:Record<string,unknown>,{voiceOn=true,msPerChar=100}:{voiceOn?:boolean;msPerChar?:number}={}){
 let now=1_000_000,id=0,busyUntil=0,musicHeld=false;
 const log:{at:number;what:string}[]=[];
 const add=(what:string)=>log.push({at:now,what});
 const timers=new Map<number,{fn:()=>void;ms:number;at:number;repeat:boolean}>();
 const timer=(repeat:boolean)=>(fn:()=>void,ms:number)=>{timers.set(++id,{fn,ms:Math.max(1,ms),at:now+Math.max(1,ms),repeat});return id;};
 const clear=(n:number)=>timers.delete(n);
 const voice={prefs:{on:voiceOn},status:'ok',voiceName:null,setPrefs(){},test:()=>true,fresh(){},
  busy:()=>now<busyUntil,stop(){if(now<busyUntil)add('말 끊기');busyUntil=0;},
  say(text:string){if(!voiceOn)return false;add(`말:${text}`);busyUntil=now+text.length*msPerChar;return true;}};
 // 화면 하나만 돌리면 되므로 React의 훅 가운데 쓰는 것만 흉내 낸다.
 const cells:unknown[]=[],memo:{deps?:unknown[];value:unknown}[]=[],effects:{deps?:unknown[];cleanup?:unknown}[]=[];
 let cursor=0,dirty=true,queue:(()=>void)[]=[],root:unknown;
 const same=(a?:unknown[],b?:unknown[])=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
 const memoize=(fn:()=>unknown,deps:unknown[])=>{const i=cursor++;if(!memo[i]||!same(memo[i].deps,deps))memo[i]={deps,value:fn()};return memo[i].value;};
 const effect=(fn:()=>unknown,deps?:unknown[])=>{const i=cursor++;if(!effects[i]||!same(effects[i].deps,deps))queue.push(()=>{(effects[i]?.cleanup as (()=>void)|undefined)?.();effects[i]={deps,cleanup:fn()};});};
 const hooks={
  useState:(initial:unknown)=>{const i=cursor++;if(!(i in cells))cells[i]=typeof initial==='function'?(initial as ()=>unknown)():initial;return [cells[i],(n:unknown)=>{const v=typeof n==='function'?(n as (x:unknown)=>unknown)(cells[i]):n;if(!Object.is(v,cells[i])){cells[i]=v;dirty=true;}}];},
  useRef:(initial:unknown)=>{const i=cursor++;return cells[i]??(cells[i]={current:initial});},
  useMemo:memoize,useCallback:(fn:unknown,deps:unknown[])=>memoize(()=>fn,deps),useEffect:effect,useLayoutEffect:effect,useSyncExternalStore:(_:unknown,get:()=>unknown)=>get(),
 };
 const stub=()=>null;
 const events={addEventListener(){},removeEventListener(){}};
 const win={...events,scrollTo(){},matchMedia:()=>({matches:false}),setInterval:timer(true),setTimeout:timer(false),clearInterval:clear,clearTimeout:clear,confirm:()=>true};
 const FakeDate=class extends Date{constructor(...a:[])
  {super(...(a.length?a:[now] as unknown as []));}static now(){return now;}};
 const cache=new Map<string,Record<string,unknown>>();
 const main=resolve(import.meta.dirname,'..',file);
 const load=(path:string):Record<string,unknown>=>{
  const hit=cache.get(path);if(hit)return hit;
  const exports:Record<string,unknown>={};cache.set(path,exports);
  const require=(n:string):unknown=>{
   if(n==='react')return {...hooks,default:hooks};
   if(n==='react/jsx-runtime'){const jsx=(type:unknown,p:Record<string,unknown>)=>({type,props:p});return {jsx,jsxs:jsx,Fragment:'fragment'};}
   if(n==='react-router-dom')return {Link:'a',useSearchParams:()=>[new URLSearchParams()],useNavigate:()=>stub};
   if(n==='lucide-react')return new Proxy({},{get:()=>stub});
   if(n.endsWith('.css'))return {};
   if(n.endsWith('/useTvVoice'))return {useTvVoice:()=>voice,useBgmHold:(on:boolean)=>{musicHeld=on;}};
   if(n.endsWith('/soundEffects'))return new Proxy({},{get:(_,k)=>()=>{if(String(k).startsWith('sfx'))add(String(k));}});
   if(n.endsWith('/ActivityPauseContext'))return {useActivityPause:()=>false};
   if(n.endsWith('/useModalDialog'))return {useModalDialog:()=>({current:null})};
   if(n.endsWith('/useStepFocus'))return {useStepFocus:stub};
   if(n.endsWith('/useWakeLock'))return {useWakeLock:stub};
   if(n.endsWith('/storageSync'))return {useStorageWatch:stub};
   if(n.startsWith('.')){
    const base=resolve(dirname(path),n.replace(/\.js$/,'')),found=['.ts','.tsx'].map(x=>base+x).find(existsSync);
    assert(found,`${path}: ${n}`);
    // 다른 화면 조각은 소리와 상관없으므로 그리지 않는다.
    if(found.endsWith('.tsx'))return new Proxy({},{get:()=>stub});
    return load(found);
   }
   return nodeRequire(n);
  };
  const js=ts.transpileModule(readFileSync(path,'utf8').replaceAll('import.meta.env','({})'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText+(path===main?`\nexports[${JSON.stringify(name)}]??=${name};`:'');
  vm.runInNewContext(js,{exports,require,console,Date:FakeDate,Math,URLSearchParams,crypto:globalThis.crypto,performance:{now:()=>now},document:{...events,hidden:false},window:win,setInterval:win.setInterval,setTimeout:win.setTimeout,clearInterval:clear,clearTimeout:clear},{filename:path});
  return exports;
 };
 // 밖으로 내보내지 않는 조각(MoveTimer 등)도 이름으로 꺼내 돌린다.
 const screen=load(main)[name] as (p:unknown)=>unknown;
 const flush=()=>{for(let n=0;dirty;n++){assert(n<40,'render loop');dirty=false;cursor=0;queue=[];root=screen(props);for(const run of queue)run();}};
 const walk=(n:unknown):Node[]=>n===null||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(walk):typeof (n as Node).props?.children==='function'?walk((n as {props:{children:Fn}}).props.children({onComplete:stub} as never)):[n as Node,...walk((n as Node).props?.children)];
 const text=(n:unknown):string=>n===null||n===undefined||typeof n==='boolean'?'':Array.isArray(n)?n.map(text).join(''):typeof n==='object'?text((n as Node).props?.children):String(n);
 flush();
 return {
  log,
  /** 앞서 적은 것은 지우고, 다음에 난 것만 돌려준다. */ take:()=>log.splice(0).map(l=>l.what),
  run(ms:number){const end=now+ms;for(;;){const due=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!due)break;now=due[1].at;if(due[1].repeat)due[1].at+=due[1].ms;else timers.delete(due[0]);due[1].fn();flush();}now=end;},
  click(pick:string|RegExp){const b=walk(root).find(n=>n.type==='button'&&(typeof pick==='string'?pick in n.props:pick.test(text(n))));assert(b,`단추 ${pick}`);assert(!b.props.disabled,`${pick} 꺼짐`);(b.props.onClick as Fn)();flush();},
  flush,musicHeld:()=>musicHeld,text:()=>text(root),nodes:()=>walk(root),
 };
}
const lowPlay=(id:string,opts?:Parameters<typeof stage>[3])=>stage('src/presentation/components/low/LowPlay.tsx','LowPlay',{play:LOW_PLAY_BY_ID.get(id),enqueueAction:()=>{}},opts);
/** 같은 순간(150ms 안)에 난 소리·말 묶음. */
const moments=(log:{at:number;what:string}[])=>log.reduce<{at:number;what:string}[][]>((all,l)=>{const last=all.at(-1);if(last&&l.at-last[0].at<150)last.push(l);else all.push([l]);return all;},[]);

// ── 읽어 주는 말 ──────────────────────────────

/** 문장마다 앞 두 글자가 같은 낱말이 두 문장에 되풀이되는지(제목을 외치고 같은 말을 또 하는지) 본다. */
function repeated(line:string){
 const parts=line.split(/(?<=[.!?])\s+/).map(p=>new Set(p.replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(w=>w.length>1).map(w=>w.slice(0,2))));
 return parts.slice(1).flatMap((p,i)=>[...p].filter(w=>parts.slice(0,i+1).some(q=>q.has(w))));
}
test('저학년 말: 큰 글씨를 외치고 같은 말로 다시 설명하지 않는다(서서·앉아서 모두)',()=>{
 // 뜻이 있어서 되풀이하는 말만 예외로 둔다.
 const meant=new Set(['팔을','다섯','팔은','앉고','서고','숙이','펴고']);
 for(const p of LOW_PLAYS)for(const s of p.steps)for(const seated of [false,true]){
  const line=seated?spokenStep(seatedText(s.cue),seatedText(s.say)):spokenStep(s.cue,s.say);
  assert.deepEqual(repeated(line).filter(w=>!meant.has(w)),[],`${p.id}${seated?' 앉아서':''}: ${line}`);
  assert(line.length<=32,`${p.id}: 길다 ${line}`);
  assert.doesNotMatch(line,/[:·]|요! .+요!|기! /,`${p.id}: ${line}`);
  if(seated)assert.doesNotMatch(line,/걸어|뛰|일어서|(^| )서요/,`${p.id}: ${line}`);
 }
});
test('저학년 말: 선생님이 말하듯 한 번에 잇는다',()=>{
 assert.equal(spokenStep('느리게! 거북이','거북이처럼 아주 천천히 걸어요.'),'느리게! 거북이처럼 아주 천천히 걸어요.');
 assert.equal(spokenStep('곰 걸음','곰처럼 쿵쿵 걸어요.'),'곰 걸음으로 쿵쿵 걸어요.');
 assert.equal(spokenStep('곰 걸음','곰처럼 쿵쿵 발을 굴러요.'),'곰처럼 쿵쿵 발을 굴러요.');
 assert.equal(spokenStep('게가 돼요','게처럼 옆으로 걸어요.'),'게가 돼요. 옆으로 걸어요.');
 assert.equal(spokenStep('홍학','한 발을 살짝 들고 서요.'),'홍학처럼 한 발을 살짝 들고 서요.');
 assert.equal(spokenStep('소방차를 타요','운전대를 잡고 돌려요.'),'소방차를 타요. 운전대를 잡고 돌려요.');
 // 따로 쓴 말은 모두 지금 놀이에 있는 단계여야 한다(놀이 글을 고치면 여기서 걸린다).
 const live=new Set(LOW_PLAYS.flatMap(p=>p.steps.flatMap(s=>[`${s.cue}|${s.say}`,`${seatedText(s.cue)}|${seatedText(s.say)}`])));
 for(const k of SPOKEN_KEYS)assert(live.has(k),`쓰지 않는 말: ${k}`);
});

test('저학년 말: 무엇을 하는지 빠뜨리지 않고, 뜻이 어긋나는 말을 쓰지 않는다',()=>{
 const line=(id:string,cue:string,seated=false)=>{const s=LOW_PLAY_BY_ID.get(id)!.steps.find(x=>x.cue===cue)!;assert(s,`${id} ${cue}`);return seated?spokenStep(seatedText(s.cue),seatedText(s.say)):spokenStep(s.cue,s.say);};
 const all=LOW_PLAYS.flatMap(p=>p.steps.flatMap(s=>[spokenStep(s.cue,s.say),spokenStep(seatedText(s.cue),seatedText(s.say)),seatedText(s.cue),seatedText(s.say)]));
 for(const l of all){
  assert.doesNotMatch(l,/붕붕해요|살랑살랑해요|네모를 해요|손끝을 .*만나요|머리만큼/,l);
  // '발을 굴러요'(쿵쿵)와 '조용히'는 함께 쓰지 않는다.
  if(/살금살금|조용히|소리 없이/.test(l))assert.doesNotMatch(l,/굴러요/,l);
 }
 // 따옴표는 읽히지 않으므로 '글자'라고 말해 준다.
 for(const l of all.filter(x=>/^[^.]+\. .*‘[이아어우]’/.test(x)))assert.match(l,/글자 ‘/,l);
 assert.equal(line('low-learn-letter','곧게 서요',true),'곧게 앉아 글자 ‘이’를 만들어요.');
 assert.equal(line('low-ball-basket','함께 주워요',true),'모두 멈춰요. 떨어진 것을 함께 봐요.');
 assert.match(line('low-learn-clock','아홉 시'),/한 팔은 위, 반대쪽 팔은 옆으로!/);
 assert.match(line('low-learn-side','양쪽으로 흔들'),/^몸을 /);
 assert.doesNotMatch(line('low-street-gate','줄지어 지나가요',true)+line('low-season-sports','그물 지나기',true),/지나가/);
 for(const p of LOW_PLAYS)for(const s of p.steps)if(lowWatchSeconds(s)){const said=spokenStep(seatedText(s.cue),seatedText(s.say));if(said.replace(/[^\p{L}\p{N}]/gu,'').length>18)assert.equal(lowWatchSeconds(s,said),LOW_WATCH_SECONDS+1,said);}
 // 화면도 앉아서 읽는 말의 길이로 기다린다.
 assert.match(readFileSync(resolve(import.meta.dirname,'../src/presentation/components/low/LowPlay.tsx'),'utf8'),/lowWatchSeconds\(step,spoken\)/);
});

// ── 1~2학년 놀이 화면 ──────────────────────────────

test('저학년 놀이: "같이 해요!"는 처음 한 번, 그다음 차례는 손뼉 한 번이고 한 순간에 하나만 난다',()=>{
 const play=LOW_PLAY_BY_ID.get('low-animal-freeze')!,w=lowPlay(play.id);
 w.click('data-low-start');w.run(200_000);
 const all=w.log.map(l=>l.what),freezes=play.steps.filter(isFreezeStep).length;
 assert.equal(all.filter(x=>x===`말:${VOICE_LINES.together}`).length,1);
 assert.equal(all.filter(x=>x==='sfxChange').length,play.steps.length-freezes-1);
 assert.equal(all.filter(x=>x==='sfxSurprise').length,freezes);
 assert(!all.includes('sfxPop'),'동작이 끝났다는 소리를 다음 말과 겹쳐 내지 않는다');
 for(const m of moments(w.log)){
  const sounds=m.filter(x=>!x.what.startsWith('말'));
  assert(sounds.length<=1,JSON.stringify(m));
  // 소리와 말이 함께 나는 것은 시작 단추, '얼음!', 끝의 축하뿐이고 언제나 소리가 먼저다.
  if(m.length>1)assert.match(m[0].what,/^sfx(Tap|Surprise|Cheer)$/,JSON.stringify(m));
 }
 // 먼저 보는 말은 끊기지 않는다: 손뼉은 앞말이 끝난 뒤에 난다.
 assert(!all.includes('말 끊기'));
 w.log.forEach((l,i)=>{const line=w.log[i-1];if(l.what==='sfxChange')assert(l.at>=line.at+(line.what.length-2)*100,`${line.what} → 손뼉`);});
});
test('저학년 놀이: 말이 느려도 5초 넘게는 기다리지 않는다',()=>{
 const w=lowPlay('low-animal-parade',{msPerChar:2000});
 w.click('data-low-start');w.run(9_000);assert(!w.take().includes(`말:${VOICE_LINES.together}`));
 w.run(1_500);assert.deepEqual(w.take(),[`말:${VOICE_LINES.together}`]);
});
test('저학년 놀이: 음성을 끄면 바뀔 때마다 짧은 소리 하나로 알린다',()=>{
 const play=LOW_PLAY_BY_ID.get('low-animal-parade')!,w=lowPlay(play.id,{voiceOn:false});
 w.click('data-low-start');w.run(300_000);const all=w.take();
 assert.equal(all.filter(x=>x==='sfxChange').length,play.steps.length);
 assert.equal(all.filter(x=>x==='sfxPop').length,play.steps.length-1);
 assert.equal(all.at(-1),'sfxCheer');assert(!all.some(x=>x.startsWith('말')));
});
test('저학년 놀이: 반 넘게 했을 때만 칭찬하고, 질문은 앞말이 끝난 뒤 따로 읽는다',()=>{
 const play=LOW_PLAY_BY_ID.get('low-animal-parade')!;
 const done=lowPlay(play.id);done.click('data-low-start');done.run(300_000);
 assert.deepEqual(done.take().slice(-3),['sfxCheer',`말:${VOICE_LINES.great}`,`말:${play.question}`]);assert.match(done.text(),/참 잘했어요!/);
 const skipped=lowPlay(play.id);skipped.click('data-low-start');for(let i=0;i<play.steps.length*2;i++)skipped.click('data-low-next');
 skipped.take();assert.doesNotMatch(skipped.text(),/잘했어요/);skipped.run(10_000);assert.deepEqual(skipped.take(),[`말:${play.question}`]);
 const last=lowPlay(play.id);last.click('data-low-start');for(let i=0;i<play.steps.length*2;i++)last.click('data-low-next');
 assert.equal(last.take().at(-1),'말:여기까지 해요.');assert(!last.log.some(l=>l.what==='sfxCheer'||l.what==='sfxFanfare'));
});
test('저학년 놀이: 마음 가라앉히기는 처음부터 끝까지 축하 소리·호루라기·손뼉이 없다',()=>{
 for(const p of LOW_PLAYS.filter(x=>x.calm)){
  const w=lowPlay(p.id);w.click('data-low-start');w.run(300_000);const all=w.take();
  assert.deepEqual([...new Set(all.filter(x=>x.startsWith('sfx')))].sort(),['sfxPop','sfxTap'],p.id);
  assert.deepEqual(all.slice(-2),[`말:${VOICE_LINES.great}`,`말:${p.question}`],p.id);
 }
});
test('저학년 놀이: 멈추면 말이 끊기고, 이어 하면 지금 할 것을 다시 알려 준다. 다시 보기도 다시 읽는다',()=>{
 const w=lowPlay('low-animal-parade');w.click('data-low-start');
 const first=w.take().at(-1);w.run(500);w.click('data-low-pause');assert.deepEqual(w.take(),['말 끊기']);w.run(20_000);assert.deepEqual(w.take(),[]);
 w.click('data-low-pause');assert.deepEqual(w.take(),[first]);w.run(2_000);
 w.click(/다시 보기/);assert.equal(w.take().at(-1),first);
 w.click('data-low-next');w.take();w.click('data-low-next');w.run(3000);w.click('data-low-next');assert.equal(w.take().at(-1),'sfxChange');
 w.click('data-low-pause');w.click('data-low-pause');assert.deepEqual(w.take(),['sfxChange'],'따라 하던 중이면 손뼉으로 다시 시작한다');
});

// ── 혼자 하는 5분 코스 ──────────────────────────────

const timer=(moves:unknown,breath:boolean,opts?:Parameters<typeof stage>[3])=>stage('src/presentation/SoloToday.tsx','MoveTimer',{moves,breath,next:'다음',onDone:()=>{}},opts);
test('혼자 코스: 동작 이름이 아니라 어떻게 하는지를 읽는다',()=>{
 for(const m of [...SOLO_WARMUP,SOLO_COOLDOWN]){assert.notEqual(moveSpeech(m),m.name);assert.match(moveSpeech(m),/요\.$/);assert.doesNotMatch(moveSpeech(m),/기[!.]/);}
 assert.match(moveSpeech(SOLO_WARMUP[0]),/제자리에서 걸어요/);assert.match(moveSpeech(SOLO_WARMUP[2]),/무릎을 살짝 굽혔다/);
});
test('혼자 코스: 짧은 호루라기로 시작하고, 바뀔 때는 말만, 끝은 긴 호루라기. 멈추면 말도 멈춘다',()=>{
 const [a,b,c]=SOLO_WARMUP.map(moveSpeech),w=timer(SOLO_WARMUP,false);
 w.click('data-solo-start');assert.deepEqual(w.take(),['sfxGo',`말:${a}`]);
 w.run(1000);w.click('data-solo-pause');assert.deepEqual(w.take(),['말 끊기']);w.run(60_000);assert.deepEqual(w.take(),[]);
 w.click('data-solo-resume');assert.deepEqual(w.take(),['sfxGo',`말:${a}`]);
 w.run(20_000);assert.deepEqual(w.take(),[`말:이번에는 ${b}`]);w.run(20_000);assert.deepEqual(w.take(),[`말:이번에는 ${c}`]);
 w.run(20_500);const end=w.take();assert.equal(end[0],'sfxStop');assert.equal(end.length,2);assert.match(end[1],/준비운동 끝/);assert.doesNotMatch(end[1],/잘했/);
 const quiet=timer(SOLO_WARMUP,false,{voiceOn:false});quiet.click('data-solo-start');quiet.run(62_000);
 assert.deepEqual(quiet.take(),['sfxGo','sfxChange','sfxChange','sfxStop']);
});
test('혼자 코스: 숨 고르기는 호루라기 없이 말로만 한다',()=>{
 const w=timer([SOLO_COOLDOWN],true);w.click('data-solo-start');w.run(31_000);
 const all=w.take();assert.equal(all.length,2);assert(all.every(x=>x.startsWith('말:')),all.join());
 const quiet=timer([SOLO_COOLDOWN],true,{voiceOn:false});quiet.click('data-solo-start');quiet.run(31_000);assert.deepEqual(quiet.take(),['sfxPop','sfxPop']);
});

// ── 카운트다운·타이머·지도 ──────────────────────────────

test('3초 준비: 똑, 똑, 똑, 그리고 시작 호루라기 한 번',()=>{
 let started=0;const make=()=>stage('src/presentation/components/common/ReadyCountdownOverlay.tsx','ReadyCountdownOverlay',{onComplete:()=>{started++;}});
 const w=make();w.run(3100);w.click(/건너뛰기/);w.run(2000);assert.deepEqual(w.take(),['sfxCountdown','sfxCountdown','sfxCountdown','sfxGo']);assert.equal(started,1);
 const skip=make();skip.take();skip.click(/건너뛰기/);assert.deepEqual(skip.take(),['sfxGo']);assert.equal(started,2);
});
test('쉬는 도구의 끝은 부드러운 소리, 몸으로 하는 도구의 끝은 긴 호루라기. 성공 소리는 해낸 때에만',()=>{
 const cool=stage('src/presentation/components/CooldownTimerModal.tsx','CooldownTimerModal',{isOpen:true,onClose(){}});
 cool.click(/맥박 느끼기/);cool.click(/15초 측정 시작/);cool.run(16_000);assert.deepEqual(cool.take(),['sfxTap','sfxPop']);
 const stretch=(did:boolean)=>{
  const w=stage('src/presentation/components/minigames/StretchTimer.tsx','StretchTimer',{groupId:'g',enqueueAction(){}});
  w.click(/스트레칭 시작/);w.run(1_000);w.click(/잠깐 쉬기/);assert.equal(w.musicHeld(),true,'쉬는 동안 놀이 음악도 쉰다');w.click(/이어서 하기/);assert.equal(w.musicHeld(),false);
  w.run(8_000);assert.deepEqual(w.take(),['sfxTap','sfxPop']);
  for(let i=0;i<3;i++){
   if(i){w.click(/스트레칭 시작/);w.click(/수행 확인/);}
   if(did){const box=w.nodes().filter(n=>n.type==='input').at(-1)!;(box.props.onChange as Fn)({target:{checked:true}} as never);w.flush();}
   w.click(did?/참여 확인하고/:/쉬었어요/);
  }
  return w.take().at(-1);
 };
 assert.equal(stretch(true),'sfxSuccess');assert.equal(stretch(false),'sfxPop','쉬었으면 성공 소리를 내지 않는다');
 const feel=stage('src/presentation/components/minigames/EmotionThermometer.tsx','EmotionThermometer',{});
 feel.click(/15초 신체 표현 시작/);feel.run(16_000);assert.deepEqual(feel.take(),['sfxGo','sfxStop']);
});
test('종목 경기: 시작·멈춤·끝이 서로 다른 신호이고, 마지막 3초는 한 번씩만 센다',()=>{
 const w=stage('src/presentation/SportsClassroom.tsx','ScoreMatch',{event:{timers:[10],values:[1]},teams:2,scores:[0,0],setScores(){}});
 w.click(/^시작$/);w.run(7_500);assert.deepEqual(w.take(),['sfxGo','sfxTimerTick']);
 w.click(/^멈춤$/);w.run(3_000);w.click(/^시작$/);assert.deepEqual(w.take(),['sfxStop','sfxGo'],'이어 할 때 호루라기와 초읽기가 겹치지 않는다');
 w.run(4_000);assert.deepEqual(w.take(),['sfxTimerTick','sfxTimerTick','sfxStop']);
});
test('원정 지도·룰렛·로봇 연구소: 도장은 성공, 섬 도착은 박수, 뽑기와 블록 누르기는 점수 소리가 아니다',()=>{
 const read=(f:string)=>readFileSync(resolve(import.meta.dirname,'../src/presentation',f),'utf8');
 assert.match(read('ClassJourney.tsx'),/justArrived\)sfxCheer\(\);else sfxSuccess\(\);/);
 assert.match(read('components/WarmupRoulette.tsx'),/hapticHeavy\(\);\s*sfxPop\(\);/);assert.doesNotMatch(read('components/WarmupRoulette.tsx'),/sfxSuccess/);
 assert.match(read('components/minigames/PartnerRobotLab.tsx'),/const addMove = \(move: MoveId\) => \{\s*sfxTap\(\);/);
});
