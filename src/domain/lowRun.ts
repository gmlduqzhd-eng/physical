import {seededRandom} from './funLoop.js';
import {BEAR_RUN_MAX,bearRun} from './lowBear.js';
import {isFreezeStep,lowPlaySeconds,lowWatchSeconds,type LowPlayDef,type LowStep} from './lowPlays.js';

/** 한 판에 하는 동작 하나. at: 놀이 자료에서 몇 번째 동작인지(해 본 동작과 스티커는 이 번호로 센다). */
export type LowRunStep=LowStep&{at:number};
/** 섞는 놀이에서 '얼음!'이 나오는 횟수와, 그 앞에서 움직이는 시간(초). */
export const LOW_MIX_ICES=7,LOW_MIX_MOVE={min:4,max:11} as const;
/** 움직이는 시간이 바로 앞과 이만큼은 다르다(비슷한 길이가 이어지면 때를 알아챈다). */
export const LOW_MIX_GAP=2;
/** 한 판이 놀이 자료의 길이(lowPlaySeconds)와 이만큼(초)까지만 다르다. 수업 시간 계산이 어긋나지 않는다. */
export const LOW_MIX_DRIFT=6;

/** 한 판에 하는 동작 수. */
export const lowRunLength=(play:LowPlayDef)=>play.bear?BEAR_RUN_MAX:play.mix?LOW_MIX_ICES*2:play.steps.length;
export const lowRunSeconds=(run:readonly LowStep[])=>run.reduce((n,s)=>n+s.seconds+lowWatchSeconds(s),0);
/**
 * 이번 판에 할 동작. 보통 놀이는 자료에 적힌 차례 그대로다.
 * 섞는 놀이(mix)는 [움직이기·얼음] 짝의 차례를 섞고 움직이는 시간을 흩어, 언제 멈출지 미리 알 수 없게 한다.
 * 같은 씨앗이면 늘 같은 판이라, 화면이 다시 그려지거나 새로고침해도 하던 판이 이어진다.
 * round(끝낸 판 수)는 자는 곰만 쓴다: 둘째 판부터 뒤척이기만 하는 속임이 섞인다.
 */
export function lowRun(play:LowPlayDef,seed:number,round=0):readonly LowRunStep[]{
 if(play.bear)return bearRun(play,seed,round);
 const own=play.steps.map((s,at)=>({...s,at}));
 if(!play.mix)return own;
 const rnd=seededRandom(seed),pick=(n:number)=>Math.floor(rnd()*n),pairs=own.filter(s=>!isFreezeStep(s)).map(s=>[s,own[s.at+1]] as const);
 for(let i=pairs.length-1;i>0;i--){const j=pick(i+1);[pairs[i],pairs[j]]=[pairs[j],pairs[i]];}
 // 모두 한 번씩 나온 뒤에는 바로 앞과 다른 동물을 다시 부른다.
 const order=[...pairs];
 while(order.length<LOW_MIX_ICES){const rest=pairs.filter(p=>!order.slice(pairs.length-1).includes(p));order.push(rest[pick(rest.length)]);}
 const whole=lowPlaySeconds(play);
 for(;;){
  const moves:number[]=[];
  while(moves.length<order.length){const can=Array.from({length:LOW_MIX_MOVE.max-LOW_MIX_MOVE.min+1},(_,i)=>LOW_MIX_MOVE.min+i).filter(n=>!moves.length||Math.abs(n-moves[moves.length-1])>=LOW_MIX_GAP);moves.push(can[pick(can.length)]);}
  const run=order.flatMap(([move,ice],i)=>[{...move,seconds:moves[i]},ice]);
  if(Math.abs(lowRunSeconds(run)-whole)<=LOW_MIX_DRIFT)return run;
 }
}
