import {useEffect,useState} from 'react';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import type {PhonePlay as Play} from '../../../domain/phonePlayCatalog';
import type {PlayResume} from '../../../application/playResume';
import {phoneAgain} from '../../../application/playResumePhone';
import {PhonePlayClass} from './common/PhonePlayClass';
import {isTeacherRun} from './common/teacherRun';
import './common/PhonePlay.css';

/**
 * 오늘 수업 준비·정리운동의 '한 번 더'. 규칙은 방금 했으므로 시작 화면과 규칙 카드를 건너뛰고 3-2-1부터 바로 다시 한다.
 * 그만두거나 이어 갈 설정이 없으면 onLeave로 원래 시작 화면을 연다.
 */
export function PhonePlayAgain({play,last,onLeave,enqueueAction}:{play:Play;last:PlayResume;onLeave:()=>void;enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}){
 const [again]=useState(()=>phoneAgain(last,play)),[teacher]=useState(isTeacherRun);
 useEffect(()=>{if(!again)onLeave();},[again,onLeave]);
 return again&&<PhonePlayClass play={play} taskSeconds={again.taskSeconds} seated={again.seated} level={again.level} sound={again.sound} pace={again.pace} rolesReady teacher={teacher} resume={again} onLeave={onLeave} enqueueAction={enqueueAction}/>;
}
