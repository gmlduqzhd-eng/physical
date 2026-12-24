// 대표 게임의 소리와 말: 한 순간에 소리 하나, 판 이름은 온전한 한 마디, 같은 안내는 한 번, 마지막 5초에는 수만 센다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFunState,cueIntervalMs,frozen,isFinalCountdown,reduceGated,secondsLeft,type FunCommand,type FunState} from '../src/domain/funLoop';
import {READY_SIGNATURE_GAMES,type SignatureCue,type SignatureGameDef} from '../src/domain/signatureGames';
import {countdownSpeech,speechText,surpriseSpeech,type SayOptions} from '../src/application/speechAnnouncer';
import {VOICE_LINES,voiceLineId} from '../src/application/voiceLines';
import {playFunSounds,type FunSoundCheck} from '../src/presentation/components/fun/useFunEngine';
import {cueOf} from '../src/presentation/components/minigames/signature/signatureCue';
import {createSpeechDirector,cueSpeechKey,resultSayOf,voiceReady,type SpeechSnapshot} from '../src/presentation/components/minigames/signature/signatureSpeech';
import {bossesFor} from '../src/domain/signature/sig-boss-raid';
import {bingoTurnSay,buildMoveBoard} from '../src/domain/signature/sig-move-bingo';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const game=(id:string)=>READY_SIGNATURE_GAMES.find(g=>g.id===id)!;
const start=(g:SignatureGameDef,teams=2,seed=7)=>createFunState({teams,timing:g.timing,seed,surprises:g.surprises});
const cmd=(s:FunState,c:FunCommand,g?:SignatureGameDef)=>reduceGated(s,c,g?.commandGate,{cueSeconds:x=>x.phase==='demo'||x.phase==='result'||!g?undefined:cueOf(g,x,false).seconds});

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
 for(const seed of [1,2,3,4,5])for(const teams of [Math.max(2,g.teamsMin),4])for(const phase of ['tutorial','play','climax'] as const)for(let index=0;index<30;index++)for(const reversed of [false,true]){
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
 for(const line of ['두 명 모여요!','세 명 모여요!','네 명 모여요!','출동! 팔 위로!','팔 위로!','새!','초록!','위!'])assert.ok(captain.has(line),line);
 assert.ok(said('sig-signal-captain',true).has('손가락 네 개!'));
 assert.ok(said('sig-boss-raid').has('팔 벌려 높이 뛰기, 다섯 번!'));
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
 assert.ok(!cuesOf(game('sig-boss-raid'),false).some(x=>x.cue.listen),'boss moves repeat: read once, then a clap');
});

// ── 말하는 순서(진짜 엔진 상태 + 가짜 안내기) ──
type Said={t:number;left:number|null;phase:string;text:string;opts:SayOptions};
function play(g:SignatureGameDef,o:{teams?:number;seed?:number;voice?:boolean;act?:(s:FunState,t:number)=>FunCommand|null;patch?:(s:FunState)=>FunState}={}){
 let t=0;const said:Said[]=[],claps:{t:number;left:number|null}[]=[];let s=start(g,o.teams??2,o.seed??7);if(o.patch)s=o.patch(s);
 let busyUntil=0;const on=o.voice!==false,left=()=>isFinalCountdown(s)?secondsLeft(s):null;
 const d=createSpeechDirector({now:()=>t,ready:()=>on,busy:()=>t<busyUntil,change:()=>{claps.push({t,left:left()});},say:(text,opts={})=>{if(!on)return false;said.push({t,left:left(),phase:s.phase,text,opts});busyUntil=(opts.after?Math.max(t,busyUntil):t)+text.length*130;return true;}});
 const show=()=>{
  const inCue=s.phase==='tutorial'||s.phase==='play'||s.phase==='climax',cue=inCue?cueOf(g,s,false):null,final=isFinalCountdown(s);
  const snap:SpeechSnapshot={phase:s.phase,paused:s.paused,frozen:frozen(s),cue:cue&&{key:cueSpeechKey(s.phase,s.cueIndex,cue),say:cue.say??cue.text,once:cue.sayKey!==undefined,listen:!!cue.listen,rule:!!cue.rule},
   tone:'normal',event:s.event?{seq:s.event.seq,kind:s.event.kind,line:surpriseSpeech(s.event.kind)}:null,count:final?countdownSpeech(secondsLeft(s)):null,finalLeft:final?secondsLeft(s):null,
   scores:s.scores,cueLeftMs:cueIntervalMs(s,s.cueLenSec||undefined)-s.cueMs,praise:g.id!=='sig-stage-show',complete:!!g.isComplete?.(s),result:s.phase==='result'?resultSayOf(g,s):''};
  d.update(snap);d.update(snap);
 };
 show();
 for(let i=0;i<2000&&s.phase!=='result';i++){t+=250;s=cmd(s,{type:'tick',ms:250},g);const c=o.act?.(s,t);if(c)s=cmd(s,c,g);show();}
 return {said,claps,state:s};
}
const noSurprise=(s:FunState):FunState=>({...s,surprises:[]});

test('phase names are whole recordable lines and the first cue follows without cutting them',()=>{
 for(const g of READY_SIGNATURE_GAMES){
  const {said}=play(g,{patch:noSurprise});
  for(const [phase,line] of [['tutorial',VOICE_LINES.practice],['play',VOICE_LINES.main],['climax',VOICE_LINES.climax]] as const){
   const mine=said.filter(x=>x.phase===phase);
   assert.equal(mine[0].text,line,`${g.id} ${phase}`);assert.ok(voiceLineId(mine[0].text));
   assert.equal(mine[1].t,mine[0].t);assert.equal(mine[1].opts.after,true,`${g.id} ${phase}: '${mine[1].text}' waits for the phase line`);
  }
  assert.equal(said.filter(x=>/본게임!|마지막 승부!/.test(x.text)).length,2,`${g.id}: a phase name is never glued to a cue or said twice`);
 }
});
test('the last five seconds: only the numbers are read, a changed cue is a clap',()=>{
 for(const g of READY_SIGNATURE_GAMES){
  const {said}=play(g,{patch:noSurprise});
  assert.deepEqual(said.filter(x=>x.left!==null&&x.opts.noEarcon).map(x=>x.text),[VOICE_LINES.ten,VOICE_LINES.five,VOICE_LINES.four,VOICE_LINES.three,VOICE_LINES.two,VOICE_LINES.one],g.id);
  assert.deepEqual(said.filter(x=>x.left!==null&&x.left<=5&&!x.opts.noEarcon),[],g.id);
 }
 const captain=play(game('sig-signal-captain'),{patch:noSurprise});
 assert.ok(captain.claps.some(c=>c.left!==null&&c.left<=5),'the change itself stays audible');
});
test('bingo and the stage talk once per turn and never count the preparation time',()=>{
 const bingo=play(game('sig-move-bingo'),{patch:noSurprise}).said.filter(x=>x.phase==='play');
 assert.equal(bingo.length,2,'150 seconds without a pick: the phase name and one prompt');
 assert.equal(bingoTurnSay('청팀',false),'청팀, 어디 할까요?');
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
 const r=play(g,{patch:noSurprise,act:(s,t)=>(s.phase==='tutorial'||s.phase==='play'||s.phase==='climax')&&t%2000===0?{type:'score',team:0,delta:1}:null});
 const praise=r.said.filter(x=>x.text===VOICE_LINES.good);
 assert.ok(praise.length>=2);assert.ok(praise.every(x=>x.phase!=='tutorial'),'practice taps are not praised');
 for(let i=1;i<praise.length;i++)assert.ok(praise[i].t-praise[i-1].t>=20_000);
 for(const p of praise){const near=r.said.find(x=>x!==p&&Math.abs(x.t-p.t)<1000&&!x.opts.after);assert.equal(near,undefined,`praise at ${p.t} next to '${near?.text}'`);}
 assert.equal(play(g,{patch:noSurprise}).said.filter(x=>x.text===VOICE_LINES.good).length,0,'no points, no praise');
});
test('a restored game does not announce the phase again; a line cut by a pause is said again',()=>{
 const said:string[]=[];let t=0;
 const d=createSpeechDirector({now:()=>t,ready:()=>true,busy:()=>false,change:()=>{},say:x=>{said.push(x);return true;}});
 const snap=(paused:boolean):SpeechSnapshot=>({phase:'play',paused,frozen:false,cue:{key:'play:stage0',say:'청팀 무대예요!',once:true,listen:true,rule:false},tone:'normal',event:null,count:null,finalLeft:null,scores:[0,0],cueLeftMs:5000,praise:false,complete:false,result:''});
 d.update(snap(true));d.update(snap(false));assert.deepEqual(said,['청팀 무대예요!']);
 t=1000;d.update(snap(true));d.update(snap(false));assert.equal(said.length,2,'cut after one second');
 t=9000;d.update(snap(true));d.update(snap(false));assert.equal(said.length,2,'fully heard: not repeated');
});

// ── 결과 ──
test('the result is VOICE_LINES.result, then one natural sentence with the same meaning',()=>{
 const r=play(game('sig-boss-raid'),{patch:noSurprise}).said.slice(-2);
 assert.equal(r[0].text,VOICE_LINES.result);assert.equal(r[1].opts.after,true);
 const ended=(id:string,patch:Partial<FunState>,teams=2)=>{const g=game(id);return resultSayOf(g,{...start(g,teams),phase:'result',log:[{phase:'play',text:''}],endedBy:'time',...patch} as FunState);};
 assert.equal(ended('sig-signal-captain',{scores:[5,3]}),'오늘의 우승은… 청팀! 모두 애썼어요.');
 assert.equal(ended('sig-signal-captain',{scores:[4,4]}),'청팀, 홍팀! 함께 우승했어요!');
 assert.equal(ended('sig-signal-captain',{scores:[0,0]}),'모두 함께 끝까지 했어요!');
 assert.equal(ended('sig-signal-captain',{scores:[5,3],log:[]}),'오늘은 연습까지 했어요. 본게임은 다음에 해 봐요.','practice never names a winner');
 assert.equal(ended('sig-stage-show',{scores:[2,7]}),'응원을 제일 많이 받은 팀은… 홍팀! 큰 박수!');
 assert.equal(ended('sig-stage-show',{scores:[0,0]}),'모두 함께 끝까지 했어요!');
 const hp=bossesFor(2,game('sig-boss-raid').timing)[0].hp;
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
