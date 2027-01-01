// 대표 게임의 소리와 말: 한 순간에 소리 하나, 판 이름은 온전한 한 마디, 같은 안내는 한 번, 마지막 5초에는 수만 센다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CUE_WAIT_MAX_MS,LAST_NEW_CUE_MS,SURPRISE_ROOM_MS,createFunState,cueIntervalMs,frozen,isFinalCountdown,phaseSeconds,reduceGated,scheduleSurprises,secondsLeft,seededRandom,surprisesNow,type FunCommand,type FunHooks,type FunState,type SurpriseKind} from '../src/domain/funLoop';
import {READY_SIGNATURE_GAMES,type SignatureCue,type SignatureGameDef} from '../src/domain/signatureGames';
import {DEFAULT_SPEECH_PREFS,countdownSpeech,createAnnouncer,speechText,surpriseSpeech,type SayOptions} from '../src/application/speechAnnouncer';
import {VOICE_LINES,voiceLineId} from '../src/application/voiceLines';
import {playFunSounds,type FunSoundCheck} from '../src/presentation/components/fun/useFunEngine';
import {cueOf,hidesAnswer} from '../src/presentation/components/minigames/signature/signatureCue';
import {createSpeechDirector,cueSpeechKey,ownPhaseLine,resultSayOf,voiceReady,type SpeechSnapshot} from '../src/presentation/components/minigames/signature/signatureSpeech';
import {memoryDoSay,memoryStage,turnReversed} from '../src/domain/signature/sig-memory-relay';
import {BOSSES,bossesFor,raidPlan} from '../src/domain/signature/sig-boss-raid';
import {bingoTurnSay,buildMoveBoard} from '../src/domain/signature/sig-move-bingo';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const game=(id:string)=>READY_SIGNATURE_GAMES.find(g=>g.id===id)!;
const start=(g:SignatureGameDef,teams=2,seed=7)=>createFunState({teams,timing:g.timing,seed,surprises:g.surprises});
const inCue=(s:FunState)=>s.phase==='tutorial'||s.phase==='play'||s.phase==='climax';
// 화면(SignaturePlay)이 엔진에 건네는 것과 같은 규칙.
const allows=(g:SignatureGameDef,s:FunState,k:SurpriseKind)=>!inCue(s)||!g.isComplete?.(s)&&!(cueOf(g,s,false).blockEvents??[]).includes(k);
const hooksOf=(g:SignatureGameDef):FunHooks=>({lateAnswer:x=>hidesAnswer(g,x,false),cueSeconds:x=>inCue(x)?cueOf(g,x,false).seconds:undefined,allowsEvent:(x,k)=>allows(g,x,k),mustShow:x=>inCue(x)&&!!cueOf(g,x,false).mustHear,roomSeconds:x=>inCue(x)?cueOf(g,x,false).needSeconds:undefined,wholeTurns:g.wholeTurns});
const cmd=(s:FunState,c:FunCommand,g?:SignatureGameDef)=>reduceGated(s,c,g?.commandGate,g?hooksOf(g):undefined);

// ── 엔진 소리 ──
const NO:FunSoundCheck={voiceCounts:false,milestoneUp:false,completed:false,comboSound:false,cueChanged:false};
function sounds(p:FunState,s:FunState,c:Partial<FunSoundCheck>={}):string[]{
 const out:string[]=[];
 const log=(name:string)=>(...a:unknown[])=>{out.push([name,...a.filter(x=>x!==undefined)].join(' '));};
 playFunSounds(p,s,{...NO,...c},{sfxCheer:log('cheer'),sfxCoin:log('coin'),sfxFanfare:log('fanfare'),sfxGo:log('go'),sfxStop:log('stop'),sfxSuccess:log('success'),sfxSurprise:log('surprise'),sfxTimerTick:log('tick')} as unknown as Parameters<typeof playFunSounds>[3]);
 return out;
}
test('each phase starts with one short whistle and the result is the long whistle, then the fanfare',()=>{
 const g=game('sig-boss-raid');let s=start(g);
 for(const phase of ['tutorial','play','climax']){const n=cmd(s,{type:'next'});assert.equal(n.phase,phase);assert.deepEqual(sounds(s,n),['go'],`${phase}: no knock on top of the whistle`);s=n;}
 assert.deepEqual(sounds(s,cmd(s,{type:'next'})),['stop','fanfare 1.3']);
 assert.deepEqual(sounds(s,cmd(s,{type:'finish'})),['stop','fanfare 1.3'],'a goal win ends the same way');
});
test('points, corrections, surprises and big moments each have one meaning',()=>{
 const g=game('sig-boss-raid');const s=cmd(cmd(start(g),{type:'next'}),{type:'next'});
 const up=cmd(s,{type:'score',team:0,delta:1});
 assert.deepEqual(sounds(s,up),['coin']);
 assert.deepEqual(sounds(up,cmd(up,{type:'score',team:0,delta:-1})),[],'a correction is silent');
 assert.deepEqual(sounds(s,cmd(s,{type:'scoreAll',delta:1})),['coin'],'all teams at once is still one sound');
 assert.deepEqual(sounds(s,up,{milestoneUp:true}),['cheer'],'a defeated boss is applause, not coin + applause');
 assert.deepEqual(sounds(s,up,{completed:true,milestoneUp:true}),['cheer']);
 for(const event of ['golden','reverse','freeze','speed'] as const)assert.deepEqual(sounds(s,cmd(s,{type:'event',event})),[`surprise ${event}`]);
 // 밀린 이벤트가 앞 이벤트에 바로 이어져도 새 이벤트 소리가 난다.
 const first=cmd(s,{type:'event',event:'golden'});
 assert.deepEqual(sounds(first,{...first,event:{kind:'speed',leftMs:8000,seq:first.event!.seq+1}}),['surprise speed']);
 const almost={...s,combo:95},full=cmd(almost,{type:'score',team:0,delta:1});
 assert.deepEqual(sounds(almost,full,{comboSound:true}),['success']);
 assert.deepEqual(sounds(almost,full),['coin'],'games without a gauge do not announce a hidden combo');
});
test('the last ten seconds tick softly at 9-6, and always softly while the voice counts',()=>{
 const g=game('sig-boss-raid');const climax={...cmd(cmd(cmd(start(g),{type:'next'}),{type:'next'}),{type:'next'})};
 const at=(left:number):FunState=>({...climax,phaseMs:(g.timing.climax-left)*1000});
 const ticks=(voiceCounts:boolean)=>[10,9,8,7,6,5,4,3,2,1].map(n=>sounds(at(n+1),at(n),{voiceCounts}).join());
 assert.deepEqual(ticks(false),['tick 10 false','tick 9 true','tick 8 true','tick 7 true','tick 6 true','tick 5 false','tick 4 false','tick 3 false','tick 2 false','tick 1 false']);
 assert.ok(ticks(true).every(t=>t.endsWith('true')));
 assert.deepEqual(sounds(at(5),at(4),{cueChanged:true}),[],'the change signal takes that moment');
});
test('the engine source: no removed sounds, music held while paused or frozen',()=>{
 const src=read('src/presentation/components/fun/useFunEngine.ts');
 assert.doesNotMatch(src,/sfxWhistle|sfxWhoosh|sfxCountdown/);
 assert.match(src,/state\.phase==='result'\)\{sfxStop\(\);sfxFanfare\(1\.3\);\}/);
 assert.match(src,/holdBgm\('fun-engine',quiet\);return \(\)=>holdBgm\('fun-engine',false\)/);
 const quiz=read('src/presentation/components/PeQuizBingo.tsx');
 assert.doesNotMatch(quiz,/sfxWhistle/);assert.match(quiz,/if\(!s\)\{clearInterval\(t\);sfxStop\(\);\}/,'time up is the stop signal');
});

// ── 말하기 문장 ──
const cuesOf=(g:SignatureGameDef,seated:boolean):{where:string;cue:SignatureCue}[]=>{
 const out:{where:string;cue:SignatureCue}[]=[];
 // round 194: 신호 대장은 카드가 열두 장이라 한 판에 다섯 장만 나온다. 모든 카드가 나오도록 옛 네 장이 함께 나오는 판(38)과 7번 판까지 본다.
 for(const seed of g.id==='sig-signal-captain'?[1,2,3,4,5,7,38]:[1,2,3,4,5])for(const teams of [Math.max(2,g.teamsMin),4])for(const phase of ['tutorial','play','climax'] as const)for(let index=0;index<30;index++)for(const reversed of [false,true]){
  const state={...start(g,teams,seed),phase} as FunState;
  out.push({where:`${g.id} ${phase}:${index} seated=${seated}`,cue:g.cue({phase,index,seed,reversed,frozen:false,seated,teams,state})});
 }
 return out;
};
test('every cue of the six games has a natural spoken line, standing and seated',()=>{
 for(const g of READY_SIGNATURE_GAMES)for(const seated of [false,true])for(const {where,cue} of cuesOf(g,seated)){
  assert.equal(typeof cue.say,'string',`${where}: ${cue.text}`);
  if(!cue.say)continue;
  assert.doesNotMatch(cue.say,/기!|[:·→]|\d+\s*(번!|명|개)|\p{Extended_Pictographic}/u,`${where}: label-like speech '${cue.say}'`);
  for(const part of cue.say.split(/(?<=[.!?])\s/))assert.ok(part.length<=34,`${where}: too long '${part}'`);
  assert.ok(speechText(cue.say).length>0);
 }
 for(const cell of [...buildMoveBoard(3,0,3),...buildMoveBoard(3,0,4)])if(cell.kind==='move'){assert.ok(cell.say&&cell.seatedSay);assert.doesNotMatch(`${cell.say} ${cell.seatedSay}`,/기!|\d번/);}
});
test('meaning reaches the ear: number card, boss counts, trap signals and seated moves',()=>{
 const said=(id:string,seated=false)=>new Set(cuesOf(game(id),seated).map(x=>x.cue.say));
 const captain=said('sig-signal-captain');
 for(const line of ['두 명씩 모여요!','세 명씩 모여요!','네 명씩 모여요!','출동! 팔 위로!','팔 위로!','새!','초록!','위!'])assert.ok(captain.has(line),line);
 assert.ok(said('sig-signal-captain',true).has('손가락 네 개!'));
 // round 181: 보스 순서·약점은 seed로 고른다. cuesOf가 도는 판(seed 1~5)마다 첫 보스의 두 약점을 부르는 말이 들리고, 횟수는 우리말로 읽는다.
 const bossSaid=said('sig-boss-raid'),bossSeated=said('sig-boss-raid',true);
 for(const seed of [1,2,3,4,5])for(const w of raidPlan(seed)[0].weaks){assert.ok(bossSaid.has(w.say),w.say);assert.ok(bossSeated.has(w.saySeated),w.saySeated);}
 assert.equal(BOSSES[0].weaks[0].say,'팔 벌려 높이 뛰기, 다섯 번!');
 for(const b of BOSSES)for(const w of b.weaks)for(const line of [w.say,w.saySeated])assert.match(line,/, ((다섯|열) 번|\d+초)!$/,line);
 assert.ok(![...said('sig-boss-raid',true)].some(l=>/높이 뛰기|굽혔다|달려요/.test(l!)),'seated lines never ask for jumping');
 // 함정(출동 없음)은 말로도 '출동'이 없어야 하고, 진짜 신호는 꼭 있어야 한다.
 for(const {cue} of cuesOf(game('sig-signal-captain'),false))if(cue.move==='함정에서 멈추기')assert.doesNotMatch(cue.say!,/출동/);else if(/출동!/.test(cue.text))assert.match(cue.say!,/^출동! /);
 const mirror=said('sig-mirror-pair');
 for(const line of ['1번이 리더! 천천히 손뼉 쳐요.','2번, 눈 감아요.','1번, 몰래 하나만 바꿔요.','2번, 눈 떠요! 뭐가 바뀌었을까요?'])assert.ok(mirror.has(line),line);
 assert.ok(said('sig-memory-relay').has('청팀 차례! 세 개 외워 봐요.'));
});
test('signals pupils must hear are read every time; the closed-eyes partner always hears "open your eyes"',()=>{
 for(const id of ['sig-signal-captain','sig-memory-relay'])for(const {where,cue} of cuesOf(game(id),false))if(cue.say&&cue.sayKey!=='together')assert.ok(cue.listen,`${where}: ${cue.say}`);
 for(const {cue} of cuesOf(game('sig-mirror-pair'),false))if(/눈 떠요|눈 감아요/.test(cue.say??''))assert.ok(cue.listen,cue.say);
 // 보스 공격은 되풀이라 처음만 읽지만, 쉬는 신호는 늘 읽는다: 손뼉만 나면 '또 뛰기'와 구별할 수 없다.
 for(const seated of [false,true])for(const {where,cue} of cuesOf(game('sig-boss-raid'),seated))assert.equal(!!cue.listen,cue.tone==='rest',`${where}: ${cue.say}`);
});

// ── 말하는 순서(진짜 엔진 상태 + 가짜 안내기) ──
type Said={t:number;left:number|null;phase:string;text:string;opts:SayOptions};
function play(g:SignatureGameDef,o:{teams?:number;seed?:number;voice?:boolean;act?:(s:FunState,t:number)=>FunCommand|null;patch?:(s:FunState)=>FunState}={}){
 let t=0;const said:Said[]=[],claps:{t:number;left:number|null}[]=[];let s=start(g,o.teams??2,o.seed??7);if(o.patch)s=o.patch(s);
 let busyUntil=0;const on=o.voice!==false,left=()=>isFinalCountdown(s)?secondsLeft(s):null;
 const d=createSpeechDirector({now:()=>t,ready:()=>on,busy:()=>t<busyUntil,change:()=>{claps.push({t,left:left()});},say:(text,opts={})=>{if(!on)return false;said.push({t,left:left(),phase:s.phase,text,opts});busyUntil=(opts.after?Math.max(t,busyUntil):t)+text.length*130;return true;}});
 const show=()=>{
  const cue=inCue(s)?cueOf(g,s,false):null,final=isFinalCountdown(s);
  const snap:SpeechSnapshot={phase:s.phase,paused:s.paused,frozen:frozen(s),line:ownPhaseLine(g,s.phase),cue:cue&&{key:cueSpeechKey(s.phase,s.cueIndex,cue),say:cue.say??cue.text,once:cue.sayKey!==undefined,listen:!!cue.listen,rule:!!cue.rule,mustHear:!!cue.mustHear},
   tone:'normal',event:s.event?{seq:s.event.seq,kind:s.event.kind,line:surpriseSpeech(s.event.kind),rule:g.eventSay?.[s.event.kind]}:null,count:final?countdownSpeech(secondsLeft(s)):null,finalLeft:final?secondsLeft(s):null,
   scores:s.scores,cueLeftMs:cueIntervalMs(s,s.cueLenSec||undefined)-s.cueMs,praise:g.id!=='sig-stage-show',complete:!!g.isComplete?.(s),result:s.phase==='result'?resultSayOf(g,s):''};
  d.update(snap);d.update(snap);
 };
 show();
 for(let i=0;i<2000&&s.phase!=='result';i++){t+=250;s=cmd(s,{type:'tick',ms:250,speaking:d.busy()},g);const c=o.act?.(s,t);if(c)s=cmd(s,c,g);show();}
 return {said,claps,state:s};
}
const noSurprise=(s:FunState):FunState=>({...s,surprises:[]});

test('phase names are whole recordable lines and the first cue follows without cutting them',()=>{
 for(const g of READY_SIGNATURE_GAMES){
  const {said}=play(g,{patch:noSurprise});
  // round 180: 준비운동 놀이(깜짝 얼음)는 '이제 본게임!' 대신 '시작!'이고 마지막 승부가 없다. round 182: 판을 선생님이 넘기는 놀이(비밀 법칙 탐정)도 마지막 승부가 없다.
  for(const [phase,line] of [['tutorial',VOICE_LINES.practice],['play',g.warmupOnly?VOICE_LINES.go:VOICE_LINES.main],...(g.timing.climax?[['climax',VOICE_LINES.climax]] as const:[])] as const){
   const mine=said.filter(x=>x.phase===phase);
   assert.equal(mine[0].text,line,`${g.id} ${phase}`);assert.ok(voiceLineId(mine[0].text));
   assert.equal(mine[1].t,mine[0].t);assert.equal(mine[1].opts.after,true,`${g.id} ${phase}: '${mine[1].text}' waits for the phase line`);
  }
  assert.equal(said.filter(x=>/본게임!|마지막 승부!/.test(x.text)).length,(g.warmupOnly?0:1)+(g.timing.climax?1:0),`${g.id}: a phase name is never glued to a cue or said twice`);
 }
});
test('the last five seconds: only the numbers are read and no new signal starts',()=>{
 for(const g of READY_SIGNATURE_GAMES){
  const {said}=play(g,{patch:noSurprise});
  // 마지막 승부가 없는 놀이는 끝을 세지 않는다(세면 언제 멈출지 알게 된다).
  assert.deepEqual(said.filter(x=>x.left!==null&&x.opts.noEarcon).map(x=>x.text),!g.timing.climax?[]:[VOICE_LINES.ten,VOICE_LINES.five,VOICE_LINES.four,VOICE_LINES.three,VOICE_LINES.two,VOICE_LINES.one],g.id);
  assert.deepEqual(said.filter(x=>x.left!==null&&x.left<=5&&!x.opts.noEarcon),[],g.id);
 }
 const captain=play(game('sig-signal-captain'),{patch:noSurprise});
 assert.deepEqual(captain.claps.filter(c=>c.left!==null&&c.left<=5),[],'the current signal lasts to the end: nothing changes under the count');
});
test('bingo and the stage talk once per turn and never count the preparation time',()=>{
 const bingo=play(game('sig-move-bingo'),{patch:noSurprise}).said.filter(x=>x.phase==='play');
 assert.equal(bingo.length,2,'150 seconds without a pick: the phase name and one prompt');
 assert.equal(bingoTurnSay('청팀',false),'청팀, 어느 칸을 고를까요?');
 const stage=play(game('sig-stage-show'),{teams:3,patch:noSurprise}).said.filter(x=>x.phase==='play').map(x=>x.text);
 assert.deepEqual(stage.slice(0,6),[VOICE_LINES.main,'장면 카드를 받았어요! 45초 동안 함께 준비해요.','곧 발표해요. 시작 자세를 잡아 볼까요?','청팀 무대예요! 박수로 맞이해요.','홍팀 무대예요! 박수로 맞이해요.','황팀 무대예요! 박수로 맞이해요.']);
});
test('voice off: every changed cue is one clap, phase starts and events keep their own sound',()=>{
 const g=game('sig-signal-captain'),off=play(g,{voice:false,patch:noSurprise});
 assert.deepEqual(off.said,[]);
 const changes=g.timing.tutorial/(g.timing.cueSeconds*1.6)+g.timing.play/g.timing.cueSeconds;
 assert.ok(off.claps.length>changes*0.6,`claps ${off.claps.length}`);
 assert.equal(off.claps.filter((c,i)=>i&&c.t-off.claps[i-1].t<1000).length,0,'never two claps for one change');
 assert.equal(voiceReady({on:true},'no-korean'),false);assert.equal(voiceReady({on:false},'ok'),false);assert.equal(voiceReady({on:true},'unknown'),true);
});
test('a freeze is said once and at once; the clap or the cue says "move again"',()=>{
 const g=game('sig-stage-show');let done=false;
 const r=play(g,{teams:2,patch:noSurprise,act:s=>{if(!done&&s.phase==='play'&&s.cueIndex===10){done=true;return {type:'event',event:'freeze'};}return null;}});
 const freeze=r.said.filter(x=>x.text===VOICE_LINES.freeze);
 assert.equal(freeze.length,1);assert.ok(!freeze[0].opts.after,'freeze never waits for another line');
 assert.equal(r.said.filter(x=>/청팀 무대/.test(x.text)).length,1,'the team line is not repeated after the freeze');
 assert.equal(r.claps.length,1);assert.ok(r.claps[0].t-freeze[0].t>=2750,'the clap comes when the ice melts');
});
test('praise is earned, rare, and never on top of a signal',()=>{
 const g=game('sig-boss-raid');
 // round 194: 나오는 보스가 판마다 달라 말할 틈도 판마다 다르다 → 스무 판을 모두 보고, 칭찬이 들리는 판이 절반을 넘는지 센다.
 let heard=0;
 for(let seed=1;seed<=20;seed++){
  const r=play(g,{seed,patch:noSurprise,act:(s,t)=>(s.phase==='tutorial'||s.phase==='play'||s.phase==='climax')&&t%2000===0?{type:'score',team:0,delta:1}:null});
  const praise=r.said.filter(x=>x.text===VOICE_LINES.good);if(praise.length)heard++;
  assert.ok(praise.every(x=>x.phase!=='tutorial'),'practice taps are not praised');
  for(let i=1;i<praise.length;i++)assert.ok(praise[i].t-praise[i-1].t>=20_000);
  for(const p of praise){const near=r.said.find(x=>x!==p&&Math.abs(x.t-p.t)<1000&&!x.opts.after);assert.equal(near,undefined,`praise at ${p.t} next to '${near?.text}'`);}
 }
 assert.ok(heard>10,`${heard}`);
 assert.equal(play(g,{patch:noSurprise}).said.filter(x=>x.text===VOICE_LINES.good).length,0,'no points, no praise');
});
test('a restored game does not announce the phase again; a line cut by a pause is said again',()=>{
 const said:string[]=[];let t=0,busy=false;
 const d=createSpeechDirector({now:()=>t,ready:()=>true,busy:()=>busy,change:()=>{},say:x=>{said.push(x);busy=true;return true;}});
 const snap=(paused:boolean):SpeechSnapshot=>({phase:'play',paused,frozen:false,cue:{key:'play:stage0',say:'청팀 무대예요!',once:true,listen:true,rule:false},tone:'normal',event:null,count:null,finalLeft:null,scores:[0,0],cueLeftMs:5000,praise:false,complete:false,result:''});
 d.update(snap(true));d.update(snap(false));assert.deepEqual(said,['청팀 무대예요!']);
 t=1000;d.update(snap(true));busy=false;d.update(snap(false));assert.equal(said.length,2,'cut while it was still being read');
 t=9000;busy=false;d.update(snap(false));d.update(snap(true));d.update(snap(false));assert.equal(said.length,2,'fully heard: not repeated');
});

// ── 결과 ──
test('the result is VOICE_LINES.result, then one natural sentence with the same meaning',()=>{
 const r=play(game('sig-boss-raid'),{patch:noSurprise}).said.slice(-2);
 assert.equal(r[0].text,VOICE_LINES.result);assert.equal(r[1].opts.after,true);
 const ended=(id:string,patch:Partial<FunState>,teams=2)=>{const g=game(id);return resultSayOf(g,{...start(g,teams),phase:'result',log:[{phase:'play',text:''}],endedBy:'time',...patch} as FunState);};
 assert.equal(ended('sig-mirror-pair',{scores:[5,3]}),'오늘의 우승은… 청팀! 모두 애썼어요.');
 assert.equal(ended('sig-mirror-pair',{scores:[4,4]}),'청팀, 홍팀! 함께 우승했어요!');
 assert.equal(ended('sig-mirror-pair',{scores:[0,0]}),'모두 함께 끝까지 했어요!');
 assert.equal(ended('sig-mirror-pair',{scores:[5,3],log:[]}),'오늘은 연습까지 했어요. 본게임은 다음에 해 봐요.','practice never names a winner');
 // round 180: 신호 대장은 판 끝에 손들기를 한 번 묻는다. 점수판을 켜고 점수를 준 판만 우승 팀을 먼저 말한다.
 const hands='세 번 넘게 안 속은 사람, 손!';
 assert.equal(ended('sig-signal-captain',{scoreboard:'off'}),hands);assert.equal(ended('sig-signal-captain',{scoreboard:'on'}),hands,'켜 두고 점수를 주지 않은 판');assert.equal(ended('sig-signal-captain',{scoreboard:'off',scores:[5,3]}),hands,'주다가 끈 판');
 assert.equal(ended('sig-signal-captain',{scoreboard:'on',scores:[5,3]}),`오늘의 우승은… 청팀! 모두 애썼어요. ${hands}`);assert.equal(ended('sig-signal-captain',{scoreboard:'on',scores:[4,4]}),`청팀, 홍팀! 함께 우승했어요! ${hands}`);
 assert.equal(ended('sig-signal-captain',{scoreboard:'on',scores:[5,3],log:[]}),'오늘은 연습까지 했어요. 본게임은 다음에 해 봐요.','practice never asks for hands');
 assert.equal(ended('sig-stage-show',{scores:[2,7]}),'응원을 제일 많이 받은 팀은… 홍팀! 큰 박수!');
 assert.equal(ended('sig-stage-show',{scores:[0,0]}),'모두 함께 끝까지 했어요!');
 const hp=bossesFor(2,game('sig-boss-raid').timing,7)[0].hp;// ended()의 판은 seed 7
 const boss=ended('sig-boss-raid',{scores:[hp,0],cueHits:{'play:0':hp}});
 assert.match(boss,/^보스 (한 마리를|두 마리나) 물리쳤어요! .+[은는] 다음에 잡아요\.$/);assert.doesNotMatch(boss,/힘 \d|남음/);
 assert.doesNotMatch(ended('sig-boss-raid',{}),/마리나|대단/,'nothing scored: respectful, no false praise');
});
test('the arena wires the shared voice: fresh run, soft ticks while counting, clap when the voice is off',()=>{
 const src=read('src/presentation/components/minigames/signature/SignaturePlay.tsx');
 assert.match(src,/voiceCounts:canSpeak/);assert.match(src,/change:sfxChange/);assert.match(src,/freshVoice\(\)/);
 assert.doesNotMatch(src,/\$\{PHASE_LABEL\[state\.phase\]\}! /,'the phase label is not glued to a cue');
 assert.ok(src.indexOf('useFunEngine({')<src.indexOf('director.update('),'the sound effect runs before the speech effect');
});

// ── 진짜 안내기 + 진짜 진행 + 진짜 말하는 순서(가짜 시계와 가짜 목소리) ──
type Spoken={t:number;text:string;frac:number};
type Shown={t:number;end:number;say:string;listen:boolean;again:boolean;phase:string;left:number};
/** 화면과 같은 순서로 한 판을 돌린다. frac = 그 말이 얼마나 나왔는지(1이면 끝까지). */
function live(g:SignatureGameDef,o:{seed?:number;rate?:'normal'|'slow';press?:boolean;teams?:number;/** 글자 하나를 읽는 시간(ms). */ perChar?:number;patch?:(s:FunState)=>FunState;act?:(s:FunState,t:number)=>FunCommand|null;memory?:boolean}={}){
 let t=0,id=0,sig=0;const timers:{at:number;id:number;fn:()=>void}[]=[],spoken:Spoken[]=[],claps:number[]=[],shown:Shown[]=[],events:{t:number;kind:SurpriseKind;left:number;phase:string}[]=[];
 const later=(fn:()=>void,ms:number)=>{timers.push({at:t+ms,fn,id:++id});return id;},clear=(x:unknown)=>{const i=timers.findIndex(z=>z.id===x);if(i>=0)timers.splice(i,1);};
 let cur:{t0:number;dur:number;rec:Spoken;end:number}|null=null;
 const synth={get speaking(){return !!cur;},get pending(){return false;},getVoices:()=>[{lang:'ko-KR',name:'K',localService:true}],
  cancel(){if(cur){clear(cur.end);cur.rec.frac=Math.max(0,(t-cur.t0)/cur.dur);cur=null;}},
  speak(u:{text:string;rate:number;onstart?:(e:unknown)=>void;onend?:(e:unknown)=>void}){const rec:Spoken={t,text:u.text,frac:0},x={t0:t+50,dur:u.text.length*(o.perChar??150)/u.rate,rec,end:0};spoken.push(rec);cur=x;later(()=>{if(cur===x)u.onstart?.({});},50);x.end=later(()=>{if(cur===x){cur=null;rec.frac=1;u.onend?.({});}},x.dur+50);}};
 const a=createAnnouncer({synth,utterance:(text:string)=>({text}),now:()=>t,later,clearLater:clear,random:()=>0,signalLeft:()=>Math.max(0,sig-t),cueSound:()=>true,earcon:()=>{},prefs:{...DEFAULT_SPEECH_PREFS,on:true,rate:o.rate??'normal'}} as unknown as Parameters<typeof createAnnouncer>[0]);
 const d=createSpeechDirector({now:()=>t,ready:()=>true,busy:()=>a.busy(),change:()=>{claps.push(t);},say:(x,opt)=>a.say(x,opt)});
 const rnd=seededRandom((o.seed??7)*977+5),heard=new Set<string>();
 let s=start(g,o.teams??g.teamsDefault,o.seed??7),phase=s.phase,seq=0,open:(Shown&{key:string})|null=null,nextPress=20_000,after=0;if(o.patch)s=o.patch(s);
 const show=()=>{
  let cue:SignatureCue|null=inCue(s)?cueOf(g,s,false):null;
  if(cue&&o.memory&&!frozen(s)&&memoryStage(s)==='perform')cue={...cue,say:memoryDoSay(turnReversed(s)?'reverse':'normal'),sayKey:`do${s.cueIndex}`,listen:false};
  if(s.phase!==phase){phase=s.phase;sig=Math.max(sig,t+(phase==='result'?2800:550));}
  if(s.event&&s.event.seq!==seq){seq=s.event.seq;sig=Math.max(sig,t+(s.event.kind==='freeze'?200:600));events.push({t,kind:s.event.kind,left:secondsLeft(s),phase:s.phase});}
  const key=cue?cueSpeechKey(s.phase,s.cueIndex,cue):'';
  if(open?.key!==key){if(open)open.end=t;open=cue?{key,t,end:Infinity,say:cue.say??cue.text,listen:!!cue.listen&&!g.isComplete?.(s),again:cue.sayKey!==undefined&&heard.has(key),phase:s.phase,left:secondsLeft(s)}:null;if(open){shown.push(open);heard.add(key);}}
  const final=isFinalCountdown(s);
  // 멈춤은 useVoiceCoach가 안내기도 함께 멈춘다.
  a.setPaused(s.paused);
  d.update({phase:s.phase,paused:s.paused,frozen:frozen(s),line:ownPhaseLine(g,s.phase),cue:cue&&{key,say:cue.say??cue.text,once:cue.sayKey!==undefined,listen:!!cue.listen,rule:!!cue.rule,mustHear:!!cue.mustHear},tone:'normal',
   event:s.event?{seq:s.event.seq,kind:s.event.kind,line:surpriseSpeech(s.event.kind),rule:g.eventSay?.[s.event.kind]}:null,count:final?countdownSpeech(secondsLeft(s)):null,finalLeft:final?secondsLeft(s):null,
   scores:s.scores,cueLeftMs:cueIntervalMs(s,s.cueLenSec||undefined)-s.cueMs,praise:g.id!=='sig-stage-show',complete:!!g.isComplete?.(s),result:s.phase==='result'?resultSayOf(g,s):''});
 };
 show();
 for(let i=0;i<2400&&after<40;i++){
  const to=t+250;for(;;){timers.sort((x,y)=>x.at-y.at||x.id-y.id);if(!timers.length||timers[0].at>to)break;const x=timers.shift()!;t=x.at;x.fn();}t=to;
  if(s.phase==='result')after++;
  else{
   s=cmd(s,{type:'tick',ms:250,speaking:d.busy()},g);
   const c=o.act?.(s,t);if(c)s=cmd(s,c,g);
   if(o.press&&inCue(s)&&t>nextPress&&!s.event){const kinds=surprisesNow(s).filter(k=>allows(g,s,k));if(kinds.length)s=cmd(s,{type:'event',event:kinds[Math.floor(rnd()*kinds.length)]},g);nextPress=t+15_000+rnd()*20_000;}
  }
  show();
 }
 return {spoken,claps,shown,events,state:s,said:(text:string)=>spoken.filter(x=>x.text===speechText(text))};
}
/** 한 판에서 잘린 깜짝 말, 읽지 못했거나 뒤늦게 읽은 신호. */
function faults(r:ReturnType<typeof live>){
 const bad:string[]=[],used=new Set<Spoken>();
 for(const e of r.events){
  if(e.phase==='climax'&&e.left<=8)continue;
  const line=speechText(surpriseSpeech(e.kind)),x=r.spoken.find(y=>y.text===line&&y.t>=e.t&&y.t<e.t+6000);
  if(!x)bad.push(`${e.t}: '${line}' not said`);else if(x.frac<.97)bad.push(`${e.t}: '${line}' cut at ${Math.round(x.frac*100)}%`);
 }
 for(const c of r.shown){
  // 규칙이 바로 바뀌어 1.5초도 보이지 않은 신호는 새 안내가 대신한다.
  if(!c.listen||c.again||c.end-c.t<1500)continue;
  // '얼음'에 끊긴 안내는 얼음이 풀린 뒤 처음부터 다시 읽는다: 다시 보인 쪽으로 센다.
  if(r.shown.some(y=>y!==c&&y.say===c.say&&y.t>=c.end&&y.t<=c.end+3500&&r.events.some(e=>e.kind==='freeze'&&e.t===c.end)))continue;
  const x=r.spoken.find(y=>!used.has(y)&&y.text===speechText(c.say)&&y.t>=c.t&&y.t<c.t+6000);
  if(!x){bad.push(`${c.t}: '${c.say}' never read`);continue;}
  used.add(x);if(x.t>=c.end)bad.push(`${c.t}: '${c.say}' read after it was gone`);
 }
 return bad;
}
test('every game with the real announcer: no surprise line is cut, no signal is lost or read too late',()=>{
 for(const g of READY_SIGNATURE_GAMES)for(const rate of ['normal','slow'] as const){
  let events=0;
  for(const seed of [1,2,3,4,5,6,7,8]){const r=live(g,{seed,rate,memory:g.id==='sig-memory-relay'});events+=r.events.length;assert.deepEqual(faults(r),[],`${g.id} ${rate} seed ${seed}`);}
  assert.equal(events>0,g.surprises?.play.length!==0,`${g.id}: surprises happened`);
 }
});
test('the teacher presses surprises at any moment: the line is still said to the end',()=>{
 for(const g of READY_SIGNATURE_GAMES)for(const seed of [1,2,3,4])
  assert.deepEqual(faults(live(g,{seed,press:true,memory:g.id==='sig-memory-relay'})).filter(x=>/cut|not said|gone/.test(x)),[],`${g.id} seed ${seed}`);
});
test('signal captain, a "speed" pressed three seconds into a signal: the line is whole and the next signal is the one on the screen',()=>{
 const g=game('sig-signal-captain');
 for(const seed of [1,2,3,4,5,6]){
  let at=0;const r=live(g,{seed,patch:noSurprise,act:(s,t)=>{if(!at&&s.phase==='play'&&s.phaseMs>20_000&&s.cueMs>=2750&&s.cueMs<3250&&allows(g,s,'speed')){at=t;return {type:'event',event:'speed'};}return null;}});
  assert.ok(at);assert.equal(r.said(VOICE_LINES.speed)[0]?.frac,1);assert.deepEqual(faults(r),[],`seed ${seed}`);
 }
});
test('signal captain: every new signal is heard as words or as a clap, even the same word right after a freeze',()=>{
 const g=game('sig-signal-captain');let claps=0;
 // round 180: 카드 차례를 섞어, 얼음 앞뒤로 같은 말이 나오는 판을 만나려면 더 많은 판을 본다.
 // round 194: 카드가 늘어 더 드물어졌다 → 실제로 그런 일이 나는 251번 판을 함께 본다.
 for(const seed of [...Array.from({length:150},(_,i)=>i+1),251]){const r=live(g,{seed,press:true});
  const silent=faults(r).filter(x=>{const at=Number(x.split(':')[0]);if(!/never read/.test(x))return false;const clap=r.claps.some(c=>c>=at&&c<at+1000);if(clap)claps++;
   // 같은 말이 세 번 이어지면 둘째는 손뼉, 셋째는 말로 난다: 셋째 말을 둘째 것으로 세지 않게, 그 신호가 나온 순간의 말도 본다.
   return !clap&&!r.said(/'(.+)'/.exec(x)![1]).some(y=>y.t>=at&&y.t<at+1000);});
  assert.deepEqual(silent,[],`seed ${seed}`);
 }
 assert.ok(claps>0,'the case really happens');
});
test('signal captain, seated: "stop" is answered seated too',()=>{
 const g=game('sig-signal-captain');let s:FunState={...start(g),phase:'climax'},seen=0;
 for(let i=0;i<60;i++){s={...s,cueIndex:i,phaseCues:{...s.phaseCues,climax:i}};const c=cueOf(g,s,true);if(c.text==='멈춰!'){seen++;/* round 180: 답은 늦게 나온다. */assert.match(c.reveal!.sub,/앉아서 발 구르기/);assert.doesNotMatch(`${c.move}${c.sub}${c.reveal!.sub}`,/제자리 걷기/);}}
 assert.ok(seen>0);
});
test('boss raid: every rest is read, so nobody jumps through it',()=>{
 const r=live(game('sig-boss-raid'),{patch:noSurprise}),rests=r.shown.filter(x=>x.listen);
 assert.ok(rests.length>=8);for(const x of rests)assert.ok(r.spoken.some(y=>y.text===speechText(x.say)&&y.t>=x.t&&y.t<x.end),`${x.t}: ${x.say}`);
});
test('a line cut by a pause or by "freeze" is read again in full',()=>{
 // 단계 시작 3초 뒤: '이제 본게임!' 뒤에 줄 서 있던 안내가 막 나오는 중이다.
 for(const [id,line] of [['sig-memory-relay','청팀 차례! 세 개 외워 봐요.'],['sig-stage-show','장면 카드를 받았어요! 45초 동안 함께 준비해요.']] as const)for(const how of ['pause','freeze'] as const){
  let step=0,back=0;
  const r=live(game(id),{patch:noSurprise,act:(s,t)=>{if(s.phase!=='play')return null;
   if(step===0&&s.phaseMs>=3000){step=1;back=t+3000;return how==='pause'?{type:'pause'}:{type:'event',event:'freeze'};}
   if(step===1&&t>=back){step=2;return how==='pause'?{type:'resume'}:null;}return null;}});
  const heard=r.said(line).filter(x=>x.t<back+5000);
  assert.ok(heard[0].frac<1,`${id} ${how}: the test really cuts the line`);assert.equal(heard.at(-1)!.frac,1,`${id} ${how}`);
 }
 // 되풀이 신호도 끝까지 듣지 못했으면 다시 읽는다(손뼉으로 넘기지 않는다).
 let cut=0,line='';
 const boss=live(game('sig-boss-raid'),{patch:noSurprise,act:(s,t)=>{if(!cut&&s.phase==='play'&&s.cueIndex===2&&s.cueMs>=750){cut=t;line=cueOf(game('sig-boss-raid'),s,false).say!;return {type:'pause'};}return cut&&s.paused&&t>=cut+3000?{type:'resume'}:null;}});
 const again=boss.said(line).filter(x=>x.t>=cut);assert.ok(cut&&again.length&&again[0].frac===1&&again[0].t<cut+4500,line);
});
test('mirror pair: the closed-eyes partner hears "open your eyes" before the last count',()=>{
 for(const rate of ['normal','slow'] as const)for(const seed of [1,2,3,4,5]){
  const r=live(game('sig-mirror-pair'),{seed,rate}),find=r.spoken.filter(x=>/눈 떠요! 두 군데를 찾아봐요/.test(x.text)),five=r.said(VOICE_LINES.five)[0];
  assert.equal(find.length,2,`${rate} ${seed}`);assert.ok(find.every(x=>x.frac===1));if(five)assert.ok(find[1].t<five.t);
 }
});
test('mirror pair: whatever the teacher presses, closed eyes are always opened again',()=>{
 for(const rate of ['normal','slow'] as const)for(let seed=1;seed<=20;seed++){
  const r=live(game('sig-mirror-pair'),{seed,rate,press:true});
  const steps=r.shown.filter(x=>/눈 감아요|눈 떠요/.test(x.say));let closed=0,opened=0;
  for(const x of steps){if(/눈 감아요/.test(x.say)){assert.equal(closed,opened,`${rate} ${seed} ${x.t}`);closed++;}else{opened++;assert.ok(r.spoken.some(y=>y.text===speechText(x.say)&&y.t>=x.t&&y.t<x.end&&y.frac>.97),`${rate} ${seed} ${x.t}: ${x.say}`);}}
  assert.equal(closed,opened,`${rate} ${seed}`);assert.ok(closed>=6,`${rate} ${seed}: ${closed} rounds`);
 }
});
test('stage show with four groups: every group gets its full turn however often the teacher presses a surprise',()=>{
 const g=game('sig-stage-show');
 for(const rate of ['normal','slow'] as const)for(let seed=1;seed<=10;seed++){
  const r=live(g,{seed,rate,press:true,teams:4});
  const turn=(name:string)=>r.shown.filter(x=>x.phase==='play'&&x.say.startsWith(`${name} 무대`)).reduce((sum,x)=>sum+x.end-x.t,0);
  const cues=(s:FunState)=>s.phaseCues.play??0;assert.ok(cues(r.state)>=25,`${rate} ${seed}: ${cues(r.state)} cues`);
  assert.ok(turn('녹팀')>0&&turn('청팀')>0);
 }
});
test('memory relay: a "reverse" that crosses a turn change calls the new team and is not taken back half way',()=>{
 const g=game('sig-memory-relay');let hit=-1;
 const lines:string[]=[];let s=cmd(cmd(noSurprise(start(g)),{type:'next'},g),{type:'next'},g),last='';
 for(let i=0;i<400&&s.phase==='play';i++){
  s=cmd(s,{type:'tick',ms:250},g);
  if(hit<0&&s.cueIndex===1&&memoryStage(s)==='show'){hit=s.cueIndex;s=cmd(s,{type:'event',event:'reverse'},g);
   // 이벤트가 차례 끝까지 남도록 차례의 끝으로 옮긴다.
   s={...s,cueMs:cueIntervalMs(s,s.cueLenSec||undefined)-1000};}
  const c=cueOf(g,s,false),k=`${s.cueIndex}:${c.say}`;if(k!==last){last=k;lines.push(k);}
 }
 assert.equal(hit,1);assert.ok(lines.includes('1:이번엔 끝에서부터 해요.'),lines.join());
 const next=lines.filter(x=>x.startsWith('2:'));assert.deepEqual(next,['2:청팀 차례! 이번엔 끝에서부터 해요.'],'one line for the whole turn, with the team name');
 assert.doesNotMatch(lines.find(x=>x.startsWith('3:'))!,/끝에서부터/,'the turn after that is normal again');
});
test('the stage: a "reverse" stays with the group it hit and never lands on the preparation time',()=>{
 const g=game('sig-stage-show');let s=cmd(cmd(noSurprise(start(g)),{type:'next'},g),{type:'next'},g);
 assert.equal(allows(g,s,'reverse'),false,'nothing to reverse while preparing');
 while(!allows(g,s,'reverse'))s=cmd(s,{type:'tick',ms:250},g);
 const group=cueOf(g,s,false).text;s=cmd(s,{type:'event',event:'reverse'},g);const says=new Set<string>();
 while(cueOf(g,s,false).text===group){says.add(cueOf(g,s,false).say!);s=cmd(s,{type:'tick',ms:250},g);}
 assert.deepEqual([...says],['이번엔 끝 장면부터 보여 줘요!'],'the order does not flip back when the event ends');
 assert.match(cueOf(g,s,false).say!,/박수로 맞이해요/);
});

// ── 엔진: 말을 기다리는 시계 ──
test('the next signal waits for speech, but never longer than the cap',()=>{
 const g=game('sig-signal-captain');
 const flip=(speaking:boolean)=>{let s=cmd(cmd(noSurprise(start(g)),{type:'next'},g),{type:'next'},g),ms=0;while(s.cueIndex===0){s=cmd(s,{type:'tick',ms:250,speaking},g);ms+=250;}return ms;};
 assert.equal(flip(true)-flip(false),CUE_WAIT_MAX_MS,'a device that never reports the end of speech still moves on');
});
test('surprises keep clear of the end of a phase, and no ordinary signal starts just before it',()=>{
 for(let seed=1;seed<=300;seed++)for(const [phase,sec] of [['play',130],['climax',40]] as const)for(const e of scheduleSurprises(seed,sec,phase))assert.ok(e.atMs<=sec*1000-SURPRISE_ROOM_MS[phase],`${phase} ${e.atMs}`);
 const g=game('sig-signal-captain');
 for(const seed of [1,2,3]){
  let s=cmd(noSurprise(start(g,2,seed)),{type:'next'},g);
  while(s.phase!=='result'){const p=s;s=cmd(s,{type:'tick',ms:250},g);if(s.phase===p.phase&&s.cueIndex!==p.cueIndex)assert.ok(phaseSeconds(s)*1000-s.phaseMs>=LAST_NEW_CUE_MS[s.phase as 'play'],`${s.phase} ${s.phaseMs}`);}
 }
});
test('wording: groups, both halves of a rule, one short name for each surprise',()=>{
 assert.equal(VOICE_LINES.reverse,'거꾸로!');assert.equal(VOICE_LINES.speed,'빨리빨리!');
 assert.deepEqual(READY_SIGNATURE_GAMES.filter(g=>g.eventSay).map(g=>g.id),['sig-signal-captain'],'the other games say their own reversed rule');
 const captain=live(game('sig-signal-captain'),{patch:noSurprise,act:(()=>{let done=false;return (s:FunState)=>{if(done||s.phase!=='play'||s.phaseMs<20_000||!allows(game('sig-signal-captain'),s,'reverse'))return null;done=true;return {type:'event',event:'reverse'} as const;};})()});
 const i=captain.spoken.findIndex(x=>x.text==='거꾸로!');assert.equal(captain.spoken[i+1]?.text,'이제 반대로 움직여요!');
 const lines=new Set([...cuesOf(game('sig-signal-captain'),false),...cuesOf(game('sig-signal-captain'),true)].map(x=>x.cue.say));
 for(const x of ['출동이 붙으면 따라 하고, 없으면 멈춰요!','부르는 수만큼 모둠을 만들어요. 걸어서 모여요!'])assert.ok(lines.has(x),x);
 assert.ok(![...lines].some(x=>/^(두|세|네) 명 모여요|숫자만큼 걸어가서/.test(x??'')));
 for(const c of [...buildMoveBoard(3,0,3),...buildMoveBoard(3,0,4)])if(c.kind==='move')assert.doesNotMatch(c.seatedSay??'',/기울였다 와요/);
});
test('the arena asks the director whether it is speaking, and the surprise button only offers what fits the signal',()=>{
 const src=read('src/presentation/components/minigames/signature/SignaturePlay.tsx');
 assert.match(src,/speaking:\(\)=>talking\.current\(\)/);assert.match(src,/talking\.current=director\.busy/);assert.match(src,/surprisesNow\(state\)\.filter\(k=>allowsEvent\(state,k\)\)/);
 assert.match(read('src/presentation/components/fun/useFunEngine.ts'),/type:'tick',ms:now-last,speaking:optsRef\.current\.speaking\?\.\(\)\?\?false/);
});
