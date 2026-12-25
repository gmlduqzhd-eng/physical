import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {NARROW_SCREEN,screenOrder} from '../src/domain/classScreen';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {DESK_QUEST_IDS,deskCue,isDeskQuest} from '../src/domain/deskBallQuests';
import {makeQuestRound,QUEST_META} from '../src/domain/movementQuests';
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
import {gearNeeds} from '../src/domain/ownedGear';

const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const [ROOM,GYM,FIELD]=FIT_SPACES;
const GRADES:readonly TodayGrade[]=['3~4학년군','5~6학년군'];
const game=(id:string)=>AVAILABLE_GAMES.find(g=>g.type===id)!;
const TOOLS:readonly TodayMain[]=AVAILABLE_GAMES.flatMap(g=>{const m=mainOf(g.type);return m?.kind==='tool'?[m]:[];});

/* ── 휴대폰 수업 화면 ── */
test('좁은 화면은 시간·점수 → 기록 → 규칙 → 다른 단추 차례이고, 넓은 화면은 규칙이 왼쪽에 먼저 온다',()=>{
 assert.deepEqual(screenOrder(true),['side','round','rules','actions']);
 assert.deepEqual(screenOrder(false),['round','rules','side']);
 const css=read('src/presentation/ClassScreenPage.css'),page=read('src/presentation/ClassScreenPage.tsx');
 // 그리는 차례(자바스크립트)와 자리(CSS)가 같은 조건에서 바뀌어야 눈에 보이는 차례와 Tab 차례가 같다.
 assert(css.includes(`@media${NARROW_SCREEN}{`),'좁은 화면 조건이 CSS와 같아야 한다');
 assert(css.includes('(min-width:901px) and (min-height:501px)'),'넓은 화면 조건은 좁은 화면의 반대여야 한다');
 assert.match(page,/screenOrder\(narrow\)\.map\(part=>parts\[part\]\)/);
 assert.doesNotMatch(css,/[;{\s]order:/,'CSS order로 자리만 바꾸면 Tab 차례와 어긋난다');
});
test('규칙 보기 단추는 좁은 화면 머리에만 있고 규칙 제목으로 초점을 옮긴다',()=>{
 const page=read('src/presentation/ClassScreenPage.tsx');
 assert.match(page,/narrow\?<button[^>]*onClick=\{showRules\}[^>]*data-rules-jump>📋 규칙 보기<\/button>:actions/);
 assert.match(page,/showRules=\(\)=>\{[^}]*rulesTitle\.current;title\?\.focus\(\{preventScroll:true\}\);title\?\.closest\('section'\)\?\.scrollIntoView/);
 assert.match(page,/ref=\{rulesTitle\} tabIndex=\{-1\}/);
});
test('한 판을 기록하면 결과 칸으로 화면을 옮기고, 한 판 더를 누르면 시계가 있는 맨 위로 간다',()=>{
 const src=read('src/presentation/components/LessonRound.tsx');
 assert.match(src,/if\(recorded\)\{titleRef\.current\?\.focus\(\{preventScroll:true\}\);titleRef\.current\?\.closest\('section'\)\?\.scrollIntoView\(\{block:'start'\}\);\}/);
 assert.match(src,/again\.current=false;clockRef\.current\?\.focus\(\{preventScroll:true\}\);window\.scrollTo\(0,0\);/);
});
test('인쇄에는 규칙만 남는다',()=>{
 const css=read('src/presentation/ClassScreenPage.css'),print=css.slice(css.indexOf('@media print'));
 for(const part of ['.class-screen-more','.class-screen-side','.class-screen-jump','.class-screen-rounds','.lesson-round'])assert(print.includes(part),`${part}가 인쇄에 나온다`);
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
 assert.match(src,/이번 판은 이렇게[\s\S]*다음 판은 이렇게/);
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
const NEEDS:Record<string,string[][]>={'desk-balloon-volley':[['ball'],['marker']],'desk-beanbag-curling':[['beanbag'],['marker']],'desk-balloon-relay':[['ball']],'desk-paper-ball-gate':[['ball']]};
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
