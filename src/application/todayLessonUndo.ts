import {useSyncExternalStore} from 'react';
import type {TodayRun} from '../domain/todayLesson';
import {currentClassId} from './classRosterStore';
import {loadTodayRun,saveTodayRun} from './todayLessonStore';

/**
 * '새로 짜기'로 치운 수업을 잠깐 기억해 되돌린다. 수업 화면이 계획 화면으로 바뀌어도 남도록 화면 밖(이 탭의 메모리)에 둔다.
 * 기록한 판은 처음부터 건드리지 않으므로 여기서 다루지 않는다.
 */
export interface DroppedRun {run:TodayRun;at:number;/** 치울 때 고른 반. */cls:string}
let dropped:DroppedRun|null=null;
const listeners=new Set<()=>void>();
const set=(next:DroppedRun|null)=>{if(next!==dropped){dropped=next;listeners.forEach(l=>l());}};
const get=()=>dropped;
const subscribe=(l:()=>void)=>{listeners.add(l);return ()=>{listeners.delete(l);};};

export const useDroppedRun=()=>useSyncExternalStore(subscribe,get,()=>null);
/** 하던 수업을 치우기 직전에 부른다. */
export const rememberDroppedRun=(run:TodayRun,now=Date.now())=>set({run,at:now,cls:currentClassId()});
/** 새 수업을 시작했거나 반을 바꿨거나 시간이 지나면 잊는다. */
export const forgetDroppedRun=()=>set(null);
/** 치운 수업을 그대로 되돌린다. 그사이 새 수업을 시작했거나 반을 바꿨으면 덮어쓰지 않고 false. */
export function restoreDroppedRun():boolean{
 const was=dropped;
 set(null);
 if(!was||loadTodayRun()||was.cls!==currentClassId())return false;
 saveTodayRun(was.run);
 return true;
}
