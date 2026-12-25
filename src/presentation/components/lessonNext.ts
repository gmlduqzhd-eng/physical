import {useCallback} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {readJsonStorage,removeStorage} from '../../application/browserStorage';
import {newPlayId,readProgress,recordPlay} from '../../application/classProgressStore';
import {loadLowRounds,saveLowRounds} from '../../application/lowRounds';
import {loadTodayRun,saveTodayRun} from '../../application/todayLessonStore';
import {CLOCK_KEY,SCORE_KEY,leftRound,parseScreenScores} from '../../domain/classScreen';
import {advanceRun,currentStage,isStageGame,lessonPath,stepStatus,withRecordedExtras,type TodayRun} from '../../domain/todayLesson';
import {getLessonActivity} from './todayLessonActivity';
import {JUST_MOVED_MS,holdNext,justMoved} from './pressGuard';
export {JUST_MOVED_MS,holdNext,justMoved};

/**
 * 활동 화면에서 '오늘 수업'으로 나온 뒤 거기서 넘어가거나 마칠 때: 하던 판을, 활동 화면에서 '다음 ▶'을 누른 것과 똑같이 남긴다.
 * 수업 화면의 시계(공·도구 본게임)와 끝까지 한 1~2학년 놀이가 여기에 든다. 대표 게임은 나올 때 결과를 볼지 먼저 묻는다.
 */
export function recordLeftPlay(run:TodayRun){
 const stage=currentStage(run);
 if(!stage||getLessonActivity())return;
 const from=run.stageStartedAt,played=(id:string)=>readProgress().plays.some(x=>x.id===id&&x.at>=from);
 const raw=readJsonStorage(CLOCK_KEY,'session') as {id?:unknown}|null|undefined,id=raw?.id;
 if(typeof id==='string'&&stage.kind==='main'&&isStageGame(run,id)){
  const round=leftRound(raw,id,from,Date.now(),played(id),parseScreenScores(readJsonStorage(SCORE_KEY,'session'),id,from).some(Boolean));
  if(round){recordPlay(id,round.at,round.play??newPlayId());removeStorage(CLOCK_KEY,'session');}
 }
 const low=stage.gameId?loadLowRounds(stage.gameId,from):undefined;
 if(stage.gameId&&low&&low.rounds>0&&low.done.length&&!low.recorded){recordPlay(stage.gameId,Date.now(),newPlayId());saveLowRounds(stage.gameId,from,{...low,recorded:true});}
}

/**
 * '오늘 수업'에서 다음 단계로 가는 하나뿐인 길. 막대·활동 끝 화면·오늘 수업 화면의 '다음 ▶'이 모두 이것을 부른다.
 * 하던 활동이 있으면 한 만큼 기록하게 하고(기록할 만큼 했는지는 활동이 판단한다), 이 단계를 했는지 건너뛰었는지는 앱이 정해 남긴다.
 * 넘어갔으면 갈 주소, 방금 넘어왔거나 하는 수업이 없으면 null.
 */
export function goNextStage(now=Date.now()):string|null{
 const before=loadTodayRun();
 if(!before||!currentStage(before)||justMoved())return null;
 const activity=getLessonActivity();
 if(activity&&activity.phase!=='recorded'){activity.record?.();activity.cleanup?.();}
 recordLeftPlay(before);
 // record가 수업을 고쳤을 수 있어(시작한 때 등) 다시 읽는다. 하다가 다른 게임으로 바꿨어도 먼저 한 게임이 이 단계에 남게 함께 센다.
 const plays=readProgress().plays,run=withRecordedExtras(loadTodayRun()??before,plays),next=advanceRun(run,stepStatus(run,plays),now);
 holdNext();saveTodayRun(next);
 return lessonPath(next);
}
export function useLessonNext():()=>boolean{
 const navigate=useNavigate(),{pathname,search}=useLocation();
 return useCallback(()=>{
  const to=goNextStage();if(to===null)return false;
  // 이미 오늘 수업 화면이면(돌아보기·끝 화면) 같은 주소를 한 번 더 쌓지 않는다. 새 수업 주소의 꼬리표가 남아 있으면 비워, 새로고침해도 이 수업이 나오게 한다.
  if(to!==pathname)navigate(to);else if(search)navigate(to,{replace:true});
  window.scrollTo(0,0);return true;
 },[navigate,pathname,search]);
}
