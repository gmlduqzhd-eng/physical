import {useClassProgress} from '../../application/classProgressStore';
import {useNow} from '../../application/useNow';
import {currentStage,lastStagePlayAt,stageRepeat,stageRepeatText,type TodayRun} from '../../domain/todayLesson';
import './LessonAgainCard.css';

/**
 * 오늘 수업의 준비·정리운동을 마친 결과 카드 맨 위: 지금까지 몇 분 했는지 한 줄과, 한 번 더 / 다음 단계 두 단추.
 * 시간이 남으면 '한 번 더'를, 다 썼으면 '다음 단계로'를 크게 둔다('오늘 수업' 화면과 같은 규칙).
 */
export function LessonAgainCard({run,onAgain,onNext}:{run:TodayRun;onAgain:()=>void;onNext:()=>void}){
 const {plays}=useClassProgress(),now=useNow(15000);
 const stage=currentStage(run),repeat=stageRepeat(run,plays,Math.max(now,lastStagePlayAt(run,plays)));
 if(!stage)return null;
 const again=!!repeat?.again;
 // 큰 단추와 작은 단추가 자리를 바꿀 때 key가 달라 새로 그려진다: 누르는 사이에 바뀌어도 다른 단추가 눌리지 않는다.
 const button=(kind:'again'|'next',big:boolean)=><button key={`${kind}-${big}`} type="button" onClick={kind==='again'?onAgain:onNext} data-lesson-again={kind==='again'||undefined}
  className={`${kind==='next'?'lesson-next ':''}${big?'game-stage-primary lesson-again-big':'lesson-again-small'}`}>{kind==='again'?'🔁 한 번 더':'다음 단계로 ▶'}</button>;
 return <div className="lesson-again" data-recommend={again?'again':'next'}>
  {repeat&&<p className="lesson-again-line" role="status">{stageRepeatText(stage,repeat)}</p>}
  {button(again?'again':'next',true)}
  {button(again?'next':'again',false)}
 </div>;
}
