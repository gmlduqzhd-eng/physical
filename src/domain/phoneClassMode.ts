import type {GameResultDetails} from './gameResultDetails.js';
import {PHONE_PLAY_BY_ID,phoneSequence,type PhonePlay} from './phonePlayCatalog.js';
import {phoneRoles,phoneRoundCues,phoneTeamMotion} from './phonePlayProgression.js';
import {phoneFillOptions,phoneMemoryTask,seatedPlay,withSeatedRound} from './phoneTaskRules.js';
import {adaptClassicPlay,classicClassCues,isClassicPlay} from './phonePlayClassicsMode.js';
import {classSecretRound,CODE_TURN_MS,guessSecret,secretKind,type ClassSecret} from './phonePlaySecret.js';

// Whole-class mode for the 100 no-equipment plays: one teacher screen, no student devices.
export const CLASS_TASK_SECONDS=[30,45,60,90] as const;
export const CLASS_DEFAULT_SECONDS=45;
export const CLASS_COUNTDOWN_MS=3000;
export const CLASS_BRIEF_MS=6000;
export const CLASS_MEMORY_BRIEF_MS=9000;
export const CLASS_CUE_MS=6000;
export type ClassOutcome='all'|'some'|'rest';
export const classTaskSeconds=(value:number)=>(CLASS_TASK_SECONDS as readonly number[]).includes(value)?value:CLASS_DEFAULT_SECONDS;
/** 기억 놀이와 고를 것이 있는 판단 놀이는 안내 시간을 길게 둔다. */
export function classPhaseMs(phase:string,taskSeconds:number,memory:boolean){
 return phase==='rules'?CLASS_RULES_MS:phase==='countdown'?CLASS_COUNTDOWN_MS:phase==='brief'?(memory?CLASS_MEMORY_BRIEF_MS:CLASS_BRIEF_MS):phase==='active'?classTaskSeconds(taskSeconds)*1000:0;
}
/** Movement time of the three tasks, which is what the class actually spends moving. */
export const classMovementSeconds=(taskSeconds:number)=>classTaskSeconds(taskSeconds)*3;
/** 규칙 보기부터 끝 화면까지 걸리는 시간(분, 반올림): 움직이는 시간에 안내와 넘기는 시간 40초쯤을 더한다. 처음 고른 시간(45초)이면 활동 자료의 3분과 같다. */
export const classRunMinutes=(taskSeconds:number)=>Math.max(1,Math.round((classMovementSeconds(taskSeconds)+40)/60));
/**
 * One confirmation for the whole class. It keeps the existing scale (100 per task, 50 for a partial task)
 * and never reports completion for a class that rested or only partly took part.
 */
/** 세 과제를 '다음 과제로'만 눌러 넘긴 판은 끝까지 갔어도 참여로 적지 않는다. 표현 활동이 한 단계를 했다고 보는 시간과 같다. */
export const CLASS_MIN_MOVED_MS=5000;
/** 선생님이 진행한 판이 끝났을 때 묻지 않고 적는 결과. 첫 번째 기록 단추(모두 함께 했어요)와 같다. */
export const classRunOutcome=(movedMs:number):ClassOutcome=>movedMs>=CLASS_MIN_MOVED_MS?'all':'rest';
/** auto: 끝까지 진행해 저절로 남기는 기록. 선생님이 확인했다고 적지 않는다. */
export function classOutcomeResult(play:PhonePlay,outcome:ClassOutcome,run:{taskSeconds:number;seated:boolean;level:string;movedMs:number;auto?:boolean}):{amount:number;details:GameResultDetails}{
 const seconds=classTaskSeconds(run.taskSeconds),moved=Math.max(0,Math.min(Math.round(run.movedMs/1000),seconds*3));
 const amount=outcome==='all'?300:outcome==='some'?150:0;
 return {amount,details:{
  completion:outcome==='all'?'complete':'partial',
  participation:outcome==='rest'?'observed':'performed',
  criteria:[...play.rounds],
  totalTime:moved,
  metrics:{
   '놀이 분류':play.category,
   '참여 방식':'반 전체 · 교사 화면 1대',
   '과제 시간':`과제마다 ${seconds}초 · 실제 진행 ${moved}초`,
   '참여 동작':`${run.seated?'앉은 동작':'기본 움직임'} · ${run.level}`,
   '수행 확인':run.auto?outcome==='all'?'세 과제를 끝까지 진행 · 자동 측정 아님':outcome==='some'?'두 과제까지 진행하고 다음으로 넘어감 · 자동 측정 아님':'움직이지 않고 넘김':outcome==='all'?'교사가 반 전체 참여를 확인 · 자동 측정 아님':outcome==='some'?'교사가 일부 참여를 확인 · 자동 측정 아님':'휴식·관찰로 기록',
  },
 }};
}
/** 반 전체 진행에서 신호 하나가 화면에 머무는 시간. 걸어서 모이거나 구석으로 가는 놀이, 암호를 보내고 푸는 과제는 길게 둔다. */
export function classCueMs(id:string,round=0){
 const play=PHONE_PLAY_BY_ID.get(id);
 if(play&&secretKind(play,round)==='code')return CODE_TURN_MS;
 return id==='phone-play-101'?12000:id==='phone-play-106'?10000:CLASS_CUE_MS;
}
/**
 * 신호 하나가 머무는 시간. 순서가 있는 기억 놀이는 신호가 모두 과제 시간 안에 나오도록 줄인다
 * (예: 거꾸로 따라 하기 6개 신호를 30초에 → 5초씩). 다른 놀이는 정해 둔 간격 그대로 돌아간다.
 */
export function classCueIntervalMs(baseMs:number,taskSeconds:number,cueCount:number,ordered:boolean){
 if(!ordered||cueCount<1)return baseMs;
 return Math.min(baseMs,Math.floor(classTaskSeconds(taskSeconds)*1000/cueCount));
}
/** 시작 화면의 3줄 규칙을 보여 주는 단계. 역할을 정해야 하는 놀이는 교사가 누를 때까지 기다린다. */
export const CLASS_RULES_MS=10000;
export interface ClassRoundView {
 brief:string;cues:string[];memory:boolean;
 /** 판단 놀이: 반 전체에는 틀린 고를 것을 띄우지 않으므로 늘 빈 배열이다(옛 화면과 맞추려고 남겨 둔다). */ choices:readonly string[];
 /** 판단 놀이에서 화면에 보여 줄 좋은 방법 한 가지. */ plan?:string;
 /** 기억 놀이: 하는 동안 보이는 순서(006은 ?로, 추가 도전은 가린 순서)와, 신호마다 지금 할 차례(순서의 몇 번째인지, 없으면 -1). */ sequence:readonly string[];steps:readonly number[];
 /** 기억 놀이: 안내·카운트다운 동안 먼저 보여 주는 진짜 순서. 가리는 것은 하는 동안뿐이다. */ reveal:readonly string[];
 /** 신호마다 그 아래에 보일 규칙 한 줄. */ rules:readonly string[];
 /** 답을 가려야 하는 과제(몸짓 전달·신체 암호·다음 동작 맞히기). 이때 위의 글에는 답이 들어 있지 않고, 순서와 암호 표는 여기에만 있다. */ secret?:ClassSecret;
}
/**
 * What the big screen shows for one task: a short brief before it starts and the signals that rotate while the class moves.
 * It follows the same rules as the device flow, so a play means the same thing in both.
 */
/** 고를 것이 없는 놀이가 모두 같은 빈 배열을 받게 해, 화면이 다시 그려져도 안내 소리가 되풀이되지 않게 한다. */
const NO_CHOICES:readonly string[]=Object.freeze([]) as readonly string[];
const NO_STEPS:readonly number[]=Object.freeze([]) as readonly number[];
const swapSide=(text:string)=>text.replaceAll('왼','__SIDE__').replaceAll('오른','왼').replaceAll('__SIDE__','오른');
/** 과제의 규칙 한 줄(신호 아래). 정해 둔 줄이 없으면 3줄 규칙의 '어떻게'를 쓴다. */
export function classRuleLine(play:PhonePlay,round:number){const line=play.ruleLine;return typeof line==='string'?line:line?.[Math.min(2,round)]??play.rule3[1];}
export const EVOLVE_HARD_RULE='이기면 한 단계 위로 · 지면 한 단계 내려가요';
/** 새와 나무: '바꿔!'가 나올 때마다 두 뜻이 바뀌므로, 신호마다 지금의 뜻을 보여 준다. */
function swapRules(cues:readonly string[]){
 // 과제마다 처음 뜻에서 시작한다(기기 진행과 같다).
 let swapped=false;
 return cues.map(c=>{if(c==='바꿔!'){swapped=!swapped;return `이제부터 ${swapped?'새=손 모으기 · 나무=팔 펴기':'새=팔 펴기 · 나무=손 모으기'}`;}return `지금: ${swapped?'새=손 모으기 · 나무=팔 펴기':'새=팔 펴기 · 나무=손 모으기'}`;});
}
/**
 * 기억 놀이를 반 전체로 할 때: 안내 동안 진짜 순서를 먼저 보여 준다(reveal).
 * 하는 동안에는 순서를 계속 보이며 지금 할 차례를 짚어 준다. 006은 한 칸을 ?로, 추가 도전은 순서를 가린다.
 */
function memoryView(play:PhonePlay,round:number,easy:boolean,hard:boolean,rule:string){
 const task=phoneMemoryTask(play,round,easy,hard,play.id==='phone-play-033'?phoneFillOptions(round)[0]:'');
 const base=task.base,hide=(list:string[])=>hard?list.map((_,i)=>`${i+1}번째 ?`):list;
 if(play.id==='phone-play-006'){
  const missing=round%base.length,sequence=base.map((c,i)=>i===missing?'?':c);
  return {reveal:base,sequence,cues:base.map((c,i)=>i===missing?'? 빠진 동작을 몸으로!':c),steps:base.map((_,i)=>i),rules:base.map((_,i)=>i===missing?'? 자리에 들어갈 동작을 기억해 몸으로 해요':rule)};
 }
 if(play.id==='phone-play-014'){
  const back=[...base].reverse(),steps=[...base.map((_,i)=>i),...base.map((_,i)=>base.length-1-i)];
  return {reveal:base,sequence:hide(base),cues:[...base.map((c,i)=>hard?`${i+1}번째 동작!`:c),...back.map((c,i)=>hard?`거꾸로 ${base.length-i}번째!`:`거꾸로: ${c}`)],steps,rules:steps.map((_,i)=>i<base.length?'먼저 순서대로 해요':'이제 끝에서부터 거꾸로!')};
 }
 if(play.id==='phone-play-028')return {reveal:base,sequence:hide(base),cues:base.map((c,i)=>hard?`${i+1}번째 동작!`:c),steps:base.map((_,i)=>i),rules:base.map(c=>swapSide(c)===c?'양손은 그대로 해요':`거울처럼 반대 손: ${swapSide(c)}`)};
 // 첫 과제의 네 번째 박자는 멈춤으로 정해져 있다(고를 수 있는 답도 멈춤 하나뿐이다).
 if(play.id==='phone-play-033'){const rest=round===0,sequence=[...base,rest?'네 번째: 멈춤':'네 번째: 내가 고른 작은 몸짓'];return {reveal:sequence,sequence:hide(sequence),cues:sequence.map((c,i)=>hard&&i<3?`${i+1}번째 동작!`:c),steps:sequence.map((_,i)=>i),rules:sequence.map((_,i)=>i===3?(rest?'네 번째 박자에는 멈춰요':'내가 고른 작은 손짓을 넣어요'):rule)};}
 return {reveal:base,sequence:hide(base),cues:base.map((c,i)=>hard?`${i+1}번째 동작!`:c),steps:base.map((_,i)=>i),rules:base.map(c=>play.meanings?.[c]?`뜻: ${play.meanings[c]}`:rule)};
}
/**
 * 기기 1대 진행의 기억 놀이 신호. 반 전체 진행과 같은 순서를 쓴다(기본·쉬운 방법은 동작을 보여 주고, 추가 도전만 '1번째 동작!'처럼 가린다).
 * 예전에는 기기 진행에서 동작 대신 과제 이름만 크게 나와, 폰을 내려놓은 뒤에는 무엇을 할지 알 수 없었다. 한 박자 늦은 메아리(003)는 따로 처리한다.
 */
export function deviceMemorySignals(play:PhonePlay,round:number,level:string){
 const r=Math.min(round,play.rounds.length-1),m=memoryView(play,round,level==='쉬운 방법',level==='추가 도전',classRuleLine(play,r));
 return {cues:m.cues,rules:m.rules,steps:m.steps,total:m.sequence.length};
}
/**
 * 기기 1대 진행에서 큰 신호 아래에 보일 규칙 한 줄. 반 전체 진행과 같은 줄을 쓴다.
 * 새와 나무처럼 뜻이 바뀌는 놀이는 지금까지 나온 신호를 따라 지금의 뜻을 보여 준다.
 */
export function deviceRuleLine(play:PhonePlay,round:number,cues:readonly string[],cueIndex:number,level='기본 방법'){
 if(play.id==='phone-play-104'&&level==='추가 도전')return EVOLVE_HARD_RULE;
 if(!cues.length)return classRuleLine(play,Math.min(round,2));
 const i=cueIndex%cues.length;
 return play.id==='phone-play-011'?swapRules(cues)[i]:classRuleLine(play,Math.min(round,2));
}
export function classRoundView(source:PhonePlay,round:number,level:string,seated:boolean,seed=0,cueSeconds=classCueMs(source.id,round)/1000,taskSeconds=CLASS_DEFAULT_SECONDS):ClassRoundView{
 // 반 전체는 인원 제한이 없으므로 큰 모둠 신호도 쓴다. 쉬운 방법이면 과제 제목도 쉬운 신호에 맞춘다.
 const play=withSeatedRound(seatedPlay(adaptClassicPlay(source,level==='쉬운 방법',Infinity),seated),round);
 const easy=level==='쉬운 방법',hard=level==='추가 도전',isMemory=play.kind==='memory',r=Math.min(round,play.rounds.length-1);
 // 진화 산책의 추가 도전은 지면 한 단계 내려가므로, 신호 아래 규칙 한 줄도 그대로 맞춘다.
 // 맞히는 놀이는 세 방법의 순서가 같으므로, 말해도 되는지로 쉽고 어려움을 나눈다.
 const line=classRuleLine(play,r),talk=play.secret?.kind!=='guess'?'':easy?' · 이름을 말해도 돼요':hard?' · 말없이 해요':'';
 const rule=play.id==='phone-play-104'&&hard?EVOLVE_HARD_RULE:line+talk,empty={sequence:NO_CHOICES,steps:NO_STEPS,reveal:NO_CHOICES};
 // 답이 보이면 놀이가 되지 않는 과제는 큰 글씨·신호·규칙 줄에 답을 넣지 않는다.
 const hidden=classSecretRound(play,r,level,seated,cueSeconds,classTaskSeconds(taskSeconds),seed);
 if(hidden)return {brief:hidden.brief,cues:hidden.cues,memory:false,choices:NO_CHOICES,...empty,rules:hidden.rules,secret:hidden.secret};
 // 앉아서도 과제를 그대로 하는 놀이(seatedWay)는 아래에서 앉은 동작으로 과제마다 다르게 보여 준다.
 if(seated&&!play.seatedWay)return {brief:play.seated,cues:[play.seated],memory:false,choices:NO_CHOICES,...empty,rules:[play.seated]};
 // 2026-11에 더한 놀이(101~106)는 과제 동안 신호가 바뀐다. 숫자·구석은 무작위, 여우는 출발선 신호를 넣는다.
 if(isClassicPlay(play.id)){
  const cues=classicClassCues(play,round,level,phoneSequence(play,round,easy),seed,16,cueSeconds,classTaskSeconds(taskSeconds));
  return {brief:play.rounds[r],cues,memory:false,choices:NO_CHOICES,...empty,rules:cues.map(()=>rule)};
 }
 // 암호의 뜻을 익히는 과제는 쉬운 방법이어도 셋을 다 보여 준다: 다음 과제에서 셋 가운데 아무것이나 보낸다.
 if(isMemory&&play.id!=='phone-play-003'){const m=memoryView(play,round,easy&&play.secret?.kind!=='code',hard,rule);return {brief:m.reveal.join(' → '),cues:m.cues,memory:true,choices:NO_CHOICES,sequence:m.sequence,steps:m.steps,reveal:m.reveal,rules:m.rules};}
 const memory=phoneMemoryTask(play,round,easy,hard,'');
 // 큰 글씨 안내는 음성이 읽는 과제 이름과 같게 한다.
 const brief=isMemory?memory.base.join(' → '):play.rounds[r];
 const own=play.classCues?.[r];
 const cues=own?[...own]
  :play.kind==='team'?[play.id==='phone-play-008'?phoneRoles(play,3,round).map(x=>`${x.seat}번 ${x.role}`).join(' · '):phoneTeamMotion(play,round)]
  :isMemory?phoneSequence(play,round,easy,hard).map(c=>`새 신호: ${c} · 앞 신호의 동작을 해요`)
  :phoneRoundCues(play,round,level);
 // 판단 놀이는 반 전체에 틀린 방법을 크게 띄우지 않고, 좋은 방법 한 가지만 보여 준다. 맞히는 놀이는 좋은 방법이 곧 답이라 빼 둔다.
 const guess=guessSecret(play,r),plan=play.kind==='decision'&&play.options&&!guess?play.options[0]:undefined;
 const rules=play.id==='phone-play-011'?swapRules(cues):cues.map(()=>rule);
 return {brief,cues,memory:isMemory,choices:NO_CHOICES,...(plan?{plan}:{}),...(guess?{secret:guess}:{}),...empty,rules};
}
