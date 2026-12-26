import {progressSaveFailed,retryProgress,useClassProgress} from '../../application/classProgressStore';
import {useNow} from '../../application/useNow';
import {currentStage,lastStagePlayAt,mainEnough,stageRepeat,stageRepeatText,stageRounds,type TodayRun} from '../../domain/todayLesson';
import {SaveFailedNote} from './SaveFailed';
import './LessonAgainCard.css';

/**
 * 오늘 수업에서 활동을 마친 결과 카드: 지금까지 몇 분 했는지 한 줄과, '한 번 더' / '다음 ▶' 두 단추.
 * 시간이 남으면 '한 번 더'를, 다 썼으면 '다음 ▶'을 크게 둔다('오늘 수업' 화면과 같은 규칙).
 */
export function LessonAgainCard({run,onAgain,onNext}:{run:TodayRun;onAgain:()=>void;onNext:()=>void}){
 const {plays}=useClassProgress(),now=Math.max(useNow(15000),lastStagePlayAt(run,plays));
 const stage=currentStage(run),repeat=stageRepeat(run,plays,now);
 if(!stage)return null;
 // 한 번의 시간을 재는 단계(준비·정리운동)가 아니면 본게임 규칙을 따르고, 그 밖에는 다음으로 간다.
 const again=repeat?repeat.again:stage.kind==='main'&&!mainEnough(run,stageRounds(run,plays),now);
 // 큰 단추와 작은 단추가 자리를 바꿀 때 key가 달라 새로 그려진다: 누르는 사이에 바뀌어도 다른 단추가 눌리지 않는다.
 const button=(kind:'again'|'next',big:boolean)=><button key={`${kind}-${big}`} type="button" onClick={kind==='again'?onAgain:onNext} data-lesson-again={kind==='again'||undefined} data-lesson-next={kind==='next'?'card':undefined} data-step-next={big?'':undefined}
  className={`${kind==='next'?'lesson-next ':''}${big?'game-stage-primary lesson-again-big':'lesson-again-small'}`}>{kind==='again'?'🔁 한 번 더':'다음 ▶'}</button>;
 return <div className="lesson-again" data-recommend={again?'again':'next'}>
  {repeat&&<p className="lesson-again-line" role="status">{stageRepeatText(stage,repeat)}</p>}
  {button(again?'again':'next',true)}
  {button(again?'next':'again',false)}
 </div>;
}

/** 저절로 기록하는 결과 화면: 이 기기에 저장하지 못했을 때만 알린다(묻지 않고 남기므로, 못 남긴 것도 보여야 한다). */
export function ProgressSaveNote(){
 useClassProgress();
 return progressSaveFailed()?<SaveFailedNote what="우리 반 기록을" retry={retryProgress}/>:null;
}
