// AI 수업 준비실: 밑줄이 든 활동 번호, 멈춤 화면, 두 가지 배포 방법, 운영 점검.
import {renderHtml,textOf} from './render-for-test';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import React,{createElement,type ReactElement} from 'react';
import {execFile} from 'node:child_process';
import {createServer} from 'node:http';
import {promisify} from 'node:util';
import {mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import type {AddressInfo} from 'node:net';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {ACTIVITY_ID,lessonTransferLink,lessonTransferLinkOrNull,parseLessonTransfer,savePublicSetupReturn,takePublicSetupReturn,teacherLoginTarget,type PublicLessonTransfer} from '../src/domain/publicLessonTransfer';
import {participationLink,readParticipationCues} from '../src/domain/participationCues';
import type {AiResponse,TeacherOutput} from '../src/domain/teacherAi';
import {requestStudio,StudioRequestError} from '../teacher-studio/studioRequest';
import {draftText,setupLink,type StudioForm} from '../teacher-studio/studioForm';
import {rememberStudio,recallStudio} from '../teacher-studio/studioMemory';

const run=promisify(execFile);
const read=(path:string)=>readFileSync(path,'utf8');
const json=(path:string)=>JSON.parse(read(path));
const ORIGIN='https://physical-pi.vercel.app';
const ids=[...new Set(GAMES.map(game=>game.type))];
const lesson=(activityId:string):PublicLessonTransfer=>({v:1,activityId,grade:'3~4학년군',goal:'협동과 소통',place:'체육관',device:'태블릿 PC',minutes:40});

/* ── 활동 번호 규칙 ── */
test('모든 활동 번호로 수업방 준비 링크를 만들고 그대로 다시 읽는다',()=>{
 assert(ids.length>200);
 assert(AVAILABLE_GAMES.some(game=>game.type.includes('_')),'밑줄이 든 활동이 있어야 이 시험이 뜻이 있다');
 for(const id of ids){
  assert.match(id,ACTIVITY_ID);
  const url=new URL(lessonTransferLink(ORIGIN,lesson(id)));
  assert.equal(url.pathname,'/teacher/setup');
  assert.deepEqual(parseLessonTransfer(url.hash),lesson(id),id);
 }
});
test('활동 번호가 아닌 값은 여전히 거절하고, 화면용 함수는 오류 대신 null을 준다',()=>{
 for(const bad of ['','a/b','../x','a b','a.b','A','활동','a?b','a#b','a%2f','a\nb','a'.repeat(81)]){
  assert.throws(()=>lessonTransferLink(ORIGIN,lesson(bad)),bad);
  assert.equal(lessonTransferLinkOrNull(ORIGIN,lesson(bad)),null,bad);
 }
 assert.equal(lessonTransferLinkOrNull(ORIGIN,{...lesson('zigzag'),minutes:200}),null);
 assert.equal(lessonTransferLinkOrNull(ORIGIN,{...lesson('zigzag'),student:'x'}),null);
 assert.equal(lessonTransferLinkOrNull(ORIGIN,null),null);
 // 규칙은 한 곳에만 둔다.
 assert.equal([...read('src/domain/publicLessonTransfer.ts').matchAll(/\{1,80\}/g)].length,1);
});
test('Google 로그인을 다녀와도 모든 활동이 남는다(추천 링크와 ?game= 주소)',()=>{
 const names=['sessionStorage','location'] as const,old=names.map(name=>Object.getOwnPropertyDescriptor(globalThis,name));
 const data=new Map<string,string>();
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v),removeItem:(k:string)=>void data.delete(k)}});
 const at=(url:string)=>{const u=new URL(url,ORIGIN);Object.defineProperty(globalThis,'location',{configurable:true,value:{origin:u.origin,pathname:u.pathname,search:u.search,hash:u.hash}});};
 try{
  for(const id of ids){
   const link=lessonTransferLink(ORIGIN,lesson(id));
   at(link);savePublicSetupReturn();assert.equal(takePublicSetupReturn(),link.replace(ORIGIN,''),id);
   at(`/teacher/setup?game=${id}`);savePublicSetupReturn();assert.equal(takePublicSetupReturn(),`/teacher/setup?game=${id}`);
   assert.equal(data.size,0);
  }
  at('/teacher/setup?game=a%2Fb');savePublicSetupReturn();assert.equal(takePublicSetupReturn(),'/teacher/setup');
 }finally{names.forEach((name,i)=>{if(old[i])Object.defineProperty(globalThis,name,old[i]!);else Reflect.deleteProperty(globalThis,name);});}
});
test('로그인 뒤 돌아갈 곳: 준비 조건이 있으면 그 주소, 없으면 보던 주소 그대로',()=>{
 const withGame='/teacher/setup?game=talchum_korea';
 assert.equal(teacherLoginTarget(withGame,'/teacher/setup?game=talchum_korea'),withGame);
 assert.equal(teacherLoginTarget('/teacher/setup','/teacher/setup?reuse=1'),'/teacher/setup?reuse=1');
 assert.equal(teacherLoginTarget('/teacher/setup','/teacher/manage'),'/teacher/setup');
 assert.equal(teacherLoginTarget(null,'/teacher/members'),'/teacher/members');
 assert.equal(teacherLoginTarget(null,null),'/teacher');
});
test('학생 활동 링크의 안내 문구는 URLSearchParams.size가 없는 브라우저에서도 읽힌다',()=>{
 const cues={activityId:'one_leg',mission:'한 발로 서요.',roles:'친구와 바꿔요.',waiting:'박자를 세요.'};
 const hash=new URL(participationLink(ORIGIN,cues)).hash,size=Object.getOwnPropertyDescriptor(URLSearchParams.prototype,'size');
 Reflect.deleteProperty(URLSearchParams.prototype,'size'); // Safari 16·Chrome 112처럼
 try{
  assert.equal((new URLSearchParams('a=1') as {size?:number}).size,undefined);
  assert.deepEqual(readParticipationCues(hash,'one_leg'),cues);
  assert.equal(readParticipationCues(hash+'&token=x','one_leg'),null);
  assert.equal(readParticipationCues(hash+'&'+hash.slice(1),'one_leg'),null);
 }finally{if(size)Object.defineProperty(URLSearchParams.prototype,'size',size);}
});

/* ── 채택한 화면과 멈춤 화면 ── */
const form=(patch:Partial<StudioForm>={}):StudioForm=>({activityMinutes:10,weather:'제약 없음',observations:[],aggregate:null,task:'plan',activityId:'talchum_korea',grade:'3~4학년군',goal:'협동과 소통',place:'체육관',device:'태블릿 PC',deviceCount:'모둠별 1대',minutes:40,groupSize:6,classSize:24,consent:true,adultTeacher:true,...patch});
const cite=(activityId:string)=>[{activityId,field:'description',quote:'원문 한 줄이에요.'}];
const draft=(patch:object={})=>({title:'탈춤 수업 초안',recommendations:[],sections:[{heading:'본활동',minutes:25,content:'둘이 마주 보고 어깨춤을 춰요.',citations:cite('talchum_korea')}],safety:[{activityId:'talchum_korea',quote:'주변을 비우고 시작해요.'}],teacherChecks:['현장 공간을 확인했나요?'],...patch} as unknown as TeacherOutput);
const response={model:'시험 모델',generatedAt:'2026-12-24T00:00:00Z',sourceVersion:'시험 자료'} as unknown as AiResponse;
const links=(html:string)=>[...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
async function result(f:StudioForm,d:TeacherOutput,adopted=true){
 const {StudioResult}=await import('../teacher-studio/StudioResult');const no=()=>{};
 return renderHtml(createElement(StudioResult,{form:f,draft:d,response,reviewed:true,adopted,busy:false,onEdit:no,onReviewed:no,onAdopt:no,onDownload:no,onDiscard:no,onNext:no,onMessage:no}));
}
test('밑줄이 든 활동도 채택하면 초안과 수업방 준비 단추가 함께 보인다',async()=>{
 const html=await result(form(),draft());
 assert.match(textOf(html),/둘이 마주 보고 어깨춤을 춰요/);assert.match(textOf(html),/채택 활동으로 수업방 준비/);
 assert.equal(parseLessonTransfer(new URL(links(html)[0]).hash)?.activityId,'talchum_korea');
 const underscored=ids.filter(id=>id.includes('_')).slice(0,3);
 const picks=await result(form({task:'recommend',activityId:null}),draft({sections:[],recommendations:underscored.map(activityId=>({activityId,reason:'목표와 잘 맞아요.',citations:cite(activityId)}))}));
 assert.deepEqual(links(picks).map(href=>parseLessonTransfer(new URL(href).hash)?.activityId),underscored);
 assert.deepEqual(links(await result(form(),draft(),false)),[],'채택하기 전에는 링크가 없다');
});
test('링크를 만들 수 없으면 그 단추만 빠지고 초안은 그대로 보인다',async()=>{
 for(const f of [form({activityId:'이상한 번호'}),form({minutes:5}),form({activityId:null})]){
  assert.equal(setupLink(f,f.activityId),null);
  const text=textOf(await result(f,draft()));
  assert.match(text,/둘이 마주 보고 어깨춤을 춰요/);assert.doesNotMatch(text,/수업방 준비/);
 }
});
test('화면이 멈추면 하얀 화면 대신 초안을 되찾는 안내가 나온다',async()=>{
 const {StudioErrorBoundary}=await import('../teacher-studio/StudioErrorBoundary');
 const screen=async()=>{const boundary=new StudioErrorBoundary({children:null});boundary.state={...boundary.state,...StudioErrorBoundary.getDerivedStateFromError()};return renderHtml(boundary.render() as ReactElement);};
 assert.equal(recallStudio(),null);
 const empty=textOf(await screen());assert.match(empty,/화면이 잠깐 멈췄어요/);assert.match(empty,/다시 열기/);assert.doesNotMatch(empty,/초안/);
 rememberStudio({form:form(),step:2,chosen:true,response,draft:draft()});
 const kept=textOf(await screen());
 assert.match(kept,/초안은 아직 남아 있어요/);assert.match(kept,/초안 다시 열기/);assert.match(kept,/처음부터 다시 시작/);
 assert.match(kept,/둘이 마주 보고 어깨춤을 춰요/);assert.doesNotMatch(kept,/Error|undefined|null/);
 // 초안이 깨져 있어도 안내는 떠야 한다.
 rememberStudio({form:form(),step:2,chosen:true,response,draft:{title:'x'} as unknown as TeacherOutput});
 assert.match(textOf(await screen()),/화면이 잠깐 멈췄어요/);
 assert.match(draftText(draft(),response,'머리말'),/머리말\n\n본활동 · 25분\n둘이 마주/);
 // 맨 바깥을 감싸고, 다시 그려진 화면은 메모리의 초안으로 시작한다.
 assert.match(read('teacher-studio/main.tsx'),/<ThemeProvider><StudioErrorBoundary>.*<Studio\/>.*<\/StudioErrorBoundary><\/ThemeProvider>/);
 assert.match(read('teacher-studio/Studio.tsx'),/useState<TeacherOutput \| null>\(kept\?\.draft\?\?null\)/);
 assert.doesNotMatch(read('teacher-studio/studioMemory.ts'),/(local|session)Storage/,'초안은 브라우저 저장소에 쓰지 않는다');
});
test('연결이 끊기거나 서버가 엉뚱한 답을 해도 한국어 문장으로 알려 준다',async()=>{
 const fails=(fetcher:typeof fetch)=>requestStudio('generate',{},fetcher).then(()=>assert.fail('실패해야 한다'),error=>{assert(error instanceof StudioRequestError);return error;});
 assert.match((await fails(async()=>{throw new TypeError('Failed to fetch');})).message,/인터넷을 확인하고 다시 눌러/);
 const html=await fails(async()=>new Response('<html>An error occurred</html>',{status:504}));assert.equal(html.status,504);assert.match(html.message,/제대로 답하지 않았어요/);
 const limited=await fails(async()=>new Response(JSON.stringify({error:'잠시 후 다시 시도하세요.'}),{status:429,headers:{'Retry-After':'37'}}));assert.equal(limited.message,'잠시 후 다시 시도하세요.');assert.equal(limited.retrySeconds,37);
 // 선생님이 직접 멈춘 것은 연결 오류로 바꾸지 않는다. AbortSignal.any·timeout이 없는 브라우저에서도 된다.
 const any=Object.getOwnPropertyDescriptor(AbortSignal,'any'),timeout=Object.getOwnPropertyDescriptor(AbortSignal,'timeout');
 Reflect.deleteProperty(AbortSignal,'any');Reflect.deleteProperty(AbortSignal,'timeout');
 try{
  assert.deepEqual(await requestStudio('status',undefined,async()=>new Response('{"authenticated":true}')),{authenticated:true});
  const stop=new AbortController();
  const waiting=requestStudio('generate',{},(_url,options)=>new Promise((_,reject)=>options!.signal!.addEventListener('abort',()=>reject(new DOMException('stopped','AbortError')))),stop.signal);
  stop.abort();await assert.rejects(waiting,(error:Error)=>error.name==='AbortError');
 }finally{if(any)Object.defineProperty(AbortSignal,'any',any);if(timeout)Object.defineProperty(AbortSignal,'timeout',timeout);}
});

/* ── 실제로 눌러 보기 ── */
type Node={type:unknown;props:Record<string,any>};
/** 화면 하나를 브라우저 없이 살려 둔다: 상태와 효과가 돌고, 안의 다른 화면은 그리지 않고 넘겨받은 값만 본다. */
function live(Screen:(props:any)=>unknown,props:object={}){
 const inner=(React as unknown as Record<string,{H:unknown}>).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
 const slots:any[]=[];let at=0,tree:unknown,effects:(()=>void)[]=[];
 const hooks={
  useState:(first:unknown)=>{const slot=slots[at]??={value:typeof first==='function'?first():first};at++;slot.set??=(next:unknown)=>{slot.value=typeof next==='function'?next(slot.value):next;};return [slot.value,slot.set];},
  useRef:(first:unknown)=>slots[at++]??={current:first},
  useId:()=>`id${at++}`,
  useEffect:(run:()=>unknown,deps?:unknown[])=>{const i=at++,old=slots[i];if(!old||!deps||deps.some((dep,k)=>!Object.is(dep,old.deps[k])))effects.push(()=>{old?.stop?.();slots[i]={deps,stop:run()};});},
 };
 const draw=()=>{const before=inner.H;inner.H=hooks;at=0;effects=[];try{tree=Screen(props);}finally{inner.H=before;}effects.forEach(run=>run());};
 const under=(node:unknown):Node[]=>Array.isArray(node)?node.flatMap(under):node&&typeof node==='object'&&'props' in node?[node as Node,...under((node as Node).props.children)]:[],nodes=()=>under(tree);
 const words=(node:unknown):string=>Array.isArray(node)?node.map(words).join(''):node&&typeof node==='object'&&'props' in node?words((node as Node).props.children):typeof node==='string'||typeof node==='number'?String(node):'';
 const settle=async()=>{for(let i=0;i<6;i++){await new Promise(done=>setTimeout(done,0));draw();}};
 const find=(name:string)=>{const button=nodes().find(node=>node.type==='button'&&words(node).includes(name));assert(button,name);return button;};
 draw();
 return {settle,find,words:()=>words(tree),
  part:(type:unknown)=>nodes().find(node=>node.type===type)!.props,
  alerts:()=>nodes().filter(node=>node.props.role==='alert').map(words),
  press:async(name:string)=>{const button=find(name);assert(!button.props.disabled,`${name} 단추를 누를 수 있어야 한다`);button.props.onClick();await settle();},
  check:async(label:string)=>{const box=under(nodes().find(node=>node.type==='label'&&words(node).includes(label))).find(node=>node.type==='input')!;box.props.onChange({target:{checked:true}});await settle();},
 };
}
/** 화면이 쓰는 브라우저 기능만 잠깐 넣고, 서버 답은 answer가 정한다. */
async function withBrowser(answer:(action:string,options?:RequestInit)=>Response|Promise<Response>,run:()=>Promise<void>){
 const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v),removeItem:(k:string)=>void data.delete(k)};
 const fakes:Record<string,unknown>={sessionStorage:store,localStorage:store,location:new URL(ORIGIN+'/'),history:{replaceState(){}},matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){},dispatchEvent(){},
  fetch:async(url:string,options?:RequestInit)=>answer(new URL(url,ORIGIN).searchParams.get('action')!,options)};
 const old=Object.keys(fakes).map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)] as const);
 for(const [name,value] of Object.entries(fakes))Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
 try{await run();}finally{for(const [name,was] of old)if(was)Object.defineProperty(globalThis,name,was);else Reflect.deleteProperty(globalThis,name);}
}
const offline=async():Promise<Response>=>{throw new TypeError('Failed to fetch');};
const badGateway=async()=>new Response('<html>Bad gateway</html>',{status:502});
const reply=(body:object,status=200)=>new Response(JSON.stringify(body),{status});
test('Google 로그인 단추를 눌러 실패해도 영어 오류가 보이지 않는다',async()=>{
 const {TeacherAccountForm}=await import('../src/presentation/components/TeacherAccountForm');
 for(const endpoint of ['studio','teacher'])for(const [answer,shown] of [
  [offline,'연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'],[badGateway,'연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'],
  [async()=>reply({enabled:false}),/^Google 로그인 연결을 준비 중입니다/], // 우리가 쓴 한국어 문장은 그대로 보인다.
 ] as [()=>Promise<Response>,string|RegExp][])await withBrowser(answer,async()=>{
  const page=live(TeacherAccountForm,{endpoint});await page.check('저는 교사이고');await page.press('Google로 계속하기');
  const alerts=page.alerts();assert.equal(alerts.length,1);if(typeof shown==='string')assert.equal(alerts[0],shown);else assert.match(alerts[0],shown);
  assert.equal(page.find('Google로 계속하기').props.disabled,false,'다시 누를 수 있다');
 });
});
const signedIn=()=>reply({authenticated:true,configured:true,aiReady:true,model:'시험 모델',localSetup:false});
async function openStudio(step=2){
 rememberStudio({form:form(),step,chosen:true,response,draft:draft()});
 const {Studio}=await import('../teacher-studio/Studio'),{StudioResult}=await import('../teacher-studio/StudioResult');
 const page=live(Studio);await page.settle();return {...page,result:()=>page.part(StudioResult)};
}
test('초안을 다시 만들다 실패하거나 멈춰도 고쳐 둔 초안이 남고, 새 초안은 다시 검토해야 채택된다',async()=>{
 const mine='내가 고친 문장이에요.',renewed=draft({title:'새로 만든 초안'});
 let generate:()=>Promise<Response>=offline;
 await withBrowser(action=>action==='generate'?generate():signedIn(),async()=>{
  for(const [name,fail] of [['끊김',offline],['502',badGateway],['429',async()=>reply({error:'잠시 후 다시 시도하세요.'},429)],['멈춤',()=>new Promise<Response>(()=>{})]] as const){
   generate=fail;const page=await openStudio();
   page.result().onEdit({sections:[{...draft().sections[0],content:mine}]});await page.settle();
   page.result().onReviewed(true);page.result().onAdopt();await page.settle();
   await page.check('전송 조건에 학생 개인정보가 없고');await page.press('Gemini AI 초안 생성');
   if(name==='멈춤')await page.press('생성 응답 기다리기 중단');else assert.equal(page.alerts().length,1,name);
   assert.equal(page.result().draft?.sections[0].content,mine,name);assert.equal(page.result().adopted,true,name);
   assert.equal(recallStudio()?.draft?.sections[0].content,mine,`${name}: 화면이 멈춰도 되찾을 수 있다`);
  }
  // 기다리는 동안 앞 초안을 채택해 두어도 새 초안까지 채택된 것으로 나오지 않는다.
  let answer:(value:Response)=>void=()=>{};generate=()=>new Promise(done=>{answer=done;});
  const page=await openStudio();await page.check('전송 조건에 학생 개인정보가 없고');await page.press('Gemini AI 초안 생성');
  page.result().onReviewed(true);page.result().onAdopt();await page.settle();assert.equal(page.result().adopted,true);
  answer(reply({...response,result:renewed}));await page.settle();
  assert.equal(page.result().draft.title,'새로 만든 초안');assert.equal(page.result().reviewed,false);assert.equal(page.result().adopted,false);
 });
});
test('사용량 확인이 실패하면 어느 단계에서든 그 칸에 알리고, 생성 단추 아래에는 남기지 않는다',async()=>{
 let usage:()=>Promise<Response>=offline;
 await withBrowser(action=>action==='usage'?usage():signedIn(),async()=>{
  const page=await openStudio(0),said='연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.';
  await page.press('사용량 확인');assert.deepEqual(page.alerts(),[said]);
  usage=async()=>reply({used:7,dailyLimit:100,busySeconds:0,resetAt:'2026-12-25T00:00:00Z'});
  await page.press('사용량 확인');assert.deepEqual(page.alerts(),[]);assert.match(page.words(),/오늘 7\/100요청/);
  await page.press('다음 조건 확인');await page.press('다음 조건 확인');page.find('Gemini AI 초안 생성');assert.deepEqual(page.alerts(),[]);
 });
});

/* ── 두 가지 배포 방법 ── */
const headersOf=(config:{headers:{source:string;headers:{key:string;value:string}[]}[]})=>Object.fromEntries(config.headers.find(rule=>rule.source==='/(.*)')!.headers.map(h=>[h.key,h.value]));
test('배포 폴더와 저장소에서 바로 만들기가 같은 보안 머리글·주소 규칙·함수를 쓴다',async()=>{
 const repo=process.cwd(),dir=realpathSync(mkdtempSync(join(tmpdir(),'studio-deploy-')));
 try{
  // 저장소를 건드리지 않게 임시 폴더에서 준비 명령을 돌린다. 여기는 git이 없으므로 커밋 번호 없이도 되는지 함께 본다.
  for(const name of readdirSync(repo))if(!name.startsWith('.git')&&!['.studio-deploy','node_modules','dist','dist-teacher'].includes(name))symlinkSync(resolve(repo,name),join(dir,name));
  await run(process.execPath,[resolve('scripts/prepare-studio-deploy.mjs')],{cwd:dir});
  const out=join(dir,'.studio-deploy'),made=json(join(out,'vercel.json')),direct=json('teacher-studio/vercel.json');
  for(const key of ['framework','functions','rewrites','headers'])assert.deepEqual(made[key],direct[key],key);
  const headers=headersOf(direct);
  assert.equal(headers['X-Frame-Options'],'DENY');assert.equal(headers['X-Content-Type-Options'],'nosniff');assert.equal(headers['Referrer-Policy'],'no-referrer');
  assert.match(headers['Permissions-Policy'],/camera=\(\)/);
  for(const part of ["default-src 'self'","script-src 'self';","frame-ancestors 'none'","base-uri 'self'","form-action 'self'"])assert(headers['Content-Security-Policy'].includes(part),part);
  assert.equal(made.buildCommand,'npm run verify:studio-deploy');assert.equal(made.outputDirectory,'dist-teacher');
  assert.deepEqual(json(join(out,'studio-source.json')),{commit:null});
  // Root Directory가 teacher-studio로 바뀐 프로젝트에도 같은 폴더를 올릴 수 있다.
  assert.equal(read(join(out,'teacher-studio/vercel.json')),read('teacher-studio/vercel.json'));
  assert.equal(read(join(out,'teacher-studio/api/studio.ts')),read('teacher-studio/api/studio.ts'));
  assert.match(read(join(out,'.vercelignore')),/^\.env\*$/m);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('저장소에서 바로 만들 때 필요한 명령과 함수가 있고, 메인 앱 배포에는 섞이지 않는다',async()=>{
 const config=json('teacher-studio/vercel.json');
 assert.equal(config.installCommand,'cd .. && npm ci');
 assert.match(config.buildCommand,/^cd \.\. && npm run verify:studio-deploy && .*mv dist-teacher teacher-studio\/dist$/);
 assert.equal(config.outputDirectory,'dist','결과 폴더는 Root Directory 안이어야 한다');
 const entry=await import('../teacher-studio/api/studio'),handler=await import('../server/studioHandler');
 assert.equal(entry.default,handler.default);assert.equal(entry.maxDuration,handler.maxDuration);
 assert.deepEqual(config.functions,{'api/studio.ts':{maxDuration:entry.maxDuration}});
 // 그 빌드가 돌리는 검사 파일을 .vercelignore가 빼지 않는다.
 const ignore=read('.vercelignore').split('\n'),scripts=json('package.json').scripts as Record<string,string>;
 for(const file of ['scripts/verify-deploy.mjs',...scripts['test:studio'].split(' ').filter(word=>word.startsWith('scripts/'))])assert(ignore.includes('!'+file),file);
 assert(!ignore.some(line=>/^\/?teacher-studio/.test(line)));
 // 메인 앱: 함수는 맨 위 api/ 것뿐이고, 준비실 빌드 명령을 쓰지 않는다.
 assert(!readdirSync('api').some(name=>name.startsWith('studio')));
 const main=json('vercel.json');assert.equal(main.buildCommand,'npm run build');assert.equal(main.outputDirectory,'dist');assert(!('functions' in main));
});

/* ── 주소 규칙과 운영 점검 ── */
const matches=(config:{rewrites:{source:string;destination:string}[]},path:string)=>config.rewrites.some(rule=>rule.destination==='/index.html'&&new RegExp('^'+rule.source+'$').test(path));
test('메인 앱의 모든 화면 주소가 앱으로 이어지고 /api와 앱 파일은 건드리지 않는다',()=>{
 const config=json('vercel.json');
 const routes=[...read('src/App.tsx').matchAll(/<Route path="([^"]+)"/g)].map(m=>m[1]).filter(path=>path!=='*').map(path=>path.replaceAll(/:(\w+)/g,'sample-$1'));
 assert(routes.length>40);for(const must of ['/join','/board','/play/sample-gameType'])assert(routes.includes(must),must);
 for(const path of [...routes,'/play/sig-boss-raid','/play/talchum_korea'])assert(matches(config,path),path);
 // 없는 앱 파일을 부르면 HTML이 아니라 404가 와야 옛 화면을 다시 고칠 수 있다.
 for(const path of ['/api/health','/api/teacher','/assets/index-old.js','/fonts/x.woff2','/vision/x.wasm'])assert(!matches(config,path),path);
 // rewrites는 진짜 파일을 먼저 찾은 뒤에 쓰인다. 파일보다 먼저 적용되는 옛 routes 설정을 쓰지 않고, 화면 주소와 이름이 겹치는 폴더도 없다.
 assert(!('routes' in config));
 const top=new Set(routes.map(path=>path.split('/')[1]));
 for(const name of readdirSync('public'))assert(!top.has(name),name);
 const studio=json('teacher-studio/vercel.json');assert(matches(studio,'/google-callback'));assert(matches(studio,'/'));assert(!matches(studio,'/api/studio'));assert(!('routes' in studio));
});
test('운영 점검: 안쪽 주소·앱 파일·준비실 버전을 보고, 깨지면 실패로 끝난다',async()=>{
 const shell='<!doctype html><html><body><div id="root"></div><script type="module" crossorigin src="/assets/index-a.js"></script></body></html>';
 let broken='',built:string|null=new Date().toISOString();
 const server=createServer((req,res)=>{
  const path=req.url!.split('?')[0],send=(status:number,type:string,body:string)=>{res.writeHead(status,{'content-type':type});res.end(body);};
  if(path===broken)return send(404,'text/plain','The page could not be found');
  if(path.startsWith('/api/'))return send(200,'application/json','{"ok":true}');
  if(path.startsWith('/assets/'))return send(200,'text/javascript','0');
  if(path==='/version.json')return built?send(200,'application/json',JSON.stringify({builtAt:built,commit:'aaf248ea73fd'})):send(200,'text/html',shell);
  return send(200,'text/html; charset=utf-8',shell);
 });
 await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
 const origin=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 const check=async()=>{
  const env={...process.env,HEALTH_MAIN_ORIGIN:origin,HEALTH_STUDIO_ORIGIN:origin,GITHUB_ACTIONS:'',NO_PROXY:'127.0.0.1',no_proxy:'127.0.0.1'};
  const {code,stdout}=await run(process.execPath,['scripts/healthcheck.mjs'],{env}).then(r=>({code:0,stdout:r.stdout}),(e:{code:number;stdout:string})=>({code:e.code,stdout:e.stdout}));
  const report=JSON.parse(stdout) as {checks:{name:string;ok:boolean}[];studioBuild:{commit?:string;ageDays?:number;warning?:string}};
  return {code,failed:report.checks.filter(c=>!c.ok).map(c=>c.name),names:report.checks.map(c=>c.name),build:report.studioBuild};
 };
 try{
  const fine=await check();assert.equal(fine.code,0);assert.deepEqual(fine.failed,[]);assert.equal(fine.build.commit,'aaf248ea73fd');assert.equal(fine.build.warning,undefined);
  for(const path of ['/join','/board','/play/sig-boss-raid']){assert(fine.names.includes('main '+path));broken=path;const r=await check();assert.equal(r.code,1);assert.deepEqual(r.failed,['main '+path]);}
  broken='/assets/index-a.js';assert.deepEqual((await check()).failed,['main','teacher studio'],'앱 파일이 없으면 흰 화면이 된다');
  // 오래됐거나 버전을 모르는 준비실은 알려 주되 실패로 치지 않는다.
  broken='';built=new Date(Date.now()-43*86400000).toISOString();const old=await check();assert.equal(old.code,0);assert.equal(old.build.ageDays,43);assert.match(old.build.warning!,/43일 전/);
  built=null;const unknown=await check();assert.equal(unknown.code,0);assert.match(unknown.build.warning!,/버전 정보가 없어요/);
 }finally{server.close();}
});
