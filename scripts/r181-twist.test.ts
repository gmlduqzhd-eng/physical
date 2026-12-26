import test from 'node:test';
import assert from 'node:assert/strict';
import {MAIN_SIGNATURE_GAMES,READY_SIGNATURE_GAMES,getSignatureGame} from '../src/domain/signatureGames';
import {TWISTS,getTwist,twistChoices,twistFor,twistsOf} from '../src/domain/signature/twists';
import {createFunState,resolveSurprises} from '../src/domain/funLoop';
import {SAME_MAIN_ROUNDS,otherMainAfterTwo} from '../src/domain/lessonOtherMain';
import {DEFAULT_TODAY,GYM_SPACE,advanceRun,buildTodayPlan,currentStage,mainEnough,otherMains,startRun,type TodayRun} from '../src/domain/todayLesson';
import * as funRemote from '../src/application/funRemote';
import {app,toMain,toResult} from './signature-for-test';

// round 181 (A): '한 판 더'의 둘째 판부터 판 규칙 하나, 같은 본게임 두 판 뒤에는 다른 본게임 권하기, 깜짝 이벤트는 한 판에 한 번 이상.
const SIG='sig-signal-captain',MIN=60_000;
/** 화면에 쓰면 안 되는 말(효과를 장담하는 말)과 놀이에서 친구를 빼거나 막는 말, 눈을 감고 움직이게 하는 말. */
const BANNED=/사고가 준다|더 많이 움직|운동량|체력이 는|심의|성취기준|연구가 증명|탈락|아웃|빠져요|빼요|막아|방해|눈을 감|눈 감/;

test('판 규칙: 본게임 여섯 놀이마다 3~5개, 짧은 해요체 한 줄이고 쓰면 안 되는 말이 없다',()=>{
 assert.equal(MAIN_SIGNATURE_GAMES.length,6);
 for(const g of MAIN_SIGNATURE_GAMES){const n=twistsOf(g.id).length;assert(n>=3&&n<=5,`${g.id}: ${n}개`);}
 for(const [id,list] of Object.entries(TWISTS)){
  assert(getSignatureGame(id),`${id}: 없는 놀이`);assert(list.length>=3,id);
  assert.equal(new Set(list.map(x=>x.id)).size,list.length,`${id}: id가 겹친다`);assert.equal(new Set(list.map(x=>x.name)).size,list.length,`${id}: 이름이 겹친다`);
  for(const x of list){
   const where=`${id}/${x.id}`;
   assert.match(x.id,/^[a-z]{3,8}$/,where);
   assert(x.name.length>=2&&x.name.length<=8,`${where}: 이름 ${x.name}`);
   assert(x.line.length>=8&&x.line.length<=26,`${where}: 한 줄 ${x.line.length}자`);
   assert.match(x.line,/요\.$/,`${where}: 해요체로 끝난다`);
   assert.equal(x.say,`이번 판은 ${x.line}`,where);
   for(const s of [x.name,x.line])assert.doesNotMatch(s,/[A-Za-z!?]/,`${where}: 영어·느낌표 없이`);
   assert.doesNotMatch(`${x.name} ${x.line}`,BANNED,where);
   assert.equal(getTwist(id,x.id),x);
  }
 }
 assert.deepEqual(twistsOf('rope-relay'),[]);assert.deepEqual(twistsOf(undefined),[]);assert.equal(getTwist(SIG,'none'),undefined);assert.equal(getTwist(SIG,undefined),undefined);
});
test('판 규칙 고르기: 첫 판에는 없고, 둘째 판부터 씨앗과 판 번호로 정해지며 바로 앞 판과 같지 않다',()=>{
 for(const id of Object.keys(TWISTS)){
  const used=new Set<string>();
  for(let seed=1;seed<=200;seed++){
   assert.equal(twistFor(id,seed,0),undefined,'첫 판');
   let prev:string|undefined;
   for(let round=1;round<=6;round++){
    const x=twistFor(id,seed*7919+round,round,prev)!;
    assert(x&&twistsOf(id).includes(x));assert.notEqual(x.id,prev,`${id} ${seed} ${round}: 앞 판과 같다`);
    assert.equal(twistFor(id,seed*7919+round,round,prev),x,'같은 값이면 늘 같다');
    used.add(x.id);prev=x.id;
   }
  }
  assert.equal(used.size,twistsOf(id).length,`${id}: 안 나오는 규칙이 있다`);
 }
 assert.equal(twistFor('rope-relay',3,2),undefined);assert.equal(twistFor(SIG,3,-1),undefined);assert.equal(twistFor(SIG,3,Number.NaN),undefined);
});
test('수업 끝에 고를 세 장: 서로 다른 세 장이고 씨앗이 같으면 같다. 규칙이 없는 놀이는 없다',()=>{
 for(const id of Object.keys(TWISTS))for(let seed=0;seed<50;seed++){
  const three=twistChoices(id,seed);assert.equal(three.length,3);assert.equal(new Set(three).size,3);assert(three.every(x=>twistsOf(id).includes(x)));assert.deepEqual(twistChoices(id,seed),three);
 }
 assert.deepEqual(twistChoices('rope-relay',1),[]);assert.deepEqual(twistChoices(undefined,1),[]);
 assert(new Set(Array.from({length:50},(_,seed)=>twistChoices(SIG,seed).map(x=>x.id).join())).size>1,'씨앗에 따라 달라진다');
});

test('깜짝 이벤트가 있는 놀이는 한 판(본게임)에 한 번 이상 나온다. 없는 놀이에는 나오지 않는다',()=>{
 for(const g of READY_SIGNATURE_GAMES){
  const allowed=resolveSurprises(g.surprises);
  for(const scoreboard of g.scoreboard==='always'?[undefined]:g.scoreboard==='none'?['none'] as const:['on','off'] as const)for(let seed=1;seed<=300;seed++){
   const s=createFunState({teams:2,timing:g.timing,seed,surprises:g.surprises,scoreboard}),inPlay=s.surprises.filter(x=>x.phase==='play');
   const kinds=allowed.play.filter(k=>scoreboard==='on'||scoreboard===undefined||k!=='golden');
   if(!kinds.length){assert.equal(inPlay.length,0,`${g.id}: 쓰지 않는 놀이`);continue;}
   assert(inPlay.length>=1&&inPlay.length<=2,`${g.id} ${scoreboard} ${seed}: ${inPlay.length}번`);
   assert(inPlay.every(x=>kinds.includes(x.kind)&&x.atMs>=g.timing.play*200&&x.atMs<=g.timing.play*1000-8000),`${g.id} ${seed}`);
  }
 }
 assert(READY_SIGNATURE_GAMES.filter(g=>resolveSurprises(g.surprises).play.length>0).length>=6);
});

/** 본게임 단계를 막 시작한 수업. */
function mainRun(id=SIG,at=Date.UTC(2026,10,3,1)):TodayRun{
 let run=startRun(buildTodayPlan({...DEFAULT_TODAY,grade:'3~4학년군',space:GYM_SPACE,mainId:id},7),at-6*MIN);
 while(currentStage(run)&&currentStage(run)!.kind!=='main')run=advanceRun(run,'done',at);
 assert.equal(currentStage(run)?.gameId,id);return run;
}
test('다른 본게임 권하기: 본게임 단계에서 같은 놀이를 두 판 했고 더 할 시간이 있을 때만 첫 번째 것을 권한다',()=>{
 const run=mainRun(),t=run.stageStartedAt,play=(id:string,at:number)=>({id,at}),first=otherMains(run,3,SIG)[0];
 assert.equal(SAME_MAIN_ROUNDS,2);assert(first&&first.id!==SIG);
 assert.equal(otherMainAfterTwo(run,[],SIG,t+MIN),undefined);
 assert.equal(otherMainAfterTwo(run,[play(SIG,t+MIN)],SIG,t+2*MIN),undefined,'한 판');
 assert.equal(otherMainAfterTwo(run,[play(SIG,t+MIN),play(SIG,t+4*MIN)],SIG,t+5*MIN),first,'두 판');
 assert.equal(otherMainAfterTwo(run,[play(SIG,t-MIN),play(SIG,t+4*MIN)],SIG,t+5*MIN),undefined,'이 단계에 들어오기 전에 한 판은 세지 않는다');
 assert.equal(otherMainAfterTwo(run,[play(SIG,t+MIN),play(first.id,t+4*MIN)],SIG,t+5*MIN),undefined,'서로 다른 놀이 한 판씩');
 // 새 판을 하기에 시간이 모자라면(이만하면 충분) 권하지 않는다.
 const late=t+25*MIN,two=[play(SIG,t+MIN),play(SIG,t+4*MIN)];assert(mainEnough(run,2,late));assert.equal(otherMainAfterTwo(run,two,SIG,late),undefined);
 // 수업이 없거나, 이 단계의 놀이가 아니거나, 본게임 단계가 아니면 없다.
 assert.equal(otherMainAfterTwo(null,two,SIG,t+5*MIN),undefined);assert.equal(otherMainAfterTwo(run,two.map(p=>({...p,id:first.id})),first.id,t+5*MIN),undefined);
 const next=advanceRun(run,'done',t+5*MIN);assert.notEqual(currentStage(next)?.kind,'main');assert.equal(otherMainAfterTwo(next,two,SIG,t+6*MIN),undefined);
});

test("진짜 화면: 첫 판에는 규칙이 없고, '한 판 더'부터 크게 보이고 한 번 읽어 준 뒤 본게임에서는 이름만 남는다. 리모컨에도 같은 줄이 간다",()=>{
 const a=app(SIG,{seed:3});toMain(a);assert(!a.has('fun-twist'));assert(a.env.sent.every(s=>!('twist' in s)||s.twist===undefined));toResult(a);
 assert.equal(a.session(),null,'기록한 판은 남지 않는다');a.press(/한 판 더/);assert.equal(a.phase(),'tutorial');
 const setup=a.session().setup,rule=getTwist(SIG,setup.twist)!;assert.equal(setup.round,1);assert(rule,'둘째 판에는 규칙이 있다');assert(!setup.ours);
 assert.equal(a.text('fun-twist'),`이번 판은 이렇게 ${rule.line}`);assert.match(a.html('fun-twist'),/data-big=true/);
 a.wait(3000);assert.equal(a.env.said.filter(t=>t===rule.say).length,1,'한 번 읽어 준다');assert.equal(a.env.sent.at(-1)!.twist,rule.line);
 a.press(/본게임 시작/);a.wait(2000);assert.equal(a.text('fun-twist'),`이번 판은 이렇게 ${rule.name}`);assert.doesNotMatch(a.html('fun-twist'),/data-big/);assert.equal(a.env.sent.at(-1)!.twist,rule.line);
 assert.equal(a.env.said.filter(t=>t===rule.say).length,1,'본게임에서 다시 읽지 않는다');
 // 셋째 판은 둘째 판과 다른 규칙이다.
 toResult(a);a.press(/한 판 더/);const third=a.session().setup;assert.equal(third.round,2);assert(getTwist(SIG,third.twist));assert.notEqual(third.twist,setup.twist);
 // 새로 시작한 첫 판에는 다시 없다.
 const b=app(SIG,{seed:3});toMain(b);assert.equal(b.session().setup.twist,undefined);
});
test('혼자 하기에는 판 규칙을 붙이지 않는다(반이 함께 하는 약속이라서)',()=>{
 const a=app(SIG,{solo:true,seed:4});toMain(a);toResult(a);a.press(/모두 참여했어요/);a.press(/한 판 더/);assert.equal(a.phase(),'tutorial');assert(!a.has('fun-twist'));assert.equal(a.session().setup.twist,undefined);
});
test('휴대폰 리모컨: 판 규칙이 있는 판에만 한 줄을 보여 준다. 모양이 틀린 값은 버린다',()=>{
 const snap={gameId:SIG,gameName:'신호 대장',phase:'play',paused:false,secondsLeft:30,teams:2,scores:[0,0],scoreLabel:'점수',cue:'새!',combo:0,comboFull:false} as const;
 assert(!('twist' in funRemote.parseSnapshot(snap)!));
 assert.equal(funRemote.parseSnapshot({...snap,twist:'말 없이 해요. 모일 때도 손짓으로 불러요.'})!.twist,'말 없이 해요. 모일 때도 손짓으로 불러요.');
 for(const bad of [1,true,{},'']as unknown[])assert(!('twist' in funRemote.parseSnapshot({...snap,twist:bad})!));
 assert.equal(funRemote.parseSnapshot({...snap,twist:'가'.repeat(200)})!.twist!.length,60);
 const phone=app(SIG,{page:'remote'});phone.show({...snap,twist:'말 없이 해요. 모일 때도 손짓으로 불러요.'});assert.match(phone.text(),/이번 판 규칙 · 말 없이 해요\. 모일 때도 손짓으로 불러요\./);
 phone.show({...snap});assert.doesNotMatch(phone.text(),/이번 판 규칙/);
 phone.show({...snap,phase:'result',twist:'말 없이 해요. 모일 때도 손짓으로 불러요.'});assert.doesNotMatch(phone.text(),/이번 판 규칙/,'결과에서는 보이지 않는다');
});

test('판 규칙은 그 놀이의 신호와 부딪히지 않는다: 신호 대장에는 빠르기 규칙이, 깜짝 얼음에는 멈추는 모양 규칙이 없다',async()=>{
 const {twistsOf}=await import('../src/domain/signature/twists');
 assert.doesNotMatch(twistsOf('sig-signal-captain').map(t=>t.line).join(' '),/천천히|느리|빨리/);
 assert.doesNotMatch(twistsOf('sig-surprise-freeze').map(t=>t.line).join(' '),/자세|낮추|한 발/);
 assert.doesNotMatch(twistsOf('sig-boss-raid').map(t=>t.line).join(' '),/모둠|발소리/,'보스전은 팀이라고 부르고, 발 구르기와 반대인 규칙은 없다');
});
