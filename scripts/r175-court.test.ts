import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import {NARROW_SCREEN,screenOrder} from '../src/domain/classScreen';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {DESK_QUEST_IDS,deskCue,isDeskQuest} from '../src/domain/deskBallQuests';
import {makeQuestRound,questDuration,questResult,QUEST_IDS,QUEST_META,type QuestSettings} from '../src/domain/movementQuests';
import {parseQuestResume} from '../src/application/playResumeQuest';
import {SPOKEN_MAX} from '../src/domain/expeditionSpeech';
import {QUICK_SITUATIONS} from '../src/domain/quickSituations';
import {questSay} from '../src/domain/expeditionQuestSpeech';
import {activityMoveFigure} from '../src/domain/moveFigures';
import {layoutFor} from '../src/domain/layoutDiagrams';
import {activityFit,FIT_SPACES,type FitSpace} from '../src/domain/activityFit';
import {mainCandidates,mainFits,mainOf,mainOrder,ROUND_IDEA_FREE,roundIdea,type TodayMain} from '../src/domain/todayMains';
import {advanceRun,buildTodayPlan,currentStage,isStageGame,mainPath,otherMains,parsePlannedLesson,planGear,plannedLessonPath,parseTodaySettings,rainCandidates,startRun,swapMainKind,swapToSpace,type TodayGrade} from '../src/domain/todayLesson';
import {buildWeekPlan,pinnedPlan,pinWeek,parsePinnedWeek,weekRows} from '../src/domain/weekPlan';
import {EMPTY_PROGRESS} from '../src/domain/classProgress';
import {generateLessonPlan} from '../src/domain/lessonPlan';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {matchesActivitySearch} from '../src/domain/activitySearch';
import {CORE_ACTIVITY_IDS} from '../src/domain/activityShelves';
import {FEATURED_GAME_IDS} from '../src/domain/featuredGames';
import {GEAR_IDS,gearNeeds,parseGear,playableWith} from '../src/domain/ownedGear';
import {fitsSituation} from '../src/domain/quickPicks';

const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const [ROOM,GYM,FIELD]=FIT_SPACES;
const GRADES:readonly TodayGrade[]=['3~4학년군','5~6학년군'];
const game=(id:string)=>AVAILABLE_GAMES.find(g=>g.type===id)!;
const TOOLS:readonly TodayMain[]=AVAILABLE_GAMES.flatMap(g=>{const m=mainOf(g.type);return m?.kind==='tool'?[m]:[];});

/* ── 휴대폰 수업 화면 ── */
test('좁은 화면은 시계·시작(점수판이 있으면 점수까지) → 규칙 차례이고, 넓은 화면은 규칙이 왼쪽에 먼저 온다',()=>{
 // 기록은 시계 칸에서 저절로 남고 다른 단추는 '더보기'에 접혀, 따로 놓는 조각은 둘뿐이다.
 assert.deepEqual(screenOrder(true),['side','rules']);
 assert.deepEqual(screenOrder(false),['rules','side']);
 const css=read('src/presentation/ClassScreenPage.css'),page=read('src/presentation/ClassScreenPage.tsx');
 // 그리는 차례(자바스크립트)와 자리(CSS)가 같은 조건에서 바뀌어야 눈에 보이는 차례와 Tab 차례가 같다.
 assert(css.includes(`@media${NARROW_SCREEN}{`),'좁은 화면 조건이 CSS와 같아야 한다');
 assert(css.includes('(min-width:901px) and (min-height:501px)'),'넓은 화면 조건은 좁은 화면의 반대여야 한다');
 assert.match(page,/screenOrder\(narrow\)\.map\(part=>parts\[part\]\)/);
 assert.doesNotMatch(css,/[;{\s]order:/,'CSS order로 자리만 바꾸면 Tab 차례와 어긋난다');
});
test('좁은 화면에서는 시계와 시작 바로 다음이 규칙이라 규칙으로 건너뛰는 단추를 따로 두지 않는다',()=>{
 const page=read('src/presentation/ClassScreenPage.tsx'),order=screenOrder(true);
 assert.equal(order[order.indexOf('side')+1],'rules');assert.doesNotMatch(page,/data-rules-jump|규칙 보기/);
 assert.match(page,/<h2 id="class-screen-rules-title">📋 규칙/);
});
test('한 판이 끝나면 시계 자리의 끝 소식으로, 한 판 더를 누르면 시계로 초점을 옮긴다(시작 단추에 두지 않는다)',()=>{
 const src=read('src/presentation/components/LessonRound.tsx'),page=read('src/presentation/ClassScreenPage.tsx');
 assert.match(src,/if\(lost\)title\.current\?\.focus\(\{preventScroll:true\}\);title\.current\?\.closest\('section'\)\?\.scrollIntoView\(\{block:'nearest'\}\);/);
 assert.match(src,/<h2 ref=\{title\} tabIndex=\{-1\}>/);
 assert.match(page,/else if\(!over&&againAt\.current>0\)face\.current\?\.focus\(\{preventScroll:true\}\);/);
 assert.match(page,/<strong ref=\{face\} tabIndex=\{-1\} className="class-screen-clock" role="timer"/);
});
test('인쇄에는 규칙만 남는다',()=>{
 const css=read('src/presentation/ClassScreenPage.css'),print=css.slice(css.indexOf('@media print'));
 for(const part of ['.class-screen-more','.class-screen-side','.class-screen-rounds','.lesson-round-idea'])assert(print.includes(part),`${part}가 인쇄에 나온다`);
});

/* ── 판마다 바꿔 볼 것 ── */
test('공·도구 본게임은 모두 2~6판에 바꿔 볼 것이 서로 다르게 있고, 다 쓰면 골라 하기를 권한다',()=>{
 assert.equal(TOOLS.length,12);
 for(const m of TOOLS){
  assert.equal(m.rounds.length,5,m.id);assert.equal(new Set(m.rounds).size,5,m.id);
  for(const line of m.rounds){assert.match(line,/요\.$/,`${m.id}: ${line}`);assert(line.length<=36,`${m.id}: ${line}`);}
  assert.equal(roundIdea(m.id,1),undefined,'첫 판은 규칙대로 한다');
  assert.deepEqual([2,3,4,5,6].map(n=>roundIdea(m.id,n)),m.rounds);
  assert.equal(roundIdea(m.id,7),ROUND_IDEA_FREE);assert.equal(roundIdea(m.id,20),ROUND_IDEA_FREE);
 }
 assert.equal(roundIdea('sig-signal-captain',3),undefined,'화면 게임은 앱이 판을 바꿔 준다');
 assert.equal(roundIdea('없는-활동',3),undefined);
});
test('판마다 바꿔 볼 것은 챙긴 준비물만 쓴다',()=>{
 const things=['공','콩주머니','바구니','표적','표식','천','풍선','컵','책상','후프','라켓','스카프'];
 for(const m of TOOLS){
  const known=[...m.gear,...(m.rules??game(m.id).rules??[]),m.oneLine,m.how??'',...(isDeskQuest(m.id)?QUEST_META[m.id].rules??[]:[])].join(' ');
  for(const line of m.rounds)for(const t of things)if(line.includes(t))assert(known.includes(t),`${m.id}: ${line} (${t})`);
  assert(!/뛰어|달려|책상에 올라/.test(isDeskQuest(m.id)?m.rounds.join(' '):''),m.id);
 }
});
test('수업 화면은 이번 본게임 단계에서 이 활동을 한 판 수로 다음 판 할 것을 고른다',()=>{
 const src=read('src/presentation/components/LessonRound.tsx');
 assert.match(src,/filter\(x=>x\.id===gameId&&x\.at>=run\.stageStartedAt\)\.length/);
 assert.match(src,/roundIdea\(gameId,mine\+1\)/);
 assert.match(src,/다음 판은 이렇게[\s\S]*이번 판은 이렇게/);
});

/* ── 교실 공·도구 활동 네 가지 ── */
test('새 활동 네 가지는 3~6학년 교실에서만 본게임으로 권하고, 운동장·체육관 후보는 그대로다',()=>{
 const field:Record<string,string[]>={
  '3~4학년군':mainCandidates('3~4학년군',FIELD).map(m=>m.id),'5~6학년군':mainCandidates('5~6학년군',FIELD).map(m=>m.id)};
 for(const id of DESK_QUEST_IDS){
  const m=mainOf(id);assert(m,id);assert.equal(m.kind,'tool');assert(m.how&&m.seatedNote&&m.reflection&&m.gear.length,id);
  assert(!activityFit(game(id)).spaces.includes(FIELD),`${id}: 바람이 있는 운동장`);
  for(const grade of GRADES)assert.deepEqual(FIT_SPACES.map((s:FitSpace)=>mainFits(m,grade,s)),[true,false,false],`${id} ${grade}`);
  assert.equal(mainFits(m,'1~2학년',ROOM),false);
 }
 for(const grade of GRADES){
  const room=mainCandidates(grade,ROOM).filter(m=>m.kind==='tool').map(m=>m.id);
  assert.deepEqual([...room].sort(),['badminton-drop-clear','target',...DESK_QUEST_IDS].sort());
  assert(!field[grade].some(isDeskQuest));assert(field[grade].length>=6,`${grade} 운동장`);
  const gym=mainCandidates(grade,GYM).filter(m=>m.kind==='tool').map(m=>m.id);
  assert(!gym.some(isDeskQuest)&&gym.includes('target')&&gym.includes('badminton-drop-clear'),`${grade} 체육관`);
 }
});
test('교실 수업 400개에서 어느 공·도구 활동도 5분의 1을 넘지 않는다',()=>{
 for(const grade of GRADES){
  const count=new Map<string,number>(),history:string[]=[];let tools=0;
  for(let seed=1;seed<=400;seed++){const m=mainOrder(grade,ROOM,false,seed,history.slice(0,6))[0];history.unshift(m.id);if(m.kind==='tool'){tools++;count.set(m.id,(count.get(m.id)??0)+1);}}
  assert.equal(count.size,6,grade);assert(tools>=150,`${grade}: ${tools}`);
  for(const [id,n] of count)assert(n<=80,`${grade} ${id}: ${n}`);
 }
});
// 가진 준비물로 거를 때 테이프만 있다고 콩주머니 활동이 나오면 안 된다.
const NEEDS:Record<string,string[][]>={'desk-balloon-volley':[['ball'],['marker']],'desk-beanbag-curling':[['beanbag'],['marker']],'desk-balloon-relay':[['ball']],'desk-paper-ball-gate':[['ball'],['cup']]};
test('활동 자료: 규칙 세 줄, 정확한 개수, 안전 약속, 교실 검색 낱말, 배치 그림',()=>{
 const codes=new Set(AVAILABLE_GAMES.filter(g=>!isDeskQuest(g.type)).map(g=>g.achievement.code));
 for(const id of DESK_QUEST_IDS){
  const g=game(id),meta=QUEST_META[id],safety=meta.safety!.join(' ');
  assert.equal(g.domain,'스포츠',id);assert.equal(meta.rules!.length,3);assert(codes.has(g.achievement.code),`${id}: 새 성취기준을 만들지 않는다 ${g.achievement.code}`);
  assert(g.equipment!.every(x=>/\d/.test(x)&&/당$/.test(x)),`${id}: ${g.equipment}`);
  assert.match(safety,/가방은 치우고/);assert.match(safety,/책상 하나만큼 떨어져요/);assert.match(safety,/뛰지 않아요/);
  for(const word of ['교실체육','비 오는 날'])assert(matchesActivitySearch(g,word),`${id}: ${word}`);
  assert(layoutFor(id),id);assert(CORE_ACTIVITY_IDS.includes(id));assert((FEATURED_GAME_IDS as readonly string[]).includes(id));
  assert.deepEqual(gearNeeds(g),NEEDS[id],`${id}: 준비물 거르기`);
 }
 for(const id of ['desk-balloon-volley','desk-balloon-relay'] as const){
  const s=QUEST_META[id].safety!.join(' ');
  assert.match(s,/터진 풍선 조각은 바로 주워/);assert.match(s,/입으로 나눠 불지 않아요/);assert.match(s,/라텍스.*비치볼이나 비닐봉지 공/);
  assert(matchesActivitySearch(game(id),'풍선'));
 }
 assert(matchesActivitySearch(game('desk-beanbag-curling'),'컬링'));assert(matchesActivitySearch(game('desk-paper-ball-gate'),'종이컵'));
});
test('앱 화면: 모든 신호에 그림과 읽어 줄 말이 있고, 앉아서 하면 앉아서 할 수 있는 말만 나온다',()=>{
 let n=0;
 for(const id of DESK_QUEST_IDS)for(const round of [0,1,2])for(const choice of [undefined,'near','far'])for(const practice of [false,true])for(const seated of [false,true]){
  const r=makeQuestRound(id,round,{seated,practice,gentle:true,players:4},choice);
  assert(r.cues.length>=3&&r.goal&&r.hint&&r.choices.length===2,id);
  r.cues.forEach((cue,i)=>{
   n++;assert(deskCue(cue),`${id}: ${cue}`);assert.equal(activityMoveFigure(cue)?.kind,'seat',`${id}: ${cue}`);
   const say=questSay(id,cue,{seated,first:i===0});assert.match(say,/요[.!]$/,`${id}: ${say}`);
   assert(!/달려|뛰어|던져/.test(cue),`${id}: ${cue}`);
  });
 }
 assert(n>400);
});

/* ── 지도안·차시 계획·기록·주소·비 오는 날 ── */
test('차시 주소와 여러 차시 계획, 지도안에서도 새 활동이 이어진다',()=>{
 for(const grade of GRADES)for(const id of DESK_QUEST_IDS){
  const settings={grade,space:ROOM,minutes:40 as const,teams:2,mainId:id};
  const path=plannedLessonPath({no:1,settings,seed:7}),q=new URLSearchParams(path.split('?')[1]);
  assert.equal(parsePlannedLesson(q)?.settings.mainId,id);
  q.set('space',FIELD);assert.equal(parsePlannedLesson(q),null,'운동장 주소로는 열리지 않는다');
  const plan=buildTodayPlan(settings,7),main=plan.stages.find(s=>s.kind==='main')!;
  assert.equal(main.gameId,id);assert.equal(plan.reflection,mainOf(id)!.reflection);
  assert(planGear(plan).some(g=>g.title===mainOf(id)!.name&&g.items.length>0));
  assert.equal(mainPath(id,2),`/hub/screen/${id}?returnTo=%2Ftoday`);
  const meta=LESSON_GAME_CATALOG.find(g=>g.id===id)!,doc=generateLessonPlan(grade,40,'스포츠','','자동 추천',24,'교실','교사용 1대',[],meta,'manual');
  assert.equal(doc.recommendedGame?.game.id,id);assert(doc.gameDetail?.preparation&&doc.lessonFlow.length>=3);
  assert(doc.safety.some(x=>x.includes('책상')),'지도안에도 책상 약속이 있다');
 }
 const used=new Set<string>();
 for(const grade of GRADES)for(let shuffle=0;shuffle<30;shuffle++){
  const week=buildWeekPlan({grade,space:ROOM,minutes:40,teams:2},4,EMPTY_PROGRESS,'2026-W30',shuffle);
  assert.equal(new Set(week.lessons.map(l=>l.mainId)).size,4);week.lessons.forEach(l=>used.add(l.mainId));
  assert.equal(weekRows(week).length,4);
  const pin=parsePinnedWeek(JSON.parse(JSON.stringify(pinWeek(week,1))),'2026-W30',parseTodaySettings);
  assert.deepEqual(pinnedPlan(pin!).lessons.map(l=>l.mainId),week.lessons.map(l=>l.mainId));
 }
 for(const id of DESK_QUEST_IDS)assert(used.has(id),`여러 차시 계획에 ${id}가 한 번도 안 나온다`);
});
test('수업 중: 꺼내 둔 준비물로 이어 할 것을 권하고, 비가 오면 교실로 옮긴 뒤에도 끊기지 않는다',()=>{
 const start=(mainId:string,space:FitSpace,seed=3)=>{const run=startRun(buildTodayPlan({grade:'3~4학년군',space,minutes:40,teams:2,mainId},seed),1000);return advanceRun(run,'done',2000);};
 const run=start('desk-balloon-volley',ROOM);
 assert(isStageGame(run,'desk-balloon-volley'));
 const others=otherMains(run,10).filter(m=>m.kind==='tool').map(m=>m.id);
 assert.deepEqual(others,['desk-balloon-relay'],'풍선을 꺼냈으면 풍선 활동만 이어서 권한다');
 // 급히 옮길 때는 준비물이 없는 화면 게임을 먼저 권하고, 옮긴 뒤 '공·도구 활동으로'를 누르면 교실 활동이 나온다.
 const got=new Set<string>();
 for(let seed=0;seed<40;seed++){
  const field=start('pass-gate-rescue',FIELD,seed),offer=rainCandidates(field,ROOM);
  assert(offer.length>=2&&offer.every(m=>m.kind==='screen'));
  const moved=swapToSpace(field,offer[0].id,ROOM);assert.equal(moved.plan.settings.space,ROOM);
  const tool=currentStage(swapMainKind(moved)!)!.gameId!;assert.equal(mainFits(mainOf(tool)!,'3~4학년군',ROOM),true,tool);got.add(tool);
 }
 assert([...got].some(isDeskQuest));
 // 교실로 옮긴 풍선 활동을 앞서 하던 중이면 운동장 후보로는 다시 나오지 않는다.
 assert(!mainOrder('3~4학년군',FIELD,false,3,['desk-balloon-volley']).some(m=>isDeskQuest(m.id)));
});
test('준비실 배포에 옮기는 파일 목록에도 새 자료가 들어 있다',()=>{
 assert(read('scripts/prepare-studio-deploy.mjs').includes("'src/domain/deskBallQuests.ts'"));
 assert(existsSync(new URL('../src/domain/deskBallQuests.ts',import.meta.url)));
});

/* ── 따로 검토에서 나온 것 ── */
const round=(id:typeof DESK_QUEST_IDS[number],r:number,o:{seated?:boolean;practice?:boolean;choice?:'near'|'far'}={})=>makeQuestRound(id,r,{seated:!!o.seated,practice:!!o.practice,gentle:true,players:4},o.choice);
/** 네 활동의 모든 작전(기본·앉아서, 함께·혼자, 가까이·멀리). */
const everyRound=(seated:boolean)=>DESK_QUEST_IDS.flatMap(id=>[0,1,2].flatMap(r=>[false,true].flatMap(practice=>(['near','far'] as const).map(choice=>({id,r,practice,choice,plan:round(id,r,{seated,practice,choice})})))));

test('시계 15:00은 좁은 화면과 글씨 크게에서도 제 칸에 들어가 시작 단추 밑으로 들어가지 않는다',()=>{
 const css=read('src/presentation/ClassScreenPage.css');
 // 시작 단추가 시계 아래 제 줄을 쓰므로 시계는 칸 너비를 모두 쓴다. 실제 브라우저에서 잰 값: 15:00의 너비는 글자 크기의 2.885배다.
 const WIDE=2.885,fit=/@supports\(font-size:1cqw\)\{\.class-screen-side \.class-screen-clock\{font-size:min\((\d+)cqw,var\(--clock-h\)\)\}\}/.exec(css);
 assert(fit&&Number(fit[1])*WIDE<=100,'칸 너비를 넘지 않는다');
 assert.match(css,/\.class-screen-timer\{--clock-h:84px;container-type:inline-size\}/);assert.match(css,/\.class-screen-side\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.class-screen-clock\{[^}]*white-space:nowrap/);assert.match(css,/\.class-screen-run button\{width:100%;/);
 // 높이 한도는 낮은 노트북(650px)에서도 52px보다 작아지지 않는다.
 for(const [,value] of css.matchAll(/--clock-h:([^;}]+)/g)){const low=/^clamp\((\d+)px/.exec(value)?.[1]??/^(\d+)px$/.exec(value)?.[1]??Number(/^(\d+)vh$/.exec(value)?.[1])*6.5;assert(Number(low)>=52,value);}
 // cqw를 모르는 옛 브라우저가 쓰는 크기: [폭, 높이, 칸 안쪽 너비(글씨 크기로 나눈 CSS px)].
 const ROOMS:[number,number,number][]=[
  [320,568,246],[360,640,286],[390,844,316],[640,360,264],[768,1024,313],[320,568,210],[360,640,246],[768,1024,271],[320,568,183],[360,640,215],[390,844,239],[812,375,254],
  [1024,768,340],[1366,768,426],[1920,1080,427],[1024,768,295],[1366,768,417],[1024,768,268],[1366,768,368]];
 const narrow=Number(/\n\.class-screen-clock\{[^}]*font-size:(\d+)px/.exec(css)?.[1]),wide=/--clock-h:24vh\}\.class-screen-clock\{font-size:min\((\d+)vw,(\d+)vh,(\d+)px\)\}/.exec(css);
 assert(narrow>=52&&wide);
 for(const [w,h,room] of ROOMS){const px=w>=901&&h>=501?Math.min(Number(wide[1])*w/100,Number(wide[2])*h/100,Number(wide[3])):narrow;assert(px*WIDE<=room,`${w}x${h}: ${px*WIDE}px > ${room}px`);assert(px>=52);}
});
test('혼자 켠 화면에도 이 활동의 안전 약속이 접힌 칸 밖에 모두 나온다',async()=>{
 const {MovementQuest}=await import('../src/presentation/components/minigames/common/MovementQuest');
 for(const id of DESK_QUEST_IDS)for(const solo of [false,true]){
  const html=await renderHtml(createElement(MovementQuest,{gameId:id,solo})),open=html.replace(/<details[\s\S]*?<\/details>/g,''),text=textOf(open);
  for(const line of QUEST_META[id].safety!)assert(text.includes(line),`${id}: ${line}`);
  assert.match(text,/책상에 올라가거나 뛰지 않아요/);assert.doesNotMatch(text,/이동은 걷기로 해요/);
  if(id.includes('balloon')){assert.match(text,/알레르기/);assert.match(text,/터진 풍선 조각/);assert.match(text,/입으로 나눠 불지 않아요/);}
 }
 assert.match(textOf(await renderHtml(createElement(MovementQuest,{gameId:'target' as never,solo:true}))),/내 자리를 넓게 잡고, 기기는 내려놓아요. 이동은 걷기로 해요./,'안전 약속이 따로 없는 활동은 공통 문장 그대로');
});
test('쉬운 방법을 고르면 걷기·바닥·높이 띄우기가 안내와 그림 어디에도 없다',async()=>{
 const {ActivityMoveFigure}=await import('../src/presentation/components/MoveFigure');
 const seated=new Set<string>(),usual=new Set<string>();
 for(const {id,plan} of everyRound(false))plan.cues.forEach(c=>usual.add(`${id} ${c}`));
 for(const {id,r,practice,plan} of everyRound(true)){
  const at=`${id} ${r+1} ${practice?'혼자':'함께'}`;
  for(const text of [plan.goal,plan.hint,...plan.cues,...plan.choices.flatMap(c=>[c.label,c.detail]),...plan.cues.map((c,i)=>questSay(id,c,{seated:true,first:i===0}))])assert.doesNotMatch(text,/걸어가|한 걸음|높이|(?<!손)바닥|띄우|일어/,`${at}: ${text}`);
  for(const c of plan.cues){
   const {act,thing}=deskCue(c)!;seated.add(`${id} ${c}`);
   assert(!['pick','up','over'].includes(act)&&!['bag','balloon'].includes(thing),`${at}: ${c} (${act} ${thing})`);
   const figure=await renderHtml(createElement(ActivityMoveFigure,{text:c}));
   assert(figure.includes('M66 70 H98'),`${at}: ${c} 그림에 책상이 없다`);assert(!figure.includes('x1="6" y1="112"'),`${at}: ${c} 그림이 바닥에 서 있다`);
  }
 }
 // 같은 글이 두 방법에 함께 쓰이면 그림도 같아야 한다: 종이공 굴리기처럼 두 방법이 정말 같은 것만 겹친다.
 for(const line of seated)if(usual.has(line))assert.match(line,/^desk-paper-ball-gate /,line);
});
test('판마다 콩주머니 수가 맞고, 셋째 작전은 세운 다음에 밀어낸다',()=>{
 for(const seated of [false,true])for(const choice of ['near','far'] as const){
  const team=round('desk-beanbag-curling',2,{seated,choice}).cues,solo=round('desk-beanbag-curling',2,{seated,choice,practice:true}).cues;
  assert.match(team[0],/첫 편이.*하나를 세워요$/);assert.match(team[1],/^둘째 편이.*(밀어내요|맞혀요)$/);
  assert.match(solo[0],/하나를 먼저 세워요$/);assert.match(solo[1],/두 개/,'하나를 세우고 두 개를 밀면 세 개다');
  assert(team.some(c=>/세 개씩/.test(c)));
 }
 assert.match(QUEST_META['desk-beanbag-curling'].rules!.join(' '),/세 개씩/);assert(game('desk-beanbag-curling').equipment!.some(e=>/6개/.test(e)),'두 편이 세 개씩이면 여섯 개');
});
test('함께할 인원은 규칙이 되는 수부터 고르고, 이어 하기와 활동 목록도 같은 수를 쓴다',async()=>{
 const {MovementQuest}=await import('../src/presentation/components/minigames/common/MovementQuest');
 for(const id of DESK_QUEST_IDS){
  const meta=QUEST_META[id],least=meta.minPlayers??2,most=meta.maxPlayers!,start=Math.min(meta.startPlayers??Math.max(3,least),most);
  // 네 명부터 권하지만, 나머지가 생기는 반을 위해 셋도 고를 수 있다(지도안도 3명 모둠을 만든다).
  assert.deepEqual([least,start,most],id==='desk-paper-ball-gate'?[2,2,2]:[3,4,6],id);
  const {min,max}=LESSON_GAME_CATALOG.find(g=>g.id===id)!.recommendedPlayers;assert.deepEqual([min,max],[start,most],id);
  const select=/<label>함께할 인원<select>([\s\S]*?)<\/select>/.exec(await renderHtml(createElement(MovementQuest,{gameId:id})))![1];
  assert.deepEqual([...select.matchAll(/<option value="(\d)"/g)].map(m=>Number(m[1])),Array.from({length:most-least+1},(_,i)=>least+i),id);
  assert.match(select,new RegExp(`<option value="${start}" selected`),`${id}: 처음 골라 둔 인원`);
  if(least>2){assert(mainOf(id)!.how!.includes(`${start}~${most}명`),`${id}: 교사 안내의 인원`);assert.match(mainOf(id)!.how!,/세 명뿐인 모둠/,`${id}: 세 명 모둠이 하는 방법`);}
  const settings=(players:number,practice=false):QuestSettings=>({seated:false,gentle:true,practice,players,seed:1});
  const saved=(s:QuestSettings)=>{const p=makeQuestRound(id,0,s),c=p.choices[0].id;return {step:1,data:{settings:s,pace:1,records:[{round:0,choice:c,outcome:'complete',activeMs:questDuration(makeQuestRound(id,0,s,c)),retries:0}]}} as never;};
  const read=(s:QuestSettings)=>parseQuestResume(saved(s),{solo:false,team:true,minPlayers:meta.minPlayers,maxPlayers:most,build:(r,q,c)=>makeQuestRound(id,r,q,c)});
  assert(read(settings(start)),`${id}: 처음 골라 둔 인원으로 이어 하기`);assert(read(settings(most)),id);
  if(least>2){assert(read(settings(3)),`${id}: 세 명 모둠도 이어 한다`);assert.equal(read(settings(2)),null,`${id}: 둘로는 함께하기를 이어 하지 않는다`);assert(read(settings(2,true)),`${id}: 혼자 연습은 인원을 보지 않는다`);}
 }
 // 다른 활동은 예전처럼 2명부터 고른다.
 for(const id of QUEST_IDS.filter(id=>!isDeskQuest(id)&&QUEST_META[id].team)){assert.equal(QUEST_META[id].minPlayers,undefined,id);assert.equal(LESSON_GAME_CATALOG.find(g=>g.id===id)?.recommendedPlayers.min??2,2,id);}
});
test('풍선 배구: 두 번 만에 넘긴다는 말이 어디서나 같고, 세 명 모둠도 할 수 있다',()=>{
 const id='desk-balloon-volley' as const,meta=QUEST_META[id],main=mainOf(id)!;
 assert.match(meta.rules![1],/두 번 만에 선 너머로 넘겨요/);assert.match(meta.rules![1],/첫 사람이 띄우고 둘째 사람이 넘겨요/);assert.match(meta.rules![1],/한 편이 한 사람이면 혼자 두 번 쳐요/);
 assert.match(meta.description,/두 번 만에/);assert.match(main.how!,/세 명뿐인 모둠은 혼자인 편이 두 번 쳐서 넘겨요/);
 for(const {id:q,plan} of [...everyRound(false),...everyRound(true)])if(q===id)assert.match(plan.goal,/두 번 만에 넘기기/);
 // '두 번 치고 넘겨요'는 세 번째에 넘긴다고도 읽힌다.
 for(const text of [meta.description,...meta.rules!,main.oneLine,main.how!,...everyRound(false).filter(x=>x.id===id).flatMap(x=>x.plan.cues)])assert.doesNotMatch(text,/번 (더 )?(치고|친 )/,text);
 assert(main.rounds.includes('두 번 말고 세 번 만에 넘겨요.'),'기본 규칙과 같은 말을 바꿔 볼 것으로 내지 않는다');
 const doc=generateLessonPlan('3~4학년군',40,'스포츠','','자동 추천',23,'교실','교사용 1대',[],LESSON_GAME_CATALOG.find(g=>g.id===id)!,'manual');
 assert.match(JSON.stringify(doc),/한 편이 한 사람이면 혼자 두 번 쳐요/,'지도안에도 세 명 모둠 방법이 있다');
});
test('떨어진 풍선은 가까운 한 사람이 걸어가서 줍는다: 앉은 채로 몸을 굽혀 줍게 하지 않는다',()=>{
 for(const id of ['desk-balloon-volley','desk-balloon-relay'] as const){
  assert(QUEST_META[id].safety!.some(s=>s.includes('떨어진 풍선은 가까운 한 사람이 걸어가서 주워요.')),id);
  for(const r of [0,1,2]){const last=round(id,r).cues.at(-1)!;assert.match(last,/^떨어지면 (한|가까운) 사람이 .*(주워요|줍고)/);assert.match(deskCue(last)!.say,/가까운 (한 )?사람이 걸어가서 주워요/);assert.equal(deskCue(last)!.act,'pick');}
 }
 for(const seated of [false,true])for(const {plan} of everyRound(seated))for(const c of plan.cues)assert.doesNotMatch(c,/앉은 채로 주워/);
 assert.doesNotMatch(read('src/presentation/components/MoveFigure.tsx')+read('src/domain/deskBallQuests.ts'),/'low'/,'의자에서 몸을 굽혀 줍는 그림도 없다');
});
test('종이공 컵 문: 문 너비와 막는 손의 자리가 정해져 있어 점수가 날 수 있다',()=>{
 const id='desk-paper-ball-gate' as const,meta=QUEST_META[id],main=mainOf(id)!;
 assert.match(meta.rules![0],/문은 손바닥 두 개 너비예요/);assert.match(round(id,0).choices[0].detail,/손바닥 두 개/);
 assert.match(meta.rules![1],/손을 무릎에 두었다가 공이 굴러오면 막아요/);assert.match(round(id,0).hint,/손을 문 안에 두고 기다리지 않아요/);
 for(const text of [meta.alternative,main.seatedNote!,round(id,0,{seated:true}).hint])assert.match(text,/공책[을은] 문 옆에 세워 두었다가/,text);
 for(const {id:q,plan} of [...everyRound(false),...everyRound(true)])if(q===id)for(const c of plan.cues)assert.doesNotMatch(c,/문을 막아요|세워 (문을 )?막아요/,c);
 assert.match(main.how!,/한 줄만 옆으로 한 자리씩 옮겨/);assert.match(main.how!,/끝 사람은 반대쪽 끝으로/);
});
test('판마다 바꿔 볼 것은 앉은 채로, 책상 위에서도 그대로 할 수 있다',()=>{
 const relay=mainOf('desk-balloon-relay')!.rounds,curling=mainOf('desk-beanbag-curling')!.rounds;
 for(const id of DESK_QUEST_IDS)for(const line of mainOf(id)!.rounds)assert.doesNotMatch(line,/돌면서|눈으로만 이어|선을 .*뒤로|일어/,`${id}: ${line}`);
 assert(relay.includes('치는 차례를 반대 방향으로 바꿔요.'));assert(relay.includes('말하지 않고 눈으로 신호를 보내요. 수는 마음속으로 세어요.'));
 assert.match(QUEST_META['desk-balloon-relay'].rules!.join(' '),/함께 세어요/);
 assert.equal(curling[0],'과녁을 조금 더 멀리 옮겨 붙여요.');
});
test('책상 활동의 지도안은 책상을 밀라고 하지 않고, 다른 활동의 지도안은 그대로다',()=>{
 const plan=(id:string)=>generateLessonPlan('3~4학년군',40,'스포츠','','자동 추천',24,'교실','교사용 1대',[],LESSON_GAME_CATALOG.find(g=>g.id===id)!,'manual');
 for(const id of DESK_QUEST_IDS){
  const doc=plan(id),all=JSON.stringify(doc);
  assert.doesNotMatch(all,/책상과 의자를 (벽 쪽으로 밀|정리하여)/,id);assert(!doc.alternatives.some(a=>a.scenario.includes('교실에서 해야 할 때')),id);
  assert(doc.safety.some(s=>s.includes('앉을 자리를 정하고 가방을 치워')),id);
 }
 const other=plan('target');assert(other.safety.includes('책상과 의자를 정리하여 충분한 활동 공간을 확보한다.'));assert(other.alternatives.some(a=>a.solution.includes('책상과 의자를 벽 쪽으로 밀어')));
});
test('비 오는 날 단추는 앉아서 하는 활동에도 맞는 말이다',()=>{
 // round 178: 상황 설명 문장을 없애고 단추 이름만 남겼다. 이름은 활동 크기를 약속하지 않고, 누르면 앉아서 하는 활동도 나온다.
 const rain=QUICK_SITUATIONS.find(s=>s.id==='rain')!;
 assert.equal(rain.label,'비 오는 날');assert(!('note' in rain));
 assert(AVAILABLE_GAMES.some(g=>g.type.startsWith('desk-')&&fitsSituation(g,'rain')));
});
test('준비물 거르기: 종이컵을 따로 묻고, 전에 골라 둔 준비물은 그대로 읽는다',()=>{
 const gate=game('desk-paper-ball-gate');
 assert.equal(playableWith(gate,new Set(['ball'])),false);assert.equal(playableWith(gate,new Set(['ball','cup'])),true);
 assert.equal(GEAR_IDS.at(-1),'cup','있던 종류의 차례는 그대로 두고 맨 뒤에 더한다');
 assert.deepEqual(parseGear(['marker','ball']),parseGear('ball,marker'));assert.deepEqual(new Set(parseGear(['marker','ball','racket'])),new Set(['ball','marker','racket']));
 assert.deepEqual(parseGear(['cup','없는-것']),['cup']);assert.deepEqual(parseGear(null),[]);
 assert.deepEqual(AVAILABLE_GAMES.filter(g=>gearNeeds(g).some(n=>n.includes('cup'))).map(g=>g.type).sort(),['desk-paper-ball-gate','solo-record-cups'],'종이컵이 필요한 활동만 달라진다');
});
test('찾기: 붙여 적은 이름도 찾고, 아무 데나 이어 붙인 말에는 걸리지 않는다',()=>{
 const find=(q:string)=>AVAILABLE_GAMES.filter(g=>matchesActivitySearch(g,q)).map(g=>g.type);
 for(const [q,id] of [['풍선배구','desk-balloon-volley'],['앉아서하는풍선배구','desk-balloon-volley'],['콩주머니컬링','desk-beanbag-curling'],['풍선이어치기','desk-balloon-relay'],['컵문지키기','desk-paper-ball-gate']])
  assert.deepEqual(find(q),[id],q);
 for(const g of AVAILABLE_GAMES)assert(find(g.name.replace(/\s/g,'')).includes(g.type),g.name);
 assert(find('비오는날').length>=DESK_QUEST_IDS.length);
 for(const q of ['비오는날','비오는 날','비 오는날'])assert.deepEqual(find(q),find('비 오는 날'),q);
 // 이름의 낱말 가운데부터 이어 붙인 말이나 두 글자 말은 이름을 이어 붙여 찾지 않는다.
 for(const q of ['선배구','서하는풍','머니컬링','컵문'])assert.deepEqual(find(q),[],q);
});
test('수업 중에 규칙을 인쇄해도 아래 막대 자리가 빈 쪽으로 나오지 않는다',()=>{
 const css=read('src/presentation/TodayLesson.css'),print=[...css.matchAll(/@media print\{(.*)\}/g)].map(m=>m[1]).join('\n');
 assert.match(print,/\.today-bar\{display:none\}/);assert.match(print,/body:has\(\.today-bar\)\{padding-top:0\}/);
 assert(css.lastIndexOf('body:has(.today-bar){padding-top:0}')>css.indexOf('body:has(.today-bar){'),'뒤에 있어야 앞의 여백을 이긴다');
});
test('읽어 주는 말은 짧고, 끝난 뒤 기록에는 고른 방법의 이름이 남는다',()=>{
 for(const seated of [false,true])for(const {id,plan} of everyRound(seated))plan.cues.forEach((c,i)=>{const say=questSay(id,c,{seated,first:i===0});assert(say.length<=SPOKEN_MAX,`${id}: ${say}`);});
 const way=(id:Parameters<typeof makeQuestRound>[0],seated:boolean)=>{
  const s:QuestSettings={seated,gentle:true,practice:true,players:4};
  const records=[0,1,2].map(r=>{const p=makeQuestRound(id,r,s),c=p.decision?.answer??p.choices[0].id;return {round:r,choice:c,outcome:'complete' as const,activeMs:Math.max(1000,questDuration(makeQuestRound(id,r,s,c))),retries:0};});
  return questResult(id,s,records)!.details.metrics['활동 선택'];
 };
 for(const id of DESK_QUEST_IDS){assert.equal(way(id,true),`${QUEST_META[id].easyLabel} · 천천히`);assert.equal(way(id,false),'기본 방법 · 천천히');}
 assert.equal(way('target',false),'서서 · 천천히');assert.equal(way('target',true),'앉아서 · 천천히');
});
