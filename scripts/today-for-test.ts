// '오늘 수업' 화면을 진짜 화면 파일로 그려 보는 틀(r176-today-first, r177-today, r180-low-2가 함께 쓴다).
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import type {TodayRun,TodaySettings} from '../src/domain/todayLesson';

const MIN=60_000;
/** 검사에서 쓰는 수업 시작 시각. */
export const T0=new Date(2026,10,23,10,0).getTime();
export const at=(m:number)=>T0+m*MIN;
const SETTINGS_KEY='physical_today_settings_v1',RUN_KEY='physical_today_run_v1';

// ── 진짜 화면 파일을 가짜 저장소·시계·주소 위에서 그린다(r175-time과 같은 방법. 설정 저장과 주소 바꾸기도 진짜처럼 한다) ──
// 주소를 바꾸면 화면에는 한 박자 늦게 보인다: 앱의 라우터가 그렇다(저장소가 바뀐 것은 예전 주소로 먼저 그린다). 그 사이에 주소를 또 고치면 넘어가던 주소를 덮어쓴다.

export type Fn=(...a:unknown[])=>unknown;
type Node={type:unknown;props:Record<string,unknown>};
export type Drawn={tag:string;props:Record<string,unknown>;kids:(Drawn|string)[]};
export type Bag=ReturnType<typeof bag>;
export const bag=(m=new Map<string,string>())=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}});
const domain=new Map<string,unknown>(),compiled=new Map<string,string>();
const compile=(file:string)=>{if(!compiled.has(file))compiled.set(file,ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText);return compiled.get(file)!;};
export const textIn=(n:Drawn|string):string=>typeof n==='string'?n:n.kids.map(textIn).join('');
export const walk=(list:(Drawn|string)[]):Drawn[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
/** 누름 한 번. detail은 이어 누른 몇 번째인지(두 번 누름의 둘째는 2, 키보드는 0), pointerType은 무엇으로 눌렀는지. */
export const tap=(pointerType='mouse',detail=1)=>({detail,nativeEvent:{pointerType}});
/** 화면 파일과 저장소는 새로 읽어 돌리고, 순수 함수는 그대로 쓴다. 여기서 보지 않는 조각은 빈칸으로 둔다. saved: 이 기기에 저장해 둔 것(다시 열 때 넘겨준다). */
export async function app(path='/today',{run=null,now=T0,cls='a',saved=bag()}:{run?:TodayRun|null;now?:number;cls?:string;saved?:Bag}={}){
 for(const f of ['todayLesson','todayMains','lowPlays','todaySport','classProgress','lessonMapMoment','classRoster','weekPlan','classScreen','layoutDiagrams','lineChunks','classTwist'])if(!domain.has(f))domain.set(f,await import(`../src/domain/${f}`));
 if(!domain.has('twists'))domain.set('twists',await import('../src/domain/signature/twists'));
 const env={now,cls,/** 뒤로 가기 목록. 맨 끝이 지금 주소다. */stack:[path],plays:[] as {id:string;at:number;play?:string}[],votes:[] as {id:string;at:number;vote:string;play?:string}[],reasons:[] as unknown[],/** 반이 여럿일 때 두 번째 반. */ also:[] as {id:string;name:string}[],saveFailed:false,activity:null as Record<string,unknown>|null,/** 끝까지 한 1~2학년 놀이 횟수(lowRounds). */low:{rounds:0,done:[] as number[],recorded:false},loaded:new Set<string>(),scrolled:0,focused:'',/** 화면이 바뀌었다고 알린 횟수. */changed:0},sessionStorage=bag();
 if(run)sessionStorage.setItem(RUN_KEY,JSON.stringify(run));
 const cells=new Map<string,unknown[]>();
 let seen=new Set<string>(),here:unknown[]=[],cursor=0,dirty=false,effects:Fn[]=[],tree:(Drawn|string)[]=[],view='',/** 화면이 알고 있는 주소. */seenPath=path;
 const frames:Fn[]=[];
 const cell=(init:()=>unknown)=>{const c=here,i=cursor++;if(!(i in c))c[i]=init();return [c,i] as const;};
 const same=(a:unknown,b:unknown)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
 const React={
  useState:(init:unknown)=>{const [c,i]=cell(()=>typeof init==='function'?(init as Fn)():init);return [c[i],(n:unknown)=>{const v=typeof n==='function'?(n as Fn)(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useRef:(current:unknown)=>{const [c,i]=cell(()=>({current}));return c[i];},useMemo:(fn:Fn)=>fn(),useCallback:(fn:Fn)=>fn,
  useSyncExternalStore:(sub:Fn,get:Fn)=>{const [c,i]=cell(()=>null);if(!c[i])c[i]=sub(()=>{dirty=true;});return get();},
  useEffect:(fn:Fn,deps?:unknown[])=>{const [c,i]=cell(()=>({}));const slot=c[i] as {deps?:unknown[];off?:unknown};if(slot.deps&&same(slot.deps,deps))return;slot.deps=deps;effects.push(()=>{if(typeof slot.off==='function')slot.off();slot.off=fn();});},
 };
 const jsx=(type:unknown,props:Record<string,unknown>,key?:unknown)=>({type,props,key}),blank=new Proxy({},{get:()=>()=>null}),modules=new Map<string,Record<string,unknown>>();
 const here_=()=>env.stack.at(-1)!,go=(to:string,how?:{replace?:boolean})=>{if(how?.replace)env.stack.pop();env.stack.push(to);};
 /** 진짜 useSearchParams처럼, 돌려준 값과 함수는 그린 때의 주소를 기억한다. */
 const useSearchParams=()=>{const [at,search='']=seenPath.split('?');return [new URLSearchParams(search),(next:unknown,how?:{replace?:boolean})=>{const q=String(typeof next==='function'?(next as Fn)(new URLSearchParams(search)):new URLSearchParams(next as Record<string,string>));go(at+(q?`?${q}`:''),how);}];};
 const listen={addEventListener(){},removeEventListener(){}},document={visibilityState:'visible',body:{},querySelector:()=>({focus(){}}),...listen,
  /** 그려진 것만 찾아지고, 초점은 받을 수 있는 것만 받는다. */ getElementById:(id:string)=>{const n=walk(tree).find(x=>x.props.id===id);return n?{focus(){if('tabIndex' in n.props||n.tag==='button'||n.tag==='a')env.focused=id;}}:null;}};
 const progress=()=>({version:2,plays:env.plays,votes:env.votes,reasons:env.reasons});
 const window={async scrollTo(){env.scrolled++;},requestAnimationFrame:(fn:Fn)=>frames.push(fn),setTimeout:()=>0,clearTimeout(){},...listen,localStorage:saved,sessionStorage};
 const real=/\/(TodayLesson|LowExtraPlay|LayoutDiagram|KeepTogether|WeekPlanPage|TodayLessonBar|TeacherQuickGuide|LessonTimeFix|ClassFeedbackSlot|SaveFailed|lessonNext|pressGuard|UndoNotice|todayLessonStore|todayLessonUndo|todayLessonRestart|todayLessonPrefs|browserStorage|TwistPicker|classTwistStore|storageSync)$/;
 const load=(file:string):Record<string,unknown>=>{
  if(modules.has(file))return modules.get(file)!;
  const exports:Record<string,unknown>={};modules.set(file,exports);
  const require=(n:string):unknown=>{env.loaded.add(n.split('/').at(-1)!);return n==='react'?React:n==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:n==='react-dom'?{createPortal:(x:unknown)=>x}
   :n==='react-router-dom'?{Link:'a',useNavigate:()=>go,useLocation:()=>({pathname:seenPath.split('?')[0],search:seenPath.includes('?')?`?${seenPath.split('?')[1]}`:''}),useSearchParams}
   :n.endsWith('/classRosterStore')?{currentClassId:()=>env.cls,useClassRoster:()=>({classes:[{id:env.cls,name:'우리 반'},...env.also],current:env.cls})}
   :n.endsWith('/classProgressStore')?{readProgress:progress,useClassProgress:progress,progressSaveFailed:()=>env.saveFailed,retryProgress(){},holdPlayId(){},releasePlayId(){},newPlayId:()=>'new',
     recordVote:(id:string,vote:string,when:number,play?:string)=>{const p=(domain.get('classProgress') as {setVote:Fn}).setVote(progress(),id,vote,when,play) as {votes:typeof env.votes;reasons:unknown[]};env.votes=p.votes;env.reasons=p.reasons??[];dirty=true;},recordReasons:(id:string,play:string,reasons:unknown,note?:string)=>{env.reasons=((domain.get('classProgress') as {setReasons:Fn}).setReasons(progress(),id,play,reasons,note,env.now) as {reasons?:unknown[]}).reasons??[];dirty=true;},
     recordPlay:(id:string,when:number,play?:string)=>{env.plays=[...env.plays,{id,at:when,play}];dirty=true;}}
   :n.endsWith('/doublePress')?{screenChanged:()=>void env.changed++}:n.endsWith('/useNow')?{useNow:()=>env.now}:n.endsWith('/lowRounds')?{loadLowRounds:()=>env.low,saveLowRounds:(_id:string,_from:number,v:typeof env.low)=>{env.low=v;}}:n.endsWith('/useModalDialog')?{useModalDialog:()=>({current:null})}
   :n.endsWith('/FlowShell')?{FlowShell:'main'}:n.endsWith('/todayLessonActivity')?{useLessonActivity:()=>env.activity,getLessonActivity:()=>env.activity,setLessonConfirming(){}}
   :n.includes('/domain/')?domain.get(n.split('/').at(-1)!)??blank:real.test(n)?load(['.ts','.tsx'].map(x=>resolve(dirname(file),n)+x).find(existsSync)!):n.endsWith('.css')?{}:blank;};
  vm.runInNewContext(compile(file),{exports,require,URLSearchParams,performance:{now:()=>env.now},sessionStorage,localStorage:saved,document,window,Date:class extends Date{static now(){return env.now;}}},{filename:file});
  return exports;
 };
 const get=(name:string)=>load(resolve(import.meta.dirname,`../src/presentation/${name}.tsx`))[name.split('/').at(-1)!] as Fn;
 const expand=(n:unknown,key:string):(Drawn|string)[]=>{
  if(n===null||n===undefined||typeof n==='boolean')return [];
  if(typeof n!=='object')return [String(n)];
  if(Array.isArray(n))return n.flatMap((x,i)=>expand(x,`${key}.${(x as {key?:unknown})?.key??i}`));
  const {type,props}=n as Node;
  if(type==='fragment')return expand(props.children,key);
  if(typeof type==='function'){const id=`${key}/${type.name}:${String((n as {key?:unknown}).key??'')}`;seen.add(id);if(!cells.has(id))cells.set(id,[]);here=cells.get(id)!;cursor=0;return expand((type as Fn)(props),id);}
  return [{tag:String(type),props,kids:expand(props.children,`${key}/${String(type)}`)}];
 };
 const leave=(id:string)=>{for(const c of cells.get(id)!){const off=(c as {off?:unknown}|null)?.off;if(typeof off==='function')off();}cells.delete(id);};
 const show=(name='TodayLesson')=>{
  if(name!==view){for(const id of [...cells.keys()])leave(id);view=name;}
  // 저장소나 화면 값이 바뀌었으면 화면이 알던 주소로 먼저 그리고, 주소는 그다음에 따라간다. 오늘 수업을 떠났으면 그 화면은 사라진다.
  for(let n=0;!n||dirty||seenPath!==here_();n++){
   assert.ok(n<30,'끝없이 다시 그린다');if(!dirty)seenPath=here_();dirty=false;effects=[];seen=new Set();
   tree=name==='TodayLesson'&&seenPath.split('?')[0]!=='/today'?[]:expand(jsx(get(name),{}),name);for(const id of [...cells.keys()])if(!seen.has(id))leave(id);for(const e of effects)e();
  }
  for(const f of frames.splice(0))f();
  const all=walk(tree),one=(attr:string)=>{const list=all.filter(n=>attr in n.props);assert.ok(list.length<2,`${attr} 여러 개`);return list[0];};
  return {all,text:tree.map(textIn).join(' '),buttons:all.filter(n=>n.tag==='button'),links:all.filter(n=>n.tag==='a'),one,has:(attr:string)=>all.some(n=>attr in n.props),h1:all.filter(n=>n.tag==='h1').map(textIn).join('|'),
   /** 고른 학년·장소·시간. */ picked:all.filter(n=>n.tag==='button'&&n.props['aria-pressed']===true).map(textIn),big:all.filter(n=>n.tag==='button'&&String(n.props.className).includes('today-big')).map(textIn)};
 };
 const press=(q:RegExp|string,event:unknown=tap(),from=(s:ReturnType<typeof show>)=>s.buttons)=>{const list=from(show(view||'TodayLesson')).filter(n=>typeof q==='string'?q in n.props:q.test(textIn(n)));assert.equal(list.length,1,`누를 것 ${q}: ${list.length}`);assert.ok(!list[0].props.disabled);const n=list[0];(n.props.onClick as Fn|undefined)?.(event);if(n.tag==='a')go(String(n.props.to),{replace:n.props.replace===true});return show(view);};
 return {env,saved,/** 이 탭에만 두는 저장소. */session:sessionStorage,show,click:(q:RegExp|string,event?:unknown)=>press(q,event),follow:(q:RegExp|string)=>press(q,tap(),s=>s.links),path:here_,
  /** '본게임 직접 고르기'에서 하나를 고른다. */ choose:(value:string)=>{const list=show(view||'TodayLesson').all.filter(n=>n.tag==='select');assert.equal(list.length,1);(list[0].props.onChange as Fn)({target:{value}});return show(view);},
  prefs:()=>load(resolve(import.meta.dirname,'../src/application/todayLessonPrefs.ts')) as {loadTodaySettings:()=>TodaySettings},
  run:()=>{const raw=sessionStorage.getItem(RUN_KEY);return raw?JSON.parse(raw) as TodayRun:null;},settings:()=>{const raw=saved.getItem(SETTINGS_KEY);return raw?JSON.parse(raw) as TodaySettings:null;}};
}
