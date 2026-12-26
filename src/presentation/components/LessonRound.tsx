import {useEffect,useRef} from 'react';
import {useTodayRun} from '../../application/todayLessonStore';
import {useClassProgress} from '../../application/classProgressStore';
import {useNow} from '../../application/useNow';
import {currentStage,isStageGame,mainEnough,stageRounds,type TodayRun} from '../../domain/todayLesson';
import {roundIdea} from '../../domain/todayMains';
import {useLessonActivity} from './todayLessonActivity';
import {useLessonNext} from './lessonNext';

/** 지금 단계가 본게임이고 이 활동이 그 본게임인지. */
const isMainNow=(run:TodayRun|null,gameId:string):run is TodayRun=>!!run&&currentStage(run)?.kind==='main'&&isStageGame(run,gameId);
/** 이번 본게임 단계에서 이 활동을 몇 판 했는지로 다음 판에 바꿔 볼 것을 고른다(다른 본게임을 한 판은 세지 않는다). */
const nextIdea=(run:TodayRun,plays:readonly {id:string;at:number}[],gameId:string)=>{
 const mine=plays.filter(x=>x.id===gameId&&x.at>=run.stageStartedAt).length;
 return roundIdea(gameId,mine+1);
};

/**
 * 수업 화면(/hub/screen)에서 하는 '오늘 수업' 본게임의 한 판이 끝난 자리. 시계가 있던 칸에 나온다.
 * 기록은 시계가 끝나는 순간 저절로 남으므로(ClassScreenPage), 여기서는 멈추라고 알리고 한 판 더와 다음 단계만 고르게 한다.
 * 이만하면 충분한 때(mainEnough)에는 '다음 ▶'을, 아니면 '한 판 더'를 눈에 띄게 둔다.
 */
export function LessonRound({gameId,onAgain}:{gameId:string;onAgain:()=>void}){
 const live=useTodayRun(),progress=useClassProgress(),now=useNow(15000),next=useLessonNext(),title=useRef<HTMLHeadingElement>(null);
 // 누르던 '멈춤'·'한 판 끝'이 사라졌으면 초점을 이 소식으로 옮긴다. 다른 것을 만지고 있었으면 그대로 둔다. 휴대폰에서 규칙을 읽고 있었어도 소식이 보이게 한다.
 useEffect(()=>{const lost=!document.activeElement||document.activeElement===document.body;if(lost)title.current?.focus({preventScroll:true});title.current?.closest('section')?.scrollIntoView({block:'nearest'});},[]);
 // '다음 ▶'을 누르면 수업이 먼저 다음 단계가 된다. 화면이 바뀔 때까지 이 칸이 비지 않게 마지막 모습으로 그린다.
 const last=useRef(live);if(isMainNow(live,gameId))last.current=live;
 const run=last.current;
 if(!isMainNow(run,gameId))return null;
 // 다음 단계로 가라고 할 때는 다음 판에 바꿔 볼 것을 함께 권하지 않는다.
 const rounds=stageRounds(run,progress.plays),enough=mainEnough(run,rounds,now),idea=enough?undefined:nextIdea(run,progress.plays,gameId);
 return <div className="class-screen-end" data-lesson-round="recorded">
  <h2 ref={title} tabIndex={-1}>🎉 {rounds}판째 끝! <span>모두 멈춰요</span></h2>
  {idea&&<p className="lesson-round-idea" data-round-idea>🔄 <strong>다음 판은 이렇게</strong> · {idea}</p>}
  <div className="class-screen-run"><button type="button" className={enough?undefined:'primary'} onClick={onAgain} data-lesson-again data-step-next={enough?undefined:''}>🔁 한 판 더</button><button type="button" className={enough?'primary':undefined} onClick={next} data-lesson-next="round" data-step-next={enough?'':undefined}>다음 ▶</button></div>
 </div>;
}

/** 두 번째 판부터 규칙 위에 적는, 이번 판에 바꿔 볼 것. 한 판이 끝난 자리에 '다음 판은 이렇게'가 있는 동안은 되풀이하지 않는다. */
export function LessonRoundIdea({gameId}:{gameId:string}){
 const run=useTodayRun(),progress=useClassProgress(),activity=useLessonActivity();
 const idea=isMainNow(run,gameId)&&activity?.phase!=='recorded'?nextIdea(run,progress.plays,gameId):undefined;
 return idea?<p className="lesson-round-idea" data-round-idea>🔄 <strong>이번 판은 이렇게</strong> · {idea}</p>:null;
}
