import {useEffect,useSyncExternalStore} from 'react';

/**
 * '오늘 수업' 막대가 지금 화면의 활동이 어디까지 왔는지 알 수 있게 하는 작은 알림판.
 * ready(열었지만 시작 전) → playing(하는 중) → result(다 했고 기록 전) → recorded(기록까지 마침).
 * 막대의 '다음 ▶'은 하는 중이면 한 번 묻고, 아니면 바로 넘어간다. 무엇으로 남길지는 선생님에게 묻지 않고 lessonNext가 정한다.
 */
export type LessonActivityPhase='ready'|'playing'|'result'|'recorded';
export interface LessonActivity {gameId:string;phase:LessonActivityPhase;
 /** 결과 발표 화면으로 보낸다(기록하고 넘어가도록). 결과 화면이 따로 없는 활동은 없다. */
 finish?:()=>void;
 /** 기록하지 않고 넘어가려 할 때 부른다. 기록할 만큼 했으면 한 판으로 기록한다(도장을 빠뜨리거나, 하지 않은 판이 남지 않게 활동이 스스로 판단한다). */
 record?:()=>void;
 /** 이 화면이 큰 '다음 ▶'을 직접 보여 주는 동안 true. 막대는 제 단추를 감춰 한 화면에 '다음 ▶'이 하나만 있게 한다. */
 ownsNext?:boolean;
 /** 결과 없이 떠날 때 이 판을 정리한다(이어 할 판·리모컨 방 지우기). */
 cleanup?:()=>void;
 /** 확인 창이 떠 있는 동안 시간을 멈춘다. 이 호출로 멈췄으면 true(이미 멈춰 있었으면 false). */
 hold?:()=>boolean;
 /** hold로 멈춘 것을 다시 움직인다. */
 release?:()=>void}

let current:LessonActivity|null=null;
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(l=>l());
const subscribe=(l:()=>void)=>{listeners.add(l);return ()=>{listeners.delete(l);};};

export const getLessonActivity=()=>current;
export function setLessonActivity(next:LessonActivity|null){if(current===next)return;current=next;emit();}
export const useLessonActivity=()=>useSyncExternalStore(subscribe,getLessonActivity,()=>null);

// '다음 활동으로 갈까요?' 확인 창이 떠 있는지. 떠 있는 동안 게임은 리모컨 명령도 받지 않는다(창 뒤에서 게임이 움직이지 않게).
let confirming=false;
const confirmListeners=new Set<()=>void>();
const subscribeConfirm=(l:()=>void)=>{confirmListeners.add(l);return ()=>{confirmListeners.delete(l);};};
export const isLessonConfirming=()=>confirming;
export function setLessonConfirming(next:boolean){if(confirming===next)return;confirming=next;confirmListeners.forEach(l=>l());}
export const useLessonConfirming=()=>useSyncExternalStore(subscribeConfirm,isLessonConfirming,()=>false);

/** 게임 화면이 지금 상태를 알린다. 화면이 사라지면 지운다. */
export function useReportLessonActivity(activity:LessonActivity|null){
 const gameId=activity?.gameId,phase=activity?.phase,canRecord=!!activity?.record,ownsNext=!!activity?.ownsNext;
 useEffect(()=>{
  // 알릴 것이 없으면 다른 화면(안쪽 활동)이 알린 값을 건드리지 않는다.
  if(!activity)return;
  setLessonActivity(activity);
  return ()=>{if(current===activity)setLessonActivity(null);};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 게임과 진행 상태, 바로 기록할 수 있는지, '다음 ▶'을 직접 보여 주는지가 바뀔 때만 다시 알린다(함수는 매번 새로 만들어진다).
 },[gameId,phase,canRecord,ownsNext]);
}
