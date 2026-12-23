import {useEffect,useSyncExternalStore} from 'react';

/**
 * '오늘 수업' 막대가 지금 화면의 게임이 어디까지 왔는지 알 수 있게 하는 작은 알림판.
 * 대표 게임은 진행 중(playing)·결과(기록 전 result, 기록 후 recorded)를 적어 두고, 막대는 진행 중이면 '다음 단계'를 낮추고 확인을 받는다.
 * 수업 화면에서 하는 공·도구 활동은 시작 단추가 따로 없어 ready(아직 기록 전)로 적는다. 막대는 묻지 않고 넘어가되 '했어요'면 record를 부른다.
 * 확인하면 finish(결과 발표로 보내기)나 cleanup(이어 할 판·리모컨 방 정리)을 부른다.
 */
export type LessonActivityPhase='ready'|'playing'|'result'|'recorded';
export interface LessonActivity {gameId:string;phase:LessonActivityPhase;
 /** 결과 발표 화면으로 보낸다(기록하고 넘어가도록). 결과 화면이 따로 없는 활동은 없다. */
 finish?:()=>void;
 /** 한 번을 다 했지만 아직 기록하지 않았을 때, 막대에서 바로 기록한다(1~2학년 놀이: 도장을 빠뜨리지 않게). */
 record?:()=>void;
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
 const gameId=activity?.gameId,phase=activity?.phase,canRecord=!!activity?.record;
 useEffect(()=>{
  // 알릴 것이 없으면 다른 화면(안쪽 활동)이 알린 값을 건드리지 않는다.
  if(!activity)return;
  setLessonActivity(activity);
  return ()=>{if(current===activity)setLessonActivity(null);};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 게임과 진행 상태, 바로 기록할 수 있는지가 바뀔 때만 다시 알린다(함수는 매번 새로 만들어진다).
 },[gameId,phase,canRecord]);
}
