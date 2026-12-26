import {getTwist,twistChoices,type Twist} from './signature/twists';
import {currentStage,isShortLesson,isShortRun,mainCandidates,type TodayMain,type TodayRun,type TodaySettings} from './todayLesson';
import type {ClassTwistPick} from './classTwistPick';

export {parseClassTwist,type ClassTwistPick} from './classTwistPick';

/**
 * 수업 끝에 고를 것: 오늘의 본게임과 규칙 세 장. 1~2학년 짧은 수업이거나 본게임에 판 규칙이 없으면 null.
 * 여러 차시 계획으로 연 수업(planKey)에서도 고르지 않는다: 다음 차시의 본게임은 계획표가 정해서 고른 규칙을 붙일 수 없다.
 */
export function reflectChoices(run:TodayRun):{game:string;cards:Twist[]}|null{
 const game=isShortRun(run)||run.planKey?undefined:run.plan.stages.find(s=>s.kind==='main')?.gameId,cards=twistChoices(game,run.startedAt%1e9);
 return game&&cards.length?{game,cards}:null;
}
/**
 * 새 수업을 고른 규칙의 놀이로 시작할 수 있으면 그 본게임. 이미 쓴 규칙이거나, 선생님이 본게임을 직접 골랐거나,
 * 1~2학년 짧은 수업이거나, 그 놀이가 오늘 학년·장소·준비물에 맞지 않으면 없다.
 */
export function pickedMain(pick:ClassTwistPick|null,settings:TodaySettings):TodayMain|undefined{
 if(!pick||pick.used||settings.mainId||isShortLesson(settings)||!getTwist(pick.game,pick.rule))return undefined;
 return mainCandidates(settings.grade,settings.space,settings.noGear).find(g=>g.id===pick.game);
}
/** 새 수업 첫 화면에 알릴 규칙: 오늘 본게임이 고른 놀이이고 아직 안 쓴 규칙일 때다(선생님이 그 놀이를 직접 골랐어도 첫 판에 붙으니 알린다). */
export const startTwist=(pick:ClassTwistPick|null,settings:TodaySettings,mainId:string|undefined):Twist|undefined=>!pick||pick.used||pick.game!==mainId||isShortLesson(settings)?undefined:getTwist(pick.game,pick.rule);
/**
 * 이 수업에서 연 본게임의 첫 판에 붙일 '우리 반이 고른 규칙'. 이 수업보다 먼저 고른, 아직 안 쓴 규칙이고 계획한 본게임이 그 놀이일 때만 있다.
 * 여러 차시 계획으로 연 수업(planKey)과 앞 수업을 이어받은 수업(keptAt), 다른 반이 시작한 수업에는 붙이지 않는다.
 */
export function runTwist(pick:ClassTwistPick|null,run:TodayRun|null|undefined,gameId:string,cls:string):Twist|undefined{
 if(!pick||pick.used||pick.game!==gameId||!run||run.planKey||run.keptAt!==undefined||run.cls!==cls||pick.at>=run.startedAt)return undefined;
 const stage=currentStage(run);
 return stage?.kind==='main'&&stage.gameId===gameId?getTwist(gameId,pick.rule):undefined;
}
