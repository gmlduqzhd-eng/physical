import {useEffect,useRef,type RefObject} from 'react';

/**
 * 활동을 시작하거나 다음 과제로 넘어가면 누른 단추가 사라져 초점이 문서 처음(body)으로 가 버린다.
 * 그때와 앞 제목에 머물러 있을 때만 새 화면의 제목으로 옮긴다: 아직 남아 있는 단추(다음 단계·잠깐 멈추기)나 다른 창에 있는 초점은 빼앗지 않는다.
 * onOpen: 시작 화면이 바깥에 있는 활동(표현)은 열리자마자 옮긴다.
 */
export function useStepFocus(title:RefObject<HTMLElement|null>,step:string,onOpen=false){
 const last=useRef(onOpen?null:step);
 useEffect(()=>{
  if(last.current===step||typeof document==='undefined')return;
  last.current=step;
  const now=document.activeElement as HTMLElement|null,dialog=now?.closest('[role="dialog"],dialog');
  if(now&&(now.tabIndex>=0&&!(now as HTMLButtonElement).disabled||dialog&&!dialog.contains(title.current)))return;
  title.current?.focus({preventScroll:true});
 },[step,title]);
}

/** 앱 음성이 실제로 말할 수 있는지(목소리가 하나도 없는 기기는 낭독기 알림을 끄지 않는다). */
export const canSpeak=()=>typeof window!=='undefined'&&'speechSynthesis' in window&&(window.speechSynthesis.getVoices?.().length??0)>0;
