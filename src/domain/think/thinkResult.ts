import type {GameResultDetails} from '../gameResultDetails.js';
import type {ThinkPlayDef} from './types.js';

/** 까닭 화면에 이만큼(초) 머물러야 몸으로 해 본 것으로 센다. */
export const THINK_DONE_SECONDS=8;
/** 생각 놀이의 기록. 맞힌 수는 남기지 않고, 몸으로 해 본 장면 수만 남긴다. */
export function thinkResult(p:ThinkPlayDef,{moved,seconds,seated,confirmed=false}:{/** 장면마다 까닭 화면에 머문 초. */moved:readonly number[];seconds:number;seated:boolean;confirmed?:boolean}):{amount:number;details:GameResultDetails}{
 const total=p.scenes.length,count=thinkDone(p,moved);
 return {amount:Math.round(count/total*100),details:{completion:count===total?'complete':'partial',participation:count>0||confirmed?'performed':'observed',totalTime:Math.round(seconds),
  metrics:{'해 본 장면':`${total}장면 중 ${count}장면`,'참여 방법':seated?'앉아서':'서서'}}};
}
export const thinkDone=(p:ThinkPlayDef,moved:readonly number[])=>p.scenes.filter((_,i)=>(moved[i]??0)>=THINK_DONE_SECONDS).length;
