// round 178: 머리글 '더보기' 목록과 '한 화면은 이름 하나'. 화면을 줄이면서 뺀 곳들이 여기 모이고, 다시 늘어나지 않게 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
import {createElement,type ComponentType} from 'react';
import {matchPath} from 'react-router-dom';
import ts from 'typescript';
import {appRoutes,homeNodes,isControl,isRedirect,nodesOf,renderPage} from './home-for-test';
import {isStudentRoute,showsMoreLinks} from '../src/application/audience';
import * as audience from '../src/application/audience';
import * as glossary from '../src/domain/glossary';
import * as moreLinks from '../src/domain/moreLinks';
import {SCREEN,screenNameFor} from '../src/domain/glossary';
import {MORE_ANCHORS,MORE_LINKS,MORE_LINK_LIMIT} from '../src/domain/moreLinks';
import {FEATURE_SHORTCUTS} from '../src/domain/featureShortcuts';
import {SIBLING_APPS} from '../src/domain/encyclopedia';
import {routeTitle} from '../src/domain/routeTitles';

const read=(path:string)=>readFileSync(path,'utf8');

// ── 진짜 머리글 파일을 가짜 react·주소 위에서 그리고 눌러 본다 ──
type Fn=(...a:unknown[])=>unknown;
type Drawn={tag:string;props:Record<string,unknown>;kids:(Drawn|string)[]};
const walk=(list:(Drawn|string)[]):Drawn[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
const textIn=(n:Drawn|string):string=>typeof n==='string'?n:n.kids.map(textIn).join('');
const compiled=ts.transpileModule(read('src/presentation/components/HeaderUtilities.tsx'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
/** 주소 하나에서 연 '더보기'. log: 초점·공유·설치가 일어난 차례. */
function moreMenu(path:string,item?:{icon:unknown;label:string;onSelect:()=>void},otherScreens?:boolean){
 const env={path,log:[] as string[],replaced:[] as boolean[]},cells:unknown[]=[];let at=0,effects:Fn[]=[],dirty=false;
 const cell=(init:()=>unknown)=>{const i=at++;if(!(i in cells))cells[i]=init();return i;};
 const react={useId:()=>':h:',useRef:(current:unknown)=>cells[cell(()=>({current:current??{focus:()=>env.log.push('초점')}}))],
  useState:(first:unknown)=>{const i=cell(()=>first);return [cells[i],(v:unknown)=>{if(cells[i]!==v){cells[i]=v;dirty=true;}}];},
  useEffect:(fn:Fn,deps:unknown[])=>{const i=cell(()=>null),old=cells[i] as unknown[]|null;if(!old||deps.some((d,j)=>d!==old[j]))effects.push(fn);cells[i]=deps;}};
 const jsx=(type:unknown,props:Record<string,unknown>)=>({type,props}),url=()=>new URL(env.path,'http://x');
 const parts:Record<string,unknown>={react,'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'f'},
  'react-router-dom':{Link:'a',useLocation:()=>({pathname:url().pathname,search:url().search,hash:url().hash,state:null}),useNavigate:()=>(to:{pathname:string;search:string},how?:{replace?:boolean})=>{env.path=to.pathname+to.search;env.replaced.push(!!how?.replace);dirty=true;}},
  './HeaderPopover':{HeaderPopover:({open,children,...rest}:Record<string,unknown>)=>open?jsx('section',{...rest,children}):null},
  './LinkShareButton':{ShareLinkInput:()=>null,useLinkShare:()=>({reset(){},sharing:false,shareStatus:'',shareLink:()=>env.log.push('공유')})},
  './AppInstallButton':{useAppInstall:()=>({busy:false,installed:false,label:'앱 설치',guide:null,install:()=>env.log.push('설치')})},
  '../../application/audience':audience,'../../domain/moreLinks':moreLinks,'../../domain/glossary':glossary};
 const exports:Record<string,Fn>={},blank=new Proxy({},{get:()=>()=>null});
 vm.runInNewContext(compiled,{exports,require:(name:string)=>parts[name]??blank,URL});
 const expand=(n:unknown):(Drawn|string)[]=>{
  if(n===null||n===undefined||typeof n==='boolean')return [];if(typeof n!=='object')return [String(n)];if(Array.isArray(n))return n.flatMap(expand);
  const {type,props}=n as {type:unknown;props:Record<string,unknown>};
  return typeof type==='function'?expand((type as Fn)(props)):[{tag:String(type),props,kids:expand(props.children)}];
 };
 const draw=()=>{let all:Drawn[]=[];for(let n=0;!n||dirty;n++){assert.ok(n<9,'끝없이 다시 그린다');dirty=false;at=0;effects=[];all=walk(expand(jsx(exports.HeaderMoreMenu,{item,otherScreens})));for(const e of effects)e();}return all;};
 const show=()=>{const all=draw(),panel=all.find(n=>n.tag==='section');return {trigger:all.find(n=>String(n.props.className).includes('more-trigger'))!,panel,links:panel?walk(panel.kids).filter(n=>n.tag==='a'):[],buttons:panel?walk(panel.kids).filter(n=>n.tag==='button'):[]};};
 return {env,show,studio:(origin:string|null)=>exports.setHeaderCheckLinkBase(origin),/** 막힌 이동(preventDefault)이면 true. */press:(n:Drawn)=>{let stopped=false;(n.props.onClick as Fn)({preventDefault(){stopped=true;}});return stopped;},close:()=>(show().panel!.props.onClose as Fn)()};
}

test('목록은 13개를 넘지 않고, 화면마다 한 번씩만, 용어 사전의 이름 그대로 적는다',()=>{
 assert.equal(MORE_LINK_LIMIT,13);assert.ok(MORE_LINKS.length<=MORE_LINK_LIMIT,`더보기가 ${MORE_LINKS.length}개예요. 하나를 넣으려면 먼저 하나를 빼 주세요.`);
 for(const key of ['to','label'] as const)assert.equal(new Set(MORE_LINKS.map(l=>l[key])).size,MORE_LINKS.length,key);
 const routes=appRoutes();
 for(const {to,label} of MORE_LINKS){
  assert.equal(screenNameFor(to),label,to);
  const route=routes.find(r=>r.path!=='*'&&matchPath(r.path,to));assert.ok(route,`${to}: 없는 화면`);assert.ok(!isRedirect(route),`${to}: 다른 곳으로 넘기는 주소`);
 }
 // 제 단추가 따로 있는 화면은 넣지 않는다(같은 곳을 두 군데서 고르게 하지 않는다).
 for(const to of ['/','/today','/hub','/tools','/manual','/lobby','/teacher','/teacher/setup'])assert.ok(!MORE_LINKS.some(l=>l.to===to),to);
});

test('누르면 화면 이름이 한 줄씩 나오고, 그 아래에 링크 공유와 앱 설치만 있다(그림·설명 없음)',()=>{
 const menu=moreMenu('/today');assert.equal(menu.show().panel,undefined,'저절로 열리지 않는다');
 menu.press(menu.show().trigger);const {trigger,panel,links,buttons}=menu.show();
 assert.equal(trigger.props['aria-expanded'],true);assert.equal(trigger.props['aria-controls'],panel!.props.id);
 assert.deepEqual(links.map(n=>[n.props.to,textIn(n)]),MORE_LINKS.map(l=>[l.to,l.label]));
 for(const n of links)assert.deepEqual(n.kids,[textIn(n)],'이름만 적는다');
 assert.deepEqual(buttons.map(textIn),['링크 공유','앱 설치']);
 assert.equal(textIn(panel!),MORE_LINKS.map(l=>l.label).join('')+'링크 공유앱 설치','이름 말고 다른 글은 없다');
 const nodes=walk(panel!.kids);assert.ok(nodes.indexOf(links.at(-1)!)<nodes.indexOf(buttons[0]),'화면 이름이 먼저');
});

test('지금 화면은 알려 주고, 고르면 목록이 닫힌다. 다시 열면 처음 모습 그대로다',()=>{
 for(const [path,here] of [['/class-progress?tab=map','/class-progress'],['/print/','/print'],['/sports','/sports'],['/today',''],['/manual','']] as const){
  const menu=moreMenu(path);menu.press(menu.show().trigger);
  assert.deepEqual(menu.show().links.filter(n=>n.props['aria-current']==='page').map(n=>n.props.to),here?[here]:[],path);
 }
 const menu=moreMenu('/today');menu.press(menu.show().trigger);const week=menu.show().links.find(n=>n.props.to==='/week')!;
 assert.equal(menu.press(week),false,'화면이 그대로 넘어간다');
 // 새 화면이 뜨지 않는 경우(지금 화면)에도 초점이 갈 곳을 잃지 않게 '더보기'로 옮겨 둔다.
 assert.deepEqual(menu.env.log,['초점']);assert.equal(menu.show().panel,undefined);
 menu.press(menu.show().trigger);assert.equal(menu.show().links.length,MORE_LINKS.length);
 menu.press(menu.show().trigger);assert.equal(menu.show().panel,undefined,'단추를 한 번 더 누르면 닫힌다');
});

test('그 화면에만 있는 항목(처음 화면의 앱 주소 QR)은 맨 위에 있고, 누르면 목록을 닫고 연다',()=>{
 const log:string[]=[],menu=moreMenu('/',{icon:null,label:'앱 주소 QR',onSelect:()=>log.push('QR')});
 assert.equal(menu.show().trigger.props['aria-label'],'더보기 (앱 주소 QR · 다른 화면 · 링크 공유 · 앱 설치)');
 menu.press(menu.show().trigger);const {buttons}=menu.show();assert.deepEqual(buttons.map(textIn),['앱 주소 QR','링크 공유','앱 설치']);
 menu.press(buttons[0]);assert.deepEqual(log,['QR']);assert.deepEqual(menu.env.log,['초점'],'QR 창을 닫으면 초점이 더보기로 돌아온다');assert.equal(menu.show().panel,undefined);
});

test('학생이 보는 화면과 경기 중에 띄우는 화면에는 다른 화면 이름이 없다',()=>{
 const PUPIL=['/lobby','/join','/join?room=a','/mobile/a/b','/mobile/a/b?tab=rank','/play/zigzag?guided=1','/play/zigzag?room=a&group=b','/records?returnTo=/mobile/a/b'];
 for(const path of PUPIL){const [at,q]=path.split('?');assert.ok(isStudentRoute(at,q?`?${q}`:''),path);}
 for(const path of [...PUPIL,'/solo','/solo/today','/solo/play/zigzag','/records','/kiosk','/play/sig-move-bingo','/board','/board/a','/remote/a','/fun-remote','/hub/screen/zigzag','/teacher/room/a','/sports/soccer','/sports/soccer/deep']){
  const [at,q]=path.split('?');assert.equal(showsMoreLinks(at,q?`?${q}`:''),false,path);
  const menu=moreMenu(path);assert.equal(menu.show().trigger.props['aria-label'],'더보기 (링크 공유 · 앱 설치)',path);
  menu.press(menu.show().trigger);assert.deepEqual(menu.show().links,[],path);assert.deepEqual(menu.show().buttons.map(textIn),['링크 공유','앱 설치'],path);
 }
 for(const path of ['/','/today','/hub','/games','/hub/low','/tools','/manual','/guide','/teacher/setup','/teacher/manage',...MORE_LINKS.map(l=>l.to)])assert.equal(showsMoreLinks(path),true,path);
});

test('공용 화면 수업: 놀이를 고를 때와 끝난 뒤에만 다른 화면 이름이 있고, 진행하는 동안에는 링크 공유와 앱 설치만 있다',()=>{
 assert.match(read('src/presentation/SharedScreenLesson.tsx'),/<FlowShell utilities moreLinks=\{phase==='intro'\|\|phase==='finished'\}>/);
 const menu=moreMenu('/together',undefined,false);assert.equal(menu.show().trigger.props['aria-label'],'더보기 (링크 공유 · 앱 설치)');
 menu.press(menu.show().trigger);assert.deepEqual(menu.show().links,[]);assert.deepEqual(menu.show().buttons.map(textIn),['링크 공유','앱 설치']);
 // 목록을 거슬러 올라갈 때 고른 줄이 붙박이 제목 줄에 가려지지 않는다.
 assert.match(read('src/presentation/components/HeaderUtilities.css'),/\.header-more-popover\{scroll-padding-top:68px\}/);
});

test('학생 화면의 머리글에는 더보기 단추부터 없다',async()=>{
 const {HeaderToolbar}=await import('../src/presentation/components/HeaderToolbar');
 const bar=async(path:string,studentMode?:boolean)=>nodesOf(await renderPage(createElement(HeaderToolbar,{studentMode,children:null}),path)).filter(n=>n.classes.includes('more-trigger')).length;
 assert.equal(await bar('/lobby'),0);assert.equal(await bar('/mobile/a/b'),0);assert.equal(await bar('/hub',true),0);assert.equal(await bar('/hub'),1);
 // 가짜로 그린 위의 검사와 진짜 화면이 어긋나지 않는지: 처음 화면의 진짜 머리글.
 assert.deepEqual((await homeNodes()).filter(n=>isControl(n)&&n.classes.includes('more-trigger')).map(n=>n.attrs['aria-label']),['더보기 (앱 주소 QR · 다른 화면 · 링크 공유 · 앱 설치)']);
});

test("활동 찾기 아래 '더 찾기'의 예전 자리표로 들어오면 목록이 열리고, 닫으면 자리표를 지워 다시 열리지 않는다",()=>{
 assert.deepEqual([...MORE_ANCHORS].sort(),['encyclopedia-title','featured-play-title','hub-tools-title','library-title']);
 for(const at of ['/hub','/games'])for(const id of MORE_ANCHORS){
  const menu=moreMenu(`${at}?q=1#${id}`);assert.equal(menu.show().links.length,MORE_LINKS.length,id);
  menu.close();assert.equal(menu.show().panel,undefined,id);assert.equal(menu.env.path,`${at}?q=1`);assert.deepEqual(menu.env.replaced,[true],'뒤로 가기 목록에 한 칸을 더하지 않는다');
 }
 for(const path of ['/hub','/hub#main-content','/today#library-title','/hub?view=all'])assert.equal(moreMenu(path).show().panel,undefined,path);
});

test('수업 준비실에서는 학생 앱 주소로 가고, 지금 화면(수업 준비실)을 누르면 닫히기만 한다',()=>{
 const menu=moreMenu('/');menu.studio('https://app.example/');menu.press(menu.show().trigger);
 const {links}=menu.show();assert.deepEqual(links.map(n=>n.props.href),MORE_LINKS.map(l=>`https://app.example${l.to}`));
 for(const n of links){assert.equal(n.props.target,undefined,'같은 탭에서 연다');assert.equal(n.props.to,undefined);}
 assert.deepEqual(links.filter(n=>n.props['aria-current']==='page').map(textIn),[SCREEN.teacherAi]);
 assert.equal(menu.press(links.find(n=>textIn(n)===SCREEN.teacherAi)!),true,'쓰던 것을 두고 나가지 않는다');assert.equal(menu.show().panel,undefined);
 menu.press(menu.show().trigger);assert.equal(menu.press(menu.show().links[0]),false);
 assert.match(read('teacher-studio/main.tsx'),/setHeaderCheckLinkBase\(APP_ORIGIN\)/);
});

test('이름은 손가락으로 누를 수 있는 크기이고, 글씨 크게에서는 함께 커진다',()=>{
 const css=read('src/presentation/components/HeaderUtilities.css'),row=css.match(/^\.header-more-links a\{([^}]*)\}/m)![1];
 assert.match(row,/min-height:44px/);assert.match(row,/font-size:calc\(var\(--ui-text-2,16px\)\*var\(--play-zoom,1\)\)/);
 assert.doesNotMatch(css.match(/\/\* 더보기\(다른 화면 이름[^]*?\/\* 선생님 로그인 표시/)![0].replace(/var\([^)]*\)/g,''),/#[0-9a-f]{3,8}\b/i,'색은 이름으로만');
});

// ── 한 화면은 이름 하나 ──

test('여러 곳에 적힌 화면 이름은 용어 사전의 이름과 같다: 탭 제목·기능 찾기·다른 앱 목록',()=>{
 for(const {to,label} of MORE_LINKS)if(to!=='/teacher-ai')assert.equal(routeTitle(to),`${label} · 땀방울 원정대`,to);
 // 기능 찾기에는 화면 안의 한 기능(그 화면 주소를 쓰는 '비 오는 날' 등)도 있어, 화면마다 제 이름으로 된 줄이 하나씩 있는지만 본다.
 for(const {to,label} of MORE_LINKS.filter(l=>l.to!=='/checks'))assert.equal(FEATURE_SHORTCUTS.filter(s=>s.to===to&&s.title===label).length,1,to);
 for(const to of ['/today','/tools','/manual','/lobby','/solo','/records'])assert.equal(FEATURE_SHORTCUTS.filter(s=>s.to===to&&s.title===screenNameFor(to)).length,1,to);
 for(const {inApp} of SIBLING_APPS)if(inApp&&screenNameFor(inApp.to))assert.equal(inApp.label,screenNameFor(inApp.to),inApp.to);
 assert.equal(screenNameFor('/teacher'),SCREEN.teacher);assert.equal(screenNameFor('/teacher/setup?game=zigzag'),SCREEN.teacher);
});

test("'더보기'에서 고른 이름이 들어간 화면 맨 위에 그대로 보인다(잘못 눌렀는지 헷갈리지 않게)",async()=>{
 const PAGES:Record<string,()=>Promise<ComponentType>>={
  '/class-progress':async()=>(await import('../src/presentation/ClassProgressPage')).ClassProgressPage,'/journey':async()=>(await import('../src/presentation/ClassJourney')).ClassJourney,
  '/week':async()=>(await import('../src/presentation/WeekPlanPage')).WeekPlanPage,'/teacher-ai':async()=>(await import('../src/presentation/TeacherStudioEntry')).TeacherStudioEntry,
  '/lessons':async()=>(await import('../src/presentation/LessonRecipes')).LessonRecipes,'/sports':async()=>(await import('../src/presentation/SportsClassroom')).SportsClassroom,
  '/safety':async()=>(await import('../src/presentation/SafetyClassroom')).SafetyClassroom,'/hub/low':async()=>(await import('../src/presentation/LowPlayground')).LowPlayground,
  '/together':async()=>(await import('../src/presentation/SharedScreenLesson')).SharedScreenLesson,'/print':async()=>(await import('../src/presentation/PrintCards')).PrintCards,
  '/more':async()=>(await import('../src/presentation/MoreApps')).MoreApps,
 };
 for(const {to,label} of MORE_LINKS.filter(l=>l.to in PAGES)){
  const nodes=nodesOf(await renderPage(createElement(await PAGES[to]()),to)),title=nodes.findIndex(n=>n.tag==='h1');
  assert.ok(title>=0,`${to}: 제목`);assert.ok(nodes.slice(0,title+1).some(n=>/^(h1|p|strong)$/.test(n.tag)&&n.text.includes(label)),`${to}: '${label}'이 제목이나 제목 바로 위에 없어요`);
 }
 // 수업 전 확인은 안쪽 화면을 나중에 받으므로, 먼저 나오는 고르는 줄의 이름을 본다.
 const {ChecksPage}=await import('../src/presentation/ChecksPage');
 assert.equal(nodesOf(await renderPage(createElement(ChecksPage),'/checks?tab=sound')).find(n=>n.classes.includes('checks-tabs-title'))?.text,SCREEN.checks);
});

/** 화면에 보이는 글(글 조각·따옴표 안)만 모은다. 주석과 이름표가 아닌 코드는 보지 않는다. */
const shownText=(file:string)=>{
 const out:string[]=[],source=ts.createSourceFile(file,read(file),ts.ScriptTarget.ES2022,true,file.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 const visit=(n:ts.Node)=>{if(ts.isImportDeclaration(n))return;if(ts.isStringLiteralLike(n)||ts.isJsxText(n)||n.kind===ts.SyntaxKind.TemplateHead||n.kind===ts.SyntaxKind.TemplateMiddle||n.kind===ts.SyntaxKind.TemplateTail)out.push((n as ts.StringLiteralLike).text);n.forEachChild(visit);};
 visit(source);return out;
};
/** 다른 이름으로 부르던 화면들. 왼쪽 낱말이 화면 글에 다시 나오면 오른쪽 이름으로 바꾼다. */
const OLD:readonly (readonly [RegExp,string])[]=[
 [/활동 허브|허브 메뉴|보관함 화면|오늘 할 활동 찾기/,SCREEN.hub],[/사용 설명서/,SCREEN.manual],[/우리 반 원정 지도/,SCREEN.journey],[/우리 반 반응/,SCREEN.records],
 [/인쇄물 모음/,SCREEN.print],[/모둠 기기 수업|학생 기기 수업|휴대폰 연결 수업|새 수업 준비/,SCREEN.teacher],[/학생 참여하기|학생 입장 발표/,SCREEN.join],[/모둠별 입장 비밀번호|입장 코드|핀 번호|PIN 번호/,'모둠 비밀번호(선생님 여덟 자리는 수업 PIN)'],
 [/내 활동 기록/,SCREEN.myRecords],[/체육관 준비 점검/,SCREEN.checks],
];
test('예전 이름은 화면 글에 남지 않는다(찾기에서 치는 말로만 남긴다)',()=>{
 const files=['src','teacher-studio'].flatMap(root=>(readdirSync(root,{recursive:true}) as string[]).map(f=>`${root}/${f.replaceAll('\\','/')}`)).filter(f=>/\.tsx?$/.test(f));
 assert.ok(files.length>200);
 const left:string[]=[];
 for(const file of files)for(const text of shownText(file))for(const [old,now] of OLD)if(old.test(text)&&!(file==='src/domain/featureShortcuts.ts'&&!FEATURE_SHORTCUTS.some(s=>old.test(s.title+s.summary))))left.push(`${file}: '${text.trim().slice(0,60)}' → ${now}`);
 assert.deepEqual(left,[]);
});

test('화면에서 단추를 뺀 즐겨찾기·배지·특별 활동으로 가는 길이 쉬는 시간·다른 앱에 남아 있다',async()=>{
 const {MoreApps}=await import('../src/presentation/MoreApps'),links=nodesOf(await renderPage(createElement(MoreApps),'/more')).filter(n=>'data-extras' in n.attrs);
 assert.deepEqual(links.map(n=>[n.tag,n.attrs.href]),[['a','/hub/extras']]);
});
