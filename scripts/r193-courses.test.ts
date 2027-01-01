import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {stage,type Fn} from './stage-for-test';
import {nodesOf,renderPage} from './home-for-test';
import {COURSES,COURSE_BY_ID,COURSE_PACKS,courseMinutes,coursesIn} from '../src/domain/courses';
import {courseResult,stageDoneSeconds} from '../src/domain/courses/courseResult';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {ALL_STANDARDS} from '../src/data/curriculumStandards';
import {reviewedCodes} from '../src/domain/reviewedStandards';
import {PENDING_CURRICULUM_CODE} from '../src/domain/curriculumCode';
import {activityDetail,finishLine} from '../src/presentation/activityDetail';
import {activityGroup} from '../src/domain/activityGroups';
import {gearNeeds} from '../src/domain/ownedGear';
import {matchesActivitySearch} from '../src/domain/activitySearch';
import {layoutFor} from '../src/domain/layoutDiagrams';
import {printSet,printHref} from '../src/domain/printSets';
import {PRINT_ITEMS,recordSheet} from '../src/domain/printCatalog';
import {activityKey} from '../src/domain/errorCounts';
import {teacherGuide} from '../src/domain/teacherGuide';
import {SPORT_SERIES} from '../src/domain/sportSeries';

// round 193: 단계별 활동(야외 6 · 전통놀이 6)과 3차시 종목 4개.
const game=(id:string)=>AVAILABLE_GAMES.find(g=>g.type===id)!;
const allText=(c:(typeof COURSES)[number])=>[c.goal,...c.rules,...c.stages.flatMap(s=>[s.title,...s.lines,s.watch??'']),...c.changes,c.easy,c.hard,c.seated,...c.safety,c.question,c.tip,c.noDevice].join(' ');

test('묶음마다 여섯 가지 이상, 15~20분을 네 단계 안팎으로 이어 한다',()=>{
 for(const id of ['outdoor','folk'] as const)assert.ok(coursesIn(id).length>=6,id);
 assert.equal(new Set(COURSES.map(c=>c.id)).size,COURSES.length);assert.equal(new Set(COURSES.map(c=>c.name)).size,COURSES.length);
 for(const c of COURSES){
  const minutes=courseMinutes(c);assert.ok(minutes>=15&&minutes<=20,`${c.id} ${minutes}분`);
  assert.ok(c.stages.length>=3&&c.stages.length<=5,c.id);assert.equal(new Set(c.stages.map(s=>s.title)).size,c.stages.length,c.id);
  for(const s of c.stages){assert.ok(s.lines.length>=2&&s.lines.length<=3,`${c.id} ${s.title}`);for(const l of s.lines)assert.ok(l.length<=52,`${c.id}: 너무 긴 줄 ${l}`);assert.ok(s.title.length<=14,s.title);}
  assert.ok(c.stages.some(s=>s.watch),`${c.id}: 선생님이 볼 것`);
  assert.ok(c.changes.length>=3&&new Set(c.changes).size===c.changes.length,c.id);
  assert.ok(c.safety.length>=2&&c.easy&&c.hard&&c.seated&&c.question.endsWith('?')&&c.tip&&c.noDevice,c.id);
  assert.ok(!c.grades.includes('1~2학년'),c.id);
 }
});
test('위험하거나 이 앱에서 쓰지 않는 말이 없다',()=>{
 for(const c of COURSES){const t=allText(c);assert.doesNotMatch(t,/사고가 준|운동량|체력이 늘|완전 연계|증명|눈을 감은|어깨 너머/,c.id);}
 for(const c of coursesIn('outdoor')){assert.match(c.safety.join(' '),/선생님이 보이는 곳까지만/,c.id);assert.deepEqual(c.spaces,['운동장']);}
 assert.match(COURSE_BY_ID.get('course-out-tidy')!.safety.join(' '),/유리.*날카로운 것은 만지지 않/);
});
test('성취기준: 적힌 번호는 고시 문장에 있고 학년군이 맞으며, 없는 것은 확인 필요로 둔다',()=>{
 for(const c of COURSES){
  // 학년군이 하나뿐인 활동은 번호도 하나(code), 둘이면 학년군마다 하나씩(code·code6) 적거나 둘 다 비운다.
  const codes=[c.code,c.code6].filter((x):x is string=>!!x);
  for(const code of codes){const found=ALL_STANDARDS.find(s=>s.code===code);assert.ok(found,`${c.id} ${code}`);assert.ok((c.grades as readonly string[]).includes(found.gradeGroup),`${c.id} ${code}`);}
  assert.ok(codes.length===0||codes.length===c.grades.length,c.id);assert.equal(game(c.id).achievement.code,c.code??PENDING_CURRICULUM_CODE);
  assert.deepEqual(reviewedCodes(c.id,game(c.id).achievement.code),codes.length?codes:undefined);
 }
});
test('활동 목록·검색·분류·설명에 이어진다',()=>{
 for(const c of COURSES){
  const g=game(c.id),d=activityDetail(g);assert.ok(g,c.id);assert.deepEqual(d.rules,[...c.rules]);assert.deepEqual(d.adapt.map(a=>a.label),['쉽게','어렵게','앉아서']);
  assert.match(finishLine(g),new RegExp(`${c.stages.length}단계.*${courseMinutes(c)}분`));assert.ok(teacherGuide(g).questions.includes(c.question));
  assert.ok(matchesActivitySearch(g,'단계별 활동'),c.id);
 }
 for(const [q,id] of [['전통놀이','course-folk-jegi'],['투호','course-folk-tuho'],['고누','course-folk-gonu'],['야외','course-out-map'],['지도','course-out-map']] as const)assert.ok(matchesActivitySearch(game(id),q),q);
 const group=(id:string)=>activityGroup(game(id)).id;
 assert.deepEqual(['course-out-map','course-out-target','course-folk-gonu','course-folk-eight','course-folk-tuho'].map(group),['moving','ball','thinking','reaction','ball']);
 assert.deepEqual(gearNeeds(game('course-out-tidy')),[['folk']]);assert.deepEqual(gearNeeds(game('course-folk-ddakji')),[['card']]);
 assert.equal(activityKey('course-folk-jegi'),'course-folk');
});
test('전통놀이는 모두 자리 그림이 있고, 지점 카드와 밖에서 쓰는 기록 종이를 뽑을 수 있다',()=>{
 for(const c of coursesIn('folk'))assert.ok(layoutFor(c.id),c.id);
 assert.equal(printHref('course-out-map'),'/print?set=points6');
 const cards=printSet('points6')!.cards.map(c=>c.big);assert.equal(cards.length,6);assert.notEqual(cards.join(''),'땀방울원정대');assert.deepEqual([...cards].sort(),[...'땀방울원정대'].sort());
 for(const id of COURSES.flatMap(c=>c.prints??[]))assert.ok(recordSheet(id),id);
 assert.deepEqual(PRINT_ITEMS.find(i=>i.id==='field-record')!.activities.map(a=>a.id),COURSES.filter(c=>c.prints?.includes('field-record')).map(c=>c.id));
 const sheet=recordSheet('field-record')!;assert.ok(Math.abs(sheet.columns.reduce((n,c)=>n+c.width,0)-179)<=1,'A4 너비에 맞는다');
});
test('기록: 정한 시간의 3분의 1은 해야 한 단계로 세고, 넘기기만 했으면 살펴봤어요로 남긴다',()=>{
 const c=COURSE_BY_ID.get('course-folk-jegi')!;assert.equal(stageDoneSeconds(1),30);assert.equal(stageDoneSeconds(6),120);
 const full=courseResult(c,{seconds:c.stages.map(s=>s.minutes*60),seated:false});assert.equal(full.amount,100);assert.equal(full.details.completion,'complete');assert.equal(full.details.totalTime,courseMinutes(c)*60);
 const none=courseResult(c,{seconds:[1,2,3,4],seated:true});assert.equal(none.details.participation,'observed');assert.equal(none.details.metrics?.['참여 방법'],'앉아서');
 assert.equal(courseResult(c,{seconds:[1],seated:false,confirmed:true}).details.participation,'performed');
});

const FILE='src/presentation/components/course/CoursePlay.tsx',play=COURSE_BY_ID.get('course-folk-jegi')!;
const open=(over:Record<string,unknown>={},opt={})=>{const sent:{amount:number;details:{totalTime:number;participation:string}}[]=[];const s=stage(FILE,'CoursePlay',{course:play,enqueueAction:(a:{payload:never})=>sent.push(a.payload),onExit(){},...over},opt);return {s,sent};};
const attr=(s:ReturnType<typeof stage>,name:string)=>s.nodes().find(n=>name in n.props)?.props[name];
test('진행: 시간이 다 되어도 저절로 넘어가지 않고 한 번만 알리며, 선생님이 눌러 차례로 간다',()=>{
 const {s,sent}=open();s.click('data-course-start');assert.equal(attr(s,'data-course-stage'),0);
 assert.ok(s.take().some(x=>x.startsWith(`말:${play.stages[0].title}`)),'할 말을 읽어 준다');
 s.run(play.stages[0].minutes*60000+20000);assert.equal(attr(s,'data-course-stage'),0);assert.match(s.text(),/마무리/);
 assert.equal(s.take().filter(x=>x==='sfxGather').length,1);
 for(let i=1;i<play.stages.length;i++){s.click('data-course-next');assert.equal(attr(s,'data-course-stage'),i);s.run(play.stages[i].minutes*60000);}
 s.click('data-course-next');assert.equal(attr(s,'data-phase'),'done');assert.match(s.text(),/끝까지 잘 마쳤어요/);assert.ok(s.text().includes(play.question));
 s.run(1000);s.click('data-course-record');assert.equal(sent.length,1);assert.equal(sent[0].amount,100);assert.ok(Math.abs(sent[0].details.totalTime-courseMinutes(play)*60-20)<=3);
});
test('진행: 두 번 누르면 한 단계만 가고, 멈춘 동안은 시간이 가지 않으며, 앞 단계로 돌아가면 남은 시간이 그대로다',()=>{
 const {s}=open();s.click('data-course-start');s.click('data-course-next');assert.equal(attr(s,'data-course-stage'),0,'시작하자마자 두 번째 누름');
 s.run(30000);assert.match(s.text(),/1:30/);s.click('data-course-pause');s.run(60000);assert.match(s.text(),/1:30/);assert.match(s.text(),/잠깐 멈췄어요/);
 s.click('data-course-pause');s.run(10000);assert.match(s.text(),/1:20/);
 s.click('data-course-next');s.click('data-course-next');assert.equal(attr(s,'data-course-stage'),1);s.run(5000);s.click('data-course-back');assert.match(s.text(),/1:20/);
});
test('규칙 바꾸기와 우리 반에 맞게: 고른 한 줄만 화면에 나온다. 한 번 더 하면 다음 규칙이 붙는다',()=>{
 const {s}=open();s.click(/어렵게/);assert.ok(s.text().includes(play.hard));s.click('data-course-start');assert.ok(s.text().includes(play.hard));
 for(let i=0;i<3;i++){s.run(40000);s.click('data-course-next');}
 assert.ok(!s.text().includes(play.changes[0]));s.click('data-course-change-next');assert.ok(s.text().includes(play.changes[0]));
 s.run(40000);s.click('data-course-next');s.run(1000);s.click('data-course-again');for(let i=0;i<3;i++){s.run(40000);s.click('data-course-next');}
 assert.ok(s.text().includes(play.changes[1]));
});
test('새로고침: 하던 단계와 지난 시간부터 이어 한다',()=>{
 const session=new Map<string,string>(),props={};const a=open(props,{session});a.s.click('data-course-start');a.s.run(40000);a.s.click('data-course-next');a.s.run(61000);
 const b=open(props,{session,start:a.s.now()+5000});const card=b.s.nodes().find(n=>'onResume' in n.props)!;assert.match(String(card.props.label),/2단계/);
 (card.props.onResume as Fn)();b.s.flush();assert.equal(attr(b.s,'data-course-stage'),1);assert.match(b.s.text(),/3:00|2:59|3:0/);
});
test('수업 중에는 큰 단추가 다음 ▶ 하나이고, 밖에서는 기록 없이 나갈 수 있다',()=>{
 for(const lesson of [true,false]){const {s}=open(lesson?{onNext(){}}:{});s.click('data-course-start');for(let i=0;i<4;i++){s.run(1000);s.click('data-course-next');}
  assert.equal(s.nodes().filter(n=>n.type==='button'&&'data-step-next' in n.props).length,1);assert.equal(/다음 ▶/.test(s.text()),lesson);assert.equal(/기록하지 않고 나가기/.test(s.text()),!lesson);}
});
test('목록 화면: 묶음마다 카드가 있고 누르면 그 활동이 열려 다시 이 화면으로 돌아온다',async()=>{
 const {CoursesPage}=await import('../src/presentation/CoursesPage');const page=nodesOf(await renderPage(createElement(CoursesPage),'/hub/courses'));
 const cards=page.filter(n=>'data-course-card' in n.attrs);assert.deepEqual(cards.map(n=>n.attrs['data-course-card']),COURSE_PACKS.flatMap(p=>coursesIn(p.id).map(c=>c.id)));
 for(const c of cards)assert.equal(c.attrs.href,`/play/${c.attrs['data-course-card']}?returnTo=%2Fhub%2Fcourses`);
 const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
 assert.ok(nodesOf(await renderPage(createElement(ActivityLibrary),'/hub')).some(n=>n.attrs.href==='/hub/courses'));
});
test('3차시 종목: 축구·농구·체조·멀리뛰기도 세 줄 규칙과 지켜볼 동작, 다시 할 기준이 있다',()=>{
 for(const id of ['soccer','basketball','gymnastics','longjump']){const s=SPORT_SERIES.find(x=>x.sport===id)!;assert.equal(s.lessons[0].level,'easy',id);
  for(const l of s.lessons){assert.equal(l.rules.length,3);assert.match(l.watch,/가$/);assert.match(l.repeatIf,/요\.$/);}}
});
