import test from 'node:test';
import assert from 'node:assert/strict';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {LOW_MOVES,LOW_PACKS,LOW_PLAYS,LOW_PLAY_BY_ID,lowPlayMinutes,lowPlayNeedsGear,lowPlaySeconds} from '../src/domain/lowPlays';
import {LOW_GRADE,LOW_RULES,NOT_FOR_LOW} from '../src/domain/lowGradeReview';
import {lowPlayResult} from '../src/domain/lowPlayResult';
import {KID_MOVES,seatedPose,type KidPose} from '../src/presentation/components/low/kidPoses';
import {HOME_LOW_PACKS,homeWeeklyTheme} from '../src/domain/homeCatalog';
import {hubPool,isLowOnly,libraryLead,lowOnlyFirst} from '../src/domain/featuredGames';
import {activityDetail} from '../src/presentation/activityDetail';
import {activityFit} from '../src/domain/activityFit';
import {lessonStages} from '../src/domain/lessonStage';
import {TODAY_SPACES,mainCandidates,stageCandidates} from '../src/domain/todayLesson';
import {matchesActivitySearch} from '../src/domain/activitySearch';
import {canReportCompletion} from '../src/domain/gameResultDetails';

const low=AVAILABLE_GAMES.filter(g=>g.grades.includes(LOW_GRADE));

test('1~2학년 놀이 58개: 동물 8 · 이야기 6 · 공 10 · 골목놀이 6 · 배우기 8 · 습관 6 · 계절·학교 8 · 마음 6',()=>{
 const count=(pack:string)=>LOW_PLAYS.filter(p=>p.pack===pack).length;
 assert.deepEqual([count('animal'),count('story'),count('ball'),count('street'),count('learn'),count('habit'),count('season'),count('calm')],[8,6,10,6,8,6,8,6]);
 assert.equal(LOW_PLAY_BY_ID.size,58);assert.equal(new Set(LOW_PLAYS.map(p=>p.name)).size,58);
 for(const p of LOW_PLAYS){
  const game=AVAILABLE_GAMES.find(g=>g.type===p.id),lesson=LESSON_GAME_CATALOG.find(l=>l.id===p.id);
  assert(game&&lesson,p.id);assert.deepEqual(game.grades,[LOW_GRADE]);assert.deepEqual(lesson.grades,[LOW_GRADE]);
  assert.equal(game.achievement.code,'연계 확인 필요','확인되지 않은 성취기준 번호를 적지 않는다');
  assert(activityFit(game).wholeClass,p.id);assert.equal(activityFit(game).minutes,lowPlayMinutes(p));
 }
});
test('짧고 쉬운 글: 규칙 18자·화면 말 9자·읽어 주는 말 22자 안쪽, 준비한 그림만 쓴다',()=>{
 for(const p of LOW_PLAYS){
  assert.equal(p.rules.length,3);for(const r of p.rules)assert(r.length<=18,`${p.id} ${r}`);
  assert(p.steps.length>=6&&p.steps.length<=10,p.id);
  for(const s of p.steps){assert(s.cue.length<=9,s.cue);assert(s.say.length<=22,s.say);assert(KID_MOVES[s.move],s.move);assert(s.seconds>=5&&s.seconds<=30);}
  assert(lowPlaySeconds(p)<=270,`${p.id} 5분 안에 끝난다`);
  assert(p.safety.length>=1&&p.seated&&p.easy&&p.hard&&p.question);
  if(p.pack==='ball')assert(p.prop,p.id);if(p.prop)assert(lowPlayNeedsGear(p),`${p.id} 물건을 쓰면 준비물이 있다`);
  const text=[p.goal,...p.rules,...p.steps.flatMap(s=>[s.cue,s.say]),p.easy,p.hard].join(' ');
  assert(!/달려|전력|빨리 뛰|오리걸음|탈락|이긴/.test(text),`${p.id} 달리기·탈락 없는 말`);
 }
});
test('동작 그림: 모든 동작에 그림이 있고 화면 밖으로 나가지 않으며, 쓰지 않는 동작이 없다',()=>{
 const used=new Set(LOW_PLAYS.flatMap(p=>p.steps.map(s=>s.move)));
 for(const m of LOW_MOVES)assert(used.has(m),`쓰지 않는 동작 ${m}`);
 const inside=(k:KidPose,name:string)=>{for(const [part,q] of Object.entries(k))assert(q[0]>=-20&&q[0]<=122&&q[1]>=-56&&q[1]<=116,`${name} ${part} ${q}`);};
 for(const [name,m] of Object.entries(KID_MOVES)){inside(m.a,name);inside(m.b,name);inside(seatedPose(m.a),name+' 앉아서');inside(seatedPose(m.b,m.foot),name+' 앉아서');if(m.still)assert.deepEqual(m.a,m.b);else assert.notDeepEqual(m.a,m.b);}
});
test('기존 활동 점검: 어려운 활동은 1~2학년 표시만 빠지고 3학년 이상에는 그대로 있다',()=>{
 for(const [id,reason] of Object.entries(NOT_FOR_LOW)){
  const game=AVAILABLE_GAMES.find(g=>g.type===id);assert(game,id);assert(reason.length>8);
  assert(!game.grades.includes(LOW_GRADE),id);assert(game.grades.length>0,id);
  assert(!LESSON_GAME_CATALOG.find(l=>l.id===id)?.grades.includes(LOW_GRADE),id);
 }
 assert(GAMES.every(g=>g.grades.length>0));
});
test('남긴 활동에는 모두 1~2학년용 짧은 규칙 세 줄이 있다',()=>{
 for(const g of low)if(!LOW_PLAY_BY_ID.has(g.type)){const rules=LOW_RULES[g.type];assert(rules,`${g.type} ${g.name}`);for(const r of rules)assert(r.length<=18,`${g.type} ${r}`);}
 for(const id of Object.keys(LOW_RULES))assert(low.some(g=>g.type===id),`쓰이지 않는 규칙 ${id}`);
});
test("'오늘 수업'은 1~2학년도 장소마다 준비운동·본게임을 고를 수 있다",()=>{
 for(const space of TODAY_SPACES){assert(mainCandidates(LOW_GRADE,space).length>=2,space);assert(stageCandidates('warmup',LOW_GRADE,space).length>=2,space);assert(stageCandidates('cooldown',LOW_GRADE,space).length>=1,space);}
});
test('활동 목록: 1~2학년을 고르면 보관함까지, 1~2학년만 하는 활동이 먼저 나온다',()=>{
 const view={viewAll:false,query:'',phoneOnly:false};
 assert.equal(hubPool({...view,grade:LOW_GRADE}).length,AVAILABLE_GAMES.length);
 assert(hubPool({...view,grade:'3~4학년군'}).length<AVAILABLE_GAMES.length);
 assert.match(libraryLead(false,false,1,{grade:LOW_GRADE}),/1~2학년/);
 const sorted=lowOnlyFirst(low),only=low.filter(isLowOnly).length;
 assert.equal(only,63);assert(sorted.slice(0,only).every(isLowOnly));assert(!isLowOnly(sorted[only]));
 assert(matchesActivitySearch(GAMES.find(g=>g.type==='low-animal-parade')!,'펭귄'));
});
test('상세 자료·수업 단계: 동물 걸음은 준비운동, 아기 동물 잠자기는 정리운동',()=>{
 const game=(id:string)=>GAMES.find(g=>g.type===id)!;
 assert.deepEqual(lessonStages(game('low-animal-parade')),['warmup','main']);
 assert.deepEqual(lessonStages(game('low-animal-sleep')),['cooldown']);
 const d=activityDetail(game('low-ball-roll'));
 assert.deepEqual(d.rules,LOW_PLAY_BY_ID.get('low-ball-roll')!.rules);assert.deepEqual(d.adapt.map(a=>a.label),['쉽게','어렵게','앉아서']);
});
test('첫 화면: 묶음 이름은 놀이 자료와 같고, 오늘의 활동에는 1~2학년만 하는 놀이를 섞지 않는다',()=>{
 assert.deepEqual(HOME_LOW_PACKS.map(({id,label,emoji})=>({id,label,emoji})),LOW_PACKS.map(({id,label,emoji})=>({id,label,emoji})));
 for(let day=0;day<84;day++)assert(homeWeeklyTheme(new Date(2026,11,1+day)).picks.every(p=>!p.type.startsWith('low-')&&p));
});
test('참여 기록: 해 본 동작 수만 남기고, 하나도 안 했으면 지켜봤다고 적는다',()=>{
 const play=LOW_PLAYS[0],all=lowPlayResult(play,{done:play.steps.length,seated:false,movedMs:90_400});
 assert.equal(all.amount,100);assert.equal(all.details.completion,'complete');assert.equal(all.details.totalTime,90);assert(canReportCompletion(all.details));
 const none=lowPlayResult(play,{done:0,seated:true,movedMs:0});
 assert.equal(none.amount,0);assert.equal(none.details.participation,'observed');assert.equal(none.details.metrics?.['참여 방법'],'앉아서');
});
