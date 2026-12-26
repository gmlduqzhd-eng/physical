import {useNavigate} from 'react-router-dom';
import {useClassProgress} from '../../application/classProgressStore';
import {loadTodayRun,saveTodayRun,useTodayRun} from '../../application/todayLessonStore';
import {useNow} from '../../application/useNow';
import {otherMainAfterTwo} from '../../domain/lessonOtherMain';
import {addExtraMain,mainPath} from '../../domain/todayLesson';
import {getLessonActivity} from './todayLessonActivity';

/**
 * 본게임에서 같은 놀이를 두 판 한 뒤 결과 화면의 큰 단추가 될 '다른 놀이로'(권할 것이 없으면 undefined).
 * 여는 일은 '더보기'의 '다른 본게임 고르기'(LessonMainMore)와 똑같이 한다.
 */
export function useLessonOtherMain(gameId:string,on:boolean):{label:string;go:()=>void}|undefined{
 const navigate=useNavigate(),run=useTodayRun(),progress=useClassProgress(),now=useNow(15000);
 const other=on?otherMainAfterTwo(run,progress.plays,gameId,now):undefined;
 if(!run||!other)return undefined;
 return {label:`다른 놀이로 · ${other.emoji} ${other.name}`,go:()=>{
  const activity=getLessonActivity();if(activity&&activity.phase!=='recorded')activity.record?.();activity?.cleanup?.();
  saveTodayRun(addExtraMain(loadTodayRun()??run,other.id));navigate(mainPath(other.id,run.plan.settings.teams));
 }};
}
