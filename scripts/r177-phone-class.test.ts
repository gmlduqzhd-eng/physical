/**
 * 수업 중 화면 단순하게(2단계): 선생님이 화면 하나로 진행하는 준비물 없는 놀이·스트레칭·날씨 탐험대·씨앗의 성장.
 * 규칙은 한 번만 보이고, '▶ 시작'을 누를 때까지 기다리고, 끝까지 하면 묻지 않고 한 번 기록한다.
 * 화면을 가짜 시계 위에서 실제로 그리고 눌러 본다. 혼자 하기(/solo)와 학생 폰(?room=&group=)은 전과 같아야 한다.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {PHONE_PLAYS} from '../src/domain/phonePlayCatalog.js';
import {CLASS_MIN_MOVED_MS,classOutcomeResult,classRunOutcome} from '../src/domain/phoneClassMode.js';
import {VOICE_LINES} from '../src/application/voiceLines.js';
import {normalizeGameResultDetails} from '../src/domain/gameResultDetails.js';
import {WARMUP_IDS,COOLDOWN_IDS} from '../src/domain/todayLesson.js';
import {STRETCH_POSES} from '../src/domain/stretchPoses.js';
import {startPicture} from '../src/domain/startPictures.js';
import {LESSON_EXPRESSIONS} from '../src/presentation/components/minigames/common/teacherRun.js';

type Any=any;
type Drawn={tag:string;props:Record<string,Any>;kids:(Drawn|string)[];up?:Drawn};
const ROOT=resolve(import.meta.dirname,'..'),nodeRequire=createRequire(import.meta.url),compiled=new Map<string,string>();
const compile=(file:string)=>{if(!compiled.has(file))compiled.set(file,ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText);return compiled.get(file)!;};
const MINI=`${ROOT}/src/presentation/components/minigames`;
const TEACHER='/play/',SOLO='/solo/play/',PUPIL='?guided=1&room=1234&group=2';
const textIn=(n:Drawn|string):string=>typeof n==='string'?n:n.kids.map(textIn).join('');

interface Options {/** 주소. 선생님 화면인지 혼자 하기·학생 폰인지는 주소로 정해진다. */ path:string;/** 화면을 한 번도 누르지 않아 브라우저가 말을 막는지. */ blocked?:boolean;voice?:boolean;/** 이 탭에 남은 것(새로고침). */ saved?:Map<string,string>}
/** 파일·이름·속성을 주면 화면을 띄운다. 화면 조각은 진짜 파일을 쓰고, 소리·음성·브라우저만 가짜다. */
function open(file:string,name:string,props:(load:(f:string)=>Any)=>Record<string,Any>,{path,blocked=false,voice=true,saved=new Map()}:Options){
 let now=1e12+(saved.size?6e5:0),seq=0,here:unknown[]=[],cursor=0,dirty=true,queue:(()=>void)[]=[],busyUntil=0;
 const log:string[]=[],timers=new Map<number,{fn:Any;ms:number;at:number;repeat:boolean}>(),listeners=new Map<string,Set<Any>>(),cells=new Map<string,unknown[]>();
 const active={hasBeenActive:!blocked};
 const cell=(init:()=>unknown):[unknown[],number]=>{const c=here,i=cursor++;if(!(i in c))c[i]=init();return [c,i];};
 const same=(a:Any,b:Any)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
 const memo=(fn:Any,deps:Any)=>{const [c,i]=cell(()=>({}));const slot=c[i] as Any;if(!('value' in slot)||!same(slot.deps,deps)){slot.value=fn();slot.deps=deps;}return slot.value;};
 const React:Any={
  useState:(init:Any)=>{const [c,i]=cell(()=>typeof init==='function'?init():init);return [c[i],(n:Any)=>{const v=typeof n==='function'?n(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useRef:(current:Any)=>{const [c,i]=cell(()=>({current}));return c[i];},
  useMemo:memo,useCallback:(fn:Any,deps:Any)=>memo(()=>fn,deps),
  useSyncExternalStore:(sub:Any,get:Any)=>{const [c,i]=cell(()=>null);if(!c[i])c[i]=sub(()=>{dirty=true;});return get();},
  useEffect:(fn:Any,deps?:Any)=>{const [c,i]=cell(()=>({}));const slot=c[i] as Any;if(slot.deps&&same(slot.deps,deps))return;slot.deps=deps;queue.push(()=>{slot.off?.();const off=fn();slot.off=typeof off==='function'?off:undefined;});},
  createContext:(value:Any)=>({value}),useContext:(c:Any)=>c.value,useId:()=>'id',
 };React.useLayoutEffect=React.useEffect;
 const jsx=(type:Any,p:Any,key:Any)=>({type,props:p??{},key}),stub=(label:string)=>()=>jsx('button',{children:label},undefined);
 const timer=(fn:Any,ms:number,repeat:boolean)=>{const id=++seq,step=Math.max(1,ms||0);timers.set(id,{fn,ms:step,at:now+step,repeat});return id;},drop=(id:number)=>timers.delete(id);
 const events={addEventListener:(n:string,fn:Any,o?:Any)=>{const set=listeners.get(n)??new Set();set.add(fn);listeners.set(n,set);if(o?.once)once.add(fn);},removeEventListener:(n:string,fn:Any)=>listeners.get(n)?.delete(fn)},once=new Set<Any>(),fire=(n:string,e:Any)=>{for(const fn of [...listeners.get(n)??[]]){if(once.has(fn))events.removeEventListener(n,fn);fn(e);}};
 const bag={getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>void saved.set(k,v),removeItem:(k:string)=>void saved.delete(k)};
 const url=new URL(path,'http://localhost'),clock={setInterval:(f:Any,ms:number)=>timer(f,ms,true),clearInterval:drop,setTimeout:(f:Any,ms:number)=>timer(f,ms,false),clearTimeout:drop};
 const window:Any={...events,...clock,scrollTo(){},location:url,sessionStorage:bag,localStorage:bag};
 const document:Any={...events,hidden:false,visibilityState:'visible'};
 const say=(t:string)=>{if(!voice)return false;log.push(`말 ${t}`);busyUntil=now+t.length*120;return true;},stop=()=>{if(now<busyUntil)log.push('말 멈춤');busyUntil=0;},busy=()=>now<busyUntil;
 const tv={prefs:{on:voice,rate:'normal',volume:'normal',talk:'less'},status:'ok',say,stop,busy,fresh(){}},coach={speak:say,stop,enabled:voice,busy};
 const modules=new Map<string,Any>();
 const load=(f:string):Any=>{
  if(modules.has(f))return modules.get(f);const exports={};modules.set(f,exports);
  const require=(n:string):Any=>{
   const last=n.split('/').at(-1)!;
   if(n==='react')return React;if(n==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};if(n==='react-dom')return {createPortal:(x:Any)=>x};
   if(n.endsWith('.css'))return {};if(n==='lucide-react')return new Proxy({},{get:()=>()=>null});
   if(last==='useTvVoice')return {useTvVoice:()=>tv,useBgmHold(){}};if(last==='useVoiceCoach')return {useVoiceCoach:()=>coach};
   if(last==='soundEffects')return new Proxy({},{get:(_,k)=>k==='fxAudible'?()=>true:()=>{if(String(k).startsWith('sfx'))log.push(String(k));}});
   if(last==='ActivityPauseContext')return {useActivityPause:()=>false};if(last==='ThemeContext')return {useTheme:()=>({isDark:false,toggleTheme(){}})};
   if(last==='useWakeLock')return {useWakeLock(){}};if(last==='useStepFocus')return {useStepFocus(){},canSpeak:()=>true};if(last==='useFitSignal')return {useFitSignal(){}};
   if(last==='useModalDialog')return {useModalDialog:()=>({current:null})};
   if(last==='DisplayButtons')return {TvModeButton:stub('TV 모드')};if(last==='TvVoiceToggle')return {TvVoiceToggle:stub('음성 안내')};
   if(last==='ActivityNote')return {ActivityNoteView:({id}:Any)=>jsx('aside',{'data-note':id,children:'지난번 메모'},undefined)};
   if(['MoveFigure','PhonePlayIcon','YouTubeExpressionPlayer','ExpressionSoundPlayer','ExpressionPoseCards'].includes(last))return new Proxy({},{get:()=>()=>null});
   if(n.startsWith('.')){const base=resolve(dirname(f),n.replace(/\.js$/,'')),hit=[base+'.ts',base+'.tsx'].find(existsSync);assert(hit,`${f} → ${n}`);return load(hit);}
   return nodeRequire(n);
  };
  vm.runInNewContext(compile(f),{exports,require,console,performance:{now:()=>now},navigator:{onLine:true,userActivation:active},document,window,...clock,sessionStorage:bag,localStorage:bag,URL,URLSearchParams,queueMicrotask:(fn:Any)=>fn(),crypto:{randomUUID:()=>`id-${++seq}`},Date:class extends Date{constructor(...a:Any[]){super(...(a.length?a:[now]) as [number]);}static now(){return now;}}},{filename:f});
  return exports;
 };
 const seen=new Set<string>();
 const expand=(n:Any,key:string):(Drawn|string)[]=>{
  if(n===null||n===undefined||typeof n==='boolean')return [];if(typeof n!=='object')return [String(n)];
  if(Array.isArray(n))return n.flatMap((x,i)=>expand(x,`${key}.${x?.key??i}`));
  if(n.type==='fragment')return expand(n.props.children,key);
  if(typeof n.type==='function'){
   const id=`${key}/${n.type.name}:${String(n.key??'')}`,before=queue;seen.add(id);if(!cells.has(id))cells.set(id,[]);here=cells.get(id)!;cursor=0;queue=[];
   // 안쪽 조각의 효과가 바깥보다 먼저 돈다(React와 같은 순서).
   const node=n.type(n.props),mine=queue;queue=before;const kids=expand(node,id);queue.push(...mine);return kids;
  }
  return [{tag:String(n.type),props:n.props,kids:expand(n.props.children,`${key}/${String(n.type)}`)}];
 };
 const leave=(id:string)=>{for(const c of cells.get(id)!)(c as Any)?.off?.();cells.delete(id);};
 const Screen=load(`${MINI}/${file}`)[name],given=props(f=>load(`${ROOT}/src/${f}`));let tree:(Drawn|string)[]=[];
 const draw=()=>{for(let n=0;dirty;n++){assert(n<60,'끝없이 다시 그려요');dirty=false;queue=[];seen.clear();tree=expand(jsx(Screen,given,undefined),name);const todo=queue;for(const id of [...cells.keys()])if(!seen.has(id))leave(id);for(const e of todo)e();}};
 const all=():Drawn[]=>{draw();const walk=(list:(Drawn|string)[],up?:Drawn):Drawn[]=>list.flatMap(n=>typeof n==='string'?[]:[Object.assign(n,{up}),...walk(n.kids,n)]);return walk(tree);};
 /** 접힌 칸 안에 있는지. 칸을 여는 줄(summary)은 접혀 있어도 보인다. */
 const folded=(n:Drawn):boolean=>{for(let c:Drawn=n,p=n.up;p;c=p,p=p.up)if(p.tag==='details'&&!p.props.open&&c.tag!=='summary')return true;return false;};
 const has=(n:Drawn,cls:string)=>String(n.props.className??'').split(' ').includes(cls);
 const buttons=()=>all().filter(n=>n.tag==='button');
 const press=(n:Drawn)=>{assert(!n.props.disabled,`꺼진 단추: ${textIn(n)}`);active.hasBeenActive=true;const e={target:{closest:(q:string)=>q.split(',').some(s=>has(n,s.trim().slice(1)))?n:null},currentTarget:n,preventDefault(){}};n.props.onClick?.(e);fire('click',e);dirty=true;draw();};
 draw();
 return {log,saved,all,buttons,has,folded,
  text:()=>{all();return tree.map(textIn).join(' ');},
  /** 접지 않고 보이는 글. */ shown:()=>{const cut=(n:Drawn|string):string=>typeof n==='string'?n:n.tag==='details'&&!n.props.open?n.kids.filter(k=>typeof k!=='string'&&k.tag==='summary').map(textIn).join(' '):n.kids.some(k=>typeof k!=='string'&&k.props.className==='keep-together')?textIn(n)/* 줄바꿈만 막는 조각은 한 글이다 */:n.kids.map(cut).join(' ');all();return tree.map(cut).join(' ');},
  /** 접지 않고 보이는, 누를 수 있는 것의 이름. */ controls:()=>all().filter(n=>['button','summary','select','input'].includes(n.tag)&&!folded(n)).map(n=>textIn(n)||n.tag),
  filled:()=>buttons().filter(n=>has(n,'pp-primary')&&!folded(n)).map(textIn),
  fold:(label:string)=>{const s=all().find(n=>n.tag==='summary'&&textIn(n)===label);assert(s?.up,`접은 칸 ${label}`);return s.up;},
  click:(q:RegExp)=>{const list=buttons().filter(n=>q.test(textIn(n)));assert.equal(list.length,1,`단추 ${q}: ${buttons().map(textIn).join(' | ')}`);press(list[0]);},
  /** 단추가 아닌 곳을 누른다. */ tap:()=>{active.hasBeenActive=true;fire('click',{target:{closest:()=>null}});dirty=true;draw();},
  set:(label:RegExp,value:Any)=>{const n=all().find(x=>x.tag==='label'&&label.test(textIn(x)));assert(n,`${label}`);const field=all().find(x=>['input','select'].includes(x.tag)&&(()=>{for(let p=x.up;p;p=p.up)if(p===n)return true;return false;})())!;field.props.onChange({target:{value,checked:value}});draw();},
  key:(k:string)=>{fire('keydown',{key:k,defaultPrevented:false,preventDefault(){}});draw();},
  phase:()=>all().find(n=>'data-phase' in n.props)?.props['data-phase'] as string,
  report:()=>load(`${ROOT}/src/presentation/components/todayLessonActivity.ts`).getLessonActivity() as Any,
  act:(fn:()=>void)=>{fn();draw();},
  run(sec:number){const end=now+sec*1000;for(;;){const next=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!next)break;const [id,t]=next;now=t.at;if(t.repeat)t.at+=t.ms;else timers.delete(id);t.fn();draw();}now=end;draw();},
  close(){for(const id of [...cells.keys()])leave(id);},
 };
}
type Screen=ReturnType<typeof open>;
interface Sent {payload:{amount:number;details:Any}}
/** 준비물 없는 놀이 하나를 연다. 나간 횟수와 보낸 기록을 함께 준다. */
function phone(id:string,options:Partial<Options>&{mode?:'teacher'|'solo'|'pupil'}={},props:Any={}){
 const {mode='teacher',...rest}=options,sent:Sent[]=[],out={left:0};
 const path=mode==='solo'?`${SOLO}phone-play-${id}`:`${TEACHER}phone-play-${id}${mode==='pupil'?PUPIL:''}`;
 const w=open('common/PhonePlay.tsx','PhonePlay',load=>({play:load('domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get(`phone-play-${id}`),groupId:'g',solo:mode==='solo',enqueueAction:(a:Sent)=>sent.push(a),onExit:()=>{out.left++;},...props}),{path,...rest});
 return {...w,sent,out};
}
const until=(w:Screen,done:()=>boolean,limit=900)=>{let n=0;while(!done()){assert(n++<limit,`끝나지 않아요: ${w.phase()}`);w.run(.5);}};
/** 줄 하나가 화면에 몇 번 나오는지. */
const times=(all:string,part:string)=>all.split(part).length-1;
const lessonPhones=[...WARMUP_IDS,...COOLDOWN_IDS].filter(id=>id.startsWith('phone-play-')).map(id=>id.slice(-3));

// ── 첫 화면: 규칙 화면 ───────────────────────────────

test('선생님이 놀이를 열면 바로 규칙 화면이고, 저절로 시작하지 않고 ▶ 시작을 기다린다',()=>{
 for(const p of PHONE_PLAYS){
  const id=p.id.slice(-3),w=phone(id),shown=w.shown();
  assert.equal(w.phase(),'rules',id);assert.match(shown,/이렇게 놀아요/);
  for(const line of p.rule3)assert.equal(times(shown,line),1,`${id}: 규칙은 한 번만: ${line}`);
  assert.deepEqual(w.filled(),['▶ 시작'],`${id}: 채운 단추는 하나`);
  assert.deepEqual(w.controls().map(t=>t.replace(/^← /,'')),['활동 목록으로','화면·소리','▶ 시작','더보기'],id);
  assert.doesNotMatch(shown,/초 뒤|초 후|잠시 뒤 시작|저절로/,id);
  assert.equal(w.report()?.phase,'ready');assert.equal(w.report()?.record,undefined,'시작 전에는 기록할 것이 없다');
 }
 const w=phone('066');w.run(600);assert.equal(w.phase(),'rules','10분을 두어도 기다린다');assert.equal(w.sent.length,0);
});

test('예전 첫 화면에 있던 것은 닫힌 더보기 안에 모두 남아 있다',()=>{
 const w=phone('066'),more=w.fold('더보기'),inside=textIn(more);
 assert.equal(more.props.open,undefined,'닫혀 있다');
 for(const part of ['과제마다 움직이는 시간','앉아서 참여하기','도전 방법','시작·전환 소리','신호 전환 속도','함께할 인원','이렇게 준비해요','완료 기준','안전과 역할','짝·모둠이 기기 1대로 하기'])assert(inside.includes(part),part);
 // 반 전체로 시작하면 달라지는 것이 없는 두 가지는 여기 두지 않고, 쓰이는 곳(기기 1대 화면)에 둔다.
 assert.doesNotMatch(inside,/신호 읽어 주기|짧은 동작 카드|짧은 카드/);const one=phone('066');one.click(/기기 1대로 하기/);assert.match(one.text(),/짧은 동작 카드로 보기/);assert.match(one.text(),/신호 읽어 주기/);
 assert(more.kids.length>1);const tools=w.fold('화면·소리');assert.equal(tools.props.open,undefined);
 for(const part of ['TV 모드','음성 안내','어둡게'])assert(textIn(tools).includes(part),part);
 // 고른 것은 그대로 진행에 쓰인다.
 w.set(/과제마다 움직이는 시간/,'30');w.set(/앉아서 참여하기/,true);w.click(/▶ 시작/);until(w,()=>w.phase()==='active');
 until(w,()=>w.sent.length===1);assert.match(JSON.stringify(w.sent[0].payload.details.metrics),/30초/);assert.match(JSON.stringify(w.sent[0].payload.details.metrics),/앉/);
});

test('먼저 정할 것이 있으면 ▶ 시작 바로 위에 한 줄로 있고, 3초를 세는 동안 되풀이하지 않는다',()=>{
 for(const p of PHONE_PLAYS){
  const w=phone(p.id.slice(-3)),all=w.all(),line=all.filter(n=>w.has(n,'pc-decide'));
  // round 181: 자리 그림을 정해 둔 놀이는 혼자 하는 놀이여도 서는 자리 한 줄(그림과 함께)이 있다.
  assert.equal(line.length,p.setup||p.players!=='혼자'||startPicture(p.id)?1:0,p.id);if(!line.length)continue;
  const said=textIn(line[0]);if(p.setup)assert.equal(said,`먼저 정해요 · ${p.setup}`);
  const go=all.findIndex(n=>w.has(n,'pc-go')),at=all.indexOf(line[0]);
  assert(at<go&&!all.slice(at+1,go).some(n=>textIn(n)&&!n.kids.some(k=>typeof k!=='string'&&(k===all[go]))),`${p.id}: 사이에 다른 글이 없다`);
  w.click(/▶ 시작/);assert.equal(w.phase(),'countdown');assert(!w.shown().includes(said),p.id);
 }
});

test('▶ 시작을 누르면 읽던 말이 멈추고 바로 3초를 센 뒤 첫 과제로 간다. 규칙은 다시 나오지 않는다',()=>{
 for(const id of lessonPhones){
  const w=phone(id),p=PHONE_PLAYS.find(x=>x.id===`phone-play-${id}`)!;
  assert.equal(w.log.filter(x=>x.startsWith('말 ')).length,1,`${id}: 규칙을 한 번 읽는다`);
  w.click(/▶ 시작/);assert.equal(w.phase(),'countdown');assert(w.log.includes('말 멈춤'));assert.equal(w.report()?.phase,'playing');
  assert(!p.rule3.every(line=>w.shown().includes(line)));w.run(3.2);assert.equal(w.phase(),'brief',id);
  assert.equal(w.log.filter(x=>x==='sfxCountdown').length,3);
 }
});

test('브라우저가 말을 막는 화면: 처음 누른 때 읽고, ▶ 시작을 먼저 누르면 읽지 않고 바로 센다',()=>{
 const a=phone('066',{blocked:true});assert.deepEqual(a.log,[],'막힌 동안에는 말하려 하지 않는다');
 a.tap();assert.equal(a.log.filter(x=>x.startsWith('말 ')).length,1);a.tap();assert.equal(a.log.filter(x=>x.startsWith('말 ')).length,1,'한 번만');
 const b=phone('066',{blocked:true});b.click(/▶ 시작/);assert.equal(b.phase(),'countdown');b.run(1);assert.equal(b.log.filter(x=>x.startsWith('말 ')).length,0);
 b.run(2.2);assert.equal(b.phase(),'brief');
});

// ── 하는 동안 ───────────────────────────────────────

test('하는 동안: 신호와 시간, 잠깐 멈추기, 조용한 다음 단추, 그만두기만 보이고 화면·소리는 접혀 있다',()=>{
 for(const id of ['010','066','102','104','105']){
  const w=phone(id);w.click(/▶ 시작/);until(w,()=>w.phase()==='active');
  // 몸짓 전달의 '정답 보기'와 움직임 빙고판의 칸은 놀이에 꼭 필요한 단추라 그대로 있다.
  const shown=w.controls().filter(t=>id!=='105'||/그만두기|화면·소리|과제|멈추기/.test(t));
  assert.deepEqual(shown,['← 그만두기','화면·소리','⏸ 잠깐 멈추기',...(id==='066'?['정답 보기','다 전했어요 · 비교하기']:['다음 과제로'])],id);
  assert.deepEqual(w.filled(),[],`${id}: 다음 과제 단추는 조용하다`);assert.match(w.shown(),/\d+초 남음/);
  assert(!w.controls().some(t=>/TV 모드|음성 안내|어둡게/.test(t)));
  w.click(/잠깐 멈추기/);assert.deepEqual(w.filled(),['이어서 하기']);
 }
 // 막대가 묻는 동안 시간을 멈춘다.
 const w=phone('010');w.click(/▶ 시작/);until(w,()=>w.phase()==='active');const r=w.report();assert.equal(r.phase,'playing');
 w.act(()=>assert.equal(r.hold(),true));const left=/(\d+)초 남음/.exec(w.shown())?.[1];w.run(30);assert.equal(/(\d+)초 남음/.exec(w.shown())?.[1],left);w.act(()=>w.report().release());w.run(3);assert.notEqual(/(\d+)초 남음/.exec(w.shown())?.[1],left);
});

// ── 끝 ──────────────────────────────────────────────

test('세 과제를 끝까지 하면 묻지 않고, 전의 첫 기록 단추와 같은 참여로 한 번 기록한다',()=>{
 for(const id of lessonPhones){
  const w=phone(id);w.click(/▶ 시작/);const phases=new Set<string>();
  until(w,()=>{phases.add(w.report()?.phase);assert.doesNotMatch(w.text(),/어떻게 참여했나요/);assert.notEqual(w.phase(),'record');return w.sent.length>0;});
  w.run(30);assert.equal(w.sent.length,1,id);assert(!phases.has('result'),'기록을 기다리는 단계가 없다');
  const {amount,details}=w.sent[0].payload,same=classOutcomeResult(PHONE_PLAYS.find(p=>p.id===`phone-play-${id}`)!,'all',{taskSeconds:45,seated:false,level:'기본 방법',movedMs:0});
  assert.deepEqual([amount,details.completion,details.participation],[same.amount,'complete','performed'],id);assert.equal(same.details.participation,'performed');
  // 마무리 말은 기록을 받는 화면(GamePlayPage)이 한 번 한다.
  assert(!w.log.some(x=>x===`말 ${VOICE_LINES.look}`||x===`말 ${VOICE_LINES.thanks}`),id);assert.equal(w.log.filter(x=>x==='sfxStop').length,3);
  assert.equal(w.report()?.phase,'recorded');
 }
});

test('움직이지 않고 넘기기만 하면 참여한 것으로 적지 않는다',()=>{
 const w=phone('010');w.click(/▶ 시작/);
 for(let i=0;i<200&&!w.sent.length;i++){const next=w.buttons().find(n=>/바로 시작|다음 과제로|마치기/.test(textIn(n)));if(next)w.click(/바로 시작|다음 과제로|마치기/);w.run(.3);}
 assert.equal(w.sent.length,1);assert.equal(w.sent[0].payload.amount,0);assert.notEqual(w.sent[0].payload.details.participation,'performed');
 assert.equal(classRunOutcome(CLASS_MIN_MOVED_MS),'all');assert.equal(classRunOutcome(CLASS_MIN_MOVED_MS-1),'rest');
 // 저절로 적은 기록은 '교사가 확인했다'고 하지 않고, 저장할 때 다듬어도 글이 잘리지 않는다.
 for(const outcome of ['all','rest'] as const){const r=classOutcomeResult(PHONE_PLAYS[0],outcome,{taskSeconds:45,seated:false,level:'기본 방법',movedMs:9e4,auto:true});assert.doesNotMatch(String(r.details.metrics!['수행 확인']),/교사가/);assert.deepEqual(normalizeGameResultDetails(r.details)?.metrics,r.details.metrics);}
});

test('하는 중에 떠나면 기록하지 않고, 다시 열면 이어서가 먼저 있다',()=>{
 const w=phone('066');w.click(/▶ 시작/);until(w,()=>w.phase()==='active');w.click(/다 전했어요/);until(w,()=>/과제 2\/3/.test(w.text()));w.run(1);w.close();
 assert.equal(w.sent.length,0);assert.equal(w.report(),null);
 const b=phone('066',{saved:w.saved});assert.equal(b.phase(),'rules');assert.match(b.shown(),/이어/);assert.deepEqual(b.filled().filter(t=>/▶ 시작/.test(t)),[],'이어서가 주 단추다');
 assert.deepEqual(b.log,[],'고르기 전에는 읽지 않는다');
 const names=b.controls(),at=names.findIndex(t=>/이어/.test(t));assert(at>=0&&at<names.findIndex(t=>/▶ 시작/.test(t)));
 // 폰에서는 이어서 카드가 위에 있어도 규칙 칸을 줄이지 않는다(가로로 든 폰에서 규칙 세 줄이 눌려 사라졌었다). 스타일(~)이 걸리려면 카드가 규칙 칸 앞에 나란히 있어야 한다.
 const nodes=b.all(),card=nodes.find(n=>b.has(n,'play-resume')),box=nodes.find(n=>b.has(n,'pc-rules'));assert(card&&box);assert.equal(card.up,box.up);assert(nodes.indexOf(card)<nodes.indexOf(box));
 assert.match(readFileSync('src/presentation/components/minigames/common/PhonePlay.css','utf8'),/@media \(max-width:600px\),\(max-height:499px\)\{\.phone-class\[data-teacher\] \.play-resume~\.pc-rules\{flex:1 0 auto;/);
 b.click(/이어/);assert.equal(b.phase(),'countdown','규칙을 다시 보이지 않는다');assert.match(b.text(),/2\/3/);
 // 처음부터를 고르면 규칙 화면 그대로에서 시작을 기다린다.
 const c=phone('066',{saved:w.saved});c.click(/처음부터/);assert.equal(c.phase(),'rules');assert.deepEqual(c.filled(),['▶ 시작']);assert.equal(c.log.filter(x=>x.startsWith('말 ')).length,1);
});

test('거의 다 하고 넘어가면 한 데까지 한 번 기록한다: 반 전체 놀이는 두 과제, 스트레칭은 네 동작, 표현 활동은 절반부터. 그 전에는 남길 것이 없다고 알린다',()=>{
 const clean=(m:Record<string,unknown>|undefined)=>({...m});
 const w=phone('010');w.click(/▶ 시작/);until(w,()=>/과제 2\/3/.test(w.text())&&w.phase()==='active');assert.equal(w.report().phase,'playing');assert.equal(w.report().record,undefined);
 until(w,()=>/과제 3\/3/.test(w.text())&&w.phase()==='active');assert(w.report().record);w.act(()=>w.report().record());assert.equal(w.sent.length,1);
 const d=w.sent[0].payload.details;assert.deepEqual([d.completion,d.participation],['partial','performed']);assert.match(d.metrics['수행 확인'],/두 과제까지/);assert.deepEqual(clean(normalizeGameResultDetails(d)?.metrics),clean(d.metrics));assert.equal([...w.saved.keys()].filter(k=>k.startsWith('play-resume')).length,0,'다음 반에 이어 하기가 나오지 않는다');w.run(60);assert.equal(w.sent.length,1);
 // 단추로 넘기기만 했으면 두 과제를 지나도 남기지 않는다.
 const fast=phone('010');fast.click(/▶ 시작/);for(let i=0;i<200&&!/과제 3\/3/.test(fast.text());i++){if(fast.buttons().some(n=>/바로 시작|다음 과제로/.test(textIn(n))))fast.click(/바로 시작|다음 과제로/);fast.run(.3);}fast.act(()=>fast.report().record?.());assert.equal(fast.sent.length,0);
 const s=stretch('/play/stretch');s.click(/▶ 시작/);until(s,()=>/4\s*\/\s*8/.test(s.text()));assert.equal(s.report().record,undefined);until(s,()=>/5\s*\/\s*8/.test(s.text()));s.act(()=>s.report().record());assert.equal(s.sent.length,1);assert.match(s.sent[0].payload.details.metrics['수행 확인'],/8가지 중 4가지/);
 for(const id of LESSON_EXPRESSIONS){const e=expression(id,`/play/${id}`);e.run(4);assert.equal(e.report().record,undefined);until(e,()=>!!e.report()?.record);assert.equal(e.sent.length,0);e.act(()=>e.report().record());assert.equal(e.sent.length,1);assert.deepEqual([e.sent[0].details.completion,e.sent[0].details.participation],['partial','performed']);assert(e.sent[0].score>=50,id);}
 // 혼자 하기와 학생 폰에는 수업 막대가 없으니 저절로 남기는 일도 없다.
 const solo=stretch('/solo/play/stretch');solo.click(/▶ 시작/);until(solo,()=>/6\s*\/\s*8/.test(solo.text()));assert.equal(solo.report()?.record,undefined);
});

test('그만두기: 규칙 화면에서는 놀이 밖으로 나가고, 하는 중에는 규칙 화면으로 돌아온다',()=>{
 const a=phone('010');a.click(/활동 목록으로/);assert.equal(a.out.left,1);
 const l=phone('010',{},{exitLabel:'오늘 수업으로'});assert(l.controls().includes('← 그만두기'));l.key('Escape');assert.equal(l.out.left,1);
 const b=phone('010');b.click(/▶ 시작/);until(b,()=>b.phase()==='active');b.click(/그만두기/);assert.equal(b.out.left,0);assert.equal(b.phase(),'rules');assert.equal(b.sent.length,0);assert.equal(b.report()?.phase,'ready');
});

// ── 기기 1대 ────────────────────────────────────────

test('넓은 곳이 필요한 놀이는 시작을 누르기 전에 보이는 자리에서 알려 준다',()=>{
 for(const p of PHONE_PLAYS){const shown=phone(p.id.slice(-3)).shown();assert.equal(/앉아서 참여하기”를 켜요/.test(shown),p.space!=='제자리',p.id);}
});
test('기기 1대로 하다가 넘어가면 확인한 과제까지 남긴다. 하나도 확인하지 않았으면 남길 것이 없다고 알린다',()=>{
 const play=(w:ReturnType<typeof phone>)=>{w.click(/활동 시작/);until(w,()=>w.phase()==='record');},tick=(w:ReturnType<typeof phone>)=>w.set(/함께 확인했어요|직접 확인했어요/,true);
 const w=phone('010');w.click(/기기 1대로 하기/);assert.equal(w.report(),null,'방법을 고르는 화면');
 play(w);assert.equal(w.report().phase,'result');assert.equal(w.report().record,undefined,'막대가 묻는다');
 tick(w);assert(w.report().record,'확인 칸을 채웠으면 남길 것이 있다');w.click(/목표 확인 · 다음 과제로/);assert.equal(w.phase(),'plan');assert.equal(w.report().phase,'result');assert.equal(w.sent.length,0);
 play(w);tick(w);w.act(()=>w.report().record());assert.equal(w.sent.length,1);assert.equal(w.sent[0].payload.details.criteria.length,2);assert.equal(w.sent[0].payload.details.completion,'partial');assert.equal(w.sent[0].payload.details.participation,'performed');assert.equal(w.phase(),'done');
 const again=phone('010');again.click(/기기 1대로 하기/);play(again);tick(again);again.click(/목표 확인 · 다음 과제로/);again.act(()=>again.report().record());assert.equal(again.sent[0].payload.details.criteria.length,1,'다음 과제를 시작하기 전에 넘어가도 남는다');
});
test('더보기의 짝·모둠이 기기 1대로 하기는 전과 같은 화면을 열고, 그만두면 규칙 화면으로 돌아온다',()=>{
 for(const id of ['010','066','009']){
  const w=phone(id);w.click(/기기 1대로 하기/);assert.equal(w.phase(),'plan',id);
  // 선생님 화면에는 '신호 읽어 주기'가 하나 더 있다(학생 폰은 첫 화면에서 고른다).
  const seen=w.shown().replace('신호 읽어 주기 (선택)',''),old=phone(id,{mode:'pupil'});old.click(/기기 1대/);const plain=(t:string)=>t.replace(/그만두기|활동 목록으로/g,'').replace(/\s+/g,' ');assert.equal(plain(seen),plain(old.shown()),`${id}: 방법 고르기 화면이 같다`);
  w.click(/^그만두기$/);assert.equal(w.phase(),'rules');assert.equal(w.out.left,0);assert.deepEqual(w.filled(),['▶ 시작']);w.click(/▶ 시작/);assert.equal(w.phase(),'countdown');
 }
});

// ── 혼자 하기와 학생 폰은 전과 같다 ──────────────────

test('혼자 하기와 학생 폰은 첫 화면도 끝의 물음도 전과 같다',()=>{
 for(const mode of ['solo','pupil'] as const){
  const w=phone('010',{mode});assert.equal(w.phase(),'intro',mode);assert(!w.all().some(n=>'data-teacher' in n.props));assert.match(w.shown(),/준비물 없는 신체 놀이/);
 }
 const w=phone('010',{mode:'pupil'});w.click(/▶ 시작/);assert.equal(w.phase(),'rules');w.run(20);assert.notEqual(w.phase(),'rules','규칙 카드가 저절로 넘어간다');
 until(w,()=>w.phase()==='record');assert.equal(w.sent.length,0);assert.equal(w.report()?.phase,'result');assert.match(w.shown(),/어떻게 참여했나요/);assert(w.log.includes(`말 ${VOICE_LINES.look}`));
 w.click(/모두 함께 했어요/);assert.equal(w.sent.length,1);
});

test("'한 번 더'는 규칙 없이 바로 세고, 끝에서도 묻지 않는다",()=>{
 const sent:Sent[]=[],w=open('PhonePlayAgain.tsx','PhonePlayAgain',load=>({play:load('domain/phonePlayCatalog.ts').PHONE_PLAY_BY_ID.get('phone-play-010'),last:{step:1,data:{mode:'class',seated:false,level:'기본 방법',pace:1,sound:true,taskSeconds:30,seed:3,movedMs:50000,bingo:Array(9).fill(false)}},enqueueAction:(a:Sent)=>sent.push(a),onLeave(){}}),{path:'/play/phone-play-010'});
 assert.equal(w.phase(),'countdown');until(w,()=>sent.length===1);assert.equal(sent[0].payload.details.participation,'performed');assert.doesNotMatch(w.text(),/어떻게 참여했나요/);
});

// ── 스트레칭 ────────────────────────────────────────

const stretch=(path:string,props:Any={})=>{const sent:Sent[]=[];return {...open('StretchTimer.tsx','StretchTimer',()=>({groupId:'g',enqueueAction:(a:Sent)=>sent.push(a),...props}),{path}),sent};};
const stretchPhase=(w:Screen)=>w.all().find(n=>'data-stretch' in n.props)?.props['data-stretch'] as string;
test('스트레칭: 선생님 화면은 끝에서 묻지 않고 한 번 기록하고, 건너뛴 동작은 한 것으로 치지 않는다',()=>{
 const w=stretch('/play/stretch');assert.equal(w.report()?.phase,'ready');assert.equal(w.report()?.record,undefined);
 w.click(/▶ 시작/);assert.equal(w.report()?.phase,'playing');until(w,()=>{assert.doesNotMatch(w.text(),/함께 했나요/);assert.notEqual(w.report()?.phase,'result');return w.sent.length>0;});w.run(20);
 assert.equal(w.sent.length,1);assert.deepEqual([w.sent[0].payload.details.completion,w.sent[0].payload.details.participation],['complete','performed']);
 const part=stretch('/play/stretch');part.click(/▶ 시작/);until(part,()=>/2\s*\/\s*8|옆구리 늘리기/.test(part.text())&&stretchPhase(part)==='active');part.click(/잠깐 쉬기/);part.click(/여기까지 하고 마치기/);
 assert.equal(part.sent.length,1);assert.equal(part.sent[0].payload.details.completion,'partial');assert.match(part.sent[0].payload.details.metrics['수행 확인'],/8가지 중 1가지/);
 const none=stretch('/play/stretch');none.click(/▶ 시작/);for(let i=0;i<STRETCH_POSES.length;i++)none.click(/건너뛰/);assert.equal(none.sent.length,1);assert.equal(none.sent[0].payload.amount,0);assert.notEqual(none.sent[0].payload.details.participation,'performed');
 for(const [path,props] of [['/solo/play/stretch',{}],[`/play/stretch${PUPIL}`,{quiet:true}]] as const){const s=stretch(path,props);assert.equal(s.report(),null);s.click(/▶ 시작/);for(let i=0;i<8;i++)s.click(/건너뛰/);assert.equal(s.sent.length,0);assert.equal(stretchPhase(s),'confirm',path);}
});

// ── 날씨 탐험대 · 씨앗의 성장 ─────────────────────────

const expression=(id:string,path:string,saved?:Map<string,string>)=>{const sent:{score:number;details:Any}[]=[];return {...open('expression/ExpressionGameViewer.tsx','ExpressionGameViewer',()=>({gameType:id,prepared:true,onComplete:(score:number,details:Any)=>sent.push({score,details}),onExit(){}}),{path,saved}),sent};};
const STARS=/별점|돌아보기/;
test('날씨 탐험대와 씨앗의 성장: 준비 화면의 규칙을 다시 보이지 않고, 끝에서 묻지 않고 한 번 기록한다',()=>{
 assert.deepEqual([...WARMUP_IDS,...COOLDOWN_IDS].filter(x=>!x.startsWith('phone-play-')&&!x.startsWith('sig-')&&x!=='stretch'),[...LESSON_EXPRESSIONS],'오늘 수업의 준비·정리운동 후보와 같다');
 for(const id of LESSON_EXPRESSIONS){
  const w=expression(id,`/play/${id}`),rules=(x:Screen)=>x.all().filter(n=>w.has(n,'expression-rules3')&&!x.folded(n)).length;
  assert.equal(rules(w),0,`${id}: 준비 화면에서 이미 읽은 규칙`);w.run(4);const r=w.report();assert.equal(r?.phase,'playing');
  w.act(()=>assert.equal(r.hold(),true));const before=w.shown();w.run(40);assert.equal(w.shown(),before,'막대가 묻는 동안 멈춘다');w.act(()=>w.report().release());
  until(w,()=>{assert.doesNotMatch(w.shown(),STARS);return w.sent.length>0;});w.run(30);assert.equal(w.sent.length,1,id);
  assert.deepEqual([w.sent[0].score,w.sent[0].details.completion,w.sent[0].details.participation],[100,'complete','performed']);assert.equal(w.sent[0].details.ratings,undefined);
  assert.deepEqual(normalizeGameResultDetails(w.sent[0].details)?.metrics,{...w.sent[0].details.metrics},'저장할 때 글이 잘리지 않는다');
  assert(w.log.includes('sfxStop')&&!w.log.includes(`말 ${VOICE_LINES.done}`),'기록하자고 말하지 않는다');
  assert.equal([...w.saved.keys()].filter(k=>k.startsWith('play-resume')).length,0);
  // 1초 만에 넘기면 한 것으로 적지 않는다.
  const fast=expression(id,`/play/${id}`);fast.run(4);for(let i=0;i<9&&!fast.sent.length;i++)fast.click(/^다음 단계$|^마치기$/);assert.deepEqual([fast.sent.length,fast.sent[0].score,fast.sent[0].details.participation],[1,0,'observed']);
  // 혼자 하기와 학생 폰은 규칙도 별점도 그대로다.
  for(const path of [`/solo/play/${id}`,`/play/${id}${PUPIL}`]){const s=expression(id,path);assert.equal(rules(s),1);s.run(4);until(s,()=>STARS.test(s.shown())&&!s.sent.length&&/참여한 단계/.test(s.shown()));s.run(5);assert.equal(s.sent.length,0,path);assert(s.log.includes(`말 ${VOICE_LINES.done}`));}
 }
 // 수업의 준비운동이 아닌 표현 활동은 선생님 화면에서도 돌아보기를 그대로 둔다.
 const other=expression('magic_scarf','/play/magic_scarf');other.run(4);until(other,()=>/참여한 단계/.test(other.shown()));assert.equal(other.sent.length,0);assert.equal(other.report()?.phase,'playing');
});
