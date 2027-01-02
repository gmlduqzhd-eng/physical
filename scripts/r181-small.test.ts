// r181(작은 것들): 처음 화면의 셋째 줄, 실내로 옮길 때 준비운동 안내, '우리 학교 한 바퀴'의 의자 동작, 1~2학년 돌아보기의 '놀이 하나 더', 열자마자 넘긴 단계의 기록.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {T0,app,at,textIn} from './today-for-test';
import {homeNodes} from './home-for-test';
import {LOW_PLAYS,LOW_PLAY_BY_ID,lowPlayNeedsGear,lowPlaySeconds} from '../src/domain/lowPlays';
import {LOW_DESKS,atSeat} from '../src/domain/lowDesks';
import {SEATED_KEYS,seatedText} from '../src/domain/lowWords';
import {CLASSROOM_SPACE,DEFAULT_TODAY,FIELD_SPACE,GYM_SPACE,TODAY_MINUTES,TODAY_SPACES,advanceRun,buildTodayPlan,currentStage,endRun,isShortRun,lowExtraPlay,lowPlayCandidates,markBegun,parseRun,rainCandidates,remainingMinutes,stageOutcomes,startRun,stepStatus,swapToSpace,type TodayGrade,type TodayRun,type TodaySettings} from '../src/domain/todayLesson';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const json=(x:unknown)=>JSON.parse(JSON.stringify(x));
const MID:TodayGrade='3~4학년군',LOW:TodayGrade='1~2학년';
const lesson=(s:Partial<TodaySettings>={},seed=7):TodayRun=>({...startRun(buildTodayPlan({...DEFAULT_TODAY,grade:MID,space:GYM_SPACE,...s},seed),T0),cls:'a'});
/** 단계마다 m분씩 쓰고 돌아보기까지 넘긴다. */
const toReflect=(run:TodayRun,m=0.1)=>{let r=run,t=0;while(currentStage(r)!.kind!=='reflect')r=advanceRun(r,'done',at(t+=m));return {run:r,now:at(t)};};

// ── 1. 처음 화면의 셋째 줄 ─────────────────────────

// 맑은 하늘 시안에서 안내를 한 줄로 줄였다(전에는 세 줄).
test('처음 화면의 안내는 한 줄이고, 지킬 수 있는 말만 한다',async()=>{
 const lines=[...new Set((await homeNodes()).filter(n=>n.tag==='span'&&n.parents.at(-1)?.tag==='p'&&n.parents.some(p=>p.classes.includes('home-sky-text'))).map(n=>n.text))];
 assert.deepEqual(lines,['TV만 켜면 40분 수업이 준비돼요.']);
 // 수업 내내 곁에 있다거나 화면 앞에 몇 번만 온다고는 어디에도 쓰지 않는다(이용 안내·설명서 포함).
 for(const f of ['UnifiedHomePage','StudentGuidePage','Manual'])assert.doesNotMatch(read(`src/presentation/${f}.tsx`),/40분 내내|내내 아이들|\d+번 이하/,f);
 // 줄이 늘어도 입구가 첫 화면에 남도록 줄인 곳(실제 크기는 mobile-layout-smoke가 잰다).
 const css=read('src/presentation/HomeDoors.css');
 assert.match(css,/@media\(max-width:900px\) and \(max-height:900px\)\{\s*html\[data-tv-mode=on\] \.home-sky-art,html\[data-tv-mode=on\] \.home-door-friend\{display:none\}/);
 assert.match(css,/html\[data-tv-mode=on\] \.unified-home \.home-sky-text p\{font-size:min\(var\(--ui-text-3\),3\.4vh\)\}/);
});

// ── 2. 실내로 옮기면 준비운동 안내도 그곳 말로 바뀐다 ─────────────────────────

test("운동장·체육관으로 짠 수업을 교실로 옮기면 준비운동 안내가 '의자 옆에 서서'로 바뀐다",()=>{
 for(const grade of [MID,'5~6학년군'] as TodayGrade[])for(const from of [FIELD_SPACE,GYM_SPACE])for(const minutes of TODAY_MINUTES)for(let seed=1;seed<6;seed++){
  const run=lesson({grade,space:from,minutes},seed),why=`${grade} ${from} ${minutes} ${seed}`;
  assert.equal(run.plan.stages[0].note,'몸을 깨워요. 넓게 흩어져 천천히 시작해요.',why);
  // 준비운동을 시작한 뒤에 옮겨도 안내는 바뀌고, 하던 준비운동은 그대로다.
  for(const r of [run,markBegun(run,at(1))]){
   const g=rainCandidates(r,CLASSROOM_SPACE)[0];assert.ok(g,why);
   const moved=swapToSpace(r,g.id,CLASSROOM_SPACE);
   assert.equal(moved.plan.settings.space,CLASSROOM_SPACE,why);
   assert.equal(moved.plan.stages[0].note,'몸을 깨워요. 의자 옆에 서서 천천히 시작해요.',why);
   assert.doesNotMatch(JSON.stringify(moved.plan.stages),/넓게 흩어져/,why);
   if(r!==run)assert.equal(moved.plan.stages[0].gameId,r.plan.stages[0].gameId,why);
   assert.deepEqual(parseRun(json(moved))?.plan.stages,moved.plan.stages,why);
   // 처음부터 교실로 짠 수업과 같은 말이다.
   assert.equal(moved.plan.stages[0].note,buildTodayPlan({...DEFAULT_TODAY,grade,space:CLASSROOM_SPACE,minutes},seed).stages[0].note,why);
  }
 }
});

test("운동장에서 체육관으로 옮기면 '넓게 흩어져' 그대로이고, 이미 마친 준비운동의 글은 건드리지 않는다",()=>{
 const run=lesson({space:FIELD_SPACE}),gym=swapToSpace(run,rainCandidates(run,GYM_SPACE)[0].id,GYM_SPACE);
 assert.equal(gym.plan.settings.space,GYM_SPACE);assert.equal(gym.plan.stages[0].note,run.plan.stages[0].note);
 const main=advanceRun(run,'done',at(6)),moved=swapToSpace(main,rainCandidates(main,CLASSROOM_SPACE)[0].id,CLASSROOM_SPACE);
 assert.equal(moved.plan.settings.space,CLASSROOM_SPACE);assert.deepEqual(moved.plan.stages[0],main.plan.stages[0]);
});

// ── 3. 교실에서는 의자를 넣고 그 옆에 선다: 의자에 앉으라는 동작은 없다 ─────────────────────────

test("'우리 학교 한 바퀴'의 교실 동작은 의자에 앉지 않고 앉는 척만 한다",()=>{
 const steps=LOW_PLAY_BY_ID.get('low-season-school')!.steps,room=steps.find(s=>s.cue==='교실')!;
 assert.equal(room.say,'의자에 앉는 척했다가 일어나요.');assert.equal(room.move,'bendUp');
 // 앉아서 하기로 바꿔도 뜻이 통하는 말이 따로 있다(글이 바뀌면 이 짝도 함께 바뀌어야 한다).
 assert.ok(SEATED_KEYS.includes(room.say));assert.equal(seatedText(room.say),'몸을 숙였다가 바르게 앉아요.');
 assert.ok(!SEATED_KEYS.includes('의자에 앉았다가 일어나요.'));
});

test('책상을 그대로 두고 하는 1~2학년 놀이에는 의자에 앉거나 올라가라는 동작이 없다',()=>{
 const kept=LOW_PLAYS.filter(p=>atSeat(p.id));
 assert.ok(kept.length>=15&&kept.some(p=>p.id==='low-season-school'));assert.equal(LOW_DESKS.get('low-season-school'),'keep');
 for(const p of kept)for(const s of p.steps){
  const words=`${s.cue} ${s.say}`;
  if(/의자/.test(words))assert.match(words,/척|옆|넣/,`${p.id}: ${words}`);
  assert.doesNotMatch(words,/의자에 (앉아요|앉았다|올라)|바닥에 (앉|누)/,`${p.id}: ${words}`);
 }
});

// ── 4. 1~2학년 돌아보기의 '놀이 하나 더' ─────────────────────────

test("'놀이 하나 더'는 1~2학년 돌아보기에서, 놀이 한 번과 돌아보기를 하고도 시간이 남을 때만 권한다",()=>{
 const once=(id:string)=>Math.max(1,Math.round(lowPlaySeconds(LOW_PLAY_BY_ID.get(id)!)/60));
 for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const noGear of [false,true])for(let seed=1;seed<5;seed++){
  const start=lesson({grade:LOW,space,minutes,...(noGear?{noGear:true}:{})},seed),why=`${space} ${minutes} ${noGear} ${seed}`;
  assert.ok(isShortRun(start),why);
  // 돌아보기가 아니면 권하지 않는다.
  assert.equal(lowExtraPlay(start,[],at(0)),undefined,why);assert.equal(lowExtraPlay(advanceRun(start,'done',at(1)),[],at(1)),undefined,why);
  const {run,now}=toReflect(start),reflect=currentStage(run)!,p=lowExtraPlay(run,[],now);
  assert.ok(p,why);
  assert.ok(!run.plan.stages.some(s=>s.gameId===p.id),`${why}: 계획에 없던 놀이`);
  assert.ok(lowPlayCandidates(p.pack,space,noGear).includes(p),`${why}: 그 장소에서, 그 준비물로 하는 놀이`);
  if(noGear)assert.equal(lowPlayNeedsGear(p),false,`${why}: 준비물 없이 하는 놀이`);
  if(space===CLASSROOM_SPACE&&p.pack==='animal')assert.ok(atSeat(p.id)||p.id==='low-animal-freeze',`${why}: 교실의 동물 놀이는 자리에서 하는 것`);
  assert.ok(once(p.id)+reflect.minutes<remainingMinutes(run,now),`${why}: 한 번 하고 돌아볼 시간이 남는다`);
  assert.equal(lowExtraPlay(run,[],now)?.id,p.id,`${why}: 같은 수업이면 같은 놀이를 권한다`);
  // 그 놀이를 하고 오면 다른 놀이를 권하고, 수업을 시작하기 전에 한 기록은 세지 않는다.
  assert.notEqual(lowExtraPlay(run,[{id:p.id,at:now+60_000}],now+120_000)?.id,p.id,why);
  assert.equal(lowExtraPlay(run,[{id:p.id,at:T0-60_000}],now)?.id,p.id,why);
  // 남은 시간이 놀이 한 번 + 돌아보기와 같거나 모자라면 권하지 않는다. 끝낸 수업에도 없다.
  const end=T0+run.plan.stages.reduce((n,s)=>n+s.minutes,0)*60_000,tight=end-(once(p.id)+reflect.minutes)*60_000;
  assert.equal(lowExtraPlay(run,[],tight)?.id===p.id,false,`${why}: 딱 맞으면 권하지 않는다`);
  for(const late of [end-reflect.minutes*60_000,end-60_000,end,end+600_000])assert.equal(lowExtraPlay(run,[],late),undefined,`${why} ${late-end}`);
  assert.equal(lowExtraPlay(endRun(run,'done',now),[],now),undefined,why);
 }
 // 3~6학년 수업에는 없다.
 for(const grade of [MID,'5~6학년군'] as TodayGrade[]){const {run,now}=toReflect(lesson({grade}));assert.equal(currentStage(run)!.kind,'reflect');assert.equal(lowExtraPlay(run,[],now),undefined);}
});

test("'놀이 하나 더'는 작은 단추다: 큰 단추는 그대로 '수업 끝내기'이고, 누르면 수업은 그대로 둔 채 그 놀이를 연다",async()=>{
 const {run,now}=toReflect(lesson({grade:LOW,space:CLASSROOM_SPACE})),p=lowExtraPlay(run,[],now)!;
 const a=await app('/today',{run,now}),s=a.show(),button=s.one('data-low-extra');
 assert.ok(button);assert.equal(button.props['data-low-extra'],p.id);assert.match(textIn(button),new RegExp(`^놀이 하나 더 · .*${p.name}$`));
 assert.equal(button.props.className,'today-secondary');assert.deepEqual(s.big,['수업 끝내기']);
 assert.ok(s.all.indexOf(s.one('data-lesson-finish'))<s.all.indexOf(button),"'수업 끝내기' 아래에 있다");
 a.click('data-low-extra');assert.equal(a.path(),`/play/${p.id}?returnTo=%2Ftoday`);assert.deepEqual(a.run(),json(run));
 // 그 놀이를 하고 돌아오면 다시 돌아보기이고, 방금 한 놀이는 또 권하지 않는다.
 const b=await app('/today',{run,now:now+180_000});b.env.plays=[{id:p.id,at:now+170_000}];
 const back=b.show();assert.match(back.h1,/돌아보기/);assert.notEqual(back.one('data-low-extra')?.props['data-low-extra'],p.id);
 // 시간이 얼마 남지 않았거나 3~6학년 수업이면 단추가 없다.
 const end=T0+run.plan.stages.reduce((n,x)=>n+x.minutes,0)*60_000;
 assert.equal((await app('/today',{run,now:end-180_000})).show().has('data-low-extra'),false);
 const mid=toReflect(lesson());assert.equal((await app('/today',{run:mid.run,now:mid.now})).show().has('data-low-extra'),false);
 // 돌아보기가 아닌 단계에도 없다.
 const play=advanceRun(lesson({grade:LOW,space:CLASSROOM_SPACE}),'done',at(1));assert.equal((await app('/today',{run:play,now:at(1)})).show().has('data-low-extra'),false);
});

// ── 5. 열자마자 넘긴 단계는 '했어요'로 남지 않는다(지금도 그렇다. 이 규칙이 풀리지 않게 지킨다) ─────────────────────────

test("활동을 열기만 하고 넘기면 건너뛴 것이고, 시작만 누르고 기록 없이 넘기면 '기록 없이 넘겼어요'다",()=>{
 for(const grade of [LOW,MID,'5~6학년군'] as TodayGrade[])for(const space of TODAY_SPACES){
  // 열기만 하고 끝까지 넘긴다: 활동이 있는 단계는 모두 건너뛴 것.
  let r=lesson({grade,space}),t=0;
  while(!r.finishedAt){const s=stepStatus(r,[]);assert.equal(s,currentStage(r)!.gameId?'skipped':'done',`${grade} ${space} ${r.index}`);r=r.index<r.plan.stages.length-1?advanceRun(r,s,at(t+=0.02)):endRun(r,s,at(t+=0.02));}
  assert.deepEqual(stageOutcomes(r,()=>false),r.plan.stages.map(s=>s.gameId?'skipped':'played'),`${grade} ${space}`);
  // 시작만 누르고(1초 뒤) 넘긴다: 한 판도 기록하지 않았으니 '했어요(played)'가 아니다.
  r=lesson({grade,space});t=0;
  while(!r.finishedAt){if(currentStage(r)!.gameId)r=markBegun(r,at(t+=0.02));const s=stepStatus(r,[]);assert.equal(s,'done');r=r.index<r.plan.stages.length-1?advanceRun(r,s,at(t+=0.02)):endRun(r,s,at(t+=0.02));}
  assert.deepEqual(stageOutcomes(r,()=>false),r.plan.stages.map(s=>s.gameId?'passed':'played'),`${grade} ${space}`);
 }
});
