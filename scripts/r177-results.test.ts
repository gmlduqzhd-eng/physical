import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {READY_SIGNATURE_GAMES,getSignatureGame} from '../src/domain/signatureGames';
import {LOW_PLAY_BY_ID} from '../src/domain/lowPlays';
import {LOW_GRADE} from '../src/domain/lowGradeReview';
import {createFunState,reachedPlay,reduce} from '../src/domain/funLoop';
import {DEFAULT_TODAY,GYM_SPACE,advanceRun,buildTodayPlan,mainEnough,otherMains,startRun,type TodayRun,type TodayStage} from '../src/domain/todayLesson';

// round 177: 활동 끝 화면·대표 게임·1~2학년 그림 놀이. 선생님 화면은 묻지 않고 저절로 기록하며 단추를 두 개만 보이고, 나머지는 닫힌 '더보기'에 있다.
// 놀이 화면(GamePlayPage)·막대·저장소는 진짜를 쓰고, React와 시계만 흉내 내어 실제로 눌러 본다. 혼자 하기와 수업방 학생 폰은 전과 같아야 한다.
const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
type Any=any; // 가짜 React라 모양을 정하지 않는다.
const SRC=resolve(import.meta.dirname,'../src');
const compiled=new Map<string,string>();
/** 파일 중간의 import도 먼저 읽는다(CommonJS로 바꾸면 순서가 그대로 남아서 직접 올린다). */
const hoist=(src:string)=>{const imports:string[]=[];const body=src.replace(/^import [^;]*;/gm,m=>{imports.push(m);return '';});return `${imports.join('\n')}\n${body}`;};
const js=(file:string)=>{let out=compiled.get(file);if(out===undefined){out=ts.transpileModule(hoist(readFileSync(file,'utf8')).replaceAll('import.meta.env','({})'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;compiled.set(file,out);}return out;};
const find=(from:string,n:string)=>['.ts','.tsx','/index.ts'].map(x=>resolve(dirname(from),n.replace(/\.js$/,''))+x).find(existsSync);
/** 규칙(domain)은 그대로 쓰고, 화면과 저장소 파일만 탭마다 새로 읽어 돌린다. */
const plain=(file:string)=>/\/src\/(domain|data)\//.test(file)||/(expressionGamesData|curriculumGamesMeta|inGameMusic|voiceLines|stickFigureJoints)\.ts$/.test(file);
/** 수업과 상관없는 그림·도구 조각과 바깥 연결은 읽지 않는다(빈 것으로 둔다). */
const blanks=/\/(supabase|HeaderToolbar|ForestIdentity|MascotBadge|PhonePlayIcon|CooldownTimerModal|ActivityNote|DisplayButtons|GameResultDetailsView|KidFigure|StickFigure|TvVoiceToggle|LessonTimeFix|ReadyCountdownOverlay|activityStats|recentActivities)$/;
/** 화면과 상관없는 훅은 늘 같은 값을 돌려준다(아래 fake). */
const faked=/\/(soundEffects|useTvVoice|useModalDialog|useMediaQuery|ActivityPauseContext|useClassroomActivityStatus|BackgroundMusicContext|useSyncQueue|useGuidedSubmission|useVoiceCoach|useTamagotchi|useWakeLock|useMotionPermission|usePlayerProfile|displayPrefs|dockLayout|useTvModeExit|RemoteLink|lazyActivities)$/;
const rules=new Map<string,Any>();
const scan=async(file:string,seen=new Set<string>())=>{if(seen.has(file))return;seen.add(file);for(const [,n] of readFileSync(file,'utf8').matchAll(/from ['"](\.[^'"]+)['"]/g)){if(n.endsWith('.css')||blanks.test(n)||faked.test(n))continue;const at=find(file,n);if(!at)continue;if(plain(at)){if(!rules.has(at))rules.set(at,await import(at));}else await scan(at,seen);}};
for(const f of ['GamePlayPage','components/TodayLessonBar','components/low/LowPlay','components/minigames/signature/SignaturePlay'])await scan(`${SRC}/presentation/${f}.tsx`);

const START=new Date(2026,10,3,10,0).getTime(),MIN=60_000,ROOM='11111111-1111-4111-8111-111111111111';
const LOW='low-animal-parade',SIG='sig-signal-captain',WARM='phone-play-031';
const stages=(run:TodayRun,kind:TodayStage['kind'],id:string):TodayRun=>{const i=run.plan.stages.findIndex(s=>s.kind===kind);return {...run,plan:{...run.plan,stages:run.plan.stages.map((s,k)=>k===i?{...s,gameId:id,title:id}:s)}};};
/** 준비운동을 막 시작한 수업. */
const warmup=(id=WARM,grade=DEFAULT_TODAY.grade)=>stages(startRun(buildTodayPlan({...DEFAULT_TODAY,grade,space:GYM_SPACE},7),START),'warmup',id);
/** 준비운동 6분을 마치고 이 대표 게임을 본게임으로 시작한 수업. */
const main=(id=SIG)=>advanceRun(stages(startRun(buildTodayPlan({...DEFAULT_TODAY,grade:'3~4학년군',space:GYM_SPACE,mainId:id},7),START-6*MIN),'main',id),'done',START);

/** local: 이 기기에 미리 저장해 둔 것(반이 고른 판 규칙 등). */
function app(path:string,run:TodayRun|null=null,local:Record<string,string>={}){
 const env={now:START,path,log:[] as string[],uuid:0,bus:null as Any,results:[] as Any[],/** 준비물 없는 놀이가 알리는 결과. */phone:{amount:300,details:{participation:'performed',completion:'complete',totalTime:60}} as Any,classroom:[] as Any[]};
 const bag=(m=new Map<string,string>())=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}});
 const localStorage=bag(new Map(Object.entries(local))),sessionStorage=bag();if(run)sessionStorage.setItem('physical_today_run_v1',JSON.stringify(run));
 const sounds=new Proxy({},{get:(_,name:string)=>name==='msUntilSignalEnds'?()=>0:(...a:unknown[])=>{if(name.startsWith('sfx'))env.log.push([name,...a].join(':'));}});
 /** 탭 하나. 새로고침하면 저장소만 남기고 이것을 새로 만든다. */
 const tab=()=>{
  const timers=new Map<number,{at:number;ms:number;repeat:boolean;fn:Any}>(),cells=new Map<string,Any[]>(),loaded=new Map<string,Any>();
  let next=0,here:Any[]=[],cursor=0,dirty=true,effects:Any[]=[],seen=new Set<string>(),tree:Any[]=[];
  const same=(a:Any,b:Any)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
  const cell=(init:()=>Any)=>{const c=here,i=cursor++;if(!(i in c))c[i]=init();return [c,i] as const;};
  const useEffect=(fn:Any,deps?:Any[])=>{const [c,i]=cell(()=>({})),slot=c[i];if(slot.deps&&same(slot.deps,deps))return;slot.deps=deps;effects.push(()=>{slot.off?.();slot.off=fn();});};
  const memo=(fn:Any,deps:Any[])=>{const [c,i]=cell(()=>({})),slot=c[i];if(!('value' in slot)||!same(slot.deps,deps)){slot.value=fn();slot.deps=deps;}return slot.value;};
  const React={useEffect,useLayoutEffect:useEffect,useMemo:memo,useCallback:(fn:Any,deps:Any[])=>memo(()=>fn,deps),useId:()=>'id',Suspense:'fragment',
   useState:(init:Any)=>{const [c,i]=cell(()=>typeof init==='function'?init():init);return [c[i],(n:Any)=>{const v=typeof n==='function'?n(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
   useReducer:(reduce:Any,init:Any)=>{const [c,i]=cell(()=>init);return [c[i],(a:Any)=>{const v=reduce(c[i],a);if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
   useRef:(current:Any)=>{const [c,i]=cell(()=>({current}));return c[i];},
   useSyncExternalStore:(sub:Any,get:Any)=>{const [c,i]=cell(()=>null);if(!c[i])c[i]={off:sub(()=>{dirty=true;})};return get();}};
  const jsx=(type:Any,props:Any,key?:Any)=>({type,props,key}),none=()=>null,blank:Any=new Proxy({},{get:()=>none});
  const timer=(repeat:boolean)=>(fn:Any,ms:number)=>{timers.set(++next,{at:env.now+Math.max(1,ms),ms:Math.max(1,ms),repeat,fn});return next;},clear=(n:number)=>void timers.delete(n);
  const events=new Map<string,Set<Any>>(),listen={addEventListener(){},removeEventListener(){}},clock={setInterval:timer(true),setTimeout:timer(false),clearInterval:clear,clearTimeout:clear};
  const at=()=>new URL(env.path,'http://x'),location={get pathname(){return at().pathname;},get search(){return at().search;},hash:''};
  const window:Any={localStorage,sessionStorage,scrollTo(){},matchMedia:()=>({matches:false,...listen}),location,...clock,
   // 기록·수업이 바뀌었다는 알림은 진짜처럼 전한다(결과 화면이 방금 한 판을 세어 다음에 할 것을 권한다).
   addEventListener:(t:string,f:Any)=>void events.set(t,(events.get(t)??new Set<Any>()).add(f)),removeEventListener:(t:string,f:Any)=>void events.get(t)?.delete(f),dispatchEvent:(e:Event)=>{for(const f of [...events.get(e.type)??[]])f(e);return true;}},document={activeElement:null,body:{},hidden:false,visibilityState:'visible',documentElement:{dataset:{}},querySelector:none,getElementById:none,...listen};
  const node=(props:Any)=>({focus(){},closest:none,querySelector:none,contains:()=>false,getBoundingClientRect:()=>({height:0,width:0}),style:{setProperty(){},removeProperty(){}},open:!!props.open,removeAttribute(){}});
  // 화면과 상관없는 훅은 늘 같은 값을 돌려준다(기록·음악·계정).
  const quiet={status:'open',paused:false},voice={prefs:{on:false},status:'none',busy:()=>false,say:()=>false,stop(){},fresh(){}},music={enabled:false,volume:0,suspendLesson(){}},queue={enqueueAction:(a:Any)=>void env.classroom.push(a),queueLength:0,isOnline:true,storageAvailable:true,syncWarning:null},guided={enqueueCompletion(){},receipt:null,error:null,retry(){}},profile={addGameResult:(...a:Any[])=>void env.results.push({id:a[0],score:a[2],details:a[5]}),updateLatestRpe(){}},coach={speak:(t:string)=>void env.log.push(`말:${t}`)},pet={addXpAndCoins(){}},prefs={tvMode:false},motion={isGranted:true,requestPermission(){}};
  const fake:Record<string,Any>={
   soundEffects:sounds,useTvVoice:{useTvVoice:()=>voice,useBgmHold(){},tvAnnouncer:()=>({prefs:()=>voice.prefs,status:()=>'none'})},useModalDialog:{useModalDialog:()=>({current:null})},useMediaQuery:{useMediaQuery:()=>false},
   ActivityPauseContext:{useActivityPause:()=>false,ActivityPauseBoundary:'fragment',pauseNotice:()=>({})},useClassroomActivityStatus:{useClassroomActivityStatus:()=>quiet},BackgroundMusicContext:{useBackgroundMusic:()=>music},useSyncQueue:{useSyncQueue:()=>queue},
   useGuidedSubmission:{useGuidedSubmission:()=>guided},useVoiceCoach:{useVoiceCoach:()=>coach},useTamagotchi:{useTamagotchi:()=>pet},useWakeLock:{useWakeLock(){}},useMotionPermission:{useMotionPermission:()=>motion},usePlayerProfile:{usePlayerProfile:()=>profile},
   displayPrefs:{useDisplayPrefs:()=>prefs,getDisplayPrefs:()=>prefs,setTvMode(){}},dockLayout:{funDockHost:()=>({}),useDockInsets(){},useInertBehindStage(){}},useTvModeExit:{useTvModeExit(){}},
   // 휴대폰 리모컨: 연결은 그리지 않고, 휴대폰에서 온 명령이 들어오는 통로만 잡아 둔다.
   RemoteLink:{RemoteLink:(p:Any)=>{env.bus=p.bus;return null;}},
   // 준비물 없는 놀이는 화면이 따로 있어(다른 검사), 여기서는 '다 했다'고 알리는 단추로 대신한다.
   lazyActivities:new Proxy({},{get:(_,name:string)=>name==='LowPlay'?view('components/low/LowPlay'):name==='SignaturePlay'?view('components/minigames/signature/SignaturePlay'):name==='PhonePlay'||name==='PhonePlayAgain'||name==='StretchTimer'||name==='SafetyLesson'?FakePhone:none}),
  };
  const FakePhone=(p:Any)=>({type:'button',props:{onClick:()=>p.enqueueAction({payload:env.phone}),children:'놀이 끝'}});
  const load=(file:string):Any=>{
   if(loaded.has(file))return loaded.get(file);
   const exports:Any={};loaded.set(file,exports);
   const require=(n:string):Any=>{
    if(n==='react')return React;if(n==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};if(n==='react-dom')return {createPortal:(x:Any)=>x};
    if(n==='react-router-dom')return {Link:'a',Navigate:none,useNavigate:()=>(to:string)=>{env.path=to;dirty=true;},useLocation:()=>({...{pathname:at().pathname,search:at().search,hash:'',state:null}}),useParams:()=>({gameType:at().pathname.split('/').at(-1)}),useSearchParams:()=>[at().searchParams]};
    if(n.endsWith('.css'))return {};if(!n.startsWith('.')||blanks.test(n))return blank;
    if(faked.test(n))return fake[n.split('/').at(-1)!];
    const to=find(file,n);if(!to)throw Error(`${file}: ${n}`);return rules.get(to)??load(to);
   };
   vm.runInNewContext(js(file),{exports,require,console,URL,URLSearchParams,crypto:{randomUUID:()=>`uuid-${++env.uuid}`},performance:{now:()=>env.now},localStorage,sessionStorage,window,document,location,Element:class{},HTMLElement:class{},Event,CustomEvent,ResizeObserver:class{observe(){}disconnect(){}},getComputedStyle:()=>({getPropertyValue:()=>''}),...clock,Date:class extends Date{constructor(...a:Any[]){super(...(a.length?a:[env.now]) as [Any]);}static now(){return env.now;}}},{filename:file});
   return exports;
  };
  const view=(name:string)=>load(`${SRC}/presentation/${name}.tsx`)[name.split('/').at(-1)!];
  const expand=(n:Any,key:string):Any[]=>{
   if(n===null||n===undefined||typeof n==='boolean')return [];if(typeof n!=='object')return [String(n)];
   if(Array.isArray(n))return n.flatMap((x,i)=>expand(x,`${key}.${x?.key??i}`));
   const {type,props}=n;if(type==='fragment')return expand(props.children,key);
   if(typeof type==='function'){const id=`${key}/${type.name}:${n.key??''}`;seen.add(id);if(!cells.has(id))cells.set(id,[]);here=cells.get(id)!;cursor=0;return expand(type(props),id);}
   if(props.ref)props.ref.current??=node(props);
   return [{tag:type,props,kids:expand(props.children,`${key}/${type}`)}];
  };
  const text=(n:Any):string=>typeof n==='string'?n:n.kids.map(text).join('');
  const walk=(list:Any[]):Any[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
  const flush=()=>{for(let n=0;dirty;n++){assert(n<60,'끝없이 다시 그린다');dirty=false;effects=[];seen=new Set();
   tree=[...expand(jsx(view('components/TodayLessonBar'),{}),'bar'),...(/^\/(solo\/)?play\//.test(env.path)?expand(jsx(view('GamePlayPage'),{}),'page'):[])];
   // 화면에서 빠진 조각은 하던 일(타이머·알림)을 치운다.
   for(const [id,c] of [...cells])if(!seen.has(id)){cells.delete(id);for(const x of c)x?.off?.();}
   for(const e of effects)e();}};
  return {flush,tree:()=>{flush();return tree;},all:()=>{flush();return walk(tree);},walk,text,label:(n:Any)=>(n.props['aria-label']??text(n)).replace(/\s+/g,' ').trim(),
   run:(until:number)=>{flush();for(;;){const due=[...timers].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;const [n,t]=due;env.now=Math.max(env.now,t.at);if(t.repeat)t.at=env.now+t.ms;else timers.delete(n);t.fn();flush();}env.now=until;}};
 };
 let page=tab();page.flush();
 const cls=(n:Any)=>String(n.props.className??'').split(' '),control=(n:Any)=>['button','summary','a','input'].includes(n.tag);
 const at=(where?:string)=>where?page.all().filter(n=>cls(n).includes(where)):page.tree();
 /** 접지 않은 자리에 보이는 누를 것(닫힌 더보기 안은 뺀다). */
 const shown=(list:Any[]):Any[]=>list.flatMap(n=>typeof n==='string'?[]:[...(control(n)?[n]:[]),...shown(n.tag==='details'&&!n.props.open?n.kids.filter((k:Any)=>k.tag==='summary'):n.kids)]);
 const press=(q:RegExp|string,where?:string)=>{const list=(where?at(where).flatMap(n=>page.walk([n])):page.all()).filter(n=>n.tag==='button'&&(typeof q==='string'?q===page.label(n):q.test(page.label(n))));assert.equal(list.length,1,`단추 ${q}: ${list.length}개`);assert(!list[0].props.disabled,`막힌 단추 ${q}`);list[0].props.onClick({});page.flush();};
 /** 네모 칸을 켜거나 끈다(이름은 칸을 감싼 label의 글). */
 const check=(q:RegExp,where:string,on=true)=>{const l=at(where).flatMap(n=>page.walk([n])).filter(n=>n.tag==='label'&&q.test(page.text(n)));assert.equal(l.length,1,`칸 ${q}: ${l.length}개`);page.walk(l).find(n=>n.tag==='input')!.props.onChange({target:{checked:on}});page.flush();};
 return {env,press,check,seen:(where:string)=>at(where).flatMap(n=>shown(n.kids)).map(n=>page.label(n)),
  filled:(where:string)=>at(where).flatMap(n=>shown(n.kids)).filter(n=>cls(n).some(c=>['fun-primary','low-start','game-stage-primary'].includes(c))).map(n=>page.label(n)),
  /** 닫힌 '더보기' 안에 있는 것. */ folded:(where:string)=>at(where).flatMap(n=>page.walk([n])).filter(n=>n.tag==='details'&&!n.props.open).flatMap(d=>page.walk(d.kids.filter((k:Any)=>k.tag!=='summary')).filter(control)).map(n=>page.label(n)),
  text:(where:string)=>at(where).map(page.text).join(' '),has:(where:string)=>at(where).length>0,
  /** 온 화면에서 접지 않고 보이는 '다음 ▶'이 어디 것인지. */ nexts:()=>shown(page.tree()).filter(n=>'data-lesson-next' in n.props&&n.props['data-lesson-next']).map(n=>n.props['data-lesson-next']),
  phase:()=>page.all().find(n=>cls(n).includes('fun-arena'))?.props['data-phase'],
  remote:(cmd:Any)=>{env.bus.dispatch(cmd,'remote');page.flush();},
  wait:(ms:number)=>page.run(env.now+ms),sleep:(ms:number)=>{env.now+=ms;},reload:()=>{page=tab();page.flush();},go:(to:string)=>{env.path=to;page=tab();page.flush();},
  local:(key:string)=>JSON.parse(localStorage.getItem(key)??'null') as unknown,
  plays:()=>(JSON.parse(localStorage.getItem('physical_class_progress_v1')??'{"plays":[]}').plays as {id:string;at:number;play?:string}[]),votes:()=>localStorage.getItem('physical_class_progress_v1')??'',
  keys:()=>Array.from({length:sessionStorage.length},(_,i)=>sessionStorage.key(i)!),run:()=>JSON.parse(sessionStorage.getItem('physical_today_run_v1')!) as TodayRun};
}
type App=ReturnType<typeof app>;
const lesson=(id:string)=>`/play/${id}?returnTo=%2Ftoday`;

/* ── 1~2학년 그림 놀이 ── */
/** 그림 놀이 한 번: 동작마다 정한 시간을 다 하고 끝 화면까지 간다. */
const lowRound=(a:App)=>{for(let i=0;i<400&&!a.has('low-done');i++)a.wait(1000);assert(a.has('low-done'),'끝 화면까지 가지 못했다');a.wait(1000);};
const lowRun=()=>warmup(LOW,LOW_GRADE);
test("그림 놀이를 하는 동안: 멈춤과 다음 동작만 보이고, 이전·다시 보기는 '더보기' 안에 있다",()=>{
 const a=app(lesson(LOW),lowRun());a.press(/^▶ 시작/,'low-play');assert.deepEqual(a.seen('low-controls'),['더보기','⏸ 멈춤','바로 하기 →']);assert.deepEqual(a.folded('low-controls'),['← 이전','🔁 다시 보기']);
 a.press('바로 하기 →');assert.deepEqual(a.seen('low-controls'),['더보기','⏸ 멈춤','다음 동작 →'],"놀이의 '다음'은 수업의 '다음 ▶'과 이름이 다르다");
 a.press('다음 동작 →');assert.match(a.text('low-play'),new RegExp(LOW_PLAY_BY_ID.get(LOW)!.steps[1].cue));a.press('← 이전');assert.match(a.text('low-play'),new RegExp(LOW_PLAY_BY_ID.get(LOW)!.steps[0].cue),'접어 두어도 하는 일은 같다');
 assert.deepEqual(a.nexts(),['bar']);
});
test("수업 중 그림 놀이 끝: 별과 질문 아래 '한 번 더'와 '다음 ▶' 두 개뿐이고, '다음 ▶'이 도장을 한 번 찍고 다음 단계로 간다",()=>{
 const a=app(lesson(LOW),lowRun());a.press(/^▶ 시작/,'low-play');lowRound(a);
 assert.deepEqual(a.seen('low-done'),['🔁 한 번 더','다음 ▶']);assert.deepEqual(a.folded('low-done'),[]);assert.deepEqual(a.filled('low-done'),['🔁 한 번 더'],'계획한 횟수가 남으면 한 번 더를 권한다');assert.deepEqual(a.nexts(),['low'],"막대의 '다음 ▶'은 숨는다");
 assert(a.text('low-done').includes(LOW_PLAY_BY_ID.get(LOW)!.question));assert.doesNotMatch(a.text('low-done'),/기록하지 않고 나가기|다 했어요|👍|힘들었나요/);assert.deepEqual(a.plays(),[],'넘어가기 전에는 기록하지 않는다');
 a.press('🔁 한 번 더');assert(!a.has('low-done'));lowRound(a);assert.deepEqual(a.filled('low-done'),['다음 ▶'],'계획한 횟수를 다 했다');
 const before=a.run().index;a.press('다음 ▶');assert.deepEqual(a.plays().map(p=>p.id),[LOW],'두 번 해도 도장은 하나');assert.equal(a.run().index,before+1);assert.equal(a.run().results.at(-1)!.status,'done');assert.doesNotMatch(a.env.path,new RegExp(LOW));
 assert.equal(a.env.results[0].details.participation,'performed');assert.equal(a.env.results[0].details.completion,'complete');
});
test("활동 목록에서 연 그림 놀이 끝: '도장 찍기'와 '한 번 더'. 찍으면 도장판과 👍👎 한 번, 두 단추, 닫힌 '더보기'",()=>{
 const a=app(`/play/${LOW}`);a.press(/^▶ 시작/,'low-play');lowRound(a);assert.deepEqual(a.seen('low-done'),['도장 찍기','🔁 한 번 더','더보기']);assert.deepEqual(a.filled('low-done'),['도장 찍기']);assert.deepEqual(a.folded('low-done'),['기록하지 않고 나가기']);
 a.press('도장 찍기');assert.deepEqual(a.plays().map(p=>p.id),[LOW]);assert.match(a.text('stamp-board'),/도장 1개를 모았어요/);
 assert.deepEqual(a.seen('game-result-card'),['👍 또 할래요','👎 별로였어요','🔁 한 번 더','활동 목록으로','더보기']);assert.deepEqual(a.filled('game-result-card'),['🔁 한 번 더']);
 a.press('🔁 한 번 더','game-result-card');assert(!a.has('game-result-card'));assert(a.has('low-intro')||a.has('low-stage'));
});
test('혼자 하기와 수업방 학생 폰의 그림 놀이는 전과 같다',()=>{
 for(const path of [`/solo/play/${LOW}`,`/play/${LOW}?room=${ROOM}&group=${ROOM}`]){
  const a=app(path,lowRun());a.press(/^▶ 시작/,'low-play');assert.deepEqual(a.seen('low-controls'),['← 이전','🔁 다시 보기','⏸ 멈춤','바로 하기 →'],path);a.press('바로 하기 →');assert(a.seen('low-controls').includes('다음 →'),path);lowRound(a);
  assert.deepEqual(a.seen('low-done'),['다 했어요','🔁 조금 어렵게 한 번 더','기록하지 않고 나가기'],path);a.press('다 했어요');assert.deepEqual(a.plays(),[],'반 기록에는 넣지 않는다');assert(!a.has('stamp-board')&&!a.has('game-result-fold')&&!a.has('class-feedback'),path);
  assert(a.seen('game-result-card').some(t=>t==='다시 하기'),path);assert(a.seen('game-result-card').some(t=>/힘들|쿨다운|상세/.test(t)),`${path}: 접지 않는다`);
 }
});

test('한 동작도 하지 않고 넘기기만 한 놀이는 도장 없이 넘어간다. 끝내기를 두 번 눌러도 끝 화면은 남는다',()=>{
 const a=app(lesson(LOW),lowRun()),steps=LOW_PLAY_BY_ID.get(LOW)!.steps.length;a.press(/^▶ 시작/,'low-play');
 for(let i=0;i<steps*2&&!a.has('low-done');i++)a.press(/^(바로 하기|다음 동작) →$|^끝내기/,'low-controls');
 assert(a.has('low-done'));assert.match(a.text('low-done'),/여기까지 해요/);assert.match(a.text('low-done'),/번 가운데 0번 했어요/,'하지 않은 판은 횟수로 세지 않는다');const before=a.run().index;
 a.press('다음 ▶');assert.equal(a.run().index,before,'끝내기를 두 번 누른 것이다');a.press('🔁 한 번 더');assert(a.has('low-done'));
 a.wait(1000);a.press('다음 ▶');assert.equal(a.run().index,before+1);assert.deepEqual(a.plays(),[]);
});

test("활동 목록에서 연 놀이는 선생님이 '도장 찍기'를 누르면 동작을 일찍 넘겼어도 한 판으로 남는다",()=>{
 const a=app(`/play/${LOW}`),steps=LOW_PLAY_BY_ID.get(LOW)!.steps.length;a.press(/^▶ 시작/,'low-play');
 for(let i=0;i<steps*2&&!a.has('low-done');i++)a.press(/^(바로 하기|다음 동작) →$|^끝내기/,'low-controls');
 a.wait(1000);a.press('도장 찍기');assert.deepEqual(a.plays().map(p=>p.id),[LOW]);
});

/* ── 결과 카드 ── */
test("수업 중 결과 카드: 활동 이름·마쳤어요·시간 한 줄과 두 단추뿐. 점수·힘든 정도·👍👎는 없고 자세한 결과는 '더보기' 안에 있다",()=>{
 const a=app(lesson(WARM),warmup());a.wait(3*MIN);a.press('놀이 끝');
 assert.deepEqual(a.seen('game-result-card'),['🔁 한 번 더','다음 ▶','더보기']);assert.deepEqual(a.filled('game-result-card'),['🔁 한 번 더']);assert.deepEqual(a.folded('game-result-card'),['과제별 기록 자세히 보기'],'끝난 놀이 화면에는 볼 것이 없어 여는 단추를 두지 않는다');assert.deepEqual(a.nexts(),['card']);
 const text=a.text('game-result-card');assert.match(text,/활동을 마쳤어요!/);assert.match(text,/분 했어요 · 계획 \d+분/);assert.doesNotMatch(text,/점수|최고 기록|힘들었나요|쿨다운|👍|👎|잘 맞았나요|발자국|내 기록 확인|\[\d체/);
 assert.deepEqual(a.plays().map(p=>p.id),[WARM]);
 a.press('🔁 한 번 더');assert(!a.has('game-result-card'));a.wait(3*MIN);a.press('놀이 끝');assert.equal(a.plays().length,2);assert.equal(new Set(a.plays().map(p=>p.play)).size,2);assert.deepEqual(a.filled('game-result-card'),['다음 ▶'],'계획한 시간을 다 썼다');
 const before=a.run().index;a.press('다음 ▶');assert.equal(a.run().index,before+1);assert.equal(a.run().results.at(-1)!.status,'done');assert.equal(a.plays().length,2,'넘어갈 때 또 기록하지 않는다');
});
test("'다음 ▶'을 두 번 빠르게 눌러도 한 단계만 넘어간다",()=>{
 const a=app(lesson(WARM),warmup());a.wait(3*MIN);a.press('놀이 끝');const before=a.run().index;a.press('다음 ▶');
 // 넘어간 화면에서도 같은 자리에 '다음 ▶'이 있을 수 있다.
 if(a.nexts().length)a.press('다음 ▶');assert.equal(a.run().index,before+1);
});
test("상세 결과를 보는 동안에는 카드가 없으니 막대의 '다음 ▶'이 나온다",()=>{
 const a=app(lesson('stretch'),warmup('stretch'));a.wait(MIN);a.press('놀이 끝');a.press('게임 상세 결과 보기');assert(!a.has('game-result-card'));assert.deepEqual(a.nexts(),['bar']);a.press('점수 화면');assert.deepEqual(a.nexts(),['card']);
});
test("활동 목록에서 연 결과 카드: 👍👎 한 번, 채운 '한 번 더', '활동 목록으로'. 점수·힘든 정도와 그 밖의 것은 모두 '더보기' 안에 있다",()=>{
 for(const run of [null,main()]){ // 수업 중이라도 지금 단계의 활동이 아니면 따로 연 활동이다.
  const a=app(`/play/${WARM}`,run);a.press('놀이 끝');assert.deepEqual(a.seen('game-result-card'),['👍 또 할래요','👎 별로였어요','🔁 한 번 더','활동 목록으로','더보기']);assert.deepEqual(a.filled('game-result-card'),['🔁 한 번 더']);
  const more=a.folded('game-result-card');for(const x of [/너무 쉬움/,/매우 힘듦/,/쿨다운/,/과제별 기록/,/내 기록 확인/,/활동 발자국/])assert(more.some(t=>x.test(t)),`${x} 없음: ${more}`);
  assert.match(a.text('game-result-card'),/최고 기록/);a.press('👍 또 할래요');assert(a.votes().includes(a.plays()[0].play!)&&/"up"/.test(a.votes()),'반응은 이 판에 붙는다');
  a.press('활동 목록으로','game-result-card');assert.equal(a.env.path,'/hub');assert.equal(a.plays().length,1);
 }
});
test("거의 움직이지 않고 넘기기만 한 놀이는 우리 반 기록에 넣지 않고, 그렇다고 알린다",()=>{
 const a=app(lesson(WARM),warmup());a.env.phone={amount:0,details:{participation:'observed',completion:'partial',totalTime:0}};a.press('놀이 끝');assert.deepEqual(a.plays(),[]);assert.match(a.text('game-result-card'),/움직인 시간이 거의 없어 기록하지 않았어요/);
 a.press('다음 ▶');assert.deepEqual(a.plays(),[]);
});
test("안전 교실은 읽고 확인한 것만으로도 우리 반 기록에 남는다: 움직임을 재는 활동이 아니다",()=>{
 const a=app('/play/water-rescue-throw');a.env.phone={amount:300,details:{learning:{confirmed:3,total:3,source:'safety'},participation:'observed',completion:'complete',totalTime:0}};a.press('놀이 끝');assert.deepEqual(a.plays().map(p=>p.id),['water-rescue-throw']);assert.doesNotMatch(a.text('game-result-card'),/기록하지 않았어요/);
});
test('혼자 하기와 수업방 학생 폰의 결과 카드는 전과 같다: 접지 않고, 반응·수업 단추가 없다',()=>{
 const solo=app(`/solo/play/${WARM}`,warmup());solo.press('놀이 끝');assert.deepEqual(solo.seen('game-result-card').slice(0,2),['다시 하기','활동 목록으로']);assert.match(solo.text('game-result-card'),/이번 점수/);assert(solo.seen('game-result-card').some(t=>/너무 쉬움/.test(t)));
 const room=app(`/play/${WARM}?room=${ROOM}&group=${ROOM}`,warmup());room.press('놀이 끝');assert.match(room.text('game-result-card'),/오늘 얻은 점수/);assert(room.seen('game-result-card').includes('다시 하기')&&room.seen('game-result-card').includes('홈으로'));assert.equal(room.env.classroom.length,1,'모둠 점수는 그대로 보낸다');
 for(const a of [solo,room]){assert(!a.has('game-result-fold')&&!a.has('class-feedback'));assert.doesNotMatch(a.text('game-result-card'),/다음 ▶|한 번 더|👍/);assert.deepEqual(a.plays(),[]);}
});

/* ── 대표 게임 ── */
const begin=(a:App)=>{a.press('▶ 시작','fun-intro');assert.equal(a.phase(),'tutorial','시범을 거치지 않고 연습 판으로 간다');};
/** 준비운동으로만 하는 놀이(깜짝 얼음)의 본 판은 '본게임'이라고 하지 않는다. */
const startName=(a:App)=>getSignatureGame(a.env.path.split('?')[0].split('/').at(-1))!.warmupOnly?/놀이 시작/:/본게임 시작/;
const toMain=(a:App)=>{begin(a);a.press(startName(a),'fun-controls');assert.equal(a.phase(),'play');a.wait(1000);};
/** 시간이 다 되어 결과까지 간다. */
const toResult=(a:App)=>{for(let i=0;i<600&&a.phase()!=='result';i++)a.wait(1000);assert.equal(a.phase(),'result');a.wait(100);};
test("대표 게임 시작 화면: 규칙과 '▶ 시작' 하나. 팀 수·앉아서 하기·시범·안내는 '더보기' 안에 있고, 규칙은 한 번만 보인다",()=>{
 for(const g of READY_SIGNATURE_GAMES){
  const a=app(lesson(g.id),main(g.id)),seen=a.seen('fun-intro').filter(t=>t!=='오늘 수업으로');assert.deepEqual(seen,['▶ 시작','더보기'],g.id);assert.deepEqual(a.filled('fun-intro'),['▶ 시작'],g.id);
  const more=a.folded('fun-intro');assert.equal(more[0],'시범 보고 시작');assert.match(a.text('fun-options'),/앉아서 하기[\s\S]*단축키[\s\S]*안전/);
  // round 180: 점수판을 고르는 놀이(신호 대장)는 점수판을 켤 때만 팀 수와 점수 기준을 보인다.
  if(getSignatureGame(g.id)!.scoreboard==='optional'){assert.match(a.text('fun-options'),/점수판 켜기/);assert(!more.some(t=>/팀 ?수|4팀/.test(t)),g.id);assert.doesNotMatch(a.text('fun-options'),/점수 기준|1~4 팀|모든 팀 \+1|황금 신호/);a.check(/^점수판 켜기/,'fun-options');}
  // 점수가 없는 놀이(깜짝 얼음)는 팀 수도 점수 기준도 묻지 않는다.
  if(getSignatureGame(g.id)!.scoreboard==='none'){assert(!more.some(t=>/팀/.test(t)),g.id);assert.doesNotMatch(a.text('fun-options'),/점수|팀|황금 신호/);}
  else{assert(a.folded('fun-intro').some(t=>/4팀/.test(t)),g.id);assert.match(a.text('fun-options'),/앉아서 하기[\s\S]*점수 기준[\s\S]*단축키[\s\S]*안전/,g.id);}
  for(const r of getSignatureGame(g.id)!.rules)assert.equal(a.text('fun-intro').split(r).length,2,`${g.id}: ${r}`);
  const demo=app(lesson(g.id),main(g.id));demo.press('시범 보고 시작');assert.equal(demo.phase(),'demo','시범은 고르면 볼 수 있다');
 }
});
test("대표 게임을 하는 동안: 줄에는 다음·일시정지와 그 놀이의 단추만. 모든 팀 +1·깜짝 이벤트·끝내기는 '더보기' 안에 있다",()=>{
 for(const g of READY_SIGNATURE_GAMES){
  const a=app(lesson(g.id),main(g.id));toMain(a);const row=a.seen('fun-controls'),more=a.folded('fun-controls');
  assert.match(row[0],g.timing.climax?/^⏭ 마지막 승부로/:/^⏭ 결과 발표/);assert.match(row[1],/^⏸ 일시정지/);assert.equal(row.at(-1),'더보기');assert(row.length<=4,`${g.id}: ${row}`);assert(!row.some(t=>/모든 팀|깜짝|끝내기/.test(t)),g.id);
  assert.equal(more.some(t=>/깜짝 이벤트/.test(t)),g.surprises?.play.length!==0,`${g.id}: 깜짝 이벤트가 있는 놀이에만 단추를 둔다`);assert(more.at(-1)==='■ 끝내기',`${g.id}: ${more}`);assert.deepEqual(a.nexts(),['bar']);
 }
});
test("끝까지 한 판: 결과가 열리면 저절로 한 번 기록하고, 묻지 않고 '한 판 더'와 '다음 ▶'만 보인다",()=>{
 const a=app(lesson(SIG),main());toMain(a);assert.deepEqual(a.plays(),[]);toResult(a);
 assert.deepEqual(a.plays().map(p=>p.id),[SIG]);assert.equal(a.env.results.length,1);assert.equal(a.env.results[0].details.completion,'complete');assert.equal(a.env.results[0].details.participation,'performed');
 assert.deepEqual(a.seen('fun-result'),['🔁 한 판 더','다음 ▶','더보기']);assert.deepEqual(a.filled('fun-result'),['🔁 한 판 더']);assert.deepEqual(a.nexts(),['game']);
 const text=a.text('fun-result');assert.match(text,/이야기 나누기/);assert.doesNotMatch(text,/모두 참여했어요|쉬면서 지켜본|기록하기|👍|👎|힘들었나요/);
 assert.match(a.text('fun-result-more'),/배운 것[\s\S]*다음 도전[\s\S]*다른 본게임 고르기/);assert(a.folded('fun-result').length>=2,'다른 본게임은 더보기 안에 있다');
 // 결과 발표 소리를 '참 잘했어요' 같은 기록 소리로 덮지 않는다.
 assert(!a.env.log.some(x=>x.startsWith('말:')||x==='sfxSuccess'),a.env.log.join());
 a.wait(5*MIN);a.reload();a.wait(1000);assert.equal(a.plays().length,1,'결과에서 새로고침해도 또 기록하지 않는다');assert(!a.has('fun-resume'),'기록한 판은 이어 하기로 남지 않는다');
});
test("한 판 더: 다음 판도 저절로 한 번 기록하고, 판마다 번호가 다르다. '다음 ▶'은 한 단계 넘어가며 이어 할 판을 지운다",()=>{
 const a=app(lesson(SIG),main());toMain(a);toResult(a);a.press('🔁 한 판 더');assert.equal(a.phase(),'tutorial');a.press(/본게임 시작/,'fun-controls');a.wait(1000);toResult(a);
 assert.equal(a.plays().length,2);assert.equal(new Set(a.plays().map(p=>p.play)).size,2);const before=a.run().index;a.press('다음 ▶');
 assert.equal(a.run().index,before+1);assert.equal(a.run().results.at(-1)!.status,'done');assert.equal(a.plays().length,2);assert.doesNotMatch(a.env.path,/sig-/);assert(!a.keys().some(k=>/fun-session/.test(k)),a.keys().join());
});
// round 181: 둘째 판부터 판 규칙이 붙고, 같은 본게임을 두 판 하면 결과의 큰 단추가 다른 본게임을 권한다.
test("같은 본게임 두 판: 둘째 판에는 판 규칙이 붙고, 결과의 채운 단추는 '다른 놀이로' 하나다. 누르면 권한 본게임이 열린다",()=>{
 const a=app(lesson(SIG),main());toMain(a);assert(!a.has('fun-twist'),'첫 판에는 규칙이 없다');toResult(a);
 assert.deepEqual(a.filled('fun-result'),['🔁 한 판 더'],'한 판만 했으면 전과 같다');a.press('🔁 한 판 더');
 const rule=a.text('fun-twist');assert.match(rule,/^이번 판은 이렇게 .+요\.$/);a.reload();a.press('⏯ 이어 하기');assert.equal(a.text('fun-twist'),rule,'새로고침해 이어 해도 같은 규칙이다');a.press('▶ 다시 시작 (P)');
 a.press(/본게임 시작/,'fun-controls');a.wait(1000);assert.match(a.text('fun-twist'),/^이번 판은 이렇게 /);assert(a.text('fun-twist').length<rule.length,'본게임부터는 이름만 작게');toResult(a);
 const seen=a.seen('fun-result'),other=otherMains(a.run(),3,SIG)[0];assert.deepEqual(seen,[`다른 놀이로 · ${other.emoji} ${other.name}`,'🔁 한 판 더','다음 ▶','더보기']);assert.deepEqual(a.filled('fun-result'),[seen[0]]);assert.deepEqual(a.nexts(),['game']);
 a.press(seen[0]);assert.match(a.env.path,new RegExp(`/${other.id}\\?`));assert.deepEqual(a.run().extraMains,[other.id]);assert.equal(a.plays().length,2);
 // 새 판을 하기에 시간이 모자라면 두 판을 했어도 전처럼 '다음 ▶'을 채운다.
 const late=app(lesson(SIG),main());toMain(late);toResult(late);late.press('🔁 한 판 더');late.press(/본게임 시작/,'fun-controls');late.wait(1000);late.sleep(20*MIN);toResult(late);assert(mainEnough(late.run(),2,late.env.now));assert.deepEqual(late.filled('fun-result'),['다음 ▶']);assert(!late.seen('fun-result').some(t=>/다른 놀이로/.test(t)));
 // 수업 밖에서는 규칙만 붙고 다른 놀이를 권하지 않는다.
 const out=app(`/play/${SIG}`);toMain(out);toResult(out);out.press('🔁 한 판 더');assert(out.has('fun-twist'));out.press(/본게임 시작/,'fun-controls');out.wait(1000);toResult(out);assert.deepEqual(out.filled('fun-result'),['🔁 한 판 더']);assert(!out.seen('fun-result').some(t=>/다른 놀이로/.test(t)));
});
test("지난 시간에 반이 고른 규칙: 수업 본게임의 첫 판에 '우리 반이 고른 규칙'으로 붙고, 그 판을 기록하면 다시 붙지 않는다",()=>{
 const KEY='physical_class_twist_v1',pick={game:SIG,rule:'quiet',at:START-7*24*60*MIN},ours={...main(),cls:'default'};
 const a=app(lesson(SIG),ours,{[KEY]:JSON.stringify(pick)});begin(a);
 assert.equal(a.text('fun-twist'),'우리 반이 고른 규칙 말 없이 해요. 모일 때도 손짓으로 불러요.');a.press(startName(a),'fun-controls');a.wait(1000);assert.equal(a.text('fun-twist'),'우리 반이 고른 규칙 말 없이');
 assert.deepEqual(a.local(KEY),pick,'기록하기 전에는 그대로다');toResult(a);assert.deepEqual(a.local(KEY),{...pick,used:true});
 // 다음 판에는 보통 판 규칙이 붙고, 방금 한 규칙과는 다르다.
 a.press('🔁 한 판 더');assert.match(a.text('fun-twist'),/^이번 판은 이렇게 /);assert.doesNotMatch(a.text('fun-twist'),/말 없이 해요/);
 // 연습만 하고 끝낸 판은 기록하지 않으니 쓴 것이 아니다: 다시 해도 같은 규칙이 붙는다.
 const b=app(lesson(SIG),ours,{[KEY]:JSON.stringify(pick)});begin(b);b.press('■ 끝내기','fun-controls');b.press('■ 한 번 더 누르면 끝나요','fun-controls');b.wait(1000);assert.equal(b.phase(),'result');assert.deepEqual(b.local(KEY),pick);
 b.press('🔁 한 판 더');assert.equal(b.text('fun-twist'),'우리 반이 고른 규칙 말 없이 해요. 모일 때도 손짓으로 불러요.');
 // 붙이지 않는 수업: 기록이 없는 기기, 이미 쓴 규칙, 다른 놀이의 규칙, 이 수업에서 방금 고른 규칙, 여러 차시 계획으로 연 수업, 앞 수업을 이어받은 수업, 다른 반의 수업, 수업 밖.
 const none=(run:TodayRun|null,stored:unknown,path=lesson(SIG))=>{const c=app(path,run,stored?{[KEY]:JSON.stringify(stored)}:{});begin(c);assert(!c.has('fun-twist'),JSON.stringify([run&&{...run,plan:0},stored]));};
 none(ours,null);none(ours,{...pick,used:true});none(ours,{...pick,game:'sig-boss-raid',rule:'count'});none(ours,{...pick,at:START+MIN});
 none({...ours,planKey:'default|/today?week=1'},pick);none({...ours,keptAt:START},pick);none({...ours,cls:'other'},pick);none(main(),pick);none(null,pick,`/play/${SIG}`);
});
test('새로고침해서 이어 한 판도 한 번만 기록한다',()=>{
 const a=app(lesson(SIG),main());toMain(a);a.wait(20_000);a.reload();assert(a.has('fun-resume'));assert.deepEqual(a.filled('fun-intro'),['⏯ 이어 하기'],'채운 단추는 하나');a.press('⏯ 이어 하기');assert.equal(a.phase(),'play');a.press('▶ 다시 시작 (P)');toResult(a);assert.equal(a.plays().length,1);assert.equal(a.env.results.length,1);
});
test("끝내기는 한 번 더 물어 누르고, '일부 완료'로 한 번 남는다. 휴대폰 리모컨으로 끝내도 같다",()=>{
 const a=app(lesson(SIG),main());toMain(a);a.wait(6000);a.press('■ 끝내기');assert.equal(a.phase(),'play');assert.match(a.text('fun-skip-hint'),/한 번 더 누르면 판이 끝나요/);a.press('■ 한 번 더 누르면 끝나요');assert.equal(a.phase(),'result');a.wait(100);
 const b=app(lesson(SIG),main());toMain(b);b.wait(6000);b.remote({type:'end'});assert.equal(b.phase(),'result');b.remote({type:'end'});b.remote({type:'next'});b.wait(1000);
 for(const x of [a,b]){assert.equal(x.plays().length,1);assert.equal(x.env.results[0].details.completion,'partial');assert.match(x.text('fun-result'),/일부 완료/);assert.deepEqual(x.seen('fun-result'),['🔁 한 판 더','다음 ▶','더보기']);}
});
test("연습 판만 하고 끝내면 기록하지 않는다. '다음 ▶'으로 넘어가도 그렇다",()=>{
 const a=app(lesson(SIG),main());begin(a);a.press('■ 끝내기');a.press('■ 한 번 더 누르면 끝나요');a.wait(1000);assert.equal(a.phase(),'result');assert.deepEqual(a.plays(),[]);assert.match(a.text('fun-result'),/연습 판은 기록하지 않아요/);assert.deepEqual(a.seen('fun-result'),['🔁 한 판 더','다음 ▶','더보기']);assert.deepEqual(a.filled('fun-result'),['🔁 한 판 더'],'본게임은 연습만 하고 건너뛰게 권하지 않는다');
 a.press('다음 ▶');assert.deepEqual(a.plays(),[]);assert.deepEqual(a.env.results,[]);
});
test("본게임에 들어가자마자(5초 안에) 끝낸 판은 연습만 한 것으로 본다: 저절로 '했어요'로 남지 않는다",()=>{
 const a=app(lesson(SIG),main());toMain(a);a.wait(2000);a.press('■ 끝내기');a.press('■ 한 번 더 누르면 끝나요');a.wait(1000);
 assert.equal(a.phase(),'result');assert.match(a.text('fun-result'),/연습만 했어요/);assert.doesNotMatch(a.text('fun-result'),/우승|일부 완료/);assert.deepEqual(a.plays(),[]);assert.deepEqual(a.env.results,[]);
 // 혼자 하거나 학생이 여는 화면은 스스로 기록하므로 그대로 둔다(minMainMs가 없으면 예전과 같다).
 const s=createFunState({teams:2,timing:{demo:5,tutorial:15,play:60,climax:15,cueSeconds:5},skipDemo:true});assert.equal(reachedPlay(reduce(reduce(s,{type:'next'}),{type:'end'})),true);
});
test('⏭로 빠르게 넘긴 판도 하지 않은 판이다: 본게임과 마지막 승부를 더해 5초가 안 되면 연습만 한 것으로 본다',()=>{
 const timing={demo:5,tutorial:15,play:60,climax:15,cueSeconds:5},pass=(s:ReturnType<typeof createFunState>,ms:number)=>{for(let t=0;t<ms;t+=100)s=reduce(s,{type:'tick',ms:100});return s;},start=()=>reduce(createFunState({teams:2,timing,skipDemo:true,minMainMs:5000}),{type:'next'});assert.equal(start().phase,'play');
 const skim=(playMs:number,climaxMs:number,last:'next'|'end')=>{let s=pass(start(),playMs);s=reduce(s,{type:'score',team:0,delta:1});s=reduce(s,{type:'next'});assert.equal(s.phase,'climax');s=pass(s,climaxMs);return reduce(s,{type:last});};
 for(const last of ['next','end'] as const){const short=skim(1000,1000,last),long=skim(3000,2500,last);assert.equal(reachedPlay(short),false,last);assert.deepEqual([...short.scores],[0,0]);assert.equal(reachedPlay(long),true,last);assert.deepEqual([...long.scores],[1,0]);}
 // 시간을 다 채우고 저절로 넘어온 마지막 승부는 바로 끝내도 한 판이다. 예전에 적어 둔(시간이 없는) 판도 그대로 인정한다.
 let full=start();for(let i=0;i<700&&full.phase==='play';i++)full=reduce(full,{type:'tick',ms:100});assert.equal(full.phase,'climax');assert.equal(reachedPlay(reduce(full,{type:'end'})),true);assert.equal(reachedPlay(reduce({...full,mainMs:undefined},{type:'next'})),true);
});
test("막대의 '다음 ▶'으로 하던 게임을 두고 넘어가면 이어 할 판을 남기지 않는다: 다음 반에 '이어 하기'가 나오지 않게",()=>{
 const a=app(lesson(SIG),main());toMain(a);a.wait(20_000);assert(a.keys().some(k=>/fun-session/.test(k)));
 a.press('다음 ▶');assert.match(a.text(),/그냥 넘어가면 기록되지 않아요/);a.wait(1000);a.press('다음 ▶');assert.doesNotMatch(a.env.path,/sig-/);assert(!a.keys().some(k=>/fun-session/.test(k)),a.keys().join());assert.deepEqual(a.plays(),[]);
});
test("준비운동으로 연 깜짝 얼음: 한 번 하면 저절로 기록하고, 다른 준비운동처럼 계획한 횟수를 알려 준다. '한 판 더'와 '다른 본게임'은 나오지 않는다",()=>{
 const ID='sig-surprise-freeze',a=app(lesson(ID),warmup(ID));toMain(a);assert.deepEqual(a.nexts(),['bar']);toResult(a);
 assert.deepEqual(a.plays().map(p=>p.id),[ID]);assert.deepEqual(a.seen('fun-result'),['🔁 한 번 더','다음 ▶','더보기']);assert.deepEqual(a.filled('fun-result'),['🔁 한 번 더']);assert.deepEqual(a.nexts(),['game']);
 // 결과 카드(LessonAgainCard)의 한 줄과 같은 말이다.
 assert.match(a.text('fun-result'),/분 했어요 · 계획 \d+분/);assert.doesNotMatch(a.text('fun-result'),/한 판 더|다른 본게임|본게임/);assert(!a.folded('fun-result').some(t=>/본게임/.test(t)));
 a.press('🔁 한 번 더');toMain2(a);toResult(a);assert.equal(a.plays().length,2);assert.equal(new Set(a.plays().map(p=>p.play)).size,2);assert.deepEqual(a.filled('fun-result'),['다음 ▶'],'계획한 두 번을 다 했다');
 const before=a.run().index;a.press('다음 ▶');assert.equal(a.run().index,before+1);assert.equal(a.run().results.at(-1)!.status,'done');assert.equal(a.plays().length,2,'넘어갈 때 또 기록하지 않는다');
 // 늦게 시작해 시간을 다 썼으면 한 번만 하고 넘어간다.
 const late=app(lesson(ID),warmup(ID));late.sleep(5*MIN);late.reload();toMain(late);toResult(late);assert.deepEqual(late.filled('fun-result'),['다음 ▶']);
 // 연습만 하고 끝내면 기록하지 않는다. 그냥 넘어가도 했다고 남지 않는다.
 const b=app(lesson(ID),warmup(ID));begin(b);b.press('■ 끝내기');b.press('■ 한 번 더 누르면 끝나요');b.wait(1000);assert.deepEqual(b.plays(),[]);assert.match(b.text('fun-result'),/연습 판은 기록하지 않아요\. 끝까지 하면/);assert.doesNotMatch(b.text('fun-result'),/본게임/);assert.deepEqual(b.filled('fun-result'),['다음 ▶'],'눌러서 넘긴 사람은 다음으로 가려던 것이다');
});
const toMain2=(a:App)=>{assert.equal(a.phase(),'tutorial');a.press(startName(a),'fun-controls');a.wait(1000);};
test("새 판을 하기에 시간이 모자라면 '다음 ▶'을 채운다. 채운 단추는 늘 하나다",()=>{
 const a=app(lesson(SIG),main());a.sleep(24*MIN);a.reload();toMain(a);toResult(a);assert(mainEnough(a.run(),1,a.env.now));assert.deepEqual(a.filled('fun-result'),['다음 ▶']);
});
test("활동 목록에서 연 대표 게임: 저절로 기록하고 👍👎를 한 번 묻는다. 나가는 단추는 '활동 목록으로'",()=>{
 const a=app(`/play/${SIG}`);toMain(a);toResult(a);assert.equal(a.plays().length,1);assert.deepEqual(a.seen('fun-result'),['👍 또 할래요','👎 별로였어요','🔁 한 판 더','활동 목록으로','더보기']);assert.deepEqual(a.filled('fun-result'),['🔁 한 판 더']);assert.deepEqual(a.nexts(),[]);
 assert(a.folded('fun-result').some(t=>/활동 발자국/.test(t)));a.press('👎 별로였어요');assert(a.votes().includes(a.plays()[0].play!)&&/"down"/.test(a.votes()));a.press('활동 목록으로','fun-result');assert.equal(a.env.path,'/hub');assert.equal(a.plays().length,1);
});
test('혼자 하기와 수업방 학생 폰의 대표 게임은 전과 같다: 시범부터 시작하고, 확인해야 기록한다',()=>{
 for(const path of [`/solo/play/${SIG}`,`/play/${SIG}?room=${ROOM}&group=${ROOM}`]){
  // round 180: 신호 대장의 점수판은 켜야 나온다. 켜면 팀 수·모든 팀 +1까지 전과 같다.
  const a=app(path,main());assert(!a.seen('fun-intro').some(t=>/2팀/.test(t)),path);a.check(/^점수판 켜기/,'fun-intro');assert(a.seen('fun-intro').some(t=>/2팀/.test(t)),path);assert(a.seen('fun-intro').includes('시범 건너뛰고 연습 판부터'),path);a.press(/^▶ 시작/,'fun-intro');assert.equal(a.phase(),'demo',path);
  a.press(/연습 판 시작/,'fun-controls');a.press(/본게임 시작/,'fun-controls');a.wait(1000);assert(a.seen('fun-controls').some(t=>/모든 팀 \+1/.test(t))&&a.seen('fun-controls').includes('■ 끝내기')&&!a.seen('fun-controls').includes('더보기'),path);toResult(a);
  assert.deepEqual(a.env.results,[],'저절로 기록하지 않는다');assert(a.seen('fun-result').includes('✅ 모두 참여했어요 · 기록하기')&&a.seen('fun-result').includes('쉬면서 지켜본 친구가 많았어요'),path);assert(!a.has('fun-result-more'),path);
  a.press('✅ 모두 참여했어요 · 기록하기');assert.equal(a.env.results.length,1,path);assert.deepEqual(a.plays(),[],'반 기록에는 넣지 않는다');
 }
});

/* ── 모양 ── */
test("'더보기'는 저절로 열지 않고, 누르는 칸은 44px 이상, 글씨는 14px 이상이다. 색은 정해 둔 것만 쓴다",()=>{
 for(const f of ['src/presentation/GamePlayPage.tsx','src/presentation/components/fun/FunParts.tsx','src/presentation/components/fun/ResultCeremony.tsx','src/presentation/components/minigames/signature/SignaturePlay.tsx','src/presentation/components/low/LowPlay.tsx'])
  for(const [tag] of read(f).matchAll(/<details[^>]*(?:game-result-fold|fun-controls-more|fun-result-more|fun-options|low-menu|low-more)[^>]*>/g))assert.doesNotMatch(tag,/ open/,`${f}: ${tag}`);
 const fun=read('src/presentation/components/fun/fun.css'),mine=fun.slice(fun.indexOf('/* 선생님 화면(r177)')),low=read('src/presentation/components/low/LowPlay.css'),lowMine=low.slice(low.indexOf("/* 선생님 화면: '더보기 · 멈춤 · 다음 동작'"));
 // 정해 둔 색 이름 뒤에 적은 예비 색은 뺀다.
 for(const css of [mine,lowMine,read('src/presentation/components/LessonAgainCard.css')]){assert.doesNotMatch(css.replace(/var\([^()]*\)/g,''),/#[0-9a-f]{3,8}\b/i);for(const [,px] of css.matchAll(/font-size:(?:clamp\()?(\d+)px/g))assert(Number(px)>=14,px);for(const [rule,px] of css.matchAll(/summary\{[^}]*min-height:(\d+)px/g))assert(Number(px)>=44,rule);}
 // 줄 위로 펼친 단추가 점수판을 가리지 않게, 늘어난 안쪽 여백까지 잰다.
 assert.match(read('src/presentation/components/minigames/signature/SignaturePlay.tsx'),/ro\.observe\(controls,\{box:'border-box'\}\)/);
});
