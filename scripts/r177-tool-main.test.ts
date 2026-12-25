import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {createElement} from 'react';
import {textOf} from './render-for-test';
import {isControl,nodesOf,renderPage,type HtmlNode} from './home-for-test';
import {RECORD_CLOCK_MS,RECORD_OPEN_MS,SCOREBOARD_PATH,SCOREBOARD_SAMPLE,asksForBoard,boardOpened,clockLeft,clockState,finishClock,leftRound,newClock,parseScreenClock,parseScreenScores,pauseClock,reopenClock,resetClock,splitHow,startClock,worthRecording,type ScreenClock} from '../src/domain/classScreen';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {activityDetail} from '../src/presentation/activityDetail';
import {QUEST_META,isQuestId} from '../src/domain/movementQuests';
import {FEATURE_SHORTCUTS} from '../src/domain/featureShortcuts';
import {mainOf,type TodayMain} from '../src/domain/todayMains';
import {DEFAULT_TODAY,GYM_SPACE,advanceRun,buildTodayPlan,mainEnough,startRun,type TodayRun} from '../src/domain/todayLesson';

// round 177: 공·도구 본게임 화면(/hub/screen/:활동). 시작 전에는 '▶ 시작'과 '더보기'뿐이고, 끝난 판은 저절로 한 번 기록된다.
const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const TOOLS:readonly TodayMain[]=AVAILABLE_GAMES.flatMap(g=>{const m=mainOf(g.type);return m?.kind==='tool'?[m]:[];});
const rulesOf=(m:TodayMain)=>m.rules??activityDetail(AVAILABLE_GAMES.find(g=>g.type===m.id)!).rules;

const MIN=60_000;
/* ── 규칙(domain) ── */
test('시계 한 판: 시작 전 → 가는 중 → 멈춤 → 이어서 → 끝. 멈췄다 이어 해도 같은 판이다',()=>{
 const c=newClock(1000);assert.equal(clockState(c),'fresh');assert.equal(clockLeft(c,999_999),180,'시작하기 전에는 줄지 않는다');
 const go=startClock(c,5000,'p1');assert.equal(clockState(go),'running');assert.equal(clockLeft(go,65_000),120);assert.equal(clockLeft(go,9e9),0);
 const hold=pauseClock(go,65_000);assert.equal(clockState(hold),'paused');assert.equal(clockLeft(hold,9e9),120);
 const on=startClock(hold,100_000,'p2');assert.deepEqual([on.play,on.startedAt,clockLeft(on,100_000)],['p1',5000,120]);
 const end=finishClock(on);assert.equal(clockState(end),'over');assert.equal(end.play,'p1');
 const again=resetClock(end);assert.deepEqual(again,{openedAt:1000,total:180,left:180});assert.equal(startClock(again,1,'p3').play,'p3','다음 판은 새 번호');
 assert.equal(resetClock(hold,5).total,300);
});
test('이어 갈 시계는 같은 활동, 같은 본게임 단계의 것만 읽고, 이상한 값은 버린다',()=>{
 const saved=(c:ScreenClock,id='target',stage=77)=>JSON.parse(JSON.stringify({id,stage,...c})),c=startClock(newClock(1000),2000,'p');
 for(const x of [newClock(1000),c,pauseClock(c,9000),finishClock(c)])assert.deepEqual(JSON.parse(JSON.stringify(parseScreenClock(saved(x),'target',77))),JSON.parse(JSON.stringify(x)));
 assert.equal(parseScreenClock(saved(c,'fitness'),'target',77),undefined);assert.equal(parseScreenClock(saved(c,'target',78),'target',77),undefined,'다음 반 수업에 앞 반 시계가 나오지 않는다');
 for(const bad of [null,'x',[],{},{...saved(c),left:-1},{...saved(c),left:999},{...saved(c),total:'180'},{...saved(c),openedAt:NaN}])assert.equal(parseScreenClock(bad,'target',77),undefined);
 assert.equal(clockState(parseScreenClock({...saved(c),play:undefined},'target',77)!),'fresh','판 번호가 없으면 시작하지 않은 것으로 본다(두 번 기록하지 않게)');
});
test("판을 끝내지 않고 '다음 ▶': 시계가 30초 넘게 갔거나, 시계 없이 10분 넘게 띄워 뒀을 때만 한 판으로 남긴다",()=>{
 assert.equal(RECORD_OPEN_MS,600_000,'규칙 설명과 준비물 나누기에 몇 분 쓴 것은 한 판이 아니다');assert.equal(RECORD_CLOCK_MS,30_000);
 const c=newClock(0);for(const [now,yes] of [[1000,false],[180_000,false],[599_999,false],[600_000,true]] as const)assert.equal(worthRecording(c,now,false),yes,`${now}ms`);
 assert.equal(worthRecording(c,999_999,true),false,'이미 기록한 활동을 띄워 두기만 한 것은 새 판이 아니다');
 const go=startClock(c,10_000,'p');for(const [now,yes] of [[11_000,false],[39_999,false],[40_000,true]] as const){assert.equal(worthRecording(go,now,false),yes,`${now}ms`);assert.equal(worthRecording(go,now,true),yes);assert.equal(worthRecording(pauseClock(go,11_000),now,true),false,'멈춰 둔 동안은 한 것이 아니다');}
 assert.equal(worthRecording(pauseClock(go,40_000),40_000,true),true);assert.equal(worthRecording(startClock(pauseClock(go,30_000),300_000,'q'),310_000,true),true,'멈추기 전과 이어 한 시간을 더한다');
 assert.equal(worthRecording(c,29_999,false,true),false);assert.equal(worthRecording(c,30_000,false,true),true,'점수를 매겼으면 시계 없이 한 것이다');assert.equal(worthRecording(c,999_999,true,true),false,'끝낸 판의 점수를 또 세지 않는다');
 assert.equal(worthRecording(finishClock(go),999_999,false),false,'끝난 판은 끝날 때 기록했다');
});
test("'반 전체로 하기'는 첫 문장만 화면에 두고 나머지는 '더보기'로 옮긴다. 라켓 약속은 화면에 남고 빠지는 말은 없다",()=>{
 assert.equal(TOOLS.length,12);
 for(const m of TOOLS){const {first,later}=splitHow(m.how!),parts=(x:string)=>(x.match(/[^.!?]+[.!?]*/g)??[]).map(y=>y.trim()).filter(Boolean).sort();
  assert(first,m.id);if(!first.includes('라켓'))assert(first.length<=60,`${m.id}: ${first}`);assert.deepEqual([...parts(first),...parts(later)].sort(),parts(m.how!),m.id);assert.doesNotMatch(later,/라켓/,m.id);}
 assert.deepEqual(splitHow('한 줄로 서요.'),{first:'한 줄로 서요.',later:''});
});
test('점수판은 두 편이 점수를 겨루는 활동에만 처음부터 있다: 규칙에 1점이 나오는 활동과 표시가 같다',()=>{
 for(const m of TOOLS)assert.equal(!!m.scores,rulesOf(m).some(r=>r.includes('1점')),m.id);
 assert.deepEqual(TOOLS.filter(m=>m.scores).map(m=>m.id).sort(),['desk-balloon-volley','desk-beanbag-curling','desk-paper-ball-gate']);
});
test("'점수판 · 시간 재기' 바로가기와 예전 주소는 점수판을 바로 편다",()=>{
 assert.equal(FEATURE_SHORTCUTS.find(s=>s.to.includes('score=1'))!.to,SCOREBOARD_PATH);
 const url=new URL(SCOREBOARD_PATH,'http://x');assert(asksForBoard(SCOREBOARD_SAMPLE.id,url.searchParams.get('score'),'/hub'));
 assert(asksForBoard('target',null,'/hub'),'즐겨찾기에 남은 예전 바로가기');assert(asksForBoard('fitness','1','/hub?q=x'));
 assert(!asksForBoard('target',null,'/today'),'수업의 본게임으로 열면 점수판을 더하지 않는다');assert(!asksForBoard('target',null,'/hub?q=콩주머니'));assert(!asksForBoard('fitness',null,'/hub'));
 assert.equal(boardOpened({type:'target',scores:[0,0],open:true},'target'),true);assert.equal(boardOpened({type:'target',scores:[2,0],open:false},'target'),false);assert.equal(boardOpened({type:'target',scores:[2,0]},'target'),true,'매기던 점수는 숨기지 않는다');assert.equal(boardOpened({type:'fitness',scores:[2,0],open:true},'target'),false);assert.equal(boardOpened(null,'target'),false);
});

test('시계를 켜 둔 채 나와 넘어간 판: 30초 넘게 갔으면 정말 끝난 때로 한 판을 남긴다',()=>{
 const go=startClock(newClock(0),1000,'p'),raw=(c:ScreenClock,leftAt?:number)=>({id:'target',stage:7,...c,...(leftAt?{leftAt}:{})});
 assert.deepEqual(leftRound(raw(go),'target',7,61_000,false),{at:61_000,play:'p'});assert.deepEqual(leftRound(raw(go,5000),'target',7,999_000,false),{at:181_000,play:'p'},'나와 있는 사이 끝났으면 끝난 때');
 assert.deepEqual(leftRound(raw(pauseClock(go,40_000),50_000),'target',7,90_000,true),{at:50_000,play:'p'},'멈춘 채 나왔으면 나온 때');
 for(const [c,id,stage] of [[startClock(newClock(0),40_000,'p'),'target',7],[newClock(0),'target',7],[finishClock(go),'target',7],[go,'fitness',7],[go,'target',8]] as const)assert.equal(leftRound(raw(c),id,stage,61_000,false),undefined);
 // 시계를 쓰지 않은 선생님: 화면을 띄워 둔 시간으로 본다. 나와 있던 동안은 세지 않는다.
 assert.deepEqual(leftRound(raw(newClock(0),20*MIN),'target',7,22*MIN,false),{at:20*MIN,play:undefined});assert.equal(leftRound(raw(newClock(0),20*MIN),'target',7,22*MIN,true),undefined);assert.equal(leftRound(raw(newClock(0),1000),'target',7,60*MIN,false),undefined);
 assert.equal(reopenClock(raw(newClock(0),1000),'target',7,60*MIN)!.openedAt,60*MIN-1000);assert.equal(reopenClock(raw(newClock(5)),'target',7,60*MIN)!.openedAt,5,'새로고침은 나간 것이 아니다');
});
test('점수는 같은 수업 단계에서만 이어진다. 다음 반 수업은 0:0부터 센다',()=>{
 const saved={type:'desk-balloon-volley',stage:7,scores:[5,3]};assert.deepEqual(parseScreenScores(saved,saved.type,7),[5,3]);assert.deepEqual(parseScreenScores(saved,saved.type,8),[0,0]);assert.deepEqual(parseScreenScores(saved,saved.type),[0,0]);
 assert.deepEqual(parseScreenScores({type:'target',scores:[2,1]},'target'),[2,1],'수업이 아니면 예전에 적어 둔 점수도 읽는다');
});

/* ── 그려 본 첫 모습 ── */
const draw=async(path:string)=>{const {ClassScreenPage}=await import('../src/presentation/ClassScreenPage'),{Route,Routes}=await import('react-router-dom');return nodesOf(await renderPage(createElement(Routes,null,createElement(Route,{path:'/hub/screen/:gameType',element:createElement(ClassScreenPage)})),path));};
const folded=(n:HtmlNode)=>n.tag!=='summary'&&n.parents.some(p=>p.tag==='details'&&!('open' in p.attrs));
const body=(all:readonly HtmlNode[])=>all.filter(n=>isControl(n)&&n.parents.some(p=>p.classes.includes('class-screen-grid')));
const label=(n:HtmlNode)=>n.attrs['aria-label']||n.text;
const whole=(all:readonly HtmlNode[])=>all.find(n=>n.tag==='main')!.text;
test("시작 전 화면에 보이는 단추는 '▶ 시작'과 '더보기'뿐이고, 채운 단추는 하나다",async()=>{
 for(const m of TOOLS){
  const all=await draw(`/hub/screen/${m.id}?returnTo=${encodeURIComponent('/hub?q=1')}`),seen=body(all).filter(n=>!folded(n));
  const board=m.scores?['청팀 1점 빼기','청팀 1점 더하기','홍팀 1점 빼기','홍팀 1점 더하기']:[];
  assert.deepEqual(seen.map(label),['▶ 시작',...board,'더보기'],m.id);assert.deepEqual(all.filter(n=>n.classes.includes('primary')).map(label),['▶ 시작'],m.id);
  // 읽는 차례: 규칙(번호 매긴 줄) → 시계 → 시작. 같은 규칙을 두 번 보여 주지 않는다.
  const text=whole(all);for(const r of rulesOf(m))assert.equal(text.split(textOf(r)).length-1,1,`${m.id}: ${r}`);
  assert.equal(all.filter(n=>n.classes.includes('class-screen-num')).length,rulesOf(m).length);assert.equal(all.filter(n=>n.attrs.role==='timer').length,1);
  // 챙길 것·안전·반 전체로 하기는 규칙 밑에 글로 남는다. 활동만의 안전 약속은 하나도 접지 않는다.
  const open=(attr:string)=>all.find(n=>attr in n.attrs&&!folded(n))?.text??'';
  assert(open('data-class-gear').includes(m.gear[0]),m.id);assert(open('data-class-how').includes(splitHow(m.how!).first),m.id);
  for(const line of (isQuestId(m.id)?QUEST_META[m.id].safety:undefined)??[activityDetail(AVAILABLE_GAMES.find(g=>g.type===m.id)!).safety[0]])assert(open('data-class-safety').includes(line),`${m.id}: ${line}`);
 }
});
test("시작 전에 필요 없는 것은 모두 닫힌 '더보기' 하나에 있다",async()=>{
 const all=await draw(`/hub/screen/zigzag?returnTo=${encodeURIComponent('/hub?q=1')}`),more=all.filter(n=>'data-class-more' in n.attrs);assert.equal(more.length,1);assert(!('open' in more[0].attrs));
 const inside=body(all).filter(folded).map(label);
 for(const want of ['1분','3분','5분','10분','15분','처음으로','🏁 점수판 열기','🖨 규칙 인쇄','🖨 인쇄용 표식·카드','해 봤어요 표시','앱으로 활동 열기'])assert(inside.includes(want),want);
 const low=body(await draw('/hub/screen/phone-play-103?low=1'));assert(low.filter(folded).some(n=>'data-low-toggle' in n.attrs&&n.attrs['aria-pressed']==='true'),'1~2학년용 짧은 규칙도 더보기에 있다');
 const rounds=(await draw('/hub/screen/exp-phone-33')).find(n=>'data-class-rounds' in n.attrs)!;assert(folded(rounds));for(const line of mainOf('exp-phone-33')!.rounds)assert(rounds.text.includes(line));
});
test('점수판: 바로가기·예전 주소는 바로, 다른 활동은 점수판을 닫을 단추 없이 늘, 나머지는 더보기에서 연다',async()=>{
 const board=async(path:string)=>{const all=await draw(path);return [all.filter(n=>'data-class-screen-scores' in n.attrs).length,all.filter(n=>'data-board-toggle' in n.attrs).length];};
 assert.deepEqual(await board(SCOREBOARD_PATH),[1,0]);assert.deepEqual(await board('/hub/screen/target?returnTo=%2Fhub'),[1,0]);assert.deepEqual(await board('/hub/screen/target'),[1,0]);
 assert.deepEqual(await board('/hub/screen/desk-balloon-volley'),[1,0]);assert.deepEqual(await board('/hub/screen/target?returnTo=%2Ftoday'),[0,1]);assert.deepEqual(await board('/hub/screen/fitness'),[0,1]);
});
test("돌아가는 단추는 따로 열었으면 '활동 목록으로', 수업 중이면 화면 이름 '오늘 수업'이다('오늘 수업으로'는 없다)",async()=>{
 const back=async(to:string)=>whole(await draw(`/hub/screen/target?returnTo=${encodeURIComponent(to)}`));
 assert.match(await back('/hub?q=1'),/활동 목록으로/);const lesson=await back('/today');assert.match(lesson,/오늘 수업/);assert.doesNotMatch(lesson,/오늘 수업으로|활동 목록으로/);
});
test('크게 누르는 단추: 시계 칸 너비를 모두 쓰고 PC·TV 96px, 휴대폰 72px보다 낮지 않다. 색은 정해 둔 것만 쓴다',()=>{
 const css=read('src/presentation/ClassScreenPage.css'),narrow=css.indexOf('@media(max-width:900px),(max-height:500px){'),button=/\.class-screen-run button\{([^}]*)\}/g;
 const rules=[...css.matchAll(button)];assert.equal(rules.length,3);assert.match(css,/@media\(max-height:500px\)[\s\S]*\.class-screen-end \.class-screen-run button\{min-height:56px/,'눕힌 휴대폰의 마친 화면만 두 단추를 나란히 56px로 둔다');assert.match(css,/\.class-screen-run:has\(button\+button\) button\{min-height:84px/,'점수판 옆에서 단추 둘을 나란히 둘 때만 84px');assert.match(rules[0][1],/width:100%;min-height:96px/);assert(rules[0].index<narrow&&rules[1].index>narrow);assert.match(rules[1][1],/min-height:72px/);
 assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b/i);for(const [,px] of css.matchAll(/font-size:(?:clamp\()?(\d+)px/g))assert(Number(px)>=14,px);
 for(const [,px] of css.matchAll(/min-height:(\d+)px/g))assert(Number(px)>=44,px);
});

/* ── 수업 중에 눌러 보기: 진짜 화면·막대·저장소를 가짜 React와 시계 위에서 돌린다 ── */
type Any=any; // 가짜 React라 모양을 정하지 않는다.
const compiled=new Map<string,string>();
const js=(file:string)=>{let out=compiled.get(file);if(out===undefined){out=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;compiled.set(file,out);}return out;};
/** 규칙(domain)은 그대로 쓰고, 화면과 저장소 파일만 탭마다 새로 읽어 돌린다. */
const find=(from:string,n:string)=>['.ts','.tsx'].map(x=>resolve(dirname(from),n.replace(/\.js$/,''))+x).find(existsSync)!;
const plain=(file:string)=>/\/src\/(domain|data)\//.test(file);
const rules=new Map<string,Any>();
const scan=async(file:string,seen=new Set<string>())=>{if(seen.has(file))return;seen.add(file);for(const [,n] of readFileSync(file,'utf8').matchAll(/from '(\.[^']+)'/g)){if(n.endsWith('.css'))continue;const at=find(file,n);if(!at)continue;if(plain(at)){if(!rules.has(at))rules.set(at,await import(at));}else await scan(at,seen);}};
for(const f of ['ClassScreenPage','components/TodayLessonBar'])await scan(resolve(import.meta.dirname,`../src/presentation/${f}.tsx`));
const START=new Date(2026,10,3,10,0).getTime();
/** 준비운동 6분을 마치고 이 활동을 본게임으로 시작한 수업. */
const lesson=(id:string):TodayRun=>{const plan=buildTodayPlan({...DEFAULT_TODAY,grade:'3~4학년군',space:GYM_SPACE,mainId:id},7),i=plan.stages.findIndex(s=>s.kind==='main'),run=startRun({...plan,stages:plan.stages.map((s,k)=>k===i?{...s,gameId:id,title:id}:s)},START-6*MIN);return advanceRun(run,'done',START);};
function app(id:string,run:TodayRun|null=lesson(id),path=`/hub/screen/${id}?returnTo=%2Ftoday`){
 const env={now:START,path,log:[] as string[],focus:'',uuid:0};
 const bag=(m=new Map<string,string>())=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}});
 const localStorage=bag(),sessionStorage=bag();if(run)sessionStorage.setItem('physical_today_run_v1',JSON.stringify(run));
 const sounds=new Proxy({},{get:(_,name:string)=>(...a:unknown[])=>{if(name.startsWith('sfx'))env.log.push([name,...a].join(':'));}});
 /** 탭 하나. 새로고침하면 저장소만 남기고 이것을 새로 만든다. */
 const tab=()=>{
  const timers=new Map<number,{at:number;ms:number;repeat:boolean;fn:Any}>(),cells=new Map<string,Any[]>(),loaded=new Map<string,Any>();
  let next=0,here:Any[]=[],cursor=0,dirty=true,effects:Any[]=[],seen=new Set<string>(),tree:Any[]=[];
  const same=(a:Any,b:Any)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
  const cell=(init:()=>Any)=>{const c=here,i=cursor++;if(!(i in c))c[i]=init();return [c,i] as const;};
  const useEffect=(fn:Any,deps?:Any[])=>{const [c,i]=cell(()=>({})),slot=c[i];if(slot.deps&&same(slot.deps,deps))return;slot.deps=deps;effects.push(()=>{slot.off?.();slot.off=fn();});};
  const React={useEffect,useLayoutEffect:useEffect,useCallback:(fn:Any)=>fn,useMemo:(fn:Any)=>fn(),useId:()=>'id',
   useState:(init:Any)=>{const [c,i]=cell(()=>typeof init==='function'?init():init);return [c[i],(n:Any)=>{const v=typeof n==='function'?n(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
   useRef:(current:Any)=>{const [c,i]=cell(()=>({current}));return c[i];},
   useSyncExternalStore:(sub:Any,get:Any)=>{const [c,i]=cell(()=>null);if(!c[i])c[i]={off:sub(()=>{dirty=true;})};return get();}};
  const jsx=(type:Any,props:Any,key?:Any)=>({type,props,key}),blank:Any=new Proxy({},{get:()=>()=>null});
  const timer=(repeat:boolean)=>(fn:Any,ms:number)=>{timers.set(++next,{at:env.now+Math.max(1,ms),ms:Math.max(1,ms),repeat,fn});return next;},clear=(n:number)=>void timers.delete(n);
  const listen={addEventListener(){},removeEventListener(){}},clock={setInterval:timer(true),setTimeout:timer(false),clearInterval:clear,clearTimeout:clear};
  const heard=new Map<string,Set<Any>>(),window={localStorage,sessionStorage,scrollTo(){},print(){},...clock,addEventListener:(k:string,fn:Any)=>void (heard.get(k)??heard.set(k,new Set()).get(k)!).add(fn),removeEventListener:(k:string,fn:Any)=>void heard.get(k)?.delete(fn),dispatchEvent:(e:Event)=>{for(const fn of [...heard.get(e.type)??[]])fn(e);}},document={activeElement:null,body:{},hidden:false,visibilityState:'visible',documentElement:{},...listen};
  const load=(file:string):Any=>{
   if(loaded.has(file))return loaded.get(file);
   const exports:Any={};loaded.set(file,exports);
   const require=(n:string):Any=>{
    if(n==='react')return React;if(n==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};if(n==='react-dom')return {createPortal:(x:Any)=>x};
    if(n==='react-router-dom')return {Link:'a',useNavigate:()=>(to:string)=>{env.path=to;dirty=true;},useLocation:()=>({pathname:env.path.split('?')[0]}),useParams:()=>({gameType:env.path.split('?')[0].split('/').at(-1)}),useSearchParams:()=>[new URLSearchParams(env.path.split('?')[1]??'')]};
    if(n.endsWith('.css'))return {};if(n.endsWith('/soundEffects'))return sounds;if(n.endsWith('/FlowShell'))return {FlowShell:'main'};if(n.endsWith('/useMediaQuery'))return {useMediaQuery:()=>false};if(n.endsWith('/useModalDialog'))return {useModalDialog:()=>({current:null})};
    if(/\/(ActivityNote|SaveFailed|LessonTimeFix|doneActivities|activityStats)$/.test(n))return n.endsWith('doneActivities')?{useDoneActivities:()=>({isDone:()=>false,toggleDone(){},doneKey:'k'})}:blank;
    if(!n.startsWith('.'))return blank;
    const at=find(file,n);return rules.get(at)??load(at);
   };
   vm.runInNewContext(js(file),{exports,require,console,URL,URLSearchParams,crypto:{randomUUID:()=>`uuid-${++env.uuid}`},performance:{now:()=>env.now},localStorage,sessionStorage,window,document,Event,CustomEvent,...clock,Date:class extends Date{constructor(...a:Any[]){super(...(a.length?a:[env.now]) as [Any]);}static now(){return env.now;}}},{filename:file});
   return exports;
  };
  const src=(name:string)=>load(resolve(import.meta.dirname,`../src/presentation/${name}.tsx`))[name.split('/').at(-1)!];
  const expand=(n:Any,key:string):Any[]=>{
   if(n===null||n===undefined||typeof n==='boolean')return [];if(typeof n!=='object')return [String(n)];
   if(Array.isArray(n))return n.flatMap((x,i)=>expand(x,`${key}.${x?.key??i}`));
   const {type,props}=n;if(type==='fragment')return expand(props.children,key);
   if(typeof type==='function'){const at=`${key}/${type.name}:${n.key??''}`;seen.add(at);if(!cells.has(at))cells.set(at,[]);here=cells.get(at)!;cursor=0;return expand(type(props),at);}
   const node:Any={tag:type,props,kids:expand(props.children,`${key}/${type}`)};if(props.ref)props.ref.current={focus:()=>{env.focus=text(node);},closest:()=>null};return [node];
  };
  const text=(n:Any):string=>typeof n==='string'?n:n.kids.map(text).join('');
  const walk=(list:Any[]):Any[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
  const flush=()=>{for(let n=0;dirty;n++){assert(n<50,'끝없이 다시 그린다');dirty=false;effects=[];seen=new Set();
   tree=[...expand(jsx(src('components/TodayLessonBar'),{}),'bar'),...(env.path.startsWith('/hub/screen/')?expand(jsx(src('ClassScreenPage'),{}),'page'):[])];
   // 화면에서 빠진 조각은 하던 일(타이머·알림)을 치운다.
   for(const [at,c] of [...cells])if(!seen.has(at)){cells.delete(at);for(const x of c)x?.off?.();}
   for(const e of effects)e();}};
  return {flush,to:(p:string)=>{env.path=p;dirty=true;flush();},all:()=>{flush();return walk(tree);},text:()=>{flush();return tree.map(text).join(' ');},label:(n:Any)=>n.props['aria-label']??text(n),/** 화면 없이 부르는 규칙(lessonNext). */ next:()=>load(resolve(import.meta.dirname,'../src/presentation/components/lessonNext.ts')),
   run:(until:number)=>{flush();for(;;){const due=[...timers].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;const [n,t]=due;env.now=Math.max(env.now,t.at);if(t.repeat)t.at=env.now+t.ms;else timers.delete(n);t.fn();flush();}env.now=until;}};
 };
 let page=tab();page.flush();
 const button=(q:RegExp)=>page.all().filter(n=>n.tag==='button'&&q.test(page.label(n)));
 return {env,
  /** 접지 않은 자리에 보이는 단추(닫힌 더보기 안은 뺀다). */ seen:()=>{const out:string[]=[],go=(list:Any[])=>{for(const n of list)if(typeof n!=='string'){if(n.tag==='button'||n.tag==='summary')out.push(page.label(n));go(n.tag==='details'?n.kids.filter((k:Any)=>k.tag==='summary'):n.kids);}};go(page.all().filter(n=>n.props.className==='class-screen-grid'));return out;},
  filled:()=>page.all().filter(n=>n.tag==='button'&&n.props.className==='primary').map(n=>page.label(n)),
  next:()=>page.next(),text:()=>page.text(),has:(attr:string)=>page.all().some(n=>attr in n.props),count:(q:RegExp)=>button(q).length,
  press:(q:RegExp)=>{const b=button(q);assert.equal(b.length,1,`단추 ${q}: ${b.length}개`);assert(!b[0].props.disabled,`막힌 단추 ${q}`);b[0].props.onClick();page.flush();},
  /** 막대의 '다음 ▶'(화면이 제 단추를 보여 주는 동안에는 없다). */ bar:()=>{const b=page.all().filter(n=>n.tag==='button'&&'data-lesson-next' in n.props&&n.props['data-lesson-next']==='bar');if(b.length){b[0].props.onClick();page.flush();}return b.length;},
  wait:(ms:number)=>page.run(env.now+ms),/** 화면이 잠들어 타이머가 돌지 않은 채 시간만 흐른다. */ sleep:(ms:number)=>{env.now+=ms;},
  /** 앱 안에서 다른 화면으로 옮긴다(새로고침이 아니다). */ to:(p:string)=>page.to(p),
  reload:()=>{page=tab();page.flush();},go:(to:string)=>{env.path=to;page=tab();page.flush();},
  clock:()=>page.text().match(/\d+:\d\d/)?.[0],plays:()=>(JSON.parse(localStorage.getItem('physical_class_progress_v1')??'{"plays":[]}').plays as {id:string;at:number;play?:string}[]),
  run:()=>JSON.parse(sessionStorage.getItem('physical_today_run_v1')!) as TodayRun};
}
const ID='target';

test('수업 중 한 판: 하는 동안은 멈춤만, 멈추면 이어서와 한 판 끝. 시계가 0이 되면 저절로 한 번 기록하고 두 단추만 남는다',()=>{
 const a=app(ID);assert.deepEqual(a.seen(),['▶ 시작','더보기']);assert.equal(a.clock(),'3:00');
 a.press(/^▶ 시작$/);assert.deepEqual(a.seen(),['멈춤','더보기']);assert.deepEqual(a.filled(),[]);a.wait(60_000);assert.equal(a.clock(),'2:00');
 a.press(/^멈춤$/);assert.deepEqual(a.seen(),['▶ 이어서','한 판 끝','더보기']);assert.deepEqual(a.filled(),['▶ 이어서']);a.wait(30_000);assert.equal(a.clock(),'2:00');
 a.press(/^▶ 이어서$/);assert.deepEqual(a.plays(),[]);a.wait(121_000);
 assert.deepEqual(a.seen(),['🔁 한 판 더','다음 ▶','더보기']);assert.match(a.text(),/🎉 1판째 끝! 모두 멈춰요/);assert.match(a.text(),/다음 판은 이렇게/);assert.deepEqual(a.filled(),['🔁 한 판 더']);
 assert.deepEqual(a.plays().map(p=>p.id),[ID]);assert.equal(a.plays()[0].at,START+210_000,'시계가 끝난 때로 남긴다');assert.match(a.env.focus,/모두 멈춰요/);
 assert.deepEqual(a.env.log,['sfxGo','sfxStop','sfxGo',...[5,4,3,2,1].map(n=>`sfxTimerTick:${n}`),'sfxStop'],'끝 호루라기는 한 번');
 assert.doesNotMatch(a.text(),/👍|👎|기록하기|참여|오늘 수업으로/);assert.equal(a.bar(),0,"화면에 '다음 ▶'이 하나만 있게 막대의 것은 감춘다");
});
test("한 판 더: 시계가 처음으로 돌아가 ▶ 시작을 기다린다. 두 번 눌러도 저절로 시작하지 않고, 다음 판은 새로 기록한다",()=>{
 const a=app(ID);a.press(/^▶ 시작$/);a.wait(5000);a.press(/^멈춤$/);a.wait(1000);a.press(/^한 판 끝$/);assert.equal(a.plays().length,1);assert.match(a.text(),/1판째 끝/);
 a.press(/한 판 더$/);assert.match(a.text(),/1판째 끝/,"'한 판 끝'을 두 번 누른 것은 한 판 더로 세지 않는다");
 a.wait(1000);a.press(/한 판 더$/);assert.deepEqual(a.seen(),['▶ 시작','더보기']);assert.equal(a.clock(),'3:00');assert.equal(a.env.focus,'3:00','초점은 시작 단추가 아니라 시계에 둔다');assert.match(a.text(),/이번 판은 이렇게/);
 a.press(/^▶ 시작$/);assert.deepEqual(a.seen(),['▶ 시작','더보기'],'바로 뒤의 누름은 두 번 누름이다');a.wait(1000);a.press(/^▶ 시작$/);a.wait(181_000);
 assert.match(a.text(),/2판째 끝/);const p=a.plays();assert.equal(p.length,2);assert.notEqual(p[0].play,p[1].play);
 a.press(/^다음 ▶$/);assert.equal(a.plays().length,2,'넘어갈 때 또 기록하지 않는다');assert.equal(a.run().results.at(-1)!.status,'done');assert.doesNotMatch(a.env.path,/^\/hub\/screen/);
});
test("새 판을 하기에 시간이 모자라면 '다음 ▶'을 채우고 다음 판 생각거리는 권하지 않는다",()=>{
 const a=app(ID);a.sleep(24*MIN);a.reload();assert(mainEnough(a.run(),1,a.env.now));a.press(/^▶ 시작$/);a.wait(181_000);
 assert.deepEqual(a.filled(),['다음 ▶']);assert.doesNotMatch(a.text(),/다음 판은 이렇게|다른 본게임 고르기/);
});
test('새로고침하거나 다녀와도 시계가 이어지고, 같은 판을 두 번 기록하지 않는다',()=>{
 const a=app(ID);a.press(/^▶ 시작$/);a.wait(60_000);a.sleep(5000);a.reload();assert.equal(a.clock(),'1:55');assert.deepEqual(a.seen(),['멈춤','더보기']);
 a.go('/today');a.sleep(10_000);a.go(`/hub/screen/${ID}?returnTo=%2Ftoday`);assert.equal(a.clock(),'1:45');
 // 화면이 잠든 사이 끝났으면 깨어났을 때 끝난 것으로 보고, 정말 끝난 때로 한 번만 남긴다.
 a.sleep(200_000);a.reload();a.wait(200);assert.match(a.text(),/1판째 끝/);assert.deepEqual(a.plays().map(p=>p.at),[START+180_000]);
 a.reload();a.go('/today');a.go(`/hub/screen/${ID}?returnTo=%2Ftoday`);assert.match(a.text(),/1판째 끝/);assert.equal(a.plays().length,1);
 // 다음 반 수업(다른 단계)에는 앞 시계가 나오지 않는다.
 const b=app(ID);b.press(/^▶ 시작$/);b.wait(60_000);b.press(/^멈춤$/);assert.equal(b.clock(),'2:00');assert.equal(app(ID).clock(),'3:00');
});
test("막대의 '다음 ▶': 묻는 동안 시계가 멈추고, 취소하면 이어진다. 이미 멈춘 시계는 그대로 둔다",()=>{
 const a=app(ID);a.press(/^▶ 시작$/);a.wait(20_000);assert.equal(a.bar(),1);assert.equal(a.clock(),'2:40');a.wait(15_000);assert.equal(a.clock(),'2:40');a.press(/취소/);a.wait(10_000);assert.equal(a.clock(),'2:30');
 assert.deepEqual(a.env.log,['sfxGo'],'묻고 이어 갈 때는 소리를 내지 않는다');a.press(/^멈춤$/);a.bar();a.press(/취소/);a.wait(10_000);assert.equal(a.clock(),'2:30');assert.deepEqual(a.plays(),[]);
});
test("판을 끝내지 않고 넘어가면: 열자마자는 건너뛴 것, 시계 30초나 시계 없이 10분이면 한 판",()=>{
 const next=(ready:(a:ReturnType<typeof app>)=>void)=>{const a=app(ID);ready(a);a.bar();if(a.count(/^다음 ▶$/)&&a.env.path.startsWith('/hub/screen'))a.press(/^다음 ▶$/);assert.doesNotMatch(a.env.path,/^\/hub\/screen/);return [a.plays().length,a.run().results.at(-1)!.status,a] as const;};
 assert.deepEqual(next(a=>a.wait(1000)).slice(0,2),[0,'skipped'],"1초 만에 넘긴 본게임이 '했어요'로 남지 않는다");
 assert.deepEqual(next(a=>a.wait(180_000)).slice(0,2),[0,'skipped'],'규칙만 설명하고 넘어간 것은 한 것이 아니다');assert.deepEqual(next(a=>a.wait(600_000)).slice(0,2),[1,'done']);
 assert.equal(next(a=>{a.press(/^▶ 시작$/);a.wait(29_000);})[0],0);assert.equal(next(a=>{a.press(/^▶ 시작$/);a.wait(30_000);})[0],1);
 // 점수를 매겼으면 시계를 켜지 않았어도 한 것이다. 넘어가기 전에 한 번 묻고, 열자마자 잘못 누른 한 번은 판으로 세지 않는다.
 const scored=(ms:number)=>{const a=app('desk-balloon-volley');a.press(/^청팀 1점 더하기$/);a.wait(ms);a.bar();assert.match(a.text(),/아직 활동 중이에요/);a.press(/^다음 ▶$/);return a.plays().map(p=>p.id);};
 assert.deepEqual(scored(8*MIN),['desk-balloon-volley']);assert.deepEqual(scored(5000),[]);
 // 새로고침해도 띄워 둔 시간은 이어서 센다.
 assert.equal(next(a=>{a.wait(400_000);a.reload();a.wait(200_000);})[0],1);
 assert.equal(next(a=>{a.press(/^▶ 시작$/);a.wait(5000);a.press(/^멈춤$/);a.wait(60_000);})[0],0,'5초 하고 멈춰 둔 것은 한 판이 아니다');
 // 한 판을 끝내고 다시 띄워 두기만 했으면 더 남기지 않는다. 넘어간 뒤 돌아와도 그 판을 또 남기지 않는다.
 const [n,,a]=next(x=>{x.press(/^▶ 시작$/);x.wait(181_000);x.press(/한 판 더$/);x.wait(300_000);});assert.equal(n,1);a.go(`/hub/screen/${ID}?returnTo=%2Ftoday`);a.wait(300_000);a.bar();assert.equal(a.plays().length,1);
});
test("수업의 더보기: 다른 본게임을 고르면 하던 판을 한 만큼 남기고 그 화면을 새 시계로 연다. '오늘 수업으로'는 없다",()=>{
 const a=app(ID);a.press(/^▶ 시작$/);a.wait(40_000);assert.match(a.text(),/다른 본게임 고르기/);assert.doesNotMatch(a.text(),/오늘 수업으로/);assert(!a.has('data-class-rounds'),'판마다 바꿀 것은 하나씩 알려 주므로 목록을 겹쳐 두지 않는다');
 const tool=mainOf('exp-phone-33')!,other=app(ID,{...a.run(),extraMains:[tool.id]},`/hub/screen/${tool.id}?returnTo=%2Ftoday`);assert.deepEqual(other.seen(),['▶ 시작','더보기'],'더 고른 본게임도 같은 모양이다');
 const before=a.env.path,all=['신호 대장','우리 반 보스전','신체 빙고'].filter(n=>a.count(new RegExp(n)));assert(all.length>=1);a.press(new RegExp(all[0]));assert.notEqual(a.env.path,before);assert.deepEqual(a.plays().map(p=>p.id),[ID]);
});
test("따로 연 화면: 기록하지 않고, 끝나면 '끝! 모두 멈춰요'와 '▶ 다시 시작'만 보인다",()=>{
 const a=app(ID,null,`/hub/screen/${ID}?returnTo=${encodeURIComponent('/hub?q=1')}`);a.press(/^▶ 시작$/);a.wait(5000);a.press(/^멈춤$/);assert.deepEqual(a.seen(),['▶ 이어서','한 판 끝','더보기']);a.wait(1000);a.press(/^한 판 끝$/);
 assert.deepEqual(a.seen(),['▶ 다시 시작','더보기']);assert.match(a.text(),/끝! 모두 멈춰요/);assert.doesNotMatch(a.text(),/판째|한 판 더|다음 ▶|다른 본게임/);assert.equal(a.env.focus,'끝! 모두 멈춰요','초점을 단추에 두지 않는다');
 a.wait(1000);a.press(/^▶ 다시 시작$/);assert.equal(a.clock(),'3:00');assert.deepEqual(a.seen(),['멈춤','더보기']);assert.deepEqual(a.plays(),[]);
});
test('점수판을 더보기에서 열면 새로고침해도 남고, 채운 단추는 여전히 하나다',()=>{
 const a=app(ID);assert(!a.has('data-class-screen-scores'));a.press(/점수판 열기$/);assert.deepEqual(a.seen(),['▶ 시작','청팀 1점 빼기','청팀 1점 더하기','홍팀 1점 빼기','홍팀 1점 더하기','더보기']);assert.deepEqual(a.filled(),['▶ 시작']);
 a.press(/^청팀 1점 더하기$/);a.reload();assert(a.has('data-class-screen-scores'));assert.match(a.text(),/청팀 1/);
 a.press(/^점수 0으로$/);assert.match(a.text(),/모두 0으로 할까요/);a.press(/^0으로 하기$/);assert.match(a.text(),/청팀 0/);a.press(/^점수판 닫기$/);assert(!a.has('data-class-screen-scores'));a.reload();assert(!a.has('data-class-screen-scores'));
});
test("점수를 겨루는 활동: '한 판 더'는 0:0부터 센다. 다음 반 수업에 앞 반 점수가 나오지 않는다",()=>{
 const id='desk-balloon-volley',a=app(id);a.press(/^▶ 시작$/);a.press(/^청팀 1점 더하기$/);a.press(/^청팀 1점 더하기$/);a.press(/^홍팀 1점 더하기$/);a.reload();assert.match(a.text(),/청팀 2/);
 a.press(/^멈춤$/);a.wait(1000);a.press(/^한 판 끝$/);assert.match(a.text(),/청팀 2/,'끝난 자리에서는 점수가 그대로 보인다');a.wait(1000);a.press(/한 판 더$/);assert.match(a.text(),/청팀 0.*홍팀 0/);
 const b=app(ID);b.press(/점수판 열기$/);b.press(/^▶ 시작$/);b.press(/^청팀 1점 더하기$/);b.wait(1000);b.press(/^멈춤$/);b.wait(1000);b.press(/^한 판 끝$/);b.wait(1000);b.press(/한 판 더$/);assert.match(b.text(),/청팀 1/,'점수를 겨루지 않는 활동에서 따로 연 점수판은 선생님이 0으로 할 때까지 남는다');
});
test("'▶ 시작'과 '멈춤'을 두 번 눌러도 한 번만 센다: 그 자리에 온 '멈춤'·'이어서'·'한 판 끝'이 눌리지 않는다",()=>{
 const a=app('desk-balloon-volley');a.press(/^▶ 시작$/);a.press(/^멈춤$/);assert(a.seen().includes('멈춤'),'바로 뒤의 멈춤은 두 번 누름이다');a.wait(5000);
 a.press(/^멈춤$/);a.press(/^한 판 끝$/);a.press(/^▶ 이어서$/);assert(a.seen().includes('▶ 이어서'),'멈춘 채로 있다');assert.equal(a.clock(),'2:55');assert.deepEqual(a.plays(),[]);
 a.wait(1000);a.press(/^한 판 끝$/);assert.equal(a.plays().length,1);
});
test("'다음으로 넘어갈까요?'에 답하지 않고 판을 끝내면 그 물음은 끝난다: 다음 판을 시작할 때 저절로 다시 뜨지 않는다",()=>{
 const a=app(ID);a.press(/^▶ 시작$/);a.wait(5000);a.bar();assert.match(a.text(),/넘어갈까요/);a.wait(1000);a.press(/^▶ 이어서$/);a.wait(181_000);assert.match(a.text(),/1판째 끝/);assert.doesNotMatch(a.text(),/넘어갈까요/);
 a.press(/한 판 더$/);a.wait(1000);a.press(/^▶ 시작$/);a.wait(1000);assert.deepEqual(a.seen(),['멈춤','더보기']);assert.doesNotMatch(a.text(),/넘어갈까요/);
});
test("따로 연 화면에서 '한 판 끝'을 두 번 눌러도 저절로 다시 시작하지 않는다",()=>{
 const a=app(ID,null,`/hub/screen/${ID}?returnTo=${encodeURIComponent('/hub?q=1')}`);a.press(/^▶ 시작$/);a.wait(5000);a.press(/^멈춤$/);a.wait(1000);a.press(/^한 판 끝$/);a.press(/^▶ 다시 시작$/);assert.match(a.text(),/끝! 모두 멈춰요/);assert.deepEqual(a.seen(),['▶ 다시 시작','더보기']);
 a.wait(1000);a.press(/^▶ 다시 시작$/);assert.equal(a.clock(),'3:00');
});
test("시계를 켜 둔 채 '오늘 수업'으로 나와 넘어가거나 마쳐도 한 판이 남고, 나가 있던 동안은 하지 않은 것이다",()=>{
 const next=(a:ReturnType<typeof app>)=>{const {goNextStage}=a.next();a.wait(1000);goNextStage();return [a.plays().map(p=>p.at),a.run().results.at(-1)!.status] as const;};
 const a=app(ID);a.press(/^▶ 시작$/);a.wait(120_000);a.to('/today');a.wait(200_000);assert.deepEqual(next(a),[[START+180_000],'done']);
 const b=app(ID);b.wait(20*MIN);b.to('/today');b.wait(MIN);assert.deepEqual(next(b),[[START+20*MIN],'done'],'시계 없이 20분 띄워 둔 본게임');
 const s=app('desk-balloon-volley');s.press(/^홍팀 1점 더하기$/);s.wait(3*MIN);s.to('/today');s.wait(MIN);assert.deepEqual(next(s),[[START+3*MIN],'done'],'시계 없이 점수만 매긴 판');
 const c=app(ID);c.wait(1000);c.to('/today');c.wait(12*MIN);c.to(`/hub/screen/${ID}?returnTo=%2Ftoday`);c.wait(1000);c.bar();assert.equal(c.plays().length,0,'1초 열어 본 것');assert.equal(c.run().results.at(-1)!.status,'skipped');
});
test('밤새 켜 둔 화면: 어제 수업이면 끝난 자리에 빈 칸 대신 시계와 단추가 있다',()=>{
 const a=app(ID);a.press(/^▶ 시작$/);a.wait(40_000);a.sleep(24*60*MIN);a.wait(1000);assert.deepEqual(a.seen(),['▶ 다시 시작','더보기']);assert.match(a.text(),/끝! 모두 멈춰요/);assert.deepEqual(a.plays().map(p=>p.at),[START+180_000]);
});
test("'다음 ▶'을 빠르게 두 번 눌러도 다음 활동이 한 번만 열린다",()=>{
 const src=read('src/presentation/components/TodayLessonBar.tsx');assert.match(src,/onClick=\{\(\)=>\{if\(!justMoved\(\)\)navigate\(lessonPath\(run\)\);\}\}>수업으로 돌아가기/);
});
