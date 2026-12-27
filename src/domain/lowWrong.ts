/**
 * '물방울이 이상해!': 물방울이 손 씻기·이 닦기를 보여 주다가 한 곳을 일부러 틀린다(round 182).
 * 아이들이 “안 돼!” 하고 알려 주면 선생님이 단추를 누르고, 물방울이 '어?' 하고 바르게 다시 한다.
 * 교실에서 아직 해 보지 않은 놀이라 작게 둔다: 틀리는 곳은 여섯 가지, 한 번에 네 판.
 * 따라 해도 다치지 않는 것만 틀린다(덜 씻기·빨리 끝내기). 길 건너기와 계단은 넣지 않는다.
 */
import {seededRandom} from './funLoop.js';
import {LOW_PLAY_BY_ID,type LowMove,type LowPlayDef,type LowStep} from './lowPlays.js';

export const WRONG_PLAY_ID='low-habit-wrong';
export type WrongRoutineId='hands'|'teeth';
export const WRONG_ROUTINES:Readonly<Record<WrongRoutineId,{label:string;emoji:string}>>={
 hands:{label:'손 씻기',emoji:'🧼'},teeth:{label:'이 닦기',emoji:'🪥'},
};
/** 한 번에 하는 판 수. 첫 판은 꼭 틀리고, 나머지 가운데 한 판은 틀리지 않는다. */
export const WRONG_ROUNDS=4;
/** 동작 하나를 보여 주는 시간, 판을 알리는 시간, '어?' 하고 멈춘 시간, 판을 마치는 말을 보여 주는 시간(초). */
export const WRONG_SECONDS={step:8,ready:4,oops:5,claim:4,end:4} as const;

/** 틀리는 곳 하나. at: 이 바른 동작(큰 글씨) 자리에서 틀린다. fix: '어?' 다음에 물방울이 하는 말. */
export interface WrongSpot {id:string;routine:WrongRoutineId;at:string;emoji:string;cue:string;say:string;move:LowMove;fix:string}
export const WRONG_SPOTS:readonly WrongSpot[]=[
 {id:'hands-water-only',routine:'hands',at:'손바닥',emoji:'💦',cue:'벌써 끝',say:'물만 묻히고 끝낼래요.',move:'shakeHands',fix:'비누로 문질러야 해요.'},
 {id:'hands-no-back',routine:'hands',at:'손등',emoji:'🙅',cue:'또 손바닥',say:'손등은 안 씻을래요.',move:'rubHands',fix:'손등도 문질러야 해요.'},
 {id:'hands-too-short',routine:'hands',at:'손가락 사이',emoji:'💨',cue:'셋 세고 끝',say:'하나, 둘, 셋. 다 씻었어요.',move:'shakeHands',fix:'더 오래 문질러야 해요.'},
 {id:'teeth-one-spot',routine:'teeth',at:'왼쪽 어금니',emoji:'🙅',cue:'또 앞니',say:'앞니만 닦을래요.',move:'brushFront',fix:'어금니도 닦아야 해요.'},
 {id:'teeth-too-short',routine:'teeth',at:'오른쪽 어금니',emoji:'💨',cue:'셋 세고 끝',say:'하나, 둘, 셋. 다 닦았어요.',move:'cheer',fix:'더 오래 닦아야 해요.'},
 {id:'teeth-no-tongue',routine:'teeth',at:'혀',emoji:'🙅',cue:'혀는 빼요',say:'혀는 안 닦을래요.',move:'wave',fix:'혀도 살살 닦아야 해요.'},
];

/** 한 판에 나오는 동작 하나. at: 놀이 자료의 몇 번째 동작인지(틀린 동작은 없다). */
export type WrongStep=LowStep&{at?:number;wrong?:WrongSpot};
export interface WrongRound {routine:WrongRoutineId;/** 이 판에서 틀리는 곳. 틀리지 않는 판이면 null. */spot:WrongSpot|null;steps:readonly WrongStep[]}

const play=():LowPlayDef=>LOW_PLAY_BY_ID.get(WRONG_PLAY_ID)!;
/** 그 생활 동작의 바른 차례(놀이 자료의 앞 절반은 손 씻기, 뒤 절반은 이 닦기). */
export function wrongRoutine(routine:WrongRoutineId):WrongStep[]{
 const all=play().steps.map((s,at)=>({...s,seconds:WRONG_SECONDS.step,at})),half=all.length/2;
 return routine==='hands'?all.slice(0,half):all.slice(half);
}
/**
 * 이번에 할 네 판. 같은 씨앗이면 늘 같은 판이라, 화면이 다시 그려져도 하던 판이 이어진다.
 * 손 씻기와 이 닦기를 번갈아 하고, 틀리는 곳은 판마다 다르다. 틀린 동작은 바른 동작 바로 앞에 끼워 넣는다.
 */
export function wrongRounds(seed:number):WrongRound[]{
 const rnd=seededRandom(seed),pick=(n:number)=>Math.floor(rnd()*n);
 const shuffled=(routine:WrongRoutineId)=>{const list=WRONG_SPOTS.filter(s=>s.routine===routine);for(let i=list.length-1;i>0;i--){const j=pick(i+1);[list[i],list[j]]=[list[j],list[i]];}return list;};
 const spots={hands:shuffled('hands'),teeth:shuffled('teeth')},first:WrongRoutineId=pick(2)?'hands':'teeth',other:WrongRoutineId=first==='hands'?'teeth':'hands';
 // 틀리지 않는 판은 둘째 판부터 한 번: 먼저 외친 아이에게 물방울이 '나 맞았는데?' 할 때가 생긴다.
 const clean=1+pick(WRONG_ROUNDS-1);
 return Array.from({length:WRONG_ROUNDS},(_,i)=>{
  const routine=i%2?other:first,spot=i===clean?null:spots[routine].shift()!,right=wrongRoutine(routine);
  const steps=right.flatMap((s):WrongStep[]=>spot&&s.cue===spot.at?[{emoji:spot.emoji,cue:spot.cue,say:spot.say,move:spot.move,seconds:WRONG_SECONDS.step,wrong:spot},s]:[s]);
  return {routine,spot,steps};
 });
}
/** 네 판을 끝까지 하는 데 걸리는 시간(초). 틀린 동작은 아이들이 알아챌 때까지 기다리므로 가장 짧을 때의 길이다. */
export const wrongRoundsSeconds=(rounds:readonly WrongRound[])=>rounds.reduce((n,r)=>n+WRONG_SECONDS.ready+r.steps.reduce((m,s)=>m+s.seconds,0)+(r.spot?WRONG_SECONDS.oops:0)+WRONG_SECONDS.end,0);
