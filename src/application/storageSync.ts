import {useEffect,useRef} from 'react';

/** 기록 파일을 가져온 뒤처럼 이 탭 안에서 여러 저장 값이 한꺼번에 바뀌었을 때 알린다. */
const RECORDS_CHANGED='physical-records-changed';
export function announceRecords(){try{window.dispatchEvent(new Event(RECORDS_CHANGED));}catch{/* 서버 렌더링 등 */}}

/**
 * 저장 값이 화면 밖에서 바뀌면(다른 탭, 기록 가져오기, 기기 정보 지우기, 뒤로 가기로 되살아난 화면) reload를 부른다.
 * 화면에 든 값은 그리기에만 쓰고, 저장하기 직전에는 반드시 저장된 값을 다시 읽어 거기에 더하거나 뺀다.
 * 그래야 두 탭에서 함께 써도 먼저 적은 것이 사라지지 않는다.
 */
export function watchStorage(key:string,reload:()=>void):()=>void{
 // key가 null이면 저장소 전체가 비워진 것이다.
 const onStorage=(e:StorageEvent)=>{if(e.key===key||e.key===null)reload();};
 const onShow=(e:PageTransitionEvent)=>{if(e.persisted)reload();};
 window.addEventListener('storage',onStorage);window.addEventListener('pageshow',onShow);
 window.addEventListener(RECORDS_CHANGED,reload);window.addEventListener('physical-device-cleared',reload);
 return()=>{
  window.removeEventListener('storage',onStorage);window.removeEventListener('pageshow',onShow);
  window.removeEventListener(RECORDS_CHANGED,reload);window.removeEventListener('physical-device-cleared',reload);
 };
}
export function useStorageWatch(key:string,reload:()=>void){
 const latest=useRef(reload);
 useEffect(()=>{latest.current=reload;});
 useEffect(()=>watchStorage(key,()=>latest.current()),[key]);
}
