import {useNavigate} from 'react-router-dom';
import {loadTodayRun,saveTodayRun,useTodayRun} from '../../application/todayLessonStore';
import {useClassProgress} from '../../application/classProgressStore';
import {useNow} from '../../application/useNow';
import {addExtraMain,currentStage,isStageGame,lessonOver,mainClockText,mainEnough,mainPath,otherMains,stageRounds,stageUsed} from '../../domain/todayLesson';
import {getLessonActivity} from './todayLessonActivity';
import '../TodayLesson.css';

/**
 * '오늘 수업' 본게임에서 고르는 다른 본게임 두세 개와, 본게임을 몇 분째 하고 있는지 알리는 줄. 수업 화면과 결과 화면의 '더보기' 안에 둔다.
 * 새 판을 하기에 시간이 모자라면 다른 본게임을 권하지 않는다('오늘 수업' 화면과 같은 규칙).
 * 본게임 단계의 게임이 아니면(활동 목록에서 따로 연 게임 등) 아무것도 보이지 않는다.
 */
export function LessonMainMore({gameId}:{gameId:string}){
 const navigate=useNavigate(),run=useTodayRun(),progress=useClassProgress(),now=useNow(15000);
 const stage=run?currentStage(run):undefined;
 if(!run||stage?.kind!=='main'||!isStageGame(run,gameId))return null;
 const rounds=stageRounds(run,progress.plays),enough=mainEnough(run,rounds,now),others=enough?[]:otherMains(run,3,gameId);
 // 판을 끝내지 않고 옮겨 가도 '다음 ▶'으로 넘어갈 때처럼 한 만큼 남긴다(기록할 만큼 했는지는 활동이 판단한다).
 const open=(id:string)=>{const activity=getLessonActivity();if(activity&&activity.phase!=='recorded')activity.record?.();activity?.cleanup?.();saveTodayRun(addExtraMain(loadTodayRun()??run,id));navigate(mainPath(id,run.plan.settings.teams));};
 return <div className="lesson-more" data-lesson-more data-enough={enough||undefined}>
  <p className="lesson-more-clock">{mainClockText(run,now,rounds)}</p>
  {enough?<p>{lessonOver(run,now)?'수업 시간이 끝났어요':stageUsed(run,now)?'계획한 시간을 다 썼어요':'이만하면 충분해요'}</p>
   :others.length>0&&<><p>다른 본게임 고르기</p><div className="lesson-more-list">{others.map(g=><button key={g.id} type="button" onClick={()=>open(g.id)} data-lesson-more-main={g.id}>{g.emoji} {g.name}</button>)}</div></>}
 </div>;
}
