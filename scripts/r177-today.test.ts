// 오늘 수업의 진행 화면과 끝 화면(round 177): 넘어가는 단추는 '다음 ▶' 하나, 끝 화면은 반응 한 번·새 수업 짜기·처음으로만.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {T0,app,at,textIn,walk,type Drawn} from './today-for-test';
import {mainOf} from '../src/domain/todayMains';
import {reasonsForVote,setReasons} from '../src/domain/classProgress';
import {DEFAULT_TODAY,GYM_SPACE,TODAY_GRADES,addExtraMain,advanceRun,buildTodayPlan,currentStage,endRun,keepRun,lowRainTargets,markBegun,otherMains,parseRun,restartLesson,stageBegun,startRun,stepStatus,swapLowToSpace,swapMainKind,swapToSpace,CLASSROOM_SPACE,FIELD_SPACE,rainCandidates,type TodayGrade,type TodayRun} from '../src/domain/todayLesson';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const json=(x:unknown)=>JSON.parse(JSON.stringify(x));
const MID:TodayGrade='3~4학년군',LOW:TodayGrade='1~2학년';
const lesson=(grade:TodayGrade=MID,space=GYM_SPACE):TodayRun=>({...startRun(buildTodayPlan({...DEFAULT_TODAY,grade,space},7),T0),cls:'a'});
const statuses=(r:TodayRun)=>r.results.map(x=>x.status);
type App=Awaited<ReturnType<typeof app>>;
type Screen=ReturnType<App['show']>;
/** 접힌 칸 안에 있는 단추와 링크를 뺀, 바로 보이는 것. */
const shownFirst=(s:Screen)=>{const folded=new Set<Drawn>(s.all.filter(n=>n.tag==='details').flatMap(d=>walk(d.kids).filter(n=>n.tag!=='summary')));return s.all.filter(n=>['button','a','summary'].includes(n.tag)&&!folded.has(n)).map(n=>textIn(n).trim());};
const inside=(s:Screen,attr:string)=>textIn(s.one(attr)!);

// ── 이 단계를 했는지는 앱이 정한다 ─────────────────────────

test('본게임을 열자마자 넘기면 건너뛴 것이고, 시작했거나 기록한 판이 있으면 한 것이다',()=>{
 const main=advanceRun(lesson(),'done',at(6)),id=currentStage(main)!.gameId!;
 assert.equal(stepStatus(main,[]),'skipped');
 assert.equal(stepStatus(markBegun(main,at(7)),[]),'done');
 assert.equal(stepStatus(main,[{id,at:at(9)}]),'done');
 // 앞 단계에서 시작한 때나 이 단계 전에 한 판은 세지 않는다.
 const begun=markBegun(lesson(),at(1));assert.ok(stageBegun(begun));
 const next=advanceRun(begun,stepStatus(begun,[]),at(6));assert.deepEqual(statuses(next),['done']);assert.equal(stageBegun(next),false);assert.equal(stepStatus(next,[{id,at:at(3)}]),'skipped');
 // 활동이 없는 돌아보기는 그 화면에서 넘기면 한 것이다.
 let r=main;while(currentStage(r)!.kind!=='reflect')r=advanceRun(r,'done',at(35));assert.equal(stepStatus(r,[]),'done');
});

test('시작한 때는 저장했다 읽어도 남고, 깨진 값은 버리고, 처음부터 다시 세도 시작한 것으로 남는다',()=>{
 const run=markBegun(lesson(),at(2));assert.equal(parseRun(json(run))!.begunAt,run.begunAt);
 for(const bad of ['x',-1,null,{}])assert.equal(parseRun({...json(run),begunAt:bad})?.begunAt,undefined,String(bad));
 assert.equal(markBegun(run,at(5)),run,'처음 시작한 때를 그대로 둔다');
 const again=restartLesson(markBegun(lesson(),at(9)),{now:at(12),rounds:0,lastPlayAt:0});if(again)assert.ok(stageBegun(again));
});

test('시작한 뒤 다른 활동으로 바꾸면 새 활동은 아직 시작하지 않은 것이다: 열지 않고 넘기면 건너뛴 것이고, 이어 하기 뒤에도 시작한 것은 남는다',()=>{
 const toMain=(r:TodayRun)=>{while(currentStage(r)!.kind!=='main')r=advanceRun(r,'done',at(r.index*6+6));return r;};
 const main=markBegun(toMain(lesson()),at(8));assert.equal(stepStatus(main,[]),'done');
 const kind=swapMainKind(main);assert.ok(kind);assert.equal(stepStatus(kind,[]),'skipped');
 const id=rainCandidates(main,CLASSROOM_SPACE).find(g=>g.id!==currentStage(main)!.gameId)!.id,rain=swapToSpace(main,id,CLASSROOM_SPACE);assert.equal(currentStage(rain)!.gameId,id);assert.equal(stepStatus(rain,[]),'skipped');
 assert.equal(stepStatus(markBegun(rain,at(9)),[]),'done','새 활동을 시작하면 한 것이다');
 // 1~2학년: 운동장 놀이를 교실로 바꾼 때도 같다.
 let seen=0;for(let seed=1;seed<40&&!seen;seed++){let r:TodayRun=startRun(buildTodayPlan({...DEFAULT_TODAY,grade:LOW,space:FIELD_SPACE},seed),T0);while(currentStage(r)&&currentStage(r)!.kind!=='reflect'){const begun=markBegun(r,r.stageStartedAt+1000),low=swapLowToSpace(begun,CLASSROOM_SPACE);if(currentStage(low)!.gameId!==currentStage(begun)!.gameId){assert.equal(stepStatus(low,[]),'skipped');seen++;}r=advanceRun(r,'done',at(r.index*6+6));}}
 assert.ok(seen,'바뀌는 놀이가 있는 수업을 하나는 본다');
 assert.ok(stageBegun(keepRun(main,{now:at(60*24),cls:'a'})),'다음 날 이어 해도 시작한 본게임이다');
 for(const bad of [3,{},null])assert.equal(parseRun({...json(main),begunGame:bad}),null);
 const other=otherMains(main)[0].id,end=advanceRun(markBegun(addExtraMain(main,other),at(10),other),'done',at(11));assert.equal(end.results.at(-1)!.game,other);assert.deepEqual(parseRun(json(end)),json(end));assert.equal(parseRun({...json(end),results:json(end.results).map((x:object)=>({...x,game:'없는 게임'}))}),null);
 assert.equal(advanceRun(main,'done',at(11)).results.at(-1)!.game,undefined,'계획한 본게임을 시작했으면 따로 적지 않는다');
});

// ── '다음 ▶' 하나 ─────────────────────────────

test("진행 화면: 열기·다음 ▶·수업 끝내기만 바로 보이고, 채운 단추는 하나다. 나머지는 닫힌 '바꾸기'에 있다",async()=>{
 let seen=0;
 for(const {id:grade} of TODAY_GRADES)for(let run=lesson(grade);currentStage(run)!.kind!=='reflect';run=advanceRun(run,'done',at(run.index*7+7))){
  const s=(await app('/today',{run,now:run.stageStartedAt+60_000})).show(),where=`${grade} ${currentStage(run)!.title}`;
  assert.deepEqual(shownFirst(s).map(t=>t.replace(/^▶ .+ 열기$/,'▶ 열기')),['▶ 열기','다음 ▶','수업 끝내기',run.index<=run.plan.stages.findIndex(x=>x.kind==='main')||grade===LOW&&lowRainTargets(run).length?'바꾸기 비 · 끝나는 시각':'바꾸기 끝나는 시각'],where);assert.equal(s.big.length,1,where);
  const fold=s.one('data-stage-change')!;assert.equal(fold.tag,'details');assert.equal(fold.props.open,undefined,'저절로 열지 않는다');
  assert.match(textIn(fold),/수업 끝나는 시각[^]*−5분[^]*\+5분[^]*오늘 수업 그만하고 새로 짜기/,where);
  assert.doesNotMatch(s.text,/건너뛰기|다음 단계 ▶|마치기/,where);seen++;
 }
 assert.ok(seen>=9);
 // 비 오는 날 바꾸기도 그 안에 있다.
 const field={...startRun(buildTodayPlan({...DEFAULT_TODAY,grade:MID,space:'운동장'},7),T0),cls:'a'};
 const s=(await app('/today',{run:field,now:at(1)})).show();if(/비/.test(s.text))assert.match(inside(s,'data-stage-change'),/비/);
});

test('다음 ▶: 시작하지 않고 넘기면 건너뛴 것으로, 활동 화면에서 시작했으면 한 것으로 남는다',async()=>{
 const run=lesson(),id=currentStage(run)!.gameId!;
 const a=await app('/today',{run,now:at(1)});a.click('data-lesson-next');assert.deepEqual(statuses(a.run()!),['skipped']);assert.match(a.path(),/^\/play\//);
 // 활동 화면: 열기만 한 것(ready)은 시작이 아니다.
 for(const [phase,want] of [['ready','skipped'],['playing','done'],['result','done'],['recorded','done']] as const){
  const b=await app(`/play/${id}`,{run,now:at(1)});let recorded=0;b.env.activity={gameId:id,phase,record:()=>{recorded++;}};b.show('components/TodayLessonBar');
  b.click(/^다음 ▶$/);if(phase==='playing'){assert.equal(b.run()!.index,0,'하는 중이면 먼저 묻는다');b.env.now+=1000;b.click('data-lesson-next');}
  assert.equal(b.run()!.index,1,phase);assert.deepEqual(statuses(b.run()!),[want],phase);assert.equal(recorded,phase==='recorded'?0:1,`${phase}: 기록은 활동이 정한다`);
 }
});

test("확인을 받아야 남는 결과(활동이 스스로 남길 수 없는 것)는 넘어가기 전에 한 번 묻는다. 스스로 남길 수 있으면 묻지 않는다",async()=>{
 const run=lesson(),id=currentStage(run)!.gameId!,a=await app(`/play/${id}`,{run,now:at(1)});
 a.env.activity={gameId:id,phase:'result'};a.show('components/TodayLessonBar');const s=a.click(/^다음 ▶$/);
 assert.equal(a.run()!.index,0);assert.match(s.text,/아직 기록하지 않았어요\. 그냥 넘어가면 기록되지 않아요/);
 a.env.now+=1000;a.click('data-lesson-next');assert.equal(a.run()!.index,1);
});

test('빠르게 두 번 눌러도 한 단계만 넘어가고, 1초 뒤에는 다시 눌린다. 돌아보기로 넘어갈 때 같은 주소를 두 번 쌓지 않는다',async()=>{
 let run=lesson();while(currentStage(run)!.kind!=='cooldown')run=advanceRun(run,'done',at(run.index*10+6));
 const a=await app('/today',{run,now:at(33)});a.click('data-lesson-next');const i=a.run()!.index;assert.equal(currentStage(a.run()!)!.kind,'reflect');assert.deepEqual(a.env.stack,['/today']);
 a.click('data-lesson-finish');assert.equal(a.run()!.index,i);assert.equal(a.run()!.finishedAt,undefined,'이어 누른 것은 버린다');
 a.env.now+=1000;const end=a.click('data-lesson-finish');assert.ok(a.run()!.finishedAt);assert.match(end.h1,/오늘 수업을 마쳤어요/);assert.deepEqual(a.env.stack,['/today']);
});

test("수업 끝내기: 하던 단계는 '다음 ▶'과 같은 규칙으로 남기고, 못 한 단계는 건너뛴 것으로 남긴다",async()=>{
 const main=advanceRun(lesson(),'done',at(6));
 const a=await app('/today',{run:main,now:at(20)});a.click('data-end-here');assert.deepEqual(statuses(a.run()!),['done','skipped','skipped','skipped']);
 const b=await app('/today',{run:markBegun(main,at(8)),now:at(20)});b.click('data-end-here');assert.deepEqual(statuses(b.run()!),['done','done','skipped','skipped']);
});

test("끝까지 한 1~2학년 놀이는 '오늘 수업' 화면에서 넘어가거나 마쳐도 한 번 남는다",async()=>{
 for(const button of ['data-lesson-next','data-end-here']){
  let run=lesson(LOW);run=advanceRun(run,'done',at(4));const id=currentStage(run)!.gameId!;
  const a=await app('/today',{run:markBegun(run,at(5)),now:at(8)});a.env.low={rounds:1,done:[0,1],recorded:false};assert.match(a.show().text,/1번 했어요/);
  a.click(button);assert.deepEqual(a.env.plays.map(p=>p.id),[id],button);assert.equal(a.env.low.recorded,true);assert.equal(a.run()!.results[1].status,'done');
  // 놀이 화면에서 이미 기록했으면 또 남기지 않는다.
  const b=await app('/today',{run:markBegun(run,at(5)),now:at(8)});b.env.low={rounds:1,done:[0,1],recorded:true};b.click(button);assert.deepEqual(b.env.plays,[]);
 }
});

test('하다가 비가 와서 놀이나 본게임을 바꿔도, 앞에서 한 판은 남고 그 단계는 한 것이다',async()=>{
 // 1~2학년: 끝까지 한 놀이의 단계는 그대로 두고 남은 놀이만 바꾼다.
 let low=lesson(LOW,FIELD_SPACE);low=advanceRun(low,'done',at(4));const id=currentStage(low)!.gameId!,a=await app('/today',{run:markBegun(low,at(5)),now:at(8)});a.env.low={rounds:1,done:[0,1],recorded:false};a.show();
 a.click(/교실로 바꾸기/);assert.deepEqual(a.env.plays.map(p=>p.id),[id]);assert.equal(currentStage(a.run()!)!.gameId,id);assert.notEqual(a.run()!.plan.settings.space,FIELD_SPACE);
 a.env.now+=1000;a.click('data-lesson-next');assert.equal(a.run()!.results[1].status,'done');
 // 본게임: 시계를 켜 둔 채 나와 바꾼 판도 남고, 새 게임을 하지 않고 넘어가도 '했어요'다.
 const main=advanceRun(lesson(MID,FIELD_SPACE),'done',at(6)),old=currentStage(main)!.gameId!,b=await app('/today',{run:markBegun(main,at(7)),now:at(12)});
 b.session.setItem('physical_class_clock_v1',JSON.stringify({id:old,stage:main.stageStartedAt,openedAt:at(7),total:600,left:600,startedAt:at(7),play:'p1',endAt:at(17)}));
 b.click('data-rain-open');b.click(new RegExp(rainCandidates(main,GYM_SPACE)[0].name));assert.deepEqual(b.env.plays.map(p=>p.id),[old]);assert.notEqual(currentStage(b.run()!)!.gameId,old);
 b.env.now+=1000;b.click('data-lesson-next');assert.equal(b.run()!.results[1].status,'done');assert.deepEqual(b.run()!.extraMains,[old]);
 // 수업을 그만하고 새로 짤 때도 하던 판은 남는다.
 const c=await app('/today',{run:markBegun(main,at(7)),now:at(12)});c.session.setItem('physical_class_clock_v1',JSON.stringify({id:old,stage:main.stageStartedAt,openedAt:at(7),total:600,left:600,startedAt:at(7),play:'p1',endAt:at(17)}));
 c.click(/그만하고 새로 짜기/);if(c.run())c.click(/^(네|그만|새로)/);assert.equal(c.run(),null);assert.deepEqual(c.env.plays.map(p=>p.id),[old]);
});

test("비가 와서 바꾼 본게임은 하기 전에 '한 판 더'라고 하지 않고, 끝 화면에는 정말 한 게임만 적는다",async()=>{
 const main=advanceRun(lesson(),'done',at(6)),old=currentStage(main)!.gameId!,id=rainCandidates(main,CLASSROOM_SPACE).find(g=>g.id!==old)!.id,run=swapToSpace(markBegun(main,at(7)),id,CLASSROOM_SPACE);
 const plays=[{id:old,at:at(10),play:'p1'}],a=await app('/today',{run,now:at(12)});a.env.plays=plays;const s=a.show();
 assert.equal(s.big[0]===`▶ ${mainOf(id)!.name} 열기`||s.buttons.some(b=>textIn(b)===`▶ ${mainOf(id)!.name} 열기`),true);assert.doesNotMatch(s.text,/🔁 한 판 더/);
 a.click('data-end-here');const list=textIn(walk([a.show().one('data-summary-more')!]).find(n=>n.props['aria-label']==='오늘 수업 순서')!);
 assert.ok(list.includes(`${mainOf(old)!.emoji} ${mainOf(old)!.name} · 했어요`),list);assert.ok(!list.includes(mainOf(id)!.name),list);
});

test('계획한 본게임 대신 다른 본게임을 시작만 하고 넘어갔으면 끝 화면과 반응은 그 게임이다',async()=>{
 const main=advanceRun(lesson(),'done',at(6)),planned=currentStage(main)!.gameId!,other=otherMains(main)[0].id,run=markBegun(addExtraMain(main,other),at(8),other);
 const a=await app('/today',{run,now:at(9)});a.click('data-end-here');const s=a.show(),list=textIn(walk([s.one('data-summary-more')!]).find(n=>n.props['aria-label']==='오늘 수업 순서')!);
 assert.ok(list.includes(`${mainOf(other)!.emoji} ${mainOf(other)!.name} · 기록 없이 넘겼어요`),list);assert.ok(!list.includes(mainOf(planned)!.name),list);
 (walk([s.one('data-lesson-vote')!]).filter(n=>n.tag==='button')[0].props.onClick as ()=>void)();assert.deepEqual(a.env.votes.map(v=>v.id),[other]);
});

test('넘어가는 말은 어느 화면에서나 다음 ▶ 하나다',()=>{
 const strip=(s:string)=>s.replace(/\/\*[^]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'').replace(/ \/\/ .*$/gm,'');
 for(const f of ['TodayLesson','ClassScreenPage','GamePlayPage','components/TodayLessonBar','components/LessonRound','components/LessonMainMore','components/TeacherQuickGuide','components/fun/ResultCeremony','components/minigames/signature/SignaturePlay','components/low/LowPlay','components/minigames/common/PhonePlayClass']){
  const src=strip(read(`src/presentation/${f}.tsx`));assert.doesNotMatch(src,/다음 단계 ▶|다음 단계로 가기|이번엔 <|했어요 · 다음|오늘 수업 마치기|여기서 수업 마치기/,f);
 }
});

// ── 끝 화면 ─────────────────────────────

/** 본게임을 한 판 기록하고 끝까지 마친 수업. */
const taught=(grade:TodayGrade=MID)=>{let run=lesson(grade);const plays:{id:string;at:number;play:string}[]=[];while(currentStage(run)){const s=currentStage(run)!,now=run.stageStartedAt+3*60_000;if(s.gameId&&(s.kind==='main'||s.kind==='play'))plays.push({id:s.gameId,at:now,play:`play-${run.index}`});run=advanceRun(run,s.gameId||s.kind==='reflect'?'done':'skipped',now+60_000);}return {run,plays,end:run.finishedAt!};};

test("끝 화면: 👍👎 한 번, 새 수업 짜기, 처음으로만 바로 보이고 나머지는 닫힌 '더보기'에 있다",async()=>{
 for(const {id:grade} of TODAY_GRADES){
  const {run,plays,end}=taught(grade),a=await app('/today',{run,now:end+1000});a.env.plays=plays;const s=a.show();
  assert.match(s.h1,/오늘 수업을 마쳤어요/);assert.deepEqual(s.big,['새 수업 짜기'],grade);
  assert.deepEqual(shownFirst(s).filter(t=>t!=='활동 발자국 보기'),['👍 또 할래요','👎 별로였어요','새 수업 짜기','처음으로','더보기'],grade);
  const fold=s.one('data-summary-more')!;assert.equal(fold.props.open,undefined);const more=textIn(fold);
  assert.match(more,/4단계 중|\d단계 중/,grade);assert.ok(more.includes(run.plan.reflection),grade);assert.match(more,/활동마다 따로 남기기/,grade);
  assert.equal((s.text.match(/잘 맞았나요/g)??[]).length,1+walk([fold]).filter(n=>n.props.className==='today-feedback').length,grade);
  if(grade!==LOW)assert.match(s.text,/활동 발자국이 \d칸 찼어요/);
 }
});

test('끝에서 한 번 누른 반응은 이 수업에서 한 본게임에 붙고, 다시 누르면 바뀌기만 한다',async()=>{
 const {run,plays,end}=taught(),a=await app('/today',{run,now:end+1000});a.env.plays=plays;const id=run.plan.stages.find(s=>s.kind==='main')!.gameId!;
 const up=(s:Screen)=>walk([s.one('data-lesson-vote')!]).filter(n=>n.tag==='button').map(n=>n.props['aria-pressed']);
 assert.deepEqual(up(a.show()),[false,false]);
 const press=(i:number)=>{(walk([a.show().one('data-lesson-vote')!]).filter(n=>n.tag==='button')[i].props.onClick as ()=>void)();return a.show();};
 let s=press(0);assert.deepEqual(up(s),[true,false]);assert.deepEqual(a.env.votes.map(v=>[v.id,v.vote,v.play]),[[id,'up','play-1']]);assert.match(inside(s,'data-lesson-vote'),/추천에 반영할게요/);
 press(0);assert.equal(a.env.votes.length,1,'같은 반응을 또 눌러도 그대로다');
 s=press(1);assert.deepEqual(up(s),[false,true]);assert.deepEqual(a.env.votes.map(v=>[v.id,v.vote]),[[id,'down']]);
 // 새로고침해도 누른 반응이 보인다.
 const b=await app('/today',{run:a.run(),now:end+60_000});b.env.plays=plays;b.env.votes=a.env.votes;assert.deepEqual(up(b.show()),[false,true]);
});

test('끝에서 반응을 바꾸면 앞 반응에 고른 이유는 빠지고 메모는 남는다',async()=>{
 const {run,plays,end}=taught(),a=await app('/today',{run,now:end+1000});a.env.plays=plays;
 const press=(i:number)=>{(walk([a.show().one('data-lesson-vote')!]).filter(n=>n.tag==='button')[i].props.onClick as ()=>void)();return a.show();};
 press(0);const id=a.env.votes[0].id;a.env.reasons=json(setReasons({version:2,plays:a.env.plays,votes:a.env.votes,reasons:[]} as never,id,'play-1',[reasonsForVote('up')[0].id],'메모',end)).reasons;
 press(1);const left=a.env.reasons as {reasons:string[];note?:string}[];assert.equal(left.length,1);assert.deepEqual([left[0].reasons,left[0].note],[[],'메모']);
});

test('한 판 더로 다른 본게임까지 했으면 두 게임에 함께 남긴다. 계획만 하고 하지 않은 본게임에는 남기지 않는다',async()=>{
 const base=advanceRun(lesson(),'done',at(6)),planned=currentStage(base)!.gameId!,other=otherMains(base)[0].id,extra=addExtraMain(base,other);
 const finish=(r:TodayRun)=>endRun(r,at(30),'done');
 const both=await app('/today',{run:finish(extra),now:at(31)});both.env.plays=[{id:planned,at:at(10),play:'p1'},{id:other,at:at(20),play:'p2'}];
 const vote=(a:App)=>{(walk([a.show().one('data-lesson-vote')!]).filter(n=>n.tag==='button')[0].props.onClick as ()=>void)();a.show();return a.env.votes.map(v=>[v.id,v.play]);};
 assert.deepEqual(vote(both).sort(),[[other,'p2'],[planned,'p1']].sort());
 const only=await app('/today',{run:finish(extra),now:at(31)});only.env.plays=[{id:other,at:at(20),play:'p2'}];assert.deepEqual(vote(only),[[other,'p2']]);
 assert.ok(mainOf(other));
});

test('아무것도 하지 않은 수업에는 반응을 묻지 않고, 준비운동만 했으면 준비운동에 남긴다',async()=>{
 const none=await app('/today',{run:endRun(lesson(),at(1),'skipped'),now:at(2)});assert.ok(!none.show().has('data-lesson-vote'));assert.match(none.show().text,/새 수업 짜기/);
 const run=endRun(advanceRun(lesson(),'done',at(6)),at(8),'skipped'),warm=await app('/today',{run,now:at(9)});
 (walk([warm.show().one('data-lesson-vote')!]).filter(n=>n.tag==='button')[0].props.onClick as ()=>void)();assert.deepEqual(warm.env.votes.map(v=>v.id),[run.plan.stages[0].gameId]);
});

test('반이 여럿이면 어느 반의 반응인지 적고, 저장이 막히면 접지 않고 바로 알린다',async()=>{
 const {run,plays,end}=taught(),a=await app('/today',{run,now:end+1000});a.env.plays=plays;assert.match(inside(a.show(),'data-lesson-vote'),/오늘 수업, 우리 반에 잘 맞았나요/);
 a.env.also=[{id:'b',name:'2반'}];assert.match(inside(a.show(),'data-lesson-vote'),/오늘 수업, ‘우리 반’에 잘 맞았나요/);
 a.env.saveFailed=true;const s=a.show(),fold=new Set(walk([s.one('data-summary-more')!]));assert.ok(s.all.some(n=>!fold.has(n)&&/저장/.test(textIn(n))&&n.props.role),'알림이 더보기 밖에 있다');
});

test("처음으로는 첫 화면으로 가고, 새 수업 짜기는 새 계획을 보여 준다",async()=>{
 const {run,end}=taught(),a=await app('/today',{run,now:end+1000});assert.equal(a.show().links.find(n=>textIn(n)==='처음으로')!.props.to,'/');
 const s=a.click(/^새 수업 짜기$/);assert.equal(a.run(),null);assert.match(s.big[0],/^▶ 수업 시작$/);
});

test('막대: 단계 이름은 오늘 수업으로 가는 길이고, 하는 중에는 눌리지 않는다. 휴대폰에서는 두 줄이 막대 안에 들어간다',async()=>{
 const run=lesson(),id=currentStage(run)!.gameId!,a=await app(`/play/${id}`,{run,now:at(1)});
 a.env.activity={gameId:id,phase:'ready'};assert.equal(a.show('components/TodayLessonBar').one('data-lesson-home')!.props.to,'/today');
 a.env.activity={gameId:id,phase:'playing'};assert.ok(!a.show('components/TodayLessonBar').has('data-lesson-home'));
 // 끝 화면이 스스로 '다음 ▶'을 보여 주면 막대에는 없다.
 a.env.activity={gameId:id,phase:'recorded',ownsNext:true};assert.ok(!a.show('components/TodayLessonBar').has('data-lesson-next'));
 const css=read('src/presentation/components/TodayLessonBar.css'),phone=css.slice(css.indexOf('.today-bar-info{flex-direction:column'));
 assert.match(phone,/\.today-bar a\.today-bar-label\{line-height:1\.4\}/);assert.match(phone,/a\.today-bar-label::after\{content:"";position:absolute;inset:0\}/);
});
