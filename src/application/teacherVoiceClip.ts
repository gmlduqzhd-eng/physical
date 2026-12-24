/**
 * '우리 선생님 목소리' 녹음 화면에서만 쓰는 것: 마이크로 녹음하기, 앞뒤 조용한 곳 자르기와 크기 맞추기, 파일로 옮기기.
 * 녹음은 16비트 한 채널 24kHz WAV로 둔다. 크롬의 webm은 사파리에서 못 풀 수 있지만 WAV는 어디서나 풀린다(휴대폰 → 교실 컴퓨터).
 */
import {isRecord} from './browserStorage';
import {decodeSound} from './soundEffects';
import type {VoiceClip} from './teacherVoice';
import {VOICE_LINES,voiceLineKey,type VoiceLineId} from './voiceLines';

export type VoiceProblem='insecure'|'unsupported'|'no-mic'|'denied'|'busy'|'quiet'|'short'|'decode'|'full'|'storage'|'file-foreign'|'file-new'|'file-big'|'file-broken'|'file-empty';
export const PROBLEM_TEXT:Readonly<Record<VoiceProblem,string>>={
 insecure:'이 주소에서는 마이크를 쓸 수 없어요. 주소가 https로 시작하는지 확인해 주세요.',
 unsupported:'이 브라우저에서는 녹음할 수 없어요. 크롬·엣지·사파리를 새 버전으로 바꾸고 다시 열어 주세요.',
 'no-mic':'마이크를 찾지 못했어요. 마이크를 연결하거나, 휴대폰에서 녹음해 파일로 옮겨 주세요.',
 denied:'마이크를 쓰지 못하게 되어 있어요. 주소 옆의 설정에서 마이크를 허용한 뒤 다시 눌러 주세요.',
 busy:'마이크를 켜지 못했어요. 마이크를 쓰는 다른 앱이나 창을 닫고 다시 눌러 주세요.',
 quiet:'말소리가 잘 들리지 않았어요. 마이크에 한 뼘쯤 다가가서 다시 말해 주세요.',
 short:'너무 짧게 녹음됐어요. 말을 끝까지 한 다음 멈추기를 눌러 주세요.',
 decode:'녹음한 소리를 읽지 못했어요. 한 번 더 녹음해 주세요.',
 full:'이 기기에 남은 자리가 모자라 저장하지 못했어요. 쓰지 않는 파일을 지운 뒤 다시 해 주세요.',
 storage:'이 창에서는 녹음을 저장할 수 없어요. 비밀 창이라면 보통 창에서 열어 주세요.',
 'file-foreign':'목소리 파일이 아니에요. ‘파일로 저장’으로 만든 파일을 골라 주세요.',
 'file-new':'더 새로운 앱에서 만든 파일이에요. 이 화면을 새로고침한 뒤 다시 해 주세요.',
 'file-big':'파일이 너무 커요. ‘파일로 저장’으로 만든 파일이 맞는지 확인해 주세요.',
 'file-broken':'파일이 깨져 있어요. 파일로 다시 저장해서 가져와 주세요.',
 'file-empty':'이 파일에는 지금 쓸 수 있는 녹음이 없어요.',
};
export class VoiceError extends Error{
 readonly problem:VoiceProblem;
 constructor(problem:VoiceProblem){super(PROBLEM_TEXT[problem]);this.name='VoiceError';this.problem=problem;}
}
/** 어떤 오류든 화면에 보일 까닭으로 바꾼다(모르는 오류는 저장 문제로 본다: 마이크 오류는 녹음 쪽에서 이미 가려 냈다). */
export function voiceProblem(error:unknown):VoiceProblem{
 if(error instanceof VoiceError)return error.problem;
 const name=isRecord(error)||error instanceof Error?String((error as {name?:unknown}).name):'';
 return name==='QuotaExceededError'?'full':name==='DecodeError'?'decode':'storage';
}
/** getUserMedia가 준 오류 → 까닭. */
export function micProblem(error:unknown):VoiceProblem{
 const name=String((error as {name?:unknown}|null)?.name);
 if(name==='NotFoundError'||name==='OverconstrainedError'||name==='DevicesNotFoundError')return 'no-mic';
 return name==='NotAllowedError'||name==='SecurityError'||name==='PermissionDeniedError'?'denied':'busy';
}

/* ── 녹음 ── */
export const MAX_TAKE_MS=5000;
const MIMES=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'];
/** 녹음은 됐는데 풀지 못한 형식. 다음 녹음에서는 쓰지 않는다. */
const badMimes=new Set<string>();
/** 녹음도 되고 이 브라우저가 스스로 틀 수도 있는 형식. 못 고르면 브라우저에 맡긴다(''). */
export const pickMime=(records:(mime:string)=>boolean,plays:(mime:string)=>boolean)=>MIMES.find(m=>!badMimes.has(m)&&records(m)&&plays(m))??'';

export interface Take {/** 여기까지 녹음한다. */ stop:()=>void;/** 녹음한 소리(풀어 둔 것). */ done:Promise<AudioBuffer>}
/** 마이크를 켜고 녹음을 시작한다. 5초가 지나면 저절로 멈춘다. signal로 그만두면 소리는 버린다. 어떻게 끝나든 마이크를 끈다. */
export async function startTake(signal:AbortSignal,maxMs=MAX_TAKE_MS):Promise<Take>{
 if(!window.isSecureContext)throw new VoiceError('insecure');
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw new VoiceError('unsupported');
 const release=()=>stream.getTracks().forEach(track=>track.stop());
 const stream=await new Promise<MediaStream>((ok,fail)=>{
  // 허용 창에 답하기 전에 그만둘 수 있다. 뒤늦게 허용해도 마이크는 바로 끈다.
  signal.addEventListener('abort',()=>fail(signal.reason),{once:true});
  navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
   .then(got=>{if(signal.aborted)got.getTracks().forEach(track=>track.stop());else ok(got);},error=>fail(new VoiceError(micProblem(error))));
 });
 try{
  const player=document.createElement('audio');
  const mime=pickMime(m=>MediaRecorder.isTypeSupported?.(m)??false,m=>player.canPlayType(m)!=='');
  const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined),parts:Blob[]=[];
  let timer:ReturnType<typeof setTimeout>|undefined,guard:ReturnType<typeof setTimeout>|undefined;
  const stop=()=>{if(recorder.state!=='inactive')recorder.stop();};
  const recorded=new Promise<Blob>((ok,fail)=>{
   recorder.ondataavailable=event=>{if(event.data.size)parts.push(event.data);};
   recorder.onstop=()=>ok(new Blob(parts,{type:recorder.mimeType||mime}));
   recorder.onerror=()=>fail(new VoiceError('busy'));
   signal.addEventListener('abort',()=>{fail(signal.reason);try{stop();}catch{/* 이미 멈췄다 */}release();},{once:true});
   timer=setTimeout(()=>{stop();guard=setTimeout(()=>fail(new VoiceError('decode')),3000);},maxMs);
  }).finally(()=>{clearTimeout(timer);clearTimeout(guard);release();});
  const done=recorded.then(async blob=>{
   if(!blob.size)throw new VoiceError('quiet');
   const buffer=await decodeSound(await blob.arrayBuffer());
   if(!buffer){badMimes.add(mime);throw new VoiceError('decode');}
   return buffer;
  });
  done.catch(()=>{/* 부른 쪽이 받기 전에 실패해도 콘솔 오류로 남지 않게 */});
  recorder.start();
  return {stop,done};
 }catch(error){release();throw error instanceof VoiceError?error:new VoiceError('unsupported');}
}

/* ── 다듬기 ── */
export const CLIP_RATE=24000;
/** 가장 큰 50ms의 크기를 이만큼으로 맞춘다. 효과음 녹음(-18~-14dB)과 나란히 들었을 때 말이 묻히지 않는 크기. */
export const VOICE_TARGET=0.2;
/** 이보다 작으면 말이 녹음되지 않은 것으로 본다(약 -42dB). */ const TOO_QUIET=0.008;
/** 작은 녹음은 잡음까지 커지므로 이만큼까지만 키운다. */ const MAX_GAIN=12;
/** 이만큼(초)은 소리가 이어져야 말로 본다(단추 딸깍 소리는 이보다 짧다). */ const MIN_RUN=0.06,MIN_SPEECH=0.12;
const FRAME=0.01;

/** 낮은 웅웅거림(체육관 송풍기·책상 울림)을 덜어 낸다. */
function highpass(x:Float32Array,rate:number,hz=80){
 const y=new Float32Array(x.length),k=1/(1+2*Math.PI*hz/rate);
 for(let i=1;i<x.length;i++)y[i]=k*(y[i-1]+x[i]-x[i-1]);
 return y;
}
/** 빠르기를 바꾸지 않고 24kHz로 옮긴다(높은 소리가 접혀 들어오지 않게 먼저 거른다). */
export function resample(x:Float32Array,from:number,to=CLIP_RATE):Float32Array{
 if(from===to)return x;
 const step=from/to,cut=Math.min(1,to/from),half=Math.ceil(12/cut),out=new Float32Array(Math.floor(x.length/step));
 for(let i=0;i<out.length;i++){
  const center=i*step,first=Math.ceil(center-half);
  let sum=0,weight=0;
  for(let j=first;j<=center+half;j++){
   const d=j-center,p=Math.PI*d*cut,w=(d===0?1:Math.sin(p)/p)*(0.5+0.5*Math.cos(Math.PI*d/half));
   weight+=w;if(j>=0&&j<x.length)sum+=x[j]*w;
  }
  out[i]=sum/weight;
 }
 return out;
}
/** 말한 곳만 남기고 크기를 맞춘다. 말이 없거나 너무 짧으면 까닭을 던진다. */
export function trimAndLevel(raw:Float32Array,rate:number):Float32Array{
 const x=highpass(raw,rate),frame=Math.max(1,Math.round(rate*FRAME)),count=Math.floor(x.length/frame);
 const level=new Float32Array(count);
 for(let i=0;i<count;i++){let sum=0;for(let j=i*frame;j<(i+1)*frame;j++)sum+=x[j]*x[j];level[i]=Math.sqrt(sum/frame);}
 let loud=0;
 for(let i=0;i+5<=count;i++){let sum=0;for(let j=i;j<i+5;j++)sum+=level[j]**2;loud=Math.max(loud,Math.sqrt(sum/5));}
 if(loud<TOO_QUIET)throw new VoiceError('quiet');
 const floor=level.slice().sort()[Math.floor(count*0.1)];
 // 처음부터 끝까지 똑같은 크기면 말이 아니라 바람·기계 소리다.
 if(floor>loud*0.6)throw new VoiceError('quiet');
 // 조용한 곳보다 뚜렷이 큰 곳을 말로 본다. 쉬지 않고 말해 '조용한 곳'이 없을 때도 말이 잘리지 않게 위쪽을 막아 둔다.
 const threshold=Math.max(loud*0.05,Math.min(floor*3,loud*0.25)),need=Math.round(MIN_RUN/FRAME);
 let start=-1,end=-1,spoken=0;
 for(let i=0;i<count;){
  if(level[i]<threshold){i++;continue;}
  let j=i;while(j<count&&level[j]>=threshold)j++;
  if(j-i>=need){if(start<0)start=i;end=j;spoken+=j-i;}
  i=j;
 }
 if(start<0||spoken*FRAME<MIN_SPEECH)throw new VoiceError('short');
 // 첫소리(ㅅ·ㅈ)와 끝소리의 여운이 잘리지 않게 앞뒤를 조금 남긴다.
 const from=Math.max(0,start*frame-Math.round(rate*0.07)),to=Math.min(x.length,end*frame+Math.round(rate*0.13));
 const out=x.slice(from,to),gain=Math.min(MAX_GAIN,VOICE_TARGET/loud),fadeIn=Math.round(rate*0.008),fadeOut=Math.round(rate*0.04);
 for(let i=0;i<out.length;i++){
  const v=out[i]*gain,a=Math.abs(v),fade=Math.min(1,i/fadeIn,(out.length-1-i)/fadeOut);
  // 튀는 소리만 둥글게 누른다(찢어지지 않게).
  out[i]=(a<=0.7?v:Math.sign(v)*(0.7+0.25*Math.tanh((a-0.7)/0.25)))*fade;
 }
 return out;
}
const mono=(buffer:AudioBuffer)=>{
 const out=new Float32Array(buffer.length);
 for(let ch=0;ch<buffer.numberOfChannels;ch++){const data=buffer.getChannelData(ch);for(let i=0;i<out.length;i++)out[i]+=data[i]/buffer.numberOfChannels;}
 return out;
};
/** 녹음한 소리 → 저장할 한 마디. */
export const makeClip=(id:VoiceLineId,buffer:AudioBuffer):VoiceClip=>({id,text:VOICE_LINES[id],wav:encodeWav(resample(trimAndLevel(mono(buffer),buffer.sampleRate),buffer.sampleRate))});

const HEADER=44;
export function encodeWav(samples:Float32Array):ArrayBuffer{
 const bytes=new ArrayBuffer(HEADER+samples.length*2),view=new DataView(bytes);
 const word=(at:number,text:string)=>{for(let i=0;i<4;i++)view.setUint8(at+i,text.charCodeAt(i));};
 word(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);word(8,'WAVE');
 word(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,CLIP_RATE,true);view.setUint32(28,CLIP_RATE*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
 word(36,'data');view.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++)view.setInt16(HEADER+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
 return bytes;
}

/* ── 파일로 옮기기 ── */
/** 한 마디의 가장 큰 크기(5초 녹음 + 여유). */
export const MAX_CLIP_BYTES=HEADER+Math.ceil(MAX_TAKE_MS/1000*1.1)*CLIP_RATE*2;
/** 파일 전체의 가장 큰 크기: 모든 말을 가장 길게 녹음했을 때(base64는 4/3배). */
export const MAX_FILE_BYTES=Math.ceil(Object.keys(VOICE_LINES).length*(MAX_CLIP_BYTES*4/3+200))+1000;
const FILE_KIND='physical-teacher-voice',FILE_VERSION=1;

/** encodeWav가 만든 모양 그대로인지(다른 소리 파일이나 뒤에 덧붙인 것은 받지 않는다). */
function ourWav(bytes:ArrayBuffer):boolean{
 if(bytes.byteLength<=HEADER||bytes.byteLength>MAX_CLIP_BYTES||bytes.byteLength%2)return false;
 const want=new Uint8Array(encodeWav(new Float32Array((bytes.byteLength-HEADER)/2)),0,HEADER),got=new Uint8Array(bytes,0,HEADER);
 return want.every((b,i)=>b===got[i]);
}
const toBase64=(bytes:ArrayBuffer)=>{const all=new Uint8Array(bytes);let text='';for(let i=0;i<all.length;i+=8192)text+=String.fromCharCode(...all.subarray(i,i+8192));return btoa(text);};
function fromBase64(text:string):ArrayBuffer|null{
 if(text.length>MAX_CLIP_BYTES*4/3+4)return null;
 try{const raw=atob(text),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes.buffer;}catch{return null;}
}
export const voiceFileText=(clips:readonly VoiceClip[],now=new Date())=>
 JSON.stringify({kind:FILE_KIND,version:FILE_VERSION,savedAt:now.toISOString(),clips:clips.map(({id,text,wav})=>({id,text,wav:toBase64(wav)}))});

/**
 * 목소리 파일을 읽는다. 하나라도 이상하면 아무것도 돌려주지 않고 까닭을 던진다.
 * 이 앱이 모르는 말이나 그 사이 글이 바뀐 말은 빼고, 몇 개를 뺐는지 알려 준다(skipped).
 */
export function readVoiceFile(text:string):{clips:VoiceClip[];skipped:number}{
 if(text.length>MAX_FILE_BYTES)throw new VoiceError('file-big');
 let file:unknown;
 try{file=JSON.parse(text);}catch{throw new VoiceError('file-foreign');}
 if(!isRecord(file)||file.kind!==FILE_KIND)throw new VoiceError('file-foreign');
 if(typeof file.version==='number'&&file.version>FILE_VERSION)throw new VoiceError('file-new');
 if(file.version!==FILE_VERSION||!Array.isArray(file.clips))throw new VoiceError('file-broken');
 const clips=new Map<string,VoiceClip>();let skipped=0;
 for(const row of file.clips as unknown[]){
  if(!isRecord(row)||typeof row.id!=='string'||typeof row.text!=='string'||typeof row.wav!=='string')throw new VoiceError('file-broken');
  if(!Object.hasOwn(VOICE_LINES,row.id)||voiceLineKey(row.text)!==voiceLineKey(VOICE_LINES[row.id as VoiceLineId])){skipped++;continue;}
  const wav=fromBase64(row.wav);
  if(!wav||!ourWav(wav)||clips.has(row.id))throw new VoiceError('file-broken');
  clips.set(row.id,{id:row.id as VoiceLineId,text:VOICE_LINES[row.id as VoiceLineId],wav});
 }
 if(!clips.size)throw new VoiceError('file-empty');
 return {clips:[...clips.values()],skipped};
}
