// r176: 처음 화면이 다시 늘어나지 않게 지킨다. 줄인 뒤에도 예전에 있던 곳에 모두 닿는지도 본다.
// round 179: 질문 하나만 있던 처음 화면이 너무 비어 보여, 배너·입구 셋·그림 카드 넉 장·앱이 맡는 일·이런 날엔으로 정했다. 칸과 단추 수는 여기서 멈춘다.
// 그림 카드와 도구의 내용은 r179-home-cards가 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {globSync,readFileSync,statSync} from 'node:fs';
import {basename} from 'node:path';
import {createElement,type ComponentType} from 'react';
import {matchPath} from 'react-router-dom';
import ts from 'typescript';
import {HOME_VARIANTS,appRoutes,cssOf,homeNodes,importsOf,isControl,isRedirect,linksOf,mediaMatches,nameOf,nodesOf,openPart,parseCss,renderPage,screensAround,shownIn,styleOf,visibleIn,type HomeVariant,type HtmlNode,type Screen} from './home-for-test';
import {NEW_LESSON_PATH,TODAY_GRADES} from '../src/domain/todayGrades';
import {parseTodaySettings} from '../src/domain/todayLesson';
import {LOW_PACKS} from '../src/domain/lowPlays';
import {homeGame,mergedTargetId} from '../src/domain/homeCatalog';
import {MORE_LINKS} from '../src/domain/moreLinks';
import {HOME_DAYS,HOME_TOOLS} from '../src/domain/homeCards';
import {QUICK_SITUATIONS} from '../src/domain/quickSituations';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';

const read=(path:string)=>readFileSync(path,'utf8');
const NAME:Record<HomeVariant,string>={wide:'넓은 화면(PC·TV)',narrow:'좁은 화면(폰·세로 태블릿)'};
/** 누를 수 있는 것의 최대 개수(건너뛰기 링크는 빼고 센다). 늘리지 않는다. 소개 영상 단추를 내려 27개였다가(round 180), 다시 켜서 28개로 되돌렸다(round 189). */
const LIMIT:Record<HomeVariant,number>={wide:28,narrow:28};
const home=await homeNodes();
const shown={wide:shownIn(home,'wide'),narrow:shownIn(home,'narrow')};
const has=(nodes:readonly HtmlNode[],attr:string)=>nodes.filter(n=>attr in n.attrs);

// ── 다시 늘어나지 않기 ──────────────────────────────────

test('처음 화면에서 누를 수 있는 것은 27개를 넘지 않는다(머리글 5·입구 3·그림 카드 5·도구 7·이런 날엔 4·맨 아래 3)',()=>{
 for(const v of HOME_VARIANTS){
  const found=shown[v].filter(isControl);
  assert.ok(found.length<=LIMIT[v],`처음 화면이 커졌어요. ${NAME[v]}에서 누를 수 있는 것이 ${found.length}개예요(최대 ${LIMIT[v]}개).
처음 화면(UnifiedHomePage.tsx)에는 단추나 줄을 더하지 마세요. 이 숫자를 올리지도 마세요.
새 기능은 이렇게 넣어 주세요: 활동은 활동 찾기(ActivityLibrary.tsx), 다른 화면은 머리글 '더보기'(moreLinks.ts), 도구는 수업 도구(ClassTools.tsx), 설명은 이용 안내(Manual.tsx·TeacherGuidePage.tsx).
지금 있는 것: ${found.map(n=>n.text||n.attrs['aria-label']||n.tag).join(' / ')}`);
  assert.ok(found.length>=20,`${NAME[v]}: 세는 방법이 고장 나지 않았는지`);
 }
});

test('로그인한 선생님에게만 보이는 줄도 네 개를 넘지 않는다(처음 화면을 키우는 뒷문이 되지 않게)',()=>{
 const row=read('src/presentation/components/HomeAccountTabs.tsx').match(/<(?:Link|a|button)\b/g)??[];
 assert.ok(row.length<=4,`선생님 메뉴 줄이 ${row.length}개예요. 새 기능은 처음 화면 대신 활동 찾기·수업 도구·이용 안내에 넣어 주세요.`);
});

test('칸은 넷뿐이다: 배너의 큰 제목 하나와 그 아래 칸 제목 셋. 접는 칸은 두지 않는다',()=>{
 for(const v of HOME_VARIANTS){
  const headings=shown[v].filter(n=>/^h[1-6]$/.test(n.tag));
  assert.deepEqual(headings.map(n=>[n.tag,n.text]),[['h1','오늘 체육, 바로 시작해요'],['h2','오늘 해 볼 활동'],['h2','🙌 이런 일은 앱이 맡아요'],['h2','☔ 이런 날엔 이걸로']],`${NAME[v]}: 처음 화면에는 칸을 더 두지 않아요. 새 칸은 활동 찾기·수업 도구·이용 안내에 만들어 주세요.`);
  // 접었다 펴는 칸에 숨겨 넣지도 않는다.
  assert.equal(shown[v].filter(n=>n.tag==='details').length,0,`${NAME[v]}: 접는 칸도 두지 않아요.`);
 }
});

// ── 화면 크기마다 한쪽만 ─────────────────────────────────

const homeCss=cssOf('src/presentation/UnifiedHomePage.tsx');
const size=({width,height}:Screen)=>`${width}×${height}`;
const inside=(attrOrClass:string)=>(n:HtmlNode)=>[n,...n.parents].some(x=>x.classes.includes(attrOrClass)||attrOrClass in x.attrs);
/** 제목과 누를 것이 어느 갈래와 똑같이 보이는지. 둘이 섞이거나 빠지면 어느 쪽도 아니다. */
function variantOn(css:ReturnType<typeof parseCss>){
 const doors=home.filter(inside('home-doors')),view=visibleIn(css,doors),told=(nodes:readonly HtmlNode[])=>nodes.filter(n=>isControl(n)||/^h[1-6]$/.test(n.tag));
 const want=HOME_VARIANTS.map(v=>[v,told(shownIn(doors,v))] as const);
 return {screens:screensAround(view.media),at:(screen:Screen)=>{const now=told(view.at(screen));return want.find(([,nodes])=>nodes.length===now.length&&nodes.every((n,i)=>n===now[i]))?.[0]??`섞임: ${now.map(n=>n.text).join(' / ')||'아무것도 없음'}`;}};
}

test('어떤 크기의 화면에서도 두 갈래 가운데 정확히 하나만 보인다(900.5px 같은 틈도, 눕힌 폰도)',()=>{
 const view=variantOn(homeCss);
 assert.ok(view.screens.length>=100&&view.screens.some(s=>s.width===900.5)&&view.screens.some(s=>s.height===500.5),'재는 크기가 빠지지 않았는지');
 // 폭 900px까지, 그리고 높이 500px까지(옆으로 눕힌 폰)는 좁은 화면이다.
 for(const s of view.screens)assert.equal(view.at(s),s.width<=900||s.height<=500?'narrow':'wide',size(s));
 for(const [width,height,want] of [[1366,768,'wide'],[1920,1080,'wide'],[901,700,'wide'],[820,1180,'narrow'],[390,844,'narrow'],[360,640,'narrow'],[915,412,'narrow'],[844,390,'narrow']] as const)assert.equal(view.at({width,height}),want,size({width,height}));
 // 어느 쪽에서도 입구는 셋이고, 맨 앞만 다르다: 넓은 화면은 수업 시작, 좁은 화면은 학생 들어가기.
 const order=(v:HomeVariant)=>has(shown[v],'data-home-door').map(n=>n.attrs['data-home-door']);
 assert.deepEqual([order('wide'),order('narrow')],[['lesson','student','hub'],['student','lesson','hub']]);
 for(const v of HOME_VARIANTS)assert.equal(has(shown[v],'data-home-tools').length,1,NAME[v]);
 // 눕힌 폰은 낮으므로 입구 셋을 나란히 두고, 세운 폰은 위아래로 둔다.
 const row=styleOf(homeCss,home.find(n=>n.classes.includes('home-entrance')&&n.classes.includes('home-narrow'))!,'grid-template-columns');
 assert.match(row.at({width:915,height:412})??'',/^repeat\(3,/);assert.doesNotMatch(row.at({width:390,height:844})??'',/repeat|\s/);
 // 이 검사가 틈을 정말 잡는지: 예전 규칙(901px부터·900px까지)에서는 그 사이에서 둘 다 보인다.
 const old=variantOn(parseCss('@media(min-width:901px){.home-narrow{display:none!important}}@media(max-width:900px){.home-wide{display:none!important}}'));
 assert.deepEqual([...new Set(old.screens.filter(s=>!(HOME_VARIANTS as readonly string[]).includes(old.at(s))).map(s=>s.width))].sort(),[900.02,900.5,900.98]);
});

test('그림을 보이지 않는 화면에서는 그림 파일도 받지 않고, 보이는 화면에서는 늘 받는다',()=>{
 const picture=home.filter(n=>n.tag==='picture');assert.equal(picture.length,1);
 const inPicture=home.filter(n=>n.parents.at(-1)===picture[0]);
 assert.deepEqual(inPicture.map(n=>n.tag),['source','img'],'건너뛰는 줄이 그림보다 앞에 있어야 먼저 읽힌다');
 const [skip,img]=inPicture;
 assert.match(skip.attrs.srcSet??skip.attrs.srcset,/^data:image\/gif;base64,[\w+/]+=*$/,'건너뛸 때는 아무 주소도 부르지 않는 빈 그림');
 const view=visibleIn(homeCss,[...picture[0].parents,...home.filter(n=>n===picture[0]||n===img)]),screens=screensAround([...view.media,skip.attrs.media]);
 for(const s of screens)assert.equal(!mediaMatches(skip.attrs.media,s),view.at(s).includes(img),`${size(s)}: 그림이 보이는지와 받는지가 다르다`);
 for(const [width,height,seen] of [[390,844,true],[320,568,true],[915,412,false],[1366,500,false],[820,1180,true],[1366,768,true]] as const)assert.equal(view.at({width,height}).includes(img),seen,size({width,height}));
});

test('채운 단추는 갈래마다 정확히 하나다(어디부터 누를지 한눈에)',()=>{
 for(const v of HOME_VARIANTS){
  assert.equal(shown[v].filter(n=>n.classes.some(c=>c==='primary'||c==='ui-btn--primary')).length,0,`${NAME[v]}: 다른 모양의 주 단추를 두지 않아요.`);
  const filled=shown[v].filter(n=>n.classes.includes('home-door--main'));
  assert.deepEqual(filled.map(n=>nameOf(n,home)),[v==='wide'?'수업 시작':'학생 들어가기'],NAME[v]);
  assert.equal(filled[0],shown[v].filter(n=>isControl(n)&&'data-home-door' in n.attrs)[0],`${NAME[v]}: 맨 앞 입구`);
 }
 // 채운 색은 맨 앞 입구(.home-door--main)에만 쓴다.
 for(const file of ['src/presentation/HomeDoors.css','src/presentation/UnifiedHomePage.css'])
  for(const [,selector] of read(file).matchAll(/([^{}]+)\{[^{}]*background:var\(--ui-action(?:-press)?\)/g))assert.match(selector,/\.home-door--main/,`${file}: ${selector.trim()}`);
});

// ── 누르면 열리는 곳 ────────────────────────────────────

test('처음 화면의 모든 링크는 실제로 있는 화면으로, 다른 주소를 거치지 않고 바로 간다',()=>{
 const routes=appRoutes(),links=[...new Set(linksOf(home).filter(h=>h.startsWith('/')))];
 assert.ok(links.length>=20);
 for(const href of links){
  const route=routes.find(r=>matchPath(r.path,new URL(href,'http://localhost').pathname));
  assert.ok(route,`${href}: src/App.tsx에 이 주소가 없어요.`);
  assert.ok(!isRedirect(route.element),`${href}: 옮겨 간 예전 주소예요. 새 주소로 바로 이어 주세요.`);
 }
});

test("'수업 시작'은 어느 폭에서나 오늘 수업의 새 계획을 열고, 학년은 거기서 한 번에 고른다. 학년을 적은 예전 주소도 그대로 열린다",async()=>{
 for(const v of HOME_VARIANTS)assert.deepEqual(shown[v].filter(n=>n.attrs['data-home-door']==='lesson').map(n=>[nameOf(n,home),n.attrs.href]),[['수업 시작',NEW_LESSON_PATH]],NAME[v]);
 assert.equal(new URL(NEW_LESSON_PATH,'http://localhost').pathname,'/today');
 const {TodayLesson}=await import('../src/presentation/TodayLesson');
 const grades=(page:readonly HtmlNode[])=>page.filter(n=>n.tag==='button'&&n.parents.some(p=>p.attrs['aria-label']==='학년'));
 const fresh=grades(nodesOf(await renderPage(createElement(TodayLesson),NEW_LESSON_PATH)));
 assert.deepEqual(fresh.map(n=>n.text),TODAY_GRADES.map(g=>g.label));assert.ok(!fresh.some(n=>n.parents.some(p=>p.tag==='details')),'학년은 접어 두지 않는다');
 // round 176~178의 처음 화면에는 학년 단추가 있었다. 그 주소를 즐겨찾기해 둔 선생님에게는 그 학년이 골라진 채로 열린다.
 for(const g of TODAY_GRADES){
  const href=`/today?grade=${encodeURIComponent(g.id)}`;
  assert.equal(parseTodaySettings({grade:new URL(href,'http://localhost').searchParams.get('grade')}).grade,g.id);
  const picked=grades(nodesOf(await renderPage(createElement(TodayLesson),href))).filter(n=>n.attrs['aria-pressed']==='true');
  assert.deepEqual(picked.map(n=>n.text),[g.label]);
 }
});

// ── 가볍게 열리기 ───────────────────────────────────────

test('처음 화면은 활동 자료를 받지 않는다: 바로 이어 받는 파일을 끝까지 따라가도 큰 자료가 없다',()=>{
 const seen=new Set<string>();
 // 형식만 가져오는 줄(import type)과 필요할 때 받는 import()는 처음 화면의 무게가 아니다(importsOf가 뺀다).
 const walk=(file:string)=>{if(seen.has(file)||!/\.tsx?$/.test(file))return;seen.add(file);importsOf(file).forEach(walk);};
 walk('src/presentation/UnifiedHomePage.tsx');
 assert.ok(seen.has('src/domain/todayGrades.ts')&&seen.has('src/domain/homeCards.ts')&&seen.size>15,'따라가기가 고장 나지 않았는지');
 const heavy=/^(gamesData|phonePlayCatalog|lessonGameCatalog|featuredGames|activityFit|activityShelves|gameLifecycle|playRecipes|quickPicks|lowPlays|todayLesson|todayMains|homeCatalog|homeIndex\.generated|encyclopedia|supabase)$/;
 for(const file of seen){
  assert.doesNotMatch(basename(file).replace(/\.tsx?$/,''),heavy,`처음 화면이 ${file}을(를) 받아요.`);
  if(file.startsWith('src/domain/'))assert.ok(statSync(file).size<10_000,`처음 화면이 큰 자료 파일을 받아요: ${file}`);
 }
});

// ── 옮긴 것은 모두 새 자리에 ─────────────────────────────

/** 처음 화면에서 이어지는 화면들. 여기 있는 화면만 따라 들어가 본다. */
const PAGES:Record<string,()=>Promise<ComponentType>>={
 '/hub':async()=>(await import('../src/presentation/ActivityLibrary')).ActivityLibrary,
 '/hub/low':async()=>(await import('../src/presentation/LowPlayground')).LowPlayground,
 '/tools':async()=>(await import('../src/presentation/ClassTools')).ClassTools,
 '/manual':async()=>(await import('../src/presentation/Manual')).Manual,
 '/guide':async()=>(await import('../src/presentation/TeacherGuidePage')).TeacherGuidePage,
 '/today':async()=>(await import('../src/presentation/TodayLesson')).TodayLesson,
 '/lobby':async()=>(await import('../src/presentation/Lobby')).Lobby,
 '/teacher/setup':async()=>(await import('../src/presentation/GuidedClassroom')).ClassroomSetup,
};
const opened=new Map<string,Promise<HtmlNode[]>>();
const open=(href:string)=>{
 if(!opened.has(href))opened.set(href,PAGES[new URL(href,'http://localhost').pathname]().then(async P=>nodesOf(await renderPage(createElement(P),href))));
 return opened.get(href)!;
};
/** 머리글 '더보기'에 화면 이름이 있는 화면이면 그 화면들. 더보기를 누르고 이름을 누르니 두 번이다. */
const moreOf=(nodes:readonly HtmlNode[])=>nodes.some(n=>n.classes.includes('more-trigger')&&/다른 화면/.test(n.attrs['aria-label']))?MORE_LINKS.map(link=>link.to):[];
/** 처음 화면에서 링크만 눌러 갈 때, 주소마다 몇 번 누르면 되는지. */
async function tapsFrom(v:HomeVariant):Promise<Map<string,number>>{
 const taps=new Map<string,number>(),entered=new Set<string>();
 const at:string[][]=[[],[...linksOf(shown[v])],moreOf(shown[v]),[],[],[],[]];
 for(let tap=1;tap<=4;tap++){
  for(const href of at[tap]){
   if(!href.startsWith('/'))continue;
   // 돌아올 곳(returnTo)은 같은 주소로 친다.
   const url=new URL(href,'http://localhost');url.searchParams.delete('returnTo');
   const to=url.pathname+url.search+url.hash;
   if(!taps.has(to))taps.set(to,tap);
   const page=url.pathname==='/tools'?url.pathname+url.search:url.pathname;
   if(!PAGES[url.pathname]||entered.has(page))continue;
   const nodes=await open(url.pathname+url.search);
   entered.add(page);at[tap+1].push(...linksOf(nodes));at[tap+2].push(...moreOf(nodes));
  }
 }
 return taps;
}

test('처음 화면과 없앤 수업 방식 화면에 있던 곳은 모두 몇 번만 누르면 닿는다(넓은 화면·좁은 화면 모두)',async()=>{
 // [있던 것, 그 주소, 처음 화면에서 몇 번까지]
 const moved:readonly (readonly [string,string|RegExp,number])[]=[
  ['저학년 놀이터','/hub/low',1],
  ...LOW_PACKS.map(p=>[`저학년 놀이터 · ${p.label}`,`/hub/low#${p.id}`,2] as const),
  ['예시로 둘러보기','/demo',2],
  ['1분 안내(소개·세 순간)','/guide',2],
  ['선생님 로그인 · 내 수업','/teacher/manage',1],
  ['비밀번호 없이 혼자 5분 코스','/solo/today',2],
  ['신호 대장','/play/sig-signal-captain',1],
  ['타이머','/tools?tool=timer',1],
  ['역할 교대','/tools?tool=role-swap',1],
  ['모둠 나누기','/tools?tool=groups',1],
  ['번호 뽑기','/tools?tool=draw',1],
  ['우리 반 기록','/class-progress',1],
  ['기록·학기 정리','/class-progress?tab=term',2],
  ['학기 정리 예시','/class-progress?tab=term&sample=1',3],
  // 없앤 수업 방식 고르기(/start-lesson)에 있던 곳
  ['모둠 폰 수업 만들기','/teacher/setup',2],
  // round 178: 가운데 화면(/teacher)이 없어졌다. '하던 수업 이어가기'는 모둠 폰 수업의 '내 수업 찾기'이고(r178-room), 거기에만 있던 화면들은 맨 아래 칸에 있다.
  ['TV 점수판','/board',3],
  ['공용 패드 화면','/kiosk',3],
  ['교사 제어 패널(예전 화면)','/admin',3],
  ['여러 차시 계획','/week',2],
  ['종목 교실','/sports',2],
  ['수업 꾸러미','/lessons',3],
  ['수업 준비실(AI)','/teacher-ai',3],
 ];
 for(const v of HOME_VARIANTS){
  const taps=await tapsFrom(v);
  for(const [what,to,max] of moved){
   const found=[...taps].filter(([href])=>typeof to==='string'?href===to:to.test(href)).map(([,n])=>n);
   assert.ok(found.length,`${NAME[v]}: '${what}'(${to})에 가는 길이 없어졌어요.`);
   assert.ok(Math.min(...found)<=max,`${NAME[v]}: '${what}'(${to})까지 ${Math.min(...found)}번 눌러야 해요(전에 정한 것은 ${max}번).`);
  }
 }
});

/** 이 기기에 저장해 둔 것이 있는 채로 활동 찾기를 연다. */
async function withSaved(run:(save:(key:string,ids:readonly string[])=>void,show:(path:string,solo?:boolean)=>Promise<HtmlNode[]>)=>Promise<void>){
 const saved=new Map<string,string>(),before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,x:string)=>void saved.set(k,x),removeItem:(k:string)=>void saved.delete(k)}});
 try{
  const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
  await run((key,ids)=>void saved.set(key,JSON.stringify(ids)),async(path,solo=false)=>nodesOf(await renderPage(createElement(ActivityLibrary,{solo}),path)));
 }finally{if(before)Object.defineProperty(globalThis,'localStorage',before);else delete (globalThis as {localStorage?:unknown}).localStorage;}
}
const RECENT='physical_recent_activities_v1',FAVORITES='physical_favorites';
const cards=(hub:readonly HtmlNode[])=>has(hub,'data-game-card').map(n=>n.attrs['data-game-card']);
/** 최근에 한 것 먼저·즐겨찾기만: 둘 다 '조건' 안에 있고, 고르면 주소에 남는다. */
const MINE={recent:['/hub?order=recent',RECENT],favorites:['/hub?fav=1',FAVORITES]} as const;

test('지난번에 한 활동은 정렬로, 즐겨찾기는 거르기로 활동 찾기의 조건에 있다',()=>withSaved(async(save,show)=>{
 const plain=cards(await show('/hub'));
 save(RECENT,['sig-boss-raid','stretch','sig-move-bingo','sig-mirror-pair','sig-stage-show']);
 save(FAVORITES,['stretch','sig-memory-relay']);
 // 기록이 있어도 처음 여는 목록은 그대로다. 줄이나 단추가 더 생기지 않는다.
 const hub=await show('/hub');
 assert.deepEqual(cards(hub),plain);
 for(const [attr,name] of [['data-sort',''],['data-fav-toggle','⭐ 즐겨찾기만']] as const){
  const found=has(hub,attr);assert.equal(found.length,1,attr);assert.ok(found[0].parents.some(p=>'data-conditions' in p.attrs),attr);if(name)assert.equal(found[0].text,name);
 }
 const recent=await show(MINE.recent[0]);
 assert.deepEqual(cards(recent).slice(0,5),['sig-boss-raid','stretch','sig-move-bingo','sig-mirror-pair','sig-stage-show'],'최근 것부터');
 assert.ok(cards(recent).length>5,'나머지 활동도 이어서 나온다');
 const mine=await show(MINE.favorites[0]);
 assert.deepEqual([...cards(mine)].sort(),['sig-memory-relay','stretch']);
 assert.deepEqual(has(mine,'data-chosen').map(n=>n.attrs['aria-label']),['⭐ 즐겨찾기만 조건 지우기']);
 // 학생 혼자 하기에는 선생님이 최근에 한 활동이 나오지 않는다.
 const solo=await show('/solo?order=recent',true);
 assert.deepEqual(cards(solo),cards(await show('/solo',true)));
 assert.equal(solo.filter(n=>n.tag==='option'&&n.attrs.value==='recent').length,0);
}));

test('예전 번호로 담아 둔 활동도 지금 활동으로 바꿔 보여 주고, 같은 활동을 두 번 보이지 않는다',()=>withSaved(async(save,show)=>{
 const now=(id:string)=>{const g=homeGame(mergedTargetId(id)??id);assert.ok(g,id);return g.type;};
 assert.notEqual(now('exp-phone-01'),'exp-phone-01');
 const ids=['exp-phone-01','exp-phone-02','stretch','exp-phone-14',now('exp-phone-01')],want=[...new Set(ids.map(now))];
 assert.ok(want.length<ids.length,'겹치는 활동이 있는 보기');
 for(const [path,key] of Object.values(MINE)){
  save(key,ids);
  const shown=cards(await show(path));
  assert.equal(new Set(shown).size,shown.length,path);
  assert.deepEqual([...shown.slice(0,want.length)].sort(),[...want].sort(),path);
  if(key===FAVORITES)assert.equal(shown.length,want.length);else assert.deepEqual(shown.slice(0,want.length),want);
 }
}));

test('활동 찾기의 단추 줄과 고른 조건 칩은 화면 폭을 넘지 않게 줄을 바꾸고, 옆으로 숨기지 않는다',async()=>{
 const hub=await open('/hub?where='+encodeURIComponent('교실')+'&minutes=5&fav=1&stage=warmup'),css=cssOf('src/presentation/ActivityLibrary.tsx');
 for(const name of ['quick-picks','activity-conditions','activity-filter-chosen']){
  const box=hub.find(n=>n.classes.includes(name))!,wrap=styleOf(css,box,'flex-wrap'),display=styleOf(css,box,'display'),slide=styleOf(css,box,'overflow-x');
  assert.ok(box,name);
  for(const s of screensAround([...wrap.media,...display.media,...slide.media])){
   assert.ok(display.at(s)==='grid'||wrap.at(s)==='wrap',`${name} ${size(s)}: ${display.at(s)} ${wrap.at(s)}`);
   assert.ok(!['auto','scroll','hidden'].includes(slide.at(s)??''),`${name} ${size(s)}`);
  }
 }
});

test('이번 주 테마와 준비물 없는 놀이는 조건 안의 단추이고, 고르면 맞는 활동이 모두 나온다',async()=>{
 const hub=await open('/hub'),inFold=(n:HtmlNode)=>n.parents.some(p=>'data-conditions' in p.attrs);
 const theme=has(hub,'data-theme-toggle'),phone=hub.filter(n=>n.tag==='button'&&/준비물 없는 놀이만/.test(n.text));
 assert.deepEqual([theme.length,phone.length],[1,1]);assert.ok(inFold(theme[0])&&inFold(phone[0]));
 assert.match(theme[0].text,/이번 주 테마 · .+/);
 // 단추에 적힌 수만큼 열린다(예전 주소 ?collection=phone 과 같은 목록).
 const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
 const list=nodesOf(await renderPage(createElement(ActivityLibrary),'/hub?collection=phone')),count=phone[0].text.match(/\((\d+)/)?.[1];
 assert.equal(count,String(AVAILABLE_GAMES.filter(g=>g.type.startsWith('phone-play-')).length));
 assert.ok(list.some(n=>n.tag==='h2'&&n.text===`조건에 맞는 활동 ${count}개`),`${count}개`);
});

test('예시 둘러보기는 이용 안내의 처음 쓰는 선생님 칸에 있고, 소개 영상 단추도 그 칸에 하나 있다',async()=>{
 const box=(await open('/manual')).find(n=>n.tag==='aside'&&/처음 쓰는 선생님/.test(n.attrs['aria-label']??''));
 assert.ok(box);
 const inside=(await open('/manual')).filter(n=>n.parents.includes(box));
 assert.equal(inside.filter(n=>'data-intro-video' in n.attrs).length,1);
 assert.deepEqual(inside.filter(isControl).map(n=>n.text),['처음 쓰는 선생님 1분 안내 다시 보기','▶ 소개 영상 보기 (4분)','','👋 예시 수업 둘러보기','앱 소개']); // ''는 영상 창의 닫기 단추(이름은 aria-label '소개 영상 닫기')
 assert.deepEqual(linksOf(inside),['/guide','/demo','/about']); // round 178: 앱 소개도 여기에 한 번만 둔다
});

test('이 앱을 쓰기 좋은 세 순간은 1분 안내에 있다',async()=>{
 const guide=await open('/guide'),moments=has(guide,'data-moment');
 assert.deepEqual(moments.map(n=>n.attrs['data-moment']),['start','swap','end']);
 assert.deepEqual(moments.map(m=>linksOf(guide.filter(n=>n.parents.includes(m)))),[['/play/sig-surprise-freeze'],['/tools?tool=role-swap'],['/class-progress?tab=term&sample=1']]);
});

test('곤란한 날 단추(비·준비물 없음·5분)는 활동 찾기의 상황 단추이고, 처음 화면에서 누르면 그 단추가 눌린 채로 열린다',async()=>{
 const situations=has(await open('/hub'),'data-quick-situation').map(n=>n.attrs['data-quick-situation']);
 for(const id of ['rain','classroom','noprep','five'])assert.ok(situations.includes(id),id);
 for(const v of HOME_VARIANTS)assert.deepEqual(has(shown[v],'data-home-day').map(n=>[n.attrs['data-home-day'],nameOf(n,home)]),HOME_DAYS.map(d=>[d.id,QUICK_SITUATIONS.find(s=>s.id===d.id)!.label]),NAME[v]);
 for(const door of has(shown.wide,'data-home-day')){
  const hub=await open(door.attrs.href);
  assert.deepEqual(hub.filter(n=>'data-quick-situation' in n.attrs&&n.attrs['aria-pressed']==='true').map(n=>n.attrs['data-quick-situation']),[door.attrs['data-home-day']]);
 }
});

test('앱 주소 QR은 처음 화면 머리글의 제 단추이고, 누르면 QR 창이 열린다',()=>{
 for(const v of HOME_VARIANTS){
  const [button,...more]=has(shown[v],'data-home-qr');assert.equal(more.length,0);
  assert.deepEqual([button.tag,button.text,button.attrs['aria-haspopup'],button.attrs['aria-controls']],['button','앱 QR','dialog','access-qr-dialog'],NAME[v]);
  assert.ok(button.parents.some(p=>p.attrs['aria-label']==='상단 메뉴'));assert.match(button.attrs.title,/^앱 주소 QR/);
  assert.equal(shown[v].filter(n=>n.classes.includes('more-trigger')).length,1,`${NAME[v]}: 더보기 단추`);
 }
 assert.match(read('src/presentation/UnifiedHomePage.tsx'),/onClick=\{\(\) => \{ void qr\.current\?\.open\(\); \}\} data-home-qr>/);
 const dialog=home.find(n=>n.tag==='dialog'&&n.attrs.id==='access-qr-dialog');
 assert.ok(dialog&&home.some(n=>n.tag==='img'&&n.parents.includes(dialog)&&/앱 주소 QR 코드/.test(n.attrs.alt)));
});

test("'더보기' 단추의 이름은 어느 화면에서나 같다",async()=>{
 const names=(nodes:readonly HtmlNode[])=>nodes.filter(n=>n.classes.includes('more-trigger')).map(n=>[n.attrs['aria-label'],n.attrs.title]);
 const plain='더보기 (다른 화면 · 링크 공유 · 앱 설치)';
 assert.deepEqual(names(home),[[plain,plain]]);
 for(const path of ['/hub','/today','/manual','/tools'])assert.deepEqual(names(await open(path)),[[plain,plain]],path);
});

// ── 없어진 단추를 가리키는 안내가 없게 ─────────────────────

/** 처음 화면의 단추는 이것뿐이다(날마다 바뀌는 그림 카드는 빼고). 다른 화면의 안내는 이 이름만 부를 수 있다. */
const HOME_BUTTONS=['처음이라면? 소개 영상 (4분)','수업 시작','학생 들어가기','활동 찾기','수업 도구','추천 활동 48개 모두 보기','신호 대장','타이머','역할 교대','모둠 나누기','우리 반 기록','번호 뽑기','비 오는 날','준비물 없이','5분 남았어요','저학년 놀이터'];
/** 예전 처음 화면의 단추. 따옴표 없이 불러도 찾는다. */
const GONE=['학생이에요','선생님이에요','학년 단추','수업 시작하기','학생 참여하기','찾아보기','활동·도구 찾기','참여 QR'];
const bare=(name:string)=>name.replace(/^[^\dA-Za-z가-힣]+/,'').trim();
/** 이어 붙인 문장이거나, 한 자리에 적힌 글 조각이거나, 단추·링크의 이름. */
interface Words{text:string;as:'문장'|'조각'|'단추'}
/** 파일 하나에서 화면에 나오는 글(주석은 빠진다). <b>나 링크로 나뉜 한 문장은 이어 붙이고, 강조한 말은 ‘ ’로 감싼다. */
function wordsIn(file:string,source:string):Words[]{
 const out:Words[]=[];
 const tag=(n:ts.Node|undefined)=>n&&ts.isJsxElement(n)?n.openingElement.tagName.getText():'';
 const flat=(n:ts.Node):string=>{
  if(ts.isJsxText(n))return n.text.replace(/\s+/g,' ');
  if(ts.isStringLiteralLike(n))return n.text;
  if(ts.isTemplateExpression(n))return n.head.text+n.templateSpans.map(s=>flat(s.expression)+s.literal.text).join('');
  if(ts.isConditionalExpression(n))return `${flat(n.whenTrue)}\n${flat(n.whenFalse)}`;
  if(ts.isJsxSelfClosingElement(n))return ' ';
  if(ts.isJsxElement(n)){const inner=n.children.map(flat).join('');return /^(?:b|strong|em|a|Link)$/.test(tag(n))&&!/[‘“'"]/.test(inner)?`‘${inner.trim()}’`:/^(?:b|strong|em|a|Link|i|span|small|u)$/.test(tag(n))?inner:`\n${inner}\n`;}
  let all='';ts.forEachChild(n,c=>{all+=flat(c);});return all;
 };
 const visit=(n:ts.Node)=>{
  if(ts.isJsxElement(n)||ts.isJsxFragment(n)||ts.isTemplateExpression(n))out.push({text:flat(n),as:'문장'});
  else if(ts.isJsxText(n)||ts.isStringLiteralLike(n))out.push({text:n.text.replace(/\s+/g,' ').trim(),as:/^(?:Link|a|button)$/.test(tag(n.parent))?'단추':'조각'});
  ts.forEachChild(n,visit);
 };
 visit(ts.createSourceFile(file,source,ts.ScriptTarget.ES2022,true,file.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS));
 return out;
}
/** 처음 화면의 단추라면서 없는 이름을 부르는 문장. '홈 화면에 추가'는 기기의 홈 화면이라 세지 않는다. */
function wrongSentences(words:readonly Words[]):string[]{
 const wrong=new Set<string>();
 for(const line of words.flatMap(w=>w.text.split(/\n|(?<=[.!?])\s/))){
  const at=/(?:처음|첫) ?화면|(?<![가-힣])홈(?=(?:의|에서|에) )/.exec(line);if(!at)continue;
  // 처음 화면을 말한 바로 뒤에 따옴표로 부른 이름('가’나 ‘나’처럼 이어 부른 것까지).
  const named=/^[^‘“'"]{0,16}((?:[‘“'"][^’”'"]+[’”'"](?:이?나|과|와|또는|[\s,·/])*)+)/.exec(line.slice(at.index+at[0].length));
  const names=[...(named?.[1]??'').matchAll(/[‘“'"]([^’”'"]+)[’”'"]/g)].map(m=>bare(m[1]));
  if(names.length?names.some(n=>!HOME_BUTTONS.includes(n)):GONE.some(n=>line.includes(n)))wrong.add(line.trim());
 }
 // '학생 참여하기'라는 단추는 이제 없다(round 178에 소개 화면도 '학생 들어가기'로 바꿨다). 글로 부르는 곳도 없어야 한다.
 for(const w of words)if(w.as==='조각'&&w.text.includes('학생 참여하기'))wrong.add(w.text);
 return [...wrong];
}

test("없어진 단추('선생님이에요'·'학생 참여하기' 등)를 처음 화면에서 누르라고 하는 글이 없다",()=>{
 // 이름 목록이 진짜 처음 화면과 같은지부터 본다.
 const doors=[...new Set(HOME_VARIANTS.flatMap(v=>shown[v].filter(n=>isControl(n)&&inside('home-doors')(n)&&!('data-home-card' in n.attrs)).map(n=>nameOf(n,home))))];
 assert.deepEqual([...doors].sort(),[...HOME_BUTTONS].sort());assert.ok(HOME_TOOLS.every(t=>HOME_BUTTONS.includes(t.label)));
 const sources=[...globSync('src/**/*.{ts,tsx}')].filter(f=>/(?:처음|첫) ?화면|홈|학생 참여하기/.test(read(f)));
 assert.ok(sources.length>20,'훑는 파일이 빠지지 않았는지');
 for(const file of sources)assert.deepEqual(wrongSentences(wordsIn(file,read(file))),[],`${file}: 처음 화면에 없는 단추를 눌러 보라고 해요. 지금 있는 단추: ${HOME_BUTTONS.join(' · ')}`);
 // 이 검사가 정말 찾아내는지: 예전에 남아 있던 안내와, 쓰는 모양을 바꾼 것들.
 const found=(source:string)=>wrongSentences(wordsIn('시험.tsx',source)).length;
 for(const bad of ["const m='교사 인증이 필요합니다. 처음 화면의 ‘선생님이에요’에서 선생님 로그인을 한 뒤 다시 시도하세요.';","throw Error('수업 참여는 홈의 ‘학생 참여하기’로 들어와요.');",'const a=<p>공용 패드 설정은 처음 화면의 ‘수업 시작하기’에서 이용해요.</p>;','const b=<p>처음 화면에서 <b>5~6학년</b>을 눌러요.</p>;','const c=<p>첫 화면에서 학생이에요를 눌러요.</p>;','const d=<p>처음 화면에서 ‘활동 찾기’나 ‘찾아보기’를 눌러요.</p>;','const e=<p>아래의 <b>학생 참여하기</b>를 눌러요.</p>;','const f=`${1}번은 처음 화면의 ‘오늘의 활동’을 눌러요.`;'])assert.ok(found(bad)>0,`잡아야 하는 글: ${bad}`);
 for(const good of ["// 처음 화면의 ‘선생님이에요’\nconst m='처음 화면에서 ‘수업 시작’이나 ‘학생 들어가기’를 눌러요.';",'const a=<p>처음 화면의 ‘수업 시작’을 누르고, 학년을 고른 뒤 ‘▶ 수업 시작’을 눌러요.</p>;','const b=<p>사파리에서 홈 화면에 추가를 눌러요.</p>;','const c=<Link to="/lobby">학생 참여하기</Link>;','const d=<p>예전 처음 화면이 나와요. 지금은 ‘▶ 수업 시작’만 누르면 돼요.</p>;'])assert.equal(found(good),0,`괜찮은 글: ${good}`);
});

// ── 처음 화면에서 이어지는 입장·로그인 화면 ─────────────────

test('학생 입장: 비밀번호가 없는 학생이 갈 곳이 비밀번호 칸과 숫자판 사이에 한 번만 있다(QR 화면에도 한 번)',async()=>{
 const lobby=await openPart('src/presentation/Lobby.tsx','Lobby',{path:'/lobby'}),page=await lobby.page();
 const one=(nodes:readonly HtmlNode[],attr:string)=>{const list=has(nodes,attr);assert.equal(list.length,1,attr);return nodes.indexOf(list[0]);};
 const solo=page[one(page,'data-lobby-solo')];
 assert.deepEqual([solo.tag,solo.attrs.href,solo.text],['a','/solo/today','비밀번호가 없어요 · 혼자 5분 코스']);
 const pin=page.findIndex(n=>n.classes.includes('student-pin-input')),pad=page.findIndex(n=>n.classes.includes('snp')),enter=page.findIndex(n=>n.classes.includes('snp-submit'));
 assert.ok(pin>=0&&pin<page.indexOf(solo)&&page.indexOf(solo)<pad&&pad<enter,'비밀번호 칸 → 비밀번호가 없어요 → 숫자판 → 입장');
 assert.equal(linksOf(page).filter(h=>h==='/solo/today').length,1);
 // QR로 들어가는 화면에는 숫자판이 없다. 거기서도 한 번만, 숨기지 않고 보인다.
 await lobby.press(e=>e.type==='button'&&/QR을 찍어서/.test(JSON.stringify(e.props.children)));
 const qr=await lobby.page();assert.equal(qr.some(n=>n.classes.includes('snp')),false);
 assert.ok(!qr[one(qr,'data-lobby-solo')].parents.some(p=>p.tag==='details'));
 // 잘못 들어온 선생님은 접힌 칸에서 오늘 수업과 수업 준비로 바로 간다(어디서 하라는 글 대신 링크).
 for(const nodes of [page,qr]){
  const fold=nodes.filter(n=>n.tag==='details'&&/^선생님용 화면/.test(n.text));assert.equal(fold.length,1);
  const links=linksOf(nodes.filter(n=>n.parents.includes(fold[0])));
  for(const to of ['/today','/teacher/setup'])assert.equal(links.filter(h=>h===to).length,1,to);
 }
});

/** 로그인 확인까지 끝난 뒤의 모습. 서버에는 묻지 않는다. */
const guardAt=async(path:string,{signedIn=false,state}:{signedIn?:boolean;state?:unknown}={})=>{
 const quiet={addEventListener(){},removeEventListener(){}};
 const part=await openPart('src/presentation/components/TeacherAuthGuard.tsx','TeacherAuthGuard',{path,state,
  parts:{teacherSession:{teacherStatus:async()=>({authenticated:signedIn,configured:true,aiReady:false,localSetup:false})},supabase:{supabase:{},ensureClassroomTeacher:async()=>{},TeacherReconnectError:class extends Error{}}},
  globals:{document:{hidden:false,...quiet},window:{setInterval:()=>0,clearInterval(){},...quiet}}});
 return part.page();
};

test('학생 입장: 비밀번호 칸 앞에는 제목 한 줄만 있다(어느 크기에서나)',async()=>{
 const page=await (await openPart('src/presentation/Lobby.tsx','Lobby',{path:'/lobby'})).page(),intro=page.filter(n=>n.classes.includes('lobby-intro'));assert.equal(intro.length,1);
 // round 178: 제목은 화면 이름 그대로이고, 땀방이 인사와 '비밀번호를 적어요' 제목도 뺐다. 무엇을 적는지는 비밀번호 칸의 이름이 한 번 말한다.
 const inside=page.filter(n=>n.parents.includes(intro[0]));assert.deepEqual(inside.map(n=>[n.tag,n.text]),[['h1','학생 들어가기']]);assert.equal(intro[0].text,'학생 들어가기');
 const pin=page.findIndex(n=>n.classes.includes('student-pin-input')),form=page[pin].parents.find(p=>p.tag==='form')!;
 assert.equal(page.filter(n=>/^h[1-6]$/.test(n.tag)).length,1);assert.deepEqual(page.filter((n,i)=>i<pin&&n.parents.includes(form)).map(n=>[n.tag,n.text]),[['label','모둠 비밀번호 (숫자 4개)']]);
});

test('모둠 폰 수업(/teacher/setup)은 로그인하지 않았으면 왜 로그인이 나오는지 한 줄과 로그인 없이 하는 길 하나를 보여 준다',async()=>{
 // round 178: 로그인이 필요한 화면은 모두 같은 모습이다(제목 → 까닭 한 줄 → 로그인 → 로그인 없이 하는 길).
 const others=appRoutes().filter(r=>r.element.includes('<TeacherAuthGuard>')).map(r=>r.path.replace(':roomId','abc'));
 assert.ok(others.includes('/teacher/setup')&&others.length>=5);
 for(const path of [...others,'/teacher/setup?resume=1']){
  const page=await guardAt(path),body=page.filter(n=>!n.parents.some(p=>p.tag==='header'||p.tag==='footer'));
  assert.deepEqual(body.filter(n=>n.tag==='h1').map(n=>n.text),['선생님 로그인'],path);
  const why=body.filter(n=>/학생 폰을 연결하고 결과를 저장하려면 Google 로그인이 필요해요/.test(n.text)&&n.tag==='p');assert.equal(why.length,1,path);
  const login=body.findIndex(n=>n.classes.includes('taf-google')),link=body.filter(n=>n.tag==='a');
  assert.deepEqual(link.map(n=>[n.attrs.href,n.text]),[['/today','로그인 없이 하려면 오늘 수업']],path);
  assert.ok(![link[0],...link[0].parents].some(p=>p.tag==='details'||'hidden' in p.attrs),'접힌 칸에 숨기지 않는다');
  assert.ok(body.indexOf(why[0])<login&&login<body.indexOf(link[0]),'까닭 → 로그인 단추 → 로그인 없이 하는 길');
  assert.equal(has(page,'data-inside').length,0);
 }
 // 로그인했으면 안내 없이 바로 그 화면이다.
 const inside=await guardAt('/teacher/setup',{signedIn:true});assert.equal(has(inside,'data-inside').length,1);assert.ok(!inside.some(n=>n.text==='선생님 로그인'));
});

test("'오늘 수업'에서 '모둠 폰으로 하기'를 눌러 왔으면 뒤로 가기도 오늘 수업으로 돌아간다",async()=>{
 const back=(page:readonly HtmlNode[])=>page.filter(n=>n.tag==='a'&&n.classes.includes('icon-toolbar-action')).map(n=>n.attrs.href)[0];
 // 어디서 왔는지는 화면에 그려지지 않으므로 링크에 적힌 것을 본다.
 assert.match(read('src/presentation/TodayLesson.tsx'),/to="\/teacher\/setup" state=\{\{from\}\} data-today-room>/);
 // 보던 계획(학년·계획표의 차시)의 주소까지 그대로 돌아간다. '로그인 없이 하려면 오늘 수업'도 같다.
 const tv=(page:readonly HtmlNode[])=>page.find(n=>n.tag==='a'&&n.text==='로그인 없이 하려면 오늘 수업')!.attrs.href;
 for(const from of ['/today','/today?new=1','/today?lesson=2&seed=7']){const page=await guardAt('/teacher/setup',{state:{from}});assert.deepEqual([back(page),tv(page)].map(h=>h!.replaceAll('&amp;','&')),[from,from]);}
 for(const state of [undefined,null,{from:'/hub'},{from:'/todays'},{from:'//example.com/today'},{from:'https://example.com'}]){const page=await guardAt('/teacher/setup',{state});assert.deepEqual([back(page),tv(page)],['/today','/today']);}
});
