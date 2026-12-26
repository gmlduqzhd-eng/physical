import {withParticle} from './koreanParticle.js';
/**
 * 재미 뼈대(대표 게임 공통 진행). React 없는 순수 함수만 둔다.
 *
 * 한 판의 흐름: demo(시범) → tutorial(연습 판, 점수 안 셈) → play(본게임) → climax(마지막 승부) → result(결과 발표)
 * 선생님 입력·휴대폰 리모컨·키보드는 모두 같은 FunCommand 하나로 들어와 reduce()를 지난다.
 * 시간은 {type:'tick',ms}로만 흐르므로 테스트에서 시간을 그대로 흉내 낼 수 있다.
 */
export const TEAM_NAMES=['청팀','홍팀','황팀','녹팀'] as const;
export const TEAM_COLORS=['#2563eb','#dc2626','#ca8a04','#16a34a'] as const;
export type FunPhase='demo'|'tutorial'|'play'|'climax'|'result';
export type TimedPhase=Exclude<FunPhase,'result'>;
export type SurpriseKind='golden'|'reverse'|'freeze'|'speed';
export const SURPRISE_KINDS:readonly SurpriseKind[]=['golden','reverse','freeze','speed'];
/** 게임마다 쓰는 깜짝 이벤트(본게임·마지막 승부). 빼면 예약도 안 되고 버튼·키보드·리모컨으로도 일으킬 수 없다. */
export type SurpriseAllowance=Partial<Record<'play'|'climax',readonly SurpriseKind[]>>;
/** 단계 이름(TV·리모컨이 같은 말을 쓴다). */
export const FUN_PHASE_LABEL:Readonly<Record<'demo'|'tutorial'|'play'|'climax'|'result',string>>={demo:'시범',tutorial:'연습 판',play:'본게임',climax:'마지막 승부',result:'결과 발표'};
export const SURPRISE_INFO:Readonly<Record<SurpriseKind,{title:string;text:string;icon:string;ms:number}>>={
 golden:{title:'황금 신호!',text:'지금 얻는 점수는 2배예요',icon:'🌟',ms:8000},
 reverse:{title:'거꾸로!',text:'이번엔 거꾸로 해 봐요',icon:'🔄',ms:8000},
 freeze:{title:'모두 얼음!',text:'3초 동안 그대로 멈춰요',icon:'🧊',ms:3000},
 speed:{title:'빨리빨리!',text:'신호가 두 배로 빨라져요',icon:'⚡',ms:8000},
};

/**
 * 선생님 화면·리모컨·키보드가 보내는 명령. 리모컨은 이 모양 그대로 JSON으로 보낸다(parseFunCommand로 검사).
 * - next: 다음 단계로(시범→연습→본게임→마지막 승부→결과)
 * - score: 한 팀 점수 ±, scoreAll: 모든 팀 점수 ±(예: "모두 성공")
 * - event: 깜짝 이벤트 바로 일으키기, combo: 반 전체 콤보 게이지 ±, special: 콤보가 꽉 차면 쓰는 필살기
 */
export type FunCommand=
 |{type:'next'}|{type:'pause'}|{type:'resume'}|{type:'end'}
 /** tag: 게임 화면 부품이 붙이는 출처 표시(예: 빙고 칸 차지 'cell'). 키보드·리모컨 명령에는 없다. */
 |{type:'score';team:number;delta:number;tag?:string}
 |{type:'scoreAll';delta:number}
 |{type:'event';event:SurpriseKind}
 |{type:'combo';delta:number}
 |{type:'special'}
 /** 점수판 켜고 끄기: TV의 '더보기'에서만 보낸다(리모컨으로 받지 않음). 점수판을 고를 수 있는 놀이에서만 듣는다. */
 |{type:'scoreboard';on:boolean}
 /** speaking: 지금 안내하는 말이 나오는 중(말을 덮으며 신호를 넘기지 않게). */
 |{type:'tick';ms:number;speaking?:boolean}
 /** 목표를 이뤄 끝남(엔진 내부용, 리모컨으로 받지 않음). */
 |{type:'finish'};

export interface FunTiming {
 /** 초 단위. demo는 시범 애니메이션 길이(건너뛸 수 있음). climax가 0이면 마지막 승부 없이 본게임 뒤에 바로 결과다. */
 demo:number;tutorial:number;play:number;climax:number;
 /** 신호 하나가 바뀌는 간격(초). 연습 판은 1.6배 느리게, '빨리빨리!' 동안은 절반. */
 cueSeconds:number;
}
export interface ScheduledSurprise {phase:'play'|'climax';atMs:number;kind:SurpriseKind}
export interface FunLogEntry {phase:FunPhase;text:string;
 /** 그때의 신호 번호(필살기처럼 신호 시점이 중요한 기록). */ cue?:number}
/**
 * 점수판을 쓰는지. 값이 없으면 늘 쓰는 놀이다(대표 게임 다섯).
 * on·off: 선생님이 고르는 놀이의 지금 모습. none: 팀도 점수도 없는 놀이라 켤 수 없다.
 */
export type FunScoreboard='on'|'off'|'none';
export interface FunState {
 teams:number;scores:number[];/** 점수판을 고를 수 있거나 없는 놀이에만 있다. */ scoreboard?:FunScoreboard;phase:FunPhase;paused:boolean;
 /** 지금 단계에서 흐른 시간(ms). */ phaseMs:number;
 timing:FunTiming;
 /** 신호 번호. 신호 간격마다 1씩 늘고, 단계가 바뀌면 0으로 돌아간다. */ cueIndex:number;cueMs:number;
 /**
  * 지금 신호의 길이(초). 신호가 시작될 때 한 번 정하고 그 신호가 끝날 때까지 바꾸지 않는다
  * (보스가 바뀌는 순간 6초↔12초로 흔들리지 않게). null이면 아직 정하지 않음, 0이면 게임 기본 간격.
  */
 cueLenSec?:number|null;
 /** 답을 늦게 보여 주는 신호에서 답이 열린 때(그 신호의 cueMs). 없거나 null이면 아직 열리지 않았다. */ answerMs?:number|null;
 combo:number;specials:number;
 /** 지금 깜짝 이벤트. seq는 이벤트마다 1씩 늘어난다(같은 이벤트를 두 번 알리지 않게). */
 event:{kind:SurpriseKind;leftMs:number;seq:number}|null;
 /** 마지막 '거꾸로!'가 걸린 신호 번호(시작 from ~ 끝 to). 차례로 하는 놀이는 이벤트가 끝나도 그 차례의 규칙을 바꾸지 않는다. */ rev?:{phase:FunPhase;from:number;to:number}|null;
 /** 지금까지 일어난 깜짝 이벤트 수(이벤트 번호). */ eventSeq:number;
 /** 다른 이벤트가 진행 중이라 미뤄 둔 예약 이벤트(끝나면 바로 일어난다). */ deferred:SurpriseKind|null;
 /** 끝난 단계마다 보여 준 신호 수(마지막 승부가 본게임 라운드를 이어 셀 때 쓴다). */ phaseCues:Partial<Record<FunPhase,number>>;
 /** true면 시범이 저절로 넘어가지 않는다(움직임 줄이기 설정: 선생님이 직접 넘긴다). */ holdDemo:boolean;
 /** 이 게임이 쓰는 깜짝 이벤트(연습 판은 본게임 목록을 따른다). */ allowedSurprises:Record<'play'|'climax',SurpriseKind[]>;
 surprises:ScheduledSurprise[];
 /** 신호마다 얻은 점수(MVP 동작 고르기용): 'play:3'처럼 단계:신호 번호 → 점수 */
 cueHits:Record<string,number>;
 /** 팀별로 얻은 점수 기록(연습 판 포함): 'play:3:1'처럼 단계:신호 번호:팀 → 점수. −1 정정은 그 팀 기록만 되돌린다. */
 teamHits:Record<string,number>;
 log:FunLogEntry[];
 seed:number;
 /** 어떻게 끝났는지: 시간이 다 됨 / 목표 달성 / 선생님이 끝냄. */
 endedBy:'time'|'goal'|'teacher'|null;
 /** 본게임을 이만큼도 하지 않고 끝내면 연습만 한 판으로 본다(ms). 저절로 기록하는 선생님 화면만 정해 둔다. */ minMainMs?:number;
 /** 본게임(play)을 한 시간(ms). 다음 단계로 넘어갈 때 적는다. */ mainMs?:number;
 /** 본게임에 들어가자마자 끝낸 판인지. */ cut?:boolean;
}

export const COMBO_PER_POINT=12,COMBO_MAX=100;
const ORDER:FunPhase[]=['demo','tutorial','play','climax','result'];

/** 같은 seed면 같은 수열(mulberry32). */
export function seededRandom(seed:number):()=>number{
 let a=seed>>>0;
 return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
/**
 * 본게임·마지막 승부마다 깜짝 이벤트가 일어날 시점을 정한다. 본게임에는 1~2번(한 판에 한 번은 꼭 나오게), 마지막 승부에는 0~2번이다.
 * 처음 20%와 단계 끝(SURPRISE_ROOM_MS)에는 일어나지 않고, 두 이벤트 사이는 10초 이상 띄운다. '얼음'은 마지막 승부에 넣지 않는다.
 */
/** 단계가 이만큼 남으면 새 깜짝 이벤트를 시작하지 않는다: 이벤트를 다 해 볼 시간이 있고, 마지막 승부에서는 '10초 남았어요'와 수 세기에 말이 잘리지 않게. */
export const SURPRISE_ROOM_MS:Readonly<Record<'play'|'climax',number>>={play:8000,climax:14_000};
export function scheduleSurprises(seed:number,roundSeconds:number,phase:'play'|'climax'='play',allowed:readonly SurpriseKind[]=SURPRISE_KINDS):ScheduledSurprise[]{
 const rnd=seededRandom(seed*31+(phase==='play'?7:13));
 const lengthMs=roundSeconds*1000,start=lengthMs*0.2,end=lengthMs-SURPRISE_ROOM_MS[phase];
 const kinds=SURPRISE_KINDS.filter(k=>(phase==='play'||k!=='freeze')&&allowed.includes(k));
 if(end-start<4000||!kinds.length)return [];
 const count=Math.max(phase==='play'?1:0,Math.floor(rnd()*3));
 const out:ScheduledSurprise[]=[];
 for(let i=0;i<count;i++){
  const atMs=Math.round(start+rnd()*(end-start));
  if(out.some(s=>Math.abs(s.atMs-atMs)<10000))continue;
  out.push({phase,atMs,kind:kinds[Math.floor(rnd()*kinds.length)]});
 }
 return out.sort((a,b)=>a.atMs-b.atMs);
}

/** 게임이 정한 목록(없으면 모두). 마지막 승부에는 '얼음'을 넣지 않는다. */
export function resolveSurprises(allow?:SurpriseAllowance):Record<'play'|'climax',SurpriseKind[]>{
 const pick=(phase:'play'|'climax')=>SURPRISE_KINDS.filter(k=>(allow?.[phase]??SURPRISE_KINDS).includes(k)&&(phase==='play'||k!=='freeze'));
 return {play:pick('play'),climax:pick('climax')};
}
/** 점수판이 화면에 있는지. 없는 동안에는 점수 명령을 받지 않는다(보이지 않는 점수가 오르지 않게). */
export const showsScores=(s:Pick<FunState,'scoreboard'>)=>s.scoreboard!=='off'&&s.scoreboard!=='none';
/** 결과에서 점수를 말해도 되는 판인지. 점수판을 고르는 놀이는 켜 두고 점수를 준 판만 그렇다('0점', '비겼어요'가 나오지 않게). */
export const hasScores=(s:Pick<FunState,'scoreboard'|'scores'>)=>!s.scoreboard||s.scoreboard==='on'&&s.scores.some(v=>v!==0);
/** 황금 신호는 '점수 2배'라 점수판이 없으면 뜻이 없다. */
const withoutGolden=(kinds:readonly SurpriseKind[])=>kinds.filter(k=>k!=='golden');
/** 지금 단계에서 일으킬 수 있는 깜짝 이벤트(시범·결과는 없음, 연습 판은 본게임 목록). */
export function surprisesNow(s:FunState):SurpriseKind[]{
 const kinds=s.phase==='climax'?s.allowedSurprises.climax:s.phase==='play'||s.phase==='tutorial'?s.allowedSurprises.play:[];
 return showsScores(s)?kinds:withoutGolden(kinds);
}
/** 판마다 저절로 일어날 깜짝 이벤트. 때는 씨앗으로 정해져, 점수판을 켜고 꺼도 그대로이고 무엇이 나오는지만 달라진다. */
const planSurprises=(s:Pick<FunState,'seed'|'timing'|'allowedSurprises'|'scoreboard'>)=>(['play','climax'] as const).flatMap(p=>scheduleSurprises(s.seed,s.timing[p],p,showsScores(s)?s.allowedSurprises[p]:withoutGolden(s.allowedSurprises[p])));
export function createFunState(opts:{teams:number;timing:FunTiming;seed?:number;skipDemo?:boolean;holdDemo?:boolean;surprises?:SurpriseAllowance;minMainMs?:number;scoreboard?:FunScoreboard}):FunState{
 const teams=Math.min(4,Math.max(1,Math.round(opts.teams)));
 const seed=opts.seed??1;
 const allowedSurprises=resolveSurprises(opts.surprises);
 return {
  teams,scores:Array(teams).fill(0),...(opts.scoreboard?{scoreboard:opts.scoreboard}:{}),phase:opts.skipDemo?'tutorial':'demo',paused:false,phaseMs:0,timing:opts.timing,
  cueIndex:0,cueMs:0,cueLenSec:null,combo:0,specials:0,event:null,eventSeq:0,deferred:null,phaseCues:{},holdDemo:!!opts.holdDemo,...(opts.minMainMs?{minMainMs:opts.minMainMs}:{}),allowedSurprises,
  surprises:planSurprises({seed,timing:opts.timing,allowedSurprises,scoreboard:opts.scoreboard}),
  cueHits:{},teamHits:{},log:[],seed,endedBy:null,
 };
}

export const phaseSeconds=(s:FunState,phase:FunPhase=s.phase)=>phase==='result'?0:s.timing[phase];
/** 지금 단계의 남은 초(올림). */
export const secondsLeft=(s:FunState)=>s.phase==='result'?0:Math.max(0,Math.ceil((phaseSeconds(s)*1000-s.phaseMs)/1000));
/**
 * 게임이 엔진에 건네는 선택 규칙(상태에 넣지 않는 함수라 저장·이어 하기와 상관없다).
 * mustShow: 단계가 거의 끝났어도 꼭 보여 줘야 하는 다음 신호인지(예: '눈 떠요').
 * roomSeconds: 이 신호를 시작하려면 단계에 남아 있어야 하는 시간(예: '눈 감기'는 '눈 떠요'까지 갈 수 있을 때만). 모자라면 하던 신호로 끝까지 간다.
 * wholeTurns: 신호 수가 정해진 놀이(라운드·모둠 발표)인지. '얼음'이나 말을 기다리는 동안 단계 시계도 멈춰, 마지막 차례가 짧아지거나 빠지지 않는다.
 * cueSeconds: 지금 신호만 다른 길이로 보여 줄 때(예: '10초 달리기'는 12초). 없으면 게임 기본 간격.
 * lateAnswer: 지금 신호가 답을 늦게 보여 주는 신호인지(신호 대장의 함정). 엔진이 답을 열 때(answerMs)를 정하고, 답을 볼 시간을 지켜 준다.
 */
export interface FunHooks {lateAnswer?:(s:FunState)=>boolean;cueSeconds?:(s:FunState)=>number|undefined;mustShow?:(next:FunState)=>boolean;roomSeconds?:(next:FunState)=>number|undefined;wholeTurns?:boolean;
 /** 지금 신호에 이 깜짝 이벤트가 맞는지(아니면 예약된 이벤트는 맞는 신호까지 미룬다). 없으면 늘 맞음. */ allowsEvent?:(s:FunState,kind:SurpriseKind)=>boolean}
/** 지금 신호 간격(ms). 연습 판은 느리게, '빨리빨리!' 동안은 빠르게. cueSeconds를 주면 그 신호만 그 길이로. */
export function cueIntervalMs(s:FunState,cueSeconds?:number):number{
 const base=typeof cueSeconds==='number'&&Number.isFinite(cueSeconds)&&cueSeconds>0?cueSeconds:s.timing.cueSeconds;
 let ms=base*1000;
 if(s.phase==='tutorial')ms*=1.6;
 if(s.event?.kind==='speed')ms/=2;
 return Math.max(1500,ms);
}
/** 안내하는 말이 나오는 동안 신호를 더 붙들어 두는 가장 긴 시간(말이 끝났다는 알림이 오지 않는 기기에서도 놀이가 멈추지 않게). */
export const CUE_WAIT_MAX_MS=3000;
/**
 * 답을 늦게 보여 주는 신호: 앞의 60%가 지나면 답을 연다. 신호를 읽는 말이 아직 나오는 중이면 말이 끝날 때까지(가장 길게 ANSWER_WAIT_MS) 기다린다.
 * 연 답은 ANSWER_SHOW_MS 동안은 꼭 보인다: '빨리빨리!'로 신호가 짧아졌거나 말이 길었으면 신호가 그만큼 늦게 넘어간다.
 */
export const ANSWER_AT=0.6,ANSWER_SHOW_MS=1300,ANSWER_WAIT_MS=2000;
/** 단계가 이보다 적게 남으면 새 신호를 내지 않고 하던 신호로 끝까지 간다: 새 신호를 다 읽기 전에 단계가 바뀌거나 '다섯, 넷…'이 시작되지 않게. */
export const LAST_NEW_CUE_MS:Readonly<Record<'tutorial'|'play'|'climax',number>>={tutorial:3000,play:4000,climax:7000};
/** 이보다 긴 신호(한 차례가 신호 하나인 놀이)는 말을 기다려 늘리지 않는다: 차례 수가 줄지 않게, 대신 이벤트가 차례 끝에 걸치지 않게 한다. */
const LONG_CUE_MS=12_000,LONG_CUE_EVENT_ROOM_MS=3000;
export const isScoringPhase=(s:FunState)=>s.phase==='play'||s.phase==='climax';
/** 마지막 10초 강조(마지막 승부에서만). */
export const isFinalCountdown=(s:FunState)=>s.phase==='climax'&&!s.paused&&secondsLeft(s)<=10&&secondsLeft(s)>0;
export const reversed=(s:FunState)=>s.event?.kind==='reverse';
export const frozen=(s:FunState)=>s.event?.kind==='freeze';
/**
 * '거꾸로!'가 이 차례(turnOf로 묶은 신호들)에 걸렸는지. mid=차례 도중에 시작됨, start=앞 차례에서 이어져 처음부터 거꾸로.
 * 한 번 걸리면 이벤트 시간이 끝나도 그 차례가 끝날 때까지 그대로다(도중에 규칙이 되돌아가면 무엇이 맞는지 알 수 없다).
 */
export function reverseIn(s:Pick<FunState,'phase'|'rev'>,at:{phase:FunPhase;index:number;reversed?:boolean},turnOf:(index:number)=>number=i=>i):'mid'|'start'|null{
 const r=s.rev;
 if(r&&r.phase===at.phase&&s.phase===at.phase){
  const turn=turnOf(at.index),from=turnOf(r.from),to=turnOf(r.to);
  if(turn===from)return 'mid';
  if(turn>from&&turn<=to)return 'start';
 }
 return at.reversed?'start':null;
}
export const comboFull=(s:FunState)=>s.combo>=COMBO_MAX;

function enter(s:FunState,phase:FunPhase,text:string):FunState{
 // 보여 준 신호 수: 지금 신호가 한 번도 보이지 않았으면(시간 0ms에서 단계가 끝남) 세지 않는다.
 const shown=s.cueMs>0?s.cueIndex+1:s.cueIndex;
 const next:FunState={...s,phase,phaseMs:0,cueIndex:0,cueMs:0,cueLenSec:null,...(s.answerMs==null?{}:{answerMs:null}),event:null,rev:null,deferred:null,phaseCues:{...s.phaseCues,[s.phase]:shown},log:[...s.log,{phase,text}],...(s.phase==='play'?{mainMs:s.phaseMs}:{})};
 // 연습 판에서 누른 점수는 본게임에 들어가면 0부터 다시 센다.
 if(phase==='play')return {...next,scores:Array(s.teams).fill(0),combo:0,specials:0,cueHits:{},teamHits:{}};
 return next;
}
const PHASE_TEXT:Record<FunPhase,string>={demo:'시범을 봐요',tutorial:'연습 판 시작',play:'본게임 시작',climax:`${FUN_PHASE_LABEL.climax}!`,result:FUN_PHASE_LABEL.result};
/** 다음 단계. 마지막 승부가 없는 놀이(0초)는 본게임 뒤가 결과다. */
export const nextPhase=(s:Pick<FunState,'phase'|'timing'>):FunPhase=>{const to=ORDER[Math.min(ORDER.length-1,ORDER.indexOf(s.phase)+1)];return to==='climax'&&!s.timing.climax?'result':to;};

function applyScore(s:FunState,team:number,delta:number):FunState{
 if(!Number.isInteger(team)||team<0||team>=s.teams||!Number.isFinite(delta)||delta===0)return s;
 const d=Math.round(delta)*(delta>0&&s.event?.kind==='golden'?2:1);
 const scores=s.scores.map((v,i)=>i===team?v+d:v);
 const combo=d>0?Math.min(COMBO_MAX,s.combo+COMBO_PER_POINT*d):s.combo;
 const key=`${s.phase}:${s.cueIndex}`,tkey=`${key}:${team}`;
 let cueHits=s.cueHits,teamHits:Record<string,number>;
 if(d>0){
  teamHits={...s.teamHits,[tkey]:(s.teamHits[tkey]??0)+d};
  if(isScoringPhase(s))cueHits={...s.cueHits,[key]:(s.cueHits[key]??0)+d};
 }else{
  // −1 정정: 이 팀이 가장 최근에 얻은 신호 점수부터 되돌린다(다른 팀 기록은 그대로). 보스 HP·순서 길이도 함께 돌아간다.
  const back=takeBackTeamHits(s.teamHits,team,-d);
  teamHits=back.teamHits;
  if(back.taken.length){cueHits={...s.cueHits};for(const [k,n] of back.taken){if(!(k in cueHits))continue;cueHits[k]-=n;if(cueHits[k]<=0)delete cueHits[k];}}
 }
 return {...s,scores,combo,cueHits,teamHits};
}
/** 한 팀의 기록에서 최근 신호부터 n점을 되돌린다. taken: 되돌린 '단계:신호 번호'와 점수. */
export function takeBackTeamHits(hits:Readonly<Record<string,number>>,team:number,n:number):{teamHits:Record<string,number>;taken:[string,number][]}{
 const out={...hits},taken:[string,number][]=[];
 const mine=Object.keys(out).filter(k=>k.endsWith(`:${team}`)).sort((a,b)=>hitOrder(b)-hitOrder(a));
 for(const key of mine){
  if(n<=0)break;
  const take=Math.min(n,out[key]);out[key]-=take;n-=take;
  if(out[key]<=0)delete out[key];
  if(take>0)taken.push([key.split(':').slice(0,2).join(':'),take]);
 }
 return {teamHits:out,taken};
}
const PHASE_RANK:Record<string,number>={tutorial:0,play:1,climax:2};
const hitOrder=(key:string)=>{const [p,i]=key.split(':');return (PHASE_RANK[p]??0)*1e6+Number(i);};
/** 최근 신호부터 n점을 되돌린다. 0이 된 신호는 지운다. */
export function takeBackHits(hits:Readonly<Record<string,number>>,n:number):Record<string,number>{
 const out={...hits};
 for(const key of Object.keys(out).sort((a,b)=>hitOrder(b)-hitOrder(a))){
  if(n<=0)break;
  const take=Math.min(n,out[key]);out[key]-=take;n-=take;
  if(out[key]<=0)delete out[key];
 }
 return out;
}
/**
 * 그 신호가 나오기 바로 전의 상태(그 앞 신호들에서 얻은 점수·필살기만). 결과 화면의 'MVP 동작'처럼
 * 지난 신호를 다시 그릴 때 쓴다(보스전: 그때 싸우던 보스의 약점).
 */
export function stateBeforeCue(s:FunState,at:{phase:'tutorial'|'play'|'climax';index:number}):FunState{
 const limit=(PHASE_RANK[at.phase]??0)*1e6+at.index;
 const cueHits=Object.fromEntries(Object.entries(s.cueHits).filter(([k])=>hitOrder(k)<limit));
 // 연습 판 필살기는 본게임에 들어가며 사라지므로 세지 않는다.
 const specials=s.log.filter(e=>(e.text===SPECIAL_TEXT||e.text===LEGACY_SPECIAL_TEXT)&&e.cue!==undefined&&e.phase!=='tutorial'&&(PHASE_RANK[e.phase]??-1)*1e6+e.cue<limit).length;
 return {...s,cueHits,specials};
}
const SPECIAL_TEXT='한 방 공격!';
/** 이름을 바꾸기 전에 저장된 '이어 할 판'의 기록(같은 탭에서 이어 하면 그대로 남아 있다). */
const LEGACY_SPECIAL_TEXT='필살기!';
/** 본게임까지 갔는지(연습만 하고 끝났으면 false: 우승 팀을 정하지 않는다). */
export const reachedPlay=(s:FunState)=>!s.cut&&s.log.some(e=>e.phase==='play');
/** 점수·이벤트를 받는 때인지: 일시정지 중·시범·결과에는 받지 않는다. */
export const acceptsPlayInput=(s:FunState)=>!s.paused&&(s.phase==='tutorial'||s.phase==='play'||s.phase==='climax');
const acceptsScore=(s:FunState)=>acceptsPlayInput(s)&&showsScores(s);

/**
 * 게임마다 버튼에 걸어 둔 규칙(예: 기억 릴레이 '성공'은 한 차례에 한 번)을 키보드·리모컨에도 똑같이 적용하는 문지기.
 * 명령을 그대로/바꿔서 돌려주거나, 받지 않을 명령이면 null을 돌려준다.
 */
export type FunCommandGate=(s:FunState,cmd:FunCommand)=>FunCommand|null;
/** 문지기를 지난 뒤 reduce. tick·next 같은 진행 명령은 문지기를 거치지 않는다. */
export function reduceGated(s:FunState,cmd:FunCommand,gate?:FunCommandGate,hooks?:FunHooks):FunState{
 if(gate&&(cmd.type==='score'||cmd.type==='scoreAll'||cmd.type==='event'||cmd.type==='special'||cmd.type==='combo')){
  const passed=gate(s,cmd);
  return passed?reduce(s,passed,hooks):s;
 }
 return reduce(s,cmd,hooks);
}

const noScores=(s:FunState)=>({scores:Array(s.teams).fill(0) as number[],cueHits:{},teamHits:{},combo:0,specials:0});
/** 본게임과 마지막 승부를 더해도 정한 시간(minMainMs)이 안 됐는지. ⏭로 빠르게 넘긴 판도 끝내기로 끝낸 판과 똑같이 본다. */
const tooShort=(s:FunState)=>(s.phase==='play'?s.phaseMs:s.phase==='climax'?(s.mainMs??Infinity)+s.phaseMs:Infinity)<(s.minMainMs??0);
export function reduce(s:FunState,cmd:FunCommand,hooks?:FunHooks):FunState{
 if(s.phase==='result')return s;
 switch(cmd.type){
  case 'next':{
   const to=nextPhase(s),next=enter(s,to,PHASE_TEXT[to]);
   return to==='result'&&tooShort(s)?{...next,...noScores(s),cut:true}:next;
  }
  case 'end':{
   const ended:FunState={...enter(s,'result',PHASE_TEXT.result),endedBy:'teacher' as const};
   // 연습 판·시범에서 끝내거나 본게임에 들어가자마자 끝내면 그 점수는 결과에 넣지 않는다.
   const cut=tooShort(s);
   if(cut)ended.cut=true;
   return isScoringPhase(s)&&!cut?ended:{...ended,...noScores(s)};
  }
  case 'finish':return isScoringPhase(s)?{...enter(s,'result',PHASE_TEXT.result),endedBy:'goal'}:s;
  case 'pause':return s.paused?s:{...s,paused:true};
  case 'resume':return s.paused?{...s,paused:false}:s;
  // 일시정지 중·시범에는 점수·이벤트·필살기를 받지 않는다(버튼이 꺼진 것과 같은 규칙). 점수판이 꺼져 있을 때도 점수는 받지 않는다.
  case 'score':return acceptsScore(s)?applyScore(s,cmd.team,cmd.delta):s;
  case 'scoreAll':{if(!acceptsScore(s))return s;let n=s;for(let t=0;t<s.teams;t++)n=applyScore(n,t,cmd.delta);return n;}
  case 'combo':return acceptsScore(s)&&Number.isFinite(cmd.delta)?{...s,combo:Math.max(0,Math.min(COMBO_MAX,s.combo+Math.round(cmd.delta)))}:s;
  case 'special':return acceptsScore(s)&&comboFull(s)?{...s,combo:0,specials:s.specials+1,log:[...s.log,{phase:s.phase,text:SPECIAL_TEXT,cue:s.cueIndex}]}:s;
  case 'event':{
   // 다른 이벤트가 진행 중이면 덮어쓰지 않는다.
   if(!surprisesNow(s).includes(cmd.event)||!acceptsPlayInput(s)||s.event)return s;
   return startEvent(s,cmd.event);
  }
  // 끄면 점수는 지우지 않고 감추기만 한다(잘못 눌렀으면 다시 켜면 된다). 하던 황금 신호는 뜻이 없어져 끝낸다.
  case 'scoreboard':{
   if(!s.scoreboard||s.scoreboard==='none'||(s.scoreboard==='on')===cmd.on)return s;
   const n:FunState={...s,scoreboard:cmd.on?'on':'off'};n.surprises=planSurprises(n);
   return cmd.on?n:{...n,event:s.event?.kind==='golden'?null:s.event,deferred:s.deferred==='golden'?null:s.deferred};
  }
  case 'tick':return tick(s,cmd.ms,hooks,!!cmd.speaking);
 }
}

function startEvent(s:FunState,kind:SurpriseKind):FunState{
 const seq=s.eventSeq+1;
 return {...s,eventSeq:seq,event:{kind,leftMs:SURPRISE_INFO[kind].ms,seq},rev:kind==='reverse'?{phase:s.phase,from:s.cueIndex,to:s.cueIndex}:s.rev,log:[...s.log,{phase:s.phase,text:SURPRISE_INFO[kind].title}]};
}

/** 신호 시간은 다 됐지만 안내하는 말이 끝나기를 기다리는 중인지. */
function waitingForSpeech(s:FunState):boolean{
 if(s.cueLenSec===null||s.cueLenSec===undefined)return false;
 const interval=cueIntervalMs(s,s.cueLenSec||undefined),over=s.cueMs-interval;
 return over>=0&&interval<=LONG_CUE_MS&&over<CUE_WAIT_MAX_MS;
}
function tick(s:FunState,ms:number,hooks?:FunHooks,speaking=false):FunState{
 if(s.paused||s.phase==='result'||!Number.isFinite(ms)||ms<=0)return s;
 // 움직임 줄이기: 시범은 선생님이 넘길 때까지 기다린다.
 if(s.phase==='demo'&&s.holdDemo)return s;
 const step=Math.min(ms,1000);
 // 얼음 동안에는 신호 시간이 흐르지 않는다(얼음이 풀리면 그 신호를 이어서 보여 준다).
 const held=!!hooks?.wholeTurns&&s.phase!=='demo'&&(frozen(s)||speaking&&waitingForSpeech(s));
 let n:FunState={...s,phaseMs:s.phaseMs+(held?0:step),cueMs:s.cueMs+(frozen(s)?0:step)};
 if(n.event){const leftMs=n.event.leftMs-step;n={...n,event:leftMs>0?{...n.event,leftMs}:null};}
 // 예약된 깜짝 이벤트. 다른 이벤트가 진행 중이거나 안내하는 말이 나오는 중이면 미뤘다가 끝나자마자 일으킨다(단계 끝에는 일으키지 않음).
 // 지금 신호에 맞지 않는 이벤트(예: 숫자 카드의 '거꾸로!')도 맞는 신호가 올 때까지 미룬다.
 if(isScoringPhase(n)){
  const interval=cueIntervalMs(n,n.cueLenSec||undefined);
  const fits=(kind:SurpriseKind)=>!speaking&&(interval<=LONG_CUE_MS||interval-n.cueMs>=LONG_CUE_EVENT_ROOM_MS)&&(hooks?.allowsEvent?.(n,kind)??true);
  const due=n.surprises.find(x=>x.phase===n.phase&&x.atMs>s.phaseMs&&x.atMs<=n.phaseMs);
  if(due){if(n.event||!fits(due.kind))n={...n,deferred:due.kind};else n=startEvent(n,due.kind);}
  else if(!n.event&&n.deferred){
   const left=phaseSeconds(n)*1000-n.phaseMs;
   if(left<=SURPRISE_ROOM_MS[n.phase as 'play'|'climax'])n={...n,deferred:null};
   else if(fits(n.deferred))n=startEvent({...n,deferred:null},n.deferred);
  }
 }
 // 신호 길이는 그 신호가 시작될 때 한 번 정한다(신호 도중에 상태가 바뀌어도 길이는 그대로).
 // 얼음 동안에는 정하지 않는다('얼음!' 신호에는 길이가 없어 0으로 굳으면 12초 신호가 6초가 된다).
 if((n.cueLenSec===null||n.cueLenSec===undefined)&&!frozen(n)){const sec=hooks?.cueSeconds?.(n);n={...n,cueLenSec:typeof sec==='number'&&Number.isFinite(sec)&&sec>0?sec:0};}
 // 답을 늦게 보여 주는 신호: 답을 열 때가 됐으면 연다. 한번 열면 그 신호가 끝날 때까지 그대로다.
 const late=!!hooks?.lateAnswer?.(n);
 if(late&&!frozen(n)&&n.answerMs==null){
  const at=cueIntervalMs(n,n.cueLenSec||undefined)*ANSWER_AT;
  if(n.cueMs>=at&&(!speaking||n.cueMs>=at+ANSWER_WAIT_MS))n={...n,answerMs:n.cueMs};
 }
 // 답을 아직 보여 주지 못했거나 막 보여 줬으면 신호도 단계도 넘기지 않는다(답은 늦더라도 꼭 나온다).
 const unread=late&&(n.answerMs==null||n.cueMs-n.answerMs<ANSWER_SHOW_MS);
 // 얼음 동안에는 신호를 넘기지 않는다. 넘길 때 남은 시간은 다음 신호로 이어 준다(틱이 조금씩 늦어도 신호가 밀리지 않는다).
 // 이번 틱에 단계가 끝나면 신호를 넘기지 않는다(단계 끝에서 0초짜리 신호가 '보여 준 신호'로 세지지 않게).
 // 연습 판·본게임 끝에서도 하던 말은 마저 한다(버튼으로 막 일으킨 이벤트나 '눈 떠요!'가 호루라기에 잘리지 않게).
 const past=n.phaseMs-phaseSeconds(n)*1000;
 if(past>=0&&(unread||speaking&&(n.phase==='tutorial'||n.phase==='play')&&past<CUE_WAIT_MAX_MS))return n;
 if(past>=0){const to=nextPhase(n);n=enter(n,to,PHASE_TEXT[to]);if(to==='result')n={...n,endedBy:'time'};return n;}
 if(!frozen(n)){
  const interval=cueIntervalMs(n,n.cueLenSec||undefined),over=n.cueMs-interval;
  if(over>=0){
   // 말을 다 듣고 움직일 수 있게: 안내가 나오는 중이면 잠깐 더 기다렸다가 넘긴다. 방금 이벤트가 시작됐으면 그 말부터 한다.
   const wait=unread||n.eventSeq!==s.eventSeq||speaking&&interval<=LONG_CUE_MS&&over<CUE_WAIT_MAX_MS;
   const next:FunState={...n,cueIndex:n.cueIndex+1,cueMs:Math.min(over,step,interval-1),cueLenSec:null,...(n.answerMs==null?{}:{answerMs:null})};
   const left=phaseSeconds(n)*1000-n.phaseMs,room=(hooks?.roomSeconds?.(next)??0)*1000*(n.phase==='tutorial'?1.6:1);
   const tooLate=n.phase!=='demo'&&n.phase!=='result'&&(left<room||left<LAST_NEW_CUE_MS[n.phase]&&!hooks?.mustShow?.(next));
   if(!wait&&!tooLate)n=next;
  }
 }
 if(n.event?.kind==='reverse'&&n.rev&&n.rev.to!==n.cueIndex)n={...n,rev:{...n.rev,to:n.cueIndex}};
 return n;
}

/**
 * 저장해 둔 진행 상태(새로고침 이어 하기)를 검사해 되살린다. 모양이 틀리거나 게임 시간이 바뀌었으면 null.
 * 되살린 판은 일시정지로 시작한다(그사이 흐른 시간은 세지 않고, 선생님이 다시 시작을 누른다).
 */
export function restoreFunState(raw:unknown,expect:{timing:FunTiming;teams:number}):FunState|null{
 if(!raw||typeof raw!=='object')return null;
 const v=raw as Partial<FunState>;
 const num=(x:unknown)=>typeof x==='number'&&Number.isFinite(x);
 const phases:FunPhase[]=['demo','tutorial','play','climax','result'];
 if(v.teams!==expect.teams||!Array.isArray(v.scores)||v.scores.length!==expect.teams||!v.scores.every(num))return null;
 if(!phases.includes(v.phase as FunPhase)||!num(v.phaseMs)||!num(v.cueIndex)||!num(v.cueMs)||!num(v.combo)||!num(v.specials)||!num(v.seed))return null;
 if(!v.timing||JSON.stringify(v.timing)!==JSON.stringify(expect.timing))return null;
 if(!v.cueHits||typeof v.cueHits!=='object'||!Object.values(v.cueHits).every(num))return null;
 if(!Array.isArray(v.log)||!v.log.every(e=>!!e&&typeof e==='object'&&phases.includes((e as FunLogEntry).phase)&&typeof (e as FunLogEntry).text==='string'))return null;
 const kinds=(x:unknown)=>Array.isArray(x)&&x.every(k=>SURPRISE_KINDS.includes(k as SurpriseKind));
 const allowed=v.allowedSurprises as unknown;
 if(!allowed||typeof allowed!=='object'||!kinds((allowed as Record<string,unknown>).play)||!kinds((allowed as Record<string,unknown>).climax))return null;
 if(!Array.isArray(v.surprises)||!v.surprises.every(x=>!!x&&typeof x==='object'&&(x.phase==='play'||x.phase==='climax')&&num(x.atMs)&&SURPRISE_KINDS.includes(x.kind)))return null;
 const teamHits=v.teamHits===undefined?{}:v.teamHits;
 if(!teamHits||typeof teamHits!=='object'||!Object.values(teamHits).every(num))return null;
 if(v.scoreboard!==undefined&&!['on','off','none'].includes(v.scoreboard))return null;
 const s=v as FunState,r=s.rev;
 const rev=r&&typeof r==='object'&&phases.includes(r.phase)&&num(r.from)&&num(r.to)?r:null;
 return {...s,rev,teamHits,eventSeq:num(s.eventSeq)?s.eventSeq:0,deferred:null,phaseCues:s.phaseCues&&typeof s.phaseCues==='object'?s.phaseCues:{},
  cueLenSec:null,...(s.answerMs===undefined?{}:{answerMs:num(s.answerMs)?s.answerMs:null}),event:null,paused:s.phase!=='demo'&&s.phase!=='result',endedBy:s.endedBy??null};
}

/** 리모컨 등 바깥에서 온 값이 올바른 명령인지 검사한다. 틀리면 null. tick은 바깥에서 받지 않는다. */
export function parseFunCommand(raw:unknown):Exclude<FunCommand,{type:'tick'}|{type:'finish'}>|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const v=raw as Record<string,unknown>;
 const int=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max;
 switch(v.type){
  case 'next':case 'pause':case 'resume':case 'end':case 'special':return {type:v.type};
  case 'score':return int(v.team,0,3)&&int(v.delta,-5,5)&&v.delta!==0?{type:'score',team:v.team as number,delta:v.delta as number}:null;
  case 'scoreAll':return int(v.delta,-5,5)&&v.delta!==0?{type:'scoreAll',delta:v.delta as number}:null;
  case 'combo':return int(v.delta,-100,100)?{type:'combo',delta:v.delta as number}:null;
  case 'event':return SURPRISE_KINDS.includes(v.event as SurpriseKind)?{type:'event',event:v.event as SurpriseKind}:null;
  default:return null;
 }
}

export interface ResultSummary {
 winners:number[];tie:boolean;
 /** 연습 판까지만 하고 끝남: 우승 팀·순위를 보여 주지 않는다. */ practiceOnly:boolean;ranking:{team:number;score:number;rank:number}[];
 /** 점수를 가장 많이 얻은 신호(없으면 null). 모듈이 이 신호의 동작 이름을 MVP 동작으로 보여 준다. */
 mvpCue:{phase:'play'|'climax';index:number}|null;
 conceptLine:string;question:string;nextChallenge:string;
 headline:string;
}
/** 결과 발표 내용. 우승 팀(동점 포함), MVP 신호(가장 많이 성공한 신호 번호), 배운 개념, 돌아보기 질문, 다음 도전. */
export function resultSummary(s:FunState,game:{concept:string;reflection:string;nextChallenge:string}):ResultSummary{
 const max=Math.max(...s.scores);
 const winners=s.scores.map((v,i)=>v===max?i:-1).filter(i=>i>=0);
 const sorted=[...s.scores.keys()].sort((a,b)=>s.scores[b]-s.scores[a]);
 const ranking=sorted.map(team=>({team,score:s.scores[team],rank:1+s.scores.filter(v=>v>s.scores[team]).length}));
 const hits=Object.entries(s.cueHits).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const top=hits[0]?.[0].split(':');
 const tie=winners.length>1;
 const practiceOnly=!reachedPlay(s);
 const together=s.endedBy==='teacher'?'여기까지 함께 했어요!':'모두 함께 끝까지 했어요!';
 const headline=practiceOnly?'연습만 했어요 · 본게임은 다음에 해요'
  :!hasScores(s)?together
  :s.teams===1?`우리 반 ${s.scores[0]}점!`
  :tie?(max===0?together:`${winners.map(i=>TEAM_NAMES[i]).join('·')} 공동 우승!`)
  :`${TEAM_NAMES[winners[0]]} 우승!`;
 return {
  winners:practiceOnly||!hasScores(s)?[]:winners,tie:practiceOnly||!hasScores(s)?false:tie,practiceOnly,ranking,mvpCue:hasScores(s)&&top&&(top[0]==='play'||top[0]==='climax')?{phase:top[0],index:Number(top[1])}:null,headline,
  conceptLine:`오늘 우리는 ${withParticle(game.concept,'을를')} 연습했어요.`,
  question:game.reflection,nextChallenge:game.nextChallenge,
 };
}
