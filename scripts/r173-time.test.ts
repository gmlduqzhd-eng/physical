// 수업 시간 맞추기: 준비·정리운동을 계획한 시간만큼 하기, 앞 반 수업이 남아 있을 때 묻기, 스트레칭 여덟 동작.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {DEFAULT_TODAY,GYM_SPACE,TODAY_GRADES,TODAY_MINUTES,addExtraMain,advanceRun,buildTodayPlan,currentStage,endRun,isLowStage,isPacedStage,isStaleRun,keepRun,lastStagePlayAt,leftOverReason,lowStageRounds,mainCandidates,pacedRounds,parseRun,plannedLessonPath,resumeRun,runSeconds,stagePlanText,stageRepeat,stageRepeatText,startRun,type TodayRun} from '../src/domain/todayLesson';
import {STRETCH_LEAD_SECONDS,STRETCH_POSES,STRETCH_SECONDS,breathStep,stretchFlipped,stretchResult,stretchRunSeconds,stretchSpeech} from '../src/domain/stretchPoses';
import {normalizeGameResultDetails} from '../src/domain/gameResultDetails';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {PHONE_PLAY_BY_ID} from '../src/domain/phonePlayCatalog';
import {phoneAgain} from '../src/application/playResumePhone';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const MIN=60_000,T0=new Date(2026,10,23,9,0).getTime();
const at=(m:number)=>T0+m*MIN;
const upper={...DEFAULT_TODAY,grade:'3~4학년군' as const,space:GYM_SPACE};
/** 준비운동 단계에서 시작한 수업(계획 시간만 바꾼다). */
const warmup=(minutes:number,rest:Partial<TodayRun>={}):TodayRun=>{
 const plan=buildTodayPlan(upper,7);
 return {...startRun({...plan,stages:plan.stages.map((s,i)=>i?s:{...s,minutes})},T0),...rest};
};
const id=(run:TodayRun)=>currentStage(run)!.gameId!;
/** 큰 단추만 따라갔을 때 몇 번 하고 넘어가는지. once는 한 번에 걸리는 시간(초), wait은 처음 줄 서는 시간. */
const follow=(minutes:number,once:number,wait=0)=>{
 const run=warmup(minutes),plays:{id:string;at:number}[]=[];let now=T0+wait*1000;
 for(let n=1;n<=9;n++){now+=once*1000;plays.push({id:id(run),at:now});if(!stageRepeat(run,plays,now+5000)!.again)return {times:n,minutes:(now-T0)/MIN};}
 return {times:99,minutes:99};
};

test('준비·정리운동: 5·6·7분 계획이면 큰 단추만 따라가도 두 번 하고, 쓴 시간은 계획과 2분 안쪽으로 맞는다',()=>{
 for(const minutes of [5,6,7])for(const once of [150,160,177,184]){
  const r=follow(minutes,once);
  assert.equal(r.times,2,`${minutes}분 계획, 한 번 ${once}초`);assert(Math.abs(r.minutes-minutes)<=2,`${minutes}분 계획, 한 번 ${once}초 → ${r.minutes}분`);
  assert.equal(pacedRounds({minutes}),2);
 }
 // 실제 계획에 쓰는 시간에서도 같다(30·40·45분 수업 모두).
 for(const g of TODAY_GRADES)for(const m of TODAY_MINUTES)for(const st of buildTodayPlan({...DEFAULT_TODAY,grade:g.id,minutes:m},5).stages)if(isPacedStage(st))assert.equal(follow(st.minutes,165).times,2,`${g.id} ${m}분 ${st.kind}`);
});

test('줄 서는 데 오래 걸렸거나 시간을 다 썼으면 곧바로 다음 단계를 권한다',()=>{
 for(const minutes of [5,6,7]){
  const run=warmup(minutes),done=T0+300_000+165_000;
  assert.equal(stageRepeat(run,[{id:id(run),at:done}],done)!.again,false,`${minutes}분 계획에 줄 서기 5분`);
 }
 // 줄 서는 데 1분 반쯤 걸린 것은 한 번에 걸린 시간으로 치지 않는다(두 번 할 시간이 있다).
 assert.equal(follow(6,165,90).times,2);assert.equal(follow(7,165,120).times,2);
 const run=warmup(6),plays=[{id:id(run),at:at(3)}];
 assert.deepEqual(stageRepeat(run,plays,at(3)),{again:true,used:false,minutes:3,fits:true});
 assert.equal(stageRepeatText(currentStage(run)!,stageRepeat(run,plays,at(3))!),'⏱ 3분 했어요 · 계획 6분. 한 번 더 하면 딱 맞아요');
 // 결과 카드를 띄워 둔 채 시간이 지나면 권하는 것이 바뀐다.
 const late=stageRepeat(run,plays,at(6))!;assert.deepEqual([late.again,late.used],[false,true]);
 assert.equal(stageRepeatText(currentStage(run)!,late),'계획한 6분을 다 썼어요');
 assert.match(stageRepeatText(currentStage(run)!,stageRepeat(run,plays,at(5))!),/이만하면 충분해요$/);
 // 아주 짧게 끝난 판이면 딱 맞는다고 하지 않는다.
 assert.match(stageRepeatText(currentStage(run)!,stageRepeat(run,[{id:id(run),at:at(1)}],at(1))!),/한 번 더 할 시간이 있어요$/);
});

test('아직 안 한 단계·본게임·돌아보기·그림 놀이에는 이 규칙을 쓰지 않는다(저마다의 규칙이 그대로다)',()=>{
 const run=warmup(6);
 assert.equal(stageRepeat(run,[],at(3)),null);assert.equal(stageRepeat(run,[{id:'stretch-other',at:at(2)}],at(3)),null);
 const main=advanceRun(run,'done',at(6));assert.equal(stageRepeat(main,[{id:id(main),at:at(10)}],at(10)),null);
 const low=startRun(buildTodayPlan({...DEFAULT_TODAY,grade:'1~2학년',space:GYM_SPACE},5),T0);
 assert(isLowStage(currentStage(low)!));assert.equal(stageRepeat(low,[{id:id(low),at:at(2)}],at(2)),null);assert(lowStageRounds(currentStage(low)!)>=2);
});

test('계획 글과 안내 글은 규칙과 같은 말을 한다',()=>{
 for(const minutes of [5,6,7])assert.equal(stagePlanText(currentStage(warmup(minutes))!),`한 번 약 3분 · 2번 · 약 ${minutes}분`);
 for(const file of ['src/domain/todayLesson.ts','src/presentation/TodayLesson.tsx'])assert.doesNotMatch(read(file),/2~3번 되풀이|2~3분쯤/,file);
 // 결과 카드와 '오늘 수업' 화면이 같은 규칙 하나를 쓴다.
 for(const file of ['src/presentation/TodayLesson.tsx','src/presentation/components/LessonAgainCard.tsx'])assert.match(read(file),/stageRepeat\(run,/,file);
 assert.match(read('src/presentation/GamePlayPage.tsx'),/\{lessonStage&&todayRun&&<LessonAgainCard run=\{todayRun\}/);
});

test("준비물 없는 놀이의 '한 번 더'는 방금 고른 시간·방법을 이어받아 첫 과제부터 새로 시작한다",()=>{
 const play=PHONE_PLAY_BY_ID.get('phone-play-010')!;
 // 반 전체 진행이 기록 화면(3)까지 가서 적어 둔 것과 같은 꼴이다.
 const saved={step:3,data:{mode:'class',taskSeconds:45,seated:true,level:'추가 도전',sound:false,pace:1.3,movedMs:9000,bingo:Array(9).fill(true),seed:1}};
 const next=phoneAgain(saved,play,77);
 assert(next,'진행 설정을 읽지 못했다');
 assert.deepEqual([next.round,next.movedMs,next.seed,next.taskSeconds,next.seated,next.level,next.pace,next.sound,next.bingo.some(Boolean)],[0,0,77,45,true,'추가 도전',1.3,false,false]);
 // 판마다 씨앗의 홀짝이 바뀌고(몸짓 전달의 순서가 바뀐다), 다시 읽을 수 있는 크기다.
 for(const seed of [0,1,12,999_999_999])for(let i=0;i<20;i++){const again=phoneAgain({...saved,data:{...saved.data,seed}},play)!;assert.equal(again.seed%2,seed%2?0:1);assert(phoneAgain({...saved,data:{...saved.data,seed:again.seed}},play));}
 assert.equal(phoneAgain({step:1,data:{...saved.data,mode:'device'}},play),null);assert.equal(phoneAgain({...saved,data:{...saved.data,taskSeconds:999}},play),null);
 // 결과 카드가 이 설정을 놀이 화면이 지우기 전에 읽어 두고, 다시 할 때 시작 화면을 건너뛴다.
 const page=read('src/presentation/GamePlayPage.tsx');assert.match(page,/lastPhone\.current=.*loadPlayResume/);assert.match(page,/if\(phone&&again\?\.phone\)return <PhonePlayAgain /);
 // 방금 한 놀이와 같은 파일에서 가져온다: 따로 받으면 그사이 인터넷이 끊겼을 때 못 연다.
 const lazy=read('src/presentation/components/minigames/lazyActivities.tsx'),from=(name:string)=>new RegExp(`const ${name} = lazyWithRetry\\(\\(\\) => import\\('([^']+)'\\)`).exec(lazy)?.[1];
 assert.equal(from('PhonePlay'),'./common/PhonePlay');assert.equal(from('PhonePlayAgain'),from('PhonePlay'));
});

/* ── 종이 울려도 마치지 않은 앞 수업 ── */
const total=(run:TodayRun)=>run.plan.stages.reduce((a,s)=>a+s.minutes,0);
const inMain=(rest:Partial<TodayRun>={}):TodayRun=>({...advanceRun(startRun(buildTodayPlan(upper,7),T0),'done',at(6)),...rest});

test('다른 반을 고르면 앞 반 수업으로 보고, 반을 모르거나 같으면 묻지 않는다',()=>{
 const run=inMain({cls:'a'});
 assert.equal(leftOverReason(run,{now:at(10),cls:'b'}),'class');
 assert.equal(leftOverReason(run,{now:at(10),cls:'a'}),null);assert.equal(leftOverReason(inMain(),{now:at(10),cls:'b'}),null,'예전에 저장한 수업');
 assert.equal(leftOverReason(run,{now:at(10)}),null);
 // 이어 하기를 누르면 지금 반의 수업이 되어 다시 묻지 않고, 또 반을 바꾸면 새로 묻는다.
 const kept=keepRun(run,{now:at(10),cls:'b'});
 assert.equal(leftOverReason(kept,{now:at(11),cls:'b'}),null);assert.equal(leftOverReason(kept,{now:at(11),cls:'a'}),'class');
 // 끝난 수업(정리 화면)에서 반을 바꾸는 것은 상관없다.
 assert.equal(leftOverReason(endRun(run,at(20)),{now:at(90),cls:'b'}),null);
});

test('계획보다 5분 넘게 지났고 5분 넘게 아무 일도 없었을 때만 앞 수업으로 본다',()=>{
 const run=inMain({cls:'a'}),plan=total(run),q=(now:number,lastPlayAt=0,r=run)=>leftOverReason(r,{now,cls:'a',lastPlayAt});
 assert.equal(q(at(plan+4)),null);assert.equal(q(at(plan+5)),'over');
 // 방금 한 판을 기록했거나 단계를 넘겼으면 아직 하는 수업이다.
 assert.equal(q(at(plan+20),at(plan+16)),null);assert.equal(q(at(plan+20),at(plan+15)),'over');
 assert.equal(q(at(plan+20),0,advanceRun(run,'done',at(plan+18))),null);
 // 5분보다 긴 게임을 하다 돌아온 수업: 시작한 때부터 10분까지는 하고 있는 것으로 본다.
 const game={...run,playedAt:at(plan+10)};assert.equal(q(at(plan+19),0,game),null);assert.equal(q(at(plan+20),0,game),'over');
});

test("'이어 하기' 뒤에는 남은 계획만큼 다시 세고, 그동안은 같은 까닭으로 묻지 않는다",()=>{
 const run=inMain({cls:'a'}),now=at(56),kept=keepRun(run,{now,cls:'a',lastPlayAt:at(20)});
 assert.equal(kept.keptAt,now);assert.equal(leftOverReason(kept,{now,cls:'a'}),null);
 const rest=run.plan.stages.slice(run.index).reduce((a,s)=>a+s.minutes,0);
 for(const m of [1,6,15,rest+4])assert.equal(leftOverReason(kept,{now:now+m*MIN,cls:'a'}),null,`${m}분 뒤`);
 assert.equal(leftOverReason(kept,{now:now+(rest+5)*MIN,cls:'a'}),'over','이어 한 수업도 또 남겨지면 다시 묻는다');
 // 오래 비웠던 수업은 단계 시간을 처음부터 세고(지금 56분째가 되지 않게), 잠깐 비운 수업은 그대로 둔다.
 assert.equal(kept.stageStartedAt,now);
 assert.equal(keepRun(run,{now,cls:'a',lastPlayAt:at(50)}).stageStartedAt,run.stageStartedAt);
 // 돌아보기만 남았어도 이어 한 뒤 10분은 묻지 않는다.
 const last=advanceRun(advanceRun(run,'done',at(30)),'done',at(36)),held=keepRun(last,{now,cls:'a'});
 assert.equal(leftOverReason(held,{now:now+14*MIN,cls:'a'}),null);
});

test('다른 날 하던 수업은 앞 수업으로 또 묻지 않고, 이어 하면 지금 반의 오늘 수업이 된다',()=>{
 const run=inMain({cls:'a'}),next=at(24*60);
 assert.equal(leftOverReason(run,{now:next,cls:'a'}),null);assert.equal(leftOverReason(run,{now:next,cls:'b'}),null);
 const kept=keepRun(run,{now:next,cls:'b'});assert.equal(kept.cls,'b');assert.equal(isStaleRun(kept,next),false);assert.equal(kept.recordsSince,run.startedAt);
 for(const m of [0,5,9])assert.equal(leftOverReason(kept,{now:next+m*MIN,cls:'b'}),null);
 // 자정 직전까지 하던 수업을 몇 분 뒤에 이어도 오늘 수업이다.
 const late=new Date(2026,10,23,23,55).getTime(),night=startRun(buildTodayPlan(upper,7),late);assert.equal(isStaleRun(keepRun(night,{now:late+10*MIN,cls:'a'}),late+10*MIN),false);
});

/** '오늘 수업' 화면을 가짜 저장소와 시계 위에서 돌린다. 어느 화면이 나오는지와 단추를 눌렀을 때만 본다. */
async function todayScreen(run:TodayRun|null,now:number,cls='a',search=''){
 const env={run,now,went:[] as unknown[]},cells:unknown[]=[],back:Fn[]=[];let cursor=0,mounted=false,dirty=true,view:Node;
 const React={useState:(init:unknown)=>{const i=cursor++;if(!(i in cells))cells[i]=typeof init==='function'?(init as Fn)():init;return [cells[i],(n:unknown)=>{const v=typeof n==='function'?(n as Fn)(cells[i]):n;if(!Object.is(v,cells[i])){cells[i]=v;dirty=true;}}];},useEffect:(fn:Fn)=>{if(!mounted)fn();}};
 const store={loadTodayRun:()=>env.run,useStoredTodayRun:()=>env.run,closedTodayRun:()=>null,saveTodayRun:(next:TodayRun|null)=>{env.run=next;dirty=true;}};
 const file=resolve(import.meta.dirname,'../src/presentation/TodayLesson.tsx'),source=readFileSync(file,'utf8'),domain=new Map<string,unknown>();
 for(const [,name] of source.matchAll(/from '(\.\.\/domain\/\w+)'/g))domain.set(name,await import(`../src/${name.slice(3)}`));
 const jsx=(type:unknown,props:unknown)=>({type,props}),nothing=new Proxy({},{get:()=>()=>null}),exports:Record<string,unknown>={};
 const require=(n:string):unknown=>n==='react'?React:n==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:n==='react-router-dom'?{useNavigate:()=>(...to:unknown[])=>env.went.push(to[0]),useSearchParams:()=>[new URLSearchParams(search)]}
  :n.endsWith('/todayLessonStore')?store:n.endsWith('/classRosterStore')?{currentClassId:()=>cls,useClassRoster:()=>({classes:[],current:cls})}:n.endsWith('/classProgressStore')?{readProgress:()=>({plays:[]})}:domain.get(n)??nothing;
 const listen=(_:string,fn:Fn)=>back.push(fn);
 vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require,URLSearchParams,Date:class extends Date{static now(){return env.now;}},document:{visibilityState:'visible',addEventListener:listen,removeEventListener(){}},window:{addEventListener:listen,removeEventListener(){}}},{filename:file});
 const draw=()=>{while(dirty){dirty=false;cursor=0;view=((exports.TodayLesson as Fn)() as {props:{children:Node[]}}).props.children[1];mounted=true;}return (view.type as Fn).name;};
 const walk=(n:unknown):Node[]=>n===null||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(walk):[n as Node,...walk((n as Node).props?.children)];
 return {env,draw,save(next:TodayRun|null){store.saveTodayRun(next);return draw();},
  /** 시간이 흐른 뒤 이 화면으로 돌아온다. */ returnAt(when:number){env.now=when;back.forEach(fn=>fn());return draw();},
  click(pick:RegExp){draw();const b=walk((view.type as Fn)(view.props)).find(n=>n.type==='button'&&pick.test(JSON.stringify(n.props.children)));assert(b,`단추 ${pick}`);(b.props.onClick as Fn)();return draw();}};
}

test('어제 수업 물음에 답하면 앞 수업이 남았다고 다시 묻지 않는다',async()=>{
 const run=inMain({cls:'a'}),reflect=advanceRun(advanceRun(run,'done',at(30)),'done',at(36)),next=at(24*60);
 // 돌아보기만 남은 수업을 이어 하면 바로 돌아보기가 나온다. 계획표의 다른 차시 주소였으면 주소도 비운다.
 const last=await todayScreen(reflect,next);assert.equal(last.draw(),'StalePrompt');assert.equal(last.click(/이어 하기/),'TodayStageView');assert.deepEqual(last.env.went,[]);
 const weekly=await todayScreen(reflect,next,'a',plannedLessonPath({no:2,seed:9,settings:{...upper,mainId:mainCandidates(upper.grade,upper.space)[0].id}}).split('?')[1]);
 assert.equal(weekly.draw(),'StalePrompt');weekly.click(/이어 하기/);assert.deepEqual(weekly.env.went,['/today']);
 // 다른 반이 하던 수업을 이어 해도, 첫 놀이를 마치고 돌아왔을 때 앞 수업으로 묻지 않는다.
 const other=await todayScreen(run,next,'b');assert.equal(other.draw(),'StalePrompt');other.click(/이어 하기/);assert.equal(other.env.went.length,1);assert.equal(other.env.run!.cls,'b');
 assert.equal((await todayScreen(other.env.run,next+6*MIN,'b')).draw(),'TodayStageView');
 // 새로 짜면 방금 시작한 수업에는 묻지 않는다.
 const fresh=await todayScreen(run,next);assert.equal(fresh.draw(),'StalePrompt');assert.equal(fresh.click(/새로 짜기/),'TodaySetup');assert.equal(fresh.save({...startRun(buildTodayPlan(upper,8),next),cls:'a'}),'TodayStageView');
});

test('수업이나 앞 수업 물음을 띄워 둔 채 날이 바뀌면, 돌아왔을 때 어제 수업인지 묻는다',async()=>{
 const run=inMain({cls:'a'}),next=at(24*60);
 const kept=await todayScreen(run,at(10));assert.equal(kept.draw(),'TodayStageView');assert.equal(kept.returnAt(at(20)),'TodayStageView');assert.equal(kept.returnAt(next),'StalePrompt');
 const asked=await todayScreen(run,at(300));assert.equal(asked.draw(),'LeftOverPrompt');assert.equal(asked.returnAt(at(310)),'LeftOverPrompt');assert.equal(asked.returnAt(next),'StalePrompt');
 assert.equal(asked.click(/새로 짜기/),'TodaySetup');assert.equal(asked.save({...startRun(buildTodayPlan(upper,8),next),cls:'a'}),'TodayStageView');
});

test('저장한 수업: 반과 시각이 있어도 없어도 읽고, 엉뚱한 값은 버린다',()=>{
 const json=(x:unknown)=>JSON.parse(JSON.stringify(x)),run=inMain();
 assert.deepEqual(parseRun(json(run)),json(run),'예전에 저장한 수업');
 const full={...run,cls:'class-1',playedAt:at(7),keptAt:at(8)};assert.deepEqual(parseRun(json(full)),json(full));
 for(const bad of [{cls:''},{cls:3},{cls:'x'.repeat(101)},{playedAt:'어제'},{keptAt:-5},{playedAt:null}])assert.equal(parseRun(json({...run,...bad})),null,JSON.stringify(bad));
 // 단계를 넘기거나 다시 이어도 어느 반 수업인지 잊지 않는다.
 assert.equal(advanceRun(full,'done',at(20)).cls,'class-1');assert.equal(resumeRun(full,at(90)).cls,'class-1');assert.equal(addExtraMain(full,'sig-boss-raid').cls,'class-1');
});

test('여기서 수업 마치기: 하던 단계는 실제 시간으로, 남은 단계는 건너뛴 것으로 남는다',()=>{
 const run=inMain(),end=endRun(run,at(20),'done');
 assert.equal(end.finishedAt,at(20));assert.deepEqual(end.results.map(r=>r.status),['done','done','skipped','skipped']);
 assert.deepEqual(end.results.map(r=>r.seconds),[360,840,0,0]);assert.equal(runSeconds(end),1200);
 assert(parseRun(JSON.parse(JSON.stringify(end))));
 assert.deepEqual(endRun(run,at(7)).results.map(r=>r.status),['done','skipped','skipped','skipped']);
 const reflect=advanceRun(advanceRun(run,'done',at(30)),'done',at(36));assert.equal(endRun(reflect,at(38),'done').results.length,4);
});

test('마지막으로 한 판의 시각은 지금 단계의 것만 본다',()=>{
 const run=inMain(),main=id(run);
 assert.equal(lastStagePlayAt(run,[]),0);
 assert.equal(lastStagePlayAt(run,[{id:main,at:at(3)},{id:main,at:at(12)},{id:'stretch',at:at(15)}]),at(12));
});

/* ── 스트레칭 여덟 동작 ── */
test('스트레칭: 여덟 동작이 다리와 발목까지 풀고 숨쉬기로 끝나며, 기본 시간이면 한 번이 3분쯤이다',()=>{
 assert.deepEqual(STRETCH_POSES.map(p=>p.id),['reach_sky','side_stretch','shoulder_roll','calf','thigh','hamstring','ankle','breath']);
 assert.equal(STRETCH_SECONDS[0],20);assert(STRETCH_SECONDS.slice(1).every(n=>n<20),'짧게 할 시간도 고를 수 있다');
 const run=stretchRunSeconds(STRETCH_SECONDS[0]);assert(run>=165&&run<=200,`${run}초`);
 assert.equal(AVAILABLE_GAMES.find(g=>g.type==='stretch')!.durationMinutes,Math.round(run/60));
 for(const p of STRETCH_POSES)for(const text of [p.stand,p.seat])assert.match(text,/요\.$/,p.id);
 // 서서 다리를 드는 동작은 꼭 무엇을 잡게 한다. 한쪽씩 하는 동작은 반이 지나면 반대쪽을 알린다.
 for(const pid of ['calf','thigh','ankle'])assert.match(STRETCH_POSES.find(p=>p.id===pid)!.stand,/벽이나.*짝의 어깨를/,pid);
 for(const pid of ['side_stretch','calf','thigh','hamstring','ankle'])assert.match(STRETCH_POSES.find(p=>p.id===pid)!.half??'',/반대쪽/,pid);
 const calf=STRETCH_POSES[3];assert.equal(stretchFlipped(calf,11,20),false);assert.equal(stretchFlipped(calf,10,20),true);assert.equal(stretchFlipped(STRETCH_POSES[0],1,20),false);
 // 숨쉬기: 어느 시간을 골라도 들이쉬기로 시작해, 더 길게 내쉬며 끝난다.
 const breaths=(seconds:number)=>Array.from({length:seconds},(_,i)=>breathStep(seconds-i,seconds)==='들이쉬어요'?'들':'내').join('');
 assert.deepEqual(STRETCH_SECONDS.map(breaths),['들들들들내내내내내내'.repeat(2),'들들내내내내'.repeat(2),'들들들내내내내']);
 // 기본 시간이면 하는 방법까지 모두 읽고, 짧은 시간이면 다 읽지 못할 말은 하지 않는다.
 for(const seated of [false,true])STRETCH_POSES.forEach((p,i)=>{assert(stretchSpeech(i,seated,20).includes(seated?p.seat:p.stand),p.id);assert(stretchSpeech(i,seated,7).length<=(STRETCH_LEAD_SECONDS+(p.half?4:7))*5,p.id);});
});

test("스트레칭: '글씨 크게'를 켜도 넓은 화면의 진행 그림은 확대하지 않아 발이 화면 아래로 잘리지 않는다",()=>{
 const css=read('src/presentation/components/minigames/StretchTimer.css'),zoom=read('src/presentation/components/DisplayButtons.css');
 // 확대는 .gameplay-content에 --play-zoom으로 건다. 그림을 화면 높이에 꽉 채우는 바로 그 넓은 화면에서만 끈다.
 assert.match(zoom,/\.gameplay-content[^{]*\{zoom:var\(--play-zoom\)\}/);
 const wide=/@media \(min-width:700px\),\(max-height:499px\) and \(orientation:landscape\)\{([\s\S]*?)\n\}/.exec(css)![1];
 assert.match(wide,/\.stretch-figure-big\{width:min\(100%,var\(--stretch-room\)\)\}/);assert.match(wide,/\.gameplay-content:has\(\.stretch-stage\)\{--play-zoom:1\}/);
});

test('스트레칭 기록: 건너뛴 동작과 쉰 판은 한 것으로 적지 않는다',()=>{
 const all=Array(8).fill(true),some=all.map((_,i)=>i!==1&&i!==4),opt={joined:true,seconds:20,seated:false};
 const full=stretchResult(all,opt);assert.deepEqual([full.amount,full.details.completion,full.details.participation],[100,'complete','performed']);
 const part=stretchResult(some,opt);assert.deepEqual([part.amount,part.details.completion,part.details.participation],[100,'partial','performed']);
 assert.match(String(part.details.metrics!['수행 확인']),/8가지 중 6가지를 했어요\. 건너뛴 동작: 옆구리 늘리기, 허벅지 앞 늘리기/);
 for(const rest of [stretchResult([],opt),stretchResult(all,{...opt,joined:false}),stretchResult(Array(8).fill(false),opt)])assert.deepEqual([rest.amount,rest.details.completion,rest.details.participation],[0,'partial','rested']);
 // 저장·전송할 때 다듬는 규칙을 거쳐도 글이 잘리지 않는다(건너뛴 동작이 가장 많을 때).
 const long=stretchResult(all.map((_,i)=>i===7),{...opt,seated:true});assert.deepEqual(normalizeGameResultDetails(long.details)?.metrics,long.details.metrics);
});

// 화면을 가짜 시계 위에서 실제로 돌린다. 다른 화면 조각은 그리지 않는다.
type Node={type:unknown;props:Record<string,unknown>};type Fn=(...a:unknown[])=>unknown;
function screen(props:Record<string,unknown>,voiceOn=true){
 let now=1_000_000,seq=0,cursor=0,dirty=true,queue:(()=>void)[]=[],root:unknown;
 const said:string[]=[],sounds:string[]=[],reports:unknown[]=[],env={paused:false,hidden:false},listeners:Fn[]=[];
 const timers=new Map<number,{fn:Fn;at:number;ms:number}>(),cells:unknown[]=[],effects:{deps?:unknown[];cleanup?:unknown}[]=[];
 const same=(a?:unknown[],b?:unknown[])=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
 const effect=(fn:Fn,deps?:unknown[])=>{const i=cursor++;if(!effects[i]||!same(effects[i].deps,deps))queue.push(()=>{(effects[i]?.cleanup as Fn|undefined)?.();effects[i]={deps,cleanup:fn()};});};
 const React={useState:(init:unknown)=>{const i=cursor++;if(!(i in cells))cells[i]=typeof init==='function'?(init as Fn)():init;return [cells[i],(n:unknown)=>{const v=typeof n==='function'?(n as Fn)(cells[i]):n;if(!Object.is(v,cells[i])){cells[i]=v;dirty=true;}}];},
  useRef:(v:unknown)=>{const i=cursor++;return cells[i]??(cells[i]={current:v});},useEffect:effect,useLayoutEffect:effect};
 const doc={get hidden(){return env.hidden;},addEventListener:(_:string,fn:Fn)=>listeners.push(fn),removeEventListener(){}};
 const voice={prefs:{on:voiceOn},status:'ok',say:(t:string)=>{if(voiceOn)said.push(t);return voiceOn;},stop(){}};
 const nodeRequire=createRequire(import.meta.url),cache=new Map<string,Record<string,unknown>>();
 const load=(path:string):Record<string,unknown>=>{
  const hit=cache.get(path);if(hit)return hit;const exports:Record<string,unknown>={};cache.set(path,exports);
  const require=(n:string):unknown=>{
   if(n==='react')return React;if(n==='react/jsx-runtime'){const jsx=(type:unknown,p:unknown)=>({type,props:p});return {jsx,jsxs:jsx,Fragment:'fragment'};}
   if(n.endsWith('.css'))return {};if(n.endsWith('/useTvVoice'))return {useTvVoice:()=>voice,useBgmHold(){}};
   if(n.endsWith('/soundEffects'))return new Proxy({},{get:(_,k)=>()=>{if(String(k).startsWith('sfx'))sounds.push(String(k));}});
   if(n.endsWith('/ActivityPauseContext'))return {useActivityPause:()=>env.paused};if(n.endsWith('/useStepFocus'))return {useStepFocus(){}};
   if(n.endsWith('/todayLessonActivity'))return {useReportLessonActivity:(x:unknown)=>reports.push(x)};
   if(n.startsWith('.')){const base=resolve(dirname(path),n),found=['.ts','.tsx'].map(x=>base+x).find(existsSync);assert(found,n);return found.endsWith('.tsx')?new Proxy({},{get:()=>()=>null}):load(found);}
   return nodeRequire(n);};
  vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require,crypto:globalThis.crypto,Date:{now:()=>now},document:doc,setInterval:(fn:Fn,ms:number)=>{timers.set(++seq,{fn,ms,at:now+ms});return seq;},clearInterval:(n:number)=>timers.delete(n)},{filename:path});
  return exports;
 };
 const Screen=load(resolve(import.meta.dirname,'../src/presentation/components/minigames/StretchTimer.tsx')).StretchTimer as Fn;
 const flush=()=>{for(let n=0;dirty;n++){assert(n<30,'render loop');dirty=false;cursor=0;queue=[];root=Screen(props);for(const q of queue)q();}};
 const walk=(n:unknown):Node[]=>n===null||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(walk):typeof (n as Node).type==='function'?walk(((n as Node).type as Fn)((n as Node).props)):[n as Node,...walk((n as Node).props?.children)];
 const text=(n:unknown):string=>n===null||n===undefined||typeof n==='boolean'?'':Array.isArray(n)?n.map(text).join(''):typeof n==='object'?typeof (n as Node).type==='function'?'':text((n as Node).props?.children):String(n);
 flush();
 return {said,sounds,env,phase:()=>(root as Node).props['data-stretch'] as string,index:()=>(root as Node).props['data-stretch-index'] as number,text:()=>text(root),buttons:()=>walk(root).filter(n=>n.type==='button').map(text),report:()=>reports.at(-1) as {phase:string;hold():boolean;release():void}|null,
  figures:()=>walk(root).filter(n=>n.type==='svg'),
  /** 그림마다 그려지는 도형(조각 컴포넌트까지 펼쳐서). */ drawings:()=>walk(root).filter(n=>n.type==='svg').map(f=>JSON.stringify(walk(f.props.children).filter(n=>typeof n.type==='string').map(n=>[n.type,n.props.d,n.props.cx,n.props.cy,n.props.x,n.props.y,n.props.transform]))),
  hide(on:boolean){env.hidden=on;listeners.forEach(fn=>fn());flush();},pause(on:boolean){env.paused=on;dirty=true;flush();},act(fn:Fn){fn();flush();},
  run(sec:number){const end=now+sec*1000;for(;;){const due=[...timers.values()].filter(t=>t.at<=end).sort((a,b)=>a.at-b.at)[0];if(!due)break;now=due.at;due.at+=due.ms;due.fn();flush();}now=end;},
  click(pick:RegExp){const b=walk(root).find(n=>n.type==='button'&&pick.test(text(n)));assert(b,`단추 ${pick}`);assert(!b.props.disabled);(b.props.onClick as Fn)();flush();}};
}
type Sent={payload:{id:string;amount:number;details:{completion:string;participation:string;metrics:Record<string,string>}}};

test('스트레칭: 한 번 시작하면 여덟 동작이 저절로 이어지고, 했는지는 끝에 한 번만 묻는다',()=>{
 const sent:Sent[]=[],w=screen({groupId:'g',enqueueAction:(a:Sent)=>sent.push(a)});
 assert.equal(w.phase(),'ready');assert.equal(w.report(),null);w.click(/▶ 시작/);
 let seconds=0;while(w.phase()!=='confirm'){w.run(1);seconds++;assert(seconds<400);assert(!w.text().includes('함께 했나요')||w.phase()==='confirm');}
 assert.equal(seconds,stretchRunSeconds(20));
 assert.equal(w.said.filter(t=>/^(첫 번째|다음|마지막), /.test(t)).length,8);assert.equal(w.said.filter(t=>/반대쪽|반대 방향/.test(t)).length,STRETCH_POSES.filter(p=>p.half).length);
 assert.deepEqual(w.sounds,['sfxTap','sfxPop'],'말로 알리는 동안에는 소리를 겹치지 않는다');
 assert.equal(sent.length,0);w.click(/편한 만큼 했어요/);
 assert.equal(sent.length,1);assert.deepEqual([sent[0].payload.id,sent[0].payload.details.completion,sent[0].payload.details.participation],['g','complete','performed']);
});

test('스트레칭: 쉬기·탭 숨김·수업 멈춤에는 시간이 멈추고, 건너뛴 동작은 한 것으로 치지 않는다',()=>{
 const sent:Sent[]=[],w=screen({groupId:'g',enqueueAction:(a:Sent)=>sent.push(a)});
 w.click(/▶ 시작/);w.run(8);assert(w.text().includes('15초'));
 w.click(/잠깐 쉬기/);w.run(60);assert(w.text().includes('15초'));w.click(/이어서 하기/);w.run(1);assert(w.text().includes('14초'));
 w.hide(true);w.run(60);w.hide(false);w.run(60);assert(w.text().includes('14초'),'돌아와도 누를 때까지 기다린다');w.click(/이어서 하기/);
 w.pause(true);w.run(60);assert(w.text().includes('14초'));w.pause(false);
 // '오늘 수업' 막대가 묻는 동안에도 멈췄다가 다시 간다.
 const report=w.report()!;assert.equal(report.phase,'playing');w.act(()=>assert.equal(report.hold(),true));w.run(60);assert(w.text().includes('14초'));w.act(()=>w.report()!.release());w.run(14);assert.equal(w.index(),1);
 w.click(/이 동작 건너뛰기/);assert.equal(w.index(),2);w.run(23);assert.equal(w.index(),3);
 w.click(/잠깐 쉬기/);w.click(/여기까지 하고 마치기/);assert.equal(w.phase(),'confirm');assert.equal(w.report()?.phase,'result');
 w.click(/편한 만큼 했어요/);assert.equal(sent[0].payload.details.completion,'partial');assert.match(sent[0].payload.details.metrics['수행 확인'],/8가지 중 2가지/);
 // 모두 건너뛰면 '했어요'를 고를 수 없다.
 const none=screen({groupId:'g',enqueueAction(){}});none.click(/▶ 시작/);for(let i=0;i<8;i++)none.click(/건너뛰/);assert.deepEqual(none.buttons(),['쉬었어요 · 마치기']);
});

test("스트레칭: '한 번 더'는 고른 시간 그대로 바로 시작하고, 학생 폰에서는 말하지 않는다",()=>{
 const w=screen({groupId:'g',enqueueAction(){},again:true});assert.equal(w.phase(),'lead');w.run(3);assert.equal(w.phase(),'active');
 const phone=screen({groupId:'g',enqueueAction(){},quiet:true});phone.click(/▶ 시작/);phone.run(60);assert.deepEqual(phone.said,[]);assert(phone.sounds.includes('sfxPop'));
 assert.match(read('src/presentation/GamePlayPage.tsx'),/<StretchTimer key=\{key\} \{\.\.\.commonProps\} again=\{!!again\} quiet=\{hasBattle\} \/>/);
});

test('스트레칭: 동작마다 서서 하는 그림과 앉아서 하는 그림이 따로 있고, 반대쪽은 뒤집어 보여 준다',()=>{
 const w=screen({groupId:'g',enqueueAction(){}}),names=()=>w.figures().map(f=>String(f.props['aria-label']));
 const stand=w.drawings();assert.deepEqual(names(),STRETCH_POSES.map(p=>`${p.name} · 서서 하는 그림`));
 w.click(/^앉아서$/);const seat=w.drawings();assert.deepEqual(names(),STRETCH_POSES.map(p=>`${p.name} · 앉아서 하는 그림`));
 assert.equal(new Set([...stand,...seat]).size,16,'그림 열여섯 장이 모두 다르다');
 // 옆구리 늘리기: 반이 지나면 좌우를 뒤집고, 어깨 돌리기는 화살표가 도는 쪽만 바꾼다.
 const run=screen({groupId:'g',enqueueAction(){}});run.click(/▶ 시작/);run.run(23+3+9);
 assert.doesNotMatch(run.drawings()[0],/scale\(-1 1\)/);run.run(2);assert.match(run.drawings()[0],/scale\(-1 1\)/);assert.match(String(run.figures()[0].props['aria-label']),/^옆구리 늘리기 .*반대쪽$/);
 run.run(9+3+9);const roll=run.drawings()[0];run.run(2);assert.equal(run.index(),2);assert.notEqual(run.drawings()[0],roll);assert.doesNotMatch(run.drawings()[0],/scale\(-1 1\)/);
});
