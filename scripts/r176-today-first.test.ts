// 오늘 수업의 첫 화면(round 176): 처음 화면의 학년 단추로 바로 들어오고, 시작 하나만 크게 두고, 처음 쓰는 기기에서는 준비물 없는 게임부터 보여 준다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {createElement} from 'react';
import vm from 'node:vm';
import ts from 'typescript';
import {renderHtml,textOf} from './render-for-test';
import {NEW_LESSON_PATH,gradeLessonPath} from '../src/domain/todayGrades';
import {isStrayPress,screenChanged,watchDoublePress} from '../src/application/doublePress';
import {todayFrom} from '../src/presentation/todayFrom';
import {mainOf} from '../src/domain/todayMains';
import {CLASSROOM_SPACE,DEFAULT_TODAY,FIELD_SPACE,GYM_SPACE,TODAY_GRADES,TODAY_MINUTES,TODAY_SPACES,TODAY_TEAMS,advanceRun,buildTodayPlan,currentStage,endRun,localDayKey,mainCandidates,parseRun,planGear,plannedLessonPath,startRun,todayPlan,type TodayGrade,type TodayRun,type TodaySettings} from '../src/domain/todayLesson';

const MIN=60_000,T0=new Date(2026,10,23,10,0).getTime(),at=(m:number)=>T0+m*MIN,DAY=24*60;
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const json=(x:unknown)=>JSON.parse(JSON.stringify(x));
const SETTINGS_KEY='physical_today_settings_v1',SHUFFLE_KEY='physical_today_shuffle_v1',RUN_KEY='physical_today_run_v1';
const MID:TodayGrade='3~4학년군',HIGH:TodayGrade='5~6학년군',LOW:TodayGrade='1~2학년';
const lesson=(grade:TodayGrade=MID,from=T0,cls='a'):TodayRun=>({...startRun(buildTodayPlan({...DEFAULT_TODAY,grade,space:GYM_SPACE},7),from),cls});
const finished=(grade:TodayGrade=MID,from=T0)=>endRun(advanceRun(lesson(grade,from),'done',from+6*MIN),from+30*MIN,'done');

// 머리글의 '앱 설치' 단추가 그릴 때 읽는 브라우저 기능이다. Node에는 없어 '아니요'라고 답하게 둔다.
(globalThis as {matchMedia?:unknown}).matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});
/** 머리글·반 고르기까지 모두 진짜 조각으로 그린 첫 화면(저장한 것이 없는 기기). */
const wholePage=async(path='/today')=>{const {TodayLesson}=await import('../src/presentation/TodayLesson'),{BackgroundMusicProvider}=await import('../src/application/BackgroundMusicContext');return renderHtml(createElement(BackgroundMusicProvider,null,createElement(TodayLesson)),path);};

// ── 진짜 화면 파일을 가짜 저장소·시계·주소 위에서 그린다(r175-time과 같은 방법. 설정 저장과 주소 바꾸기도 진짜처럼 한다) ──
// 주소를 바꾸면 화면에는 한 박자 늦게 보인다: 앱의 라우터가 그렇다(저장소가 바뀐 것은 예전 주소로 먼저 그린다). 그 사이에 주소를 또 고치면 넘어가던 주소를 덮어쓴다.

type Fn=(...a:unknown[])=>unknown;
type Node={type:unknown;props:Record<string,unknown>};
type Drawn={tag:string;props:Record<string,unknown>;kids:(Drawn|string)[]};
type Bag=ReturnType<typeof bag>;
const bag=(m=new Map<string,string>())=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}});
const domain=new Map<string,unknown>(),compiled=new Map<string,string>();
const compile=(file:string)=>{if(!compiled.has(file))compiled.set(file,ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText);return compiled.get(file)!;};
const textIn=(n:Drawn|string):string=>typeof n==='string'?n:n.kids.map(textIn).join('');
const walk=(list:(Drawn|string)[]):Drawn[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
/** 누름 한 번. detail은 이어 누른 몇 번째인지(두 번 누름의 둘째는 2, 키보드는 0), pointerType은 무엇으로 눌렀는지. */
const tap=(pointerType='mouse',detail=1)=>({detail,nativeEvent:{pointerType}});
/** 화면 파일과 저장소는 새로 읽어 돌리고, 순수 함수는 그대로 쓴다. 여기서 보지 않는 조각은 빈칸으로 둔다. saved: 이 기기에 저장해 둔 것(다시 열 때 넘겨준다). */
async function app(path='/today',{run=null,now=T0,cls='a',saved=bag()}:{run?:TodayRun|null;now?:number;cls?:string;saved?:Bag}={}){
 for(const f of ['todayLesson','todayMains','lowPlays','todaySport','classProgress','lessonMapMoment','classRoster','weekPlan'])if(!domain.has(f))domain.set(f,await import(`../src/domain/${f}`));
 const env={now,cls,/** 뒤로 가기 목록. 맨 끝이 지금 주소다. */stack:[path],plays:[] as {id:string;at:number}[],activity:null as Record<string,unknown>|null,loaded:new Set<string>(),scrolled:0,focused:'',/** 화면이 바뀌었다고 알린 횟수. */changed:0},sessionStorage=bag();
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
 const window={async scrollTo(){env.scrolled++;},requestAnimationFrame:(fn:Fn)=>frames.push(fn),setTimeout:()=>0,clearTimeout(){},...listen,localStorage:saved,sessionStorage};
 const real=/\/(TodayLesson|WeekPlanPage|TodayLessonBar|TeacherQuickGuide|LessonTimeFix|UndoNotice|todayLessonStore|todayLessonUndo|todayLessonRestart|todayLessonPrefs|browserStorage)$/;
 const load=(file:string):Record<string,unknown>=>{
  if(modules.has(file))return modules.get(file)!;
  const exports:Record<string,unknown>={};modules.set(file,exports);
  const require=(n:string):unknown=>{env.loaded.add(n.split('/').at(-1)!);return n==='react'?React:n==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:n==='react-dom'?{createPortal:(x:unknown)=>x}
   :n==='react-router-dom'?{Link:'a',useNavigate:()=>go,useLocation:()=>({pathname:seenPath.split('?')[0]}),useSearchParams}
   :n.endsWith('/classRosterStore')?{currentClassId:()=>env.cls,useClassRoster:()=>({classes:[{id:env.cls,name:'우리 반'}],current:env.cls})}
   :n.endsWith('/classProgressStore')?{readProgress:()=>({plays:env.plays}),useClassProgress:()=>({plays:env.plays,votes:[]})}
   :n.endsWith('/doublePress')?{screenChanged:()=>void env.changed++}:n.endsWith('/useNow')?{useNow:()=>env.now}:n.endsWith('/lowRounds')?{loadLowRounds:()=>({rounds:0})}:n.endsWith('/useModalDialog')?{useModalDialog:()=>({current:null})}
   :n.endsWith('/FlowShell')?{FlowShell:'main'}:n.endsWith('/todayLessonActivity')?{useLessonActivity:()=>env.activity,getLessonActivity:()=>env.activity,setLessonConfirming(){}}
   :n.includes('/domain/')?domain.get(n.split('/').at(-1)!)??blank:real.test(n)?load(['.ts','.tsx'].map(x=>resolve(dirname(file),n)+x).find(existsSync)!):n.endsWith('.css')?{}:blank;};
  vm.runInNewContext(compile(file),{exports,require,URLSearchParams,performance:{now:()=>env.now},sessionStorage,document,window,Date:class extends Date{static now(){return env.now;}}},{filename:file});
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
 return {env,saved,show,click:(q:RegExp|string,event?:unknown)=>press(q,event),follow:(q:RegExp|string)=>press(q,tap(),s=>s.links),path:here_,
  /** '본게임 직접 고르기'에서 하나를 고른다. */ choose:(value:string)=>{const list=show(view||'TodayLesson').all.filter(n=>n.tag==='select');assert.equal(list.length,1);(list[0].props.onChange as Fn)({target:{value}});return show(view);},
  prefs:()=>load(resolve(import.meta.dirname,'../src/application/todayLessonPrefs.ts')) as {loadTodaySettings:()=>TodaySettings},
  run:()=>{const raw=sessionStorage.getItem(RUN_KEY);return raw?JSON.parse(raw) as TodayRun:null;},settings:()=>{const raw=saved.getItem(SETTINGS_KEY);return raw?JSON.parse(raw) as TodaySettings:null;}};
}
type Screen=ReturnType<Awaited<ReturnType<typeof app>>['show']>;
const remembered=(s:Partial<TodaySettings>)=>{const b=bag();b.setItem(SETTINGS_KEY,JSON.stringify({grade:MID,space:GYM_SPACE,minutes:40,teams:2,...s}));return b;};
/** 같은 것을 저장해 둔 다른 기기(한쪽에서 바꾼 것이 다른 쪽에 섞이지 않게). */
const copied=(from:Bag)=>{const to=bag();for(let i=0;i<from.length;i++){const k=from.key(i)!;to.setItem(k,from.getItem(k)!);}return to;};
/** 계획표의 2차시를 연 주소. */
const PLANNED=plannedLessonPath({no:2,settings:{...DEFAULT_TODAY,grade:HIGH,space:GYM_SPACE,mainId:'sig-boss-raid'},seed:7});
const START=/^▶ 수업 시작$/;
const label=(grade:TodayGrade)=>TODAY_GRADES.find(g=>g.id===grade)!.label;
/** 계획 화면인지(시작 버튼이 있다). */
const isSetup=(s:Screen)=>s.big.length===1&&s.big[0]==='▶ 수업 시작';
const mainId=(s:Screen)=>s.one('data-today-main')?.props['data-today-main'] as string|undefined;
const stagesOf=(s:Screen)=>s.all.filter(n=>n.tag==='li'&&'data-state' in n.props).map(textIn);


// ── 학년 단추로 들어오기 ─────────────────────────────

test('학년 단추로 들어오면 그 학년의 계획이 바로 보이고, 다음에도 그 학년으로 열린다',async()=>{
 for(const {id:grade} of TODAY_GRADES)for(const before of TODAY_GRADES){
  const saved=remembered({grade:before.id,space:TODAY_SPACES[2],minutes:45,teams:3}),a=await app(gradeLessonPath(grade),{saved}),s=a.show();
  assert.ok(isSetup(s));assert.equal(s.h1,'오늘 수업 45분');assert.deepEqual(s.picked.slice(0,2),[label(grade),TODAY_SPACES[2]],'장소는 지난번 것');
  assert.deepEqual(a.settings(),{grade,space:TODAY_SPACES[2],minutes:45,teams:3},'학년만 바뀐다');
  assert.equal((await app('/today',{saved})).show().picked[0],label(grade));
 }
 // 여기서 학년을 다시 고르면 주소도 함께 바뀐다(새로고침하거나 뒤로 와도 방금 고른 학년이게).
 const a=await app(gradeLessonPath(HIGH));a.click(/^3~4학년$/);assert.equal(a.env.stack.length,1);assert.equal(new URLSearchParams(a.path().split('?')[1]).get('grade'),MID);assert.equal(a.settings()!.grade,MID);
 assert.equal((await app(a.path(),{saved:a.saved})).show().picked[0],'3~4학년');
 // '선생님이에요'와 그냥 연 주소는 지난번 학년 그대로다.
 for(const path of ['/today',NEW_LESSON_PATH])assert.equal((await app(path,{saved:remembered({grade:HIGH})})).show().picked[0],'5~6학년',path);
});

test('마친 수업이 남아 있어도 학년 단추나 선생님이에요로 오면 새 계획이 보이고, 작은 링크로 마친 수업을 다시 본다',async()=>{
 const run=finished(HIGH);
 for(const path of [...TODAY_GRADES.map(g=>gradeLessonPath(g.id)),NEW_LESSON_PATH]){
  const a=await app(path,{run,now:at(50)}),s=a.show();
  assert.ok(isSetup(s),path);assert.match(s.text,/방금 마친 수업 다시 보기/);assert.equal(s.one('data-last-lesson')!.tag,'a');assert.doesNotMatch(s.text,/수업을 마쳤어요/);assert.deepEqual(a.run(),{...json(run) as object,aside:true},'보기만 해서는 지워지지 않는다(새 계획을 봤다고만 적는다)');
  const back=a.follow(/^방금 마친 수업 다시 보기$/);assert.deepEqual(a.env.stack,['/today'],'뒤로 가도 새 계획과 번갈아 나오지 않게 주소를 바꿔 놓는다');assert.match(back.h1,/오늘 수업을 마쳤어요/,path);assert.ok(!isSetup(back));
  // 화면 맨 아래에서 눌러도 새 화면은 맨 위부터 보이고, 초점은 새 제목에 있다. 끝 화면에서 새 수업을 짜러 갈 때도 같다.
  assert.deepEqual([a.env.scrolled,a.env.focused],[1,'today-summary-title'],path);assert.ok(isSetup(a.click(/^새 수업 짜기$/)),path);assert.deepEqual([a.env.scrolled,a.env.focused],[2,'today-title'],path);
 }
 // 그냥 연 '오늘 수업'은 마친 수업의 끝 화면이다.
 const plain=(await app('/today',{run,now:at(50)})).show();assert.match(plain.h1,/오늘 수업을 마쳤어요/);assert.ok(!plain.has('data-last-lesson'));
 // 새 계획에서 시작하면 그 수업이 열리고, 앞 수업의 링크는 남지 않는다.
 const b=await app(gradeLessonPath(MID),{run,now:at(50)});b.click(/^▶ 수업 시작$/);assert.equal(b.run()!.startedAt,at(50));assert.equal(b.run()!.plan.settings.grade,MID);
 // 다른 날 마친 수업은 '방금'이 아니므로 링크도 없다. 마친 수업이 없을 때도 없다.
 for(const path of ['/today',NEW_LESSON_PATH,gradeLessonPath(MID)]){const old=(await app(path,{run,now:at(DAY)})).show();assert.ok(isSetup(old),path);assert.ok(!old.has('data-last-lesson'),path);assert.ok(!(await app(path)).show().has('data-last-lesson'),path);}
});

test('하던 수업을 묻지 않고 이어 보여 줄 때는 주소의 학년과 new를 비운다: 마친 뒤 새로고침하거나 뒤로 와도 끝 화면이다',async()=>{
 const last=(r:TodayRun)=>{let run=r;while(currentStage(run)!.kind!=='reflect')run=advanceRun(run,'done',at(37));return run;};
 const ways:[TodayRun,number,RegExp|string][]=[[last(lesson(MID)),38,/오늘 수업 마치기$/],[lesson(MID),20,'data-end-here']];// 돌아보기까지 다 하고, 종이 울려 중간에
 for(const path of [gradeLessonPath(MID),NEW_LESSON_PATH,`${gradeLessonPath(MID)}&new=1`,'/today?grade=5','/today'])for(const [run,m,finish] of ways){
  const a=await app(path,{run,now:at(m)});a.env.stack.unshift('/');assert.ok(!isSetup(a.show()),path);assert.deepEqual(a.env.stack,['/','/today'],`${path}: 뒤로 가면 처음 화면이다`);assert.deepEqual(a.run(),json(run));
  const end=a.click(finish);assert.ok(a.run()!.finishedAt,path);assert.match(end.h1,/오늘 수업을 마쳤어요/,path);assert.ok(!end.has('data-last-lesson'));
  const again=await app(a.path(),{run:a.run(),now:at(m+1),saved:a.saved});assert.match(again.show().h1,/오늘 수업을 마쳤어요/,`${path}: 다시 열어도 끝 화면`);
  // 끝 화면에서 새 수업을 짜러 가면 계획 화면이다.
  assert.ok(isSetup(again.click(/^새 수업 짜기$/)),path);assert.equal(again.run(),null);
 }
 const other=await app('/today?choose=1&new=1',{run:lesson(MID),now:at(5)});other.show();assert.deepEqual(other.env.stack,['/today?choose=1'],'다른 값은 두고 새 수업 표시만 지운다');
 // 물어보는 동안에는 아직 고르지 않았으므로 주소를 그대로 둔다(새로고침하면 다시 묻는다).
 for(const [path,run,m,cls,asks] of [[gradeLessonPath(HIGH),lesson(MID),5,'a','data-left-over'],[gradeLessonPath(MID),lesson(MID),5,'b','data-left-over'],[NEW_LESSON_PATH,lesson(MID),80,'a','data-left-over'],[PLANNED,lesson(MID),5,'a','data-planned-prompt']] as const){
  const a=await app(path,{run,now:at(m),cls});assert.ok(a.show().has(asks),path);assert.deepEqual(a.env.stack,[path]);
 }
 const old=await app(NEW_LESSON_PATH,{run:lesson(MID),now:at(DAY)});assert.match(old.show().h1,/하던 수업이 남아 있어요/);assert.deepEqual(old.env.stack,[NEW_LESSON_PATH]);
 // 계획표에서 온 차시를 하고 있으면 그 주소의 학년은 차시의 것이다. 건드리지 않고, 마친 뒤에도 끝 화면이다.
 const mine=await app(PLANNED,{run:{...lesson(HIGH),planKey:`a|${PLANNED}`},now:at(5)});assert.ok(!isSetup(mine.show()));assert.deepEqual(mine.env.stack,[PLANNED]);mine.click('data-end-here');assert.match((await app(mine.path(),{run:mine.run(),now:at(6)})).show().h1,/오늘 수업을 마쳤어요/);
});

test('다른 학년의 하던 수업이 남아 있으면 묻는다: 이어 하면 주소를 비우고, 새로 시작하면 누른 학년의 계획이다',async()=>{
 for(const {id:was} of TODAY_GRADES)for(const {id:grade} of TODAY_GRADES)if(was!==grade){
  const run=lesson(was),open=()=>app(gradeLessonPath(grade),{run,now:at(5)}),a=await open(),s=a.show(),where=`${was} → ${grade}`;
  assert.equal(s.one('data-left-over')!.props['data-left-over'],'grade',where);assert.match(s.text,new RegExp(`시작한 ${label(was)} 수업이에요`));assert.deepEqual(s.big,['✨ 새 수업 시작']);
  const on=a.click(/^이어 하기$/);assert.deepEqual(a.env.stack,['/today'],where);assert.ok(!on.has('data-left-over'));assert.equal(on.h1.trim(),`${run.plan.stages[0].emoji} ${run.plan.stages[0].title}`,where);assert.equal(a.run()!.startedAt,run.startedAt);assert.deepEqual(a.run()!.plan,json(run.plan));
  assert.ok(!(await app('/today',{run:a.run(),now:at(6)})).show().has('data-left-over'),'이어 하기를 고른 뒤에는 다시 묻지 않는다');
  const b=await open(),fresh=b.click(/^✨ 새 수업 시작$/);assert.ok(isSetup(fresh),where);assert.equal(b.run(),null);assert.equal(fresh.picked[0],label(grade),where);assert.equal(b.settings()!.grade,grade);
  // 잘못 눌렀으면 되돌린다: 다시 같은 물음으로 돌아온다.
  const undone=b.click('data-undo');assert.deepEqual(b.run(),json(run));assert.equal(undone.one('data-left-over')!.props['data-left-over'],'grade');
 }
});

test('같은 학년이거나 선생님이에요로 왔으면 하던 수업을 묻지 않고 이어 간다',async()=>{
 for(const {id:grade} of TODAY_GRADES)for(const path of [gradeLessonPath(grade),NEW_LESSON_PATH,'/today']){
  const run=lesson(grade),a=await app(path,{run,now:at(5)}),s=a.show();
  assert.ok(!s.has('data-left-over')&&!isSetup(s),`${grade} ${path}`);assert.match(s.text,/오늘 수업 · 1\/\d/);assert.deepEqual(a.run(),json(run));
 }
 // 다른 반의 수업이 남았으면 학년이 같아도 반을 묻는 물음이 먼저다. 이어 하면 그 물음도, 학년 물음도 다시 나오지 않는다.
 for(const grade of [MID,HIGH]){
  const a=await app(gradeLessonPath(grade),{run:lesson(MID),now:at(5),cls:'b'});assert.equal(a.show().one('data-left-over')!.props['data-left-over'],'class');
  const on=a.click(/^이어 하기$/);assert.ok(!on.has('data-left-over'));assert.deepEqual(a.env.stack,['/today']);assert.equal(a.run()!.cls,'b');
 }
});

test("'방금 마친 수업 다시 보기'는 그 수업을 한 반을 고르고 있을 때만 보인다(다른 반의 반응으로 저장되지 않게)",async()=>{
 for(const path of [...TODAY_GRADES.map(g=>gradeLessonPath(g.id)),NEW_LESSON_PATH]){
  const run=finished(MID),a=await app(path,{run,now:at(50)});assert.ok(a.show().has('data-last-lesson'),path);
  // 이 화면에서 반을 바꾸면 바로 사라지고, 되돌리면 다시 보인다. 수업은 지워지지 않는다.
  a.env.cls='b';const s=a.show();assert.ok(isSetup(s)&&!s.has('data-last-lesson'),path);assert.doesNotMatch(s.text,/방금 마친 수업/);assert.deepEqual(a.run(),{...json(run) as object,aside:true});
  a.env.cls='a';assert.ok(a.show().has('data-last-lesson'),path);
  assert.ok(!(await app(path,{run,now:at(50),cls:'b'})).show().has('data-last-lesson'),`${path}: 처음부터 다른 반`);
  // 반을 적지 않던 때의 수업은 어느 반의 것인지 모르므로 그대로 보여 준다.
  assert.ok((await app(path,{run:{...run,cls:undefined},now:at(50),cls:'b'})).show().has('data-last-lesson'),path);
 }
});

test('새 계획을 이미 본 뒤에는 다른 화면에 다녀와도 앞 수업의 끝 화면으로 튕기지 않는다: 작은 링크를 눌러야만 끝 화면이다',async()=>{
 for(const path of [...TODAY_GRADES.map(g=>gradeLessonPath(g.id)),NEW_LESSON_PATH,PLANNED])for(const cls of ['a','b']){
  const a=await app(path,{run:finished(MID),now:at(50),cls}),where=`${path} ${cls}`;assert.ok(isSetup(a.show()),where);
  // 여러 차시·규칙 카드·안내에서 꼬리표 없는 /today로 돌아왔다. 새로고침해도 같다.
  const back=await app('/today',{run:a.run(),now:at(51),cls,saved:a.saved}),s=back.show();assert.ok(isSetup(s),where);assert.doesNotMatch(s.text,/수업을 마쳤어요/,where);assert.equal(s.has('data-last-lesson'),cls==='a',where);
  if(cls==='b')continue;
  assert.match(back.follow(/^방금 마친 수업 다시 보기$/).h1,/오늘 수업을 마쳤어요/,where);assert.match((await app('/today',{run:back.run(),now:at(52),cls})).show().h1,/오늘 수업을 마쳤어요/,`${where}: 다시 열어도 끝 화면`);
 }
 // 다른 반을 고르고 열었으면 새 계획을 본 적이 없어도 앞 반의 끝 화면이 아니다. 끝 화면을 보다가 반을 바꾸는 것은 그대로 둔다.
 const other=await app('/today',{run:finished(MID),now:at(50),cls:'b'});assert.ok(isSetup(other.show()));
 const same=await app('/today',{run:finished(MID),now:at(50)});assert.match(same.show().h1,/수업을 마쳤어요/);same.env.cls='b';assert.match(same.show().h1,/수업을 마쳤어요/);
 // 다른 반을 고르고 열었다가 여기서 그 수업을 한 반으로 바꾸면: 저절로 끝 화면이 되지는 않고, 링크를 누르면 그 자리에서 끝 화면이다.
 const swap=await app('/today',{run:finished(MID),now:at(50),cls:'b'});assert.ok(!swap.show().has('data-last-lesson'));swap.env.cls='a';assert.ok(isSetup(swap.show()));assert.match(swap.follow(/^방금 마친 수업 다시 보기$/).h1,/오늘 수업을 마쳤어요/);
 // 새 계획을 본 표시가 깨진 값이면 그 수업은 읽지 않는다. 옛 수업에는 표시가 없다.
 assert.equal(parseRun({...finished(MID),aside:'yes'}),null);assert.ok(parseRun({...finished(MID),aside:true}));assert.ok(parseRun(finished(MID)));
});

test('물음에서 치운 수업을 되돌려 하다가 마쳐도, 새로고침하면 끝 화면이다(새 수업 주소가 남지 않는다)',async()=>{
 for(const finish of ['data-end-here',/오늘 수업 마치기$/] as const){
  let run=lesson(MID);if(finish!=='data-end-here')while(currentStage(run)!.kind!=='reflect')run=advanceRun(run,'done',at(10));
  // 5~6학년을 눌러 왔다가 새 수업 → 3~4학년으로 바꿈 → 되돌리기: 하던 수업이 묻지 않고 이어진다.
  const a=await app(gradeLessonPath(HIGH),{run,now:at(12)});a.click(/^✨ 새 수업 시작$/);a.click(/^3~4학년$/);assert.ok(!a.click('data-undo').has('data-left-over'));
  assert.match(a.click(finish).h1,/오늘 수업을 마쳤어요/);assert.deepEqual(a.env.stack,['/today']);assert.match((await app(a.path(),{run:a.run(),now:at(13)})).show().h1,/오늘 수업을 마쳤어요/);
 }
});

test('모둠 폰 쪽에서 돌아오면 보던 계획 그대로다: 지금 주소를 넘기고, 우리 앱의 오늘 수업 주소만 받는다',async()=>{
 for(const path of ['/today',gradeLessonPath(HIGH),NEW_LESSON_PATH,PLANNED]){
  const from=((await app(path)).show().one('data-today-room')!.props.state as {from:string}).from;assert.equal(todayFrom({from}),from);
  const was=(await app(path)).show(),back=(await app(from)).show();assert.deepEqual([back.h1,back.picked,stagesOf(back),back.has('data-planned-lesson')],[was.h1,was.picked,stagesOf(was),path===PLANNED],path);
 }
 for(const bad of [undefined,null,'',{},{from:1},{from:'/todays'},{from:'//evil.example/today'},{from:'https://evil.example/today'},{from:'/teacher'}])assert.equal(todayFrom(bad),undefined,JSON.stringify(bad));
 // 로그인 화면의 뒤로 가기와 'TV 한 대로', 서버가 없을 때의 'TV 한 대로'가 모두 그 주소를 쓴다.
 const guard=read('src/presentation/components/TeacherAuthGuard.tsx');assert.match(guard,/today = todayFrom\(state\), back = today \?\? '\/teacher'/);assert.match(guard,/to=\{today \?\? '\/today'\}>📺 TV 한 대로 하기/);
 const appFile=read('src/App.tsx');assert.match(appFile,/today = todayFrom\(useLocation\(\)\.state\) \?\? '\/today'/);assert.match(appFile,/<Link to=\{today\}[^>]*>📺 TV 한 대로 수업하기/);
});

test('돌아보기: 1~2학년 도장판은 마치기 단추 아래에 있다(단추가 첫 화면 밖으로 밀리지 않게)',()=>{
 const page=read('src/presentation/TodayLesson.tsx'),from=page.indexOf("{stage.kind==='reflect'"),button=page.indexOf('✅ 오늘 수업 마치기',from),board=page.indexOf('<LowStampBoard',from);assert.ok(from>0&&button>from&&board>button);
});

test('계획표에서 온 차시를 보다가 조건을 바꾸면, 앞 반의 마친 수업이 남아 있어도 끝 화면이 아니라 새 계획이 보인다',async()=>{
 const changes:[string,RegExp|string,(s:Screen)=>void][]=[
  ['다른 활동',/^🔀 다른 활동으로$/,s=>assert.deepEqual(s.picked.slice(0,2),['5~6학년',GYM_SPACE])],['장소',/^교실$/,s=>assert.equal(s.picked[1],'교실')],['학년',/^3~4학년$/,s=>assert.equal(s.picked[0],'3~4학년')],
  ['시간',/^30분$/,s=>assert.equal(s.h1,'오늘 수업 30분')],['준비물','data-gear-switch',s=>assert.equal(mainOf(mainId(s))!.kind,'tool')],
 ];
 for(const run of [finished(MID),finished(HIGH),finished(HIGH,at(-DAY)),null])for(const [name,button,check] of changes){
  const a=await app(PLANNED,{run,now:at(50),saved:remembered({grade:MID})}),where=`${name} ${run?.startedAt}`,s=a.show();assert.ok(isSetup(s)&&s.has('data-planned-lesson'),where);assert.ok(!s.has('data-last-lesson'),where);
  const next=a.click(button);assert.ok(isSetup(next),where);assert.doesNotMatch(next.text,/수업을 마쳤어요|여러 차시 계획 2차시/);assert.ok(!next.has('data-planned-lesson'));check(next);
  // 계획표에서 온 값은 모두 지운다. 마친 수업은 남아 있지만 새로고침해도 새 계획이다.
  assert.equal(!!a.run(),!!run);assert.deepEqual(a.env.stack,['/today'],where);
  const again=(await app(a.path(),{run:a.run(),now:at(51),saved:a.saved})).show();assert.ok(isSetup(again),where);assert.deepEqual(again.picked.slice(0,2),next.picked.slice(0,2),where);
  // 거기서 시작하면 활동이 열린다.
  a.click(START);assert.equal(a.env.stack.length,2,where);assert.equal(a.env.stack[0],'/today',where);assert.match(a.env.stack[1],/^\/play\//,where);assert.equal(a.run()!.planKey,undefined);
 }
});

test('주소의 학년이 없는 값이면 적지 않은 것과 같다: 보이는 것도, 기억해 둔 학년도 바꾸지 않는다',async()=>{
 for(const bad of ['5','5~6학년','3~4학년','1~2학년 ','7학년','undefined',''])for(const {id:grade} of TODAY_GRADES)for(const run of [null,lesson(grade),finished(grade)]){
  const saved=remembered({grade,space:TODAY_SPACES[2],minutes:30,teams:3}),before=saved.getItem(SETTINGS_KEY),where=`"${bad}" ${grade} ${run?.finishedAt}`;
  const a=await app(`/today?grade=${encodeURIComponent(bad)}`,{run,now:at(45),saved}),b=await app('/today',{run,now:at(45),saved:copied(saved)}),s=a.show();
  assert.equal(s.text,b.show().text,where);assert.deepEqual(s.picked,b.show().picked,where);assert.equal(isSetup(s),!run,where);assert.equal(saved.getItem(SETTINGS_KEY),before,where);assert.equal(saved.length,1);
 }
 // 처음 쓰는 기기라면 아직 고른 것이 아니다. 여기서 학년을 고르면 그때 주소와 기억이 바뀐다.
 const a=await app('/today?grade=5');assert.equal(mainOf(mainId(a.show()))!.kind,'screen');assert.equal(a.settings(),null);a.click(/^5~6학년$/);assert.equal(a.settings()!.grade,HIGH);assert.equal(a.path(),gradeLessonPath(HIGH).replace('~','%7E'));
});

test('다른 학년 단추로 들어오면 바꿔 둔 본게임 갈래도 처음부터다: 이 화면에서 학년을 바꾼 것과 같은 수업이 나온다',async()=>{
 const shuffled=(b:Bag)=>JSON.parse(b.getItem(SHUFFLE_KEY)??'null') as {n:number;step?:number}|null;let matters=0;
 for(const was of [MID,HIGH])for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES)for(let d=0;d<4;d++){
  const now=at(d*DAY),where=`${was} → ${grade} ${space} ${d}`,first=await app('/today',{now,saved:remembered({grade:was,space,noGear:true})});first.click(/다른 활동으로$/);
  const tool=first.click('data-gear-switch'),step=shuffled(first.saved)!.step??0;
  const home=await app(gradeLessonPath(grade),{now,saved:copied(first.saved)}),s=home.show();
  if(grade===was){assert.deepEqual(stagesOf(s),stagesOf(tool),`${where}: 같은 학년이면 바꿔 둔 그대로`);assert.equal(shuffled(home.saved)!.step??0,step);continue;}
  const page=await app('/today',{now,saved:copied(first.saved)});page.show();const here=page.click(new RegExp(`^${label(grade)}$`));
  assert.deepEqual(stagesOf(s),stagesOf(here),where);assert.deepEqual(home.settings(),page.settings());
  // 다시 열어도 그대로다. '다른 활동으로'를 누른 횟수는 남는다.
  assert.deepEqual(shuffled(home.saved),shuffled(page.saved),where);assert.deepEqual([shuffled(home.saved)!.n,shuffled(home.saved)!.step],[1,undefined],where);assert.deepEqual(stagesOf((await app('/today',{now,saved:home.saved})).show()),stagesOf(s),where);
  if(grade!==LOW)matters+=Number(todayPlan(localDayKey(now),{...DEFAULT_TODAY,grade,space},1,step,[]).stages[1].gameId!==mainId(s));
 }
 assert.ok(matters>=10,`갈래를 그대로 두면 다른 본게임이 나오는 때가 있어야 이 검사가 뜻이 있다: ${matters}`);
});

// ── 처음 쓰는 기기: 준비물 없는 게임부터 ─────────────────────

test('저장한 설정 읽기: 한 번도 고르지 않은 기기만 준비물 없는 수업으로 시작하고, 저장한 값은 그대로, 깨진 값은 보통 기본값이다',async()=>{
 const load=async(raw:string|null)=>{const saved=bag();if(raw!==null)saved.setItem(SETTINGS_KEY,raw);return json((await app('/today',{saved})).prefs().loadTodaySettings());};
 const plain={grade:DEFAULT_TODAY.grade,space:DEFAULT_TODAY.space,minutes:DEFAULT_TODAY.minutes,teams:DEFAULT_TODAY.teams},mine={grade:HIGH,space:TODAY_SPACES[2],minutes:45,teams:3};
 assert.deepEqual(await load(null),{...plain,noGear:true,gearAuto:true});
 assert.deepEqual(await load(JSON.stringify(mine)),mine,'준비물을 쓰기로 한 기기에 준비물 없는 수업을 권하지 않는다');assert.deepEqual(await load(JSON.stringify({...mine,noGear:true})),{...mine,noGear:true});
 for(const broken of ['','{','null','[]','5','"x"','{"grade":"3~4'])assert.deepEqual(await load(broken),plain,broken);
});

test("'여러 차시'도 같은 기본값으로 시작하고, 거기서 차시를 연 뒤에도 준비물 없는 수업이 이어진다",async()=>{
 const pressed=(s:Screen)=>s.one('data-week-nogear')!.props['aria-pressed'],games=(s:Screen)=>s.all.filter(n=>'data-week-lesson' in n.props).map(n=>mainOf(String(n.props['data-week-lesson'])));
 const a=await app('/week'),week=a.show('WeekPlanPage');assert.equal(pressed(week),true);assert.ok(games(week).length>=3);assert.ok(games(week).every(g=>g!.kind==='screen'&&!g!.gear.length));
 const link=week.links.find(n=>/이 차시로 오늘 수업 열기/.test(textIn(n)))!;(link.props.onClick as Fn)(tap());a.env.stack.push(String(link.props.to));
 assert.equal(a.settings()!.noGear,true,'차시를 연 것만으로 준비물을 쓰는 기기가 되지 않는다');
 const plan=a.show('TodayLesson');assert.ok(plan.has('data-planned-lesson'));assert.equal(mainOf(mainId(a.click(/^🔀 다른 활동으로$/)))!.kind,'screen');
 // 준비물을 쓰기로 저장한 기기에서는 계획표도 그대로 따른다.
 assert.equal(pressed((await app('/week',{saved:remembered({grade:HIGH})})).show('WeekPlanPage')),false);
});

test('저장한 것이 없는 기기에서는 준비물 없는 수업부터 보여 준다. 다만 TV가 없는 운동장의 3~6학년에게는 화면 게임 대신 공·도구 활동을 보여 준다',async()=>{
 const without:string[]=[];
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES)for(let d=0;d<10;d++){
  const now=at(d*DAY),where=`${grade} ${space} ${d}일째`,a=await app(gradeLessonPath(grade),{now});a.show();
  const s=a.click(new RegExp(`^${space}$`));assert.deepEqual(s.picked.slice(0,2),[label(grade),space],where);
  a.click(/^▶ 수업 시작$/);const plan=a.run()!.plan,main=mainOf(plan.stages.find(x=>x.kind==='main')?.gameId);
  if(grade!==LOW&&space===FIELD_SPACE){assert.ok(!plan.settings.noGear,where);assert.equal(main!.kind,'tool',where);continue;}
  assert.equal(plan.settings.noGear,true,where);assert.deepEqual(planGear(plan),[],where);
  if(grade===LOW){assert.equal(main,undefined);assert.match(s.text,/따로 챙길 것이 없어요/);}
  else{assert.equal(main!.kind,'screen',where);assert.deepEqual(main!.gear,[],where);assert.match(s.text,/챙길 것 · 따로 없어요/);assert.equal(mainId(s),main!.id,where);}
  // 이 규칙이 하는 일이 있는지: 그대로 두면 준비물이 드는 날이 있다.
  const plain=todayPlan(localDayKey(now),{...DEFAULT_TODAY,grade,space},0,0,[]);if(planGear(plain).length||mainOf(plain.stages.find(x=>x.kind==='main')?.gameId)?.gear.length)without.push(where);
 }
 assert.ok(without.length>=10,`${without.length}`);
});

test('처음 쓰는 기기: 운동장에서 교실로 돌아오면 다시 준비물 없는 게임이고, 준비물 단추를 한 번 누르면 그 뒤로는 장소를 바꿔도 고른 대로다',async()=>{
 const kind=(s:Screen)=>mainOf(mainId(s))!.kind,go=(a:Awaited<ReturnType<typeof app>>,space:string)=>a.click(new RegExp(`^${space}$`));
 for(const grade of [MID,HIGH]){
  const a=await app(gradeLessonPath(grade));assert.equal(kind(a.show()),'screen');assert.equal(kind(go(a,FIELD_SPACE)),'tool');
  // 다시 열어도(다음 날에도) 아직 고르지 않은 기기다.
  const b=await app('/today',{now:at(DAY),saved:a.saved});assert.equal(kind(b.show()),'tool');for(const space of [CLASSROOM_SPACE,GYM_SPACE])assert.equal(kind(go(b,space)),'screen',space);
  // 운동장에서 준비물 없는 게임을 고르면 운동장에서도 그것을 보여 준다.
  go(b,FIELD_SPACE);assert.equal(b.show().one('data-gear-switch')!.props['data-gear-switch'],'none');assert.equal(kind(b.click('data-gear-switch')),'screen');assert.equal(b.settings()!.gearAuto,undefined);
  go(b,CLASSROOM_SPACE);assert.equal(kind(go(b,FIELD_SPACE)),'screen',`${grade}: 고른 뒤에는 바꾸지 않는다`);
 }
 // 1~2학년의 준비물 없는 놀이는 화면 게임이 아니라 몸으로 하는 놀이라 운동장에서도 그대로 둔다. 학년을 바꾸면 다시 맞춘다.
 const low=await app(gradeLessonPath(LOW));go(low,FIELD_SPACE);assert.equal(low.settings()!.noGear,true);assert.equal(kind(low.click(/^5~6학년$/)),'tool');low.click(/^1~2학년$/);assert.equal(low.settings()!.noGear,true);
 // 여러 차시도 같다: 장소를 바꾸면 함께 바뀌고, 단추를 누르면 고른 것이다.
 const pressed=(s:Screen)=>s.one('data-week-nogear')!.props['aria-pressed'],week=await app('/week');assert.equal(pressed(week.show('WeekPlanPage')),true);assert.equal(pressed(week.click(/^운동장$/)),false);assert.equal(pressed(week.click(/^교실$/)),true);
 week.click('data-week-nogear');assert.equal(pressed(week.show('WeekPlanPage')),false);assert.equal(week.settings()!.gearAuto,undefined);assert.equal(pressed(week.click(/^체육관·강당$/)),false);
});

test('처음 쓰는 기기는 계획표를 거쳐도 준비물을 고른 것으로 굳지 않고, 공·도구 본게임을 직접 고르면 고른 것이다',async()=>{
 const kind=(s:Screen)=>mainOf(mainId(s))!.kind,go=(a:Awaited<ReturnType<typeof app>>,space:string)=>a.click(new RegExp(`^${space}$`));
 // 정하지 않은 계획과 '이 계획으로 정하기'를 누른 계획 모두: 차시를 열고 장소를 바꾸면 오늘 수업에서 바꾼 것과 같다.
 for(const pin of [false,true])for(const [first,then,want] of [[CLASSROOM_SPACE,FIELD_SPACE,'tool'],[FIELD_SPACE,CLASSROOM_SPACE,'screen']] as const){
  const a=await app('/week'),where=`${pin?'정한':'정하지 않은'} 계획 ${first} → ${then}`;a.show('WeekPlanPage');go(a,first);if(pin)a.click('data-week-pin');
  const link=a.show('WeekPlanPage').links.find(n=>/이 차시로 오늘 수업 열기/.test(textIn(n)))!;(link.props.onClick as Fn)(tap());a.env.stack.push(String(link.props.to));assert.equal(a.settings()!.gearAuto,true,where);
  assert.ok(a.show('TodayLesson').has('data-planned-lesson'));const other=[a.path(),copied(a.saved)] as const;assert.equal(kind(go(a,then)),want,where);assert.equal(a.settings()!.gearAuto,true,where);
  const b=await app(other[0],{saved:other[1]});b.show();b.click(/^🔀 다른 활동으로$/);assert.equal(b.settings()!.gearAuto,true,where);
 }
 // 이미 고른 기기의 계획표는 그대로다.
 const chosen=await app(PLANNED,{saved:remembered({noGear:true})});chosen.show();go(chosen,CLASSROOM_SPACE);assert.equal(chosen.settings()!.gearAuto,undefined);
 // 운동장에서 직접 고른 공·도구 본게임은 체육관으로 옮겨도 그대로다(체육관에서도 할 수 있는 것이면).
 let kept=0;
 for(const g of mainCandidates(HIGH,FIELD_SPACE).filter(g=>g.kind==='tool'&&mainCandidates(HIGH,GYM_SPACE).some(x=>x.id===g.id))){
  const a=await app(gradeLessonPath(HIGH));go(a,FIELD_SPACE);assert.equal(mainId(a.choose(g.id)),g.id);assert.equal(a.settings()!.gearAuto,undefined);assert.equal(mainId(go(a,GYM_SPACE)),g.id);kept++;
 }
 assert.ok(kept>=3,`${kept}`);
});

test('한 번이라도 고른 기기는 저장한 설정을 그대로 따른다: 준비물 쓰는 수업을 준비물 없는 수업으로 바꾸지 않는다',async()=>{
 let tools=0;
 for(const path of ['/today',NEW_LESSON_PATH,gradeLessonPath(HIGH)])for(const space of TODAY_SPACES)for(let d=0;d<6;d++){
  const now=at(d*DAY),saved=remembered({grade:HIGH,space}),a=await app(path,{now,saved}),s=a.show(),want=todayPlan(localDayKey(now),{...DEFAULT_TODAY,grade:HIGH,space},0,0,[]).stages.find(x=>x.kind==='main')!.gameId!;
  assert.equal(mainId(s),want,`${path} ${space} ${d}`);assert.equal(a.settings()!.noGear,undefined);tools+=Number(mainOf(want)!.kind==='tool');
  const none=await app(path,{now,saved:remembered({grade:HIGH,space,noGear:true})});assert.equal(mainOf(mainId(none.show()))!.kind,'screen');assert.equal(none.settings()!.noGear,true);
 }
 assert.ok(tools>0,'준비물 쓰는 날이 있어야 이 검사가 뜻이 있다');
 // 처음 쓰는 기기에서 보기만 하고 나갔으면 아직 고른 것이 아니다. 다음에도 준비물 없는 게임부터다.
 const saved=bag();for(let d=0;d<4;d++){const a=await app('/today',{saved,now:at(d*DAY)});assert.equal(mainOf(mainId(a.show()))!.kind,'screen');assert.equal(a.settings(),null);}
});

// ── 준비물 단추 하나 ─────────────────────────────

test('준비물 단추는 하나이고 양쪽으로 바뀌며, 바꾼 것을 다음에도 기억한다',async()=>{
 const gear=(s:Screen)=>{assert.ok(!['data-main-switch','data-main-nogear','data-low-nogear'].some(s.has),'예전 단추 둘은 없다');return s.one('data-gear-switch')!.props['data-gear-switch'];};
 for(const grade of [MID,HIGH])for(const space of TODAY_SPACES)for(let d=0;d<3;d++){
  const now=at(d*DAY),where=`${grade} ${space} ${d}`,a=await app(gradeLessonPath(grade),{now,saved:remembered({grade,space,noGear:true})}),again=async()=>(await app('/today',{now,saved:a.saved})).show();
  assert.equal(gear(a.show()),'gear',where);
  const tool=a.click('data-gear-switch'),id=mainId(tool)!;assert.equal(mainOf(id)!.kind,'tool',where);assert.ok(mainOf(id)!.gear.length>0);assert.equal(gear(tool),'none',where);assert.equal(a.settings()!.noGear,undefined);
  assert.equal(mainId(await again()),id,`${where}: 다시 열어도 그 활동`);
  const screen=a.click('data-gear-switch');assert.equal(mainOf(mainId(screen))!.kind,'screen',where);assert.equal(gear(screen),'gear');assert.equal(a.settings()!.noGear,true);
  assert.equal(mainOf(mainId(await again()))!.kind,'screen',where);
  assert.equal(mainOf(mainId(a.click('data-gear-switch')))!.kind,'tool',`${where}: 몇 번이고`);
 }
 // 1~2학년은 짧은 놀이에 준비물을 쓸지만 정한다. 단추 이름도 놀이로 부른다.
 for(const space of TODAY_SPACES){
  const a=await app('/today',{saved:remembered({grade:LOW,space})}),s=a.show();assert.equal(gear(s),'none');assert.match(textIn(s.one('data-gear-switch')!),/준비물 없는 놀이만 하기$/);
  const none=a.click('data-gear-switch');assert.match(none.text,/따로 챙길 것이 없어요/);assert.equal(a.settings()!.noGear,true);assert.equal(gear(none),'gear');assert.match(textIn(none.one('data-gear-switch')!),/준비물 쓰는 놀이도 하기$/);
  const back=a.click('data-gear-switch');assert.equal(a.settings()!.noGear,undefined);assert.deepEqual(stagesOf(back),stagesOf(s),'처음 계획으로 돌아온다');
 }
});

test('공·도구 활동으로 바꿨다가 바로 되돌리면 처음 보던 본게임이 다시 나온다',async()=>{
 let days=0;
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES)for(let d=0;d<4;d++)for(const [noGear,shuffles] of [[true,0],[true,1],[true,2],[undefined,0]] as const){
  const a=await app(gradeLessonPath(grade),{now:at(d*DAY),saved:remembered({grade,space,noGear})}),where=`${grade} ${space} ${d}일째 ${noGear} ${shuffles}`;a.show();for(let i=0;i<shuffles;i++)a.click(/다른 활동으로$/);
  const first=a.show();if(first.one('data-gear-switch')!.props['data-gear-switch']==='none')continue;days++;
  for(let round=0;round<2;round++){
   const tool=a.click('data-gear-switch');if(grade!==LOW)assert.equal(mainOf(mainId(tool))!.kind,'tool',where);
   const back=a.click('data-gear-switch');assert.equal(mainId(back),mainId(first),where);assert.deepEqual(stagesOf(back),stagesOf(first),where);
  }
  assert.deepEqual(stagesOf((await app('/today',{now:a.env.now,saved:copied(a.saved)})).show()),stagesOf(first),`${where}: 다시 열어도`);
  // 그사이 '다른 활동으로'를 눌렀으면 처음 것으로 돌아올 까닭이 없다. 준비물 없는 수업이기만 하면 되고, 그 뒤로는 그때 보던 것으로 돌아온다.
  a.click('data-gear-switch');a.click(/다른 활동으로$/);if(a.show().one('data-gear-switch')!.props['data-gear-switch']!=='none')continue;
  const other=a.click('data-gear-switch');if(grade===LOW)assert.match(other.text,/따로 챙길 것이 없어요/);else assert.equal(mainOf(mainId(other))!.kind,'screen',where);
  a.click('data-gear-switch');assert.equal(mainId(a.click('data-gear-switch')),mainId(other),where);
 }
 assert.ok(days>=110,`${days}`);
});

test("준비물을 쓰는 기기에서도 '다른 활동으로'로 고른 화면 게임이, 공·도구 활동으로 바꿨다 바로 되돌리면 다시 나온다",async()=>{
 const lost:string[]=[];
 for(const grade of [MID,HIGH])for(const space of TODAY_SPACES)for(let d=0;d<3;d++)for(const shuffles of [1,2,3]){
  const a=await app('/today',{now:at(d*DAY),saved:remembered({grade,space})});a.show();for(let i=0;i<shuffles;i++)a.click(/다른 활동으로$/);
  const first=mainId(a.show());if(mainOf(first)!.kind!=='screen')continue;
  a.click('data-gear-switch');const back=mainId(a.click('data-gear-switch'));if(back!==first)lost.push(`${grade} ${space} ${d}일째: ${first} → ${back}`);
 }
 assert.equal(lost.length,0,`${lost.length}번 달라졌다. ${lost.slice(0,3).join(' / ')}`);
});

test('1~2학년에서 본게임을 직접 고르면 준비물 단추가 없다: 바꿀 공·도구 본게임이 없는데 고른 것을 지우지 않게',async()=>{
 let checked=0;
 for(const space of TODAY_SPACES)for(const noGear of [true,undefined]){
  const a=await app(gradeLessonPath(LOW),{saved:remembered({grade:LOW,space,noGear})});assert.ok(a.show().has('data-gear-switch'));
  for(const g of mainCandidates(LOW,space,noGear)){const s=a.choose(g.id);assert.equal(mainId(s),g.id);assert.ok(!s.has('data-gear-switch'),`${space} ${g.id}`);checked++;}
  // 고른 것을 풀면 단추도 돌아온다.
  const free=a.choose('');assert.equal(mainId(free),undefined);assert.ok(free.has('data-gear-switch'));
  // 주소로 골라 와도 같다.
  const main=mainCandidates(LOW,space,noGear)[0].id,b=(await app(`/today?main=${main}`,{saved:copied(a.saved)})).show();assert.equal(mainId(b),main);assert.ok(!b.has('data-gear-switch'));
 }
 assert.ok(checked>=12,`${checked}`);
 // 3~6학년은 직접 골랐어도 단추가 있고, 누르면 직접 고른 것에서 벗어난다.
 for(const grade of [MID,HIGH])for(const space of TODAY_SPACES)for(const g of mainCandidates(grade,space)){const a=await app(`/today?main=${g.id}`,{saved:remembered({grade,space})}),s=a.show();assert.equal(mainId(s),g.id);assert.equal(s.one('data-gear-switch')!.props['data-gear-switch'],g.kind==='tool'?'none':'gear');assert.notEqual(mainOf(mainId(a.click('data-gear-switch')))!.kind,g.kind,`${grade} ${space} ${g.id}`);}
});

// ── 시작 ─────────────────────────────────

test('시작을 누르면 활동이 열리고, 주소의 학년·new·guide가 지워져 활동에서 뒤로 와도 하던 수업이 보인다',async()=>{
 const dialogs=(s:Screen)=>s.all.filter(n=>n.props.role==='dialog').length;
 for(const path of [...TODAY_GRADES.map(g=>gradeLessonPath(g.id)),NEW_LESSON_PATH,`${gradeLessonPath(MID)}&new=1`,PLANNED,'/today','/today?guide=1',`${NEW_LESSON_PATH}&guide=1`,`${PLANNED}&guide=1`])for(const run of [null,finished(MID)]){
  if(run&&/^\/today(\?guide=1)?$/.test(path))continue;// 새 수업 주소가 아니면 마친 수업의 끝 화면이다
  const a=await app(path,{run,now:at(50)}),where=`${path} ${run?'마친 수업 있음':''}`;assert.ok(isSetup(a.show()),where);a.click(START);
  // 주소를 비우는 일이 활동으로 넘어가던 주소를 덮어쓰면 안 된다: 마지막 주소는 활동이고, 그 앞은 깨끗한 오늘 수업이다.
  assert.equal(a.env.stack.length,2,where);assert.match(a.env.stack[1],/^\/play\//,where);assert.equal(a.env.stack[0],'/today',where);
  const now=a.run()!;assert.equal(now.startedAt,at(50));a.env.stack.pop();a.env.now=at(53);const back=a.show();assert.ok(!isSetup(back)&&!back.has('data-left-over')&&!back.has('data-planned-prompt'),where);assert.match(back.text,/오늘 수업 · 1\/\d/);assert.equal(dialogs(back),0,`${where}: 안내 창이 다시 뜨지 않는다`);assert.deepEqual(a.run(),now);
 }
 // 다른 날 하던 수업을 이어 할 때도 활동으로 간다.
 for(const path of [gradeLessonPath(HIGH),gradeLessonPath(MID),NEW_LESSON_PATH,PLANNED]){const a=await app(path,{run:lesson(MID),now:at(DAY)});a.show();a.click(/수업 이어 하기$/);assert.equal(a.env.stack.length,2,path);assert.equal(a.env.stack[0],'/today',path);assert.match(a.env.stack[1],/^\/play\//,path);}
 // 새 수업과 상관없는 값은 건드리지 않는다.
 for(const [path,left] of [['/today?choose=1','/today?choose=1'],['/today?choose=1&new=1&guide=1','/today?choose=1']]){const a=await app(path);a.click(START);assert.equal(a.env.stack[0],left);}
});

test('두 번 누르기: 화면이 바뀌는 사이 같은 자리를 누른 둘째 누름만 버리고, 다른 자리나 처음 누름은 언제나 듣는다',()=>{
 const at=(x:number,y:number,detail=1)=>({detail,clientX:x,clientY:y});
 // 누른 때 · 자리 · 그 앞에 화면이 바뀌었는지 → 버렸는지. 줄마다 멀리 떨어진 때에 하므로 서로 섞이지 않는다.
 const play=(base:number,steps:[number,ReturnType<typeof at>|'screen'][])=>steps.flatMap(([t,e])=>{if(e==='screen'){screenChanged(base+t);return [];}return [isStrayPress(e,base+t)];});
 let base=10_000;const run=(...steps:[number,ReturnType<typeof at>|'screen'][])=>play(base+=10_000,steps);
 assert.deepEqual(run([0,at(500,300)],[60,'screen'],[250,at(503,298,2)]),[false,true],'마우스 둘째 누름');
 assert.deepEqual(run([0,at(200,400)],[60,'screen'],[450,at(215,420)]),[false,true],'손가락은 조금 어긋나고, 몇 번째인지 적히지 않는다');
 assert.deepEqual(run([0,at(500,300)],[60,'screen'],[499,at(500,300)],[500,at(500,300,3)]),[false,true,false],'0.5초부터는 새로 누른 것이다: 이어 눌러도 계속 막히지 않는다');
 assert.deepEqual(run([0,at(500,300)],[60,'screen'],[200,at(500,300,2)],[300,at(500,300,3)],[520,at(500,300,4)]),[false,true,true,false],'세 번 눌러도 첫 누름에서 센다');
 assert.deepEqual(run([0,at(200,300)],[60,'screen'],[250,at(200,600)],[300,'screen'],[500,at(700,600)]),[false,false,false],'빨리 눌러도 다른 자리면 듣는다');
 assert.deepEqual(run([0,at(500,300)],[100,at(500,300,2)],[200,at(500,300,3)]),[false,false,false],'화면이 그대로면 이어 누른 것을 모두 듣는다(점수 +1)');
 assert.deepEqual(run([0,'screen'],[1,at(500,300)],[200,at(500,300,2)]),[false,false],'화면이 바뀐 뒤 처음 누른 것이면 그다음 것도 듣는다');
 assert.deepEqual(run([0,at(500,300)],[60,'screen'],[100,at(0,0,0)],[150,at(0,0,0)]),[false,false,false],'키보드와 낭독기로 누른 것은 버리지 않는다');
});

test('두 번 누르기 막기는 앱에 걸려 있다: 주소가 바뀔 때와 오늘 수업의 화면이 바뀔 때 알리고, 버릴 누름은 단추에 닿기 전에 멈춘다',async()=>{
 const appFile=read('src/App.tsx');assert.match(appFile,/useLayoutEffect\(\(\) => \{ screenChanged\(\);.*\}, \[pathname\]\)/);assert.match(appFile,/useEffect\(watchDoublePress, \[\]\)/);
 // 버릴 누름: 화면(React)이 받기 전에 문서에서 먼저 받아, 링크도 넘어가지 않게 한다.
 const held:{type:string;fn:(e:unknown)=>void;capture:unknown}[]=[],was=(globalThis as {document?:unknown}).document;
 (globalThis as {document?:unknown}).document={addEventListener:(type:string,fn:(e:unknown)=>void,capture:unknown)=>{held.push({type,fn,capture});},removeEventListener:(type:string,fn:unknown,capture:unknown)=>{const i=held.findIndex(h=>h.type===type&&h.fn===fn&&h.capture===capture);if(i>=0)held.splice(i,1);}};
 try{
  const off=watchDoublePress();assert.deepEqual(held.map(h=>[h.type,h.capture]),[['click',true]]);
  const send=(x:number)=>{const e={detail:1,clientX:x,clientY:50,stopped:0,prevented:0,preventDefault(){this.prevented++;},stopImmediatePropagation(){this.stopped++;}};held[0].fn(e);return [e.prevented,e.stopped];};
  assert.deepEqual(send(2000),[0,0]);screenChanged();assert.deepEqual(send(2000),[1,1]);assert.deepEqual(send(3000),[0,0]);off();assert.equal(held.length,0);
 }finally{(globalThis as {document?:unknown}).document=was;}
 // 오늘 수업 안에서 주소는 그대로인데 화면이 바뀌는 때마다 알린다.
 const count=async(path:string,o:Parameters<typeof app>[1],drop:RegExp|string)=>{const a=await app(path,o);a.show();const before=a.env.changed;a.click(drop);return [before,a.env.changed-before];};
 assert.deepEqual(await count(gradeLessonPath(HIGH),{run:lesson(MID),now:at(5)},/^✨ 새 수업 시작$/),[1,1]);assert.deepEqual(await count('/today',{run:finished(MID),now:at(50)},/^새 수업 짜기$/),[1,1]);
 assert.deepEqual(await count('/today',{run:lesson(MID),now:at(5)},/^오늘 수업 그만하고 새로 짜기$/),[1,1]);assert.deepEqual(await count('/today',{},/^🔀 다른 활동으로$/),[1,0],'계획만 바뀐 것은 화면이 바뀐 것이 아니다');
});

test('시작 단추는 들어오자마자 처음 누른 것을 무엇으로 눌렀든 바로 듣는다',async()=>{
 for(const path of [gradeLessonPath(MID),NEW_LESSON_PATH,'/today'])for(const event of [tap(),tap('mouse',2),tap('touch'),tap('pen'),tap('',0)]){const a=await app(path);a.show();a.click(START,event);assert.match(a.path(),/^\/play\//,`${path} ${JSON.stringify(event)}`);}
});

test('하던 수업을 방금 치웠으면 0.9초 동안은 무엇으로 눌러도 새 수업이 시작되지 않고, 되돌리기가 그대로 남는다',async()=>{
 const drops:[string,string,TodayRun,number,RegExp|string][]=[
  ['다른 학년 단추로 왔을 때',gradeLessonPath(HIGH),lesson(MID),5,/^✨ 새 수업 시작$/],['다른 반의 수업','/today',lesson(MID,T0,'b'),5,/^✨ 새 수업 시작$/],
  ['다른 날 하던 수업',NEW_LESSON_PATH,lesson(MID),DAY,/^✨ 오늘 수업 새로 짜기$/],['그만하고 새로 짜기','/today',lesson(MID),5,/^오늘 수업 그만하고 새로 짜기$/],['계획한 차시 열기',PLANNED,lesson(MID),5,'data-planned-open'],
 ];
 for(const [name,path,run,m,drop] of drops){
  const open=async()=>{const a=await app(path,{run,now:at(m)});a.show();assert.ok(isSetup(a.click(drop)),name);assert.equal(a.run(),null,name);return a;};
  for(const event of [tap(),tap('touch'),tap('pen'),tap('',0)])for(const wait of [0,180,899]){
   const a=await open(),where=`${name} ${JSON.stringify(event)} ${wait}`,before=[...a.env.stack];a.env.now+=wait;const s=a.click(START,event);
   assert.equal(a.run(),null,where);assert.ok(isSetup(s)&&s.has('data-today-undo'),where);assert.deepEqual(a.env.stack,before,where);
   a.click('data-undo');assert.deepEqual(a.run(),json(run),`${where}: 되돌리면 하던 수업 그대로`);
  }
  // 0.9초가 지나면 시작하고, 그때는 되돌리기도 없앤다.
  const a=await open();a.env.now+=900;a.click(START);assert.equal(a.run()!.startedAt,at(m)+900,name);assert.match(a.path(),/^\/play\//,name);
  a.env.stack.pop();assert.ok(!a.show().has('data-today-undo'),name);
 }
});

// ── 계획 화면에는 시작 하나만 크게 ─────────────────────────

test('계획 화면: 채운 버튼은 ▶ 수업 시작 하나이고, 시작에 꼭 필요하지 않은 것은 모두 접힌 바꾸기 안에 있다',async()=>{
 const primary=(n:Drawn)=>/(^|\s)(primary|today-primary)(\s|$)/.test(String(n.props.className));
 for(const {id:grade} of TODAY_GRADES)for(const run of [null,finished(MID)]){
  const a=await app(gradeLessonPath(grade),{run,now:at(50)}),s=a.show(),fold=s.one('data-today-change')!,inside=walk(fold.kids),front=s.all.filter(n=>n!==fold&&!inside.includes(n));
  assert.equal(s.h1,'오늘 수업 40분');assert.deepEqual(s.all.filter(primary).map(textIn),['▶ 수업 시작'],grade);
  assert.equal(fold.tag,'details');assert.ok(!fold.props.open,'접혀 있다');assert.match(textIn(inside.find(n=>n.tag==='summary')!),/^바꾸기/);
  // 밖에 남는 것: 학년, 장소, 시작, 다른 활동으로, 모둠 폰, (있으면) 방금 마친 수업.
  assert.deepEqual(front.filter(n=>n.tag==='button').map(textIn),[...TODAY_GRADES.map(g=>g.label),...TODAY_SPACES,'▶ 수업 시작','🔀 다른 활동으로'],grade);
  assert.deepEqual(front.filter(n=>n.tag==='a').map(n=>[textIn(n),n.props.to]),[['📱 모둠 폰으로 하기','/teacher/setup'],...(run?[['방금 마친 수업 다시 보기','/today']]:[])],grade);
  assert.equal(todayFrom(s.one('data-today-room')!.props.state)?.split('?')[0],'/today','로그인 화면에서 이 화면으로 돌아올 수 있게 어디서 왔는지 알려 준다');
  assert.equal(front.some(n=>n.tag==='select'||n.tag==='input'),false);
  // 안에 있는 것: 시간, 팀 수, 준비물, 본게임 고르기, 함께 쓰는 화면, 안내.
  const buttons=inside.filter(n=>n.tag==='button').map(textIn);
  for(const name of [...TODAY_MINUTES.map(m=>`${m}분`),...TODAY_TEAMS.map(n=>`${n}팀`)])assert.ok(buttons.includes(name),name);
  assert.ok(inside.includes(s.one('data-gear-switch')!));assert.equal(inside.filter(n=>n.tag==='select').length,1);assert.ok(buttons.some(b=>/1분 안내 다시 보기$/.test(b)));
  const links=inside.filter(n=>n.tag==='a').map(n=>String(n.props.to));
  for(const to of ['/week','/tools?tool=rope-relay','/print/signature-cards','/guide',...(grade===LOW?['/hub/low']:[])])assert.ok(links.includes(to),`${grade} ${to}`);
  if(grade!==LOW)assert.ok(inside.includes(s.one('data-today-main')!)&&links.some(to=>/^\/sports\//.test(to)),'본게임 설명과 종목 수업');
 }
 // 시간·팀 수를 바꾸면 위의 제목과 계획이 바로 바뀐다.
 const a=await app('/today');a.show();const s=a.click(/^30분$/);assert.equal(s.h1,'오늘 수업 30분');assert.equal(a.settings()!.minutes,30);a.click(/^4팀$/);a.click(/^▶ 수업 시작$/);assert.equal(a.run()!.plan.settings.teams,4);
 // 머리글과 반 고르기까지 모두 그려도 하나다. '인터넷 없이 쓰기 준비'도 접은 칸 안에 있다.
 const html=await wholePage(gradeLessonPath(MID)),outside=html.replace(/<details[^>]*data-today-change[^]*?<\/details>/,'');assert.ok(outside.length<html.length);assert.doesNotMatch(html,/<details[^>]*data-today-change[^>]* open/);
 assert.deepEqual([...outside.matchAll(/<(?:button|a)[^>]*class="(?:[^"]*\s)?(?:primary|today-primary|ui-btn--primary)(?:\s[^"]*)?"[^>]*>([^]*?)<\/(?:button|a)>/g)].map(m=>textOf(m[1])),['▶ 수업 시작']);
 const page=read('src/presentation/TodayLesson.tsx'),setup=page.slice(page.indexOf('function TodaySetup'),page.indexOf('function LowGear'));
 assert.equal(setup.match(/<OfflineReady/g)!.length,1);assert.ok(setup.indexOf('<OfflineReady')>setup.indexOf('data-today-change')&&setup.indexOf('<OfflineReady')<setup.indexOf('</details>'));
});

// ── 수업 막대 ─────────────────────────────────

test('수업 막대: 시작하기 전과 기록한 뒤에는 다음 단계를 낮추고, 하는 중이거나 기록만 남았을 때는 낮추지 않는다',async()=>{
 let checked=0;
 for(const {id:grade} of TODAY_GRADES)for(let run=lesson(grade);currentStage(run)!.kind!=='reflect';run=advanceRun(run,'done',at(run.index*7+7))){
  const gameId=currentStage(run)!.gameId!,path=mainOf(gameId)?.kind==='tool'?`/hub/screen/${gameId}`:`/play/${gameId}`;
  for(const [phase,quiet] of [[undefined,true],['ready',true],['playing',false],['result',false],['recorded',true]] as const){
   const a=await app(path,{run,now:run.stageStartedAt+MIN});if(phase)a.env.activity={gameId,phase};
   const s=a.show('components/TodayLessonBar'),bar=s.all.find(n=>n.props.className==='today-bar')!;assert.equal(bar.props['data-quiet']===true,quiet,`${grade} ${gameId} ${phase}`);assert.equal('data-quiet' in bar.props&&bar.props['data-quiet']!==undefined,quiet);
   assert.equal(s.buttons.filter(n=>n.props.className==='today-bar-next').length,1);assert.equal(s.buttons.some(n=>/건너뛰기$/.test(textIn(n))),quiet,'낮춘 때에만 건너뛸 수 있다');checked++;
  }
  // 막대를 띄운 채로 놀이가 진행되면 따라 바뀐다.
  const a=await app(path,{run,now:run.stageStartedAt+MIN}),quietNow=(phase:string)=>{a.env.activity={gameId,phase};return !!a.show('components/TodayLessonBar').all.find(n=>n.props.className==='today-bar')!.props['data-quiet'];};
  assert.deepEqual(['ready','playing','result','recorded'].map(quietNow),[true,false,false,true]);
 }
 assert.ok(checked>=50);
 // 낮춘 모양은 테두리만이고, 낮추지 않은 바탕 모양은 채운 색이다. 막대는 어느 때나 같은 이름표(data-quiet)로만 고른다.
 const css=read('src/presentation/components/TodayLessonBar.css'),base=read('src/presentation/TodayLesson.css');
 assert.match(css,/\.today-bar\[data-quiet\] \.today-bar-next\{background:transparent;color:[^;}]+;border:1px solid [^;}]+/);assert.match(base,/\.today-bar \.today-bar-next\{border:0;background:var\(--ui-on-stage/);
});

// ── 1분 안내 ─────────────────────────────────

test('1분 안내 창은 저절로 뜨지 않는다: 주소에 guide=1이 있거나 다시 보기를 눌렀을 때만 뜬다',async()=>{
 const dialog=(s:Screen)=>s.all.filter(n=>n.props.role==='dialog').length;
 // 아무것도 저장하지 않은 기기의 오늘 수업, 하던 수업, 마친 수업 어디에서도.
 for(const path of ['/today',NEW_LESSON_PATH,gradeLessonPath(LOW),'/today?guide=0'])for(const run of [null,lesson(MID),finished(MID)])assert.equal(dialog((await app(path,{run,now:at(5)})).show()),0,`${path} ${run?.finishedAt}`);
 // 대표 게임 화면의 막대: 수업 중이든 아니든 안내를 띄우지도, 안내 파일을 받지도 않는다.
 for(const run of [null,lesson(MID),advanceRun(lesson(MID),'done',at(6))]){
  const a=await app(`/play/${currentStage(advanceRun(lesson(MID),'done',at(6)))!.gameId}`,{run,now:at(7)}),s=a.show('components/TodayLessonBar');assert.equal(dialog(s),0);assert.equal(s.has('data-mode')||s.all.some(n=>n.props.className==='today-bar'),!!run);
  assert.ok(![...a.env.loaded].some(n=>/QuickGuide/.test(n)),[...a.env.loaded].join());
 }
 // 열면 떠 있고, 닫으면 그대로 닫혀 있고, 다시 보기를 누를 때마다 다시 뜬다.
 for(const path of ['/today?guide=1',`${gradeLessonPath(HIGH)}&guide=1`]){
  const a=await app(path);assert.equal(dialog(a.show()),1,path);assert.match(a.show().text,/세 가지만 알면 바로 수업할 수 있어요/);assert.equal(dialog(a.click(/^알겠어요 · 닫기$/)),0,path);assert.equal(dialog(a.show()),0);
  for(let i=0;i<2;i++){assert.equal(dialog(a.click(/1분 안내 다시 보기$/)),1,path);assert.equal(dialog(a.click(/^알겠어요 · 닫기$/)),0);}
 }
 // 전에 안내를 봤는지 적어 두던 값은 이제 읽지도 쓰지도 않는다.
 const b=await app('/today');b.show();b.click(/1분 안내 다시 보기$/);b.click(/^알겠어요 · 닫기$/);assert.equal(b.saved.length,0);
});

// ── 없앤 화면의 주소 ─────────────────────────────

test('예전 /start-lesson 주소는 오늘 수업으로 이어지고, 앱 안에서는 아무도 그 주소로 보내지 않는다',()=>{
 const app=read('src/App.tsx'),route=/<Route path="\/start-lesson" element=\{(<[^]*?\/>)\} \/>/.exec(app)?.[1];
 assert.equal(route,'<MovedTo to="/today"/>');
 // 넘겨주는 조각을 그대로 돌려 본다: 붙어 있던 값을 들고, 뒤로 가기에 남지 않게 바꿔 놓는다.
 const source=/function MovedTo\([^]*?\n\}\n/.exec(app)![0],js=ts.transpileModule(`${source}\nreturn MovedTo;`,{compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,jsxFactory:'h'}}).outputText;
 const move=(search:string,hash='')=>(new Function('h','Navigate','useLocation',js)((type:unknown,props:unknown)=>({type,props}),'Navigate',()=>({search,hash})) as Fn)({to:'/today'});
 assert.deepEqual(move(''),{type:'Navigate',props:{to:'/today',replace:true}});assert.deepEqual(move('?choose=1'),{type:'Navigate',props:{to:'/today?choose=1',replace:true}});
 const files=readdirSync(new URL('../src',import.meta.url),{recursive:true,encoding:'utf8'}).filter(f=>/\.tsx?$/.test(f)).map(f=>`src/${f.replaceAll('\\','/')}`);
 for(const gone of ['presentation/StartLesson.tsx','presentation/components/LessonMethodLink.tsx','application/lessonStartPrefs.ts'])assert.ok(!files.includes(`src/${gone}`),gone);
 // 주소 자체는 화면 켜 두기 표와 오류 세기 표가 알고 있어야 한다(예전 바로가기로 들어오는 사람이 있다).
 assert.deepEqual(files.filter(f=>read(f).includes('/start-lesson')).sort(),['src/App.tsx','src/application/awakeRoutes.ts','src/domain/errorCounts.ts']);
});

test('예전 주소에 붙은 값(choose=1)으로 와도 오늘 수업이 그대로 열린다',async()=>{
 const a=await app('/today?choose=1',{saved:remembered({grade:HIGH})});assert.ok(isSetup(a.show()));assert.equal(a.show().picked[0],'5~6학년');
 assert.match((await app('/today?choose=1',{run:finished(MID),now:at(50)})).show().h1,/오늘 수업을 마쳤어요/,'새 수업을 짜러 온 주소가 아니다');
});

// ── 멈춘 놀이의 '이어서 하기' ─────────────────────────

test("멈춘 놀이의 '이어서 하기'는 바탕색과 글자색을 함께 정하고, 밝은 화면과 어두운 화면에서 모두 읽힌다",()=>{
 const css=read('src/presentation/ForestTheme.css'),lines=css.split('\n').filter(l=>/\.phone-play button\[aria-pressed=true\]/.test(l));assert.equal(lines.length,1);
 const body=/\{([^}]*)\}/.exec(lines[0])![1],value=(name:string)=>new RegExp(`(?:^|;)${name}:var\\((--[\\w-]+)\\)`).exec(body)?.[1];
 assert.equal(value('background'),'--forest-tint');assert.equal(value('color'),'--forest-ink','글자색을 빼면 주 버튼의 흰 글자가 옅은 바탕에 남는다');
 // 주 버튼(.pp-primary)의 색보다 뒤에 있고 더 자세히 고르므로 이 규칙의 두 색이 함께 쓰인다.
 assert.ok(css.indexOf(lines[0])>css.indexOf('.phone-play .pp-primary'));assert.match(lines[0],/^html\[data-design=forest\] \.phone-play button\[aria-pressed=true\]\{/);
 assert.match(read('src/presentation/components/minigames/common/PhonePlayClass.tsx'),/<button className=\{paused\?'pp-primary':'pc-pause'\} aria-pressed=\{paused\}[^\n]*>\{paused\?'이어서 하기':'잠깐 멈추기'\}<\/button>/);
 // 두 색의 대비: 토큰의 실제 값으로 잰다(밝은 화면, 어두운 화면).
 const alias=read('src/presentation/ApplicationPalette.css'),tokens=read('src/presentation/ui.css'),of=(name:string)=>{const ui=new RegExp(`${name}: var\\((--ui-[\\w-]+)\\)`).exec(alias)![1];return [...tokens.matchAll(new RegExp(`${ui}: (#[0-9a-f]{6});`,'g'))].map(m=>m[1]);};
 const light=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
 const back=of(value('background')!),ink=of(value('color')!);assert.equal(back.length,2);assert.equal(ink.length,2);
 for(const i of [0,1]){const [a,b]=[light(back[i]),light(ink[i])].sort((x,y)=>y-x),ratio=(a+.05)/(b+.05);assert.ok(ratio>=4.5,`${i?'어두운':'밝은'} 화면 ${ratio.toFixed(2)}`);}
});
