import type {GameResultDetails} from './gameResultDetails';
import type {LowPlayDef} from './lowPlays';

/** 1~2학년 놀이의 참여 기록. 잘하고 못하고를 재지 않고, 몇 가지를 해 봤는지만 남긴다. confirmed: 선생님이 '도장 찍기'를 눌러 했다고 정한 것(동작을 일찍 넘기며 했어도 한 것이다). */
export function lowPlayResult(play:LowPlayDef,{done,seated,movedMs,confirmed=false}:{done:number;seated:boolean;movedMs:number;confirmed?:boolean}):{amount:number;details:GameResultDetails}{
 const total=play.steps.length,count=Math.max(0,Math.min(total,done));
 return {
  amount:Math.round(count/total*100),
  details:{completion:count===total?'complete':'partial',participation:count>0||confirmed?'performed':'observed',totalTime:Math.round(movedMs/1000),
   metrics:{'해 본 동작':`${total}가지 중 ${count}가지`,'참여 방법':seated?'앉아서':'서서'}},
 };
}
