import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderHtml,textOf} from './render-for-test';
import {VOICE_LINES,type VoiceLineId} from '../src/application/voiceLines';
import type {VoiceClip} from '../src/application/teacherVoice';
import {CLIP_RATE,encodeWav,MAX_CLIP_BYTES,MAX_FILE_BYTES,micProblem,pickMime,PROBLEM_TEXT,readVoiceFile,resample,trimAndLevel,VOICE_TARGET,VoiceError,voiceFileText,voiceProblem} from '../src/application/teacherVoiceClip';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const why=(fn:()=>unknown)=>{try{fn();}catch(e){return voiceProblem(e);}return 'ok';};

/* ── 가짜 브라우저: 저장소·IndexedDB·소리 풀기 ── */
const store=new Map<string,string>();
const storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);},key:(i:number)=>[...store.keys()][i]??null,get length(){return store.size;}};
const rows=new Map<string,VoiceClip>();
let opens=0,failPut:string|null=null;
type Req={result?:unknown;onsuccess?:()=>void;onerror?:()=>void;onupgradeneeded?:()=>void};
const fakeDb={close(){},objectStoreNames:{contains:()=>true},transaction(){
 const before=new Map(rows),tx:{objectStore:()=>unknown;oncomplete?:()=>void;onabort?:()=>void;error:unknown}={objectStore:()=>os,error:null};
 const os={getAll:()=>({result:[...rows.values()]}),delete:(id:string)=>{rows.delete(id);},clear:()=>{rows.clear();},put:(row:VoiceClip)=>{if(row.id===failPut)tx.error=Object.assign(new Error('full'),{name:'QuotaExceededError'});rows.set(row.id,row);}};
 setTimeout(()=>{if(tx.error){rows.clear();before.forEach((v,k)=>rows.set(k,v));tx.onabort?.();}else tx.oncomplete?.();},0);
 return tx;
}};
class OfflineAudioContext{decodeAudioData(bytes:ArrayBuffer,ok:(b:unknown)=>void,fail:()=>void){
 const v=new DataView(bytes);if(bytes.byteLength<44||v.getUint32(0)!==0x52494646){fail();return;}
 const data=Float32Array.from(new Int16Array(bytes,44),x=>x/32767);ok({length:data.length,duration:data.length/CLIP_RATE,sampleRate:CLIP_RATE,numberOfChannels:1,getChannelData:()=>data});
}}
const events=new EventTarget();
const win=Object.assign(globalThis as Record<string,unknown>,{localStorage:storage,sessionStorage:{...storage,getItem:()=>null,setItem(){},removeItem(){},key:()=>null,length:0},OfflineAudioContext,
 addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),
 indexedDB:{open(){opens++;const r:Req={result:fakeDb};setTimeout(()=>r.onsuccess?.(),0);return r;}}});
win.window=globalThis;

/** 말처럼 커졌다 작아지는 소리(앞뒤는 조용함). */
function speechLike(rate:number,{lead=0.8,talk=0.5,tail=1,level=0.1,noise=0.0005}={}){
 const x=new Float32Array(Math.round(rate*(lead+talk+tail)));
 for(let i=0;i<x.length;i++){
  const t=i/rate-lead;
  x[i]=noise*Math.sin(i*12.9898)+(t>=0&&t<talk?level*Math.sin(2*Math.PI*220*t)*(0.55+0.45*Math.sin(2*Math.PI*6*t)):0);
 }
 return x;
}
const clip=(id:VoiceLineId,seconds=0.4,level=0.2):VoiceClip=>({id,text:VOICE_LINES[id],wav:encodeWav(Float32Array.from({length:Math.round(CLIP_RATE*seconds)},(_,i)=>level*Math.sin(i/10)))});
const loudest=(x:Float32Array,rate:number)=>{const n=Math.round(rate*0.05);let best=0;for(let i=0;i+n<=x.length;i+=n>>2){let s=0;for(let j=i;j<i+n;j++)s+=x[j]**2;best=Math.max(best,Math.sqrt(s/n));}return best;};

test('a take is cut to the spoken part and quiet and loud takes end up equally loud', () => {
 const rate=44100,out=[0.03,0.1,0.8].map(level=>trimAndLevel(speechLike(rate,{level}),rate));
 for(const x of out){
  assert.ok(x.length/rate>0.45&&x.length/rate<0.75,`kept ${(x.length/rate).toFixed(2)}s of a 2.3s take with 0.5s speech`);
  assert.ok(Math.abs(20*Math.log10(loudest(x,rate)/VOICE_TARGET))<1.5,'levelled');
  assert.ok(x.every(v=>Math.abs(v)<=0.96),'never clips');
  assert.ok(Math.abs(x[0])<0.001&&Math.abs(x[x.length-1])<0.001,'no click at the edges');
 }
});

test('a button click before the words does not count as speech', () => {
 const rate=24000,x=speechLike(rate,{lead:1});
 for(let i=0;i<rate*0.02;i++)x[Math.round(rate*0.1)+i]=0.3*Math.sin(i);
 assert.ok(trimAndLevel(x,rate).length/rate<0.8);
});

test('empty, too quiet, steady noise and too short takes are refused with a kind reason', () => {
 const rate=24000;
 assert.equal(why(()=>trimAndLevel(new Float32Array(0),rate)),'quiet');
 assert.equal(why(()=>trimAndLevel(new Float32Array(rate*2),rate)),'quiet');
 assert.equal(why(()=>trimAndLevel(speechLike(rate,{level:0.004,noise:0.0002}),rate)),'quiet');
 assert.equal(why(()=>trimAndLevel(Float32Array.from({length:rate*2},(_,i)=>0.1*Math.sin(i/8)),rate)),'quiet');
 assert.equal(why(()=>trimAndLevel(speechLike(rate,{talk:0.07}),rate)),'short');
 // 쉬지 않고 5초 내내 말해도 잘리지 않는다.
 assert.ok(trimAndLevel(speechLike(rate,{lead:0,talk:5,tail:0}),rate).length/rate>4.5);
 for(const text of Object.values(PROBLEM_TEXT))assert.match(text,/요\.$/);
});

test('resampling keeps length and pitch and removes what 24 kHz cannot carry', () => {
 const tone=(hz:number)=>resample(Float32Array.from({length:44100},(_,i)=>0.5*Math.sin(2*Math.PI*hz*i/44100)),44100);
 const low=tone(440);
 assert.equal(low.length,24000);
 let crossings=0;for(let i=1;i<low.length;i++)if(low[i-1]<0&&low[i]>=0)crossings++;
 assert.ok(Math.abs(crossings-440)<=1);
 assert.ok(loudest(tone(16000).slice(1000,23000),24000)<0.01);
});

test('microphone and storage errors become plain reasons', () => {
 assert.equal(micProblem({name:'NotAllowedError'}),'denied');
 assert.equal(micProblem({name:'NotFoundError'}),'no-mic');
 assert.equal(micProblem({name:'NotReadableError'}),'busy');
 assert.equal(voiceProblem(Object.assign(new Error(),{name:'QuotaExceededError'})),'full');
 assert.equal(voiceProblem(new Error('InvalidStateError')),'storage');
 assert.equal(voiceProblem(new VoiceError('quiet')),'quiet');
 // 사파리(webm을 틀 수 없음)에서는 mp4로, 아무것도 못 고르면 브라우저에 맡긴다.
 assert.equal(pickMime(()=>true,()=>true),'audio/webm;codecs=opus');
 assert.equal(pickMime(()=>true,m=>m.includes('mp4')),'audio/mp4');
 assert.equal(pickMime(()=>false,()=>true),'');
});

test('voice file: round trip, and anything odd is refused as a whole', () => {
 const clips=[clip('go'),clip('ten',1.2)],text=voiceFileText(clips);
 const back=readVoiceFile(text);
 assert.equal(back.skipped,0);assert.deepEqual(back.clips.map(c=>c.id),['go','ten']);
 assert.deepEqual(new Uint8Array(back.clips[1].wav),new Uint8Array(clips[1].wav));
 const file=JSON.parse(text) as {kind:string;version:number;clips:{id:string;text:string;wav:string}[]};
 const change=(fn:(f:typeof file)=>void)=>{const f=structuredClone(file);fn(f);return why(()=>readVoiceFile(JSON.stringify(f)));};
 assert.equal(why(()=>readVoiceFile('아무 글')),'file-foreign');
 assert.equal(change(f=>{f.kind='physical-class-backup';}),'file-foreign');
 assert.equal(change(f=>{f.version=2;}),'file-new');
 assert.equal(change(f=>{f.clips[1].id='go';f.clips[1].text=VOICE_LINES.go;}),'file-broken');
 assert.equal(change(f=>{f.clips[1].wav='@@@';}),'file-broken');
 assert.equal(change(f=>{f.clips[1].wav=btoa('<html>not a sound, but long enough to look at</html>');}),'file-broken');
 assert.equal(change(f=>{f.clips[1].wav=f.clips[1].wav.slice(0,400);}),'file-broken','a cut-off sound does not match its header');
 assert.equal(change(f=>{f.clips[0].wav=btoa('x'.repeat(MAX_CLIP_BYTES+2));}),'file-broken');
 assert.equal(why(()=>readVoiceFile('x'.repeat(MAX_FILE_BYTES+1))),'file-big');
 assert.equal(change(f=>{f.clips=[];}),'file-empty');
 // 모르는 말과 글이 바뀐 말은 넣지 않고 몇 개인지 알린다.
 const mixed=structuredClone(file);mixed.clips[0].id='toString';mixed.clips.push({...mixed.clips[1],id:'stop',text:'멈춰!'});
 const some=readVoiceFile(JSON.stringify(mixed));
 assert.deepEqual([some.clips.map(c=>c.id),some.skipped],[['ten'],2]);
 // 모든 말을 가장 길게 녹음해도 파일 한도 안이다.
 const long=(Object.keys(VOICE_LINES) as VoiceLineId[]).map(id=>({id,text:VOICE_LINES[id],wav:encodeWav(new Float32Array((MAX_CLIP_BYTES-44)/2))}));
 assert.equal(readVoiceFile(voiceFileText(long)).clips.length,long.length);
});

test('recordings never leave the device: no network, account or backup code touches them', () => {
 for(const file of ['src/application/teacherVoice.ts','src/application/teacherVoiceClip.ts','src/presentation/components/TeacherVoiceRecorder.tsx'])
  assert.doesNotMatch(read(file),/fetch\(|supabase|sendBeacon|XMLHttpRequest|WebSocket/i,file);
 for(const file of ['src/application/cloudAutoSync.ts','src/application/classBackupStore.ts','src/application/classBackupExtras.ts'])
  assert.doesNotMatch(read(file),/teacher.?voice/i,file);
});

test('sound page: every meaning is listed with its use, the recorder shows each line, and no old/new comparison is left', async () => {
 const {SoundCheckPage}=await import('../src/presentation/SoundCheckPage');
 const html=await renderHtml(React.createElement(SoundCheckPage)),text=textOf(html);
 for(const word of ['준비','시작','끝','동작 바꾸기','점수','성공','아쉬워요','결과 발표','축하','모이기','황금 신호','거꾸로','얼음','빨리빨리','마지막 초읽기'])assert.ok(text.includes(word),word);
 assert.equal([...html.matchAll(/data-sound="/g)].length,15);
 assert.match(text,/짧으면 시작, 길면 끝/);assert.match(text,/엣지 브라우저에서 들어 보세요/);
 assert.doesNotMatch(text,/예전 소리|새 소리/);
 assert.equal([...html.matchAll(/data-voice-line="/g)].length,Object.keys(VOICE_LINES).length);
 for(const line of Object.values(VOICE_LINES))assert.ok(html.includes(`aria-label="녹음: ${line}"`),line);
 assert.match(text,new RegExp(`${Object.keys(VOICE_LINES).length}개 중 0개 녹음`));
 assert.match(text,/이 기기에만 저장돼요\. 인터넷으로 보내지 않아요\./);
 assert.match(text,/선생님 목소리만 녹음해 주세요\. 학생 목소리는 녹음하지 않아요\./);
 assert.match(text,/기기 정보 지우기를 하면 함께 지워져요\./);
 assert.match(text,/효과음 보통/);assert.match(text,/신호 모두 읽기/);
 assert.doesNotMatch(read('src/presentation/SoundCheckPage.tsx'),/soundEffectsLegacy/);
});

test('store: nothing is read when nothing was recorded; recordings replace only the whole line, survive failure, and go with the device info', async () => {
 const v=await import('../src/application/teacherVoice');
 const {tvAnnouncer}=await import('../src/application/useTvVoice');
 v.startTeacherVoice();await new Promise(r=>setTimeout(r,900));
 assert.equal(opens,0,'no database is opened at start without the flag');

 await v.openTeacherVoice();
 assert.equal(v.getTeacherVoice().storage,'ready');
 assert.deepEqual(await v.saveClips([clip('go'),clip('stop')]),[]);
 assert.deepEqual([...v.getTeacherVoice().ids],['go','stop']);
 const flag=()=>v.parseVoiceFlag(store.get(v.TEACHER_VOICE_FLAG));
 assert.equal(flag()?.count,2);
 assert.doesNotMatch(store.get(v.TEACHER_VOICE_FLAG)!,/RIFF|UklG/,'only a small mark is kept outside the database');

 // 음성 안내기: 이 기기에 목소리가 없어도 녹음한 말은 낸다. 말의 일부만 같으면 쓰지 않는다.
 await new Promise(r=>setTimeout(r,20));
 const played:unknown[]=[];
 const node=()=>({connect(){},disconnect(){},gain:{value:0,setTargetAtTime(){}}});
 win.AudioContext=class{state='running';currentTime=0;destination={};createGain=node;createBufferSource(){return {...node(),start(){played.push(1);},stop(){}};}};
 assert.equal(tvAnnouncer().say(VOICE_LINES.go,{force:true,noEarcon:true}),true);
 assert.equal(played.length,1);
 assert.equal(tvAnnouncer().say('시작! 두 팔을 들어요.',{force:true,noEarcon:true}),false);
 v.setTeacherVoiceOn(false);assert.equal(flag()?.on,false);await new Promise(r=>setTimeout(r,20));
 assert.equal(tvAnnouncer().say(VOICE_LINES.stop,{force:true,noEarcon:true}),false,'the switch turns the recordings off');
 v.setTeacherVoiceOn(true);tvAnnouncer().cancel();

 // 가져오기가 중간에 실패하면 원래 녹음이 그대로다.
 const old=rows.get('go')!.wav;
 failPut='ten';
 await assert.rejects(v.saveClips([clip('go',1),clip('ten')]),e=>voiceProblem(e)==='full');
 failPut=null;
 assert.equal(rows.get('go')!.wav,old);assert.deepEqual([...v.getTeacherVoice().ids],['go','stop']);
 await assert.rejects(v.saveClips([{...clip('go'),wav:new ArrayBuffer(60)}]),e=>voiceProblem(e)==='decode');
 assert.equal(rows.get('go')!.wav,old);

 // 다시 녹음하거나 지우면 예전 녹음을 돌려주어 되돌릴 수 있다.
 const before=await v.saveClips([clip('go',1)]);assert.equal(before[0].wav,old);
 const gone=await v.removeClips(['go']);assert.deepEqual(gone.map(c=>c.id),['go']);assert.equal(rows.has('go'),false);
 await v.saveClips(gone);assert.ok(v.teacherVoiceBuffer('go'));

 // 기기 정보 지우기: 저장하는 도중이어도 아무것도 남지 않는다.
 const saving=v.saveClips([clip('ten')]);
 store.clear();events.dispatchEvent(new Event('physical-device-cleared'));
 assert.equal(v.getTeacherVoice().ids.size,0,'sounds are dropped at once');
 await saving;await v.openTeacherVoice();await v.removeClips(['one']);
 assert.equal(rows.size,0);assert.equal(store.has(v.TEACHER_VOICE_FLAG),false);assert.equal(v.getTeacherVoice().ids.size,0);

 // 다른 탭에서 녹음을 넣으면 이 탭도 다시 읽는다.
 rows.set('rest',clip('rest'));store.set(v.TEACHER_VOICE_FLAG,JSON.stringify({on:true,count:1,rev:'other-tab'}));
 events.dispatchEvent(Object.assign(new Event('storage'),{key:v.TEACHER_VOICE_FLAG}));
 await v.removeClips(['one']);
 assert.deepEqual([...v.getTeacherVoice().ids],['rest']);
});
