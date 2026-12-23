/* eslint-disable react-refresh/only-export-components -- Shared activity pause provider and hook. */
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
const ActivityPauseContext=createContext(false);
export const useActivityPause=()=>useContext(ActivityPauseContext);
/** 선생님이 보낸 짧은 공지. '확인'을 누르면 닫히고, 새 공지가 오면 다시 뜬다. */
function TeacherNotice({text}:{text:string}){
 const [closed,setClosed]=useState('');
 return closed===text?null:<div role="status" className="activity-classroom-notice"><p><span aria-hidden="true">📢</span> {text}</p><button type="button" onClick={()=>setClosed(text)}>확인</button></div>;
}
export function ActivityPauseBoundary({paused,message,notice,children}:{paused:boolean;message:string;notice?:string|null;children:ReactNode}){
 useEffect(()=>{if(paused)window.speechSynthesis?.cancel();},[paused]);
 return <ActivityPauseContext.Provider value={paused}><div inert={paused} aria-hidden={paused||undefined}>{children}</div>{notice&&!paused&&<TeacherNotice text={notice}/>}{paused&&<div role="status" className="activity-classroom-pause"><strong>{message}</strong><p>기기를 놓고 선생님을 보세요. 진행 기록은 유지하며, 수업을 다시 시작하면 남은 부분부터 이어가요.</p><a href="/lobby">참여 화면으로</a></div>}</ActivityPauseContext.Provider>;
}
