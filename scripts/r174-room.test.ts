import test from 'node:test';
import assert from 'node:assert/strict';
import {koreanError} from '../src/domain/koreanError';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import * as glossary from '../src/domain/glossary';
import * as roomGroups from '../src/domain/roomGroups';

const read=(path:string)=>readFileSync(path,'utf8');
const settle=async()=>{for(let i=0;i<60;i++)await Promise.resolve();};
/** 가짜 시계. 한 번에 건너뛰지 않고 100ms씩 가야 그사이 약속(Promise)들이 차례로 풀린다. */
let now=0,nextId=1;const timers=new Map<number,{at:number;fn:()=>void;every?:number}>();
const pass=async(ms:number)=>{for(const end=now+ms;now<end;){now=Math.min(end,now+100);for(const [id,t] of [...timers].sort((a,b)=>a[1].at-b[1].at))if(t.at<=now&&timers.has(id)){if(t.every)t.at+=t.every;else timers.delete(id);t.fn();}await settle();}};
const withClock=(name:string,run:()=>Promise<void>)=>test(name,async()=>{
 const g=globalThis as unknown as Record<string,unknown>,real={setTimeout:g.setTimeout,clearTimeout:g.clearTimeout,setInterval:g.setInterval,clearInterval:g.clearInterval},realNow=Date.now;
 const add=(fn:()=>void,ms=0,every?:number)=>{timers.set(nextId,{at:now+ms,fn,every});return nextId++;},drop=(id:number)=>{timers.delete(id);};
 now=1_800_000_000_000;timers.clear();Object.assign(g,{setTimeout:(fn:()=>void,ms?:number)=>add(fn,ms),setInterval:(fn:()=>void,ms:number)=>add(fn,ms,ms),clearTimeout:drop,clearInterval:drop});Date.now=()=>now;
 try{await run();}finally{Object.assign(g,real);Date.now=realNow;}
});
/** src 파일 하나를 가짜 부품으로 돌린다(진짜 서버·브라우저 없이). */
const load=(file:string,parts:Record<string,unknown>,globals:Record<string,unknown>={})=>{
 const out:Record<string,unknown>={};
 const code=ts.transpileModule(read(file),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText.replaceAll('import.meta.env','({})');
 vm.runInNewContext(code,{exports:out,require:(name:string)=>name.endsWith('/glossary')?glossary:parts[name.split('/').at(-1)!]??{},Date:globalThis.Date,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,Error,Promise,...globals});
 return out;
};
/** 훅 하나를 화면 없이 돌리는 아주 작은 react. */
const hooks=()=>{
 const cells:unknown[]=[],effects:{deps:unknown[];stop?:()=>void}[]=[];let at=0,eff=0;
 const cell=(make:()=>unknown)=>{const i=at++;if(!(i in cells))cells[i]=make();return i;};
 return {start(){at=0;eff=0;},stop(){effects.forEach(e=>e.stop?.());},react:{
  useState(first:unknown){const i=cell(()=>typeof first==='function'?(first as()=>unknown)():first);return [cells[i],(v:unknown)=>{cells[i]=typeof v==='function'?(v as(x:unknown)=>unknown)(cells[i]):v;}];},
  useRef(first:unknown){return cells[cell(()=>({current:first}))];},useCallback:(fn:unknown)=>fn,
  useEffect(fn:()=>void|(()=>void),deps:unknown[]=[NaN]){const i=eff++,old=effects[i];if(!old||deps.some((d,j)=>typeof d!=='function'&&d!==old.deps[j])){old?.stop?.();effects[i]={deps,stop:fn()||undefined};}},
 }};
};

/** 화면 하나를 가짜 부품으로 그려 놓고 단추를 누른다. 화면 안에서 만든 부품만 펼치고, 가져온 부품은 자리만 남긴다. */
type Node={type:unknown;props:Record<string,unknown>};
const screen=(file:string,name:string,parts:Record<string,unknown>,online:{onLine:boolean},props:object={})=>{
 const h=hooks(),jsx=(type:unknown,props:Record<string,unknown>)=>({type,props}),el={addEventListener(){},removeEventListener(){}};
 const mod=load(file,{react:{...h.react,default:h.react},'jsx-runtime':{jsx,jsxs:jsx,Fragment:'f'},'react-dom':{createPortal:(node:unknown)=>node},...parts},
  {navigator:online,crypto:globalThis.crypto,document:{...el,body:null},window:{...el,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval,requestAnimationFrame(){}}});
 const nodes=(node:unknown):Node[]=>{
  if(Array.isArray(node))return node.flatMap(nodes);if(!node||typeof node!=='object'||!('type' in node))return [];
  const n=node as Node;return [n,...(typeof n.type==='function'?nodes((n.type as(p:unknown)=>unknown)(n.props)):Object.values(n.props??{}).flatMap(nodes))];
 };
 const words=(node:unknown):string=>Array.isArray(node)?node.map(words).join(''):typeof node==='string'||typeof node==='number'?String(node):node&&typeof node==='object'&&'props' in node?words((node as Node).props.children):'';
 const draw=()=>{h.start();return nodes((mod[name] as(p:object)=>unknown)(props));};
 return {
  press(label:string){const button=draw().find(n=>n.type==='button'&&words(n)===label);assert.ok(button,`‘${label}’ 단추`);(button.props.onClick as()=>void)();},
  /** 화면에 지금 보이는 알림 글(효과가 돈 뒤 다시 그린 것까지). */
  said(role:string){draw();return draw().filter(n=>n.props?.role===role).map(words).filter(Boolean).join(' ');},
  text:()=>draw().filter(n=>n.type==='p').map(words).join(' '),
  open(type:string){(draw().find(n=>n.type===type)!.props.onToggle as(e:object)=>void)({currentTarget:{open:true}});},
  labels:()=>draw().filter(n=>n.type==='button').map(words),stop:h.stop,
 };
};
const answers=(give:()=>unknown)=>{const q:Record<string,unknown>={};for(const step of ['from','update','eq','select','rpc','channel','on','subscribe','removeChannel'])q[step]=()=>q;q.abortSignal=give;return q;};

// ── 1) 이미 있는 번호: 표시는 하되 다시 누를 수 있다 ──
test('이미 있는 번호도 다시 누를 수 있고, 무엇을 하면 되는지 알려 준다',async()=>{
 const {StudentNumberPad}=await import('../src/presentation/components/StudentNumberPad');
 const {takenNumberNotice}=await import('../src/application/studentIdentity');
 const html=await renderHtml(createElement(StudentNumberPad,{number:'',nickname:'',onNumberChange(){},onNicknameChange(){},taken:new Set([7]),notice:takenNumberNotice(7,false)}));
 const seven=html.match(/<button[^>]*data-number="7"[^>]*>/)![0],eight=html.match(/<button[^>]*data-number="8"[^>]*>/)![0];
 assert.doesNotMatch(seven,/disabled/,'선생님이 풀어 준 뒤 새로 고치지 않고 누를 수 있다');assert.match(seven,/data-taken/);assert.match(seven,/aria-label="7번 \(이미 있어요\. 선생님이 풀어 주면 다시 눌러요\)"/);
 assert.doesNotMatch(eight,/data-taken/);assert.match(textOf(html),/7번은 벌써 누가 들어왔어요\. 선생님께 말하고, 번호를 풀어 주면 다시 눌러요\./);
 assert.match(read('src/presentation/components/StudentNumberPad.css'),/\.snp-num\[data-taken\]\{[^}]*border-style:dashed/,'막힌 표시는 남아 있다');
});
withClock('막힌 번호를 거듭 눌러도 서버에는 4초에 한 번만 묻고, 풀리면 바로 들어간다',async()=>{
 const sent:number[]=[];let answer:Record<string,unknown>={error:'number_taken'};
 const repo=load('src/data/classroomRepository.ts',{supabase:{ensureClassroomUser:async()=>'t',supabase:{rpc:async(_:string,args:{student_number:number})=>{sent.push(args.student_number);return {data:answer,error:null};}}}});
 const join=(number:number)=>{let state='waiting';(repo.joinStudentByQr as(...a:unknown[])=>Promise<unknown>)('room','1모둠','abc',{number,nickname:`${number}번`}).then(()=>{state='in';},(e:Error)=>{state=(repo.isNumberTakenError as(e:unknown)=>boolean)(e)?'taken':e.message;});return()=>state;};
 const first=join(7);await settle();assert.equal(first(),'taken');assert.deepEqual(sent,[7],'처음은 기다리지 않는다');
 const again=join(7),other=join(8);await settle();assert.deepEqual(sent,[7,8],'다른 번호는 기다리지 않는다');assert.equal(other(),'taken');
 await pass(3900);assert.equal(again(),'waiting');assert.equal(sent.length,2);
 answer={room_id:'room',group_id:'g',group_name:'1모둠'};await pass(200);assert.equal(again(),'in','풀어 준 뒤의 같은 단추로 들어간다');assert.deepEqual(sent,[7,8,7]);
 const next=join(7);await settle();assert.equal(next(),'in','들어간 번호에는 기다림이 남지 않는다');
});

// ── 2) 같은 휴대폰의 탭끼리 이어가기 ──
const {createHandover,studentHandover,ASK_MS}=await import('../src/application/studentHandover');
type Wire={onmessage:((e:MessageEvent)=>void)|null;frozen:boolean;inbox:unknown[]};
const phone=()=>{
 const wires:Wire[]=[],heardByAll:{type:string}[]=[];
 const tab=(number?:string,o:{room?:string;group?:string;user?:string;joinedAt?:number;adopts?:boolean}={})=>{
  const wire:Wire={onmessage:null,frozen:false,inbox:[]};
  const me={wire,holding:number?{user:o.user??'u'+number,entry:{room:o.room??'r1',group:'g1',groupName:o.group??'1모둠',number,nickname:`${number}번`,joinedAt:o.joinedAt??1}}:null as null|{user:string;entry:{room:string;group:string;groupName:string;number:string;nickname:string;joinedAt:number}},packed:0,letGo:0};
  wires.push(wire);
  const hand=createHandover({
   open:()=>({set onmessage(fn:never){wire.onmessage=fn;},get onmessage(){return wire.onmessage as never;},postMessage(m:{type:string}){heardByAll.push(m);for(const w of wires)if(w!==wire){if(w.frozen)w.inbox.push(m);else queueMicrotask(()=>w.onmessage?.({data:structuredClone(m)} as MessageEvent));}}}),
   held:async()=>me.holding,pack:async()=>{me.packed++;return me.holding&&{user:me.holding.user,access:'secret-a',refresh:'secret-r',entry:me.holding.entry,unsent:[],records:[],until:0};},
   adopt:async parcel=>{if(o.adopts===false)return false;me.holding={user:parcel.user,entry:parcel.entry};return {records:true};},letGo:()=>{me.letGo++;me.holding=null;},
  });
  hand.listen();
  return Object.assign(me,{hand,freeze(){wire.frozen=true;},thaw(){wire.frozen=false;wire.inbox.splice(0).forEach(m=>wire.onmessage?.({data:m} as MessageEvent));}});
 };
 return {tab,said:heardByAll};
};
const offersOf=async(tab:ReturnType<ReturnType<typeof phone>['tab']>,room='r1',group='1모둠')=>{const seen:{offers:Parameters<typeof tab.hand.take>[0][]}={offers:[]};tab.hand.ask(room,group,found=>{seen.offers=found;});await settle();return seen;};

withClock('새 탭은 학생이 누른 뒤에만 이어받고, 앞 탭은 그때 놓는다',async()=>{
 const p=phone(),old=p.tab('7'),fresh=p.tab();const seen=await offersOf(fresh);
 assert.deepEqual(seen.offers.map(o=>o.number),['7']);assert.equal(old.packed,0,'누르기 전에는 연결을 건네지 않는다');assert.doesNotMatch(JSON.stringify(p.said),/secret|7번/,'물어볼 때는 번호만 오간다');
 const got=await fresh.hand.take(seen.offers[0]);await settle();
 assert.equal(got?.group,'g1');assert.equal(fresh.holding?.user,'u7');assert.equal(old.letGo,1);assert.equal(old.holding,null);
 assert.equal(p.said.filter(m=>m.type==='give').length,1);
});
withClock('다른 수업·다른 모둠에는 나오지 않고, 두 학생이 쓰는 휴대폰에서는 고른 번호만 옮긴다',async()=>{
 const p=phone(),seven=p.tab('7'),nine=p.tab('9',{joinedAt:5}),copy=p.tab('9',{joinedAt:5}),fresh=p.tab();
 assert.equal((await offersOf(fresh,'r2')).offers.length,0);assert.equal((await offersOf(fresh,'r1','2모둠')).offers.length,0);
 const seen=await offersOf(fresh);assert.deepEqual(seen.offers.map(o=>o.number),['9','7'],'복제된 탭은 하나로, 나중에 들어온 번호가 먼저');
 await fresh.hand.take(seen.offers[0]);await settle();
 assert.deepEqual([nine.letGo,copy.letGo,seven.letGo],[1,1,0],'같은 연결을 쥔 탭은 모두 놓고, 다른 학생 탭은 그대로');assert.equal(seven.holding?.user,'u7');
});
withClock('멈춘 탭: 제때 답이 없으면 보통 입장으로 넘어가고, 깨어나도 건네지 않는다',async()=>{
 const p=phone(),old=p.tab('7'),fresh=p.tab();
 old.freeze();const none=await offersOf(fresh);await pass(ASK_MS+2000);old.thaw();await settle();assert.equal(none.offers.length,0,'늦은 답은 받지 않는다');assert.ok(!p.said.some(m=>m.type==='offer'),'깨어난 탭은 지난 물음에 번호를 말하지 않는다');
 const seen=await offersOf(fresh);assert.equal(seen.offers.length,1,'깨어난 뒤 다시 물으면 나온다');
 old.freeze();let result:unknown='waiting';void fresh.hand.take(seen.offers[0]).then(v=>{result=v;});await pass(5100);assert.equal(result,null,'5초 안에 답이 없으면 이어받지 않는다');
 old.thaw();await settle();assert.equal(old.packed,0,'깨어난 탭은 지난 누름에 답하지 않는다');assert.equal(old.letGo,0);assert.equal(old.holding?.user,'u7');
});
withClock('건넨 뒤 멈춘 탭은 깨어나자마자 놓고, 이어받기에 실패하면 앞 탭이 그대로 쥔다',async()=>{
 const p=phone(),old=p.tab('7'),fresh=p.tab();const seen=await offersOf(fresh);const pack=fresh.hand.take(seen.offers[0]);
 await Promise.resolve();await Promise.resolve();while(!old.packed)await Promise.resolve();await Promise.resolve();old.freeze();assert.ok(await pack);await settle();assert.equal(old.letGo,0);old.thaw();await settle();assert.equal(old.letGo,1);
 const q=phone(),keep=q.tab('7'),fails=q.tab(undefined,{adopts:false});assert.equal(await fails.hand.take((await offersOf(fails)).offers[0]),null);await settle();assert.equal(keep.letGo,0,'선생님이 그사이 번호를 풀었거나 연결이 안 되면 앞 탭은 그대로');
});
test('BroadcastChannel이 없는 브라우저는 조용히 보통 입장만 쓰고, 연결 정보는 저장소·주소에 적지 않는다',async()=>{
 const none=createHandover({open:()=>null,held:async()=>null,pack:async()=>null,adopt:async()=>({records:true}),letGo(){}});
 none.ask('r1','1모둠',()=>assert.fail('물을 곳이 없다'))();assert.equal(await none.take({tab:'t',ask:'a',number:'7',joinedAt:1}),null);
 const source=read('src/application/studentHandover.ts');assert.doesNotMatch(source,/localStorage|'local'|console\./);assert.match(source,/is_anonymous === true/,'선생님 연결은 건네지 않는다');
 assert.equal(typeof studentHandover.listen,'function');
 (globalThis as {location?:unknown}).location??={hash:'',pathname:'/join',search:'?moved=1',origin:'http://localhost'};
 const {QuickJoin}=await import('../src/presentation/QuickJoin');
 const moved=textOf(await renderHtml(createElement(QuickJoin),'/join?moved=1'));assert.match(moved,/다른 탭에서 이어가고 있어요/);assert.match(moved,/이 탭은 닫아도 돼요/);assert.doesNotMatch(moved,/입장하기|번호를 눌러요/);
 assert.match(read('src/presentation/MobileMissionView.tsx'),/studentHandover\.listen\(\)/);
});

/** 진짜 저장소·옮기기 코드로 도는 탭 하나. 두 탭은 BroadcastChannel만 함께 쓴다. */
const realTab=(line:Set<(m:unknown)=>void>)=>{
 const store=():Storage=>Object.create({getItem(key:string){return Object.hasOwn(this,key)?(this as unknown as Record<string,string>)[key]:null;},setItem(key:string,value:string){(this as unknown as Record<string,string>)[key]=value;},removeItem(key:string){delete (this as unknown as Record<string,string>)[key];},key(i:number){return Object.keys(this)[i]??null;},get length(){return Object.keys(this).length;}});
 const sessionStorage=store(),went:string[]=[],window={localStorage:store(),sessionStorage,setTimeout:globalThis.setTimeout,dispatchEvent(){},location:{replace:(url:string)=>went.push(url)}};
 const browserStorage=load('src/application/browserStorage.ts',{},{window}),studentIdentity=load('src/application/studentIdentity.ts',{browserStorage}),lastStudentEntry=load('src/application/lastStudentEntry.ts',{browserStorage,studentIdentity});
 class BroadcastChannel{onmessage:((e:unknown)=>void)|null=null;hear=(data:unknown)=>{this.onmessage?.({data});};constructor(){line.add(this.hear);}postMessage(data:unknown){for(const f of line)if(f!==this.hear)queueMicrotask(()=>f(structuredClone(data)));}}
 const auth={getSession:async()=>{const raw=sessionStorage.getItem('physical_supabase_auth');return {data:{session:raw?JSON.parse(raw):null},error:null};},setSession:async(t:{access_token:string;refresh_token:string})=>{sessionStorage.setItem('physical_supabase_auth',JSON.stringify({...t,expires_at:now/1000+6000,user:{id:'u7',is_anonymous:true}}));return {error:null};}};
 const mod=load('src/application/studentHandover.ts',{browserStorage,studentIdentity,lastStudentEntry,sendWithin:{sendWithin:(send:()=>unknown)=>send()},supabase:{supabase:{auth}},classroomRepository:{getMyClassroomProfile:async()=>({group_id:'g1',student_number:7,nickname:'7번'})}},{window,sessionStorage,BroadcastChannel,crypto:globalThis.crypto,CustomEvent:class{}});
 return {hand:mod.studentHandover as ReturnType<typeof createHandover>,went,sessionStorage,write:browserStorage.writeStorage as(key:string,value:string,kind?:string)=>void,join(){(lastStudentEntry.rememberLastEntry as(e:object,at:number)=>void)({room_id:'r1',group_id:'g1',group_name:'1모둠'},now);(studentIdentity.rememberStudentIdentity as(e:object)=>void)({number:7,nickname:'7번'});return auth.setSession({access_token:'secret-a',refresh_token:'secret-r'});}};
};
const PLAYED='{"nickname":"7번","totalPlays":1}';
withClock('이어가기를 누르면 이 학생의 활동 기록도 새 탭으로 옮기고, 못 옮기면 앞 탭에 남아 있다고 말한다',async()=>{
 for(const own of [false,true]){
  const line=new Set<(m:unknown)=>void>(),old=realTab(line),fresh=realTab(line);await old.join();
  old.write('physical_player_profile',PLAYED);old.write('physical_best_zigzag','80');old.write('physical_badges','{"a":true}');const until=Number(old.sessionStorage.getItem('physical_private_expires'));
  await pass(60*60_000);fresh.write('physical_theme','dark','session');if(own)fresh.write('physical_total_plays','3');old.hand.listen();
  let found:Parameters<typeof fresh.hand.take>[0][]=[];fresh.hand.ask('r1','1모둠',offers=>{found=offers;});await settle();assert.equal(found.length,1);assert.equal(fresh.sessionStorage.getItem('physical_player_profile'),null,'누르기 전에는 옮기지 않는다');
  let entry:unknown=null;void fresh.hand.take(found[0]).then(value=>{entry=value;});await pass(500);assert.ok(entry);
  assert.equal(old.sessionStorage.getItem('physical_supabase_auth'),null);assert.equal(fresh.sessionStorage.getItem('physical_theme'),'dark');
  assert.equal(Number(fresh.sessionStorage.getItem('physical_private_expires')),until,'옮겨도 개인 정보를 8시간 넘게 두지 않는다');
  assert.equal(fresh.sessionStorage.getItem('physical_player_profile'),own?null:PLAYED);assert.equal(fresh.sessionStorage.getItem('physical_best_zigzag'),own?null:'80');
  assert.equal(old.sessionStorage.getItem('physical_player_profile'),own?PLAYED:null,'새 탭에 다른 기록이 있으면 덮어쓰지 않고 앞 탭에 남긴다');
  assert.deepEqual(old.went,[own?'/join?moved=1&records=here':'/join?moved=1']);
 }
 (globalThis as {location?:unknown}).location??={hash:'',pathname:'/join',search:'?moved=1',origin:'http://localhost'};
 const {QuickJoin}=await import('../src/presentation/QuickJoin');const kept=textOf(await renderHtml(createElement(QuickJoin),'/join?moved=1&records=here'));
 assert.match(kept,/활동 기록은 이 탭에 남아 있어요\. 이 탭을 닫으면 그 기록은 지워져요\./);assert.doesNotMatch(kept,/닫아도 돼요/);
 assert.match(read('src/presentation/PrivacyPage.tsx'),/토큰과 번호·별명, 활동 기록은 새 탭으로 옮겨지고/);
});

// ── 3) 선생님: 번호 풀기 ──
withClock('번호 풀기: 펼치기 전에는 명단을 읽지도 보여 주지도 않고, 확인을 눌러야 푼다',async()=>{
 const {NumberRelease}=await import('../src/presentation/components/admin/NumberRelease');
 assert.equal(textOf(await renderHtml(createElement(NumberRelease,{roomId:'r1',groups:[]}))),'번호가 막힌 학생 풀어 주기');
 assert.match(read('src/presentation/components/admin/NumberRelease.tsx'),/useClassroomRoster\(roomId, open\)/);
 const calls:string[]=[];let yes=false,roster=[{group_id:'g1',student_number:7,nickname:'바람이'}],reply:Record<string,unknown>={data:true,error:null};
 const rpc=(name:string)=>{calls.push(name);if(name!=='get_classroom_roster'&&reply.data)roster=[];const result=Promise.resolve(name==='get_classroom_roster'?{data:roster,error:null,status:200}:reply);return Object.assign(result,{abortSignal:()=>result});};
 const {sendWithin}=await import('../src/application/sendWithin');
 const h=hooks();const mod=load('src/application/useClassroomRoster.ts',{react:h.react,supabase:{supabase:{rpc}},sendWithin:{sendWithin}},{document:{visibilityState:'visible',addEventListener(){},removeEventListener(){}},window:{setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval,confirm:()=>yes}});
 type Roster={roster:{student_number:number}[];loading:boolean;error:string;done:string;release:(n:number)=>Promise<void>};
 const use=(active:boolean)=>{h.start();return (mod.useClassroomRoster as(id:string,on:boolean)=>Roster)('r1',active);};
 use(false);await pass(6000);assert.deepEqual(calls,[],'접혀 있으면 이름을 서버에서 읽지 않는다');
 use(true);await settle();assert.equal(use(true).roster[0].student_number,7);
 calls.length=0;await use(true).release(7);assert.deepEqual(calls,[],'확인 창에서 취소하면 아무것도 보내지 않는다');
 yes=true;reply={data:null,error:{message:'x'}};await use(true).release(7);assert.match(use(true).error,/7번을 풀지 못했어요/);assert.equal(use(true).done,'');
 reply={data:true,error:null};await use(true).release(7);assert.match(use(true).done,/7번을 풀었어요\. 학생이 7번을 다시 누르면 들어올 수 있어요\./);assert.equal(use(true).error,'');assert.equal(use(true).roster.length,0);h.stop();
});
withClock('명단을 아직 못 받았으면 들어온 학생이 없다고 하지 않는다',async()=>{
 let reply:unknown=new Promise(()=>{});const {sendWithin}=await import('../src/application/sendWithin'),h=hooks();
 const mod=load('src/application/useClassroomRoster.ts',{react:h.react,supabase:{supabase:{rpc:()=>Promise.resolve(reply)}},sendWithin:{sendWithin}},{document:{visibilityState:'visible',addEventListener(){},removeEventListener(){}},window:{setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval}});
 const use=()=>{h.start();return (mod.useClassroomRoster as(id:string,on:boolean)=>{loading:boolean;error:string;roster:unknown[]})('r1',true);};
 const panel=(roster:object)=>{const s=screen('src/presentation/components/admin/NumberRelease.tsx','NumberRelease',{useClassroomRoster:{ROSTER_LOADING:mod.ROSTER_LOADING,useClassroomRoster:()=>({done:'',releasing:false,release(){},...roster})}},{onLine:true},{roomId:'r1',groups:[]});s.open('details');return s.text();};
 use();await settle();assert.equal(use().loading,true);assert.match(panel(use()),/명단을 불러오는 중이에요/);assert.doesNotMatch(panel(use()),/학생이 없어요/);
 reply={data:null,error:{message:'x'},status:0};await pass(5000);assert.doesNotMatch(panel(use()),/학생이 없어요|불러오는 중/,'못 불러왔으면 오류만');assert.notEqual(use().error,'');
 reply={data:[],error:null,status:200};await pass(5000);assert.match(panel(use()),/아직 들어온 학생이 없어요/);assert.equal(use().error,'');
 reply={data:null,error:{code:'42501'},status:401};await pass(5000);assert.equal(use().error,'','로그인 열쇠를 새로 받는 동안은 교사 권한 문제라고 하지 않는다');h.stop();
 assert.match(read('src/presentation/components/admin/QRCodePanel.tsx'),/!rosterLoading\?'아직 입장한 학생이 없어요\.'/,'QR 화면의 명단도 같다');
});

// ── 4) 연결이 끊겨도 마지막 화면을 둔다 ──
type Room={scores:{score:number}[];gameRoom:{status:string}|null;loading:boolean;error:string|null;gone:boolean;reconnecting:boolean};
const classroom=()=>{
 const h=hooks(),said:((s:string)=>void)[]=[],heard:Record<string,()=>void>={};const server={mode:'ok',reads:0,status:'playing',delay:0,score:30,saved:true};
 const events:Record<string,(payload:unknown)=>void>={};
 const channel={on(_:string,filter:{table:string},fn:(payload:unknown)=>void){events[filter.table]=fn;return channel;},subscribe(cb?:(s:string)=>void){if(cb)said.push(cb);return channel;}};
 const from=(table:string)=>{const q={select:()=>q,eq:()=>q,order:()=>q,maybeSingle:()=>q,then(ok:(v:unknown)=>unknown,no:(e:unknown)=>unknown){server.reads++;const m=server.mode;
  const answer=m==='hang'?new Promise(()=>{}):Promise.resolve(m==='net'?{data:null,error:{message:'Failed to fetch'},status:0}:m==='denied'?{data:null,error:{code:'42501'},status:403}:m==='nologin'?{data:null,error:{code:'42501'},status:401}:m==='expired'?{data:null,error:{code:'PGRST303'},status:401}:{error:null,status:200,data:table==='room_groups'?(m==='gone'?[]:[{id:'g1',score:server.score}]):m==='gone'?null:{id:'r1',status:server.status,template_id:null}});const late=server.delay;return (late&&m!=='hang'?answer.then(async value=>{await new Promise(done=>setTimeout(done,late));return value;}):answer).then(ok,no);}};return q;};
 const win={setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,addEventListener(n:string,f:()=>void){heard[n]=f;},removeEventListener(){}};
 const mod=load('src/application/useGameLogic.ts',{react:h.react,koreanError:{koreanError},roomGroups,supabase:{supabase:{channel:()=>channel,removeChannel(){},from},classroomLoginSaved:()=>server.saved}},{window:win,document:{visibilityState:'visible',addEventListener(){},removeEventListener(){}},navigator:{onLine:true}});
 const view=()=>{h.start();return (mod.useGameLogic as(id:string)=>Room)('r1');};
 const shown=()=>{const v=view();return [v.scores[0]?.score??null,v.gone,v.reconnecting];};
 return {server,view,shown,say:(s:string)=>said.forEach(f=>f(s)),hear:(n:string)=>heard[n]?.(),push:(table:string,payload:unknown={})=>events[table]?.(payload),stop:h.stop};
};
withClock('실시간만 끊긴 것은 오류가 아니다: 아무 안내 없이 15초마다 새로 읽는다',async()=>{
 const c=classroom();c.view();await settle();c.say('SUBSCRIBED');await settle();
 c.say('CHANNEL_ERROR');assert.equal(c.view().error,null,'끊긴 바로 그때에도');for(let i=0;i<14;i++){await pass(1000);assert.deepEqual(c.shown(),[30,false,false]);assert.equal(c.view().error,null);}
 c.server.status='paused';c.say('TIMED_OUT');await pass(16000);assert.equal(c.view().gameRoom?.status,'paused','알림이 없어도 15초 안에 바뀐다');c.stop();
});
withClock('인터넷이 끊기면 화면은 두고 2초 뒤 한 줄, 돌아오면 바로 사라진다',async()=>{
 const c=classroom();c.view();await settle();c.server.mode='net';c.hear('offline');c.say('CLOSED');
 await pass(1900);assert.deepEqual(c.shown(),[30,false,false],'2초 안에는 말하지 않는다');
 await pass(600);assert.deepEqual(c.shown(),[30,false,true]);await pass(40000);assert.deepEqual(c.shown(),[30,false,true],'오래 끊겨도 마지막 화면을 둔다');
 c.server.mode='ok';c.hear('online');await settle();assert.deepEqual(c.shown(),[30,false,false]);assert.equal(c.view().error,null);
 c.server.mode='net';c.hear('offline');c.hear('online');await pass(1000);c.server.mode='ok';c.hear('online');for(let i=0;i<30;i++){await pass(100);assert.equal(c.view().reconnecting,false,'잠깐 끊긴 것은 번쩍이지 않는다');}
 c.server.mode='hang';c.hear('online');await pass(3900);assert.equal(c.view().reconnecting,false);await pass(300);assert.deepEqual(c.shown(),[30,false,true],'답이 없기만 할 때도 4초 뒤에는 알린다');c.stop();
});
withClock('새 소식이 쉬지 않고 와도 끊겼다고 하지 않고, 읽은 점수를 그때마다 보여 준다',async()=>{
 for(const [read,every] of [[400,200],[700,400],[2000,500]]){
  const c=classroom();c.view();await settle();c.say('SUBSCRIBED');await settle();c.server.delay=read;let latest=0;
  for(let t=0;t<30000;t+=100){if(t%every===0){c.server.score++;c.push('room_groups');}await pass(100);const v=c.view();assert.deepEqual([v.reconnecting,v.error,v.gone],[false,null,false],`읽기 ${read}ms, ${t}ms째`);if(v.scores[0].score>latest)latest=v.scores[0].score;if(t>5000)assert.ok(c.server.score-latest<=Math.ceil((2*read+400)/every)+1,'점수가 멈춰 있지 않는다');}
  c.stop();
 }
});
withClock('읽기 한도는 한 번마다 새로 세고, 읽던 답이 실시간으로 먼저 온 멈춤을 되돌리지 않는다',async()=>{
 const c=classroom();c.view();await settle();c.server.delay=3500;
 for(let t=0;t<40000;t+=500){c.push('room_groups');await pass(500);assert.deepEqual([c.view().reconnecting,c.view().error],[false,null],'한 번에 4초가 안 걸리면 20초를 넘겨 이어 읽어도 실패가 아니다');}
 await pass(8000);c.server.delay=1000;c.hear('online');await pass(200);
 c.server.status='paused';c.push('game_rooms',{eventType:'UPDATE',new:{id:'r1',status:'paused'}});assert.equal(c.view().gameRoom?.status,'paused');
 for(let i=0;i<40;i++){await pass(100);assert.equal(c.view().gameRoom?.status,'paused','조금 전에 읽기 시작한 답이 와도 그대로');}
 c.server.delay=0;c.server.mode='hang';c.hear('online');await pass(4200);assert.equal(c.view().reconnecting,true,'정말 답이 없으면 알린다');c.stop();
});
withClock('방이 없어졌거나 권한이 끝났다는 진짜 답은 숨기지 않는다',async()=>{
 const c=classroom();c.view();await settle();c.server.mode='gone';c.hear('online');await settle();assert.equal(c.view().gone,true,'번호가 풀렸거나 방이 지워지면 바로 나간다');assert.match(c.view().error!,/종료되었거나 삭제/);assert.deepEqual([c.view().gameRoom,c.view().scores.length],[null,0],'TV·공용 패드도 없어진 방의 점수를 계속 보여 주지 않는다');c.stop();
 const d=classroom();d.view();await settle();d.server.mode='denied';d.hear('online');await settle();assert.equal(d.view().gone,false,'다시 이어지는 순간 한 번은 봐준다');await pass(3100);assert.equal(d.view().gone,true);assert.equal(d.view().reconnecting,false);d.stop();
 const e=classroom();e.server.mode='net';e.view();await settle();assert.match(e.view().error!,/불러오지 못했습니다/,'처음부터 못 불러온 것은 오류로 보여 준다');assert.equal(e.view().loading,false);assert.equal(e.view().reconnecting,false);
 e.server.mode='ok';await pass(3100);assert.deepEqual(e.shown(),[30,false,false],'그리고 저절로 다시 해 본다');assert.equal(e.view().error,null);e.stop();
});
withClock('로그인 열쇠를 새로 받는 동안의 거절은 끊긴 것으로 본다: 마지막 화면을 두고, 이어지면 그대로 계속한다',async()=>{
 for(const mode of ['nologin','expired']){
  const c=classroom();c.view();await settle();c.server.mode=mode;c.hear('online');
  for(let i=0;i<60;i++){await pass(1000);assert.equal(c.view().gone,false,`${mode} ${i+1}초`);assert.equal(c.view().scores[0].score,30);}
  assert.equal(c.view().reconnecting,true);assert.doesNotMatch(c.view().error!,/다시 들어와/,'다시 들어오라고 하지 않는다(자기 번호에 막힌다)');
  c.server.mode='ok';await pass(15100);assert.deepEqual(c.shown(),[30,false,false]);c.stop();
 }
 const out=classroom();out.view();await settle();out.server.mode='nologin';out.server.saved=false;out.hear('online');await pass(3100);assert.equal(out.view().gone,true,'저장된 로그인도 없으면 정말 나간 것이다');out.stop();
});
test('저장된 로그인을 잠깐 못 쓸 때는 새 학생으로 만들지 않고, 점수도 버리지 않는다',async()=>{
 const kept=new Map<string,string>();let signups=0,session:{access_token:string}|null=null,error:unknown=null;
 const auth={getSession:async()=>({data:{session},error}),signInAnonymously:async()=>{signups++;return {data:{session:{access_token:'new'}},error:null};}};
 const mod=load('src/data/supabase.ts',{'supabase-js':{createClient:()=>({auth})},teacherAuthStorage:await import('../src/data/teacherAuthStorage'),browserStorage:{readStorage:(key:string,kind='local')=>kept.get(kind+key)??null,writeStorage(){},removeStorage(){}}});
 const enter=mod.ensureClassroomUser as()=>Promise<string>;
 kept.set('sessionphysical_supabase_auth','{}');error={message:'Failed to fetch'};
 await assert.rejects(enter,(cause:Error)=>/^수업 연결을 다시 잡는 중이에요\. 1분쯤 뒤에 다시 눌러 주세요\.$/.test(cause.message));assert.equal(signups,0);
 session={access_token:'old'};error=null;assert.equal(await enter(),'old','이어지면 쓰던 로그인 그대로');assert.equal(signups,0);
 session=null;kept.clear();assert.equal(await enter(),'new','처음 온 학생은 지금처럼 들어간다');error={message:'Invalid Refresh Token'};assert.equal(await enter(),'new','로그인이 정말 끝나 지워졌으면 새로 들어간다');assert.equal(signups,2);
 let status=401;const {ScoreRepository}=load('src/data/scoreRepository.ts',{supabase:{ensureClassroomUser:async()=>{throw new Error('x');},supabase:{rpc:async()=>({data:null,error:{code:'42501'},status})}}},{crypto:globalThis.crypto,console:{error(){}}}) as {ScoreRepository:{saveScoreAction(id:string,amount:number):Promise<string>}};
 assert.equal(await ScoreRepository.saveScoreAction('g1',10),'retry','로그인 없이 나간 점수는 다시 보낸다');status=403;assert.equal(await ScoreRepository.saveScoreAction('g1',10),'obsolete','참여가 끝났다는 진짜 답이면 그만 보낸다');
});
test('선생님·학생 화면은 방이 없어졌을 때만 통째로 바뀌고, 안내 한 줄은 한 번만 읽힌다',async()=>{
 const teacher=read('src/presentation/GuidedClassroomControl.tsx'),student=read('src/presentation/MobileMissionView.tsx');
 assert.match(teacher,/: gone \|\| !room \? </);assert.doesNotMatch(teacher,/error \|\| !room \? </);
 assert.match(student,/!template \|\| roomGone\) return/);assert.doesNotMatch(student,/roomError && isOnline/);
 for(const source of [teacher,student])assert.match(source,/<ConnectionLine [^>]*show=\{(?:room\.)?reconnecting\}/);
 const {ConnectionLine}=await import('../src/presentation/components/ConnectionLine');
 const off=await renderHtml(createElement(ConnectionLine,{show:false})),on=await renderHtml(createElement(ConnectionLine,{show:true}));
 assert.match(off,/role="status"/,'알림 자리는 늘 있어야 한 번만 읽힌다');assert.equal(textOf(off),'');assert.equal(textOf(on),'연결을 다시 잡는 중이에요. 마지막 화면을 보여 주고 있어요.');
});
withClock('명령은 한 번만 보내고, 답이 없으면 거두고 말해 준다(모아 두었다 보내지 않는다)',async()=>{
 const {sendWithin,NoAnswerError}=await import('../src/application/sendWithin');
 let sent=0,signal:AbortSignal|undefined,caught:unknown;
 sendWithin(s=>{sent++;signal=s;return new Promise(()=>{});}).catch(e=>{caught=e;});await pass(7900);assert.equal(caught,undefined);await pass(200);
 assert.ok(caught instanceof NoAnswerError);assert.equal(signal?.aborted,true);await pass(60000);assert.equal(sent,1);
 assert.equal(await sendWithin(async()=>'ok'),'ok');
 const teacher=read('src/presentation/GuidedClassroomControl.tsx'),student=read('src/presentation/MobileMissionView.tsx');
 assert.doesNotMatch((caught as Error).message,/[A-Za-z]/,'이 글이 그대로 화면에 나와도 우리말이다');assert.match((caught as Error).message,/^아직 답이 오지 않았어요\./);
 assert.match(teacher,/if \(!navigator\.onLine\) throw new Error\(NOT_SENT\)/);assert.match(teacher,/보내지 못했어요\. 연결이 돌아오면 다시 눌러 주세요\./);
 assert.equal((teacher.match(/supabase\.(?:from|rpc)\(/g)??[]).length,(teacher.match(/\.abortSignal\(signal\)/g)??[]).length,'선생님 명령은 모두 같은 길로 보낸다');
 assert.equal((student.match(/if \(notNow\) return notify\(NOT_NOW\);/g)??[]).length,4,'학생의 미션·보물·상점·백신도 못 보내면 말해 준다');
});

const domain=async()=>Object.fromEntries(await Promise.all((['domain/koreanParticle','domain/flagship','domain/signatureGames','domain/guidedMission','domain/guidedReflection','domain/roomTime','domain/roomAutoClose','domain/ranking','application/sendWithin'] as const).map(async path=>[path.split('/')[1],await import(`../src/${path}.ts`)])));
withClock('+1분이 닿았는데 답만 끊기면 못 보냈다고 하지 않고, 시간이 늘어난 것이 보이면 다시 누르라는 말을 거둔다',async()=>{
 const online={onLine:true},room={id:'r1',name:'지그재그 달리기',status:'playing',started_at:new Date(now-60_000).toISOString(),global_time_modifier:0};let sent=0;
 const lesson={gameRoom:room,scores:[{id:'g1',group_name:'1모둠',score:0,help_requested_at:null}],template:null,loading:false,error:null,gone:false,reconnecting:false,refresh(){}};
 const teacher=screen('src/presentation/GuidedClassroomControl.tsx','GuidedClassroom',{...await domain(),useGameLogic:{useGameLogic:()=>lesson},useGameTimer:{useGameTimer:()=>({mins:'04',secs:'00',timeLeft:240})},timeSync:{timeOffset:0},gamesData:{GAMES:[]},
  'react-router-dom':{useParams:()=>({roomId:'r1'}),useNavigate:()=>()=>{},useLocation:()=>({state:null,pathname:'/',search:''})},classroomRepository:{classroomError:(e:Error)=>e.message},
  supabase:{supabase:answers(async()=>{sent++;return {error:{message:'Failed to fetch'},status:0,data:null};})}},online);
 teacher.press('+1분');await settle();assert.equal(sent,1);
 assert.match(teacher.said('status'),/아직 답이 오지 않았어요\. 화면이 바뀌지 않으면 다시 눌러 주세요\./);assert.doesNotMatch(teacher.said('status'),/보내지 못했어요/);
 Object.assign(lesson,{gameRoom:{...room}});assert.match(teacher.said('status'),/아직 답이/,'다시 읽어도 그대로면 말을 남겨 둔다');
 Object.assign(lesson,{gameRoom:{...room,global_time_modifier:60}});assert.equal(teacher.said('status'),'','1분이 늘어난 것이 보이면 거둔다');
 teacher.press('일시정지');await settle();assert.match(teacher.said('status'),/아직 답이/);
 Object.assign(lesson,{gameRoom:{...room,status:'paused',started_at:null,global_time_modifier:-60}});assert.equal(teacher.said('status'),'','멈춘 것이 보이면 거둔다(그때 다시 누르면 도로 이어진다)');
 online.onLine=false;teacher.press('+1분');await settle();assert.equal(sent,2,'오프라인이면 보내지 않는다');assert.match(teacher.said('status'),/보내지 못했어요\. 연결이 돌아오면 다시 눌러 주세요\./);teacher.stop();
 const {alreadyApplied}=await import('../src/application/sendWithin');
 assert.equal(alreadyApplied({status:'playing',started_at:'2026-12-25T01:02:03.000Z'},{status:'playing',started_at:'2026-12-25T01:02:03+00:00'}),true,'서버가 적는 시각 모양이 달라도 같은 때');
 assert.equal(alreadyApplied({status:'playing',started_at:'2026-12-25T01:02:03.000Z'},{status:'playing',started_at:null}),false);
});
const studentPhone=async(room:object,reply:()=>unknown)=>{
 return screen('src/presentation/MobileMissionView.tsx','MobileMissionView',{...await domain(),useGameLogic:{useGameLogic:()=>room},'react-router-dom':{useParams:()=>({roomId:'r1',groupId:'g1'}),useNavigate:()=>()=>{}},studentHandover:{studentHandover:{listen(){}}},
  useGameTimer:{useGameTimer:()=>({timeLeft:200,isTimeUp:false,mins:'03',secs:'20'})},useGuidedSubmission:{useGuidedSubmission:()=>({enqueueCompletion(){},chooseReflection(){},retry(){},receipt:null,storageAvailable:true,isOnline:true,syncing:false,error:''})},
  useSyncQueue:{useSyncQueue:()=>({enqueueAction(){},isOnline:true,queueLength:0,isSyncing:false,storageAvailable:true,syncWarning:null})},useOutdoorMode:{useOutdoorMode:()=>({isOutdoorMode:false,toggleOutdoorMode(){}})},useWakeLock:{useWakeLock:()=>({isActive:false})},useModalDialog:{useModalDialog:()=>({})},
  browserStorage:{readStorage:()=>null},classroomSounds:{timeJustEnded:()=>false},icons:{GameIcons:{}},supabase:{supabase:answers(reply)}},{onLine:true});
};
withClock('학생의 도움 단추: 답이 늦으면 우리말로 말하고, 요청이 화면에 보이면 다시 누르라고 하지 않는다',async()=>{
 const mine={id:'g1',group_name:'1모둠',score:0,help_requested_at:null as string|null,completed_missions:[]};let reread=0,reply:()=>unknown=()=>new Promise(()=>{});
 const room={scores:[mine],gameRoom:{id:'r1',name:'x',status:'playing'},template:{id:'t',name:'x',buttons:[{id:'m',title:'x',requires_approval:true,gameType:'zigzag'}]},loading:false,error:null,gone:false,reconnecting:false,refresh(){reread++;}};
 const phone=await studentPhone(room,()=>reply());
 const HELP='🙋 선생님, 도움이 필요해요';phone.press(HELP);await pass(8100);
 assert.equal(phone.said('alert'),'⚠️ 아직 답이 오지 않았어요. 화면이 바뀌지 않으면 다시 눌러 주세요.');assert.ok(reread>0,'닿았는지 다시 읽어 본다');
 mine.help_requested_at='2026-12-25T00:00:00Z';assert.equal(phone.said('alert'),'','요청이 보이면 거둔다');
 mine.help_requested_at=null;phone.said('alert');phone.press(HELP);await pass(1000);mine.help_requested_at='2026-12-25T00:00:01Z';phone.said('alert');await pass(7500);assert.equal(phone.said('alert'),'','답이 끊기기 전에 이미 보였으면 말하지 않는다');
 mine.help_requested_at=null;phone.said('alert');reply=async()=>({error:{message:'TypeError: Failed to fetch'},status:0,data:null});phone.press(HELP);await settle();assert.match(phone.said('alert'),/아직 답이 오지 않았어요/);
 reread=0;reply=async()=>({error:null,status:200,data:false});phone.press(HELP);await settle();assert.match(phone.said('alert'),/도움 요청을 전달하지 못했어요/);assert.equal(reread,1,'번호가 풀려 거절당했으면 바로 다시 읽는다');phone.stop();
});

withClock('선생님이 번호를 풀어 준 학생에게 방이 지워졌다고 하지 않고, 다시 들어가기를 먼저 권한다',async()=>{
 const room={scores:[],gameRoom:null,template:null,loading:false,error:'수업 방이 종료되었거나 삭제되었습니다.' as string|null,gone:true,reconnecting:false,refresh(){}};
 const phone=await studentPhone(room,async()=>({}));
 assert.equal(phone.said('alert'),'이 수업에 더 이상 들어와 있지 않아요. 수업이 끝났거나 선생님이 번호를 풀었을 수 있어요. 비밀번호로 다시 들어와요.');
 assert.deepEqual(phone.labels(),['비밀번호로 다시 들어가기','다시 확인하기']);
 Object.assign(room,{gone:false,error:'수업 정보를 불러오지 못했습니다. 인터넷 연결을 확인해주세요.'});assert.match(phone.said('alert'),/인터넷 연결/,'처음부터 못 불러온 것은 연결 문제라고 한다');assert.deepEqual(phone.labels(),['다시 시도','비밀번호로 다시 들어가기']);phone.stop();
});

test('전체화면으로 크게 띄운 비밀번호를 QR이 가리지 않는다: 칸 수는 한 곳(QRCodePanel.css)에서만 정한다', () => {
  // 예전 수업 화면 규칙이 전체화면에서 칸을 4~5개로 좁혀, 모둠이 5·6개면 비밀번호 끝자리가 QR 뒤로 들어갔다.
  assert.doesNotMatch(readFileSync('src/presentation/GuidedClassroom.css', 'utf8'), /:fullscreen[^{]*\.classroom-qr-grid/);
  assert.match(readFileSync('src/presentation/components/admin/QRCodePanel.css', 'utf8'), /\.is-presenting\[data-size="many"\] \.classroom-qr-grid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});
