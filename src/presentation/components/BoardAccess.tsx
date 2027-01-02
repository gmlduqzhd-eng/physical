import {useEffect,useState,type ReactNode} from 'react';
import {useParams} from 'react-router-dom';
import {joinClassroomBoard} from '../../data/classroomRepository';
import '../StudentUi.css';
import { koreanError } from '../../domain/koreanError';
export function BoardAccess({children}:{children:ReactNode}){
 const {roomId}=useParams();const [code]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('code'));const [ready,setReady]=useState(!code);const [error,setError]=useState('');
 useEffect(()=>{if(!code||!roomId)return;let active=true;window.history.replaceState(null,'',window.location.pathname+window.location.search);void joinClassroomBoard(roomId,code).then(()=>{if(active)setReady(true);}).catch(e=>{if(active)setError(koreanError(e,'TV 점수판을 열지 못했어요. 인터넷을 확인하고 다시 열어 주세요.'));});return()=>{active=false};},[code,roomId]);
 return ready?<>{children}</>:<main className="sui min-h-screen p-8 text-lg"><p role="status">{error||'TV 점수판 읽기 권한을 확인하는 중…'}</p>{error&&<a className="ui-btn ui-btn--primary ui-btn--lg mt-4" href="/board">TV 점수판 코드로 다시 입장</a>}</main>;
}
