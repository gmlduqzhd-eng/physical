import type {GameResultDetails} from '../gameResultDetails.js';
import type {CourseDef} from './types.js';

/** 단계 하나를 '했다'고 볼 시간(초): 정한 시간의 3분의 1. 짧은 단계도 30초는 머물러야 한다. */
export const stageDoneSeconds=(minutes:number)=>Math.max(30,Math.round(minutes*20));
export const doneStages=(c:CourseDef,seconds:readonly number[])=>c.stages.filter((s,i)=>(seconds[i]??0)>=stageDoneSeconds(s.minutes)).length;
/** 단계별 활동의 기록. 잘하고 못하고는 재지 않고, 몇 단계를 했는지만 남긴다. */
export function courseResult(c:CourseDef,{seconds,seated,confirmed=false}:{seconds:readonly number[];seated:boolean;confirmed?:boolean}):{amount:number;details:GameResultDetails}{
 const total=c.stages.length,count=doneStages(c,seconds);
 return {amount:Math.round(count/total*100),details:{completion:count===total?'complete':'partial',participation:count>0||confirmed?'performed':'observed',totalTime:Math.round(seconds.reduce((n,s)=>n+s,0)),
  metrics:{'마친 단계':`${total}단계 중 ${count}단계`,'참여 방법':seated?'앉아서':'서서'}}};
}
