import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {activitySearch} from '../src/domain/activitySearch';
import {CLASS_TOOLS} from '../src/domain/classTools';
import {FEATURE_SHORTCUTS,SCOREBOARD_SAMPLE,matchShortcuts} from '../src/domain/featureShortcuts';
import {PRINT_GROUPS,PRINT_ITEMS,RECORD_SHEETS,recordSheet} from '../src/domain/printCatalog';
import {PRINT_FOR_ACTIVITY,PRINT_SET_IDS,printSet} from '../src/domain/printSets';
import {SAFETY_LESSON_IDS} from '../src/domain/safetyLessons';

// 머리글의 '앱 설치' 단추가 그릴 때 읽는 브라우저 기능이다. Node에는 없어 '아니요'라고 답하게 둔다.
(globalThis as {matchMedia?:unknown}).matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});

const read=(p:string)=>readFileSync(p,'utf8');
const APP=read('src/App.tsx');
const ROUTES=[...APP.matchAll(/<Route path="([^"]+)" element=\{(.*)/g)].filter(m=>m[1]!=='*').map(m=>({path:m[1],element:m[2],re:new RegExp(`^${m[1].replace(/:[^/]+/g,'[^/]+')}$`)}));
const routeOf=(to:string)=>ROUTES.find(r=>r.re.test(to.split(/[?#]/)[0]));
const isGame=(id:string)=>AVAILABLE_GAMES.some(g=>g.type===id);
const page=async(path:string)=>{const [{PrintCards},{BackgroundMusicProvider}]=await Promise.all([import('../src/presentation/PrintCards'),import('../src/application/BackgroundMusicContext')]);return renderHtml(createElement(BackgroundMusicProvider,null,createElement(PrintCards)),path);};
const hub=async(q:string,solo=false)=>{const {ActivityPicker}=await import('../src/presentation/ActivityLibrary');return renderHtml(createElement(ActivityPicker,{solo}),`/hub?q=${encodeURIComponent(q)}`);};
/** 활동 고르기 검색칸과 같은 방법: 찾은 활동이 있으면 똑같은 말만 맞춘다. */
const found=(q:string)=>matchShortcuts(q,4,AVAILABLE_GAMES.some(activitySearch(q))).map(s=>s.id);
/** 주소가 정말 있는 화면이고, 화면 안의 갈래·자리표·묶음까지 있는지 본다. */
function assertOpens(to:string,label:string){
 const route=routeOf(to);assert.ok(route,`${label}: ${to}`);
 assert.doesNotMatch(route.element,/^<(Navigate|MovedTo)/,`${label}: 다른 주소로 넘기는 예전 주소`);
 const url=new URL(to,'https://a.test'),get=(k:string)=>url.searchParams.get(k);
 const game=url.pathname.match(/^\/(?:hub\/screen|play)\/(.+)$/)?.[1];if(game)assert.ok(isGame(game),`${label}: ${game}`);
 if(url.pathname==='/tools'&&get('tool'))assert.ok(CLASS_TOOLS.some(t=>t.id===get('tool')),label);
 if(url.pathname==='/print'&&get('set'))assert.ok(printSet(get('set'))||recordSheet(get('set')),label);
 if(url.pathname==='/checks'&&get('tab'))assert.match(read('src/presentation/ChecksPage.tsx'),new RegExp(`id: '${get('tab')}'`),label);
 if(url.pathname==='/manual'&&get('tab'))assert.match(read('src/presentation/Manual.tsx'),new RegExp(`=== '${get('tab')}'`),label);
 if(url.pathname==='/class-progress'&&get('tab'))assert.match(read('src/presentation/ClassProgressPage.tsx'),new RegExp(`'${get('tab')}'`),label);
 if(url.hash==='#teacher-voice-title'){assert.match(read('src/presentation/components/TeacherVoiceRecorder.tsx'),/id="teacher-voice-title"/);assert.match(read('src/presentation/SoundCheckPage.tsx'),/hash==='#teacher-voice-title'/);}
 if(url.pathname==='/manual'&&get('tab')==='lesson')assert.match(read('src/presentation/Manual.tsx'),/get\('tab'\) === 'lesson'\) requestAnimationFrame\(\(\) => document\.querySelector\('\.manual-tabs'\)/,'지도안 생성기가 바로 보이게 내려간다');
 if(url.hash&&url.hash!=='#teacher-voice-title')assert.match(read('src/presentation/Manual.tsx'),new RegExp(`\\['${url.hash.replace('#manual-','')}'`),label);
}

test('바로가기는 모두 앱에 있는 화면으로 간다',()=>{
 assert.ok(ROUTES.length>50);
 for(const s of FEATURE_SHORTCUTS)assertOpens(s.to,s.id);
 assert.equal(AVAILABLE_GAMES.find(g=>g.type===SCOREBOARD_SAMPLE.id)?.name,SCOREBOARD_SAMPLE.name,'점수판 안내에 적은 활동 이름');
 assert.ok(FEATURE_SHORTCUTS.find(s=>s.id==='scoreboard')!.summary.includes('📺 수업 화면으로 띄우기')&&read('src/presentation/ActivityLibrary.tsx').includes('📺 수업 화면으로 띄우기'));
});

test('로그인이나 코드가 있어야 하는 화면은 검색 결과에 그렇게 적는다',()=>{
 const asks=FEATURE_SHORTCUTS.filter(s=>/TeacherAuthGuard|hasSupabase/.test(routeOf(s.to)!.element)||['/teacher','/teacher-ai'].includes(s.to));
 assert.ok(asks.length>=6,asks.map(s=>s.id).join());
 for(const s of asks)assert.match(s.summary,/로그인이 필요해요|코드가 있어야|수업방을 먼저 열어야/,s.id);
 assert.ok(!FEATURE_SHORTCUTS.some(s=>/^\/(admin|teacher\/)/.test(s.to)),'관리 화면은 검색에 내놓지 않는다');
});

test('선생님이 부르는 이름으로 찾으면 그 기능이 맨 앞에 나온다',()=>{
 const WANT:Record<string,string>={
  scoreboard:'점수판 스코어보드 득점판','lesson-plan':'지도안 수업지도안 수업안 과정안',print:'인쇄 프린트 출력 카드 표식 번호판',favorites:'즐겨찾기 즐찾 북마크',
  voice:'녹음 목소리','fun-remote':'리모컨 리모콘',room:'수업방 큐알 로그인',join:'입장 비밀번호','class-progress':'학급 우리반 통계',journey:'지도 학급지도','display-check':'티비 TV 전자칠판 글씨 화면',
  'sound-check':'소리 스피커 볼륨',manual:'설명서 매뉴얼',guide:'사용법 도움말',week:'차시 여러차시',low:'저학년',records:'최근','paps-record':'기록지',tools:'도구',safety:'안전',report:'생기부 생활기록부','tool-race':'스톱워치','tool-groups':'모둠',
 };
 for(const [id,words] of Object.entries(WANT))for(const w of words.split(' '))assert.equal(found(w)[0],id,w);
 for(const [q,id] of [['소리가 안 나와요','sound-check'],['처음 안내','guide'],['우리 반 점수판 띄우기','scoreboard'],['반 기록 보기','class-progress'],['학생 입장 QR','join'],['원정 지도','journey'],['오늘 수업','today']])assert.equal(found(q)[0],id,q);
});

test('순서는 똑같은 말, 검색어로 시작하는 말, 낱말이 든 말, 검색어 안의 말 차례이고 넷까지만 나온다',()=>{
 const ids=(q:string)=>matchShortcuts(q).map(s=>s.id);
 assert.deepEqual(ids('점수판'),['scoreboard','board','sports'],"똑같은 말 '점수판' → 낱말이 든 'TV 점수판'·'종목별 점수판'");
 assert.deepEqual(ids('도장'),['low-stamps','journey'],"'도장' → '도장 지도'");
 assert.deepEqual(ids('지도'),['journey','lesson-plan'],"'지도' → '지도안'");
 assert.equal(ids('차시')[0],'week','종목 연속 차시가 여럿이어도 여러 차시 계획이 잘리지 않는다');
 assert.deepEqual(ids('지도안 인쇄'),['lesson-plan','print'],'검색어 안에 든 말은 긴 말이 먼저');
 for(const q of ['수업','시간','순서','ㅋ','모둠'])assert.ok(ids(q).length<=4,q);
 // 바로가기마다 맨 앞에 적은 이름으로 찾으면 그 바로가기가 첫 번째다. 이름이 서로 겹치면 여기서 걸린다.
 for(const s of FEATURE_SHORTCUTS)assert.equal(ids(s.keywords[0])[0],s.id,`${s.id} ${s.keywords[0]}`);
 for(const s of FEATURE_SHORTCUTS)for(const k of s.exact??[])assert.ok(matchShortcuts(k,99).includes(s),`${s.id} ${k}`);
});

test('활동을 찾는 말에는 바로가기가 끼어들지 않는다',()=>{
 // 활동 이름을 그대로 치면 활동만 나온다.
 for(const g of AVAILABLE_GAMES)assert.deepEqual(found(g.name),[],g.name);
 for(const q of '공 스트레칭 피구 걷기 던지기 균형 협동 체육관 운동장 강당 교실 풍선 콩주머니 훌라후프 콘 모양 바닥 숫자 하기 함께 다른 쉬는 만들기 체육 놀이 혼자 5분 3학년 동물 신호'.split(' '))assert.deepEqual(found(q),[],q);
 // 낱말 가운데에 우연히 든 글자, 뜻이 다른 말
 const all=(q:string)=>matchShortcuts(q,99).map(s=>s.id);
 for(const [q,id] of [['태권도장','low-stamps'],['비밀지도','journey'],['비밀지도','lesson-plan'],['명함카드','print'],['종소리','sound-check'],['소리치기','sound-check'],['카드놀이','print'],['안전거리','safety'],['화면조정','display-check'],['최근접','records'],['찜질','favorites']])assert.ok(!all(q).includes(id),`${q} ${id}`);
 // 찾은 활동이 있으면 똑같은 말만 맞춘다는 규칙을 검색 화면이 쓴다.
 assert.deepEqual(matchShortcuts('숫자',4,true),[]);assert.ok(matchShortcuts('숫자').length>0);
 assert.match(read('src/presentation/ActivityLibrary.tsx'),/matchShortcuts\(query,4,games\.length>0\)/);
});

test('활동 고르기 화면: 기능을 찾으면 바로가기를, 아무것도 없으면 기능 이름으로도 찾을 수 있다고 알려 준다',async()=>{
 const score=await hub('점수판');
 assert.match(score,/data-shortcut="scoreboard"/);assert.match(textOf(score),/검색칸 아래 바로가기에서 열 수 있어요/);assert.doesNotMatch(score,/data-feature-hint/);
 assert.match(await hub('가나다라'),/data-feature-hint/);
 assert.doesNotMatch(await hub('풍선'),/data-feature-hint|data-search-shortcuts/);
 assert.doesNotMatch(await hub('점수판',true),/data-shortcut|data-feature-hint/,'혼자 하기에는 선생님 기능을 보이지 않는다');
});

test('인쇄물 모음에는 표식·안전 카드·기록 종이 묶음이 모두 있고, 쓰는 활동도 빠짐없이 이어진다',async()=>{
 const ids=PRINT_ITEMS.map(i=>i.id),html=await page('/print');
 assert.equal(new Set(ids).size,ids.length);assert.equal(new Set(PRINT_GROUPS.map(g=>g.id)).size,PRINT_GROUPS.length);
 for(const id of [...PRINT_SET_IDS,...SAFETY_LESSON_IDS,...RECORD_SHEETS.map(s=>s.id)]){assert.ok(PRINT_ITEMS.some(i=>i.to===`/print?set=${id}`),id);assert.match(html,new RegExp(`href="/print\\?set=${id}"`),id);}
 for(const to of ['/print/signature-cards','/hub/low/home','/hub/low/board','/safety/pool','/sports','/manual?tab=lesson'])assert.ok(PRINT_ITEMS.some(i=>i.to===to),to);
 for(const item of PRINT_ITEMS){assertOpens(item.to,item.id);assert.match(html,new RegExp(`data-print-item="${item.id}"`));if(!item.set)assert.ok(item.title&&item.use,item.id);}
 for(const [activity,set] of Object.entries(PRINT_FOR_ACTIVITY)){assert.ok(PRINT_ITEMS.find(i=>i.id===set)!.activities.some(a=>a.id===activity),activity);assert.match(html,new RegExp(`href="/play/${activity}"`),activity);}
 assert.match(html,/<h1>인쇄물 모음<\/h1>/);assert.match(textOf(html),/Google 로그인이 필요해요/);
});

test('인쇄 단추가 있는 화면은 모두 인쇄물 모음에서 찾을 수 있다',()=>{
 // 인쇄 단추를 새로 만들면 여기와 printCatalog에 함께 적는다.
 const WHERE:Record<string,string>={
  'PrintCards.tsx':'numbers9','SignatureCardsPrint.tsx':'signature','LowHomeCards.tsx':'low-home','PoolPrepPage.tsx':'pool','ClassScreenPage.tsx':'screen-rules','ClassTools.tsx':'rope','WeekPlanPage.tsx':'week','LessonRecipes.tsx':'lessons','SharedScreenLesson.tsx':'together',
  'components/LessonPlanGeneratorV2.tsx':'lesson-plan','components/TermSummaryTab.tsx':'term','components/StationCircuitMode.tsx':'station',
  'AdminControlPanel.tsx':'room','components/ClassReportModal.tsx':'room','components/admin/QRCodePanel.tsx':'room','flagship/FlagshipControl.tsx':'room','flagship/WorkshopPanels.tsx':'room',
 };
 const files=(readdirSync('src/presentation',{recursive:true}) as string[]).filter(f=>f.endsWith('.tsx')&&read(`src/presentation/${f}`).includes('window.print()'));
 assert.ok(files.length>=15);
 for(const f of files){const id=WHERE[f.replaceAll('\\','/')];assert.ok(id,`${f}: 인쇄물 모음에 없음`);assert.ok(PRINT_ITEMS.some(i=>i.id===id),id);}
});

test('체력 측정 기록 종이: 이름 없이 1~30번, 두 번 재는 종목은 두 칸, A4 세로 한 장',async()=>{
 const sheet=recordSheet('paps-record')!,html=await page('/print?set=paps-record'),text=textOf(html);
 assert.deepEqual(sheet.columns.map(c=>`${c.label.replace('\n',' ')}/${c.unit??''}/${c.tries??1}`),['왕복 오래달리기/회/1','앉아윗몸 앞으로굽히기/cm/2','제자리 멀리뛰기/cm/2','악력 왼손/kg/2','악력 오른손/kg/2','윗몸 말아올리기/회/1','메모//1']);
 assert.equal(html.match(/<th scope="row">/g)!.length,30);assert.equal(html.match(/<td/g)!.length,30*11);
 assert.match(text,/이름 대신 번호만 써요\. 다 쓴 종이는 선생님이 보관해요\./);
 for(const s of RECORD_SHEETS){assert.ok(!s.columns.some(c=>/이름|별명|성명/.test(c.label)),s.id);assert.ok(11+s.columns.reduce((a,c)=>a+c.width,0)<=190,`${s.id} 종이 너비`);}
 assert.match(html,/인쇄하기/);assert.doesNotMatch(html,/data-print-group/);
 assert.match(await page('/print?set=numbers4'),/data-size="big" data-rows="2"/);
 assert.match(await page('/print?set=nope'),/data-print-group="marks"/,'모르는 묶음이면 모음을 보여 준다');
});

test('인쇄물 화면을 들렀다가 다른 화면을 인쇄해도 빈 종이가 나오지 않는다',()=>{
 const css=read('src/presentation/PrintCards.css');
 assert.doesNotMatch(css,/body[^{]*\{visibility:hidden\}/,'이 스타일은 다른 화면으로 가도 남는다');
 assert.match(css,/@page\{size:A4;margin:10mm\}/);
 assert.match(read('src/presentation/SimpleFlow.css'),/@media print\{\.flow \.flow-wrap>header,\.flow \.flow-wrap>footer\{display:none!important\}\}/);
 assert.match(read('src/presentation/SimpleFlow.css'),/@media print\{html\[data-text-scale\] main\{zoom:1!important\}\}/,'글씨 크게를 켜 둬도 종이 크기는 그대로다');
 assert.match(read('src/presentation/SimpleFlow.css'),/html:has\(\.print-sheet,[^)]+\)\{color-scheme:light!important;background:white!important\}/,'어두운 화면에서도 흰 종이다');
 assert.match(read('src/presentation/PoolPrepPage.css'),/body\.pool-printing \.pool-prep>:not\(\.pool-print\)\{display:none\}/);
 assert.match(read('src/presentation/ClassTools.css'),/body\.rope-printing \[data-tool-panel="rope-relay"\]>:not\(\.rope-print\)\{display:none\}/);
});

test('인쇄물 모음은 수업 도구와 이용 안내에서도 열린다',()=>{
 assert.match(read('src/presentation/ClassTools.tsx'),/<Link to="\/print"><strong>🖨 인쇄물 모음<\/strong>/);
 assert.match(read('src/presentation/Manual.tsx'),/<Link className="manual-print-link" to="\/print">/);
});

test('수업 화면에도 그 활동에 쓰는 표식·카드 인쇄 링크가 있다',()=>{
 const screen=readFileSync('src/presentation/ClassScreenPage.tsx','utf8');
 assert.match(screen,/const sheet=printHref\(game\.type\)/);
 assert.match(screen,/\{sheet&&<Link className="secondary" to=\{sheet\} data-print-set>/);
});
