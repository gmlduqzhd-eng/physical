// 활동 화면 하나를 가짜 시계·가짜 소리 위에서 진짜로 돌려 보는 틀(sound-low-solo, r180-low-2가 함께 쓴다).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

export type Fn=(...args:never[])=>unknown;
export type Node={type:unknown;props:Record<string,unknown>};
const nodeRequire=createRequire(import.meta.url);

/** 화면 하나를 가짜 시계·가짜 소리로 돌린다. log에는 소리(이름)와 말('말:…')이 난 차례대로 쌓인다. */
export function stage(file:string,name:string,props:Record<string,unknown>,{voiceOn=true,msPerChar=100,session,start=1_000_000}:{voiceOn?:boolean;msPerChar?:number;/** 화면을 연 시각. */start?:number;/** 이 탭의 저장소. 넘겨주면 새로고침(같은 저장소로 다시 열기)을 흉내 낼 수 있다. */session?:Map<string,string>}={}){
 let now=start,id=0,busyUntil=0,musicHeld=false;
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
 const win={...events,scrollTo(){},matchMedia:()=>({matches:false}),setInterval:timer(true),setTimeout:timer(false),clearInterval:clear,clearTimeout:clear,confirm:()=>true,...(session?{location:{pathname:'/play/활동',search:''}}:{})};
 const bag=session&&{getItem:(k:string)=>session.get(k)??null,setItem:(k:string,v:string)=>void session.set(k,v),removeItem:(k:string)=>void session.delete(k)};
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
  vm.runInNewContext(js,{exports,require,console,...(bag?{sessionStorage:bag}:{}),Date:FakeDate,Math,URLSearchParams,crypto:globalThis.crypto,performance:{now:()=>now},document:{...events,hidden:false},window:win,setInterval:win.setInterval,setTimeout:win.setTimeout,clearInterval:clear,clearTimeout:clear},{filename:path});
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
  flush,now:()=>now,musicHeld:()=>musicHeld,text:()=>text(root),nodes:()=>walk(root),
 };
}
