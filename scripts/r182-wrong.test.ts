// r182(물방울이 이상해!): 틀리는 곳이 판마다 달라지고, 첫 판은 꼭 틀리고, 둘째 판부터 맞는 판이 섞인다. 등록 지점과 금지 장면도 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {LOW_PLAYS,LOW_PLAY_BY_ID,lowPlayMinutes,lowPlaySeconds} from '../src/domain/lowPlays';
import {WRONG_PLAY_ID,WRONG_ROUNDS,WRONG_ROUTINES,WRONG_SECONDS,WRONG_SPOTS,wrongRounds,wrongRoundsSeconds,wrongRoutine} from '../src/domain/lowWrong';
import {KID_MOVES} from '../src/presentation/components/low/kidPoses';
import {spokenStep} from '../src/domain/lowWords';
import {lessonStages} from '../src/domain/lessonStage';
import {FIT_SPACES} from '../src/domain/activityFit';
import {DEFAULT_TODAY,TODAY_MINUTES,TODAY_SPACES,buildTodayPlan,mainCandidates,stageCandidates,type TodayGrade} from '../src/domain/todayLesson';
import {matchesActivitySearch} from '../src/domain/activitySearch';
import {START_LINE_MAX,startPicture} from '../src/domain/startPictures';
import {atSeat} from '../src/domain/lowDesks';
import {activityDetail,finishLine} from '../src/presentation/activityDetail';
import {teacherGuide} from '../src/domain/teacherGuide';
import {isLowOnly} from '../src/domain/featuredGames';
import {LOW_GRADE} from '../src/domain/lowGradeReview';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const play=LOW_PLAY_BY_ID.get(WRONG_PLAY_ID)!,game=AVAILABLE_GAMES.find(g=>g.type===WRONG_PLAY_ID)!;
const SEEDS=Array.from({length:600},(_,i)=>i*7919+3);
const GRADES:readonly TodayGrade[]=['1~2학년','3~4학년군','5~6학년군'];

test('틀리는 곳은 판마다 다르고, 같은 씨앗이면 같은 판이다',()=>{
 const firsts=new Set<string>(),orders=new Set<string>();
 for(const seed of SEEDS){
  const rounds=wrongRounds(seed),spots=rounds.flatMap(r=>r.spot?[r.spot.id]:[]);
  assert.equal(rounds.length,WRONG_ROUNDS);
  assert.equal(new Set(spots).size,spots.length,`${seed} 한 번 안에서 같은 곳을 두 번 틀리지 않는다`);
  assert.deepEqual(wrongRounds(seed),rounds,`${seed} 같은 씨앗이면 같다`);
  // 손 씻기와 이 닦기를 번갈아 한다.
  rounds.forEach((r,i)=>{if(i)assert.notEqual(r.routine,rounds[i-1].routine,`${seed} ${i}`);});
  firsts.add(spots[0]);orders.add(rounds.map(r=>r.spot?.id??'-').join(' '));
 }
 assert.deepEqual([...firsts].sort(),WRONG_SPOTS.map(s=>s.id).sort(),'첫 판에 여섯 곳이 모두 나온다');
 assert(orders.size>=60,`판의 짜임이 씨앗마다 달라진다(${orders.size}가지)`);
 // 이어서 두 번 하면(새 씨앗) 거의 늘 다른 짜임이다.
 let same=0;for(let i=1;i<SEEDS.length;i++)if(wrongRounds(SEEDS[i]).map(r=>r.spot?.id).join()===wrongRounds(SEEDS[i-1]).map(r=>r.spot?.id).join())same++;
 assert(same<SEEDS.length*0.05,`이어 한 두 번이 같은 짜임인 일 ${same}번`);
});
test('첫 판은 꼭 틀리고, 둘째 판부터 틀리지 않는 판이 한 번 섞인다',()=>{
 const cleanAt=new Map<number,number>();
 for(const seed of SEEDS){
  const rounds=wrongRounds(seed);
  assert(rounds[0].spot,`${seed} 첫 판`);
  const clean=rounds.flatMap((r,i)=>r.spot?[]:[i]);
  assert.equal(clean.length,1,`${seed} 맞는 판은 한 번`);assert(clean[0]>=1);
  cleanAt.set(clean[0],(cleanAt.get(clean[0])??0)+1);
 }
 // 맞는 판이 몇째 판일지 미리 알 수 없다: 둘째·셋째·넷째에 고루 나온다.
 assert.deepEqual([...cleanAt.keys()].sort(),[1,2,3]);
 for(const n of cleanAt.values())assert(n>SEEDS.length/5,`${[...cleanAt]}`);
});
test('한 판의 짜임: 틀린 동작은 바른 동작 바로 앞에 한 번 나오고, 바른 차례는 그대로다',()=>{
 for(const seed of SEEDS.slice(0,200))for(const r of wrongRounds(seed)){
  const right=wrongRoutine(r.routine),wrong=r.steps.filter(s=>s.wrong);
  assert.deepEqual(r.steps.filter(s=>!s.wrong),right);
  assert.equal(wrong.length,r.spot?1:0);
  if(r.spot){
   const i=r.steps.findIndex(s=>s.wrong);
   assert.equal(r.steps[i].wrong,r.spot);assert.equal(r.spot.routine,r.routine);
   assert.equal(r.steps[i+1].cue,r.spot.at,'바로 다음이 바르게 다시 하는 동작');
   assert(i>=1,'첫 동작은 틀리지 않는다(따라 하기를 시작한 뒤에 틀린다)');
  }
 }
 // 놀이 자료의 앞 절반은 손 씻기, 뒤 절반은 이 닦기이고, 이미 있는 놀이의 낱말과 그림을 그대로 쓴다.
 const known=(id:string)=>LOW_PLAY_BY_ID.get(id)!.steps;
 for(const [routine,from] of [['hands','low-habit-hands'],['teeth','low-habit-teeth']] as const){
  const steps=wrongRoutine(routine);
  assert.equal(steps.length,play.steps.length/2);
  for(const s of steps){assert.equal(play.steps[s.at!].cue,s.cue);assert.equal(s.seconds,WRONG_SECONDS.step);assert(known(from).some(k=>k.move===s.move&&(k.cue===s.cue||k.say.slice(-5)===s.say.slice(-5))),`${routine} ${s.cue}`);}
 }
});
test('틀리는 곳 여섯 가지: 짧은 글, 준비된 그림, 바른 동작과 다른 말',()=>{
 assert.equal(WRONG_SPOTS.length,6);assert.equal(new Set(WRONG_SPOTS.map(s=>s.id)).size,6);
 for(const routine of ['hands','teeth'] as const)assert.equal(WRONG_SPOTS.filter(s=>s.routine===routine).length,3,routine);
 for(const s of WRONG_SPOTS){
  const right=wrongRoutine(s.routine).find(x=>x.cue===s.at);
  assert(right,`${s.id} 바른 동작이 있다`);
  assert(s.cue.length<=9&&s.say.length<=22&&s.fix.length<=22,s.id);assert(KID_MOVES[s.move],s.move);
  assert.notEqual(s.cue,right.cue);assert.notEqual(s.say,right.say);
  assert.match(s.fix,/해요\.$/,'고쳐 주는 말은 해요체');
  // 틀린 동작의 큰 글씨에는 '틀렸다'는 말이 없다(아이들이 찾는다).
  assert.doesNotMatch(`${s.cue} ${s.say}`,/틀|이상|안 돼/,s.id);
 }
});
test('금지 장면이 없다: 길 건너기·계단, 다칠 수 있는 동작, 빠지는 규칙, 금지 문구',()=>{
 const text=[play.name,play.goal,...play.rules,...play.steps.flatMap(s=>[s.cue,s.say]),play.seated,play.easy,play.hard,play.question,...play.safety,
  ...WRONG_SPOTS.flatMap(s=>[s.cue,s.say,s.fix]),...Object.values(WRONG_ROUTINES).map(r=>r.label),read('src/presentation/components/low/LowWrongPlay.tsx').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'')].join('\n');
 assert.doesNotMatch(text,/길을|건너|횡단|신호등|계단|난간|찻길|자동차/,'길 건너기·계단 장면');
 assert.doesNotMatch(text,/달려|뛰어|눈을 감|밀어|빼앗|탈락|아웃|벌칙|꼴찌/,'다치거나 빠지는 규칙');
 assert.doesNotMatch(text,/사고가 준다|더 많이 움직|운동량|체력이 는|심의|성취기준|연구가/,'금지 문구');
 const moves=new Set([...play.steps.map(s=>s.move),...WRONG_SPOTS.map(s=>s.move)]);
 for(const m of ['handRail','handUp','look','lookDown','hop','march','sideHop','hopOne'] as const)assert(!moves.has(m),`${m} 동작은 쓰지 않는다`);
 // 틀린 동작도 손을 씻거나 이를 닦는 척하는 제자리 동작뿐이다.
 for(const s of WRONG_SPOTS)assert(['shakeHands','rubHands','brushFront','cheer','wave'].includes(s.move),s.move);
 assert.equal(play.equipment.join(),'별도 준비물 없음');
});
test('5분 토막: 놀이 자료의 시간과 실제 네 판의 길이가 맞는다',()=>{
 assert.equal(lowPlayMinutes(play),5);assert.equal(game.durationMinutes,5);
 for(const seed of SEEDS.slice(0,100)){const s=wrongRoundsSeconds(wrongRounds(seed));assert(Math.abs(s-lowPlaySeconds(play))<=20,`${seed} ${s}초 / ${lowPlaySeconds(play)}초`);}
 // 읽어 주는 말이 한 동작 시간 안에 끝난다(한 글자에 0.25초로 넉넉히 잡는다).
 for(const s of play.steps)assert(spokenStep(s.cue,s.say).length*0.25<=WRONG_SECONDS.step,s.cue);
});
test('등록 지점: 1~2학년 놀이 목록·활동 목록·수업 자료·검색·자리 그림·선생님 안내에 오른다',()=>{
 assert(play&&play.wrong&&play.pack==='habit');
 assert.equal(LOW_PLAYS.filter(p=>p.wrong).length,1);
 assert(game,'활동 목록');assert.deepEqual(game.grades,[LOW_GRADE]);assert(isLowOnly(game));
 assert.equal(game.achievement.code,'연계 확인 필요','확인되지 않은 성취기준 번호를 적지 않는다');
 const lesson=LESSON_GAME_CATALOG.find(l=>l.id===WRONG_PLAY_ID)!;
 assert(lesson,'수업 자료');assert.deepEqual(lesson.grades,[LOW_GRADE]);assert.equal(lesson.achievementCode,'연계 확인 필요');
 assert.match(lesson.noDeviceAlternative??'',/일부러 틀려요/);
 for(const q of ['물방울','손 씻기','이 닦기','어금니','건강·안전 습관','저학년 놀이터'])assert(matchesActivitySearch(game,q),q);
 const picture=startPicture(WRONG_PLAY_ID)!;
 assert.equal(picture.frame,'spread');assert(picture.line.length<=START_LINE_MAX);
 assert(atSeat(WRONG_PLAY_ID),'책상을 밀지 않고 자리에서 한다');
 assert.match(finishLine(game),/4판/);assert.deepEqual(activityDetail(game).rules,play.rules);
 assert(teacherGuide(game).questions.includes(play.question));
 // 선생님 안내: 언제 단추를 누르는지, 먼저 외쳤을 때, 옆 반이 걱정될 때.
 assert.equal(teacherGuide(game).tips.length,3);assert.match(teacherGuide(game).tips[0],/“안 돼!” 하면 단추를 눌러요/);assert.match(teacherGuide(game).tips.join(' '),/나 맞았는데\?/);
});
test('짧게 여는 놀이로만 권한다: 수업의 중심(본활동)으로도, 3학년 이상에도 나오지 않는다',()=>{
 assert.deepEqual(lessonStages(game),['warmup']);
 for(const grade of GRADES)for(const space of FIT_SPACES){
  assert(!mainCandidates(grade,space).some(m=>m.id===WRONG_PLAY_ID),`${grade} ${space} 본게임 후보`);
  if(grade!==LOW_GRADE)assert(!stageCandidates('warmup',grade,space).some(g=>g.type===WRONG_PLAY_ID),`${grade} ${space} 준비운동 후보`);
 }
 // 1~2학년 수업 계획의 놀이 자리(5~7분씩 잇는 중심 놀이)에 뽑히지 않는다.
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(let seed=0;seed<40;seed++){
  const plan=buildTodayPlan({...DEFAULT_TODAY,grade:LOW_GRADE,space,minutes},seed);
  assert(!plan.stages.some(s=>s.gameId===WRONG_PLAY_ID),`${space} ${minutes} ${seed}`);
 }
});
test("'어?' 얼굴과 화면: 얼굴은 하나만 더하고, 놀이 화면은 단추 둘에 남은 시간을 보이지 않는다",()=>{
 const figure=read('src/presentation/components/low/KidFigure.tsx'),screen=read('src/presentation/components/low/LowWrongPlay.tsx'),any=read('src/presentation/components/low/LowPlayAny.tsx');
 assert.match(figure,/face\?:'oh'/);assert.match(figure,/face==='oh'\?/);
 assert.equal(figure.match(/face\?:'[^']+'(?:\|'[^']+')*/g)!.every(m=>m==="face?:'oh'"),true,'새 얼굴은 하나뿐');
 assert.match(read('src/presentation/components/low/KidFigure.css'),/\.kf-oh\{fill:var\(--kid-ink\)\}/);
 assert.match(any,/props\.play\.wrong\?<LowWrongPlay/);
 assert.match(read('src/presentation/components/minigames/lazyActivities.tsx'),/import\('\.\.\/low\/LowPlayAny'\)/);
 // 놀이 중 단추는 '멈춤'과 '“안 돼!” 했어요' 둘. 스페이스·리모컨이 누르는 단추(data-step-next)는 '“안 돼!” 했어요'다.
 const playing=screen.slice(screen.lastIndexOf('return <section'));
 assert.equal(playing.match(/<button/g)!.length,2);
 assert.match(playing,/data-low-next data-wrong-shout=\{[^}]+\} data-step-next=\{paused\?undefined:''\}>\{at\.mode==='step'\?'✋ “안 돼!” 했어요':'다음 →'\}/);
 // 따라 하는 동안에는 남은 시간을 보이지 않는다(틀린 동작에서 멈춘 것이 먼저 보이면 놀이가 안 된다).
 assert.match(playing,/at\.mode==='step'\?<span>틀리면 “안 돼!” 하고 팔로 가위표<\/span>/);
 // 틀린 동작은 시간이 다 돼도 넘어가지 않고, 소리도 바른 동작과 같은 길로 낸다.
 assert.match(screen,/const waits=at\.mode==='step'&&!!step\.wrong/);assert.match(screen,/!waits&&elapsed>=duration\)advance\(\)/);
 assert.doesNotMatch(screen,/new Audio|\.mp3|\.wav|\.ogg/,'새 음성 파일을 쓰지 않는다');
});
