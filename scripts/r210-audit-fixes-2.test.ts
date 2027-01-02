import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {app,bag} from './today-for-test';
import {DEFAULT_TODAY,advanceRun,buildTodayPlan,startRun,type TodayRun} from '../src/domain/todayLesson';
import {boardOpened,parseScreenScores,scoreOwner} from '../src/domain/classScreen';
import {buildTermSummary,inTerm,termMeta,termOfDay,termsIn} from '../src/domain/termSummary';
import {SPORT_EVENTS} from '../src/domain/sportsClassroom';
import {COURSES} from '../src/domain/courses/index';
import {MORE_BINGO_QUIZ} from '../src/domain/signature/bingoQuizMore';
import type {ClassProgress} from '../src/domain/classProgress';
import type {JourneyStamp} from '../src/domain/classJourney';

const read=(p:string)=>readFileSync(p,'utf8');
const COPY='physical_today_run_copy_v1',MIN=60_000,T0=new Date(2027,2,10,10,0).getTime();
const lesson=(cls='a'):TodayRun=>({...startRun(buildTodayPlan(DEFAULT_TODAY,7),T0),cls});
const title=(run:TodayRun)=>`${run.plan.stages[0].emoji} ${run.plan.stages[0].title}`;

test('탭을 닫아도 하던 오늘 수업을 잃지 않는다: 새 탭에서 이어 할지 묻고, 고르기 전에는 이어지지 않는다',async()=>{
 const first=await app('/today',{now:T0});first.click(/^▶ 수업 시작$/);const run=first.run()!;assert.ok(run);
 assert.ok(first.saved.getItem(COPY),'이 기기에도 한 벌 둔다');
 // 탭이 닫혔다: 이 탭의 저장소(sessionStorage)는 비고 기기 저장소만 남는다.
 const open=(now=T0+5*MIN,cls='a')=>app('/today?new=1',{now,cls,saved:bag(new Map([...Array(first.saved.length).keys()].map(i=>{const k=first.saved.key(i)!;return [k,first.saved.getItem(k)!] as [string,string];})))});
 const back=await open(),s=back.show();
 assert.equal(s.one('data-left-over')!.props['data-left-over'],'closed');assert.match(s.h1,/하던 수업이 있어요/);assert.deepEqual(s.big,['이어 하기']);assert.equal(back.run(),null,'고르기 전에는 이 탭의 수업이 아니다');
 const on=back.click(/^이어 하기$/);assert.equal(back.run()!.startedAt,run.startedAt);assert.equal(on.h1.trim(),title(run));assert.deepEqual(back.env.stack,['/today']);
 // 새 수업을 고르면 한 벌도 지우고, 잘못 눌렀으면 되돌린다.
 const fresh=await open();fresh.show();const setup=fresh.click(/^✨ 새 수업 시작$/);assert.match(setup.text,/▶ 수업 시작/);assert.equal(fresh.saved.getItem(COPY),null);
 fresh.click('data-undo');assert.equal(fresh.run()!.startedAt,run.startedAt);assert.ok(fresh.saved.getItem(COPY));
});

test('다음 반이 앞 반 수업을 모르고 이어받지 않는다: 다른 반이면 새 수업을 먼저, 다른 날이면 묻지 않는다',async()=>{
 const copy=(run:TodayRun)=>bag(new Map([[COPY,JSON.stringify(run)]]));
 const other=(await app('/today',{now:T0+5*MIN,cls:'b',saved:copy(lesson())})).show();
 assert.equal(other.one('data-left-over')!.props['data-left-over'],'class');assert.deepEqual(other.big,['✨ 새 수업 시작']);
 const late=(await app('/today',{now:T0+3*60*MIN,saved:copy(lesson())})).show();
 assert.equal(late.one('data-left-over')!.props['data-left-over'],'over');assert.deepEqual(late.big,['✨ 새 수업 시작']);
 const tomorrow=(await app('/today',{now:T0+24*60*MIN,saved:copy(lesson())})).show();
 assert.ok(!tomorrow.has('data-left-over'));assert.match(tomorrow.text,/▶ 수업 시작/);
 assert.ok(!(await app('/today',{now:T0,saved:bag(new Map([[COPY,'{깨진']]))})).show().has('data-left-over'),'깨진 값');
});

test('마친 수업은 남겨 두지 않고, 다른 탭에서 하는 수업의 것은 지우지 않는다',async()=>{
 const a=await app('/today',{now:T0});a.click(/^▶ 수업 시작$/);a.env.stack=['/today'];a.env.now+=MIN;a.click('data-end-here');
 assert.ok(a.run()!.finishedAt);assert.equal(a.saved.getItem(COPY),null);
 const mine=lesson(),theirs={...lesson(),startedAt:T0+30*MIN,stageStartedAt:T0+30*MIN},saved=bag(new Map([[COPY,JSON.stringify(theirs)]]));
 const b=await app('/today',{run:mine,now:T0+2*MIN,saved});b.click('data-end-here');assert.equal(JSON.parse(saved.getItem(COPY)!).startedAt,theirs.startedAt);
});

test('묻는 사이 다른 탭에서 그 수업이 끝났거나 바뀌었으면 옛 수업을 되살리지 않는다',async()=>{
 const shown=lesson(),saved=bag(new Map([[COPY,JSON.stringify(shown)]])),b=await app('/today',{now:T0+2*MIN,saved});assert.ok(b.show().has('data-left-over'));
 // 다른 탭에서 마쳤다: 이어 하기를 눌러도 끝난 수업이 살아나지 않고 새 계획이 나온다.
 saved.removeItem(COPY);const gone=b.click(/^이어 하기$/);assert.equal(b.run(),null);assert.equal(saved.getItem(COPY),null);assert.match(gone.text,/▶ 수업 시작/);
 // 다른 탭에서 다음 단계로 넘어갔다: 앞선 단계로 되돌리지 않는다.
 const s2=bag(new Map([[COPY,JSON.stringify(shown)]])),c=await app('/today',{now:T0+2*MIN,saved:s2});c.show();s2.setItem(COPY,JSON.stringify(advanceRun(shown,'done',T0+MIN)));c.click(/^이어 하기$/);assert.equal(c.run()!.index,1);
 // 그사이 다른 수업이 시작됐다: 새 수업을 골라도 그 수업의 한 벌은 지우지 않는다.
 const theirs=JSON.stringify({...shown,startedAt:T0+MIN,stageStartedAt:T0+MIN}),s3=bag(new Map([[COPY,JSON.stringify(shown)]])),d=await app('/today',{now:T0+2*MIN,saved:s3});d.show();s3.setItem(COPY,theirs);d.click(/^✨ 새 수업 시작$/);assert.equal(s3.getItem(COPY),theirs);
});

test('닫힌 수업과 다른 학년을 골라 왔으면 새 수업을 먼저 권하고 몇 학년 수업인지 적는다',async()=>{
 const run=lesson(),grade=['1~2학년','3~4학년군','5~6학년군'].find(g=>g!==run.plan.settings.grade)!;
 const s=(await app(`/today?grade=${encodeURIComponent(grade)}`,{now:T0+5*MIN,saved:bag(new Map([[COPY,JSON.stringify(run)]]))})).show();
 assert.equal(s.one('data-left-over')!.props['data-left-over'],'grade');assert.deepEqual(s.big,['✨ 새 수업 시작']);assert.match(s.text,/학년 수업이에요/);
});

test('수업 밖에서 쓴 점수판 점수는 반과 날짜가 같을 때만 이어진다',()=>{
 const owner=scoreOwner('a','2027-03-10'),saved={type:'target',stage:0,owner,scores:[3,5]};
 assert.deepEqual(parseScreenScores(saved,'target',0,owner),[3,5]);
 for(const next of [scoreOwner('b','2027-03-10'),scoreOwner('a','2027-03-11')]){assert.deepEqual(parseScreenScores(saved,'target',0,next),[0,0]);assert.equal(boardOpened(saved,'target',0,next),false);}
 assert.deepEqual(parseScreenScores({type:'target',scores:[3,5]},'target',0,owner),[0,0],'누구 것인지 모르는 예전 점수');
 assert.deepEqual(parseScreenScores({...saved,stage:7},'target',7,scoreOwner('b','x')),[3,5],'수업 중이면 단계로만 본다');
 assert.match(read('src/presentation/ClassScreenPage.tsx'),/JSON\.stringify\(\{type:id,stage,owner,scores:next,open\}\)/);
});

test('학기 정리는 학기마다 나뉜다',()=>{
 for(const [d,id] of [['2026-03-01','2026-1'],['2026-08-15','2026-1'],['2026-08-16','2026-2'],['2026-12-31','2026-2'],['2027-02-28','2026-2'],['2027-03-01','2027-1']])assert.equal(termOfDay(d).id,id,d);
 assert.equal(termOfDay('2027-01-05').label,'2026학년도 2학기');
 const at=(m:number,d:number)=>new Date(2026,m-1,d,10).getTime();
 const progress={version:2,plays:[{id:'x',at:at(4,1),play:'p1'},{id:'x',at:at(5,1),play:'p2'},{id:'y',at:at(10,1),play:'p3'}],votes:[{id:'x',at:at(4,1),vote:'up',play:'p1'},{id:'y',at:at(10,1),vote:'down',play:'p3'}],reasons:[]} as unknown as ClassProgress;
 const stamps:JourneyStamp[]=[{kind:'play',date:'2026-04-01'},{kind:'play',date:'2026-11-02'}];
 assert.deepEqual(termsIn(progress,stamps).map(t=>t.id),['2026-2','2026-1']);
 const sum=(id:string)=>{const d=inTerm(progress,stamps,id);return buildTermSummary(d.progress,d.stamps,()=>undefined);};
 const one=sum('2026-1'),two=sum('2026-2');
 assert.deepEqual([one.plays,one.votes,one.stamps,one.days,one.to],[2,1,1,2,'2026-05-01']);assert.deepEqual([two.plays,two.votes,two.stamps,two.from],[1,1,1,'2026-10-01']);
 const rows=termMeta(two,'1반',x=>x,'플로어볼 1/3차시','2026학년도 2학기');
 assert.deepEqual(rows[1],['학기','2026학년도 2학기']);assert.equal(rows.at(-1)![0],'종목 연속 차시(지금까지)');assert.equal(termMeta(two,'1반',x=>x)[1][0],'기간');
});

test('앱에 없는 기능을 하라고 적지 않는다',()=>{
 const text=JSON.stringify(SPORT_EVENTS);
 assert.doesNotMatch(text,/점수 숫자를 누르면|DJ 모드/);
 assert.ok(MORE_BINGO_QUIZ.every((q:unknown)=>!/한 팀이 코트에 서는/.test(JSON.stringify(q))),'앱의 배구 자료는 9인제라 6명만 정답일 수 없다');
});

test('운동장에서만 하는 활동은 더위·번개·미세먼지 안내를 모두 적는다',()=>{
 const outside=COURSES.filter(c=>c.spaces.length===1&&c.spaces[0]==='운동장');assert.ok(outside.length>=6);
 for(const c of outside)assert.ok(c.safety.some(s=>/덥/.test(s)&&/번개/.test(s)&&/미세먼지/.test(s)),c.id);
});

test('그림만 있는 단추에 이름이 있고, 놀이 화면과 없는 주소 화면에도 본문 구역이 있다',()=>{
 for(const [file,names] of [['src/presentation/components/admin/QuickStart.tsx',['닫기']],['src/presentation/components/LessonPlanGeneratorV2.tsx',['고른 활동 빼기']],['src/presentation/GameHub.tsx',['별명 바꾸기']]] as const)for(const name of names)assert.ok(read(file).includes(`aria-label="${name}"`),file);
 assert.match(read('src/presentation/TemplateBuilder.tsx'),/번째 버튼 위로 옮기기[\s\S]*번째 버튼 아래로 옮기기/);
 assert.match(read('src/presentation/GamePlayPage.tsx'),/<div role="main" className=\{`warm-game gameplay-page/);assert.doesNotMatch(read('src/presentation/components/minigames/signature/SignaturePlay.tsx'),/<main/,'본문 구역은 하나만 둔다');
 assert.match(read('src/App.tsx'),/const NotFound[\s\S]*return <main /);
});

test('지우기와 개인정보 글은 실제로 하는 일을 적는다',()=>{
 const page=read('src/presentation/ClassProgressPage.tsx'),privacy=read('src/presentation/PrivacyPage.tsx');
 assert.match(page,/‘\{className\}’의 판 수·반응·활동 발자국을 모두 지울까요\? 다른 반 기록과/);assert.doesNotMatch(page,/이 기기에 남은 반응과 활동 발자국을 모두/);
 assert.match(privacy,/임시 계정이 하나 만들어집니다[^<]*저절로 지워지지는 않고/);assert.match(privacy,/하던 "오늘 수업"의 순서와 시각/);
});

test('인쇄용 새 창에 글로 적은 스크립트를 넣지 않는다(막는 CSP에서도 인쇄 창이 열린다)',()=>{
 const src=read('src/application/documentExport.ts');assert.doesNotMatch(src,/<script>/);assert.match(src,/w\.onload=\(\)=>w\.print\(\)/);
});
