/* eslint-disable react-refresh/only-export-components -- Shared activity pause provider and hook. */
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import type {ActivityRoomStatus} from './useClassroomActivityStatus';
const ActivityPauseContext=createContext(false);
export const useActivityPause=()=>useContext(ActivityPauseContext);
const CLOSED_KEY='physical_notice_closed_v1';
const readClosed=()=>{try{return sessionStorage.getItem(CLOSED_KEY)??'';}catch{return '';}};
/** 멈춘 까닭과 할 일. link는 이 놀이로 돌아올 일이 없을 때만 준다(누르면 하던 놀이가 사라진다). */
export interface PauseNotice {message:string;detail?:string;link?:{to:string;label:string}}
const WAIT_DETAIL='하던 놀이는 그대로 있어요. 기기를 놓고 선생님을 보며 기다려요.';
/** 수업방 상태마다 할 일. home: 우리 모둠 화면 주소. guided: 선생님이 고른 활동을 하는 안내형 수업방. */
export function pauseNotice(status:ActivityRoomStatus,home:string,guided:boolean):Omit<PauseNotice,'message'>{
 switch(status){
  case 'finished':return {detail:'함께 놀이한 우리 모둠 결과를 봐요.',link:{to:home,label:'우리 모둠 결과 보기'}};
  case 'gone':return {detail:'선생님께 말하고, 비밀번호로 다시 들어와요.',link:{to:'/lobby',label:'다시 들어가기'}};
  case 'unavailable':return {detail:'인터넷이 돌아오면 이어서 해요. 오래 걸리면 선생님께 말해요.'};
  case 'checking':return {detail:'잠깐만 기다려요.'};
  case 'event':return guided?{detail:'잠시 기다려요. 이벤트가 끝나면 남은 부분부터 이어가요.'}:{detail:'참여 화면에서 모둠과 함께해요.',link:{to:home,label:'참여 화면으로'}};
  default:return {detail:WAIT_DETAIL};
 }
}
export function ActivityPauseBoundary({paused,message,detail=WAIT_DETAIL,link,notice,children}:PauseNotice&{paused:boolean;/** 선생님이 보낸 짧은 공지. '확인'을 누르면 닫히고(멈춤이나 다음 게임 뒤에도), 새 공지가 오면 다시 뜬다. */notice?:string|null;children:ReactNode}){
 const [closed,setClosed]=useState(readClosed);
 const close=(text:string)=>{setClosed(text);try{sessionStorage.setItem(CLOSED_KEY,text);}catch{/* 이 화면에서만 닫힌다 */}};
 // 선생님이 공지를 거두면 잊는다: 같은 말을 다시 보내면 또 보여야 한다.
 if(notice===null&&closed)setClosed('');
 useEffect(()=>{if(notice===null)try{sessionStorage.removeItem(CLOSED_KEY);}catch{/* 무시 */}},[notice]);
 useEffect(()=>{if(paused)window.speechSynthesis?.cancel();},[paused]);
 return <ActivityPauseContext.Provider value={paused}><div inert={paused} aria-hidden={paused||undefined}>{children}</div>
  {notice&&!paused&&closed!==notice&&<div role="status" className="activity-classroom-notice"><p><span aria-hidden="true">📢</span> {notice}</p><button type="button" onClick={()=>close(notice)}>확인</button></div>}
  {paused&&<div role="status" className="activity-classroom-pause"><strong>{message}</strong><p>{detail}</p>{link&&<Link to={link.to}>{link.label}</Link>}</div>}</ActivityPauseContext.Provider>;
}
