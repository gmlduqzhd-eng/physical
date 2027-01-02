import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs';
import {createAnnouncer,DEFAULT_SPEECH_PREFS,EARCON_LEAD_MS,REMOTE_RETRY_MS,REMOTE_VOICE_WAIT_MS,SIGNAL_GAP_MS,speechText,type AnnouncerEnv,type SpeechUtteranceLike,type VoiceLike} from '../src/application/speechAnnouncer';
import {VOICE_LINES,VOICE_LINE_GROUPS,voiceLineId} from '../src/application/voiceLines';
import {parseFxPrefs} from '../src/application/fxPrefs';

const SUNHI:VoiceLike={lang:'ko-KR',name:'Microsoft SunHi Online (Natural) - Korean (Korea)',localService:false};
const HEAMI:VoiceLike={lang:'ko-KR',name:'Microsoft Heami - Korean (Korean)',localService:true};

/** 가짜 시계와 브라우저: 말은 startMs 뒤에 시작해 글자당 100ms로 읽고, 끊으면 'interrupted' 오류를 늦게 보낸다(Chrome·Edge와 같게). */
function world(env:Partial<AnnouncerEnv>={},opts:{startMs?:(u:SpeechUtteranceLike)=>number|null;voices?:VoiceLike[]}={}){
 let t=1_000_000,id=0;const timers=new Map<number,{at:number;fn:()=>void}>();
 const later=(fn:()=>void,ms:number)=>{timers.set(++id,{at:t+ms,fn});return id;};
 const clearLater=(n:unknown)=>{timers.delete(n as number);};
 const run=(ms:number)=>{const end=t+ms;for(;;){const due=[...timers].filter(([,x])=>x.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!due)break;timers.delete(due[0]);t=Math.max(t,due[1].at);due[1].fn();}t=end;};
 const spoken:{text:string;voice:string;at:number}[]=[];
 let now:{u:SpeechUtteranceLike;ids:number[]}|null=null;
 const synth={
  get speaking(){return !!now;},get pending(){return false;},getVoices:()=>opts.voices??[SUNHI,HEAMI],
  cancel(){const cut=now;if(!cut)return;now=null;cut.ids.forEach(clearLater);later(()=>(cut.u.onerror as ((e:{error:string})=>void)|undefined)?.({error:'interrupted'}),5);},
  speak(u:SpeechUtteranceLike){
   const wait=opts.startMs?opts.startMs(u):50,me:{u:SpeechUtteranceLike;ids:number[]}={u,ids:[]};now=me;
   if(wait===null)return;
   me.ids.push(later(()=>{spoken.push({text:u.text,voice:(u.voice as VoiceLike|undefined)?.name??'',at:t});(u.onstart as ()=>void)?.();me.ids.push(later(()=>{if(now===me)now=null;(u.onend as ()=>void)?.();},u.text.length*100));},wait));
  },
 };
 const a=createAnnouncer({synth,utterance:text=>({text,lang:'',rate:1,volume:1,pitch:1}),now:()=>t,later,clearLater,random:()=>0,...env});
 return {a,spoken,run,now:()=>t,texts:()=>spoken.map(s=>s.text)};
}

test('cutting a line off, pausing or leaving a screen never swaps the good voice for the stiff one', () => {
 const w=world();
 for(const line of ['앉아요','일어나요','손뼉을 쳐요','돌아요']){w.a.say(line);w.run(120);}
 w.a.setPaused(true);w.run(50);w.a.setPaused(false);
 w.a.say('다시 시작해요');w.run(3000);
 w.a.cancel();w.run(3000);
 w.a.say('팔을 올려요');w.run(3000);
 assert.ok(w.spoken.length>=6);
 assert.deepEqual([...new Set(w.spoken.map(s=>s.voice))],[SUNHI.name],'one voice from first to last');
});

test('when the online voice really cannot start, this line is read by the device voice and the online voice is tried again later', () => {
 let online=false;
 const w=world({},{startMs:u=>(u.voice as VoiceLike).localService===false&&!online?null:50});
 w.a.say('앉아요');w.run(REMOTE_VOICE_WAIT_MS+200);
 assert.deepEqual(w.spoken.map(s=>[s.text,s.voice]),[['앉아요',HEAMI.name]],'the line is not lost');
 w.run(2000);w.a.say('일어나요');w.run(2000);
 assert.equal(w.spoken.at(-1)?.voice,HEAMI.name,'no new wait right away');
 online=true;w.run(REMOTE_RETRY_MS[0]);
 w.a.say('손뼉을 쳐요');w.run(2000);
 assert.equal(w.spoken.at(-1)?.voice,SUNHI.name,'back to the natural voice');
});

test('speech waits until a whistle or fanfare has finished, and that line needs no chime', () => {
 let chimes=0,until=0;
 const w=world({signalLeft:()=>Math.max(0,until-w.now()),earcon:()=>{chimes++;}});
 until=w.now()+1150;const at=w.now();
 w.a.say('이제 본게임!');w.run(1150+SIGNAL_GAP_MS-1);
 assert.deepEqual(w.texts(),[],'silent while the whistle blows');
 assert.equal(w.a.busy(),true);
 w.run(3000);assert.deepEqual(w.texts(),['이제 본게임!']);assert.ok(w.spoken[0].at-at>=1150+SIGNAL_GAP_MS);
 assert.equal(chimes,0);
 w.run(13_000);w.a.say('모두 봐요');w.run(EARCON_LEAD_MS+100);assert.equal(chimes,1,'after a long quiet spell the chime comes first');
 w.run(6000);w.a.say('다시 봐요');w.run(500);assert.equal(chimes,1,'quiet time counts from the end of the last line and ordinary cues get no chime');
});

test('a repeating cue is read once, then only clapped; read-all and a new run read it again', () => {
 let claps=0;
 const w=world({cueSound:()=>{claps++;}});
 const cue=(text:string)=>{const said=w.a.say(text,{cue:true});w.run(4000);return said;};
 assert.deepEqual([cue('앉아요'),cue('일어나요'),cue('앉아요'),cue('일어나요')],[true,true,false,false]);
 assert.equal(claps,2);
 w.a.say('모두 봐요');w.run(3000);w.a.say('모두 봐요');w.run(3000);
 assert.deepEqual(w.texts(),['앉아요','일어나요','모두 봐요','모두 봐요'],'lines not marked as cues are always read');
 w.a.setPrefs({...DEFAULT_SPEECH_PREFS,talk:'all'});assert.equal(cue('앉아요'),true);
 w.a.setPrefs(DEFAULT_SPEECH_PREFS);assert.equal(cue('앉아요'),false);
 w.a.fresh();assert.equal(cue('앉아요'),true);
});

test('a cue the voice failed to say, or had not started yet, is not counted as heard', () => {
 // (1) 목소리가 오류를 내면 다음에 다시 읽는다.
 let fail=true,claps=0;const spoken:string[]=[];let t=0;const timers:{at:number;fn:()=>void}[]=[];
 const run=(ms:number)=>{const end=t+ms;for(;;){timers.sort((a,b)=>a.at-b.at);if(!timers.length||timers[0].at>end)break;const x=timers.shift()!;t=x.at;x.fn();}t=end;};
 const a=createAnnouncer({synth:{cancel(){},getVoices:()=>[HEAMI],speak(u:SpeechUtteranceLike){timers.push({at:t+100,fn:()=>{if(fail)(u.onerror as ((e:{error:string})=>void))({error:'synthesis-failed'});else{spoken.push(u.text);(u.onstart as ()=>void)();timers.push({at:t+500,fn:()=>(u.onend as ()=>void)()});}}});}},
  utterance:text=>({text,lang:'',rate:1,volume:1,pitch:1}),now:()=>t,later:(fn,ms)=>{const x={at:t+ms,fn};timers.push(x);return x;},clearLater:x=>{const i=timers.indexOf(x as never);if(i>=0)timers.splice(i,1);},cueSound:()=>{claps++;}});
 a.say('앉아요',{cue:true});run(4000);assert.deepEqual(spoken,[]);
 fail=false;assert.equal(a.say('앉아요',{cue:true}),true,'read again after a failure');run(4000);assert.deepEqual([spoken,claps],[['앉아요'],0]);
 assert.equal(a.say('앉아요',{cue:true}),false);assert.equal(claps,1,'really heard now');
 // (2) 온라인 목소리가 소리를 내기 전에 끊기면 시간이 흘렀어도 들은 것이 아니다.
 const w=world({cueSound:()=>true},{startMs:u=>u.text==='돌아요'?REMOTE_VOICE_WAIT_MS-100:50});
 w.a.say('돌아요',{cue:true});w.run(REMOTE_VOICE_WAIT_MS-300);w.a.setPaused(true);w.run(100);w.a.setPaused(false);
 assert.equal(w.a.say('돌아요',{cue:true}),true,'never sounded, so it is read');
});
test('a waiting line starts after the current one ends instead of cutting it', () => {
 const w=world();
 w.a.say('이제 본게임!',{priority:true});w.run(200);
 assert.equal(w.a.say('네 명 모여요!',{after:true}),true);
 w.run(200);assert.deepEqual(w.texts(),['이제 본게임!']);
 w.run(3000);assert.deepEqual(w.texts(),['이제 본게임!','네 명 모여요!']);
 const [first,second]=w.spoken;assert.ok(second.at-first.at>=first.text.length*100,'the first line was read to its end');
 w.a.say('하나 둘 셋 넷');w.run(100);w.a.say('기다리는 말',{after:true});w.a.cancel();w.run(3000);
 assert.ok(!w.texts().includes('기다리는 말'),'stop drops the waiting line');
 assert.equal(w.a.busy(),false);
});

test('a waiting line never erases a line that is still waiting for the whistle or the chime', () => {
 let until=0;
 const w=world({signalLeft:()=>Math.max(0,until-w.now()),earcon:()=>{}});
 until=w.now()+1150;
 w.a.say('이제 본게임!',{priority:true});w.a.say('네 명 모여요!',{after:true});w.run(6000);
 assert.deepEqual(w.texts(),['이제 본게임!','네 명 모여요!']);
 w.run(20_000);
 w.a.say('참 잘했어요!');w.a.say('무엇이 재미있었나요?',{after:true});w.run(6000);
 assert.deepEqual(w.texts().slice(2),['참 잘했어요!','무엇이 재미있었나요?']);
});

test('busy() lets go by itself on a device that never reports the end of a line', () => {
 let t=0;
 const a=createAnnouncer({synth:{speak(){},cancel(){},getVoices:()=>[HEAMI]},utterance:text=>({text,lang:'',rate:1,volume:1,pitch:1}),now:()=>t,later:()=>0,clearLater:()=>{}});
 a.say('앉아요');assert.equal(a.busy(),true);t=4000;assert.equal(a.busy(),false);
});

test('a teacher recording replaces the whole line, even where the device has no Korean voice', () => {
 const played:string[]=[];let end:()=>void=()=>{};let stopped=0;const ducks:boolean[]=[];
 const recorded=(text:string)=>voiceLineId(text)==='go'?{play:(_v:number,onEnd:()=>void)=>{played.push(text);end=onEnd;return ()=>{stopped++;};}}:null;
 const w=world({recorded,onSpeaking:s=>ducks.push(s)},{voices:[{lang:'en-US',name:'Samantha'}]});
 assert.equal(w.a.say(VOICE_LINES.go),true);assert.deepEqual(played,['시작!']);
 assert.equal(w.a.busy(),true);end();assert.equal(w.a.busy(),false);assert.deepEqual(ducks,[true,false]);
 assert.equal(w.a.say('시작! 네 명 모여요!'),false,'no splicing: a longer line is not half recording, half synthetic');
 w.run(5000);w.a.say(VOICE_LINES.go);w.a.setPaused(true);assert.equal(stopped,1,'pause stops the recording');
});

test('symbols and quotes are read the way people say them', () => {
 assert.equal(speechText('“출동”이 붙은 말만 따라 해요'),'출동이 붙은 말만 따라 해요');
 assert.equal(speechText('팔 벌려 높이 뛰기 5번!'),'팔 벌려 높이 뛰기, 다섯 번!');
 assert.equal(speechText('평지: 큰 걸음'),'평지, 큰 걸음');
 assert.equal(speechText('작은 걸음 + 팔 펴기'),'작은 걸음, 팔 펴기');
 assert.equal(speechText('3 + 2는?'),'3 더하기 2는?');
 assert.equal(speechText('함께 해요! (2칸)'),'함께 해요! 두 칸');
 assert.equal(speechText('화면이 조종자(반 전체).'),'화면이 조종자, 반 전체.');
 assert.equal(speechText('10:30에 모여요'),'10:30에 모여요');
});

test('the lines a teacher can record are exactly the shared lines, each shown once', () => {
 const ids=VOICE_LINE_GROUPS.flatMap(g=>g.ids);
 assert.deepEqual([...ids].sort(),Object.keys(VOICE_LINES).sort());assert.equal(new Set(ids).size,ids.length);
 for(const id of ids){assert.equal(voiceLineId(speechText(VOICE_LINES[id])),id,VOICE_LINES[id]);}
});

type Started={name:string;at:number;rate:number};
/** 녹음 재생을 적어 두는 가짜 오디오. */
async function audio(){
 const started:Started[]=[];const param=()=>({value:1,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
 const node=(x:object={})=>({connect(){},disconnect(){},...x});
 const ctx={state:'running',currentTime:10,sampleRate:8000,destination:{},resume:()=>Promise.resolve(),createGain:()=>node({gain:param()}),createOscillator:()=>node({frequency:param(),start(){},stop(){}}),
  createBuffer:(_c:number,n:number)=>({getChannelData:()=>new Float32Array(n)}),createBiquadFilter:()=>node({frequency:param(),Q:param()}),createConvolver:()=>node(),
  createDynamicsCompressor:()=>node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}),
  createBufferSource(){const s=node({playbackRate:param(),buffer:null as {name?:string}|null,start(at:number){if(s.buffer?.name)started.push({name:s.buffer.name,at,rate:s.playbackRate.value});},stop(){}}) as ReturnType<typeof node>&{buffer:{name?:string}|null;playbackRate:{value:number};start(at:number):void};return s;}};
 (globalThis as {window?:unknown}).window={AudioContext:function(){return ctx;}};
 const fx=await import(`../src/application/soundEffects.ts?${Math.random()}`) as typeof import('../src/application/soundEffects');
 const files=new Set(readdirSync(new URL('../src/assets/sfx/',import.meta.url)).map(f=>f.replace('.mp3','')));
 const missing=new Set<string>();
 fx.setSoundClips(name=>{if(!files.has(name)){missing.add(name);return null;}return {name} as unknown as AudioBuffer;});
 return {fx,ctx,started,missing,files};
}

test('every effect uses a recording that exists, start and stop differ, and takes alternate', async () => {
 const {fx,started,missing}=await audio();
 const names=(fn:()=>void)=>{const from=started.length;fn();return started.slice(from).map(s=>s.name);};
 assert.deepEqual(names(fx.sfxGo),['go-1']);assert.deepEqual(names(fx.sfxStop),['stop-1']);
 assert.ok(fx.msUntilSignalEnds()>900,'speech is held back while the long whistle blows');
 const surprises=(['golden','reverse','freeze','speed'] as const).map(k=>names(()=>fx.sfxSurprise(k)).join());
 assert.equal(new Set(surprises).size,4,'four surprises, four sounds');
 for(const fn of [fx.sfxTap,fx.sfxClick,fx.sfxSuccess,fx.sfxFail,fx.sfxCountdown,fx.sfxPop,fx.sfxCoin,fx.sfxGather,fx.sfxCheer,fx.sfxFanfare,()=>fx.sfxTimerTick(3),()=>fx.sfxBeat(true),()=>fx.sfxBeat()])assert.ok(names(fn).length>0,String(fn));
 let last='';for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,75));const [take]=names(fx.sfxChange);assert.notEqual(take,last,'never the same clap twice in a row');last=take;}
 assert.deepEqual([...missing],[]);
});

test('effects can be turned off, and in-game music plays recordings, holds and stops', async () => {
 const {fx,ctx,started,missing}=await audio();
 fx.setFxPrefs({on:false,level:'normal'});
 for(const fn of [fx.sfxGo,fx.sfxSuccess,fx.sfxTap,fx.sfxChange,()=>fx.sfxBeat(true),()=>fx.sfxSoundColor('drum')])fn();
 assert.equal(started.length,0,'off means off');
 const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 fx.startBgm(0.175);
 for(let i=0;i<8;i++){await wait(105);ctx.currentTime+=2.5;}
 assert.ok(started.length>20,`music plays (${started.length})`);
 const beats=[...new Set(started.map(s=>s.at))].sort((a,b)=>a-b);assert.ok(beats.every(at=>at>=10));
 fx.holdBgm('freeze',true);await wait(110);const held=started.length;ctx.currentTime+=2;await wait(210);
 assert.equal(started.length,held,'silent while held');
 fx.holdBgm('freeze',false);ctx.currentTime+=1;await wait(210);assert.ok(started.length>held,'comes back');
 fx.stopBgm();const stopped=started.length;ctx.currentTime+=2;await wait(210);assert.equal(started.length,stopped);
 assert.deepEqual([...missing],[]);
});

test('sound files stay small, are saved for offline use, and every one has a licence entry', () => {
 const dir=new URL('../src/assets/sfx/',import.meta.url),files=readdirSync(dir).filter(f=>f.endsWith('.mp3'));
 const total=files.reduce((sum,f)=>sum+statSync(new URL(f,dir)).size,0);assert.ok(total<320_000,`${total} bytes`);
 const vite=readFileSync(new URL('../vite.config.ts',import.meta.url),'utf8');
 assert.match(vite,/SOUND_ASSET = \/\^assets\\\/sfx-/);assert.match(vite,/sounds\.forEach\(name => files\.add\(name\)\)/);
 const ledger=new URL('../docs/licenses/SOUNDS.md',import.meta.url);assert.ok(existsSync(ledger));
 const text=readFileSync(ledger,'utf8');for(const f of files)assert.ok(text.includes(`\`${f}\``),`${f} is in the ledger`);
});

test('gathering is the jing, celebration is the kkwaenggwari with applause, and neither sound means anything else', async () => {
 const {fx,started,missing}=await audio();
 const play=(fn:()=>void)=>{const from=started.length;fn();return started.slice(from);};
 assert.deepEqual(play(fx.sfxGather).map(s=>s.name),['gather-1']);
 const cheer=play(fx.sfxCheer),hits=cheer.filter(s=>s.name==='kkwaenggwari-1');
 assert.equal(hits.length,3);assert.deepEqual(cheer.filter(s=>s.name!=='kkwaenggwari-1').map(s=>s.name),['cheer-1']);
 assert.equal(new Set(hits.map(h=>h.rate)).size,3,'no two strokes are the same');
 const last=Math.max(...hits.map(h=>h.at))-Math.min(...hits.map(h=>h.at));
 assert.ok(last>0&&(last+0.3)*1000<fx.msUntilSignalEnds(),'speech waits until the last stroke has rung');
 const others=[fx.sfxTap,fx.sfxClick,fx.sfxSuccess,fx.sfxFail,fx.sfxCountdown,fx.sfxPop,fx.sfxCoin,fx.sfxGo,fx.sfxStop,fx.sfxChange,fx.sfxFanfare,()=>fx.sfxTimerTick(3),()=>fx.sfxBeat(true),...(['golden','reverse','freeze','speed'] as const).map(k=>()=>fx.sfxSurprise(k))];
 for(const fn of others)for(const s of play(fn))assert.ok(!/^(gather|kkwaenggwari)/.test(s.name),`${fn} plays ${s.name}`);
 assert.deepEqual([...missing],[]);
});

test('sounds that must be credited are credited in the app and in the ledger', () => {
 const read=(p:string)=>readFileSync(new URL(p,import.meta.url),'utf8');
 const ledger=read('../docs/licenses/SOUNDS.md'),page=read('../src/presentation/SoundCheckPage.tsx'),tool=read('sound/build_clips.py');
 const section=ledger.split(/^## /m).find(s=>s.includes('국립국악원 ('))??'';
 const files=[...section.matchAll(/`([\w-]+)\.mp3`/g)].map(m=>m[1]);
 assert.deepEqual(files.sort(),['gather-1','kkwaenggwari-1']);
 assert.match(section,/공공누리 제1유형\(출처표시\)/);
 assert.match(section,/^- 출처: 국립국악원, .*https:\/\/www\.gugak\.go\.kr\)/m);
 for(const f of readdirSync(new URL('../src/assets/sfx/',import.meta.url)))assert.equal(ledger.split(`| \`${f}\` |`).length,2,`${f} has one source`);
 for(const file of files)assert.match(tool.split('GUGAK = {')[1].split('\n}')[0],new RegExp(`'${file}'`),`${file} can be rebuilt`);
 // 화면의 출처: 기관 이름, 이용 조건, 누리집 주소(누르면 열리는 링크)
 const credit=page.slice(page.indexOf('titleId="sound-check-credit"'));
 assert.match(credit,/국립국악원이 공공누리 제1유형\(출처표시\)/);assert.match(credit,/href=\{GUGAK_SOUNDS_URL\}/);assert.match(credit,/www\.gugak\.go\.kr/);
 assert.match(page,/GUGAK_SOUNDS_URL='https:\/\/www\.gugak\.go\.kr\//);
});

test('effect settings survive broken storage', () => {
 assert.deepEqual(parseFxPrefs(null),{on:true,level:'normal'});assert.deepEqual(parseFxPrefs('{bad'),{on:true,level:'normal'});
 assert.deepEqual(parseFxPrefs('{"on":false,"level":"soft"}'),{on:false,level:'soft'});
});

test('a repeated cue counts as heard only after it was really read', () => {
 const claps:number[]=[];const w=world({cueSound:()=>{claps.push(1);}});
 const cue='방패 자세로 버텨요!';
 w.a.say(cue,{cue:true});w.run(400);w.a.setPaused(true);w.run(2000);w.a.setPaused(false);
 w.a.say(cue,{cue:true});w.run(6000);
 assert.deepEqual(w.texts(),[cue,cue]);assert.equal(claps.length,0);
 w.a.say(cue,{cue:true});assert.equal(claps.length,1);
});

test('with effects off the clap cannot be heard, so a repeated cue is read again', () => {
 const w=world({cueSound:()=>false});
 for(let i=0;i<3;i++){w.a.say('팔 위로!',{cue:true});w.run(6000);}
 assert.equal(w.texts().length,3);
});

test('a stale queued signal is replaced by the newer one, never read late', () => {
 const w=world();
 w.a.say('빨리빨리! 더 빠르게 움직여요!',{priority:true});w.a.say('빨강!',{after:true});w.run(1000);
 w.a.say('초록!');w.run(8000);
 assert.deepEqual(w.texts(),['빨리빨리! 더 빠르게 움직여요!','초록!']);
});

test('a priority line waiting behind a long fanfare is protected until it has started', () => {
 let until=0;const w=world({signalLeft:()=>Math.max(0,until-w.now())});until=w.now()+1500;
 w.a.say('우승은 청팀!',{priority:true});w.run(1300);
 assert.equal(w.a.say('팔 위로!'),false);w.run(5000);
 assert.deepEqual(w.texts(),['우승은 청팀!']);
});

test('station numbers stay labels and counts with 까지 become words', () => {
 assert.equal(speechText('1번 자리예요. 풍선을 띄워요!'),'1번 자리예요. 풍선을 띄워요!');
 assert.equal(speechText('정답은, 3번까지!'),'정답은, 세 번까지!');
 assert.equal(speechText('1번부터 3번까지 와요.'),'1번부터 3번까지 와요.');
});

test('a cue read after a whistle or by the fallback voice also counts as heard', () => {
 let until=0;const claps:number[]=[];const w=world({signalLeft:()=>Math.max(0,until-w.now()),cueSound:()=>{claps.push(1);}});until=w.now()+550;
 w.a.say('팔 위로!',{cue:true});w.run(9000);w.a.say('팔 위로!',{cue:true});
 assert.deepEqual(w.texts(),['팔 위로!']);assert.equal(claps.length,1);
});
