import {useNavigate} from 'react-router-dom';
import {saveTodayRun,useTodayRun} from '../../application/todayLessonStore';
import {useClassProgress} from '../../application/classProgressStore';
import {useNow} from '../../application/useNow';
import {addExtraMain,currentStage,isStageGame,lessonOver,mainClockText,mainEnough,mainPath,otherMains,stageRounds,stageUsed} from '../../domain/todayLesson';
import {getLessonActivity} from './todayLessonActivity';
import '../TodayLesson.css';

/**
 * '오늘 수업' 본게임을 한 판 기록한 뒤 결과 화면에 붙는 줄: 본게임을 몇 분째 하고 있는지와, 바로 이어 할 다른 본게임 두세 개.
 * 새 판을 하기에 시간이 모자라면 다른 본게임을 권하지 않고 다음 단계로 이끈다('오늘 수업' 화면과 같은 규칙).
 * 본게임 단계의 게임이 아니면(활동 목록에서 따로 연 게임 등) 아무것도 보이지 않는다.
 */
export function LessonMainMore({gameId}:{gameId:string}){
 const navigate=useNavigate(),run=useTodayRun(),progress=useClassProgress(),now=useNow(15000);
 const stage=run?currentStage(run):undefined;
 if(!run||stage?.kind!=='main'||!isStageGame(run,gameId))return null;
 const rounds=stageRounds(run,progress.plays),enough=mainEnough(run,rounds,now),others=enough?[]:otherMains(run,3,gameId);
 const open=(id:string)=>{getLessonActivity()?.cleanup?.();saveTodayRun(addExtraMain(run,id));navigate(mainPath(id,run.plan.settings.teams));};
 return <div className="lesson-more" data-lesson-more data-enough={enough||undefined}>
  <p className="lesson-more-clock">{mainClockText(run,now,rounds)}</p>
  {enough?<p>{lessonOver(run,now)?'수업 시간이 끝났어요. 오늘 수업으로 가서 마쳐요.':`${stageUsed(run,now)?'계획한 시간을 다 썼어요':'이만하면 충분해요'}. 오늘 수업으로 가서 다음 단계를 열어요.`}</p>
   :others.length>0&&<><p>다른 본게임으로 바로 이어 하기</p><div className="lesson-more-list">{others.map(g=><button key={g.id} type="button" onClick={()=>open(g.id)} data-lesson-more-main={g.id}>{g.emoji} {g.name}</button>)}</div></>}
 </div>;
}
