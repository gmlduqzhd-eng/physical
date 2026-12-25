import type {PhonePlay} from './phonePlayCatalog.js';
import {phoneMemoryTask,seatedPlay} from './phoneTaskRules.js';

/**
 * 화면에 답이 보이면 놀이가 되지 않는 놀이(phonePlayKid의 secret 표시)의 화면 글·읽는 말·시간.
 * 예전에는 몸짓 전달(066)이 전하는 45초 내내 동작과 순서를 띄우고 읽어 줘서 전할 것이 없었고, 신체 암호(077)는 지금 보낸 암호의 뜻까지 보여 줘서 풀 것이 없었다.
 * 동작 이름은 order와 table에만 넣는다. 나머지 글(큰 글씨·규칙 줄·읽는 말)은 어느 때 보여도 답이 새지 않아야 한다.
 */
export interface SecretMove {move:string;/** 암호의 뜻(신체 암호). */ meaning?:string}
export interface ClassSecret {
 kind:'relay'|'code'|'guess';
 /** 과제 앞 안내의 큰 글씨. 줄마다 한 문장. */ ready:readonly string[];/** 그 아래 작은 한 줄. */ readyRule:string;/** 안내에서 읽는 말('첫 번째!' 뒤에 붙는다). */ say:string;
 /** 하는 동안 큰 글씨 위에 두는 그림. */ sign:string;
 /** relay의 처음 순서. 보여 주는 단계와 '정답 보기'에서만 그린다. */ order:readonly string[];
 /** code의 암호 표. 세 동작을 늘 똑같이 보여 주므로 지금 보낸 것을 알려 주지 않는다. 추가 도전에는 비어 있다. */ table:readonly SecretMove[];
}
const NONE:readonly never[]=Object.freeze([]) as readonly never[];
const GUESS:ClassSecret=Object.freeze({kind:'guess' as const,ready:NONE,readyRule:'',say:'',sign:'',order:NONE,table:NONE});

/** 이 과제에서 가려야 하는 까닭. 가릴 것이 없는 과제(암호의 뜻을 익히는 첫 과제)는 null. */
export function secretKind(play:Pick<PhonePlay,'secret'>,round:number):ClassSecret['kind']|null{
 const s=play.secret;
 return !s||(s.kind==='code'&&!s.rounds.includes(round))?null:s.kind;
}

// === 몸짓 전달: 돌아서기 → 첫 친구만 보기 → 가리고 전하기 → 처음 순서와 비교 ===
/** 첫 친구만 순서를 보는 시간. 동작이 많을수록, 신호를 천천히 하도록 골랐을수록 길다. */
export const relayLookMs=(moves:number,pace=1)=>Math.round((2000+2000*moves)*Math.max(1,pace));
/** 돌아설 시간. 2·3번 과제는 첫 친구도 바꾼다. 음성을 켰으면 안내를 다 읽을 때까지 늘어난다. */
export const relayTurnMs=(round:number)=>round>0?6000:5000;
/** 처음 순서와 비교하는 시간. 과제 시간 안에서 떼어 내, 수업 계획보다 길어지지 않게 한다. */
export const RELAY_COMPARE_MS=7000;
/** 몸짓 전달의 단계 시간. 이 놀이에만 있는 단계가 아니면(규칙·준비 신호) null. */
export function relayPhaseMs(phase:string,round:number,taskSeconds:number,moves:number,pace=1):number|null{
 return phase==='brief'?relayTurnMs(round):phase==='look'?relayLookMs(moves,pace):phase==='active'?taskSeconds*1000-RELAY_COMPARE_MS:phase==='compare'?RELAY_COMPARE_MS:null;
}
export const RELAY_COMPARE='처음 순서와 같은지 비교해요';
export const RELAY_COMPARE_RULE='모두 함께 처음 순서대로 해 봐요';
export const relayLineUp=(seated:boolean)=>seated?'모둠마다 전할 차례를 정해요':'모둠마다 한 줄로 서고, 첫 친구는 맨 앞에 서요';
/** 과제마다 전하는 방법을 하나씩 더한다. 쉬운 방법은 이름을 말해도 된다. */
const RELAY_CUES=['말없이 몸으로 전해요','말없이 하나씩 천천히 전해요','말없이 더 크고 또렷하게 전해요'] as const;
const RELAY_EASY_CUES=['몸으로 전해요 · 이름을 말해도 돼요','하나씩 천천히 전해요 · 이름을 말해도 돼요','더 크고 또렷하게 전해요 · 이름을 말해도 돼요'] as const;
const relayCue=(round:number,easy:boolean)=>(easy?RELAY_EASY_CUES:RELAY_CUES)[round];
/** 앉아서 할 때는 뒤로 돌기 어려우므로 눈을 감는다. */
const relayAway=(seated:boolean)=>seated?'나머지는 눈을 감아요':'나머지는 뒤로 돌아요';
const relayRule=(seated:boolean)=>seated?'다음 친구를 톡톡 · 눈을 뜨면 보여 줘요':'다음 친구 어깨를 톡톡 · 돌아보면 보여 줘요';

// === 신체 암호: 한 친구가 보내고 나머지가 푼다 ===
/** 한 친구가 암호를 보내는 시간. 시간이 되면 다음 친구 차례라고만 알린다. */
export const CODE_TURN_MS=15000;
const ORDER_WORD=['첫','두','세','네','다섯','여섯'];
const codeCue=(turn:number,round:number)=>`${ORDER_WORD[turn]} 번째 친구가 ${round>1?'헷갈리는 ':''}암호를 보내요`;
/** 모둠은 세 명부터라 네 번째 차례부터는 그 번호 친구가 없을 수 있다. 그때 누가 보낼지 알려 준다. */
const codeRule=(turn:number,easy:boolean,hard:boolean)=>turn>2?`${ORDER_WORD[turn]} 번째 친구가 없으면 더 하고 싶은 친구가 보내요`:hard?'암호 표 없이 기억해서 뜻을 맞혀요':easy?'하나씩 천천히 보내요 · 모두 뜻을 맞혀요':'모두 뜻을 맞혀요 · 보낸 친구가 맞는지 알려 줘요';

/** 암호 표: 동작과 뜻을 늘 같은 차례로. */
export const codeTable=(play:Pick<PhonePlay,'cues'|'meanings'>):SecretMove[]=>play.cues.map(move=>({move,meaning:play.meanings?.[move]}));

export interface SecretRound {secret:ClassSecret;brief:string;cues:string[];rules:string[]}
/** 반 전체 화면. 큰 글씨(brief·cues)와 규칙 줄에는 동작 이름이 없다. seed가 홀수인 판은 전할 순서를 거꾸로 돌려, '한 번 더'가 방금 다 본 순서를 다시 내지 않게 한다. */
export function classSecretRound(source:PhonePlay,round:number,level:string,seated:boolean,cueSeconds:number,taskSeconds:number,seed=0):SecretRound|null{
 const play=seatedPlay(source,seated),s=play.secret,kind=secretKind(play,round);
 if(!s||!kind)return null;
 const easy=level==='쉬운 방법',hard=level==='추가 도전';
 if(s.kind==='relay'){
  const order=phoneMemoryTask(seed%2?{...play,cues:[...play.cues].reverse()}:play,round,easy,hard).base;
  const away=relayAway(seated),swap=round>0;
  const ready=['첫 친구만 화면을 봐요',away];
  return {brief:ready.join(' · '),cues:[relayCue(round,easy)],rules:[relayRule(seated)],
   secret:{kind,ready,readyRule:`${swap?'첫 친구를 바꿔요 · ':''}곧 동작 ${order.length}개가 나와요`,say:`${swap?'첫 친구를 바꿔요. ':''}첫 친구만 화면을 봐요. ${away}.`,sign:easy?'👋':'🤫',order,table:NONE}};
 }
 if(s.kind==='code'){
  const turns=Math.max(2,Math.min(ORDER_WORD.length,Math.ceil(taskSeconds/cueSeconds)));
  const ready=['한 친구가 몸으로 암호를 보내요','모두 뜻을 맞혀요'];
  const cues=Array.from({length:turns},(_,i)=>codeCue(i,round));
  return {brief:ready.join(' · '),cues,rules:cues.map((_,i)=>codeRule(i,easy,hard)),
   secret:{kind,ready,readyRule:hard?'이번에는 암호 표가 없어요 · 기억해서 맞혀요':round>1?'헷갈렸던 암호를 골라 보내요':'무엇을 보낼지는 보내는 친구가 골라요',
    say:round>1?'헷갈렸던 암호를 보내요. 모두 뜻을 맞혀요.':'한 친구가 몸으로 암호를 보내요. 모두 뜻을 맞혀요.',sign:'🔐',order:NONE,table:hard?NONE:codeTable(play)}};
 }
 return null;
}
/** 다음 동작을 맞히는 놀이에서 화면이 큰 글씨·좋은 방법으로 답을 말하지 않게 하는 표시. */
export const guessSecret=(play:PhonePlay,round:number)=>secretKind(play,round)==='guess'?GUESS:undefined;

/** 모둠이 기기 1대로 할 때: 순서는 첫 친구(암호를 보내는 친구)만 보고, 하는 동안에는 가린다. 마친 뒤 받은 순서를 고르고 비교한다. */
export interface DeviceSecret {
 kind:'relay'|'code';/** 이번에 폰을 보는 자리 번호. */ seat:number;/** 폰을 보는 친구를 부르는 말. */ who:string;/** 하는 동안 차례를 알리는 말. */ turn:string;order:readonly string[];table:readonly SecretMove[];
 sign:string;cues:string[];rules:string[];/** 준비 화면 안내 두 줄. */ ready:readonly string[];/** 받은 순서를 고르는 칸의 제목. */ prompt:string;
}
export function deviceSecretRound(source:PhonePlay,round:number,level:string,players:number,seated=false):DeviceSecret|null{
 const play=seatedPlay(source,seated),kind=secretKind(play,round);
 // 혼자 연습할 때는 전할 친구가 없으므로 가리지 않고 익힌다.
 if(players<2||(kind!=='relay'&&kind!=='code'))return null;
 const easy=level==='쉬운 방법',hard=level==='추가 도전',order=phoneMemoryTask(play,round,easy,hard).base,seat=round%players+1;
 if(kind==='relay')return {kind,seat,who:'첫 친구',turn:`이번 첫 친구: ${seat}번 · 마지막 친구까지 차례로 전해요.`,order,table:NONE,sign:easy?'👋':'🤫',cues:[relayCue(round,easy)],rules:[relayRule(seated)],ready:['폰은 첫 친구만 봐요',relayAway(seated)],prompt:'마지막 친구가 본 순서를 골라요'};
 return {kind,seat,who:'보내는 친구',turn:`이번에 보내는 친구: ${seat}번 · 나머지는 뜻을 맞혀요.`,order,table:hard?NONE:codeTable(play),sign:'🔐',cues:['몸으로 암호를 보내요 · 모두 뜻을 맞혀요'],rules:[hard?'암호 표 없이 기억해서 뜻을 맞혀요':'보낸 순서대로 뜻을 말해요'],ready:['폰은 보내는 친구만 봐요','나머지는 화면을 보지 않아요'],prompt:'친구가 보낸 암호를 순서대로 골라요'};
}
