import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {build} from 'esbuild';
import {statsRequest} from '../src/application/activityStats';
import {isOurError} from '../src/application/errorReport';
import {ERROR_KINDS,ERROR_SCREENS,MAX_ERROR_IDS,activityKey,describeErrorId,errorId,isErrorId,problemCode,screenOf,type ErrorKind} from '../src/domain/errorCounts';
import {GAMES} from '../src/domain/gamesData';
import {isAvailableGame} from '../src/domain/gameLifecycle';
import {homeGame} from '../src/domain/homeCatalog';

const read=(p:string)=>readFileSync(p,'utf8');
const KINDS=Object.keys(ERROR_KINDS) as ErrorKind[];
const known=(id:string)=>!!homeGame(id);
const routes=[...read('src/App.tsx').matchAll(/<Route path="([^"]+)"/g)].map(m=>m[1]).filter(r=>r!=='*');
const AVAILABLE=GAMES.filter(g=>isAvailableGame(g.type));
// 서버가 받는 모양(마이그레이션의 정규식)과 서버의 하루 한도.
const SERVER_ID=/^[a-zA-Z0-9_-]{1,80}$/,SERVER_DAILY_IDS=500;

test('App의 모든 주소에 화면 이름이 있고, 없어진 주소는 남아 있지 않다',()=>{
 assert.ok(routes.length>50);
 for(const route of routes){
  const path=route.replace(/:[^/]+/g,'abc');
  assert.notEqual(screenOf(path).screen,'other',`${route} — src/domain/errorCounts.ts의 ERROR_SCREENS에 적어 주세요`);
  assert.equal(screenOf(`${path.toUpperCase()}/`).screen,screenOf(path).screen,'대문자나 끝 빗금이 있어도 같은 화면');
 }
 assert.deepEqual(ERROR_SCREENS.flatMap(([,,list])=>list).filter(r=>!routes.includes(r)),[]);
 assert.equal(new Set(ERROR_SCREENS.map(([id])=>id)).size,ERROR_SCREENS.length);
 assert.ok(ERROR_SCREENS.every(([id,name])=>/^[a-z-]+$/.test(id)&&!id.startsWith('play-')&&/[가-힣]/.test(name)));
});

test('번호 예시와 모든 활동: 서버가 받는 모양이고, 가짓수는 활동 판 수의 자리를 빼앗지 않는다',()=>{
 assert.equal(errorId('crash','/play/sig-boss-raid',known),'err-crash-play-sig-boss-raid');
 assert.equal(errorId('crash','/solo/play/sig-boss-raid',known),'err-crash-play-sig-boss-raid');
 assert.equal(errorId('load','/today',known),'err-load-today');
 assert.equal(errorId('load','/play/sig-boss-raid',known),'err-load-play','활동 번호는 놀이가 멈춘 때에만');
 assert.equal(activityKey('phone-play-031'),'phone-play');
 assert.equal(activityKey('low-animal-parade'),'low');
 // round 196: 혼자 하는 놀이가 늘어 활동 판 수의 자리를 넓혔다(240 → 210). 혼자 하는 놀이는 하나로, 예전 놀이는 첫 글자로 모은다.
 assert.equal(activityKey('solo-battle-rps'),'solo');assert.equal(activityKey('red_green'),'set-o');
 // round 198: 활동이 336가지로 늘어 자리를 더 넓혔다(210 → 164). 진행 화면이 같은 놀이는 한 번호로, 예전 놀이는 첫 글자 일곱 자씩 모은다.
 assert.equal(activityKey('course-out-map'),'course');assert.equal(activityKey('think-food'),'think');
 const ids=new Set<string>();
 for(const kind of KINDS){
  for(const route of [...routes,'/no/such/page'])ids.add(errorId(kind,route.replace(/:[^/]+/g,'abc'),known));
  for(const game of GAMES)ids.add(errorId(kind,`/play/${game.type}`,known));
 }
 for(const id of ids){assert.match(id,SERVER_ID);assert.ok(isErrorId(id));}
 assert.ok(GAMES.every(g=>!isErrorId(g.type)),'활동 번호와 섞이지 않는다');
 assert.ok(ids.size<=MAX_ERROR_IDS,`문제 번호가 ${ids.size}가지예요. ${MAX_ERROR_IDS}가지를 넘으면 activityKey에서 더 묶어 주세요`);
 assert.ok(AVAILABLE.length+MAX_ERROR_IDS<=SERVER_DAILY_IDS,`활동 ${AVAILABLE.length}가지와 문제 번호 ${MAX_ERROR_IDS}가지가 하루 ${SERVER_DAILY_IDS}가지를 넘어요`);
});

test('이상한 주소에서도 정해 둔 낱말만 나온다',()=>{
 const allowed=new Set(['other',...ERROR_SCREENS.map(([id])=>id)]);
 for(const path of ['','//','/board/3f2a-room-secret','/mobile/room-77/group-kim','/remote/ABCD12','/teacher/room/9f1c','/김철수','/play/김철수','/play/<script>','/play/__proto__','/play/constructor','/play/phone-play-999','/play/../../etc','/play/err-crash-home','/today/kim','/hub/screen/kim-cheolsu',`/play/${'a'.repeat(300)}`,'/sports/kim/deep','/try/010-1234-5678']){
  for(const kind of KINDS){
   const id=errorId(kind,path,known),[,,screen]=/^err-([a-z]+)-(.+)$/.exec(id)!;
   assert.match(id,SERVER_ID);
   assert.ok(allowed.has(screen)||screen==='play-other',`${path} → ${id}`);
  }
 }
 assert.equal(errorId('crash','/play/김철수',known),'err-crash-play-other');
 assert.equal(errorId('crash','/today/kim',known),'err-crash-other');
});

const ORIGIN='https://app.test',APP=`${ORIGIN}/assets/index-abc.js`;
const err=(name:string,message:string,stack=`${name}: ${message}\n    at x (${APP}:1:2)`)=>Object.assign(new Error(message),{name,stack});
test('우리 앱에서 난 오류만 센다',()=>{
 const ours=(e:unknown,where:{message?:string;filename?:string}={})=>isOurError(e,{origin:ORIGIN,...where});
 assert.equal(ours(err('TypeError',"Cannot read properties of undefined (reading 'cancel')")),true);
 assert.equal(ours(err('RangeError','Maximum call stack size exceeded','x@https://app.test/assets/GamePlayPage-1.js:1:2')),true,'Safari·Firefox의 줄 모양');
 assert.equal(ours(undefined,{message:'Uncaught oops',filename:APP}),true);
 const ignored:[string,unknown,{message?:string;filename?:string}?][]=[
  ['다른 사이트 스크립트',null,{message:'Script error.',filename:''}],
  ['ResizeObserver 알림',undefined,{message:'ResizeObserver loop completed with undelivered notifications.',filename:APP}],
  ['확장 프로그램',err('TypeError','x is null','at a (chrome-extension://abcd/content.js:1:1)')],
  ['확장 프로그램이 우리 함수를 감쌈',err('TypeError','x is null',`at a (${APP}:1:1)\nat b (moz-extension://abcd/content.js:1:1)`)],
  ['휴대폰 앱이 페이지에 끼운 스크립트',err('ReferenceError','inApp is not defined',`at ${ORIGIN}/play/x:1:1`),{filename:`${ORIGIN}/play/x`}],
  ['취소한 요청',err('AbortError','signal is aborted without reason')],
  ['끊긴 연결(Chrome)',err('TypeError','Failed to fetch')],
  ['끊긴 연결(Safari)',err('TypeError','Load failed')],
  ['끊긴 연결(Firefox)',err('TypeError','NetworkError when attempting to fetch resource.')],
  ['시간 초과',err('TimeoutError','signal timed out')],
  ['멈춘 소리',err('AbortError','The play() request was interrupted by a call to pause().')],
  ['화면 켜 두기·권한 거절',err('NotAllowedError','The request is not allowed by the user agent')],
  ['화면 파일(오류 화면이 따로 센다)',err('TypeError',`Failed to fetch dynamically imported module: ${APP}`)],
  ['글자만 던진 거절','timeout'],['빈 거절',undefined],
 ];
 for(const [why,error,where] of ignored)assert.equal(ours(error,where),false,why);
});

/** 실제 코드를 묶어 가짜 브라우저 안에서 돌린다. 요청은 여기서 잡고 밖으로 보내지 않는다. */
const bundle=(async()=>{
 const out=await build({stdin:{contents:"export * from './src/application/errorReport';export {startAppRuntime} from './src/application/appRuntime';export {countActivityPlay,setStatsEnabled} from './src/application/activityStats';export {ErrorBoundary} from './src/components/ErrorBoundary';",resolveDir:process.cwd(),loader:'ts'},
  bundle:true,write:false,format:'iife',globalName:'app',platform:'browser',jsx:'automatic',loader:{'.css':'empty'},logLevel:'silent',
  define:{'import.meta.env.VITE_SUPABASE_URL':'SUPABASE_URL','import.meta.env.VITE_SUPABASE_ANON_KEY':'"anon-key"','process.env.NODE_ENV':'"production"'}});
 return out.outputFiles[0].text;
})();
type Fetch=(url:string,init:RequestInit)=>Promise<unknown>;
interface Options {session?:Map<string,string>;local?:Map<string,string>;blocked?:boolean;online?:boolean;url?:string;fetch?:Fetch}
async function open(href:string,{session=new Map(),local=new Map(),blocked=false,online=true,url='https://abc.supabase.co',fetch}:Options={}){
 const requests:{url:string;init:RequestInit}[]=[],listeners=new Map<string,((e:unknown)=>void)[]>();
 const store=(map:Map<string,string>)=>({getItem:(k:string)=>{if(blocked)throw Error('denied');return map.get(k)??null;},setItem:(k:string,v:string)=>{if(blocked)throw Error('denied');map.set(k,String(v));},removeItem:(k:string)=>{if(blocked)throw Error('denied');map.delete(k);},key:()=>null,length:0});
 class ErrorEvent{constructor(public message:string,public filename:string,public error:unknown){}}
 const sandbox:Record<string,unknown>={
  SUPABASE_URL:url,URL,URLSearchParams,setTimeout,clearTimeout,performance,ErrorEvent,console:{...console,error(){}},
  location:new URL(href),navigator:{onLine:online,userAgent:'SecretBrowser/1.0'},document:{readyState:'loading'},
  localStorage:store(local),sessionStorage:store(session),
  addEventListener:(type:string,fn:(e:unknown)=>void)=>listeners.set(type,[...listeners.get(type)??[],fn]),removeEventListener(){},
  fetch:(u:string,init:RequestInit)=>{requests.push({url:u,init});return fetch?fetch(u,init):Promise.resolve({ok:true});},
 };
 sandbox.window=sandbox;
 vm.runInNewContext(await bundle,sandbox);
 const app=(sandbox as {app:{reportStoppedScreen(e:unknown):void;startAppRuntime():void;countActivityPlay(id:string):void;setStatsEnabled(on:boolean):void;ErrorBoundary:new(p:object)=>{componentDidCatch(e:unknown,i:object):void}}}).app;
 app.startAppRuntime();
 return {app,requests,session,local,
  go(next:string){sandbox.location=new URL(next,href);},
  uncaught:(error:unknown,message='Uncaught Error')=>listeners.get('error')!.forEach(fn=>fn(new ErrorEvent(message,APP,error))),
  rejected:(reason:unknown)=>listeners.get('unhandledrejection')!.forEach(fn=>fn({reason})),
  ids:async()=>{await new Promise(r=>setTimeout(r,30));return requests.map(r=>(JSON.parse(String(r.init.body)) as {activity:string}).activity);}};
}

test('보내는 것은 번호 하나뿐이다: 주소·방 번호·이름·오류 글·기기 정보가 섞이지 않는다',async()=>{
 const secret='SECRETKIM';
 for(const [path,expected] of [[`/mobile/room-${secret}/group-${secret}?name=${secret}#pin=${secret}`,'err-crash-mobile'],[`/play/sig-boss-raid?from=${secret}#x=${secret}`,'err-crash-play-sig-boss-raid'],[`/play/${secret}`,'err-crash-play-other']] as const){
  const page=await open(ORIGIN+path);
  page.app.reportStoppedScreen(err('TypeError',`${secret} 학생의 점수를 읽을 수 없어요`));
  assert.deepEqual(await page.ids(),[expected]);
  const [{url,init}]=page.requests,plain=statsRequest(expected,'https://abc.supabase.co','anon-key')!;
  // 활동 판 수와 한 글자도 다르지 않은 요청이다(번호만 다르다).
  assert.deepEqual(JSON.parse(JSON.stringify({url,init})),{url:plain.url,init:plain.init});
  assert.equal(init.keepalive,true,'화면이 닫히는 중에도 나간다');
  assert.equal(init.referrerPolicy,'no-referrer','열려 있던 주소도 붙이지 않는다');
  const all=JSON.stringify(page.requests);
  assert.ok(!all.includes(secret)&&!all.includes('SecretBrowser')&&!all.includes('학생')&&!all.includes('assets/'),all);
  assert.ok(![...page.session.values(),...page.local.values()].join(' ').includes(secret),'이 기기에도 적어 두지 않는다');
 }
});

test('멈춘 화면 하나는 한 번만 센다: 안쪽·바깥 오류 화면과 전체 오류 알림이 함께 알려도',async()=>{
 const page=await open(`${ORIGIN}/play/sig-boss-raid`),error=err('TypeError','x is undefined');
 page.uncaught(error);// 전체 알림이 먼저 와도
 page.app.reportStoppedScreen(error);// 놀이 오류 화면
 new page.app.ErrorBoundary({}).componentDidCatch(error,{});// 앱 전체 오류 화면
 new page.app.ErrorBoundary({}).componentDidCatch(err('TypeError','오류 화면까지 멈춤'),{});
 page.rejected(error);page.uncaught(err('TypeError','멈춘 뒤 따라온 오류'));
 assert.deepEqual(await page.ids(),['err-crash-play-sig-boss-raid']);
 // 화면이 멈추지 않은 곳의 오류는 종류마다 한 번씩.
 page.go('/today');
 page.uncaught(err('TypeError','a'));page.uncaught(err('TypeError','b'));page.rejected(err('TypeError','c'));page.rejected(err('TypeError','d'));
 assert.deepEqual(await page.ids(),['err-crash-play-sig-boss-raid','err-error-today','err-promise-today']);
});

test('같은 번호는 화면을 새로 열어야 다시 세고, 한 탭에서는 다섯 번까지만 센다',async()=>{
 const session=new Map<string,string>(),seen:string[]=[];
 for(let load=0;load<8;load++){
  const page=await open(`${ORIGIN}/board/r1`,{session});
  page.app.reportStoppedScreen(err('TypeError','a'));page.app.reportStoppedScreen(err('TypeError','b'));
  const ids=await page.ids();assert.ok(ids.length<=1);seen.push(...ids);
 }
 assert.deepEqual(seen,Array(5).fill('err-crash-board'));
 const page=await open(`${ORIGIN}/board/r1`,{session});page.app.countActivityPlay('sig-boss-raid');
 assert.deepEqual(await page.ids(),['sig-boss-raid'],'활동 판 수는 막지 않는다');
});

test('화면 파일은 다시 해 봐도 못 받았을 때만 센다. 인터넷이 끊겼으면 세지 않는다',async()=>{
 const chunk=()=>err('TypeError',`Failed to fetch dynamically imported module: ${APP}`),session=new Map<string,string>();
 const first=await open(`${ORIGIN}/today`,{session});
 first.app.reportStoppedScreen(chunk());assert.deepEqual(await first.ids(),[],'처음 한 번은 다시 열기를 기다린다');
 const second=await open(`${ORIGIN}/today`,{session});
 second.app.reportStoppedScreen(chunk());assert.deepEqual(await second.ids(),['err-load-today'],'새로고침 뒤에도 못 받음');
 const same=await open(`${ORIGIN}/play/sig-boss-raid`);
 same.app.reportStoppedScreen(chunk());same.app.reportStoppedScreen(chunk());assert.deepEqual(await same.ids(),['err-load-play'],'다시 열기를 눌러도 못 받음');
 const once=await open(`${ORIGIN}/today`),failed=chunk();
 once.app.reportStoppedScreen(failed);once.app.reportStoppedScreen(failed);assert.deepEqual(await once.ids(),[],'같은 실패를 두 오류 화면이 알린 것은 다시 해 본 것이 아니다');
 const other=await open(`${ORIGIN}/week`,{session});other.app.reportStoppedScreen(chunk());assert.deepEqual(await other.ids(),[],'다른 화면의 첫 실패');
 const offline=await open(`${ORIGIN}/today`,{online:false});
 for(let i=0;i<3;i++)offline.app.reportStoppedScreen(chunk());
 offline.app.reportStoppedScreen(err('TypeError','a'));offline.uncaught(err('TypeError','b'));
 assert.deepEqual(await offline.ids(),[]);
});

test('활동 판 수와 같은 조건에서만 보내고, 세다가 생긴 문제는 밖으로 나오지 않는다',async()=>{
 const run=async(options:Options)=>{const page=await open(`${ORIGIN}/today`,options);assert.doesNotThrow(()=>{page.app.reportStoppedScreen(err('TypeError','a'));page.app.reportStoppedScreen(null);page.app.reportStoppedScreen('글자');page.rejected(err('TypeError','b'));});return page.ids();};
 assert.deepEqual(await run({local:new Map([['physical_stats_off_v1','1']])}),[],'개인정보 안내에서 껐을 때');
 assert.deepEqual(await run({url:''}),[],'서버 주소가 없는 시험 화면');
 assert.deepEqual(await run({url:'http://127.0.0.1:9'}),[]);
 assert.deepEqual(await run({blocked:true}),['err-crash-today'],'저장소가 막혀도 센다');
 assert.deepEqual(await run({fetch:()=>{throw Error('막힘');}}),['err-crash-today'],'한 번 해 보고 되풀이하지 않는다');
 let leaked=0;const count=()=>{leaked++;};process.on('unhandledRejection',count);
 assert.deepEqual(await run({fetch:()=>Promise.reject(Error('끊김'))}),['err-crash-today']);
 await new Promise(r=>setTimeout(r,20));process.off('unhandledRejection',count);assert.equal(leaked,0);
});

test('세 오류 화면이 모두 알리고, 읽기 쉬운 문제 번호를 보여 준다',()=>{
 for(const name of ['ErrorBoundary','PlayErrorBoundary','ClassroomErrorBoundary']){
  const source=read(`src/components/${name}.tsx`);
  assert.match(source,/componentDidCatch\([^)]*\) \{[^}]*reportStoppedScreen\(error\);/,name);
  assert.match(source,/<ErrorCode kind=/,name);
 }
 // 오류 화면이 그려지다 또 멈추면 빈 화면이 된다. 옛 아이폰에 없는 기능을 쓰지 않는다.
 for(const file of ['src/domain/errorCounts.ts','src/application/errorReport.ts','src/components/ErrorCode.tsx'])assert.doesNotMatch(read(file).replace(/\/\*[\s\S]*?\*\//g,''),/\.at\(|hasOwn|replaceAll|\(\?<[=!]|structuredClone/,file);
 const at=new Date(2026,11,24,10,2);
 assert.equal(problemCode('/play/sig-boss-raid',ERROR_KINDS.crash,at,'보스전'),'보스전 · 12월 24일 10:02 · 화면 멈춤');
 const code=problemCode('/mobile/room-abc/group-9?x=1',ERROR_KINDS.load,at);
 assert.equal(code,'모둠 기기 · 12월 24일 10:02 · 화면 파일 못 받음');
 assert.doesNotMatch([problemCode('/김철수/x',ERROR_KINDS.crash,at),...Object.values(ERROR_KINDS),...ERROR_SCREENS.map(([,name])=>name)].join(''),/김철수|[a-z]{2,}/);
});

test('관리자 화면: 문제 번호는 따로 모으고, 많이 한 활동과 판 수에는 넣지 않는다',()=>{
 assert.deepEqual(describeErrorId('err-crash-play-sig-boss-raid',AVAILABLE),{screen:GAMES.find(g=>g.type==='sig-boss-raid')!.name,among:[],problem:'화면 멈춤'});
 assert.deepEqual(describeErrorId('err-load-today',AVAILABLE),{screen:'오늘 수업',among:[],problem:'화면 파일 못 받음'});
 const group=describeErrorId('err-crash-play-low',AVAILABLE);
 assert.equal(group.screen,`저학년 놀이터 ${group.among.length}개 중 하나`);assert.ok(group.among.length>1);
 assert.equal(describeErrorId('err-crash-play-other',AVAILABLE).screen,'놀이 화면');
 // 셀 수 있는 번호는 모두 우리말 이름이 있다.
 for(const game of AVAILABLE){const it=describeErrorId(errorId('crash',`/play/${game.type}`,known),AVAILABLE);assert.ok(it.screen===game.name||it.among.includes(game.name),game.type);}
 // 누가 지어 보낸 번호는 글자 그대로 보여 주지 않는다.
 for(const id of ['err-','err-x','err-constructor-home','err-crash-kim-cheolsu'])assert.doesNotMatch(Object.values(describeErrorId(id,AVAILABLE)).join(' '),/kim|constructor/);
 const card=read('src/presentation/components/ActivityStatsCard.tsx');
 assert.match(card,/rows=rowsOf\(state,false\),total=rows\.reduce/);assert.match(card,/const rows=rowsOf\(load,true\);/);
 assert.match(card,/종목 교실 수업은 이 숫자에 넣지 않아요/);
 // 이 합계를 읽는 곳은 관리자 카드 하나뿐이다. 새로 읽는 곳이 생기면 isErrorId로 문제 번호를 빼야 한다.
 const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
 const readers=['src','api','server','teacher-studio'].flatMap(files).filter(f=>/\.(tsx?|js|mjs)$/.test(f)&&!f.includes('node_modules')&&read(f).includes('activity_play_summary'));
 assert.deepEqual(readers,['src/presentation/components/ActivityStatsCard.tsx']);
});

test('개인정보 안내가 두 가지 횟수를 모두 쉬운 말로 알린다',()=>{
 const page=read('src/presentation/PrivacyPage.tsx');
 const box=page.slice(page.indexOf('data-stats-setting'),page.indexOf('data-stats-toggle'));
 assert.match(box,/이때 보내는 것은 활동 번호 하나뿐이에요/);
 assert.match(box,/data-stats-errors>[^<]*“어느 화면에서 어떤 종류의 문제가 났다”는 횟수만/);
 assert.match(box,/이름·적은 글·인터넷 주소·오류 내용은 보내지 않아요/);
 assert.match(box,/끄면 두 가지 모두 보내지 않아요/);
});
