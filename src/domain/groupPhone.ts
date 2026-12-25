import type {GameDef} from './gamesData';
import {lessonMeta} from './activityFit';
import {isSignatureId} from './signatureGames';

/**
 * 모둠마다 휴대폰(또는 패드) 한 대를 두고 여럿이 함께 하는 활동인가. '모둠 폰 수업'의 활동 목록이 이 기준을 쓴다.
 * 활동 자료에 '모둠별 1대'가 적혀 있고, 혼자('개인') 말고 여럿이 하는 방식이 하나라도 있어야 한다.
 * 대표 게임(sig-*)은 TV 한 대로 반 전체가 하는 게임이라 자료에 무엇이 적혀 있든 들어가지 않는다.
 */
export function usesGroupPhone(game:Pick<GameDef,'type'>):boolean{
 const lesson=lessonMeta(game.type);
 return !isSignatureId(game.type)&&!!lesson&&lesson.deviceMode.includes('모둠별 1대')&&lesson.activityModes.some(mode=>mode!=='개인');
}
