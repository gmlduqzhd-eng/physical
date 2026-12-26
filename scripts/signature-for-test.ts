import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import * as signatureGames from '../src/domain/signatureGames';
import * as funRemote from '../src/application/funRemote';
import type {FunRemoteSnapshot} from '../src/application/funCommandBus';
import type {FunState} from '../src/domain/funLoop';
import {signalCaptain} from '../src/domain/signature/sig-signal-captain';

// 대표 게임의 진짜 화면(SignaturePlay·FunRemotePage)을 가짜 React와 시계로 그려 본다. r180-sig, r180-sig-2가 함께 쓴다.
type Any=any; // 가짜 React라 모양을 정하지 않는다.
const {defineSignatureGame,getSignatureGame}=signatureGames;
const SRC=resolve(import.meta.dirname,'../src'),compiled=new Map<string,string>();
const hoist=(src:string)=>{const imports:string[]=[];const body=src.replace(/^import [^;]*;/gm,m=>{imports.push(m);return '';});return `${imports.join('\n')}\n${body}`;};
const js=(file:string)=>{let out=compiled.get(file);if(out===undefined){out=ts.transpileModule(hoist(readFileSync(file,'utf8')).replaceAll('import.meta.env','({})'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;compiled.set(file,out);}return out;};
const find=(from:string,n:string)=>['.ts','.tsx','/index.ts'].map(x=>resolve(dirname(from),n.replace(/\.js$/,''))+x).find(existsSync);
const plain=(file:string)=>/\/src\/(domain|data)\//.test(file)||/(inGameMusic|voiceLines|speechAnnouncer|stickFigureJoints|remoteSendLock|remoteLabels)\.ts$/.test(file);
const blanks=/\/(supabase|DisplayButtons|TvVoiceToggle|MascotBadge|LessonMainMore|ClassFeedbackSlot|LessonAgainCard)$/;
const faked=/\/(soundEffects|useTvVoice|useModalDialog|ActivityPauseContext|useWakeLock|displayPrefs|dockLayout|useTvModeExit|RemoteLink|StickFigure|bgmHold|funRemote|signatureGames)$/;
const rules=new Map<string,Any>();
const scan=async(file:string,seen=new Set<string>())=>{if(seen.has(file))return;seen.add(file);for(const [,n] of readFileSync(file,'utf8').matchAll(/from ['"](\.[^'"]+)['"]/g)){if(n.endsWith('.css')||blanks.test(n)||faked.test(n))continue;const at=find(file,n);if(!at)continue;if(plain(at)){if(!rules.has(at))rules.set(at,await import(at));}else await scan(at,seen);}};
for(const f of ['components/minigames/signature/SignaturePlay','FunRemotePage'])await scan(`${SRC}/presentation/${f}.tsx`);
/** 점수판이 없는 놀이(다음에 만들 '깜짝 얼음'의 모양). */
export const NONE=defineSignatureGame({...signalCaptain,id:'sig-test-none',name:'시험 놀이',scoreboard:'none',scoringHint:'',handsUp:{ask:'🙋 끝까지 안 움직인 사람, 손!',say:'끝까지 안 움직인 사람, 손!'}});
const games={...signatureGames,getSignatureGame:(id:string|undefined)=>id===NONE.id?NONE:getSignatureGame(id)};

type Setup={solo?:boolean;pupil?:boolean;page?:'remote';seed?:number;storage?:Map<string,string>};
export function app(gameId:string,o:Setup={}){
 const env={now:Date.UTC(2026,10,3,1),said:[] as string[],sounds:[] as string[],bus:null as Any,sent:[] as FunRemoteSnapshot[],records:[] as Any[],phone:null as Any,exits:0},store=o.storage??new Map<string,string>();
 const bag=(m:Map<string,string>)=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}});
 const localStorage=bag(new Map()),sessionStorage=bag(store);
 const timers=new Map<number,{at:number;ms:number;repeat:boolean;fn:Any}>(),cells=new Map<string,Any[]>(),loaded=new Map<string,Any>(),heard=new Map<string,Set<Any>>();
 let next=0,here:Any[]=[],cursor=0,dirty=true,effects:Any[]=[],seen=new Set<string>(),tree:Any[]=[],randoms=0;
 const same=(a:Any,b:Any)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
 const cell=(init:()=>Any)=>{const c=here,i=cursor++;if(!(i in c))c[i]=init();return [c,i] as const;};
 const useEffect=(fn:Any,deps?:Any[])=>{const [c,i]=cell(()=>({})),slot=c[i];if(slot.deps&&same(slot.deps,deps))return;slot.deps=deps;effects.push(()=>{slot.off?.();slot.off=fn();});};
 const memo=(fn:Any,deps:Any[])=>{const [c,i]=cell(()=>({})),slot=c[i];if(!('value' in slot)||!same(slot.deps,deps)){slot.value=fn();slot.deps=deps;}return slot.value;};
 const React={useEffect,useLayoutEffect:useEffect,useMemo:memo,useCallback:(fn:Any,deps:Any[])=>memo(()=>fn,deps),useId:()=>'id',Suspense:'fragment',
  useState:(init:Any)=>{const [c,i]=cell(()=>typeof init==='function'?init():init);return [c[i],(n:Any)=>{const v=typeof n==='function'?n(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useReducer:(red:Any,init:Any)=>{const [c,i]=cell(()=>init);return [c[i],(a:Any)=>{const v=red(c[i],a);if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useRef:(current:Any)=>{const [c,i]=cell(()=>({current}));return c[i];},
  useSyncExternalStore:(sub:Any,get:Any)=>{const [c,i]=cell(()=>null);if(!c[i])c[i]={off:sub(()=>{dirty=true;})};return get();}};
 const jsx=(type:Any,props:Any,key?:Any)=>({type,props,key}),none=()=>null,blank:Any=new Proxy({},{get:()=>none});
 const timer=(repeat:boolean)=>(fn:Any,ms:number)=>{timers.set(++next,{at:env.now+Math.max(1,ms),ms:Math.max(1,ms),repeat,fn});return next;},clear=(n:number)=>void timers.delete(n);
 const listen={addEventListener:(t:string,f:Any)=>{heard.set(t,(heard.get(t)??new Set()).add(f));},removeEventListener:(t:string,f:Any)=>{heard.get(t)?.delete(f);}},clock={setInterval:timer(true),setTimeout:timer(false),clearInterval:clear,clearTimeout:clear};
 const location={pathname:`/play/${gameId}`,search:'',hash:''},params=new URLSearchParams(`room=ABC234&tv=${'A'.repeat(43)}`);
 const window:Any={localStorage,sessionStorage,scrollTo(){},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),location,...clock,...listen,dispatchEvent(){}},document={activeElement:null,body:{},hidden:false,visibilityState:'visible',documentElement:{dataset:{}},querySelector:none,getElementById:none,addEventListener(){},removeEventListener(){}};
 const node=(props:Any)=>({focus(){},closest:none,querySelector:none,contains:()=>false,getBoundingClientRect:()=>({height:0,width:0}),style:{setProperty(){},removeProperty(){}},open:!!props.open,removeAttribute(){}});
 const voice={prefs:{on:true},status:'ok',busy:()=>false,say:(t:string)=>{env.said.push(t);return true;},stop(){},fresh(){}};
 const fake:Record<string,Any>={signatureGames:games,
  soundEffects:new Proxy({},{get:(_,name:string)=>name==='msUntilSignalEnds'?()=>0:(...a:unknown[])=>{if(name.startsWith('sfx'))env.sounds.push([name,...a].join(':'));}}),
  useTvVoice:{useTvVoice:()=>voice,useBgmHold(){},tvAnnouncer:()=>({prefs:()=>voice.prefs,status:()=>'ok'})},useModalDialog:{useModalDialog:()=>({current:null})},
  ActivityPauseContext:{useActivityPause:()=>false,ActivityPauseBoundary:'fragment',pauseNotice:()=>({})},useWakeLock:{useWakeLock(){}},displayPrefs:{useDisplayPrefs:()=>({tvMode:false}),getDisplayPrefs:()=>({tvMode:false}),setTvMode(){}},
  dockLayout:{funDockHost:()=>({}),useDockInsets(){},useInertBehindStage(){}},useTvModeExit:{useTvModeExit(){}},bgmHold:{holdBgm(){}},
  // 그림은 어떤 자세인지만 본다.
  StickFigure:{StickFigure:(p:Any)=>({type:'i',props:{'data-pose':p.pose,'data-seated':!!p.seated}})},
  // 휴대폰 리모컨: TV가 보내는 상태를 모두 모으고, 휴대폰에서 온 명령이 들어오는 통로를 잡아 둔다.
  RemoteLink:{RemoteLink:(p:Any)=>{if(env.bus!==p.bus){env.bus=p.bus;p.bus.attach({connect:()=>()=>{},publishState:(s:FunRemoteSnapshot)=>{env.sent.push(s);}});}return null;}},
  funRemote:{...funRemote,openRemoteChannel:()=>({}),loadPhoneKeys:()=>({then:(f:Any)=>{f({fp:'A'.repeat(43)});return {catch(){}};}}),createRemoteSender:(_:Any,opts:Any)=>{env.phone=opts;return {code:'',access:'asking',send:()=>1,bye(){},close(){}};}},
 };
 const math=Object.create(Math,{random:{value:()=>((o.seed??1)*7919+(randoms++)*104729)%1e6/1e6}});
 const load=(file:string):Any=>{
  if(loaded.has(file))return loaded.get(file);const exports:Any={};loaded.set(file,exports);
  const require=(n:string):Any=>{
   if(n==='react')return React;if(n==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};if(n==='react-dom')return {createPortal:(x:Any)=>x};
   if(n==='react-router-dom')return {Link:'a',Navigate:none,useNavigate:()=>none,useLocation:()=>location,useParams:()=>({}),useSearchParams:()=>[params,none]};
   if(n.endsWith('.css'))return {};if(!n.startsWith('.')||blanks.test(n))return blank;if(faked.test(n))return fake[n.split('/').at(-1)!];
   const to=find(file,n);if(!to)throw Error(`${file}: ${n}`);return rules.get(to)??load(to);
  };
  vm.runInNewContext(js(file),{exports,require,console,URL,URLSearchParams,Math:math,crypto:{randomUUID:()=>`uuid-${++next}`},performance:{now:()=>env.now},localStorage,sessionStorage,window,document,location,navigator:{},Element:class{},HTMLElement:class{},Event,CustomEvent,ResizeObserver:class{observe(){}disconnect(){}},...clock,Date:class extends Date{constructor(...a:Any[]){super(...(a.length?a:[env.now]) as [Any]);}static now(){return env.now;}}},{filename:file});
  return exports;
 };
 const expand=(n:Any,key:string):Any[]=>{
  if(n===null||n===undefined||typeof n==='boolean')return [];if(typeof n!=='object')return [String(n)];
  if(Array.isArray(n))return n.flatMap((x,i)=>expand(x,`${key}.${x?.key??i}`));
  const {type,props}=n;if(type==='fragment')return expand(props.children,key);
  if(typeof type==='function'){const id=`${key}/${type.name}:${n.key??''}`;seen.add(id);if(!cells.has(id))cells.set(id,[]);here=cells.get(id)!;cursor=0;return expand(type(props),id);}
  if(props.ref)props.ref.current??=node(props);
  return [{tag:type,props,kids:expand(props.children,`${key}/${type}`)}];
 };
 const root=()=>o.page==='remote'?jsx(load(`${SRC}/presentation/FunRemotePage.tsx`).FunRemotePage,{}):jsx(load(`${SRC}/presentation/components/minigames/signature/SignaturePlay.tsx`).SignaturePlay,{gameId,solo:o.solo,pupil:o.pupil,enqueueAction:(a:Any)=>void env.records.push(a.payload.details),onExit:()=>{env.exits++;}});
 const text=(n:Any):string=>typeof n==='string'?n:n.kids.map(text).join(''),walk=(list:Any[]):Any[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
 const flush=()=>{for(let n=0;dirty;n++){assert(n<60,'끝없이 다시 그린다');dirty=false;effects=[];seen=new Set();tree=expand(root(),'root');for(const [id,c] of [...cells])if(!seen.has(id)){cells.delete(id);for(const x of c)x?.off?.();}for(const e of effects)e();}};
 const cls=(n:Any)=>String(n.props.className??'').split(' '),all=()=>{flush();return walk(tree);},at=(where?:string)=>where?all().filter(n=>cls(n).includes(where)):(flush(),tree);
 const label=(n:Any)=>(n.props['aria-label']??text(n)).replace(/\s+/g,' ').trim();
 /** 화면에 실제로 실리는 것 전부: 태그·속성(data·aria·style 포함)·글. 함수와 ref만 뺀다. */
 const html=(n:Any):string=>typeof n==='string'?n:`<${n.tag}${Object.entries(n.props).filter(([k,v])=>k!=='children'&&k!=='ref'&&typeof v!=='function'&&v!==undefined&&v!==false).map(([k,v])=>` ${k}=${JSON.stringify(v)}`).sort().join('')}>${n.kids.map(html).join('')}</${n.tag}>`;
 const run=(ms:number)=>{const until=env.now+ms;flush();for(;;){const due=[...timers].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;const [n,t]=due;env.now=Math.max(env.now,t.at);if(t.repeat)t.at=env.now+t.ms;else timers.delete(n);t.fn();flush();}env.now=until;};
 const press=(q:RegExp)=>{const list=all().filter(n=>n.tag==='button'&&q.test(label(n)));assert.equal(list.length,1,`단추 ${q}: ${list.length}개`);assert(!list[0].props.disabled,`막힌 단추 ${q}`);list[0].props.onClick({});flush();};
 const saved=()=>JSON.parse(store.get(`fun-session:${gameId}`)??'null');
 return {env,at,all,label,press,wait:run,store,html:(where?:string)=>at(where).map(html).join('\n'),text:(where?:string)=>at(where).map(text).join(' '),has:(where:string)=>at(where).length>0,
  titles:()=>[...all().filter(n=>n.tag==='h2').map(label)],
  buttons:()=>all().filter(n=>n.tag==='button').map(label),phase:()=>all().find(n=>cls(n).includes('fun-arena'))?.props['data-phase'],state:()=>saved()?.state as FunState,session:saved,
  check:(q:RegExp,on=true)=>{const l=all().filter(n=>n.tag==='label'&&q.test(text(n)));assert.equal(l.length,1);walk(l).find(n=>n.tag==='input').props.onChange({target:{checked:on}});flush();},
  key:(key:string,shiftKey=false)=>{for(const f of [...heard.get('keydown')??[]])f({key,shiftKey,preventDefault(){},target:null});flush();},
  remote:(cmd:Any)=>{env.bus.dispatch(cmd,'remote');flush();},
  /** 화면이 쓰는 그 모듈(누른 때처럼 앱에 하나뿐인 값을 볼 때). */ module:(file:string)=>load(`${SRC}/${file}.ts`),
  stepNext:()=>all().filter(n=>'data-step-next' in n.props&&n.props['data-step-next']!==undefined),
  show:(snap:FunRemoteSnapshot)=>{flush();env.phone.onStatus('connected');env.phone.onAccess('approved');env.phone.onState(funRemote.parseSnapshot(snap));flush();}};
}
export type App=ReturnType<typeof app>;
export const toMain=(a:App)=>{a.press(/^▶ 시작/);if(a.phase()==='demo')a.press(/연습 판 시작/);assert.equal(a.phase(),'tutorial');a.press(getSignatureGame(a.env.sent.at(-1)?.gameId)?.warmupOnly?/놀이 시작/:/본게임 시작/);assert.equal(a.phase(),'play');};
export const toResult=(a:App,each?:()=>void)=>{for(let i=0;i<4000&&a.phase()!=='result';i++){a.wait(250);each?.();}assert.equal(a.phase(),'result');a.wait(300);};
