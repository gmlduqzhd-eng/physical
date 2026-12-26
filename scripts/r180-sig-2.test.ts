import test from 'node:test';
import assert from 'node:assert/strict';
import * as funRemote from '../src/application/funRemote';
import {getSignatureGame,isSignatureId,MAIN_SIGNATURE_GAMES,READY_SIGNATURE_GAMES,signatureLessonMeta} from '../src/domain/signatureGames';
import {FAKE_WORDS,MOVE_SECONDS,SHAPES,SIGNAL_SECONDS,STILL,freezePlan,freezeShapes,surpriseFreeze,type FreezeStep} from '../src/domain/signature/sig-surprise-freeze';
import {ANSWER_AT,createFunState,isFinalCountdown,nextPhase,reduce,surprisesNow,type FunHooks,type FunState} from '../src/domain/funLoop';
import {cueOf,hidesAnswer,screenCue} from '../src/presentation/components/minigames/signature/signatureCue';
import type {FunRemoteSnapshot} from '../src/application/funCommandBus';
import {activityFit} from '../src/domain/activityFit';
import {activitySearch} from '../src/domain/activitySearch';
import {EMPTY_PROGRESS} from '../src/domain/classProgress';
import {FEATURED_GAMES} from '../src/domain/featuredGames';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {RECOMMENDED_COUNT} from '../src/domain/homeCards';
import {autoLessonGames,generateLessonPlan} from '../src/domain/lessonPlan';
import {lessonStages} from '../src/domain/lessonStage';
import {classRoundView} from '../src/domain/phoneClassMode';
import {PHONE_PLAY_BY_ID} from '../src/domain/phonePlayCatalog';
import {
 CLASSROOM_SPACE,DEFAULT_TODAY,FIRST_WARMUP,GYM_SPACE,TODAY_GRADES,TODAY_MINUTES,TODAY_SPACES,WARMUP_IDS,addExtraMain,advanceRun,buildTodayPlan,currentStage,mainCandidates,
 markBegun,otherMains,parsePlannedLesson,parseRun,rainCandidates,stageCandidates,stagePlanText,startRun,swapToClassroom,swapToSpace,todayPlan,todaySeed,type TodayGrade,type TodaySettings,
} from '../src/domain/todayLesson';
import {isMainId,mainOf} from '../src/domain/todayMains';
import {buildWeekPlan,lessonPath} from '../src/domain/weekPlan';
import {app,toMain,toResult} from './signature-for-test';

// round 180 · 깜짝 얼음: 언제 멈출지 아무도 모르고, 얼음과 비슷한 말의 답은 끝에 열리고, 준비운동으로만 쓴다.
type Any=any; // 가짜 React라 모양을 정하지 않는다.
const ID='sig-surprise-freeze',UPPER:TodayGrade[]=['3~4학년군','5~6학년군'],SEEDS=Array.from({length:300},(_,i)=>i*7919+3);
const WAITING=['phone-play-010','phone-play-031','phone-play-066'],TOGETHER=['phone-play-056','phone-play-020'];
const signals=(plan:readonly FreezeStep[])=>plan.filter(s=>s.kind==='signal'),moves=(plan:readonly FreezeStep[])=>plan.filter(s=>s.kind==='move');
const total=(plan:readonly FreezeStep[])=>plan.reduce((n,s)=>n+s.seconds,0);
const base=(seed:number,seated=false)=>({state:createFunState({teams:1,timing:surpriseFreeze.timing,seed,skipDemo:true,surprises:surpriseFreeze.surprises,scoreboard:'none'}),seated});
const cueAt=(phase:'tutorial'|'play',index:number,seed:number,seated=false)=>surpriseFreeze.cue({phase,index,seed,reversed:false,frozen:false,seated,teams:1,state:base(seed).state});
const set=(rest:Partial<TodaySettings>={}):TodaySettings=>({...DEFAULT_TODAY,...rest});
const warm=(plan:{stages:readonly {gameId?:string}[]})=>plan.stages[0].gameId!;
const DAYS=Array.from({length:120},(_,i)=>new Date(Date.UTC(2027,2,2+i)).toISOString().slice(0,10));

/* ── 멈추는 때 ── */
test('멈추는 때는 4~14초 사이로 흩어지고, 앞과 비슷한 길이가 이어지지 않는다. 같은 씨앗이면 같고 판마다 다르다',()=>{
 const bins=new Map<number,number>(),looks=new Set<string>(),firsts=new Set<number>();
 for(const seed of SEEDS){
  const plan=freezePlan(seed),m=moves(plan).map(s=>s.seconds);
  for(const s of m){assert.ok(s>=MOVE_SECONDS[0]&&s<=MOVE_SECONDS[1],`${seed}: ${s}`);bins.set(Math.floor(s/2),(bins.get(Math.floor(s/2))??0)+1);}
  for(const s of signals(plan))assert.ok(s.seconds>=SIGNAL_SECONDS[0]&&s.seconds<=SIGNAL_SECONDS[1]);
  for(let i=1;i<m.length;i++)assert.ok(Math.abs(m[i]-m[i-1])>=2,`${seed}: ${m[i-1]} → ${m[i]}`);
  looks.add(JSON.stringify(m));firsts.add(m[0]);
  freezePlan(seed+1);assert.deepEqual(freezePlan(seed),plan,'다른 판을 만들고 와도 같다');
 }
 assert.deepEqual(MOVE_SECONDS,[4,14]);assert.equal(looks.size,SEEDS.length);assert.ok(firsts.size>60,'첫 얼음도 판마다 다르다');
 const all=[...bins.values()].reduce((a,b)=>a+b,0);for(const b of [2,3,4,5,6])assert.ok(bins.get(b)!/all>.1,`${b*2}~${b*2+2}초가 드물다: ${bins.get(b)!/all}`);
});
test('마당은 셋이고 길이가 비슷하다. 첫 마당은 그대로 얼음, 다음 두 마당은 서로 다른 모양이고, 가짜는 둘째 마당부터 잇달지 않게 나온다',()=>{
 const shapes=new Set<string>(),fakes=new Set<string>();
 for(const seed of SEEDS){
  const plan=freezePlan(seed),rounds=plan.filter(s=>s.kind==='round'),[a,b,c]=freezeShapes(seed);assert.deepEqual(rounds.map(r=>r.shape),[a,b,c]);
  assert.equal(a,STILL);assert.notEqual(b,c);assert.ok(SHAPES.includes(b)&&SHAPES.includes(c));shapes.add(b.id).add(c.id);
  assert.ok(total(plan)>surpriseFreeze.timing.play,'판이 끝나기 전에 차례가 떨어지지 않는다');
  // 셋째 마당도 넉넉히 한다: 판이 끝날 때까지 30초 넘게 남는다.
  const before=total(plan.slice(0,plan.indexOf(rounds[2])));assert.ok(before<surpriseFreeze.timing.play-30,`${seed}: ${before}`);
  for(const round of [0,1,2]){
   const s=signals(plan).filter(x=>x.round===round),fake=s.filter(x=>!x.real);assert.ok(s.length>=2,`${seed} ${round}`);
   if(!round)assert.equal(fake.length,0);else assert.ok(fake.length>=1&&fake.length<s.length,`${seed} ${round}: ${fake.length}/${s.length}`);
   s.forEach((x,i)=>{assert.equal(x.word==='얼음!',x.real);if(!x.real){assert.ok(FAKE_WORDS.includes(x.word));assert.ok(s[i-1]?.real!==false,'가짜가 잇달아 나온다');fakes.add(x.word);}});
  }
 }
 assert.equal(shapes.size,SHAPES.length);assert.equal(fakes.size,FAKE_WORDS.length);
 for(const w of FAKE_WORDS){assert.ok(w.startsWith('얼')&&w.endsWith('!')&&w!=='얼음!');}
});
test('진짜와 가짜는 신호 길이도, 앞에서 움직인 시간도 같은 범위다: 시간으로는 가릴 수 없다',()=>{
 const got={real:{signal:[] as number[],move:[] as number[]},fake:{signal:[] as number[],move:[] as number[]}},avg=(x:number[])=>x.reduce((a,b)=>a+b,0)/x.length;
 for(const seed of SEEDS){const plan=freezePlan(seed);plan.forEach((s,i)=>{if(s.kind==='signal'&&s.round){const to=got[s.real?'real':'fake'];to.signal.push(s.seconds);to.move.push(plan[i-1].seconds);}});}
 assert.ok(got.fake.signal.length>300);
 assert.ok(Math.abs(avg(got.real.signal)-avg(got.fake.signal))<.1);assert.ok(Math.abs(avg(got.real.move)-avg(got.fake.move))<.5);
 for(const k of ['signal','move'] as const)for(const f of [Math.min,Math.max])assert.ok(Math.abs(f(...got.real[k])-f(...got.fake[k]))<=.3,k);
});

/* ── 답 ── */
test('둘째 마당부터는 진짜도 가짜도 답이 열리기 전 화면이 말 하나만 다르다. 그림도 없고, 열리면 어떻게 하는지 나온다',()=>{
 let real=0,fake=0;
 for(const seed of SEEDS.slice(0,80))for(const seated of [false,true]){
  const plan=freezePlan(seed),looks=new Map<number,Set<string>>();
  plan.forEach((s,i)=>{
   const raw=cueAt('play',i,seed,seated);assert.equal(raw.seconds,s.seconds);if(s.kind!=='signal')return;
   assert.equal(raw.text,s.word);assert.equal(raw.say,s.word);
   if(!s.round){assert.equal(raw.reveal,undefined);assert.equal(raw.pose,'freeze');return;}
   const {text,say,seconds,...rest}=screenCue(raw,false);assert.equal(text,say);assert.equal(seconds,s.seconds);assert.ok(!('pose' in rest)&&!('reveal' in rest)&&!('move' in rest),Object.keys(rest).join());
   looks.set(s.round,(looks.get(s.round)??new Set()).add(JSON.stringify(rest)));
   const after=screenCue(raw,true);assert.equal(after.text,s.word);assert.equal(after.say,s.word,'답이 열려도 말은 다시 하지 않는다');
   if(s.real){real++;assert.match(after.sub!,/^얼음이 맞아요 → .+멈춰요$/);assert.equal(after.pose,freezeShapes(seed)[s.round].pose);}else{fake++;assert.equal(after.sub,'얼음이 아니에요 → 계속 움직여요');assert.equal(after.pose,'run');}
  });
  for(const [round,x] of looks)assert.equal(x.size,1,`${seed} ${round}마당`);
 }
 assert.ok(real>200&&fake>100);
});
test('움직임이 나오는 동안의 글에는 언제·몇 초·곧 같은 말이 없고, 규칙 줄은 신호 때와 똑같다',()=>{
 for(const seed of SEEDS.slice(0,60))for(const seated of [false,true])freezePlan(seed).forEach((s,i,plan)=>{
  const c=cueAt('play',i,seed,seated),all=[c.text,c.sub,c.say,c.kicker].join(' ');assert.doesNotMatch(all,/\d|곧|초 |이제|남았|준비/,all);
  if(s.kind==='move'){assert.equal(c.reveal,undefined);assert.ok(c.pose);const next=cueAt('play',i+1,seed,seated);if(plan[i+1]?.round)assert.equal(c.sub,next.sub);}
 });
});

/* ── 판의 흐름 ── */
const hooks=(seated=false):FunHooks=>({lateAnswer:s=>hidesAnswer(surpriseFreeze,s,seated),cueSeconds:s=>s.phase==='demo'||s.phase==='result'?undefined:cueOf(surpriseFreeze,s,seated).seconds});
/** 한 판을 끝까지 돌려 본 판에서 신호마다 나온 때(ms). */
function timeline(seed:number){
 let s:FunState=base(seed).state,t=0,main=0;const at:{t:number;kind:string;word:string;open:number|null;end:number}[]=[];assert.equal(s.phase,'tutorial');
 while(s.phase!=='result'&&t<400_000){
  const p=s;t+=250;s=reduce(s,{type:'tick',ms:250},hooks());assert.equal(isFinalCountdown(s),false,'끝을 거꾸로 세지 않는다');assert.deepEqual(surprisesNow(s),[]);assert.equal(s.event??null,null,'깜짝 이벤트가 없다');
  if(s.phase!=='play')continue;if(p.phase!=='play')main=t;
  const step=freezePlan(seed)[s.cueIndex];if(p.phase!=='play'||p.cueIndex!==s.cueIndex){if(at.length)at[at.length-1].end=t;at.push({t,kind:step.kind,word:step.kind==='signal'?step.word:'',open:null,end:t});}
  if(typeof s.answerMs==='number'&&at.at(-1)!.open===null)at.at(-1)!.open=t;
 }
 return {at,main,end:t,state:s};
}
test('한 판은 연습 12초와 본 판 150초, 합쳐 약 3분이다. 마지막 승부 없이 바로 결과이고, 답은 신호의 끝 무렵에 열린다',()=>{
 assert.equal(nextPhase({phase:'play',timing:surpriseFreeze.timing}),'result');assert.equal(nextPhase({phase:'play',timing:{...surpriseFreeze.timing,climax:60}}),'climax');
 const plays=[1,2].map(seed=>timeline(seed*991));
 for(const p of plays){
  assert.equal(p.state.phase,'result');assert.ok(p.end>=160_000&&p.end<=170_000,`${p.end}`);
  const shown=p.at.filter(x=>x.kind==='signal'&&x.end>x.t);assert.ok(shown.length>=7,`${shown.length}`);
  p.at.forEach((x,i)=>{const prev=p.at[i-1];if(x.kind==='signal'&&prev)assert.ok(x.t-prev.t>=3900&&x.t-prev.t<=14_500,`${x.t-prev.t}`);});
  for(const x of shown.filter(x=>x.open!==null))assert.ok((x.open!-x.t)/(x.end-x.t)>=ANSWER_AT-.05,`${x.word} ${(x.open!-x.t)/(x.end-x.t)}`);
  assert.ok(shown.some(x=>x.open!==null&&x.word==='얼음!')&&shown.some(x=>x.open!==null&&x.word!=='얼음!'));
 }
 assert.notDeepEqual(plays[0].at.map(x=>x.t),plays[1].at.map(x=>x.t),'두 판의 멈추는 때가 다르다');
});

/* ── 진짜 화면(가짜 React·시계) ── */
const SECONDS=/⏱|남은 시간|\d+ ?초|role="timer"|fun-timebar|countdown|data-final/i;
test('하는 동안 화면·읽어 주는 글·리모컨에 남은 초가 없고, 신호가 나오기 전까지 화면이 그대로다. 진짜와 가짜의 화면과 소리는 말만 다르다',()=>{
 const kinds={real:0,fake:0};const whens:string[]=[];
 for(const [seed,seated] of [[2,false],[5,true],[9,false]] as const){
  const a=app(ID,{seed});assert.doesNotMatch(a.html('fun-intro').replace(/놀이 150초/,''),SECONDS);if(seated)a.check(/^앉아서 하기/);toMain(a);
  const when:number[]=[],start=a.env.now,shapes=new Map<number,Set<string>>(),still=new Map<number,Set<string>>(),beeps=new Map<string,Set<string>>();let last=-1,mark=0;
  toResult(a,()=>{
   if(a.phase()!=='play')return;
   const s=a.state(),step=freezePlan(s.seed)[s.cueIndex],html=a.html('fun-arena'),sent=a.env.sent.at(-1)!;
   assert.doesNotMatch(html,SECONDS);assert.ok(sent.hidesTime);assert.equal(sent.secondsLeft%60,0,'리모컨에는 분만 간다');assert.deepEqual(sent.events,[]);
   assert.match(a.text('fun-head'),/판 끝까지 약 [123]분/);assert.equal(a.has('fun-timer'),false);
   assert.doesNotMatch(JSON.stringify(sent),/맞아요|아니에요 →/);
   if(s.cueIndex!==last){if(step.kind==='signal'){if(step.word==='얼음!')when.push(a.env.now-start);beeps.set(step.word==='얼음!'?`real${step.round}`:`fake${step.round}`,new Set([a.env.sounds.slice(mark).join()]));}last=s.cueIndex;}
   mark=a.env.sounds.length;
   const shape=html.replace(/판 끝까지 약 \d분/,'');still.set(s.cueIndex*2+(typeof s.answerMs==='number'?1:0),(still.get(s.cueIndex*2+(typeof s.answerMs==='number'?1:0))??new Set()).add(shape));
   if(step.kind==='signal'&&step.round){
    if(typeof s.answerMs!=='number'){kinds[step.real?'real':'fake']++;assert.doesNotMatch(html,/맞아요|아니에요|data-pose/);shapes.set(step.round,(shapes.get(step.round)??new Set()).add(shape.replace(`>${step.word}<`,'>말!<')));}
    else assert.match(html,step.real?/얼음이 맞아요 → /:/얼음이 아니에요 → 계속 움직여요/);
   }
  });
  for(const [k,x] of still)assert.equal(x.size,1,`${seed}: ${k>>1}번째 신호에서 화면이 저절로 바뀐다(언제인지 짐작하게 된다)`);
  for(const [round,x] of shapes)assert.equal(x.size,1,`${seed} ${round}마당: 진짜와 가짜의 화면이 다르다`);
  for(const round of [1,2])if(beeps.has(`fake${round}`)&&beeps.has(`real${round}`))assert.deepEqual(beeps.get(`fake${round}`),beeps.get(`real${round}`),'소리로 답을 알 수 없다');
  assert.ok(!a.env.said.some(t=>/맞아요|아니에요|초 남|본게임|마지막 승부/.test(t)),a.env.said.join());assert.ok(a.env.said.includes('시작!'));
  assert.deepEqual(a.titles(),['🙋 한 번도 안 흔들린 사람, 손!']);assert.doesNotMatch(a.html('fun-result'),/점수|\d점|우승|탈락|벌칙/);
  assert.equal(a.env.records.length,1);assert.ok(!('팀 점수' in a.env.records[0].metrics));whens.push(when.join());
 }
 assert.ok(kinds.real&&kinds.fake);assert.equal(new Set(whens).size,3,'판마다 멈추는 때가 다르다');
});
test("단추: 연습 다음은 '놀이 시작', 하는 동안은 '결과 발표'(두 번 눌러야 한다)와 일시정지. 깜짝 이벤트·점수판·모든 팀 +1은 어디에도 없다",()=>{
 const a=app(ID,{seed:4});a.press(/^▶ 시작/);assert.equal(a.phase(),'tutorial');assert.ok(a.buttons().some(t=>/놀이 시작/.test(t)));toMain2(a);
 assert.ok(!a.buttons().some(t=>/깜짝|점수|모든 팀|마지막 승부|본게임/.test(t)),a.buttons().join());assert.doesNotMatch(a.html('fun-arena'),/본게임/);
 a.press(/^⏭ 결과 발표/);assert.equal(a.phase(),'play','한 번은 묻는다');assert.match(a.text('fun-skip-hint'),/한 번 더 누르면 판이 끝나요/);a.press(/한 번 더/);a.wait(300);assert.equal(a.titles().length,1);assert.equal(a.phase(),'result');
 const one=a.stepNext();assert.equal(one.length,1);assert.match(a.label(one[0]),/한 번 더/);assert.ok(!a.buttons().some(t=>/한 판 더/.test(t)));
 // 연습만 하고 끝내면 손들기를 묻지 않는다.
 const b=app(ID,{seed:4});b.press(/^▶ 시작/);b.press(/^■ 끝내기/);b.press(/한 번 더 누르면 끝나요/);b.wait(300);assert.deepEqual(b.titles(),['연습만 했어요']);assert.ok(!b.env.said.some(t=>/손!|본게임/.test(t)));
});
const toMain2=(a:ReturnType<typeof app>)=>{a.press(/놀이 시작/);assert.equal(a.phase(),'play');};
test('휴대폰 리모컨: 초 대신 분, 마지막 승부·깜짝 이벤트 단추 없이 일시정지와 끝내기만. 옛 화면이 보낸 상태와 다른 놀이는 전과 같다',()=>{
 const tv=app(ID,{seed:3});tv.press(/^▶ 시작/);const practice=tv.env.sent.at(-1)!;toMain2(tv);tv.wait(1000);const play=tv.env.sent.at(-1)!;
 const a=app(ID,{page:'remote'});a.show(practice);assert.ok(a.buttons().some(t=>/놀이 시작/.test(t)));assert.doesNotMatch(a.text(),/초|본게임/);
 a.show(play);assert.match(a.text('frp-snap'),/깜짝 얼음 · 놀이 · 판 끝까지 약 3분/);assert.doesNotMatch(a.text(),/\d초|본게임|마지막 승부|깜짝 이벤트|점수/);assert.match(a.text('frp-next'),/놀이 중이에요/);
 a.press(/더 보기/);assert.ok(!a.buttons().some(t=>/마지막 승부|황금|거꾸로|이벤트/.test(t)),a.buttons().join());assert.ok(a.buttons().some(t=>/끝내기/.test(t))&&a.buttons().some(t=>/일시정지/.test(t)));
 const other:FunRemoteSnapshot={gameId:'sig-boss-raid',gameName:'우리 반 보스전',phase:'play',phaseLabel:'본게임',paused:false,secondsLeft:30,teams:2,scores:[0,0],scoreLabel:'점수',cue:'팔 위로!',combo:0,comboFull:false,events:['golden']};
 a.show(other);assert.match(a.text('frp-snap'),/⏱ 30초/);assert.ok(a.buttons().some(t=>/마지막 승부로/.test(t)));assert.match(a.text('frp-next'),/본게임 중이에요/);
 const {hidesTime,nextLabel,...old}=play;assert.ok(hidesTime&&nextLabel);assert.ok(!('hidesTime' in funRemote.parseSnapshot(old)!));
 for(const bad of [1,'true',{}])assert.ok(!('hidesTime' in funRemote.parseSnapshot({...play,hidesTime:bad})!));assert.ok(!('nextLabel' in funRemote.parseSnapshot({...play,nextLabel:7})!));
});

/* ── 준비운동으로만 ── */
test('깜짝 얼음은 본게임 어디에도 들어가지 않는다: 후보·다른 본게임·비 오는 날·차시 계획·주소로 고르기·지도안',()=>{
 assert.equal(isMainId(ID),false);assert.equal(mainOf(ID),undefined);assert.ok(!MAIN_SIGNATURE_GAMES.some(g=>g.id===ID));assert.ok(READY_SIGNATURE_GAMES.some(g=>g.id===ID));
 for(const {id:grade} of TODAY_GRADES)for(const space of TODAY_SPACES)for(const noGear of [undefined,true] as const){
  assert.ok(!mainCandidates(grade,space,!!noGear).some(m=>m.id===ID));
  for(const minutes of TODAY_MINUTES)for(const l of buildWeekPlan({...DEFAULT_TODAY,grade,space,minutes,noGear},8,EMPTY_PROGRESS,'2026-12-21').lessons){assert.notEqual(l.mainId,ID);assert.ok(!l.plan.stages.some(s=>s.kind!=='warmup'&&s.gameId===ID));}
  if(grade==='1~2학년')continue;
  for(let seed=0;seed<40;seed++){
   const plan=buildTodayPlan({...DEFAULT_TODAY,grade,space,noGear},seed),run=startRun(plan,1000);assert.ok(plan.stages.every(s=>s.gameId!==ID||s.kind==='warmup'));
   assert.ok(!otherMains(run,99).some(m=>m.id===ID)&&!rainCandidates(run,CLASSROOM_SPACE,99).some(m=>m.id===ID));
  }
 }
 // 누가 본게임으로 적어 보내도 받지 않는다.
 const asked=buildTodayPlan(set({mainId:ID}),3);assert.notEqual(asked.stages.find(s=>s.kind==='main')!.gameId,ID);
 const run=startRun(buildTodayPlan(set(),3),1000);assert.equal(addExtraMain(run,ID).extraMains?.includes(ID)??false,false);assert.equal(swapToClassroom(startRun(buildTodayPlan(set({space:GYM_SPACE}),3),1000),ID).plan.stages.find(s=>s.kind==='main')!.gameId!==ID,true);
 const q=new URLSearchParams(lessonPath(buildWeekPlan(DEFAULT_TODAY,2,EMPTY_PROGRESS,'2026-12-21').lessons[0]).split('?')[1]);q.set('main',ID);const p=parsePlannedLesson(q);assert.ok(!p||p.settings.mainId!==ID);
 // 지도안: 저절로 고르지 않지만 직접 고를 수는 있다.
 assert.ok(!autoLessonGames().some(g=>g.id===ID));assert.ok(autoLessonGames().some(g=>g.id==='sig-signal-captain'));
 for(const grade of UPPER)for(const domain of ['자동','스포츠','운동','표현'] as const)assert.notEqual(generateLessonPlan(grade,40,domain,'','자동 추천',24,'교실','교사용 1대',[],undefined,'auto').recommendedGame?.game.id,ID);
});
test('활동 찾기에는 나온다: 이름·얼음·준비운동으로 찾고, 단계는 준비운동 하나이고, 추천 47개에 들어 있다',()=>{
 const game=AVAILABLE_GAMES.find(g=>g.type===ID)!;assert.equal(game.name,'깜짝 얼음');assert.equal(game.emoji,'🧊');assert.match(game.desc,/^움직이다가 “얼음!”이 나오면 그 자리에서 멈춰요/);
 for(const q of ['깜짝 얼음','얼음','준비운동','3학년 준비운동','6학년 얼음'])assert.ok(AVAILABLE_GAMES.filter(activitySearch(q)).some(g=>g.type===ID),q);
 assert.deepEqual(lessonStages(game),['warmup']);assert.ok(FEATURED_GAMES.some(g=>(g as Any).type===ID));assert.equal(FEATURED_GAMES.length,47);assert.equal(RECOMMENDED_COUNT,47);
 for(const space of TODAY_SPACES)assert.ok(activityFit(game).spaces.includes(space),space);
});
test('소개 글과 자료: 3분·3~6학년·[4체02-03]·점수 없음. 벌·탈락·동물 흉내를 시키지 않고, 앉아서 하는 방법과 넓은 곳에서 걷는 방법이 있다',()=>{
 const g=getSignatureGame(ID)!,meta=signatureLessonMeta(g),words=JSON.stringify([g.oneLine,g.rules,g.reflection,g.nextChallenge,g.seatedNote,g.demo,g.safetyTips,g.teachingTips,g.handsUp,meta]);
 assert.equal(g.name,'깜짝 얼음');assert.equal(g.emoji,'🧊');assert.equal(g.minutes,3);assert.deepEqual(g.grades,UPPER);assert.equal(g.achievement.code,'[4체02-03]');assert.equal(g.scoreboard,'none');assert.equal(g.warmupOnly,true);
 assert.deepEqual(meta.activityModes,['학급 전체']);assert.ok(isSignatureId(ID));
 assert.doesNotMatch(words,/우승|벌칙|벌로|아웃|흉내|팀 점수|체력이 는다|더 많이 움직/);assert.match(g.teachingTips.join(' '),/빼지 않아요[\s\S]*체육관이나 운동장에서는 천천히 걸어 다니면서/);assert.match(g.seatedNote,/^앉아서/);assert.match(g.rules[0],/^제자리에서/);assert.doesNotMatch(g.rules.join(' '),/의자/,'체육관과 운동장에서도 쓰는 글이다');assert.doesNotMatch(words,/손바닥을 대/,'닿지 않고 한다');
 // 앉아서 하면 일어서야 하는 동작이 나오지 않는다.
 for(const seed of SEEDS.slice(0,60))freezePlan(seed).forEach((s,i)=>{const c=cueAt('play',i,seed,true);if(s.kind==='move')assert.doesNotMatch(c.text,/걸어요|들며 걸|굽혔다/,c.text);});
});

/* ── 오늘 수업 ── */
test('3~6학년 교실의 준비운동은 차례를 기다리지 않는 셋이고, 체육관·운동장은 전의 것에 깜짝 얼음을 더한다. 1~2학년 교실도 셋이 넘는다',()=>{
 const ids=(grade:TodayGrade,space:typeof TODAY_SPACES[number])=>stageCandidates('warmup',grade,space).map(g=>g.type);
 for(const grade of UPPER){
  assert.deepEqual(ids(grade,CLASSROOM_SPACE).sort(),[FIRST_WARMUP,...TOGETHER].sort());
  for(const space of TODAY_SPACES.filter(s=>s!==CLASSROOM_SPACE))assert.deepEqual(ids(grade,space).sort(),[FIRST_WARMUP,...WAITING,'phone-play-104','phone-play-102'].sort());
 }
 assert.equal(FIRST_WARMUP,ID);assert.equal(new Set(WARMUP_IDS).size,WARMUP_IDS.length);
 const low=ids('1~2학년',CLASSROOM_SPACE);assert.ok(low.length>=3&&!low.includes(ID)&&!low.some(x=>WAITING.includes(x)),low.join());
 // 새로 넣은 둘은 정말 반 전체가 같은 신호를 함께 한다: 맡은 사람도, 외울 것도, 기다림도 없다.
 for(const id of TOGETHER){const p=PHONE_PLAY_BY_ID.get(id)!;assert.equal(p.kind,'signal',id);assert.equal(p.players,'혼자',id);for(let round=0;round<3;round++)for(const seated of [false,true]){const v=classRoundView(p,round,'기본 방법',seated,3);assert.ok(!v.memory&&!v.secret&&!v.steps.length&&(seated||v.cues.length>1),`${id} ${round}`);assert.doesNotMatch([v.brief,...v.cues,...v.rules].join(' '),/차례대로|앞사람|기다려|한 명씩|순서대로|술래/,id);}}
});
test('한 번도 안 해 본 기기의 첫 준비운동은 깜짝 얼음이다. 해 본 뒤에는 최근에 한 것을 피하고, 다른 본게임을 눌러도 준비운동은 그대로다',()=>{
 for(const grade of UPPER)for(const space of TODAY_SPACES){
  let history:string[]=[],last='';const seen=new Map<string,number>(),list=stageCandidates('warmup',grade,space).map(g=>g.type);
  for(const day of DAYS){
   const s=set({grade,space});assert.equal(warm(todayPlan(day,s,0,0,[])),ID);assert.equal(warm(todayPlan(day,s,0,0,['phone-play-056','sig-signal-captain'])),ID);
   assert.notEqual(warm(todayPlan(day,s,1,0,[])),ID,"'다른 활동으로'를 누르면 바뀐다");
   const plan=todayPlan(day,s,0,0,history),now=warm(plan);assert.equal(warm(todayPlan(day,s,0,1,history)),now);assert.deepEqual(todayPlan(day,s,0,0,history),plan);
   assert.notEqual(now,last,`${day} ${space}`);assert.ok(list.includes(now));seen.set(now,(seen.get(now)??0)+1);last=now;
   history=[...new Set([...plan.stages.flatMap(x=>x.gameId??[]).reverse(),...history])];
  }
  assert.equal(seen.size,list.length,'모든 후보가 돌아가며 나온다');for(const [id,n] of seen)assert.ok(n>=DAYS.length/list.length/2,`${space} ${id} ${n}`);
 }
});
test('차시 계획과 1~2학년은 지난 기록을 섞지 않고 씨앗으로만 고른다: 계획표와 연 수업이 같다',()=>{
 for(const grade of UPPER)for(const space of TODAY_SPACES)for(const week of ['2026-12-21','2027-03-01','2027-03-08'])for(const l of buildWeekPlan(set({grade,space}),8,{...EMPTY_PROGRESS,plays:[{id:'phone-play-020',at:5}]} as Any,week).lessons){
  const p=parsePlannedLesson(new URL(lessonPath(l),'https://x.test').searchParams)!;assert.deepEqual(buildTodayPlan(p.settings,p.seed).stages,l.plan.stages);assert.ok(stageCandidates('warmup',grade,space).some(g=>g.type===warm(l.plan)));
 }
 const kinds=new Set(Array.from({length:60},(_,seed)=>warm(buildTodayPlan(set(),seed))));assert.equal(kinds.size,3,'계획에는 셋이 고루 나온다');
 const low=set({grade:'1~2학년',mainId:mainCandidates('1~2학년',CLASSROOM_SPACE)[0].id});for(const day of DAYS.slice(0,30))assert.equal(warm(todayPlan(day,low,0,0,['weather_dance'])),warm(buildTodayPlan(low,todaySeed(day,low))));
});
test('비가 와서 교실로 옮기면 아직 시작하지 않은 준비운동도 교실 것으로 바뀐다. 시작했거나 끝낸 것은 그대로다',()=>{
 let changed=0,kept=0;
 for(const grade of UPPER)for(let seed=0;seed<60;seed++){
  const run=startRun(buildTodayPlan(set({grade,space:GYM_SPACE}),seed),1_000_000),main=rainCandidates(run)[0].id,old=warm(run.plan),room=stageCandidates('warmup',grade,CLASSROOM_SPACE).map(g=>g.type);
  const moved=swapToClassroom(run,main);assert.ok(room.includes(warm(moved.plan)));assert.equal(moved.plan.stages[0].title,AVAILABLE_GAMES.find(g=>g.type===warm(moved.plan))!.name);assert.ok(parseRun(JSON.parse(JSON.stringify(moved))));assert.deepEqual(swapToClassroom(run,main),moved,'다시 해도 같다');
  if(room.includes(old))assert.equal(warm(moved.plan),old);else changed++;
  assert.equal(warm(swapToClassroom(markBegun(run,1_000_500),main).plan),old,'하던 준비운동은 바꾸지 않는다');assert.equal(warm(swapToClassroom(advanceRun(run,'done',1_200_000),main).plan),old,'끝낸 준비운동은 바꾸지 않는다');kept++;
 }
 assert.ok(changed>60&&kept);
 // 운동장에서 체육관으로 옮길 때는 같은 후보라 그대로다.
 for(let seed=0;seed<20;seed++){const run=startRun(buildTodayPlan(set({space:TODAY_SPACES[2]}),seed),1000);assert.equal(warm(swapToSpace(run,rainCandidates(run,GYM_SPACE)[0].id,GYM_SPACE).plan),warm(run.plan));}
});
test("준비운동 단계의 글은 다른 준비운동과 같다: '한 번 약 3분 · N번'",()=>{
 for(const minutes of TODAY_MINUTES){const plan=buildTodayPlan(set({minutes}),3),stage=plan.stages[0];
  assert.equal(stagePlanText({...stage,gameId:ID}),stagePlanText({...stage,gameId:'phone-play-056'}));assert.match(stagePlanText({...stage,gameId:ID}),/한 번 약 3분/);}
 assert.equal(currentStage(startRun(todayPlan(DAYS[0],set(),0,0,[]),1000))!.gameId,ID);
});
