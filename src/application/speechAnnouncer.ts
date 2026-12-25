/**
 * TV 음성 안내: 큰 신호를 소리로도 읽어 준다(TV를 보지 않는 학생도 따라오게, 시끄러운 체육관에서도).
 *
 * - 문장은 짧게: 이모지·기호를 빼고, '×2'는 '두 배'처럼 읽기 쉬운 말로 바꾼다.
 * - 새 신호가 나오면 앞 문장을 끊고 새 문장을 읽는다(쌓이지 않게).
 * - 일시정지·꺼짐·지원 안 함이면 읽지 않는다(화면은 그대로 동작).
 * - 같은 말을 짧은 사이에 되풀이하지 않는다. 카운트다운·깜짝 이벤트(우선 안내)를 막 읽었으면 보통 신호는 잠깐 건너뛴다.
 * - 소리 먼저, 말은 그 뒤: 호루라기·축하 소리가 나는 중이면 끝날 때까지 기다렸다가 말한다.
 * - 덜 말하기: 되풀이되는 신호(cue)는 처음 한 번만 읽고 그다음부터는 손뼉 소리만 낸다('모두 읽기'를 켜면 매번 읽는다).
 * - 선생님이 녹음한 말이 있으면 기계 목소리 대신 그 녹음을 낸다. 한 문장 안에 두 목소리를 섞지 않는다.
 *
 * React와 상관없는 순수 로직이라 Node 테스트에서 가짜 speechSynthesis로 검사한다.
 */

/** 브라우저 speechSynthesis에서 이 모듈이 쓰는 부분만(테스트에서 가짜로 바꿀 수 있게). */
import {createPhrasePicker,nativeCounts,TONE_PROSODY,type SpeechTone} from './speechText';
import {VOICE_LINES} from './voiceLines';
export type {SpeechTone} from './speechText';

/** 목소리 목록의 한 항목(브라우저 SpeechSynthesisVoice에서 쓰는 부분만). */
export interface VoiceLike {lang:string;name?:string;voiceURI?:string;localService?:boolean;default?:boolean}
export interface SpeechSynthLike {
 speak(u:SpeechUtteranceLike):void;
 cancel():void;
 getVoices():ReadonlyArray<VoiceLike>;
 /** 지금 읽는 중인지(있으면 끊은 뒤 잠깐 쉬고 읽는다: Safari는 cancel 바로 뒤의 speak를 버리기도 한다). */
 readonly speaking?:boolean;
 readonly pending?:boolean;
}
export interface SpeechUtteranceLike {text:string;lang:string;rate:number;volume:number;pitch:number;voice?:unknown;onstart?:((...args:never[])=>unknown)|null;onend?:((...args:never[])=>unknown)|null;onerror?:((...args:never[])=>unknown)|null}
export type UtteranceFactory=(text:string)=>SpeechUtteranceLike;

export type SpeechRate='normal'|'slow';
export type SpeechVolume='normal'|'soft';
/** 얼마나 읽을지: less=되풀이되는 신호는 처음만(기본), all=모두 읽기(화면을 보기 어려운 학생이 있을 때). */
export type SpeechTalk='less'|'all';
export interface SpeechPrefs {on:boolean;rate:SpeechRate;volume:SpeechVolume;talk:SpeechTalk}
export const DEFAULT_SPEECH_PREFS:SpeechPrefs={on:true,rate:'normal',volume:'normal',talk:'less'};
export const SPEECH_RATE:Readonly<Record<SpeechRate,number>>={normal:1,slow:0.82};
export const SPEECH_VOLUME:Readonly<Record<SpeechVolume,number>>={normal:1,soft:0.6};
export const SPEECH_PREFS_KEY='physical_tv_voice_v1';

/** 지원 상태: ok(한국어 목소리 있음) · no-korean(목소리는 있는데 한국어가 없음) · unsupported(음성 안내 자체가 없음) · no-voices(기다려도 목소리 목록이 비어 있음: '목소리 확인'으로 소리가 나면 ok로 바뀐다) · unknown(목소리 목록을 아직 못 받음). */
export type SpeechStatus='ok'|'no-korean'|'unsupported'|'no-voices'|'unknown';

/** 같은 문장을 다시 읽지 않는 시간. */ export const REPEAT_GAP_MS=1500;
/** 우선 안내(카운트다운·이벤트)를 읽은 뒤 보통 신호를 건너뛰는 시간. */ export const PRIORITY_HOLD_MS=1200;
/** 너무 긴 문장은 이 길이 안에서 문장 끝에서 자른다. */ export const MAX_SPEECH_CHARS=90;
/** 목소리 목록이 이만큼 지나도 비어 있으면 '이 기기는 음성 안내가 안 돼요'로 본다. */ export const VOICE_WAIT_MS=3000;
/** 읽던 말을 끊은 뒤 새 말을 읽기까지 쉬는 시간(Safari가 새 말을 버리지 않게). */ export const CANCEL_GAP_MS=60;

// 그림 문자(이모지)와 그 꾸밈 글자(색 바꿈·ZWJ·피부색·국기 글자)
const PICTOGRAPH=/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|[\u{1F3FB}-\u{1F3FF}]|‍|︎|️|⃣/gu;
// 소리 내어 읽지 않는 기호(따옴표는 흔적 없이, 괄호류는 공백, 가운뎃점·화살표는 쉼표)
// 따옴표를 공백으로 바꾸면 '“출동”이'가 '출동 이'로 끊겨 읽힌다.
const QUOTES=/[「」『』《》〈〉“”‘’"'`]/g;
const QUIET=/[*_#~|\\^<>[\]{}]/g;
const PAUSE=/[·•→←↔⇒➜▶▷◀◁■□●○▲△▼▽◆◇★☆✔✓✘✗※…/]+/g;

/** 앞 글자가 영문자면 배수가 아니다. 뒤보기(lookbehind)는 iOS 16.3까지 앱 전체를 못 열게 해서, 찾은 뒤에 앞 글자를 본다(띄어 쓴 'a ×2'는 배수). */
const timesWord=(word:string)=>(found:string,at:number,all:string)=>!/[A-Za-z]/.test(all.charAt(at-1))?word:/^\s/.test(found)?found[0]+word:found;

/** TV 신호 문장을 읽기 좋은 말로 바꾼다. 읽을 것이 없으면 빈 문자열. */
export function speechText(raw:string|undefined|null,maxChars=MAX_SPEECH_CHARS):string{
 if(!raw)return '';
 let t=String(raw);
 t=t.replace(PICTOGRAPH,' ');
 // 점수·배수: '×2'·'x2' → '두 배', '+1점'·'+1' → '1점 더'
 // 영어 낱말 안의 x는 배수가 아니다('Max 3회'). 앞이 영문자가 아닐 때만 '두 배·세 배'로 읽는다.
 t=t.replace(/\s*[×xX]\s*2(?!\d)/g,timesWord(' 두 배')).replace(/\s*[×xX]\s*3(?!\d)/g,timesWord(' 세 배'));
 // 범위 '3~5명' → '3에서 5명'(뒤쪽 수를 고유어로 바꾸지 않는다)
 t=t.replace(/(\d+)\s*[~～]\s*(?=\d)/g,'$1에서 ');
 t=t.replace(/(^|\s)\+(\d+)\s*점?/g,(_m,pre:string,n:string)=>`${pre}${n}점 더`);
 t=t.replace(/(^|\s)[-−](\d+)\s*점?/g,(_m,pre:string,n:string)=>`${pre}${n}점 빼기`);
 // '3-2-1' → '3, 2, 1'
 t=t.replace(/(\d)\s*-\s*(?=\d)/g,'$1, ');
 // 'N/M'(진행) → 'M 중 N'
 t=t.replace(/(\d+)\s*\/\s*(\d+)/g,'$2 중 $1');
 // '3+2' → '3 더하기 2'. 낱말 사이의 +·=·&와 이름표 뒤의 콜론은 쉼으로 읽는다(시각 '10:30'은 그대로).
 t=t.replace(/(\d)\s*\+\s*(?=\d)/g,'$1 더하기 ').replace(/\s*[+=&]\s*/g,', ').replace(/\s*:(?!\d)\s*/g,', ');
 t=t.replace(QUOTES,'').replace(QUIET,' ').replace(PAUSE,', ');
 // 작은 수는 고유어로: '3명' → '세 명', '2번째' → '두 번째'
 t=nativeCounts(t);
 // 괄호 안 짧은 설명은 쉼표로 붙여 읽는다
 t=t.replace(/[()（）]/g,', ').replace(/([.!?])\s*,\s*/g,'$1 ').replace(/,\s*(?=[.!?])/g,'');
 // 소수 '1.5' → '1 점 5'(문장 끝 점으로 끊지 않게)
 t=t.replace(/(\d)\.(\d)/g,'$1 점 $2');
 t=t.replace(/\s*,(\s*,)+/g,',').replace(/\s+([,.!?])/g,'$1').replace(/([,.!?])(?=[^\s,.!?])/g,'$1 ').replace(/\s{2,}/g,' ').trim();
 t=t.replace(/^[,.!?\s]+/,'').replace(/,\s*$/,'');
 if(t.length>maxChars){
  const cut=t.slice(0,maxChars),end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('! '),cut.lastIndexOf('? '));
  t=(end>20?cut.slice(0,end+1):cut.replace(/[,\s]+\S*$/,'')).trim();
 }
 return /[\p{L}\p{N}]/u.test(t)?t:'';
}

/**
 * 한국어 목소리 고르기: 사람 목소리에 가까운 것을 먼저.
 * 1) 이름에 Natural·Online·Neural·Premium·Enhanced·향상이 있거나 이름이 알려진 좋은 목소리(Google 한국의·유나·선희·인준·현수)
 * 2) 기기 밖(온라인) 목소리 3) 기기 기본 목소리 4) 그 밖의 한국어 목소리. 딱딱하게 들리는 오래된 데스크톱 목소리(Heami 등)는 다른 게 있으면 뒤로 뺀다.
 */
export function koreanVoiceScore(v:VoiceLike):number{
 if(!/^ko([-_]|$)/i.test(v.lang))return -Infinity;
 const id=`${v.name??''} ${v.voiceURI??''}`;
 let score=0;
 if(/natural|neural|online|premium|enhanced|향상|고급/i.test(id))score+=60;
 if(/google\s*한국의|google.*korean/i.test(id))score+=45;
 if(/yuna|유나|sunhi|선희|injoon|인준|hyunsu|현수|seoyeon|서연|jimin|지민/i.test(id))score+=30;
 if(v.localService===false)score+=15;
 if(v.default)score+=3;
 if(/heami|해미|compact|eloquence/i.test(id))score-=40;
 return score;
}
export function bestKoreanVoice<V extends VoiceLike>(voices:ReadonlyArray<V>):V|null{
 let best:V|null=null,bestScore=-Infinity;
 for(const v of voices){const sc=koreanVoiceScore(v);if(sc>bestScore){best=v;bestScore=sc;}}
 return bestScore===-Infinity?null:best;
}

/** 마지막 10초에 읽는 초: 10초를 한 번 알리고, 다섯부터 하나까지 이어 센다. */
export const COUNTDOWN_SPOKEN:readonly number[]=[10,5,4,3,2,1];
export function countdownSpeech(seconds:number):string|null{
 if(!COUNTDOWN_SPOKEN.includes(seconds))return null;
 return seconds===10?VOICE_LINES.ten:[VOICE_LINES.one,VOICE_LINES.two,VOICE_LINES.three,VOICE_LINES.four,VOICE_LINES.five][seconds-1];
}
export type SpokenSurprise='golden'|'reverse'|'freeze'|'speed';
export const surpriseSpeech=(kind:SpokenSurprise)=>VOICE_LINES[kind];

export function parseSpeechPrefs(raw:string|null|undefined):SpeechPrefs{
 if(!raw)return {...DEFAULT_SPEECH_PREFS};
 try{
  const v=JSON.parse(raw) as Partial<SpeechPrefs>|null;
  if(!v||typeof v!=='object')return {...DEFAULT_SPEECH_PREFS};
  return {
   on:typeof v.on==='boolean'?v.on:DEFAULT_SPEECH_PREFS.on,
   rate:v.rate==='slow'?'slow':'normal',
   volume:v.volume==='soft'?'soft':'normal',
   talk:v.talk==='all'?'all':'less',
  };
 }catch{return {...DEFAULT_SPEECH_PREFS};}
}

export interface SayOptions {
 /** 카운트다운·깜짝 이벤트·결과처럼 꼭 읽어야 하는 말(앞 문장을 끊고, 잠깐 동안 보통 신호에 끊기지 않는다). */
 priority?:boolean;
 /** 일시정지여도 읽는다('목소리 확인' 단추). */ force?:boolean;
 /** 규칙 안내처럼 긴 문장도 자르지 않고 읽는다. */ long?:boolean;
 /** 말투: 차분하게(준비·정리운동·안내) / 보통 / 신나게(마지막 승부·결과·깜짝 이벤트). 기본은 보통. */ tone?:SpeechTone;
 /** 앞에 붙는 알림음(띵)을 내지 않는다. */ noEarcon?:boolean;
 /** 되풀이되는 동작 신호. 이 판에서 한 번 읽은 말이면 읽지 않고 손뼉 소리만 낸다('모두 읽기'면 늘 읽는다). 순서를 듣고 맞혀야 하는 신호에는 쓰지 않는다. */ cue?:boolean;
 /** 읽던 말을 끊지 않고 끝난 뒤에 이어 읽는다(규칙·과제 안내처럼 앞말이 잘리면 안 될 때). 기다리는 말은 하나뿐이고 새 말이 오면 바뀐다. */ after?:boolean;
}
export interface Announcer {
 say(text:string,opts?:SayOptions):boolean;
 cancel():void;
 /** 지금 말하는 중이거나 곧 말할 차례면 true(다음 단계로 넘어가기 전에 기다릴 때 쓴다). 끝 알림이 안 오는 기기에서는 글 길이로 어림해 스스로 풀린다. */ busy():boolean;
 /** 새 판: 되풀이 신호(cue)를 다시 처음부터 읽는다. */ fresh():void;
 setPaused(paused:boolean):void;
 setPrefs(prefs:SpeechPrefs):void;
 prefs():SpeechPrefs;
 status():SpeechStatus;
 /** 손동작(클릭·터치 끝·키) 안에서 부른다(iOS·Chrome은 사용자 동작 뒤에만 소리를 낸다). 성공할 때까지 여러 번 불러도 된다. */ unlock():void;
 /** 소리가 한 번이라도 실제로 났거나, 사용자 동작 안에서 깨우기를 시도했으면 true. */ unlocked():boolean;
 /** 마지막으로 읽은 문장(테스트·화면 표시용). */ last():string|null;
 /** 지금 고른 목소리 이름(설정 판 표시용). 없으면 null(브라우저 기본 목소리). */ voiceName():string|null;
}

export interface AnnouncerEnv {
 synth:SpeechSynthLike|null;utterance:UtteranceFactory|null;now?:()=>number;prefs?:SpeechPrefs;
 /** 끊은 뒤 잠깐 쉬고 읽을 때 쓰는 타이머(테스트에서 바꿀 수 있게). */
 later?:(fn:()=>void,ms:number)=>unknown;clearLater?:(id:unknown)=>void;
 /** 소리가 처음 실제로 났을 때 부른다(목소리 목록이 비어 있어도 읽을 수 있는 기기에서 지원 표시를 다시 그리게). */
 onHeard?:()=>void;
 /** 말하기 시작·끝(배경음악 줄이기에 쓴다). */ onSpeaking?:(speaking:boolean)=>void;
 /** 한동안 조용하다가 말을 꺼낼 때 앞에 낼 짧은 알림음. */ earcon?:()=>void;
 /** 바꿔 쓸 말 고르기에 쓰는 난수(테스트에서 바꿀 수 있게). */ random?:()=>number;
 /** 호루라기·축하 같은 신호 소리가 끝날 때까지 남은 시간(ms). 말은 그 뒤에 시작한다. */ signalLeft?:()=>number;
 /** 되풀이 신호를 읽지 않고 넘길 때 대신 내는 소리(손뼉). 낼 수 없으면(효과음 끔) false를 돌려준다: 그때는 다시 읽는다. */ cueSound?:()=>boolean|void;
 /** 이 말의 녹음(우리 선생님 목소리)이 있으면 돌려준다. play는 멈추는 함수를, 낼 수 없으면 null을 돌려준다. */
 recorded?:(text:string)=>{play:(volume:number,onEnd:()=>void)=>(()=>void)|null}|null;
}
/** 앞말이 끝나고 이만큼 조용했다가 말할 때만 알림음을 낸다(신호마다 '띵'이 붙지 않게). */ export const EARCON_QUIET_MS=12_000;
/** 알림음(약 0.18초)이 끝난 뒤 말을 시작한다(첫 음절과 겹치지 않게). */ export const EARCON_LEAD_MS=200;
/** 온라인 목소리가 이 시간 안에 말을 시작하지 않으면(오프라인 등) 기기 안의 목소리로 다시 읽는다. */ export const REMOTE_VOICE_WAIT_MS=2500;
/** 온라인 목소리가 안 될 때 기기 목소리를 쓰는 시간. 지나면 다시 온라인 목소리를 써 본다(처음 1분, 이어서 또 안 되면 5분). */ export const REMOTE_RETRY_MS:readonly number[]=[60_000,300_000];
/** 신호 소리가 끝난 뒤 말하기까지의 틈. */ export const SIGNAL_GAP_MS=150;
/** 신호 소리를 기다리는 가장 긴 시간. */ export const SIGNAL_WAIT_MAX_MS=2600;
/** 우리가 끊었거나 브라우저가 아직 허락하지 않아서 난 오류. 목소리가 고장 난 것이 아니다. */
const HARMLESS_ERRORS:ReadonlySet<string>=new Set(['canceled','cancelled','interrupted','not-allowed','audio-busy']);
export function createAnnouncer(env:AnnouncerEnv):Announcer{
 const now=env.now??(()=>Date.now());
 const later=env.later??((fn,ms)=>setTimeout(fn,ms));
 const clearLater=env.clearLater??(id=>clearTimeout(id as ReturnType<typeof setTimeout>));
 const createdAt=now();
 let prefs:SpeechPrefs={...(env.prefs??DEFAULT_SPEECH_PREFS)};
 let paused=false,unlocked=false;
 // 소리가 한 번이라도 실제로 났는지(목록이 비어 있어도 읽을 수 있는 기기를 알아본다).
 let heard=false;
 // 깨우기용 빈 문장이 아직 줄에 있는지(이때는 끊지 않고 바로 이어 읽는다: 같은 손동작 안에서 소리가 나야 한다).
 let warming=false;
 let waiting:unknown=null;
 const markHeard=()=>{unlocked=true;if(!heard){heard=true;env.onHeard?.();}};
 let lastText:string|null=null,lastAt=-Infinity,priorityAt=-Infinity;
 let current:SpeechUtteranceLike|null=null;
 const synth=env.synth,make=env.utterance;
 // 온라인 목소리가 정말로 안 될 때(인터넷 끊김)만 잠깐 기기 안의 목소리를 고른다. 말을 끊은 것은 고장이 아니다.
 // (예전에는 한 번 끊기기만 해도 딱딱한 기기 목소리로 바뀐 채 돌아오지 않았다.)
 let avoidRemoteUntil=-Infinity,remoteFails=0;
 const remoteFailed=()=>{avoidRemoteUntil=now()+REMOTE_RETRY_MS[Math.min(remoteFails,REMOTE_RETRY_MS.length-1)];remoteFails++;};
 const korean=()=>{try{
  if(!synth)return null;
  const voices=synth.getVoices();
  if(now()<avoidRemoteUntil){const local=bestKoreanVoice(voices.filter(v=>v.localService!==false));if(local)return local;}
  return bestKoreanVoice(voices);
 }catch{return null;}};
 let leadTimer:unknown=null;
 const dropLead=()=>{if(leadTimer!==null){clearLater(leadTimer);leadTimer=null;}};
 const picker=createPhrasePicker(env.random);
 let speakingNow=false,busyUntil=-Infinity,quietSince=-Infinity,stopClip:(()=>void)|null=null;
 const heardCues=new Set<string>();
 // 되풀이 신호는 끝까지(거의) 들려준 뒤에야 '들은 것'으로 친다. 멈춤이나 다른 말에 끊기면 다음에 다시 읽는다.
 /** 멈춤에 끊긴 말은 다시 시작하자마자 같은 말이라도 다시 읽는다. */ let cutCue=false;
 let cueNow:{text:string;enough:number}|null=null;
 /** 온라인 목소리가 아직 소리를 내지 않았다: 시간이 흘렀어도 들려준 것이 아니다. */ let silent=false;
 const settleCue=(done:boolean)=>{const c=cueNow;cueNow=null;if(c&&(done||!silent&&now()>=c.enough))heardCues.add(c.text);};
 /** 같은 말을 늦게(신호 소리 뒤)·다시(기기 목소리로) 읽을 때: 준비하느라 앞 소리를 끊어도 이 신호의 기록은 남긴다. */
 const keepCue=(read:()=>void)=>{const c=cueNow;cueNow=null;read();cueNow=c;};
 let next:{text:string;opts:SayOptions}|null=null;
 const setSpeaking=(on:boolean)=>{if(on===speakingNow)return;speakingNow=on;try{env.onSpeaking?.(on);}catch{/* 무시 */}};
 const busy=()=>leadTimer!==null||waiting!==null||now()<busyUntil;
 let nextTimer:unknown=null;
 const dropNext=()=>{next=null;if(nextTimer!==null){clearLater(nextTimer);nextTimer=null;}};
 const runNext=()=>{const n=next;dropNext();priorityAt=-Infinity;if(n)api.say(n.text,{...n.opts,after:false,noEarcon:true});};
 /** 말이 끝났다: 기다리던 말이 있으면 이어 읽는다. */
 const finished=(read=true)=>{settleCue(read);silent=false;busyUntil=-Infinity;quietSince=now();setSpeaking(false);if(next)runNext();};
 const status=():SpeechStatus=>{
  if(!synth||!make)return 'unsupported';
  let voices:ReadonlyArray<{lang:string}>;
  try{voices=synth.getVoices();}catch{return 'unsupported';}
  if(!voices.length)return heard?'ok':now()-createdAt>=VOICE_WAIT_MS?'no-voices':'unknown';
  return korean()?'ok':'no-korean';
 };
 const dropWaiting=()=>{if(waiting!==null){clearLater(waiting);waiting=null;}};
 const cancel=()=>{
  settleCue(false);silent=false;dropWaiting();dropLead();warming=false;current=null;
  if(now()<busyUntil)quietSince=now();
  busyUntil=-Infinity;
  const stop=stopClip;stopClip=null;try{stop?.();}catch{/* 무시 */}
  try{synth?.cancel();}catch{/* 일부 브라우저 예외 무시 */}
  setSpeaking(false);
 };
 const speakNow=(text:string,tone:SpeechTone='normal',original=text)=>{
  const clip=env.recorded?.(text)??env.recorded?.(original);
  if(clip){
   cancel();
   const stop=clip.play(SPEECH_VOLUME[prefs.volume],()=>{if(stopClip===stop){stopClip=null;finished();}});
   // 끝 알림이 안 와도 풀리게 넉넉히 잡는다(녹음 하나는 길어야 몇 초다).
   if(stop){stopClip=stop;busyUntil=now()+8000;setSpeaking(true);return true;}
  }
  // 녹음을 못 냈는데 한국어 목소리도 없으면 읽지 않는다(엉뚱한 언어의 목소리로 읽지 않게).
  const st=status();if(!synth||!make||st==='unsupported'||st==='no-korean')return false;
  try{
   const u=make(text);
   const pro=TONE_PROSODY[tone]??TONE_PROSODY.normal;
   u.lang='ko-KR';u.rate=SPEECH_RATE[prefs.rate]*pro.rate;u.volume=SPEECH_VOLUME[prefs.volume];u.pitch=pro.pitch;
   const voice=korean() as VoiceLike|null;if(voice)u.voice=voice;
   const remote=voice?.localService===false;
   let started=false;
   u.onstart=()=>{
    started=true;if(remote)remoteFails=0;markHeard();if(u!==current)return;
    // 늦게 시작한 온라인 목소리는 소리가 난 때부터 센다.
    if(silent&&cueNow?.text===original)cueNow.enough=now()+original.length*110/SPEECH_RATE[prefs.rate];
    silent=false;setSpeaking(true);
   };
   u.onend=()=>{if(u===current)finished();};
   /** 이 온라인 목소리로는 안 된다: 지금 말을 기기 목소리로 다시 읽는다(기기 목소리가 없으면 그대로 둔다). */
   const readLocally=()=>{
    remoteFailed();
    const local=korean() as VoiceLike|null;
    if(local&&local!==voice&&!paused)keepCue(()=>speakNow(text,tone,original));else finished(false);
   };
   u.onerror=(event?:{error?:string})=>{
    // 끊긴 말(새 말이 왔거나 멈춤)은 이미 current가 아니다.
    if(u!==current)return;
    if(remote&&!started&&!HARMLESS_ERRORS.has(event?.error??''))readLocally();else finished(false);
   };
   if(remote)later(()=>{if(!started&&u===current)readLocally();},REMOTE_VOICE_WAIT_MS);
   const begin=()=>{current=u;silent=remote;busyUntil=now()+Math.max(1500,text.length*190/u.rate+(remote?REMOTE_VOICE_WAIT_MS:900));};
   // 깨우기용 빈 문장만 줄에 있으면 끊지 않고 바로 뒤에 붙인다(끊고 쉬면 손동작 밖에서 읽게 되어 iOS에서 소리가 안 난다).
   if(warming){warming=false;dropWaiting();dropLead();begin();synth.speak(u);return true;}
   // 방금 끊고 쉬는 중이어도 '읽는 중'으로 본다(끊은 바로 뒤에 읽으면 Safari가 새 말을 버린다).
   const interrupting=Boolean(synth.speaking||synth.pending)||waiting!==null;
   cancel();begin();
   if(!interrupting){synth.speak(u);return true;}
   // 읽던 말이 있으면 끊고 잠깐 쉰 뒤 읽는다(그 사이 새 말이 오면 새 말만 읽는다).
   waiting=later(()=>{waiting=null;try{synth.speak(u);}catch{/* 무시 */}},CANCEL_GAP_MS);
   return true;
  }catch{return false;}
 };
 const api:Announcer={
  say(raw,opts={}){
   const text=speechText(raw,opts.long?Infinity:MAX_SPEECH_CHARS);
   if(!text||!prefs.on)return false;
   if(paused&&!opts.force)return false;
   // 선생님 녹음이 있으면 한국어 목소리가 없는 기기에서도 낼 수 있다.
   if(!env.recorded?.(text)){
    const st=status();
    // 한국어 목소리가 없으면 읽지 않는다(엉뚱한 언어로 읽지 않게). 목록을 아직 못 받았으면 브라우저 기본 목소리로 읽어 본다.
    if(st==='unsupported'||st==='no-korean')return false;
    // 목소리 목록이 끝내 비어 있으면 '목소리 확인'(force)만 읽어 본다. 소리가 나면 그때부터 ok.
    if(st==='no-voices'&&!opts.force)return false;
   }
   const t=now();
   if(!opts.force){
    // 같은 말은 우선 안내라도 곧바로 되풀이하지 않는다(화면이 다시 그려져도 한 번만).
    if(text===lastText&&t-lastAt<REPEAT_GAP_MS&&!cutCue)return false;
    // 이 판에서 이미 읽은 되풀이 신호: 손뼉으로 '바뀌었어요'만 알린다.
    if(!busy())settleCue(false);
    if(opts.cue&&prefs.talk!=='all'&&(heardCues.has(text)||(cueNow?.text===text&&busy()))){
     let clapped=false;try{clapped=!!env.cueSound&&env.cueSound()!==false;}catch{/* 무시 */}
     // 기다리던 앞 신호는 이제 지난 신호다(뒤늦게 읽으면 거꾸로 알려 주게 된다).
     if(clapped){if(next&&!next.opts.priority)dropNext();lastText=text;lastAt=t;return false;}
    }
    // 우선 안내를 지키는 동안 온 새 신호는, 줄 서 있던 앞 신호를 대신한다(지난 신호를 뒤늦게 읽지 않게).
    if(busy()&&(opts.after||(next&&!opts.priority&&t-priorityAt<PRIORITY_HOLD_MS))){
     dropNext();next={text:raw,opts};
     // 끝 알림(onend)이 오지 않는 기기에서도 어림한 시간이 지나면 이어 읽는다.
     // 앞말이 아직 신호 소리를 기다리는 중일 수도 있으므로, 정말 조용해졌을 때만 잇는다(앞말을 지우지 않게).
     const wait=()=>{nextTimer=null;if(!next)return;if(busy())nextTimer=later(wait,100);else runNext();};
     nextTimer=later(wait,Math.max(0,busyUntil-t)+50);
     return true;
    }
    if(!opts.priority&&t-priorityAt<PRIORITY_HOLD_MS)return false;
   }
   dropNext();cutCue=false;
   const spoken=picker.vary(text);
   // 신호 소리(호루라기·축하)가 나는 중이면 끝난 뒤 말한다. 아니고 한동안 조용했으면 짧은 알림음(띵)으로 먼저 알린다.
   // (사용자 동작 안에서 깨우는 중이면 알림음을 기다리지 않는다: iOS는 같은 손동작 안에서만 소리를 낸다.)
   let lead=0;
   const signal=opts.force?0:Math.min(SIGNAL_WAIT_MAX_MS,env.signalLeft?.()??0);
   const chime=signal<=0&&!opts.noEarcon&&!!env.earcon&&t-Math.max(lastAt,quietSince)>=EARCON_QUIET_MS&&!busy()&&!warming;
   if(signal>0||chime){
    if(chime)try{env.earcon?.();}catch{/* 무시 */}
    // 읽던 앞말은 신호 소리가 나는 순간 끊는다(호루라기와 말이 겹치지 않게).
    cancel();
    lead=signal>0?signal+SIGNAL_GAP_MS:EARCON_LEAD_MS;
    leadTimer=later(()=>{leadTimer=null;keepCue(()=>speakNow(spoken,opts.tone,text));},lead);
   }else if(!speakNow(spoken,opts.tone,text))return false;
   // 지키는 시간은 말이 실제로 시작하는 때부터 센다(긴 신호 소리를 기다리는 동안 지워지지 않게).
   lastText=text;lastAt=t;if(opts.priority)priorityAt=t+lead;
   if(opts.cue)cueNow={text,enough:t+lead+text.length*110/SPEECH_RATE[prefs.rate]};
   return true;
  },
  cancel(){dropNext();cancel();},
  busy,
  fresh(){heardCues.clear();cueNow=null;},
  setPaused(p){if(p&&!paused&&busy())cutCue=true;paused=p;if(p)api.cancel();},
  setPrefs(p){prefs={...p};if(!p.on)api.cancel();},
  prefs:()=>({...prefs}),
  status,
  unlock(){
   if(unlocked||!synth||!make)return;
   // 목록이 비어 있는 기기(no-voices)도 깨워 둔다(이어지는 '목소리 확인'이 같은 손동작 안에서 읽히게).
   const st=status();if(st==='no-korean'||st==='unsupported')return;
   try{
    const u=make(' ');u.lang='ko-KR';u.volume=0;u.rate=1;u.pitch=1;
    const done=()=>{warming=false;};
    // 소리 없는 빈 문장이 시작됐다고 '읽을 수 있는 기기'로 보지 않는다: 지원 판정은 실제로 들리는 문장('목소리 확인' 등)이 시작될 때만 한다.
    u.onstart=()=>{unlocked=true;};u.onend=done;u.onerror=done;
    warming=true;
    synth.speak(u);
    // 사용자 동작 안에서 한 번 깨웠으면 됐다고 본다(빈 문장은 시작 알림이 오지 않는 브라우저도 있다).
    unlocked=true;
   }catch{/* 무시: 다음 손동작에서 다시 시도 */}
  },
  unlocked:()=>unlocked,
  last:()=>lastText,
  voiceName(){const v=korean();return v?.name??null;},
 };
 return api;
}
