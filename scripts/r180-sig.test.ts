import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import * as signatureGames from '../src/domain/signatureGames';
import * as funRemote from '../src/application/funRemote';
import {CARD_EVERY,SIGNAL_CARDS,cardFor,playCards,signalCaptain,signalCaptainCue} from '../src/domain/signature/sig-signal-captain';
import {ANSWER_AT,ANSWER_SHOW_MS,ANSWER_WAIT_MS,createFunState,cueIntervalMs,frozen,hasScores,parseFunCommand,reduce,resultSummary,restoreFunState,scheduleSurprises,showsScores,surprisesNow,type FunHooks,type FunState} from '../src/domain/funLoop';
import {cueOf,hidesAnswer,roundSeed,screenCue,shortcutHelp} from '../src/presentation/components/minigames/signature/signatureCue';
import {createFunCommandBus,type FunRemoteSnapshot} from '../src/application/funCommandBus';
import {findStandards} from '../src/data/curriculumStandards';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import type {SignatureCue} from '../src/domain/signatureGames';

// round 180 · 신호 대장: 답은 신호 끝에, 카드 차례는 판마다 다르게, 점수는 켤 때만, 판 끝에는 손들기 한 번.
// 앞쪽은 규칙(엔진·신호)만, 뒤쪽은 진짜 화면(SignaturePlay·FunRemotePage)을 가짜 React와 시계로 그려 답이 새는지와 무엇이 보이는지를 본다.
type Any=any; // 가짜 React라 모양을 정하지 않는다.
const {READY_SIGNATURE_GAMES,defineSignatureGame,getSignatureGame,signatureLessonMeta}=signatureGames;
const SIG='sig-signal-captain',OTHERS=READY_SIGNATURE_GAMES.filter(g=>g.id!==SIG&&!g.warmupOnly); // 준비운동 놀이(깜짝 얼음)는 r180-sig-2.test.ts에서 본다
const ANSWERS=/“출동!”이 없|멈추기|반대로 →|함정/,SCORES=/점수|\d점|우승|비겼|콤보|황금|모든 팀|청팀|홍팀|팀 수/;
const base=(seed=1,extra:Partial<Parameters<typeof createFunState>[0]>={})=>createFunState({teams:2,timing:signalCaptain.timing,seed,skipDemo:true,surprises:signalCaptain.surprises,scoreboard:'off',...extra});
const cueAt=(phase:'tutorial'|'play'|'climax',index:number,seed:number,o:{seated?:boolean;reversed?:boolean}={}):SignatureCue=>signalCaptainCue({phase,index,seed,reversed:!!o.reversed,frozen:false,seated:!!o.seated,teams:2,state:base(seed)});

/* ── [1] 답은 나중에: 신호 ── */
test('함정은 본게임에서 진짜 출동 신호와 “출동!”만 다르고, 거꾸로 카드는 어느 신호나 같은 모습이다. 답은 reveal에만 있다',()=>{
 let traps=0,opposites=0;
 for(let seed=1;seed<=40;seed++)for(const seated of [false,true])for(const reversed of [false,true]){
  const at=playCards(seed).findIndex(c=>c.id==='dispatch')*CARD_EVERY;
  // 같은 동작의 진짜 신호를 모아 둔다.
  const real=new Map<string,SignatureCue>();
  for(let s=1;s<=200;s++)for(let i=1;i<CARD_EVERY;i++){const c=cueAt('play',playCards(s).findIndex(x=>x.id==='dispatch')*CARD_EVERY+i,s,{seated,reversed});if(!c.reveal)real.set(c.text.replace('출동! ',''),c);}
  for(let i=1;i<CARD_EVERY;i++){
   const raw=cueAt('play',at+i,seed,{seated,reversed});if(!raw.reveal)continue;traps++;
   const {move,...twin}=real.get(raw.text)!;assert.ok(move);
   const {sizeAs,...before}=screenCue(raw,false);
   assert.deepEqual(before,{...twin,text:raw.text,say:twin.say!.replace('출동! ','')},'“출동!” 말고 다른 것이 있으면 그것이 답이다');
   assert.equal(sizeAs,twin.text,'글자 크기도 진짜 신호와 같다');
   const after=screenCue(raw,true);assert.equal(after.pose,'freeze');assert.match(after.sub!,/“출동!”이 없었어요 → 그대로 멈추기!/);assert.equal(after.text,raw.text);assert.equal(after.say,raw.say,'답이 열려도 말은 다시 하지 않는다');
  }
  const looks=new Set<string>();
  for(let i=1;i<20;i++){const raw=cueAt('climax',i,seed,{seated,reversed});opposites++;assert.ok(raw.reveal,`거꾸로 ${i}`);const {text,say,...rest}=screenCue(raw,false);assert.equal(say,text);assert.doesNotMatch(JSON.stringify(rest),ANSWERS);looks.add(JSON.stringify(rest));const after=screenCue(raw,true);assert.match(after.sub!,/^반대로 → /);assert.ok(after.pose);}
  assert.equal(looks.size,1,'말 말고는 모두 같은 모습이다');
 }
 assert.ok(traps>40&&opposites>100);
 // 규칙 줄이 답을 미리 알려 주지 않는다: 보기로 든 말은 실제 신호에 없다.
 const said=new Set(Array.from({length:200},(_,i)=>cueAt('climax',i%30+1,i).text)),card=SIGNAL_CARDS[4];for(const rule of [card.rule,card.seatedRule]){const example=/“(.+?)”/.exec(rule)![1];assert.ok(!said.has(example),example);}
 // 연습 판은 답을 처음부터 보여 준다.
 const practice=Array.from({length:300},(_,i)=>cueAt('tutorial',i%9+1,i)).filter(c=>c.move==='함정에서 멈추기');assert.ok(practice.length>30);
 for(const c of practice){assert.equal(c.reveal,undefined);assert.equal(c.pose,'freeze');assert.match(c.sub!,/“출동!”이 없어요 → 그대로 멈춰요/);}
});

/* ── [1] 답은 나중에: 때 ── */
const hooks:FunHooks={lateAnswer:s=>hidesAnswer(signalCaptain,s,false),cueSeconds:s=>s.phase==='demo'||s.phase==='result'?undefined:cueOf(signalCaptain,s,false).seconds,allowsEvent:(s,k)=>!(cueOf(signalCaptain,s,false).blockEvents??[]).includes(k)};
interface Seen {key:string;late:boolean;interval:number;speed:boolean;openAt:number|null;shown:number;len:number}
/** 한 판을 끝까지 돌려 신호마다 답이 열린 때와 보인 시간을 잰다. speak: 신호가 나올 때마다 말이 나오는 시간(ms). */
function round(seed:number,tick:number,speak:number,press?:'speed'|'freeze'):Seen[]{
 let s=base(seed),cur:Seen|null=null,pressed='';const out:Seen[]=[];
 for(let t=0;t<600_000&&s.phase!=='result';t+=tick){
  const p=s;
  const here=`${s.phase}:${s.cueIndex}`;if(press&&s.phase!=='tutorial'&&!s.event&&pressed!==here&&s.cueIndex%4===1){pressed=here;s=reduce(s,{type:'event',event:press},hooks);}
  s=reduce(s,{type:'tick',ms:tick,speaking:s.cueMs<speak},hooks);
  const key=`${p.phase}:${p.cueIndex}`;
  // 넘어가기 바로 앞(p)까지가 그 신호의 화면이다.
  if(cur?.key!==key){cur={key,late:false,interval:0,speed:false,openAt:null,shown:0,len:0};out.push(cur);}
  if(frozen(p))continue;
  cur.late=hidesAnswer(signalCaptain,p,false);cur.interval=cueIntervalMs(p,p.cueLenSec||undefined);cur.speed||=p.event?.kind==='speed';cur.len=p.cueMs+tick;
  if(typeof p.answerMs==='number'){cur.openAt??=p.answerMs;cur.shown=p.cueMs+tick-p.answerMs;}
 }
 assert.equal(s.phase,'result');return out;
}
test('답은 신호의 앞 60%가 지난 뒤에 반드시 열리고, 1.3초는 보인 다음에야 신호가 넘어간다: 빨라져도, 말이 길어도, 얼음이 끼어도',()=>{
 let late=0,fast=0;
 for(const tick of [250,253,900])for(const speak of [0,1500,3500,20_000])for(const press of [undefined,'speed','freeze'] as const)for(let seed=1;seed<=6;seed++){
  const seen=round(seed,tick,speak,press),where=`tick ${tick} speak ${speak} ${press} seed ${seed}`;
  for(const c of seen){
   if(!c.late){assert.equal(c.openAt,null,`${where} ${c.key}: 답이 없는 신호`);continue;}
   late++;if(c.speed)fast++;
   assert.ok(c.openAt!==null,`${where} ${c.key}: 답이 나오지 않았다`);
   assert.ok(c.openAt!>=cueIntervalMs({...base(),phase:'play',event:{kind:'speed',leftMs:1,seq:1}},4)*ANSWER_AT,`${where} ${c.key}: ${c.openAt}ms에 너무 일찍`);
   if(!c.speed&&!press)assert.ok(c.openAt!>=4000*ANSWER_AT&&(speak>2400||c.openAt!<=4000*ANSWER_AT+tick),`${where} ${c.key}: ${c.openAt}`);
   assert.ok(c.openAt!<=4000*ANSWER_AT+ANSWER_WAIT_MS+tick,`${where} ${c.key}: 말을 끝없이 기다리지 않는다(${c.openAt})`);
   assert.ok(c.shown>=ANSWER_SHOW_MS,`${where} ${c.key}: ${c.shown}ms만 보였다`);
  }
 }
 assert.ok(late>500&&fast>20);
 // 4초 신호를 말 없이 하면 신호 길이는 그대로 4초다(답을 보여 주느라 늘어지지 않는다).
 const plain=round(3,250,0).filter(c=>c.late&&!c.speed);assert.ok(plain.some(c=>c.len===4000));assert.ok(plain.every(c=>c.shown>=1500));
});
test('답이 열린 때는 신호가 바뀌면 지워지고, 새로고침에도 이어진다. 답을 늦게 보여 주지 않는 놀이의 상태에는 없다',()=>{
 let s=reduce(base(3),{type:'next'}),opened=0,cleared=0;
 while(s.phase==='play'){const p=s;s=reduce(s,{type:'tick',ms:250},hooks);if(typeof s.answerMs==='number'){opened++;const back=restoreFunState(JSON.parse(JSON.stringify(s)),{timing:signalCaptain.timing,teams:2})!;assert.equal(back.answerMs,s.answerMs);}if(typeof p.answerMs==='number'&&p.cueIndex!==s.cueIndex){assert.equal(s.answerMs??null,null);cleared++;}}
 assert.ok(opened&&cleared);assert.equal(s.phase,'climax');assert.equal(s.answerMs??null,null);
 for(const g of OTHERS){let o=createFunState({teams:g.teamsDefault,timing:g.timing,seed:5,surprises:g.surprises});for(let i=0;i<1600&&o.phase!=='result';i++){o=reduce(o,{type:'tick',ms:250},{lateAnswer:x=>hidesAnswer(g,x,false)});assert.ok(!('answerMs' in o)&&!('scoreboard' in o),g.id);}}
});

/* ── [2] 카드 순서 ── */
test('본게임 카드 네 장의 차례는 판마다 섞이고, 한 판 더는 늘 다른 차례다',()=>{
 const first:Record<string,number>={},orders=new Set<string>();
 for(let seed=1;seed<=400;seed++){const o=playCards(seed);assert.equal(new Set(o.map(c=>c.id)).size,4);assert.ok(!o.some(c=>c.id==='opposite'));first[o[0].id]=(first[o[0].id]??0)+1;orders.add(signalCaptain.orderKey!(seed));for(let i=0;i<4;i++)assert.equal(cardFor({phase:'play',index:i*CARD_EVERY+3,seed}).id,o[i].id);}
 assert.equal(orders.size,24,'스물네 가지가 모두 나온다');for(const n of Object.values(first))assert.ok(n>60&&n<140,JSON.stringify(first));
 // 다시 뽑아도 앞 판과 같은 차례만 나오는 일은 없다. 차례가 없는 놀이는 한 번만 뽑는다.
 const seeds=[7,7,7,8,9,10,11,12,13];let i=0;const next=roundSeed(signalCaptain,7,()=>(seeds[Math.min(i++,seeds.length-1)]+.5)/1e9);assert.notEqual(signalCaptain.orderKey!(next),signalCaptain.orderKey!(7));
 for(let k=0;k<200;k++){const last=Math.floor(Math.random()*1e9);assert.notEqual(signalCaptain.orderKey!(roundSeed(signalCaptain,last)),signalCaptain.orderKey!(last));}
 let calls=0;roundSeed({},7,()=>{calls++;return .5;});assert.equal(calls,1);
});

/* ── [3] 점수판: 규칙 ── */
test('점수판이 꺼져 있으면 점수·모든 팀 +1·콤보·황금 신호가 아무것도 바꾸지 않고, 켜면 전과 똑같이 된다',()=>{
 for(const phase of ['tutorial','play','climax'])for(const scoreboard of ['off','none'] as const){
  let s=base(1,{scoreboard});while(s.phase!==phase)s=reduce(s,{type:'next'});
  for(const cmd of [{type:'score',team:0,delta:1},{type:'score',team:1,delta:-1},{type:'scoreAll',delta:1},{type:'combo',delta:50},{type:'special'},{type:'event',event:'golden'}] as const)assert.equal(reduce(s,cmd),s,`${phase} ${scoreboard} ${cmd.type}`);
  assert.ok(!surprisesNow(s).includes('golden'));assert.ok(reduce(s,{type:'event',event:'speed'}).event,'점수와 상관없는 깜짝 이벤트는 된다');
 }
 const off=reduce(base(1),{type:'next'}),on=reduce(off,{type:'scoreboard',on:true});assert.ok(!showsScores(off)&&showsScores(on));
 const always=reduce(createFunState({teams:2,timing:signalCaptain.timing,seed:1,skipDemo:true,surprises:signalCaptain.surprises}),{type:'next'});
 assert.deepEqual({...reduce(reduce(on,{type:'event',event:'golden'}),{type:'score',team:0,delta:1}),scoreboard:undefined},{...reduce(reduce(always,{type:'event',event:'golden'}),{type:'score',team:0,delta:1}),scoreboard:undefined},'켜면 늘 켜진 놀이와 같다(예약된 깜짝 이벤트까지)');
 // 끄면 점수는 감추기만 하고, 하던 황금 신호는 끝난다. 다시 켜면 점수가 그대로 있다.
 let s=reduce(reduce(on,{type:'event',event:'golden'}),{type:'score',team:0,delta:1});assert.deepEqual(s.scores,[2,0]);s=reduce(s,{type:'scoreboard',on:false});assert.equal(s.event,null);assert.ok(!hasScores(s));assert.deepEqual(reduce(s,{type:'scoreboard',on:true}).scores,[2,0]);
 // 점수판이 없는 놀이와 늘 쓰는 놀이는 켜고 끄는 명령을 듣지 않고, 휴대폰에서는 보낼 수 없다.
 const none=base(1,{scoreboard:'none'});assert.equal(reduce(none,{type:'scoreboard',on:true}),none);assert.equal(reduce(always,{type:'scoreboard',on:false}),always);assert.equal(parseFunCommand({type:'scoreboard',on:true}),null);
});
test('예약된 깜짝 이벤트: 점수판이 꺼진 판에는 황금 신호가 없고, 때는 켠 판과 같다. 다른 다섯 놀이의 예약은 전과 같다',()=>{
 let golden=0;
 for(let seed=1;seed<=200;seed++){const off=base(seed).surprises,on=base(seed,{scoreboard:'on'}).surprises;assert.ok(!off.some(x=>x.kind==='golden'));golden+=on.filter(x=>x.kind==='golden').length;assert.deepEqual(off.map(x=>[x.phase,x.atMs]),on.map(x=>[x.phase,x.atMs]));}
 assert.ok(golden>20);
 for(const g of OTHERS)for(let seed=1;seed<=20;seed++){const s=createFunState({teams:2,timing:g.timing,seed,surprises:g.surprises});assert.deepEqual(s.surprises,[...scheduleSurprises(seed,g.timing.play,'play',s.allowedSurprises.play),...scheduleSurprises(seed,g.timing.climax,'climax',s.allowedSurprises.climax)]);}
});
test('점수를 주지 않은 판의 결과에는 0점·비김·우승이 없다',()=>{
 const end=(scoreboard:FunState['scoreboard'],teams:number,scores:number[])=>resultSummary({...reduce(reduce(base(1,{scoreboard,teams}),{type:'next'}),{type:'next'}),scores,cueHits:{'play:3':2},phase:'result',endedBy:'time'},signalCaptain);
 for(const [board,scores] of [['off',[0,0]],['on',[0,0]],['none',[0]],['off',[3,1]],['on',[0]]] as const){const r=end(board,scores.length,[...scores]);assert.equal(r.headline,'모두 함께 끝까지 했어요!');assert.deepEqual(r.winners,[]);assert.equal(r.tie,false);assert.equal(r.mvpCue,null);}
 const won=end('on',2,[3,1]);assert.equal(won.headline,'청팀 우승!');assert.deepEqual(won.winners,[0]);
});
test('리모컨: 점수판이 없는 동안 온 점수는 받지 않고 까닭을 알린다. 상태에는 점수판이 꺼진 것이 함께 간다',async()=>{
 const snap:FunRemoteSnapshot={gameId:SIG,gameName:'신호 대장',phase:'play',paused:false,secondsLeft:30,teams:2,scores:[0,0],scoreLabel:'점수',cue:'팔 위로!',combo:0,comboFull:false};
 for(const scoreboard of ['off','none'] as const)assert.equal(funRemote.parseSnapshot({...snap,scoreboard})!.scoreboard,scoreboard);
 for(const x of ['on',true,1,{}])assert.ok(!('scoreboard' in funRemote.parseSnapshot({...snap,scoreboard:x})!));
 // 두 쪽을 잇는 가짜 방송 채널.
 const peers:Map<string,((p:unknown)=>void)[]>[]=[],channel=():funRemote.RemoteChannel=>{const me=new Map<string,((p:unknown)=>void)[]>();peers.push(me);return {send(e,p){for(const o of peers)if(o!==me)for(const h of o.get(e)??[])h(structuredClone(p));},on(e,h){me.set(e,[...me.get(e)??[],h]);},open(f){f('connected');return ()=>{peers.splice(peers.indexOf(me),1);};}};};
 const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms)),bus=createFunCommandBus(),got:string[]=[],acks:Any[]=[];bus.subscribe(c=>got.push(c.type));
 const tvKeys=await funRemote.loadRemoteKeys(),phoneKeys=await funRemote.loadRemoteKeys();let devices:Any[]=[];
 const tv=funRemote.createTvTransport(channel(),{room:'ABC234',keys:tvKeys,onDevices:l=>{devices=l;},beatMs:30});const detach=bus.attach(tv);bus.publishState({...snap,scoreboard:'off'});
 const phone=funRemote.createRemoteSender(channel(),{room:'ABC234',keys:phoneKeys,tvPin:await funRemote.remotePin(tvKeys.pub),onAck:a=>acks.push(a),timeoutMs:150,tickMs:40,goneMs:10_000});
 for(let i=0;i<60&&!devices.length;i++)await wait(20);tv.approve(devices[0].device);for(let i=0;i<60&&phone.access!=='approved';i++)await wait(20);assert.equal(phone.access,'approved');
 for(const c of [{type:'score',team:0,delta:1},{type:'scoreAll',delta:1}] as const){phone.send(c);await wait(150);}
 assert.deepEqual(got,[]);assert.deepEqual(acks.map(a=>[a.ok,a.reason]),[[false,'score'],[false,'score']]);
 bus.publishState(snap);phone.send({type:'score',team:0,delta:1});await wait(150);assert.deepEqual(got,['score']);assert.equal(acks.at(-1).ok,true);
 phone.close();detach();
});

/* ── 글과 성취기준 ── */
test('신호 대장을 소개하는 글은 점수를 말하지 않고, 켤 때 쓰는 기준만 점수를 말한다. 다른 놀이의 소개는 그대로다',()=>{
 const g=getSignatureGame(SIG)!,meta=signatureLessonMeta(g);assert.equal(g.scoreboard,'optional');
 for(const text of [g.oneLine,...g.rules,g.reflection,g.nextChallenge,g.seatedNote,...g.demo.map(d=>d.caption),...g.safetyTips,...meta.learningKeywords,meta.noDeviceAlternative])assert.doesNotMatch(text,/점수|우승|−1|\+1/,text);
 for(const t of g.teachingTips)if(/점수/.test(t))assert.match(t,/더보기.*점수판을 켜요/);
 assert.match(g.rules.join(' '),/답은 신호 끝에[\s\S]*세 번 넘게 안 속은 사람/);assert.doesNotMatch(JSON.stringify(g),/방해꾼|벌칙|별명|탈락/);
 assert.equal(shortcutHelp(g,{},false),'Space 다음 · P 일시정지');assert.match(shortcutHelp(g,{}),/1~4 팀 \+1.*A 모든 팀 \+1.*G 황금 신호/);
 for(const o of OTHERS){assert.equal(o.scoreboard,'always');assert.equal(o.handsUp,undefined);assert.ok(o.scoringHint);assert.ok(signatureLessonMeta(o).learningKeywords.includes('팀 점수'));}
});
test('성취기준은 [4체02-03]이고, 활동 영역으로 찾는 성취기준 목록에도 들어 있다(지도안에 번호가 나온다)',()=>{
 const g=getSignatureGame(SIG)!,row=LESSON_GAME_CATALOG.find(x=>x.id===SIG)!;assert.equal(g.achievement.code,'[4체02-03]');assert.equal(row.achievementCode,'[4체02-03]');assert.equal(row.domain,g.domain);
 assert.equal(g.achievement.desc,'움직임 요소에 따른 기본 움직임 기술의 수행 방법을 파악하고 시도한다.');
 assert.ok(findStandards('3~4학년군',g.domain).some(s=>s.code==='[4체02-03]'));
});

/* ── 진짜 화면을 그려 본다(가짜 React·시계). r177-results와 같은 방식 ── */
const SRC=resolve(import.meta.dirname,'../src'),compiled=new Map<string,string>();
const hoist=(src:string)=>{const imports:string[]=[];const body=src.replace(/^import [^;]*;/gm,m=>{imports.push(m);return '';});return `${imports.join('\n')}\n${body}`;};
const js=(file:string)=>{let out=compiled.get(file);if(out===undefined){out=ts.transpileModule(hoist(readFileSync(file,'utf8')).replaceAll('import.meta.env','({})'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;compiled.set(file,out);}return out;};
const find=(from:string,n:string)=>['.ts','.tsx','/index.ts'].map(x=>resolve(dirname(from),n.replace(/\.js$/,''))+x).find(existsSync);
const plain=(file:string)=>/\/src\/(domain|data)\//.test(file)||/(inGameMusic|voiceLines|speechAnnouncer|stickFigureJoints|remoteSendLock|remoteLabels)\.ts$/.test(file);
const blanks=/\/(supabase|DisplayButtons|TvVoiceToggle|MascotBadge|LessonMainMore|ClassFeedbackSlot|LessonAgainCard)$/;
const faked=/\/(soundEffects|useTvVoice|useModalDialog|ActivityPauseContext|useWakeLock|displayPrefs|dockLayout|useTvModeExit|RemoteLink|StickFigure|bgmHold|funRemote|signatureGames)$/;
const rules=new Map<string,Any>();
const scan=async(file:string,seen=new Set<string>())=>{if(seen.has(file))return;seen.add(file);for(const [,n] of readFileSync(file,'utf8').matchAll(/from ['"](\.[^'"]+)['"]/g)){if(n.endsWith('.css')||blanks.test(n)||faked.test(n))continue;const at=find(file,n);if(!at)continue;if(plain(at)){if(!rules.has(at))rules.set(at,await import(at));}else await scan(at,seen);}};
for(const f of ['components/minigames/signature/SignaturePlay','FunRemotePage'])await scan(`${SRC}/presentation/${f}.tsx`);
/** 점수판이 없는 놀이(다음에 만들 '깜짝 얼음'의 모양). */
const NONE=defineSignatureGame({...signalCaptain,id:'sig-test-none',name:'시험 놀이',scoreboard:'none',scoringHint:'',handsUp:{ask:'🙋 끝까지 안 움직인 사람, 손!',say:'끝까지 안 움직인 사람, 손!'}});
const games={...signatureGames,getSignatureGame:(id:string|undefined)=>id===NONE.id?NONE:getSignatureGame(id)};

type Setup={solo?:boolean;pupil?:boolean;page?:'remote';seed?:number;storage?:Map<string,string>};
function app(gameId:string,o:Setup={}){
 const env={now:Date.UTC(2026,10,3,1),said:[] as string[],sounds:[] as string[],bus:null as Any,sent:[] as FunRemoteSnapshot[],records:[] as Any[],phone:null as Any,exits:0},store=o.storage??new Map<string,string>();
 const bag=(m:Map<string,string>)=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}});
 const localStorage=bag(new Map()),sessionStorage=bag(store);
 const timers=new Map<number,{at:number;ms:number;repeat:boolean;fn:Any}>(),cells=new Map<string,Any[]>(),loaded=new Map<string,Any>(),heard=new Map<string,Set<Any>>();
 let next=0,here:Any[]=[],cursor=0,dirty=true,effects:Any[]=[],seen=new Set<string>(),tree:Any[]=[],randoms=0;
 const same=(a:Any,b:Any)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
 const cell=(init:()=>Any)=>{const c=here,i=cursor++;if(!(i in c))c[i]=init();return [c,i] as const;};
 const useEffect=(fn:Any,deps?:Any[])=>{const [c,i]=cell(()=>({})),slot=c[i];if(slot.deps&&same(slot.deps,deps))return;slot.deps=deps;effects.push(()=>{slot.off?.();slot.off=fn();});};
 const memo=(fn:Any,deps:Any[])=>{const [c,i]=cell(()=>({})),slot=c[i];if(!('value' in slot)||!same(slot.deps,deps)){slot.value=fn();slot.deps=deps;}return slot.value;};
 const React={useEffect,useLayoutEffect:useEffect,useMemo:memo,useCallback:(fn:Any,deps:Any[])=>memo(()=>fn,deps),useId:()=>'id',Suspense:'fragment',
  useState:(init:Any)=>{const [c,i]=cell(()=>typeof init==='function'?init():init);return [c[i],(n:Any)=>{const v=typeof n==='function'?n(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useReducer:(red:Any,init:Any)=>{const [c,i]=cell(()=>init);return [c[i],(a:Any)=>{const v=red(c[i],a);if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useRef:(current:Any)=>{const [c,i]=cell(()=>({current}));return c[i];},
  useSyncExternalStore:(sub:Any,get:Any)=>{const [c,i]=cell(()=>null);if(!c[i])c[i]={off:sub(()=>{dirty=true;})};return get();}};
 const jsx=(type:Any,props:Any,key?:Any)=>({type,props,key}),none=()=>null,blank:Any=new Proxy({},{get:()=>none});
 const timer=(repeat:boolean)=>(fn:Any,ms:number)=>{timers.set(++next,{at:env.now+Math.max(1,ms),ms:Math.max(1,ms),repeat,fn});return next;},clear=(n:number)=>void timers.delete(n);
 const listen={addEventListener:(t:string,f:Any)=>{heard.set(t,(heard.get(t)??new Set()).add(f));},removeEventListener:(t:string,f:Any)=>{heard.get(t)?.delete(f);}},clock={setInterval:timer(true),setTimeout:timer(false),clearInterval:clear,clearTimeout:clear};
 const location={pathname:`/play/${gameId}`,search:'',hash:''},params=new URLSearchParams(`room=ABC234&tv=${'A'.repeat(43)}`);
 const window:Any={localStorage,sessionStorage,scrollTo(){},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),location,...clock,...listen,dispatchEvent(){}},document={activeElement:null,body:{},hidden:false,visibilityState:'visible',documentElement:{dataset:{}},querySelector:none,getElementById:none,addEventListener(){},removeEventListener(){}};
 const node=(props:Any)=>({focus(){},closest:none,querySelector:none,contains:()=>false,getBoundingClientRect:()=>({height:0,width:0}),style:{setProperty(){},removeProperty(){}},open:!!props.open,removeAttribute(){}});
 const voice={prefs:{on:true},status:'ok',busy:()=>false,say:(t:string)=>{env.said.push(t);return true;},stop(){},fresh(){}};
 const fake:Record<string,Any>={signatureGames:games,
  soundEffects:new Proxy({},{get:(_,name:string)=>name==='msUntilSignalEnds'?()=>0:(...a:unknown[])=>{if(name.startsWith('sfx'))env.sounds.push([name,...a].join(':'));}}),
  useTvVoice:{useTvVoice:()=>voice,useBgmHold(){},tvAnnouncer:()=>({prefs:()=>voice.prefs,status:()=>'ok'})},useModalDialog:{useModalDialog:()=>({current:null})},
  ActivityPauseContext:{useActivityPause:()=>false,ActivityPauseBoundary:'fragment',pauseNotice:()=>({})},useWakeLock:{useWakeLock(){}},displayPrefs:{useDisplayPrefs:()=>({tvMode:false}),getDisplayPrefs:()=>({tvMode:false}),setTvMode(){}},
  dockLayout:{funDockHost:()=>({}),useDockInsets(){},useInertBehindStage(){}},useTvModeExit:{useTvModeExit(){}},bgmHold:{holdBgm(){}},
  // 그림은 어떤 자세인지만 본다.
  StickFigure:{StickFigure:(p:Any)=>({type:'i',props:{'data-pose':p.pose,'data-seated':!!p.seated}})},
  // 휴대폰 리모컨: TV가 보내는 상태를 모두 모으고, 휴대폰에서 온 명령이 들어오는 통로를 잡아 둔다.
  RemoteLink:{RemoteLink:(p:Any)=>{if(env.bus!==p.bus){env.bus=p.bus;p.bus.attach({connect:()=>()=>{},publishState:(s:FunRemoteSnapshot)=>{env.sent.push(s);}});}return null;}},
  funRemote:{...funRemote,openRemoteChannel:()=>({}),loadPhoneKeys:()=>({then:(f:Any)=>{f({fp:'A'.repeat(43)});return {catch(){}};}}),createRemoteSender:(_:Any,opts:Any)=>{env.phone=opts;return {code:'',access:'asking',send:()=>1,bye(){},close(){}};}},
 };
 const math=Object.create(Math,{random:{value:()=>((o.seed??1)*7919+(randoms++)*104729)%1e6/1e6}});
 const load=(file:string):Any=>{
  if(loaded.has(file))return loaded.get(file);const exports:Any={};loaded.set(file,exports);
  const require=(n:string):Any=>{
   if(n==='react')return React;if(n==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};if(n==='react-dom')return {createPortal:(x:Any)=>x};
   if(n==='react-router-dom')return {Link:'a',Navigate:none,useNavigate:()=>none,useLocation:()=>location,useParams:()=>({}),useSearchParams:()=>[params,none]};
   if(n.endsWith('.css'))return {};if(!n.startsWith('.')||blanks.test(n))return blank;if(faked.test(n))return fake[n.split('/').at(-1)!];
   const to=find(file,n);if(!to)throw Error(`${file}: ${n}`);return rules.get(to)??load(to);
  };
  vm.runInNewContext(js(file),{exports,require,console,URL,URLSearchParams,Math:math,crypto:{randomUUID:()=>`uuid-${++next}`},performance:{now:()=>env.now},localStorage,sessionStorage,window,document,location,navigator:{},Element:class{},HTMLElement:class{},Event,CustomEvent,ResizeObserver:class{observe(){}disconnect(){}},...clock,Date:class extends Date{constructor(...a:Any[]){super(...(a.length?a:[env.now]) as [Any]);}static now(){return env.now;}}},{filename:file});
  return exports;
 };
 const expand=(n:Any,key:string):Any[]=>{
  if(n===null||n===undefined||typeof n==='boolean')return [];if(typeof n!=='object')return [String(n)];
  if(Array.isArray(n))return n.flatMap((x,i)=>expand(x,`${key}.${x?.key??i}`));
  const {type,props}=n;if(type==='fragment')return expand(props.children,key);
  if(typeof type==='function'){const id=`${key}/${type.name}:${n.key??''}`;seen.add(id);if(!cells.has(id))cells.set(id,[]);here=cells.get(id)!;cursor=0;return expand(type(props),id);}
  if(props.ref)props.ref.current??=node(props);
  return [{tag:type,props,kids:expand(props.children,`${key}/${type}`)}];
 };
 const root=()=>o.page==='remote'?jsx(load(`${SRC}/presentation/FunRemotePage.tsx`).FunRemotePage,{}):jsx(load(`${SRC}/presentation/components/minigames/signature/SignaturePlay.tsx`).SignaturePlay,{gameId,solo:o.solo,pupil:o.pupil,enqueueAction:(a:Any)=>void env.records.push(a.payload.details),onExit:()=>{env.exits++;}});
 const text=(n:Any):string=>typeof n==='string'?n:n.kids.map(text).join(''),walk=(list:Any[]):Any[]=>list.flatMap(n=>typeof n==='string'?[]:[n,...walk(n.kids)]);
 const flush=()=>{for(let n=0;dirty;n++){assert(n<60,'끝없이 다시 그린다');dirty=false;effects=[];seen=new Set();tree=expand(root(),'root');for(const [id,c] of [...cells])if(!seen.has(id)){cells.delete(id);for(const x of c)x?.off?.();}for(const e of effects)e();}};
 const cls=(n:Any)=>String(n.props.className??'').split(' '),all=()=>{flush();return walk(tree);},at=(where?:string)=>where?all().filter(n=>cls(n).includes(where)):(flush(),tree);
 const label=(n:Any)=>(n.props['aria-label']??text(n)).replace(/\s+/g,' ').trim();
 /** 화면에 실제로 실리는 것 전부: 태그·속성(data·aria·style 포함)·글. 함수와 ref만 뺀다. */
 const html=(n:Any):string=>typeof n==='string'?n:`<${n.tag}${Object.entries(n.props).filter(([k,v])=>k!=='children'&&k!=='ref'&&typeof v!=='function'&&v!==undefined&&v!==false).map(([k,v])=>` ${k}=${JSON.stringify(v)}`).sort().join('')}>${n.kids.map(html).join('')}</${n.tag}>`;
 const run=(ms:number)=>{const until=env.now+ms;flush();for(;;){const due=[...timers].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;const [n,t]=due;env.now=Math.max(env.now,t.at);if(t.repeat)t.at=env.now+t.ms;else timers.delete(n);t.fn();flush();}env.now=until;};
 const press=(q:RegExp)=>{const list=all().filter(n=>n.tag==='button'&&q.test(label(n)));assert.equal(list.length,1,`단추 ${q}: ${list.length}개`);assert(!list[0].props.disabled,`막힌 단추 ${q}`);list[0].props.onClick({});flush();};
 const saved=()=>JSON.parse(store.get(`fun-session:${gameId}`)??'null');
 return {env,at,all,label,press,wait:run,store,html:(where?:string)=>at(where).map(html).join('\n'),text:(where?:string)=>at(where).map(text).join(' '),has:(where:string)=>at(where).length>0,
  titles:()=>[...all().filter(n=>n.tag==='h2').map(label)],
  buttons:()=>all().filter(n=>n.tag==='button').map(label),phase:()=>all().find(n=>cls(n).includes('fun-arena'))?.props['data-phase'],state:()=>saved()?.state as FunState,session:saved,
  check:(q:RegExp,on=true)=>{const l=all().filter(n=>n.tag==='label'&&q.test(text(n)));assert.equal(l.length,1);walk(l).find(n=>n.tag==='input').props.onChange({target:{checked:on}});flush();},
  key:(key:string,shiftKey=false)=>{for(const f of [...heard.get('keydown')??[]])f({key,shiftKey,preventDefault(){},target:null});flush();},
  remote:(cmd:Any)=>{env.bus.dispatch(cmd,'remote');flush();},
  stepNext:()=>all().filter(n=>'data-step-next' in n.props&&n.props['data-step-next']!==undefined),
  show:(snap:FunRemoteSnapshot)=>{flush();env.phone.onStatus('connected');env.phone.onAccess('approved');env.phone.onState(funRemote.parseSnapshot(snap));flush();}};
}
type App=ReturnType<typeof app>;
const toMain=(a:App)=>{a.press(/^▶ 시작/);if(a.phase()==='demo')a.press(/연습 판 시작/);assert.equal(a.phase(),'tutorial');a.press(getSignatureGame(a.env.sent.at(-1)?.gameId)?.warmupOnly?/놀이 시작/:/본게임 시작/);assert.equal(a.phase(),'play');};
const toResult=(a:App,each?:()=>void)=>{for(let i=0;i<4000&&a.phase()!=='result';i++){a.wait(250);each?.();}assert.equal(a.phase(),'result');a.wait(300);};

test('화면·말·리모컨 어디에도 답이 먼저 나오지 않는다: 함정이 나온 화면은 “출동!” 말고 진짜 신호의 화면과 한 글자도 다르지 않다',()=>{
 let traps=0,opposites=0,opened=0,twins=0;
 for(const seated of [false,true])for(const board of [false,true])for(let seed=1;seed<=5;seed++){
  const a=app(SIG,{seed});if(seated)a.check(/^앉아서 하기/);if(board)a.check(/^점수판 켜기/);toMain(a);
  /** 신호마다 달라지는 것(신호 글·그림·시간·점수)을 지운 화면. 무엇이 '있는지'는 그대로 남는다. */
  const shape=(cue:SignatureCue)=>a.html('fun-arena').replaceAll(cue.text,'출동! X').replaceAll(cue.pose!,'POSE').replace(/ data-length="\w+"/,'').replace(/<header[\s\S]*?<div className="fun-body"/,'<div className="fun-body"');
  const real=new Map<number,string>(),waiting:{at:string;lap:number;shape:string}[]=[];let last='',openShape='';
  toResult(a,()=>{
   const s=a.state();if(!s||a.phase()==='result'||s.phase==='tutorial'||frozen(s))return;
   const cue=cueOf(signalCaptain,s,seated),key=`${s.phase}:${s.cueIndex}`,lap=Math.floor(s.cueIndex/CARD_EVERY),card=cardFor({phase:s.phase as 'play'|'climax',index:s.cueIndex,seed:s.seed}).id,text=a.text('fun-arena'),sent=a.env.sent.at(-1)!;
   if(cue.rule)return;
   if(card==='dispatch'&&!cue.reveal){if(!s.event)real.set(lap,shape(cue));return;}
   if(!cue.reveal)return;
   if(typeof s.answerMs!=='number'){
    if(card==='dispatch'){if(last!==key)traps++;if(!s.event)waiting.push({at:key,lap,shape:shape(cue)});}else if(last!==key)opposites++;
    last=key;
    const everywhere=`${a.html('fun-arena')}|${JSON.stringify(sent)}|${a.env.said.slice(-3).join('|')}`;
    assert.doesNotMatch(everywhere,ANSWERS,`${key}: ${cue.text}`);assert.ok(!everywhere.includes(cue.reveal.sub),key);assert.ok(!everywhere.includes(cue.move!),key);
    // 글자 크기: 함정도 '출동!'이 붙은 길이에 맞춘다(글이 짧다고 커지지 않는다).
    if(card==='dispatch')assert.equal(a.at('fun-cue')[0].props['data-length'],`출동! ${cue.text}`.length>9?'medium':undefined,cue.text);
    assert.match(a.html('fun-signal'),new RegExp(`data-pose="${card==='opposite'?'stand':cue.pose}"`));assert.doesNotMatch(a.html('fun-signal'),/data-pose="freeze"|reveal|answered/);
    openShape=a.html('fun-panel');
   }else{
    opened++;assert.equal(last,key,`${key}: 답이 처음부터 열려 있었다`);
    assert.ok(text.includes(cue.reveal.sub),`${key}: 답이 화면에 없다`);assert.match(a.html('fun-signal'),new RegExp(`data-pose="${cue.reveal.pose}"`));
    if(!s.event)assert.equal(a.html('fun-panel'),openShape,'아래 카드 줄은 답이 열려도 그대로다(함정에서만 바뀌지 않게)');assert.doesNotMatch(JSON.stringify(sent),ANSWERS,'리모컨에는 답을 보내지 않는다');
   }
  });
  for(const w of waiting)if(real.has(w.lap)){twins++;assert.equal(w.shape,real.get(w.lap),`seed ${seed} ${w.at}`);}
  // 신호마다 말은 한 번뿐이고 답을 말하지 않는다.
  assert.ok(!a.env.said.some(t=>/반대로 →|없었어요|멈추기/.test(t)),a.env.said.join());
 }
 assert.ok(traps>=20&&opposites>=80&&opened>=100&&twins>=100,`${traps} ${opposites} ${opened} ${twins}`);
});
test('연습 판은 함정의 답을 처음부터 보여 준다',()=>{
 let shown=0;
 for(let seed=1;seed<=6;seed++){const a=app(SIG,{seed});a.press(/^▶ 시작/);for(let i=0;i<120&&a.phase()==='tutorial';i++){const s=a.state(),cue=s&&s.phase==='tutorial'&&!frozen(s)?cueOf(signalCaptain,s,false):null;if(cue?.move==='함정에서 멈추기'){shown++;assert.ok(a.text('fun-signal').includes('“출동!”이 없어요 → 그대로 멈춰요'));assert.match(a.html('fun-signal'),/data-pose="freeze"/);}a.wait(250);}}
 assert.ok(shown>20);
});
test('규칙 카드 줄: 아직 안 나온 카드는 모두 ‘?’이고, 나온 카드만 나온 차례대로 보인다',()=>{
 const a=app(SIG,{seed:4}),rail=()=>[...a.at('sig-cards')[0].kids[0].kids].map((li:Any)=>a.label(li).replace(/^\?아직 안 나온 카드$/,'?')),short=(id:string)=>SIGNAL_CARDS.find(c=>c.id===id)!;
 a.press(/^▶ 시작/);assert.deepEqual(rail(),['🚨출동','?','?','?','?'],'연습 판');a.press(/본게임 시작/);
 const order=playCards(a.session().seed).map(c=>`${c.icon}${c.title.replace(' 카드','')}`),states=new Set<string>();
 toResult(a,()=>{const s=a.state();if(!s||a.phase()==='result')return;
  if(s.phase==='play'){const n=Math.min(4,Math.floor(s.cueIndex/CARD_EVERY)+1);assert.deepEqual(rail(),[...order.map((x,i)=>i<n?x:'?'),'?']);states.add(`play${n}`);for(const later of order.slice(n))assert.ok(!a.html('fun-panel').includes(later.replace(/^\P{L}+/u,'')),`다음 카드 이름이 보인다: ${later}`);}
  if(s.phase==='climax'){assert.deepEqual(rail(),[...order,`🔄${short('opposite').title.replace(' 카드','')}`]);states.add('climax');}});
 assert.deepEqual([...states].sort(),['climax','play1','play2','play3','play4']);
 // 일찍 넘어온 마지막 승부에서는 보지 못한 카드가 그대로 ‘?’이다.
 const b=app(SIG,{seed:5});toMain(b);b.wait(26_000);b.press(/마지막 승부로/);b.press(/한 번 더 누르면 넘어가요/);assert.equal(b.phase(),'climax');assert.equal(b.at('sig-cards').flatMap(n=>n.kids[0].kids).filter((li:Any)=>/안 나온/.test(b.label(li))).length,2);
});
test('점수판은 꺼진 채 시작한다: 놀이 중 화면·키·리모컨에 점수가 없고, 판 끝에는 손들기만 크게 한 번 묻는다',()=>{
 for(const o of [{},{solo:true},{pupil:true}]){
  const a=app(SIG,{seed:2,...o}),who=JSON.stringify(o);
  assert.doesNotMatch(a.text('fun-intro').replace(/점수판 켜기 · 팀끼리 점수로 겨룰 때만 켜요/,''),SCORES,who);
  toMain(a);for(const w of ['fun-scoreboard','fun-meta','fun-hint','fun-combo'])assert.ok(!a.has(w),`${who} ${w}`);
  assert.doesNotMatch(a.html('fun-arena').replace(/🏆 점수판 켜기/,''),SCORES,who);assert.equal(a.buttons().some(t=>/점수판 켜기/.test(t)),!('solo' in o||'pupil' in o),who);
  a.env.sounds.length=0;const before=JSON.stringify([a.state().scores,a.state().event,a.state().combo]);for(const k of ['1','2','3','4','A','a','G','g','S','s'])a.key(k);a.key('1',true);a.remote({type:'score',team:0,delta:1});a.remote({type:'scoreAll',delta:1});a.remote({type:'event',event:'golden'});a.wait(250);
  assert.equal(JSON.stringify([a.state().scores,a.state().event,a.state().combo]),before,who);assert.ok(!a.env.sounds.includes('sfxCoin')&&!a.env.sounds.some(x=>/golden/.test(x)),'소리도 나지 않는다');
  const sent=a.env.sent.at(-1)!;assert.equal(sent.scoreboard,'off');assert.ok(!sent.events!.includes('golden'));
  const goldens:unknown[]=[];a.env.said.length=0;toResult(a,()=>{const e=a.state()?.event;if(e?.kind==='golden')goldens.push(e);});assert.deepEqual(goldens,[]);
  const ask=o.solo?'🙋 세 번 넘게 안 속았나요?':'🙋 세 번 넘게 안 속은 사람, 손!',said=ask.replace('🙋 ','');
  assert.deepEqual(a.titles(),[ask],who);assert.equal(a.env.said.filter(t=>t.includes(said)).length,1,`${who}: ${a.env.said.join()}`);
  assert.doesNotMatch(a.html('fun-result').replace(/기록하기|기록했어요/g,''),SCORES,who);assert.ok(!a.has('fun-podium')&&!a.has('fun-result-winner'));assert.doesNotMatch(a.env.said.join(),/우승|\d점|비겼/);
  // 선생님 TV는 물음을 화면 가득(data-hands) 키운다. 혼자 하기·학생 폰은 기록 단추가 있어 전과 같은 두 칸이다.
  assert.equal(a.at('fun-result')[0].props['data-hands'],!o.solo&&!o.pupil||undefined,who);
  const last=a.env.sent.at(-1)!;assert.equal(last.cue,ask);assert.equal(last.scoreboard,'off');
  if(!o.solo&&!o.pupil){assert.equal(a.env.records.length,1);assert.ok(!('팀 점수' in a.env.records[0].metrics));assert.equal(a.env.records[0].metrics['결과'],'모두 함께 끝까지 했어요!');}
 }
});
test('더보기에서 점수판을 켜면 전과 똑같고, 한 판 더에도 이어진다. 카드 차례는 다음 판에서 달라진다. 끄면 다시 감춘다',()=>{
 const a=app(SIG,{seed:3});toMain(a);assert.ok(a.at('fun-controls-panel').length);a.press(/^🏆 점수판 켜기$/);
 for(const w of ['fun-scoreboard','fun-meta','fun-hint'])assert.ok(a.has(w),w);assert.match(a.text('fun-hint'),/점수 기준: 신호마다/);assert.ok(a.buttons().some(t=>/모든 팀 \+1/.test(t)));
 a.key('1');a.key('1');a.key('2');a.key('A');a.remote({type:'score',team:1,delta:1});assert.deepEqual(a.state().scores,[3,3]);a.key('1');a.key('g');assert.equal(a.state().event?.kind,'golden');a.key('1');assert.deepEqual(a.state().scores,[6,3],'황금 신호에는 2배');assert.equal(a.env.sent.at(-1)!.scoreboard,undefined);
 const first=playCards(a.session().seed).map(c=>c.id).join();toResult(a);
 assert.deepEqual(a.titles(),['🙋 세 번 넘게 안 속은 사람, 손!']);assert.equal(a.text('fun-result-winner'),'청팀 우승!');assert.match(a.text('fun-podium'),/청팀6점[\s\S]*홍팀3점/);assert.equal(a.at('fun-result')[0].props['data-hands'],undefined);assert.equal(a.env.records[0].metrics['팀 점수'],'청팀 6 · 홍팀 3');assert.equal(a.env.said.filter(t=>/우승은… 청팀.*세 번 넘게 안 속은 사람, 손!/.test(t)).length,1);
 a.press(/한 판 더/);assert.ok(a.has('fun-scoreboard'),'켠 채로 이어진다');assert.deepEqual(a.state().scores,[0,0]);assert.notEqual(playCards(a.session().seed).map(c=>c.id).join(),first);
 a.press(/본게임 시작/);a.key('1');a.press(/^🏆 점수판 끄기$/);assert.ok(!a.has('fun-scoreboard')&&!a.has('fun-meta'));a.key('1');toResult(a);assert.ok(!a.has('fun-podium')&&!a.has('fun-result-winner'));
 a.press(/한 판 더/);assert.ok(!a.has('fun-scoreboard'),'끈 것도 이어진다');
 // 켜 두고 점수를 주지 않은 판: 0점도 비김도 말하지 않는다.
 const b=app(SIG,{seed:6});b.check(/^점수판 켜기/);assert.ok(b.buttons().some(t=>/^3팀/.test(t)));toMain(b);assert.ok(b.has('fun-scoreboard'));toResult(b);assert.doesNotMatch(b.html('fun-result'),SCORES);assert.doesNotMatch(b.env.said.slice(-2).join(),/우승|점/);
});
test('새로고침해서 이어 하면 점수판도 그대로다. 점수판을 고르기 전에 하던 판은 켜진 것으로 본다',()=>{
 const a=app(SIG,{seed:3});toMain(a);a.wait(6000);const b=app(SIG,{seed:9,storage:new Map(a.store)});assert.doesNotMatch(b.text('fun-resume'),SCORES);b.press(/이어 하기/);assert.ok(!b.has('fun-scoreboard'));
 a.press(/점수판 켜기/);a.key('2');a.wait(250);const c=app(SIG,{seed:9,storage:new Map(a.store)});assert.match(c.text('fun-resume'),/청팀 0 · 홍팀 1/);c.press(/이어 하기/);assert.ok(c.has('fun-scoreboard'));
 const old=a.session();delete old.state.scoreboard;delete old.setup.scores;const d=app(SIG,{seed:9,storage:new Map([[`fun-session:${SIG}`,JSON.stringify(old)]])});d.press(/이어 하기/);assert.ok(d.has('fun-scoreboard'));d.key('p');d.press(/점수판 끄기/);assert.ok(!d.has('fun-scoreboard'));
});
test("점수판이 없는 놀이('none'): 팀·점수·우승이 시작·놀이·결과·리모컨 어디에도 없고 켤 수도 없다",()=>{
 const a=app(NONE.id,{seed:2});assert.doesNotMatch(a.text('fun-intro'),SCORES);assert.ok(!a.all().some(n=>n.tag==='label'&&/점수/.test(a.label(n))));toMain(a);
 for(const k of ['1','a','g'])a.key(k);a.wait(250);assert.doesNotMatch(a.html('fun-arena'),SCORES);assert.deepEqual(a.state().scores,[0]);assert.equal(a.env.sent.at(-1)!.scoreboard,'none');
 toResult(a);assert.deepEqual(a.titles(),['🙋 끝까지 안 움직인 사람, 손!']);assert.doesNotMatch(a.html('fun-result'),/점수|\d점|우승|팀/);assert.equal(a.env.sent.at(-1)!.scoreboard,'none');assert.ok(!('팀 점수' in a.env.records[0].metrics));
});
test('연습만 하고 끝내면 손들기를 묻지 않는다',()=>{
 const a=app(SIG,{seed:2});a.press(/^▶ 시작/);a.press(/^■ 끝내기/);a.press(/한 번 더 누르면 끝나요/);a.wait(300);assert.deepEqual(a.titles(),['연습만 했어요 · 본게임은 다음에 해요']);assert.ok(!a.env.said.some(t=>/손!/.test(t)));assert.doesNotMatch(a.html('fun-result'),SCORES);
});
test('다른 대표 게임 다섯은 전과 같다: 점수판과 기준 줄이 처음부터 있고, 켜고 끄는 단추와 손들기는 없다',()=>{
 for(const g of OTHERS){const a=app(g.id,{seed:2});assert.match(a.text('fun-options'),/팀 수[\s\S]*점수 기준/);assert.doesNotMatch(a.text('fun-intro'),/점수판 켜기/);toMain(a);for(const w of ['fun-scoreboard','fun-meta','fun-hint'])assert.ok(a.has(w),`${g.id} ${w}`);assert.ok(!a.buttons().some(t=>/점수판/.test(t)),g.id);assert.equal(a.env.sent.at(-1)!.scoreboard,undefined);toResult(a);assert.ok(a.has('fun-podium'),g.id);assert.doesNotMatch(a.html('fun-result'),/🙋|data-ask/);assert.equal(a.env.sent.at(-1)!.scoreboard,undefined);assert.ok('팀 점수' in a.env.records[0].metrics);}
});
test('다음 키가 누를 단추(data-step-next)는 시작 화면과 결과 화면의 채운 단추 하나뿐이고, 하는 동안에는 없다',()=>{
 const one=(a:App,q:RegExp)=>{const l=a.stepNext();assert.equal(l.length,1);assert.match(a.label(l[0]),q);assert.match(l[0].props.className,/fun-primary/);assert.equal(l[0].tag,'button');assert.ok(!l[0].props.disabled);};
 for(const g of READY_SIGNATURE_GAMES){const a=app(g.id,{seed:2});one(a,/^▶ 시작/);toMain(a);assert.equal(a.stepNext().length,0);a.wait(6000);const b=app(g.id,{seed:2,storage:new Map(a.store)});one(b,/이어 하기/);toResult(a,()=>{if(a.phase()!=='result')assert.equal(a.stepNext().length,0);});one(a,g.warmupOnly?/한 번 더/:/한 판 더/);}
 for(const o of [{solo:true},{pupil:true}]){const a=app(SIG,{seed:2,...o});one(a,/^▶ 시작/);toMain(a);assert.equal(a.stepNext().length,0);}
});
test('휴대폰 리모컨 화면: 점수판이 꺼지면 점수 단추 대신 켜는 곳을 한 줄로 알리고, 없는 놀이에서는 아무 말도 하지 않는다',()=>{
 const snap:FunRemoteSnapshot={gameId:SIG,gameName:'신호 대장',phase:'play',paused:false,secondsLeft:30,teams:2,scores:[0,0],scoreLabel:'점수',cue:'팔 위로!',combo:0,comboFull:false,events:['reverse','freeze','speed']};
 const a=app(SIG,{page:'remote'});a.show(snap);assert.ok(a.has('frp-teams'));assert.ok(a.buttons().some(t=>/모든 팀 \+1/.test(t)));
 a.show({...snap,scoreboard:'off'});assert.ok(!a.has('frp-teams')&&!a.has('frp-extra'));assert.match(a.text(),/점수판이 꺼져 있어요 · TV의 ‘더보기’에서 켜면/);assert.ok(!a.buttons().some(t=>/1점|\+1/.test(t)));assert.ok(a.buttons().some(t=>/일시정지/.test(t)));
 a.show({...snap,scoreboard:'off',paused:true});assert.doesNotMatch(a.text('frp-paused'),/점수/);a.press(/더 보기/);assert.ok(!a.buttons().some(t=>/황금/.test(t)));
 a.show({...snap,scoreboard:'none',teams:1,scores:[0]});assert.doesNotMatch(a.text(),SCORES);assert.ok(!a.has('frp-teams'));
 for(const scoreboard of ['off','none'] as const){a.show({...snap,phase:'result',scoreboard,cue:'🙋 세 번 넘게 안 속은 사람, 손!'});assert.match(a.text('frp-cue'),/세 번 넘게 안 속은 사람, 손!/);assert.doesNotMatch(a.text(),SCORES);}
 a.show({...snap,phase:'result',scores:[4,2]});assert.match(a.text('frp-cue'),/청팀 4 · 홍팀 2/);
});
