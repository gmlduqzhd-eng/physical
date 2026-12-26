import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as funRemote from '../src/application/funRemote';
import {getSignatureGame,MAIN_SIGNATURE_GAMES,signatureLessonMeta} from '../src/domain/signatureGames';
import {HINT_AFTER,LAWS,SHOW_SECONDS,currentLaw,hintShown,lawOrder,lawScreen,lawStep,lawsSeen,newLawGame,roundLine,secretLaw,secretLawCue,type LawAction,type LawGame} from '../src/domain/signature/sig-secret-law';
import {createFunState} from '../src/domain/funLoop';
import {roundSeed} from '../src/presentation/components/minigames/signature/signatureCue';
import {activityFit} from '../src/domain/activityFit';
import {activitySearch} from '../src/domain/activitySearch';
import {FEATURED_GAMES} from '../src/domain/featuredGames';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {lessonStages} from '../src/domain/lessonStage';
import {NO_STANDARD_ACTIVITIES,reviewedCodes} from '../src/domain/reviewedStandards';
import {START_LINE_MAX,START_PICTURES} from '../src/domain/startPictures';
import {twistsOf} from '../src/domain/signature/twists';
import {CLASSROOM_SPACE,TODAY_GRADES,mainCandidates} from '../src/domain/todayLesson';
import {isMainId} from '../src/domain/todayMains';
import {app,toMain,toResult} from './signature-for-test';

// round 182 · 비밀 법칙 탐정: 탐정이 뒤돈 5초 동안만 법칙이 보이고, 가린 뒤에는 TV·말·리모컨 어디에도 없다.
const ID='sig-secret-law',SEEDS=Array.from({length:200},(_,i)=>i*7919+3);
const TEXTS=LAWS.map(l=>l.text);
/** 법칙 글이 하나라도 들어 있는지. */
const leaks=(s:string)=>TEXTS.filter(t=>s.includes(t));
const play=(seed:number,actions:readonly LawAction[],g:LawGame=newLawGame())=>actions.reduce((x,a)=>lawStep(seed,x,a),g);
/** 화면 글에 쓰지 않는 말. 이 놀이는 '탐정 놀이'라고만 부른다. */
const NOT_CALLED=/표현|춤|댄스|안무/;
const UNSAFE=/달리|달려|뛰|점프|눕|엎드|기어|눈을 감|눈 감|눈을 가|만지|잡아|잡고|밀어|밀치|업어|업고|뒤로 걷|뒷걸음|돌아요|빙글|한 발로/;
const BANNED=/사고가 준다|더 많이 움직|운동량|체력이 는|심의|성취기준 완전|연구가 증명|탈락|아웃|벌칙|방해/;

test('법칙은 스무 개 안쪽이고, 저마다 다르고, 짧은 해요체 한 줄이며, 다칠 수 있는 움직임이 없다',()=>{
 assert.ok(LAWS.length>=12&&LAWS.length<=20,`${LAWS.length}개`);
 assert.equal(new Set(LAWS.map(l=>l.id)).size,LAWS.length);assert.equal(new Set(TEXTS).size,LAWS.length);
 for(const l of LAWS){
  assert.match(l.id,/^[a-z-]+$/);assert.match(l.text,/요$/,l.text);assert.ok([...l.text].length<=20,l.text);
  assert.doesNotMatch(l.text,UNSAFE,l.text);assert.doesNotMatch(l.text,NOT_CALLED,l.text);assert.doesNotMatch(l.text.replace('TV',''),/[A-Za-z!]/,l.text);
 }
});
test('법칙마다 힌트 한 줄이 있고, 힌트는 어디를 볼지만 알려 준다(법칙 글이 들어 있지 않다)',()=>{
 for(const l of LAWS){
  assert.match(l.hint,/봐요$/,l.id);assert.ok([...l.hint].length>=4&&[...l.hint].length<=22,l.hint);assert.notEqual(l.hint,l.text);
  assert.deepEqual(leaks(l.hint),[],l.hint);assert.doesNotMatch(l.hint,UNSAFE);
  // 법칙의 답이 되는 말(어깨보다 낮게, 세 걸음, 머리 위…)을 그대로 옮기지 않는다.
  const answer=l.text.replace(/(둬요|올려요|걸어요|움직여요|쥐어요|흔들어요|뻗어요|봐요|붙여요|쳐요|멈춰요|기울여요|엇갈려요)$/,'').trim();
  assert.ok(!l.hint.includes(answer),`${l.hint} ⊃ ${answer}`);
 }
});
test('차례는 씨앗으로 정해진다: 같은 씨앗이면 같고, 판마다 다르고, 한 차례 안에서 되풀이하지 않는다',()=>{
 const firsts=new Set<string>(),orders=new Set<string>();
 for(const seed of SEEDS){
  const a=lawOrder(seed),b=lawOrder(seed);assert.deepEqual(a,b);
  assert.equal(a.length,LAWS.length);assert.equal(new Set(a).size,LAWS.length,'되풀이 없음');assert.deepEqual([...a].sort(),LAWS.map(l=>l.id).sort());
  firsts.add(a[0]);orders.add(a.join());
 }
 assert.equal(firsts.size,LAWS.length,'어느 법칙이든 첫 판에 나올 수 있다');assert.ok(orders.size>SEEDS.length*0.95);
 // '한 판 더'는 앞 판과 다른 차례로 시작한다.
 for(const last of SEEDS.slice(0,40)){let n=0;const seed=roundSeed(secretLaw,last,()=>[0.5,0.5,0.25,0.75,0.1][n++%5]);assert.notEqual(secretLaw.orderKey!(seed),secretLaw.orderKey!(last));}
});
test('한 수업에서 같은 법칙이 다시 나오지 않는다: 이미 나온 법칙은 새 법칙이 다 나온 뒤로 간다',()=>{
 for(const seed of SEEDS.slice(0,60)){
  // 첫 판에서 다섯 법칙을 보고(하나는 들켜서 버림) 다음 판을 연다.
  let g=newLawGame();
  for(let i=0;i<4;i++)g=play(seed,['ready','hide','right','next'],g);
  g=play(seed,['ready','caught','ready','hide'],g);
  const seen=lawsSeen(seed,g);assert.equal(seen.length,6);assert.deepEqual(seen,lawOrder(seed).slice(0,6));
  const next=lawOrder(seed+1,seen),fresh=LAWS.length-seen.length;
  assert.equal(new Set(next).size,LAWS.length);
  assert.ok(next.slice(0,fresh).every(id=>!seen.includes(id)),'새 법칙이 먼저');assert.deepEqual([...next.slice(fresh)].sort(),[...seen].sort());
  // 둘째 판의 법칙도 씨앗으로 정해진다.
  assert.deepEqual(lawOrder(seed+1,seen),next);assert.equal(currentLaw(seed+1,newLawGame(seen)).id,next[0]);
 }
 // 아직 보여 주지 않은 법칙은 나온 것으로 세지 않는다.
 assert.deepEqual(lawsSeen(5,newLawGame()),[]);assert.equal(lawsSeen(5,play(5,['ready'])).length,1);
});
test('판의 흐름: 돌아서기 → 5초 보기 → 맞히기. 세 번 틀리면 힌트, 그래도 모르면 바로 알려 주고, 남는 것은 몇 번 만에 맞혔나뿐이다',()=>{
 assert.equal(SHOW_SECONDS,5);assert.equal(HINT_AFTER,3);
 for(const seed of SEEDS.slice(0,40)){
  const law=currentLaw(seed,newLawGame());
  let g=play(seed,['ready']);assert.equal(g.step,'show');g=play(seed,['hide'],g);assert.equal(g.step,'move');
  // 틀릴 때마다: 세 번째에 힌트가 나온다. 그 전에는 없다.
  for(let miss=1;miss<=HINT_AFTER;miss++){
   assert.equal(lawScreen(seed,g).hint,undefined,`${miss-1}번 틀림`);assert.ok(!hintShown(g));
   g=play(seed,['wrong'],g);assert.equal(g.step,'move');assert.equal(g.misses,miss);
  }
  assert.ok(hintShown(g));assert.equal(lawScreen(seed,g).hint,law.hint);assert.match(lawScreen(seed,g).buttons[1].label,/법칙 알려 주기/);
  // 힌트를 보고 맞히면 네 번 만에, 그래도 모르면 바로 알려 준다.
  const solved=play(seed,['right'],g);assert.deepEqual(solved.rounds,[{law:law.id,tries:4}]);assert.equal(lawScreen(seed,solved).text,'네 번 만에 맞혔어요');
  const told=play(seed,['wrong'],g);assert.equal(told.step,'answer');assert.deepEqual(told.rounds,[{law:law.id,tries:0}]);
  assert.equal(lawScreen(seed,told).text,'법칙을 알려 줄게요');assert.equal(lawScreen(seed,told).law,law.text);assert.equal(roundLine(told.rounds[0]),'법칙을 알려 줬어요');
  // 한 번에 맞히기, 다음 판은 다른 법칙.
  const quick=play(seed,['ready','hide','right']);assert.equal(lawScreen(seed,quick).text,'한 번 만에 맞혔어요');
  const second=play(seed,['next'],quick);assert.equal(second.step,'turn');assert.equal(second.misses,0);assert.notEqual(currentLaw(seed,second).id,law.id);assert.match(lawScreen(seed,second).sub,/탐정 모둠을 바꿔요/);
  // 점수도 순위도 빠지는 사람도 없다.
  assert.deepEqual(Object.keys(solved.rounds[0]).sort(),['law','tries']);
 }
});
test('들키면 바로 새 법칙: 보여 주는 동안에도 가린 뒤에도 누를 수 있고, 탐정은 다시 돌아선다. 들킨 법칙은 기록에 남지 않는다',()=>{
 for(const seed of SEEDS.slice(0,40))for(const before of [['ready'],['ready','hide'],['ready','hide','wrong','wrong']] as const){
  const g=play(seed,before),old=currentLaw(seed,g);
  assert.ok(lawScreen(seed,g).buttons.some(b=>b.action==='caught'&&/탐정이 화면을 봤어요 · 새 법칙/.test(b.label)));
  const n=play(seed,['caught'],g);
  assert.equal(n.step,'turn');assert.equal(n.misses,0);assert.deepEqual(n.rounds,[]);assert.notEqual(currentLaw(seed,n).id,old.id);
  assert.match(lawScreen(seed,n).sub,/새 법칙을 뽑았어요. 탐정은 다시 TV를 등지고 서요/);assert.ok(lawsSeen(seed,n).includes(old.id),'들킨 법칙은 이 수업에서 다시 나오지 않는다');
 }
 // 받을 수 없는 때의 명령은 아무 일도 하지 않는다.
 const g=newLawGame();for(const a of ['hide','right','wrong','caught','next'] as const)assert.equal(lawStep(1,g,a),g,a);
 const moving=play(1,['ready','hide']);for(const a of ['ready','hide','next'] as const)assert.equal(lawStep(1,moving,a),moving,a);
});
test('법칙 글은 보여 주는 5초와 판이 끝난 뒤에만 있다: 가린 동안의 화면 값·말·엔진 신호(리모컨)에는 없다',()=>{
 let shown=0;
 for(const seed of SEEDS)for(const steps of [[],['ready'],['ready','hide'],['ready','hide','wrong'],['ready','hide','wrong','wrong','wrong'],['ready','hide','right'],['ready','hide','right','next'],['ready','caught']] as LawAction[][]){
  const g=play(seed,steps),s=lawScreen(seed,g),law=currentLaw(seed,g);
  if(g.step==='show'||g.step==='answer'){assert.equal(s.law,law.text);shown++;}
  else{assert.ok(!('law' in s));assert.deepEqual(leaks(JSON.stringify(s)),[],`${g.step}: ${JSON.stringify(s)}`);}
  // 큰 신호 칸과 단추에는 언제나 법칙이 없다(법칙은 law 칸에만).
  assert.deepEqual(leaks(JSON.stringify([s.text,s.sub,s.buttons,s.tries,s.hint])),[]);
  // 보여 주는 동안에는 '탐정은 뒤돌아요'가 큰 글씨이고, 아무 말도 하지 않는다(탐정이 듣는다).
  if(g.step==='show'){assert.equal(s.text,'탐정은 뒤돌아요');assert.equal(s.say,'');}
  if(g.step==='turn')assert.equal(s.text,'탐정은 뒤돌아요');
  if(g.step!=='answer')assert.deepEqual(leaks(s.say),[]);
 }
 assert.ok(shown>300);
 // 엔진 신호: 어느 단계·번호·씨앗에도 법칙이 없다. 리모컨에는 이 신호의 글만 간다.
 for(const seed of SEEDS.slice(0,50))for(const phase of ['tutorial','play','climax'] as const)for(let index=0;index<30;index++)for(const seated of [false,true]){
  const cue=secretLawCue({phase,index,seed,reversed:false,frozen:false,seated,teams:1,state:createFunState({teams:1,timing:secretLaw.timing,seed})});
  assert.deepEqual(leaks(JSON.stringify(cue)),[]);assert.equal(cue.reveal,undefined);assert.doesNotMatch(JSON.stringify(cue),NOT_CALLED);
  if(phase==='play'){assert.equal(cue.text,'탐정 놀이');assert.equal(cue.seconds,secretLaw.timing.play,'판은 선생님이 넘기므로 신호가 저절로 바뀌지 않는다');}
 }
});
test('글: 탐정 놀이라고 부르고, 점수·우승·탈락이 없고, 쓰면 안 되는 말이 없다',()=>{
 const g=getSignatureGame(ID)!,meta=signatureLessonMeta(g);
 const screens=SEEDS.slice(0,30).flatMap(seed=>[[],['ready'],['ready','hide'],['ready','hide','wrong','wrong','wrong'],['ready','hide','wrong','wrong','wrong','wrong'],['ready','hide','right']].map(a=>lawScreen(seed,play(seed,a as LawAction[]))));
 const words=JSON.stringify([g.name,g.oneLine,g.rules,g.reflection,g.nextChallenge,g.seatedNote,g.demo,g.safetyTips,g.teachingTips,g.handsUp,g.subCategory,g.achievement.title,g.achievement.desc,g.concept,meta.learningKeywords,meta.noDeviceAlternative,twistsOf(ID),screens,LAWS]);
 assert.doesNotMatch(words,NOT_CALLED);assert.doesNotMatch(words,BANNED);assert.doesNotMatch(words,/점수|우승|순위|\d등|이겼|졌어요/);
 assert.match(g.name,/탐정/);assert.match(g.subCategory,/탐정 놀이/);assert.equal(g.scoreboard,'none');assert.equal(g.scoringHint,'');assert.deepEqual(meta.activityModes,['학급 전체']);
 assert.match(g.teachingTips.join(' '),/누구도 놀이에서 빠지지 않아요/);assert.match(g.rules.join(' '),/5초[\s\S]*세 번 틀리면 힌트/);
 // 말끝과 느낌표.
 for(const s of screens){for(const t of [s.text,s.sub,s.tries,s.hint])if(t)assert.match(t,/요$|까요\?$/,t);assert.ok((JSON.stringify(s).match(/!/g)??[]).length<=1);}
 assert.equal(twistsOf(ID).length,3);
});

/* ── 진짜 화면 ── */
/** TV에 실린 것 전부(태그·속성·글). */
const tv=(a:ReturnType<typeof app>)=>a.html();
const sentLeaks=(a:ReturnType<typeof app>)=>leaks(JSON.stringify(a.env.sent));
test('TV 화면: 돌아서면 법칙이 5초 보이고 스스로 가려진다. 가린 뒤에는 화면·말·리모컨·이어 하기 기록 어디에도 법칙 글이 없다',()=>{
 const a=app(ID,{seed:4});
 assert.deepEqual(leaks(tv(a)),[],'시작 화면');assert.match(a.text('fun-intro'),/탐정 모둠은 TV를 등지고 서요/);assert.doesNotMatch(a.text('fun-intro'),/팀 수|점수/);
 toMain(a);
 // 돌아서기: 법칙이 아직 없다.
 assert.match(a.text('fun-signal'),/탐정은 뒤돌아요/);assert.deepEqual(leaks(tv(a)),[]);assert.equal(a.buttons().filter(b=>/법칙|맞혔|아니에요/.test(b)).join(' | '),'🙈 다 돌아섰어요 · 법칙 보기');
 a.press(/다 돌아섰어요 · 법칙 보기/);
 // 보여 주는 동안: 법칙 하나와 큰 '탐정은 뒤돌아요'.
 const law=currentLaw(a.state().seed,newLawGame());
 assert.deepEqual(leaks(tv(a)),[law.text]);assert.match(a.text('fun-cue'),/^탐정은 뒤돌아요$/);assert.match(a.text('sig-law-card'),new RegExp(`비밀 법칙\\s*${law.text}`));
 assert.deepEqual(leaks(a.html('fun-signal')),[],'큰 신호 칸에는 법칙이 없다');
 a.wait(SHOW_SECONDS*1000-300);assert.deepEqual(leaks(tv(a)),[law.text],'5초가 되기 전에는 보인다');
 a.wait(400);
 // 가린 뒤.
 assert.deepEqual(leaks(tv(a)),[],'5초 뒤에는 화면 어디에도 없다');assert.match(a.text('fun-cue'),/법칙을 지키며 움직여요/);assert.ok(!a.has('sig-law-card'));
 assert.deepEqual(leaks(JSON.stringify(a.session())),[],'이어 하기 기록에도 글이 없다');
 a.wait(20_000);assert.deepEqual(leaks(tv(a)),[]);
 // 세 번 틀리면 힌트, 그 전에는 없다.
 for(let i=0;i<HINT_AFTER;i++){assert.ok(!a.has('sig-law-hint'));a.press(/^❌ 아니에요$/);assert.deepEqual(leaks(tv(a)),[]);}
 assert.match(a.text('sig-law-hint'),new RegExp(law.hint));assert.ok(!a.buttons().includes('❌ 아니에요'));
 assert.deepEqual(leaks(a.env.said.join(' ')),[],'여기까지 읽어 준 말에 법칙이 없다');assert.ok(a.env.said.some(t=>t.includes(law.hint)));
 // 그래도 모르면 알려 준다.
 a.press(/모르겠어요 · 법칙 알려 주기/);assert.deepEqual(leaks(tv(a)),[law.text]);assert.match(a.text('fun-cue'),/법칙을 알려 줄게요/);
 // 둘째 판: 다른 법칙, 한 번에 맞히기.
 a.press(/다음 판 · 탐정 모둠 바꾸기/);assert.deepEqual(leaks(tv(a)),[]);assert.match(a.text('fun-cue-sub'),/탐정 모둠을 바꿔요/);
 a.press(/법칙 보기/);const second=leaks(tv(a));assert.equal(second.length,1);assert.notEqual(second[0],law.text);
 a.wait(SHOW_SECONDS*1000+100);assert.deepEqual(leaks(tv(a)),[]);a.press(/^⭕ 맞혔어요$/);assert.match(a.text('fun-cue'),/한 번 만에 맞혔어요/);assert.deepEqual(leaks(tv(a)),second);
 // 리모컨으로 간 것에는 처음부터 끝까지 법칙이 없다.
 assert.deepEqual(sentLeaks(a),[]);assert.ok(a.env.sent.filter(s=>s.phase==='play').every(s=>s.cue==='탐정 놀이'));assert.ok(a.env.sent.every(s=>s.scoreboard==='none'));
 // 휴대폰 리모컨 화면도 그대로 그려 본다.
 const phone=app(ID,{page:'remote'});for(const snap of a.env.sent.slice(-3)){phone.show(snap);assert.deepEqual(leaks(phone.html()),[]);}
 // 결과: 판마다 몇 번 만에 맞혔는지만. 겨루는 것이 없다.
 toResult(a);assert.match(a.text('sig-law-result'),/1판[\s\S]*법칙을 알려 줬어요[\s\S]*2판[\s\S]*한 번 만에 맞혔어요/);assert.ok(!a.has('fun-podium'));assert.doesNotMatch(a.html('fun-result'),/우승|\d점|순위/);
 assert.ok(a.env.said.some(t=>/법칙을 직접 만들어 보고 싶은 사람, 손/.test(t)));assert.equal(a.env.records.length,1);assert.ok(!('팀 점수' in a.env.records[0].metrics));
});
test('TV 화면: 들키면 새 법칙으로 바뀌고, 일시정지하면 법칙을 가리고 5초를 처음부터 센다. 한 판 더에는 앞에서 나온 법칙이 나오지 않는다',()=>{
 const a=app(ID,{seed:9});toMain(a);
 a.press(/법칙 보기/);const first=leaks(tv(a));assert.equal(first.length,1);
 // 보여 주는 중에 들킴.
 a.press(/탐정이 화면을 봤어요 · 새 법칙/);assert.deepEqual(leaks(tv(a)),[]);assert.match(a.text('fun-cue-sub'),/새 법칙을 뽑았어요/);
 a.press(/법칙 보기/);const second=leaks(tv(a));assert.equal(second.length,1);assert.notEqual(second[0],first[0]);
 // 일시정지: 멈춘 화면에는 법칙이 없고, 멈춘 동안에는 시간이 가지 않는다.
 a.wait(3000);a.key('p');assert.deepEqual(leaks(tv(a)),[],'멈춘 화면');a.wait(30_000);assert.deepEqual(leaks(tv(a)),[]);
 a.key('p');assert.deepEqual(leaks(tv(a)),second,'다시 시작하면 다시 보인다');a.wait(SHOW_SECONDS*1000-300);assert.deepEqual(leaks(tv(a)),second,'5초를 처음부터');a.wait(400);assert.deepEqual(leaks(tv(a)),[]);
 // 가린 뒤에 들킴.
 a.press(/탐정이 화면을 봤어요 · 새 법칙/);a.press(/법칙 보기/);const third=leaks(tv(a));assert.ok(!first.concat(second).includes(third[0]));
 a.wait(SHOW_SECONDS*1000+100);a.press(/맞혔어요/);
 // 법칙이 떠 있을 때 새로고침하면 돌아서기부터 다시 한다.
 a.press(/다음 판/);a.press(/법칙 보기/);assert.equal(leaks(tv(a)).length,1);
 const b=app(ID,{seed:9,storage:new Map(a.store)});b.press(/이어 하기/);assert.deepEqual(leaks(tv(b)),[],'되살린 화면');assert.match(b.text('fun-cue'),/탐정은 뒤돌아요/);
 // 한 판 더: 앞에서 나온 네 법칙은 새 법칙이 남아 있는 동안 나오지 않는다.
 const fourth=leaks(tv(a));a.wait(SHOW_SECONDS*1000+100);a.press(/맞혔어요/);
 toResult(a);a.press(/한 판 더/);a.wait(300);
 const old=[...first,...second,...third,...fourth],again:string[]=[];assert.equal(new Set(old).size,4);
 for(let i=0;i<LAWS.length-old.length;i++){
  if(a.phase()==='tutorial')a.press(/본게임 시작/);
  a.press(/법칙 보기/);const now=leaks(tv(a));assert.equal(now.length,1);again.push(now[0]);a.wait(SHOW_SECONDS*1000+100);a.press(/맞혔어요/);a.press(/다음 판/);
 }
 assert.equal(new Set(again).size,again.length);assert.ok(again.every(t=>!old.includes(t)),'새 법칙이 남아 있는 동안에는 되풀이하지 않는다');
 assert.deepEqual(sentLeaks(a),[]);
});
test('리모컨 명령으로는 판이 넘어가지 않고, 법칙도 열리지 않는다(점수·이벤트 명령을 받지 않는다)',()=>{
 const a=app(ID,{seed:6});toMain(a);
 for(const cmd of [{type:'scoreAll',delta:1},{type:'score',team:0,delta:1},{type:'event',event:'reverse'},{type:'special'}])a.remote(cmd);
 assert.match(a.text('fun-cue'),/탐정은 뒤돌아요/);assert.deepEqual(leaks(tv(a)),[]);assert.deepEqual(a.state().scores,[0]);assert.equal(a.state().event,null);
 for(const s of a.env.sent)assert.ok(funRemote.parseSnapshot(s),'리모컨이 읽을 수 있는 상태');
});

/* ── 등록 ── */
test('3~6학년 교실 활동으로 올라 있다: 활동 목록·검색·추천·수업 본게임 후보·자리 그림·판 규칙·화면 부품',()=>{
 const game=AVAILABLE_GAMES.find(g=>g.type===ID)!;assert.ok(game);assert.equal(game.name,'비밀 법칙 탐정');assert.equal(game.emoji,'🕵️');
 assert.deepEqual(game.grades,['3~4학년군','5~6학년군']);assert.ok(game.spaces!.includes('교실'));assert.ok(activityFit(game).spaces.includes(CLASSROOM_SPACE));
 assert.deepEqual(secretLaw.equipment,['교사 화면 1대(TV·전자칠판)','준비물 없음']);
 for(const q of ['비밀 법칙','탐정','법칙','5학년 탐정','3학년 탐정'])assert.ok(AVAILABLE_GAMES.filter(activitySearch(q)).some(g=>g.type===ID),q);
 assert.ok(!AVAILABLE_GAMES.filter(activitySearch('1학년 탐정')).some(g=>g.type===ID));
 const lesson=LESSON_GAME_CATALOG.find(l=>l.id===ID)!;assert.equal(lesson.route,`/play/${ID}`);assert.deepEqual(lesson.grades,['3~4학년군','5~6학년군']);assert.deepEqual(lesson.deviceMode,['교사용 1대']);
 assert.ok(FEATURED_GAMES.some(g=>g.type===ID));assert.ok(lessonStages(game).includes('main'));
 // 오늘 수업의 본게임 후보: 3~6학년 교실에는 있고 1~2학년에는 없다.
 assert.ok(isMainId(ID));assert.ok(MAIN_SIGNATURE_GAMES.some(g=>g.id===ID));
 for(const {id:grade} of TODAY_GRADES)assert.equal(mainCandidates(grade,CLASSROOM_SPACE,true).some(m=>m.id===ID),grade!=='1~2학년',grade);
 // 자리 그림과 판 규칙.
 const pic=START_PICTURES[ID];assert.equal(pic.frame,'teams');assert.match(pic.line,/탐정 모둠은 TV를 등지고 서요/);assert.ok([...pic.line].length<=START_LINE_MAX);
 const twists=twistsOf(ID);assert.ok(twists.length>=3&&twists.length<=5);for(const t of twists){assert.match(t.line,/요\.$/);assert.doesNotMatch(t.line,UNSAFE);}
 // 성취기준: 확실한 번호가 없어 붙이지 않고, 추천 번호도 쓰지 않는다.
 assert.equal(secretLaw.achievement.code,'연계 확인 필요');assert.ok(NO_STANDARD_ACTIVITIES.has(ID));assert.deepEqual(reviewedCodes(ID,secretLaw.achievement.code),[]);
 // 화면 부품과 교사용 앱 묶음.
 const src=(f:string)=>readFileSync(new URL(`../${f}`,import.meta.url),'utf8');
 assert.match(src('src/presentation/components/minigames/signature/modules/index.ts'),/'sig-secret-law':secretLaw,/);
 assert.match(src('scripts/prepare-studio-deploy.mjs'),/'src\/domain\/signature\/sig-secret-law\.ts'/);
 const css=src('src/presentation/components/minigames/signature/modules/sig-secret-law.css');assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/#[0-9a-fA-F]{3,8}\b/,'색은 무대 변수만 쓴다');
});
