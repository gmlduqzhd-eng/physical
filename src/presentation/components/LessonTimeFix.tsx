import {useClassProgress} from '../../application/classProgressStore';
import {loadLowRounds} from '../../application/lowRounds';
import {saveTodayRun} from '../../application/todayLessonStore';
import {restartTodayRun} from '../../application/todayLessonRestart';
import {useNow} from '../../application/useNow';
import {END_SHIFT_STEP,currentStage,extendText,lessonOver,restartLesson,restartText,shiftLessonEnd,stageRounds,type TodayRun} from '../../domain/todayLesson';

/**
 * 위쪽 막대에서 수업 시간을 바로잡는 단추 하나. 고칠 것이 있을 때만 보인다(제시간에 하는 수업에서는 나오지 않는다).
 * - 미리 눌러 둔 채 기다린 첫 단계: '지금부터 40분'
 * - 수업 시간이 끝났는데 종이 아직일 때: '5분 더'
 * 둘 다 끝나는 시각을 함께 적어, 누르면 종보다 늦어지는지 먼저 알 수 있게 한다. 하던 활동은 그대로 이어진다.
 */
export function LessonTimeFix({run,playing,result}:{run:TodayRun;playing:boolean;/** 한 번을 마치고 기록만 남았는지. */result:boolean}){
 const {plays}=useClassProgress(),now=useNow(15000),stage=currentStage(run);
 if(!stage)return null;
 // 다 하고 기록만 남은 한 번도 센다: 제시간에 준비운동을 마친 반에 '지금부터 40분'이 나오지 않게.
 const rounds=Math.max(stageRounds(run,plays),stage.gameId?loadLowRounds(stage.gameId,run.stageStartedAt).rounds:0,result?1:0);
 const restart=restartLesson(run,{now,rounds,playing}),next=restart??(lessonOver(run,now)?shiftLessonEnd(run,END_SHIFT_STEP,now):undefined);
 if(!next)return null;
 const fix=()=>{
  if(restart)restartTodayRun({rounds,playing});else saveTodayRun(shiftLessonEnd(run,END_SHIFT_STEP,Date.now()));
  // 누르면 이 단추가 사라지므로 초점을 남은 시간으로 옮긴다('다음 단계'로 옮기면 Enter를 이어 누를 때 단계가 넘어간다).
  document.querySelector<HTMLElement>('.today-bar-left')?.focus();
 };
 return <button type="button" className="today-bar-fix" onClick={fix} data-time-fix={restart?'restart':'more'}>{restart?restartText(next):extendText(next)}</button>;
}
