import {useEffect,useState} from 'react';
import {finishTeacherGoogle} from '../../application/teacherGoogle';
import {takePublicSetupReturn,teacherLoginTarget} from '../../domain/publicLessonTransfer';
import {takeLoginReturn} from '../../application/teacherLoginPrefs';
import { koreanError } from '../../domain/koreanError';
/** 브라우저가 만든 영어 오류(예: Failed to fetch)는 그대로 보여 주지 않는다. */
const FALLBACK='Google 로그인을 확인하지 못했어요. 인터넷 연결을 보고 다시 로그인해 주세요.';
export function GoogleTeacherCallback({endpoint}:{endpoint:'teacher'|'studio'}){
 const [error,setError]=useState('');
 useEffect(()=>{let active=true;void finishTeacherGoogle(endpoint).then(()=>{if(active){const setup=endpoint==='teacher'?takePublicSetupReturn():null;const back=endpoint==='teacher'?takeLoginReturn():null;location.replace(endpoint==='teacher'?teacherLoginTarget(setup,back):'/');};}).catch(e=>{if(active)setError(koreanError(e,FALLBACK));});return()=>{active=false;};},[endpoint]);
 return <section className="ai-form"><h1>Google 로그인 확인</h1>{error?<><p role="alert">{error}</p><a href={endpoint==='teacher'?'/teacher/manage':'/'}>로그인 화면으로 돌아가기</a></>:<p role="status">Google 계정과 회원 정보를 확인하고 있어요…</p>}</section>;
}
