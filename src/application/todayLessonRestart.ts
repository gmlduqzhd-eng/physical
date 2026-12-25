import {currentStage,restartLesson} from '../domain/todayLesson';
import {currentClassId} from './classRosterStore';
import {movePlayResume} from './playResume';
import {loadTodayRun,saveTodayRun} from './todayLessonStore';

/**
 * '지금부터 40분'을 눌렀을 때('오늘 수업' 화면과 위쪽 막대가 함께 쓴다). 지금 고른 반의 수업으로 하고, 하던 활동의 '이어 하기'도 새 시각으로 옮긴다.
 * 그사이 기록하거나 단계를 넘겨 고칠 것이 없어졌으면 아무것도 하지 않는다.
 */
export function restartTodayRun(at:{rounds:number;playing?:boolean;lastPlayAt?:number}):void{
 const run=loadTodayRun(),next=run&&restartLesson(run,{...at,now:Date.now()});
 if(!run||!next)return;
 saveTodayRun({...next,cls:currentClassId()});
 const id=currentStage(run)?.gameId;
 if(id&&next.stageStartedAt!==run.stageStartedAt)movePlayResume(id,run.stageStartedAt,next.stageStartedAt);
}
