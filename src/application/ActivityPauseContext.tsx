/* eslint-disable react-refresh/only-export-components -- Shared activity pause provider and hook. */
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
const ActivityPauseContext=createContext(false);
export const useActivityPause=()=>useContext(ActivityPauseContext);
const CLOSED_KEY='physical_notice_closed_v1';
const readClosed=()=>{try{return sessionStorage.getItem(CLOSED_KEY)??'';}catch{return '';}};
/** 멈춘 까닭과 할 일. detail·href를 주지 않으면 기다리는 안내와 참여 화면 길을 보여 준다. */
export interface PauseNotice {message:string;detail?:string;href?:string}
const WAIT_DETAIL='기기를 놓고 선생님을 보세요. 진행 기록은 유지하며, 수업을 다시 시작하면 남은 부분부터 이어가요.';
export function ActivityPauseBoundary({paused,message,detail=WAIT_DETAIL,href='/lobby',notice,children}:PauseNotice&{paused:boolean;/** 선생님이 보낸 짧은 공지. '확인'을 누르면 닫히고(멈춤이나 다음 게임 뒤에도), 새 공지가 오면 다시 뜬다. */notice?:string|null;children:ReactNode}){
 const [closed,setClosed]=useState(readClosed);
 const close=(text:string)=>{setClosed(text);try{sessionStorage.setItem(CLOSED_KEY,text);}catch{/* 이 화면에서만 닫힌다 */}};
 // 선생님이 공지를 거두면 잊는다: 같은 말을 다시 보내면 또 보여야 한다.
 if(notice===null&&closed)setClosed('');
 useEffect(()=>{if(notice===null)try{sessionStorage.removeItem(CLOSED_KEY);}catch{/* 무시 */}},[notice]);
 useEffect(()=>{if(paused)window.speechSynthesis?.cancel();},[paused]);
 return <ActivityPauseContext.Provider value={paused}><div inert={paused} aria-hidden={paused||undefined}>{children}</div>
  {notice&&!paused&&closed!==notice&&<div role="status" className="activity-classroom-notice"><p><span aria-hidden="true">📢</span> {notice}</p><button type="button" onClick={()=>close(notice)}>확인</button></div>}
  {paused&&<div role="status" className="activity-classroom-pause"><strong>{message}</strong><p>{detail}</p><a href={href}>참여 화면으로</a></div>}</ActivityPauseContext.Provider>;
}
