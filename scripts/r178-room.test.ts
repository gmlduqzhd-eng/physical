/**
 * 모둠 폰 수업 단순하게(3단계 D): 가운데 화면(/teacher)을 없애고, 활동을 고르면 모둠·시간과 '수업방 만들기'가 한 화면에 나온다.
 * 덜어 낸 것은 화면뿐이다. 전에 만들 수 있던 수업, 전에 열리던 주소, 지난 수업을 찾는 길이 그대로인지 화면을 그리고 눌러 확인한다.
 */
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import test from 'node:test';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {drawUndone} from '../src/application/doneActivities';
import {lessonMeta,matchesFit} from '../src/domain/activityFit';
import {MERGED_GAMES,liveActivityId} from '../src/domain/gameLifecycle';
import {DEFAULT_WORKSHOP} from '../src/domain/expeditionWorkshop';
import {FEATURED_GAMES} from '../src/domain/featuredGames';
import {FLAGSHIPS} from '../src/domain/flagship';
import {SCREEN} from '../src/domain/glossary';
import {usesGroupPhone} from '../src/domain/groupPhone';
import {supportsGroups,teacherScreenOnly} from '../src/domain/lessonPlan';
import {makePlayRecipe,playRecipeHash} from '../src/domain/playRecipes';
import {lessonTransferLink} from '../src/domain/publicLessonTransfer';
import {isSignatureId} from '../src/domain/signatureGames';
import {appRoutes,cssOf,isControl,isRedirect,linksOf,openPart,styleOf,type HtmlNode} from './home-for-test';

const read=(path:string)=>readFileSync(path,'utf8');
const FILE='src/presentation/GuidedClassroom.tsx';
type Row=Record<string,unknown>;
type Call=[string,Row];

const ROOM='00000000-0000-4000-8000-0000000000aa';
/** 가짜 서버. 방·활동·모둠 목록을 돌려주고, 부른 일(rpc)을 순서대로 적는다. */
function server({rooms=[],templates=[],groups=[],fail={},wait}:{rooms?:Row[];templates?:Row[];groups?:Row[];fail?:Record<string,boolean>;wait?:Promise<void>}={}){
 const calls:Call[]=[],tables:Record<string,Row[]>={game_rooms:rooms,mission_templates:templates,room_groups:groups};
 const from=(table:string)=>{
  const answer=async()=>{await wait;return fail[table]?{data:null,error:{message:'x'}}:{data:tables[table],error:null};};
  const query:Row={then:(ok:(v:unknown)=>unknown,no:(e:unknown)=>unknown)=>answer().then(ok,no)};
  for(const step of ['select','eq','order','in'])query[step]=()=>query;
  return query;
 };
 const rpc=async(name:string,args:Row)=>{calls.push([name,args]);if(fail[name])return {data:null,error:{message:'x'}};return {data:name==='create_guided_classroom'?{id:ROOM}:name==='expedition_action'?{workshop:{}}:{},error:null};};
 return {calls,fail,part:{supabase:{auth:{getUser:async()=>({data:{user:{id:'teacher'}},error:null})},from,rpc},ensureClassroomTeacher:async()=>{}}};
}
/** 지난 수업 n번째(0이 가장 최근). 활동·모둠 수·시간이 모두 달라 지난 설정에도 하나씩 나온다. */
const PAST=AVAILABLE_GAMES.filter(g=>usesGroupPhone(g)&&!g.type.startsWith('expedition-')).slice(0,12);
const past=(n:number,finished:(i:number)=>boolean=()=>true)=>({
 rooms:PAST.slice(0,n).map((g,i)=>({id:`room-${i}`,name:g.name,template_id:`t-${i}`,setup_minutes:20+i,status:finished(i)?'finished':'playing'})),
 templates:PAST.slice(0,n).map((g,i)=>({id:`t-${i}`,name:g.name,buttons:[{id:'m',requires_approval:true,gameType:g.type}]})),
 groups:PAST.slice(0,n).flatMap((_,i)=>Array.from({length:3+i%4},(__,k)=>({id:`${i}-${k}`,room_id:`room-${i}`}))),
});
async function setup(address='/teacher/setup',{on=server(),state=null}:{on?:ReturnType<typeof server>;state?:unknown}={}){
 const {hash,pathname,search}=new URL(address,'http://localhost');
 const part=await openPart(FILE,'ClassroomSetup',{path:address,state,parts:{supabase:on.part},globals:{window:{location:{hash,pathname,search},history:{state:null,replaceState(){}},scrollTo(){}}}});
 const button=(name:string|RegExp)=>part.press(e=>e.type==='button'&&(typeof name==='string'?wordsOf(e.props.children)===name:name.test(wordsOf(e.props.children))));
 const field=(where:(props:Row,type:unknown)=>boolean,change:Row)=>part.act(all=>{const found=all.filter(e=>where(e.props,e.type));assert.equal(found.length,1);(found[0].props.onChange as (e:object)=>void)({target:change});});
 return {...part,on,button,
  picker:()=>part.parts().find(e=>'exclude' in e.props),
  pick:(type:string)=>part.act(all=>void (all.find(e=>'exclude' in e.props)!.props.onSelect as (g:object)=>void)(AVAILABLE_GAMES.find(g=>g.type===type)!)),
  agree:()=>field((p,type)=>type==='input'&&p.type==='checkbox'&&p.disabled===undefined,{checked:true}),
  review:()=>field((p,type)=>type==='input'&&p.type==='checkbox'&&p.disabled!==undefined,{checked:true}),
  minutes:(n:number)=>field((p,type)=>type==='input'&&p.type==='number',{value:String(n)}),
  groups:(n:number)=>part.act(all=>(all.find(e=>e.type==='select')!.props.onChange as (e:object)=>void)({target:{value:String(n)}})),
 };
}
const wordsOf=(x:unknown):string=>Array.isArray(x)?x.map(wordsOf).join(''):x&&typeof x==='object'&&'props' in x?wordsOf((x as {props:{children?:unknown}}).props.children):typeof x==='string'||typeof x==='number'?String(x):'';
const has=(nodes:readonly HtmlNode[],attr:string)=>nodes.filter(n=>attr in n.attrs);
const bodyOf=(nodes:readonly HtmlNode[])=>nodes.filter(n=>!n.parents.some(p=>p.tag==='header'||p.tag==='footer'));
/** 모둠·시간 화면에 지금 정해져 있는 것. */
const chosen=(page:readonly HtmlNode[])=>{
 const card=page.find(n=>n.classes.includes('setup-card'));if(!card)return null;
 const inside=page.filter(n=>n.parents.includes(card)),selects=inside.filter(n=>n.tag==='select');
 const value=(select?:HtmlNode)=>select&&Number(inside.find(n=>n.tag==='option'&&n.parents.includes(select)&&'selected' in n.attrs)?.attrs.value);
 return {name:inside.find(n=>n.tag==='h2')!.text,groups:value(selects[0]),minutes:Number(inside.find(n=>n.attrs.type==='number')!.attrs.value),pack:value(selects[1])};
};
/** 지금 목록에 나올 수 있는 활동 전부(보관함까지). */
const offered=(s:Awaited<ReturnType<typeof setup>>)=>{const {exclude,narrow}=s.picker()!.props as {exclude:(g:object)=>boolean;narrow:{on:boolean;keep:(g:object)=>boolean}};return AVAILABLE_GAMES.filter(g=>!exclude(g)&&(!narrow.on||narrow.keep(g)));};
const nameOf=(type:string)=>AVAILABLE_GAMES.find(g=>g.type===type)!.name;

test('가운데 화면은 없고, 예전 주소(/teacher)는 모둠 폰 수업으로 이어진다',()=>{
 const routes=appRoutes(),old=routes.find(r=>r.path==='/teacher')!;
 assert.ok(isRedirect(old.element));assert.equal(old.element,'<MovedTo to="/teacher/setup"/>');
 assert.match(routes.find(r=>r.path==='/teacher/setup')!.element,/<TeacherAuthGuard><ClassroomSetup ?\/><\/TeacherAuthGuard>/);
 // 어디서 왔는지(state)와 ?값·#값을 버리지 않는 것은 r176-today-first가 넘겨주는 조각을 직접 돌려 본다.
 for(const gone of ['TeacherHome.tsx','components/TeacherRoomGuide.tsx','components/TeacherRoomGuide.css'])assert.equal(existsSync(`src/presentation/${gone}`),false,gone);
 const left=(readdirSync('src',{recursive:true}) as string[]).filter(f=>/\.(tsx?|css)$/.test(f)&&/TeacherHome|TeacherRoomGuide|teacher-room-guide/.test(read(`src/${f}`)));
 assert.deepEqual(left,[]);
});

test('활동을 고르면 모둠·시간과 만들기 단추가 한 화면에 나온다(세 화면이던 것이 두 화면)',async()=>{
 const s=await setup(),first=await s.page();
 assert.deepEqual(bodyOf(first).filter(n=>n.tag==='h1').map(n=>n.text),['모둠 폰 수업']);assert.equal(chosen(first),null);
 await s.pick('expedition-map');const second=await s.page(),card=second.find(n=>n.classes.includes('setup-card'))!,inside=second.filter(n=>n.parents.includes(card));
 assert.equal(s.picker(),undefined);assert.deepEqual(chosen(second),{name:nameOf('expedition-map'),groups:6,minutes:40,pack:0});
 // 채운 단추는 하나이고, 안전을 확인하기 전에는 누를 수 없다.
 const filled=inside.filter(n=>n.tag==='button'&&n.classes.includes('primary'));assert.deepEqual(filled.map(n=>[n.text,'disabled' in n.attrs]),[['수업방 만들기',true]]);
 assert.equal(inside.filter(n=>n.attrs.type==='checkbox'&&!n.parents.some(p=>p.tag==='details')).length,1);
 assert.match(inside.find(n=>n.classes.includes('check')&&!n.parents.some(p=>p.tag==='details'))!.text,/활동 규칙·장소·기기·안전과 참여 의사를 확인했습니다/);
 // 규칙은 고른 것이 사라지지 않게 새 창으로 연다.
 assert.deepEqual(inside.filter(n=>n.tag==='a').map(n=>[n.attrs.href,n.attrs.target]),[['/play/expedition-map','_blank']]);
 // 늘 보이는 것은 여덟 개까지다. 늘리지 말고 '다른 설정' 안에 넣는다.
 assert.ok(inside.filter(n=>isControl(n)&&!n.parents.some(p=>p.tag==='details')).length<=8);
 await s.button('활동 다시 고르기');assert.equal(chosen(await s.page()),null);
});

test('목록에는 모둠마다 폰 한 대로 하는 활동만 나온다. 자료에 적힌 기기와 인원을 보고 정한다',async()=>{
 const phone=AVAILABLE_GAMES.filter(usesGroupPhone);
 assert.ok(phone.length>=60&&phone.length<AVAILABLE_GAMES.length,`${phone.length}`);
 for(const g of AVAILABLE_GAMES){
  const lesson=lessonMeta(g.type);
  if(usesGroupPhone(g)){assert.ok(lesson!.deviceMode.includes('모둠별 1대'),g.name);assert.ok(supportsGroups(lesson!)||lesson!.activityModes.some(m=>m!=='개인'),g.name);assert.equal(teacherScreenOnly({id:g.type}),false,g.name);}
  else assert.ok(isSignatureId(g.type)||!lesson||!lesson.deviceMode.includes('모둠별 1대')||lesson.activityModes.every(m=>m==='개인'),g.name);
 }
 // 지금 하는 대표 협동 원정은 모두 모둠 폰 활동이고, 추천 활동도 넉넉히 남는다.
 const flagships=AVAILABLE_GAMES.filter(g=>FLAGSHIPS.some(f=>f.id===g.type));assert.ok(flagships.length>=3);for(const g of flagships)assert.ok(usesGroupPhone(g),g.name);
 assert.ok(FEATURED_GAMES.filter(usesGroupPhone).length>=20);
 const s=await setup();
 assert.deepEqual(offered(s).map(g=>g.type),phone.map(g=>g.type));
});

test('전에 만들 수 있던 활동은 모두 그대로 만들 수 있다: 단추 하나로 모두 보고, 주소(?game=)로도 열린다',async()=>{
 const s=await setup();
 const all=AVAILABLE_GAMES.filter(g=>!isSignatureId(g.type)),hidden=all.length-offered(s).length;
 const toggle=()=>s.page().then(p=>has(p,'data-any-activity').map(n=>n.text)),narrow=(on:boolean)=>s.act(found=>void (found.find(e=>'narrow' in e.props)!.props.narrow as {setOn:(on:boolean)=>void}).setOn(on));
 assert.deepEqual(await toggle(),[`모둠 폰이 아닌 활동도 보기 (${hidden}개)`],'가려진 활동이 몇 개인지 단추에 적는다');
 // 대표 게임(TV 한 대로 하는 게임)만 빠진다. 이 화면을 줄이기 전과 같은 목록이다.
 await narrow(false);assert.deepEqual(offered(s).map(g=>g.type),all.map(g=>g.type));assert.deepEqual(await toggle(),['모둠 폰 활동만 보기']);
 await narrow(true);assert.equal(offered(s).length,all.length-hidden);
 for(const g of AVAILABLE_GAMES.filter(g=>!isSignatureId(g.type)&&!usesGroupPhone(g)).slice(0,6))assert.equal(chosen(await (await setup(`/teacher/setup?game=${g.type}`)).page())!.name,g.name);
});

/** 수업방 만들기에서 쓰는 모양 그대로(모둠 폰 활동으로 좁혀서) 활동 목록을 연다. */
const picker=()=>{
 const scrolled:unknown[]=[],asked:boolean[]=[],keep=usesGroupPhone,exclude=(g:{type:string})=>isSignatureId(g.type);
 const open=(address:string,on=true)=>openPart('src/presentation/ActivityLibrary.tsx','ActivityPicker',{path:address,props:{exclude,onSelect(){},narrow:{on,setOn:(v:boolean)=>asked.push(v),keep,kept:'모둠 폰 활동',hidden:'모둠 폰이 아닌 활동'}},globals:{window:{requestAnimationFrame:(run:()=>void)=>{run();scrolled.push(1);}}},parts:{
  useActivityFavorites:{FAVORITES_KEY:'f',useActivityFavorites:()=>({favorites:new Set(),isFavorite:()=>false,toggleFavorite(){}})},storageSync:{useStorageWatch(){}},doneActivities:{drawUndone,useDoneActivities:()=>({isDone:()=>false,toggleDone(){},doneKey:'d'})}}});
 return {open,scrolled,asked,keep,exclude};
};

test('찾는 활동이 가려져 있으면 없다고 하지 않는다: 몇 개가 어디 있는지 말하고, 그 자리에서 풀면 보관함까지 보인다',async()=>{
 const {open,scrolled,asked,keep,exclude}=picker();
 // 이름은 맞는데 모둠 폰 활동이 아닌 것.
 const gone=AVAILABLE_GAMES.find(g=>!keep(g)&&!exclude(g)&&g.type==='zigzag')!,address=`/teacher/setup?q=${encodeURIComponent(gone.name)}`;
 const part=await open(address),page=await part.page(),note=has(page,'data-narrow-hidden');
 assert.equal(has(page,'data-game-card').length,0);assert.equal(note.length,1);assert.match(note[0].text,/^모둠 폰 활동 가운데 맞는 것이 없어요\. 모둠 폰이 아닌 활동에는 \d+개 있어요\.$/);
 const count=Number(note[0].text.match(/(\d+)개/)![1]);
 // 안내와 단추는 한 번씩만 나온다. '다른 낱말로 찾아보세요' 같은 말은 섞지 않는다.
 assert.deepEqual(has(page,'data-any-activity').map(n=>n.text),[`모둠 폰이 아닌 활동도 보기 (${count}개)`]);assert.equal(has(page,'data-feature-hint').length,0);assert.ok(!page.some(n=>/맞는 활동이 없어요/.test(n.text)&&n.tag==='p'));
 await part.press(e=>'data-any-activity' in e.props);assert.deepEqual([asked,scrolled.length],[[false],1]);
 assert.equal(new URL(part.address(),'http://x').searchParams.get('view'),'all','보관함까지 함께 켜야 눌렀을 때 그만큼 늘어난다');
 // 풀고 나면 적힌 수만큼 정말 나온다.
 const all=await (await open(part.address(),false)).page();assert.equal(has(all,'data-game-card').length,count);assert.ok(has(all,'data-game-card').some(n=>n.attrs['data-game-card']===gone.type));
 assert.deepEqual(has(all,'data-any-activity').map(n=>n.text),['모둠 폰 활동만 보기']);
 // 가려진 것이 하나도 없으면 단추도 없다.
 const none=await (await open('/teacher/setup?q='+encodeURIComponent('없는활동이름'))).page();assert.equal(has(none,'data-any-activity').length,0);assert.equal(has(none,'data-narrow-hidden').length,0);
});

test('보관함에 맞는 모둠 폰 활동이 있으면 없다고 하지 않고 보관함부터 권한다',async()=>{
 // 추천에는 없고 보관함에만 모둠 폰 활동이 있는 조건. 활동 자료가 바뀌어 추천에도 생기면 아래 첫 줄에서 알 수 있다.
 // round 179: 휴대폰 놀이의 시간을 재어 본 값(3분)으로 고치면서 '5분 남았어요 · 운동'에는 추천 활동이 생겨 조건을 바꿨다.
 const {open,keep,exclude}=picker(),where='교실',who='짝',domain='운동',fits=AVAILABLE_GAMES.filter(g=>keep(g)&&!exclude(g)&&g.domain===domain&&matchesFit(g,{space:where,people:who}));
 assert.ok(fits.length>0&&!fits.some(g=>FEATURED_GAMES.includes(g)),'보관함에만 있는 조건');
 const page=await (await open(`/teacher/setup?${new URLSearchParams({where,who,domain})}`)).page();
 assert.equal(has(page,'data-game-card').length,0);assert.equal(has(page,'data-narrow-hidden').length,0);assert.equal(has(page,'data-any-activity').length,0);
 const more=page.find(n=>n.classes.includes('activity-archive-more'))!;assert.match(more.text,new RegExp(`보관함에 ${fits.length}개 더 있어요`));
});

test('상황 단추 때문에 없고 맞는 활동이 가려져 있기까지 하면, 한 번에 둘 다 풀어 적힌 수만큼 보여 준다',async()=>{
 const {open,asked}=picker(),part=await open(`/teacher/setup?situation=five&q=${encodeURIComponent('보물')}`),page=await part.page(),drop=has(page,'data-drop-situation');
 assert.equal(has(page,'data-game-card').length,0);assert.equal(drop.length,1);assert.equal(has(page,'data-feature-hint').length,0);
 const count=Number(drop[0].text.match(/^‘5분 남았어요’ 빼고 찾기 \((\d+)개\)$/)![1]);
 await part.press(e=>'data-drop-situation' in e.props);const to=new URL(part.address(),'http://x').searchParams;
 assert.deepEqual([asked,to.has('situation'),to.get('view'),to.get('q')],[[false],false,'all','보물']);
 assert.equal(has(await (await open(part.address(),false)).page(),'data-game-card').length,count);
});

test('수업방 화면의 다음 활동 고르기에도 상황 단추·조건의 모양이 걸린다',()=>{
 for(const f of ['src/presentation/components/QuickPicks.css','src/presentation/ActivityLibrary.css'])for(const line of read(f).split('\n').slice(0,80))if(/quick-picks button|activity-filter-more/.test(line)&&/activity-tools-scope/.test(line))assert.match(line,/:is\(\.activity-tools-scope,\.guided-classroom\)/,`${f}: ${line.slice(0,90)}`);
 assert.match(read('src/presentation/GuidedClassroomControl.tsx'),/<LessonShell audience="teacher" className="guided-classroom"/);
});

test('처음 온 선생님에게는 지난 수업 줄이 없고, 만든 적이 있으면 목록 위에 한 줄만 생긴다',async()=>{
 assert.equal(has(await (await setup()).page(),'data-setup-again').length,0);
 // 일곱 번째로 만든 방이 아직 끝나지 않았다.
 const page=await (await setup('/teacher/setup',{on:server(past(11,i=>i!==6))})).page(),row=has(page,'data-setup-again');
 assert.equal(row.length,1);
 const inside=page.filter(n=>n.parents.includes(row[0])),seen=inside.filter(n=>isControl(n)&&!n.parents.some(p=>p.tag==='details'&&!('open' in p.attrs)&&!(n.tag==='summary'&&n.parents.at(-1)===p)));
 assert.deepEqual(seen.map(n=>n.text),[`지난 설정으로 ${PAST[0].name} · 3모둠 · 20분`,'다른 지난 설정 (4)','내 수업 찾기 (11)']);
 assert.ok(page.indexOf(row[0])<page.findIndex(n=>n.attrs.type==='search'),'활동 목록보다 위');
 // 하던 수업이 맨 앞이고, 더 오래된 방은 '모두 보기'로 간다.
 const rooms=inside.filter(n=>n.tag==='a');
 assert.deepEqual([rooms[0].attrs.href,rooms[0].text],['/teacher/room/room-6',`${PAST[6].name} · 열기`]);
 assert.equal(rooms.length,9);assert.deepEqual([rooms.at(-1)!.attrs.href,rooms.at(-1)!.text],['/teacher/manage','모두 보기']);
 assert.equal(linksOf((await (await setup('/teacher/setup',{on:server(past(8))})).page()).filter(n=>n.parents.some(p=>'data-my-rooms' in p.attrs))).includes('/teacher/manage'),false,'여덟 개까지는 모두 보인다');
});

test("지난 설정으로: 단추로도 ?reuse=1로도 활동·모둠·시간이 그대로 정해진다. 직접 고른 활동은 덮어쓰지 않는다",async()=>{
 const last={name:PAST[0].name,groups:3,minutes:20,pack:undefined};
 const s=await setup('/teacher/setup',{on:server(past(5))});
 await s.button(/^지난 설정으로/);assert.deepEqual(chosen(await s.page()),last);
 await s.button('활동 다시 고르기');await s.button(new RegExp(`^${PAST[3].name} · 6모둠 · 23분$`));assert.deepEqual(chosen(await s.page()),{name:PAST[3].name,groups:6,minutes:23,pack:undefined});
 assert.deepEqual(chosen(await (await setup('/teacher/setup?reuse=1',{on:server(past(5))})).page()),last);
 // 지난 수업이 없으면 그냥 활동 고르기다.
 assert.equal(chosen(await (await setup('/teacher/setup?reuse=1')).page()),null);
 // 목록이 늦게 와도 그 사이 고른 활동이 남는다.
 let arrive=()=>{};const late=await setup('/teacher/setup?reuse=1',{on:server({...past(5),wait:new Promise<void>(done=>{arrive=done;})})});
 await late.pick('expedition-loop');arrive();await late.act(()=>{});assert.equal(chosen(await late.page())!.name,nameOf('expedition-loop'));
});

test('하던 수업 이어가기(?resume=1): 내 수업 목록이 펼쳐진다. 이 계정의 방이 없으면 복구 칸이 있는 곳이 펼쳐진다',async()=>{
 const open=(page:HtmlNode[],attr:string)=>has(page,attr).map(n=>'open' in n.attrs);
 const some=await (await setup('/teacher/setup?resume=1',{on:server(past(3))})).page();
 assert.deepEqual([open(some,'data-my-rooms'),open(some,'data-setup-more')],[[true],[false]]);
 const none=await (await setup('/teacher/setup?resume=1')).page();
 assert.deepEqual([open(none,'data-my-rooms'),open(none,'data-setup-more')],[[],[true]]);
 // 방이 없다고 말하고, 펼친 복구 칸은 활동 목록보다 위에 있다.
 const at=(attr:string)=>none.findIndex(n=>attr in n.attrs),search=none.findIndex(n=>n.attrs.type==='search'),recover=none.find(n=>n.classes.includes('classroom-recovery'))!;
 assert.match(none[at('data-no-rooms')].text,/이 계정으로 만든 수업방이 없어요/);assert.ok(at('data-no-rooms')<at('data-setup-more')&&at('data-setup-more')<search);assert.ok('open' in recover.attrs);
 assert.equal(has(some,'data-no-rooms').length,0);assert.ok(some.findIndex(n=>'data-setup-more' in n.attrs)>some.findIndex(n=>n.attrs.type==='search'));
 const plain=await (await setup('/teacher/setup',{on:server(past(3))})).page();
 assert.deepEqual([open(plain,'data-my-rooms'),open(plain,'data-setup-more')],[[false],[false]]);
});

test('목록을 받지 못해도 까닭을 말하고, 새 수업방은 그대로 만들 수 있다',async()=>{
 for(const table of ['game_rooms','room_groups']){
  const s=await setup('/teacher/setup',{on:server({...past(3),fail:{[table]:true}})}),alert=(await s.page()).filter(n=>n.attrs.role==='alert');
  assert.equal(alert.length,1,table);assert.ok(alert[0].text.length>5);
  await s.pick('expedition-map');await s.agree();await s.button('수업방 만들기');assert.equal(s.on.calls[0][0],'create_guided_classroom');
 }
});

test('수업방 만들기: 서버에 보내는 값이 전과 같다(점수 바로 반영·꾸러미·점수 확인)',async()=>{
 const make=async(address:string,before:(s:Awaited<ReturnType<typeof setup>>)=>Promise<void>=async()=>{})=>{const s=await setup(address);await before(s);await s.agree();await s.button('수업방 만들기');return s;};
 const [plain]=PAST,created=(type:string,groups:number,minutes:number):Call=>['create_guided_classroom',{room_name:nameOf(type),game_type:type,group_count:groups,lesson_minutes:minutes,target_percent:75}];
 const policy:Call=['classroom_operations',{room_uuid:ROOM,operation:'score-policy',review_scores:false,max_points:10000}];
 const started=(type:string,packageMinutes:number|null,settings=DEFAULT_WORKSHOP):Call=>['expedition_action',{p_room:ROOM,p_game:type,p_action:'start',p_data:{mapVersion:2,settings:{...settings,packageMinutes}}}];
 const a=await make('/teacher/setup',async s=>{await s.pick(plain.type);await s.groups(4);await s.minutes(25);});assert.deepEqual(a.on.calls,[created(plain.type,4,25),policy]);
 // 만든 뒤에는 다시 눌러도 하나만 만들고, 만든 수업으로 가는 링크가 남는다.
 await a.button('수업방 만들기');assert.equal(a.on.calls.length,2);assert.ok(linksOf(await a.page()).includes(`/teacher/room/${ROOM}`));
 // 점수를 하나씩 확인하기로 고르면 서버의 기본값(확인)을 그대로 둔다.
 const b=await make('/teacher/setup',async s=>{await s.pick(plain.type);await s.review();});assert.deepEqual(b.on.calls,[created(plain.type,6,40)]);
 // 꾸러미 단추 세 개는 시간과 원정을 함께 정한다.
 for(const [n,type] of [[10,'expedition-map'],[20,'expedition-map'],[40,'expedition-boss']] as const){
  const c=await make('/teacher/setup',s=>s.button(new RegExp(`^${n}분 꾸러미 · ${nameOf(type)}`)));assert.deepEqual(c.on.calls,[created(type,6,n),policy,started(type,n)]);
  const d=await make(`/teacher/setup?package=${n}`);assert.deepEqual(d.on.calls,c.on.calls);
 }
 // 시간을 직접 고치면 꾸러미가 아니다.
 const e=await make('/teacher/setup?package=20',s=>s.minutes(15));assert.deepEqual(e.on.calls,[created('expedition-map',6,15),policy,started('expedition-map',null)]);
 // 공개 수업 구성(#recipe=)의 설정이 그대로 들어간다. 9모둠부터는 서버가 받는 8모둠으로 줄인다.
 const shared={...DEFAULT_WORKSHOP,roleEvery:DEFAULT_WORKSHOP.roleEvery===2?3:2} as typeof DEFAULT_WORKSHOP,recipe=makePlayRecipe('expedition-loop',12,20,{...shared,packageMinutes:20});
 const f=await make('/teacher/setup'+playRecipeHash(recipe));assert.deepEqual(f.on.calls,[created('expedition-loop',8,20),policy,started('expedition-loop',20,shared)]);
 // 활동을 바꾸면 남의 설정은 버린다.
 const g=await make('/teacher/setup'+playRecipeHash(recipe),async s=>{await s.button('활동 다시 고르기');await s.pick('expedition-map');});assert.deepEqual(g.on.calls.at(-1),started('expedition-map',null));
});

test('만들기 전에 막는 것: 안전 확인 전, 5~90분이 아닌 시간. 실패하면 까닭을 말하고 다시 누를 수 있다',async()=>{
 const s=await setup('/teacher/setup?game=expedition-map');
 await s.button('수업방 만들기');assert.deepEqual(s.on.calls,[]);
 await s.agree();const off=async()=>{const page=await s.page();return 'disabled' in page.find(n=>n.tag==='button'&&n.text==='수업방 만들기')!.attrs;};
 assert.equal(await off(),false);
 for(const n of [4,91,7.5]){await s.minutes(n);assert.equal(await off(),true,String(n));assert.match((await s.page()).find(n=>n.attrs.role==='status'&&n.classes.includes('error'))!.text,/5~90분/);}
 await s.minutes(30);s.on.fail.create_guided_classroom=true;await s.button('수업방 만들기');
 const page=await s.page();assert.match(page.find(n=>n.attrs.role==='alert')!.text,/만들지 못했/);assert.equal(await off(),false);assert.equal(chosen(page)!.minutes,30);
 delete s.on.fail.create_guided_classroom;await s.button('수업방 만들기');assert.ok(linksOf(await s.page()).includes(`/teacher/room/${ROOM}`));
});

test('예전 주소와 넘겨받은 수업이 모두 그 활동으로 열린다',async()=>{
 const at=async(address:string)=>(await setup(address)).page();
 assert.deepEqual(chosen(await at('/teacher/setup?game=expedition-loop')),{name:nameOf('expedition-loop'),groups:6,minutes:40,pack:0});
 // 수업 준비실(AI)에서 고른 수업: 활동과 시간이 정해지고, 무엇을 가져왔는지 한 줄로 말한다.
 const link=lessonTransferLink('http://localhost',{v:1,activityId:'expedition-map',grade:'5~6학년군',goal:'협동과 소통',place:'교실',minutes:20,device:'스마트폰'}).replace('http://localhost','');
 const ai=await at(link);assert.deepEqual([chosen(ai)!.name,chosen(ai)!.minutes],[nameOf('expedition-map'),20]);
 assert.deepEqual(has(ai,'data-from-lesson').map(n=>n.text),[`${SCREEN.teacherAi}에서 고른 수업이에요. 5~6학년군 · 협동과 소통 · 교실 · 스마트폰`]);
 const recipe=await at('/teacher/setup'+playRecipeHash(makePlayRecipe('expedition-map',4,20)));assert.deepEqual(chosen(recipe),{name:nameOf('expedition-map'),groups:4,minutes:20,pack:20});assert.equal(has(recipe,'data-from-recipe').length,1);
 // 꾸러미로 왔으면 무엇이 정해졌는지 '다른 설정'이 펼쳐져 있다.
 assert.ok('open' in recipe.find(n=>n.tag==='details'&&/^다른 설정/.test(n.text))!.attrs);
 // 합쳐진 활동의 예전 번호는 이어지는 활동으로 열고 그 말을 한다.
 const old=MERGED_GAMES.find(g=>g.id!==liveActivityId(g.id)&&!isSignatureId(liveActivityId(g.id)))!.id,moved=await at(`/teacher/setup?game=${old}`);
 assert.equal(chosen(moved)!.name,nameOf(liveActivityId(old)));assert.equal(has(moved,'data-moved-from').length,1);
 // TV 한 대로 하는 게임은 수업방을 만들지 않고 바로 여는 길을 준다. 목록은 그대로 쓸 수 있다.
 const tv=await at('/teacher/setup?game=sig-boss-raid');assert.equal(chosen(tv),null);assert.deepEqual(tv.filter(n=>n.parents.some(p=>'data-tv-only' in p.attrs)&&n.tag==='a').map(n=>n.attrs.href),['/play/sig-boss-raid']);
 // 없는 활동이면 활동 고르기부터.
 assert.equal(chosen(await at('/teacher/setup?game=nothing-here')),null);
});

test('돌아가는 길은 뒤로 가기 하나이고, 이 화면에서 갈라진 화면들은 모둠 폰 수업으로 돌아온다',async()=>{
 const back=(page:readonly HtmlNode[])=>page.filter(n=>n.tag==='a'&&n.classes.includes('icon-toolbar-action')).map(n=>[n.attrs.href.replaceAll('&amp;','&'),n.text])[0];
 assert.deepEqual(back(await (await setup()).page()),['/today','오늘 수업']);
 // 오늘 수업의 차시에서 왔으면 활동을 고른 뒤에도 그 차시로 돌아간다.
 const s=await setup('/teacher/setup',{state:{from:'/today?lesson=2&seed=7'}});await s.pick('expedition-map');assert.equal(back(await s.page())[0],'/today?lesson=2&seed=7');
 // 없앤 화면으로 돌려보내는 곳은 없다(예전 주소를 이어 주는 App.tsx 한 줄만 남는다).
 const files=(readdirSync('src',{recursive:true}) as string[]).filter(f=>/\.tsx$/.test(f));
 assert.deepEqual(files.filter(f=>/back(?:=|:)\s*["']\/teacher["']/.test(read(`src/${f}`))),[]);
 for(const f of ['ClassroomOperations.tsx','GuidedClassroomControl.tsx'])assert.match(read(`src/presentation/${f}`),/back="\/teacher\/setup"/,f);
});

test('이름: 만드는 단추는 화면마다 수업방 만들기 하나이고, 없앤 화면의 말이 남아 있지 않다',()=>{
 for(const f of [FILE,'src/presentation/components/TeacherAuthGuard.tsx','src/presentation/components/HomeAccountTabs.tsx','src/presentation/ClassroomOperations.tsx','src/presentation/GuidedClassroomControl.tsx']){
  const code=read(f);
  for(const old of ['수업 준비 시작','참여 안내 준비','참여 QR 보기','내 수업 보기','TV 한 대로 하기','수업 만들기','활동 선택'])assert.ok(!code.includes(old),`${f}: ${old}`);
 }
 assert.equal(read(FILE).match(/수업방 만들기'/g)?.length,1);
});

test('누르는 곳은 모두 44px 이상이고, 색은 공용 토큰만 쓴다',async()=>{
 const css=cssOf(FILE),one=await (await setup('/teacher/setup',{on:server(past(11))})).page(),s=await setup();await s.pick('expedition-map');const two=await s.page(),tv=await (await setup('/teacher/setup?game=sig-boss-raid')).page();
 const mine=[...one.filter(n=>n.parents.some(p=>'data-setup-again' in p.attrs||p.classes.includes('setup-links')||p.classes.includes('setup-list'))||'data-any-activity' in n.attrs),...two.filter(n=>n.parents.some(p=>p.classes.includes('setup-card'))),...tv.filter(n=>n.parents.some(p=>'data-tv-only' in p.attrs))].filter(n=>['a','button','summary'].includes(n.tag));
 assert.ok(mine.length>=20);
 for(const width of [360,1366])for(const n of mine)assert.ok(parseFloat(styleOf(css,n,'min-height').at({width,height:740})??'0')>=44,`${n.text} ${width}`);
 assert.doesNotMatch(read('src/presentation/ClassroomSetup.css').replace(/\/\*[^]*?\*\/|var\([^()]*\)/g,''),/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});
