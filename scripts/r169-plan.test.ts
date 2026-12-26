import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EMPTY_PROGRESS,type ClassProgress} from '../src/domain/classProgress';
import {LOW_PLAY_BY_ID,lowPlayNeedsGear} from '../src/domain/lowPlays';
import {DEFAULT_TODAY,TODAY_GRADES,TODAY_MINUTES,TODAY_SPACES,buildTodayPlan,mainCandidates,parsePlannedLesson,parseRun,startRun,parseTodaySettings,planGear,stagePlanText,type TodaySettings} from '../src/domain/todayLesson';
import {PICK_REASON_LABEL,WEEK_HEADERS,WEEK_LESSONS,buildWeekPlan,isShortPlan,lessonNote,lessonPath,lessonsDone,parsePinnedWeek,pinWeek,pinnedPlan,weekHeaders,weekRows,type WeekLesson,type WeekPlan} from '../src/domain/weekPlan';

const WEEK='2026-12-21',WEEKS=[WEEK,'2026-11-23','2027-03-01','2027-03-08'];
const low=(rest:Partial<TodaySettings>={}):TodaySettings=>({...DEFAULT_TODAY,grade:'1~2학년',...rest});
/** 화면이 하는 그대로: 차시 주소를 열어 오늘 수업을 짠다. */
const open=(l:WeekLesson)=>{const url=new URL(lessonPath(l),'https://x.test');assert.equal(url.pathname,'/today');const p=parsePlannedLesson(url.searchParams);assert(p,url.search);return {no:p.no,plan:buildTodayPlan(p.settings,p.seed)};};
const same=(plan:WeekPlan)=>{for(const l of plan.lessons){const o=open(l);assert.equal(o.no,l.no);assert.deepEqual(o.plan.stages,l.plan.stages);assert.equal(o.plan.reflection,l.plan.reflection);assert.equal(o.plan.settings.teams,plan.settings.teams);}};
const plays=(l:WeekLesson)=>l.plan.stages.filter(s=>s.kind==='play').map(s=>s.gameId!);

test('계획표의 차시를 열면 오늘 수업이 단계·시간·돌아보기까지 똑같다(정하기 전과 정한 뒤 모두)',()=>{
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const noGear of [undefined,true]){
  const plan=buildWeekPlan({grade,space,minutes,teams:3,noGear},8,EMPTY_PROGRESS,WEEK);
  assert.equal(plan.lessons.length,8);same(plan);
  const pin=parsePinnedWeek(JSON.parse(JSON.stringify(pinWeek(plan,1000))),WEEK,parseTodaySettings);assert(pin);
  const pinned=pinnedPlan(pin);assert.deepEqual(pinned.lessons.map(l=>l.plan.stages),plan.lessons.map(l=>l.plan.stages));
  assert.deepEqual(pinned.lessons.map(l=>l.mainId),plan.lessons.map(l=>l.mainId));same(pinned);
 }
});
test('예전에 정해 둔 1~2학년 계획(본게임 하나)도 그대로 읽고, 같은 수업이 열리고, 되풀이 표시는 바르게 고쳐진다',()=>{
 const [a,b]=mainCandidates('1~2학년','운동장').map(g=>g.id);
 const old={weekKey:WEEK,pinnedAt:1000,settings:{grade:'1~2학년',space:'운동장',minutes:40,teams:2},lessons:[a,b,a].map((mainId,i)=>({mainId,reason:'new',seed:i*7919+5}))};
 const pin=parsePinnedWeek(old,WEEK,parseTodaySettings);assert(pin);
 const plan=pinnedPlan(pin);assert.deepEqual(plan.lessons.map(l=>l.plan.stages[1].gameId),[a,b,a]);same(plan);
 assert.deepEqual(plan.lessons.map(lessonNote),[PICK_REASON_LABEL.new,PICK_REASON_LABEL.new,'🔁 한 번 더 해요 · 1차시와 같은 게임']);
 assert.equal(weekHeaders(plan),WEEK_HEADERS);
 // 짧은 놀이 차시는 1~2학년 계획에서만 받아들인다.
 const play=[...LOW_PLAY_BY_ID.keys()][0],lessons=[0,1].map(seed=>({mainId:play,reason:'new',seed}));
 assert(parsePinnedWeek({...old,lessons},WEEK,parseTodaySettings));
 assert.equal(parsePinnedWeek({...old,settings:{...old.settings,grade:'5~6학년군'},lessons},WEEK,parseTodaySettings),null);
});
test('차시 주소의 값이 하나라도 이상하면 계획한 차시로 열지 않는다',()=>{
 const good=lessonPath(buildWeekPlan(DEFAULT_TODAY,3,EMPTY_PROGRESS,WEEK).lessons[1]).split('?')[1],edit=(k:string,v:string|null)=>{const q=new URLSearchParams(good);if(v===null)q.delete(k);else q.set(k,v);return parsePlannedLesson(q);};
 assert.equal(parsePlannedLesson(new URLSearchParams(good))?.no,2);
 for(const [k,v] of [['lesson','0'],['lesson','9'],['lesson','1.5'],['lesson',null],['seed','-1'],['seed','1e5'],['seed','1234567890'],['seed',''],['seed',null],['grade','7학년'],['grade',null],['space','바다'],['minutes','41'],['minutes',null],['teams','9'],['main','없는 게임'],['main',null],['gear','x']] as [string,string|null][])assert.equal(edit(k,v),null,`${k}=${v}`);
 assert.equal(parsePlannedLesson(new URLSearchParams('main=sig-boss-raid')),null,'본게임만 있는 예전 주소는 따로 다룬다');
 assert.equal(parsePlannedLesson(new URLSearchParams('grade=1~2학년')),null);
});
test('1~2학년 계획은 짧은 놀이를 잇고, 같은 조건이면 늘 같으며, 놀이가 되도록 겹치지 않는다',()=>{
 for(const weekKey of WEEKS)for(const space of TODAY_SPACES)for(const minutes of TODAY_MINUTES)for(const n of WEEK_LESSONS){
  const plan=buildWeekPlan(low({space,minutes}),n,EMPTY_PROGRESS,weekKey);
  assert.deepEqual(plan,buildWeekPlan(low({space,minutes}),n,EMPTY_PROGRESS,weekKey));
  assert.equal(plan.lessons.length,n);assert(plan.lessons.every(l=>isShortPlan(l.plan)));
  const all=plan.lessons.flatMap(plays),again=all.length-new Set(all).size;
  assert.equal(plan.lessons.reduce((a,l)=>a+Object.keys(l.repeats).length,0),again,'되풀이를 빠짐없이 적는다');
  // 네 차시까지는 한 번도 겹치지 않고, 여덟 차시도 40분까지는 거의 겹치지 않는다.
  if(n<=4)assert.equal(again,0,`${weekKey} ${space} ${minutes} ${n}`);else if(minutes<45)assert(again<=2,`${weekKey} ${space} ${minutes} ${n}: ${again}`);
  if(n<=6)assert(new Set(plan.lessons.map(l=>l.plan.stages[0].gameId)).size>=n-1);
 }
 for(const l of buildWeekPlan(low({noGear:true}),8,EMPTY_PROGRESS,WEEK).lessons)assert.deepEqual(planGear(l.plan),[]);
 assert.notDeepEqual(buildWeekPlan(low(),3,EMPTY_PROGRESS,WEEK,1).lessons.flatMap(plays),buildWeekPlan(low(),3,EMPTY_PROGRESS,WEEK).lessons.flatMap(plays),'다른 순서로를 누르면 바뀐다');
});
test('1~2학년 계획도 반 반응을 본다: 아쉬웠던 놀이는 자리가 있으면 빼고, 해 본 놀이를 새 놀이라 하지 않는다',()=>{
 const first=buildWeekPlan(low(),3,EMPTY_PROGRESS,WEEK),bad=plays(first.lessons[0]);
 const p:ClassProgress={version:2,plays:bad.map((id,i)=>({id,at:10+i,play:`p${i}`})),votes:bad.flatMap((id,i)=>[0,1].map(k=>({id,at:10+i,vote:'down' as const,play:`v${i}${k}`}))),reasons:[]};
 const next=buildWeekPlan(low(),3,p,WEEK);
 assert(!next.lessons.flatMap(plays).some(id=>bad.includes(id)));assert(next.lessons.every(l=>lessonNote(l)==='🆕 아직 안 해 본 놀이'));
 const done:ClassProgress={...p,plays:[...LOW_PLAY_BY_ID.keys()].map((id,i)=>({id,at:10+i,play:`q${i}`})),votes:[]};
 for(const l of buildWeekPlan(low(),3,done,WEEK).lessons)assert.equal(lessonNote(l),'🔁 해 본 놀이가 있어요');
});
test("'아직 안 해 본 활동'은 그 게임이 처음 나온 차시에만 붙고, 다시 나오면 어느 차시와 같은지 적는다",()=>{
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES)for(const n of WEEK_LESSONS){
  const plan=buildWeekPlan({...DEFAULT_TODAY,grade,space},n,EMPTY_PROGRESS,WEEK),seen=new Map<string,number>();
  for(const l of plan.lessons){
   const ids=isShortPlan(l.plan)?plays(l):[l.mainId],before=ids.filter(id=>seen.has(id));
   if(before.length){assert.doesNotMatch(lessonNote(l),/아직 안 해 본/);assert.match(lessonNote(l),isShortPlan(l.plan)?/^🔁 앞 차시 놀이 \d개를 한 번 더 해요$/:new RegExp(`^🔁 한 번 더 해요 · ${seen.get(l.mainId)}차시와 같은 게임$`));}
   else assert.match(lessonNote(l),/아직 안 해 본/);
   for(const id of ids)if(!seen.has(id))seen.set(id,l.no);
  }
 }
 const field=buildWeekPlan({...DEFAULT_TODAY,space:'운동장'},6,EMPTY_PROGRESS,WEEK).lessons;
 assert.deepEqual(field.map(l=>Object.keys(l.repeats).length),[0,0,0,0,0,0],'공·도구 활동이 들어와(round 170) 운동장도 여섯 차시까지 되풀이하지 않는다');
});
test('1~2학년 내보내기 표에는 놀이마다 횟수·시간과 준비물이 모두 있다',()=>{
 const plan=buildWeekPlan(low({space:'체육관·강당'}),8,EMPTY_PROGRESS,WEEK),rows=weekRows(plan),head=weekHeaders(plan);
 assert(rows.every(r=>r.length===head.length));assert.equal(rows.length,8*7);
 let gear=0;
 for(const l of plan.lessons){
  const mine=rows.filter(r=>r[0]===`${l.no}차시`);
  l.plan.stages.forEach((s,i)=>{
   assert.equal(mine[i][2],s.kind==='reflect'?l.plan.reflection:s.title);assert.equal(mine[i][3],stagePlanText(s));
   const p=LOW_PLAY_BY_ID.get(s.gameId??'');if(p&&lowPlayNeedsGear(p)){gear++;assert.equal(mine[i][4],p.equipment.join(' · '));}else assert.equal(mine[i][4],'-');
  });
  assert.equal(mine[0][5],lessonNote(l));
 }
 assert(gear>0);
});
test('짧은 놀이 차시는 놀이를 절반 이상 하면 마친 것으로 보고, 한 놀이를 여러 번 해도 다음 차시까지 채우지 않는다',()=>{
 const pin=pinWeek(buildWeekPlan(low(),3,EMPTY_PROGRESS,WEEK),1000),[a,b]=pinnedPlan(pin).lessons.map(plays);
 const progress=(ids:string[]):ClassProgress=>({version:2,plays:ids.map((id,i)=>({id,at:2000+i,play:`p${i}`})),votes:[],reasons:[]});
 assert.deepEqual(lessonsDone(pin,progress([a[0],a[0],a[0]])),[false,false,false]);
 assert.deepEqual(lessonsDone(pin,progress([a[0],a[0],a[1]])),[true,false,false]);
 assert.deepEqual(lessonsDone(pin,progress([a[0],a[1],b[1],b[2]])),[true,true,false]);
 const twice={...pin,lessons:[pin.lessons[0],pin.lessons[0]]};
 assert.deepEqual(lessonsDone(twice,progress([...a,...a])),[true,false],'같은 날 여러 번은 한 차시');
});
test('화면: 계획표는 차시 주소를 그대로 쓰고, 오늘 수업은 주소의 차시를 먼저 보고 바꾸면 표시를 지운다',()=>{
 const week=readFileSync('src/presentation/WeekPlanPage.tsx','utf8'),today=readFileSync('src/presentation/TodayLesson.tsx','utf8');
 assert.match(week,/to=\{lessonPath\(l\)\}/);assert.match(week,/headers:weekHeaders\(plan\),rows:weekRows\(plan\)/);
 assert.match(today,/planned\?\.seed\?\?todaySeed\(day,settings,shuffle\)/);assert.match(today,/여러 차시 계획 \{planned\.no\}차시/);assert.match(today,/setParams\(without\(\[\.\.\.PLANNED_KEYS,/);
 // 바꾸면 주소에서 차시 표시가 모두 지워지는 것은 r176-today-first가 화면을 그려서 본다.
});
test('다른 반의 수업을 내 차시로 열지 않는다: 어느 반의 어느 차시인지 수업에 적고, 이상한 값이면 버린다',()=>{
 const today=readFileSync('src/presentation/TodayLesson.tsx','utf8');
 assert.match(today,/run\.planKey!==planKeyOf\(planned,openedFor\)/);assert.match(today,/`\$\{cls\}\|\$\{plannedLessonPath\(planned\)\}`/);
 const run={...startRun(buildTodayPlan(DEFAULT_TODAY,7),1000),planKey:'default|/today?lesson=1'};
 assert.equal(parseRun(JSON.parse(JSON.stringify(run)))?.planKey,run.planKey);assert.equal(parseRun({...run,planKey:5}),null);
 assert.ok(parseRun(JSON.parse(JSON.stringify({...run,planKey:undefined}))),'예전에 하던 수업도 읽는다');
});
