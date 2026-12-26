import {currentStage,isStageGame,mainEnough,otherMains,stageRounds,type TodayRun} from './todayLesson';
import type {TodayMain} from './todayMains';

/** 같은 본게임을 이만큼 했으면 결과 화면이 다른 본게임을 먼저 권한다. */
export const SAME_MAIN_ROUNDS=2;
/**
 * 수업의 본게임 단계에서 같은 놀이를 두 판 했을 때 결과 화면의 큰 단추로 권할 다른 본게임(없으면 undefined).
 * 권할 수 있는지는 '다른 본게임 고르기'(LessonMainMore)와 같은 규칙이다: 본게임을 이만하고 넘어갈 때(mainEnough)이거나 맞는 놀이가 없으면 권하지 않는다.
 */
export function otherMainAfterTwo(run:TodayRun|null|undefined,plays:readonly {id:string;at:number}[],gameId:string,now:number):TodayMain|undefined{
 if(!run||currentStage(run)?.kind!=='main'||!isStageGame(run,gameId))return undefined;
 if(plays.filter(p=>p.id===gameId&&p.at>=run.stageStartedAt).length<SAME_MAIN_ROUNDS||mainEnough(run,stageRounds(run,plays),now))return undefined;
 return otherMains(run,3,gameId)[0];
}
