/**
 * 학년·상황에 맞게 바꿔 하기: 더 쉽게 · 더 어렵게 · 인원이 적을 때 · 좁은 곳에서.
 * 활동마다 따로 적은 '쉽게·어렵게'가 있으면 그것을 쓰고(여기서는 빼고), 없으면 활동 묶음에 맞는 도움말을 보여 준다.
 * 인원·공간 도움말은 그 활동의 인원(혼자·짝·모둠)과 할 수 있는 곳(교실 여부)에 맞춰 고른다.
 */
import type {GameDef} from './gamesData';
import {activityFit} from './activityFit';
import {activityGroup,type ActivityGroupId} from './activityGroups';
import {desksStay} from './lowDesks';

export type VariationLabel='더 쉽게'|'더 어렵게'|'인원이 적을 때'|'좁은 곳에서';
export interface Variation {label:VariationLabel;text:string}

const LEVEL:Record<ActivityGroupId,{easy:string;hard:string}>={
 expedition:{easy:'한 번에 한 지점만 보여 주고, 모둠이 함께 답을 정한 뒤 움직여요.',hard:'제한 시간을 줄이거나, 지점마다 몸으로 하는 동작을 하나씩 더 붙여요.'},
 reaction:{easy:'신호 사이 시간을 길게 두고, 신호를 두 가지만 써요.',hard:'신호를 더 빨리 바꾸고, "반대로 하기" 규칙을 하나 더해요.'},
 balance:{easy:'벽이나 의자를 짚고 하거나, 버티는 시간을 절반으로 줄여요.',hard:'버티는 시간을 늘리거나 팔 위치를 바꿔 봐요. 옆 친구와 간격은 더 넓게 둬요.'},
 fitness:{easy:'횟수나 시간을 절반으로 줄이고, 걸어서 해도 된다고 알려 줘요.',hard:'한 판을 조금 길게 하되, 쉬는 시간도 함께 늘려요.'},
 moving:{easy:'달리기 대신 빠르게 걷기로 하고, 움직일 거리를 줄여요.',hard:'옆걸음·뒤로 걷기처럼 이동 방법을 바꾸거나, 들를 곳을 하나 늘려요.'},
 ball:{easy:'거리를 가깝게, 표적을 크게 하고 부드러운 공이나 풍선을 써요.',hard:'거리를 한 걸음씩 늘리거나 잘 안 쓰는 손으로 해 봐요.'},
 team:{easy:'모둠을 작게 나누고, 누가 무엇을 할지 미리 정해 줘요.',hard:'말 없이 몸짓으로만 의논하게 하거나 제한 시간을 줄여요.'},
 rhythm:{easy:'박자를 느리게 하고, 동작을 두 개만 이어요.',hard:'박자를 빠르게 하거나, 모둠이 새 동작 하나를 만들어 넣어요.'},
 thinking:{easy:'기억할 개수를 줄이고, 힌트를 화면이나 칠판에 남겨 둬요.',hard:'기억할 개수를 늘리거나 거꾸로 된 순서로 해 봐요.'},
 calm:{easy:'앉아서 하거나, 한 동작을 짧게 해요.',hard:'숨을 더 길게 내쉬며 천천히 하고, 동작 하나를 더 이어요.'},
 safety:{easy:'상황을 하나만 골라 선생님이 먼저 시범을 보여 줘요.',hard:'모둠이 새 상황을 만들어 다른 모둠에 문제로 내요.'},
};

function fewPeople(game:Pick<GameDef,'type'|'spaces'|'activityType'|'durationMinutes'>):string{
 const fit=activityFit(game);
 if(fit.people.includes('혼자'))return '혼자서도 할 수 있어요. 기록을 적어 두고 지난번의 나와 겨뤄요.';
 if(fit.people.includes('짝'))return '홀수면 세 명이 한 조가 되어, 한 명씩 돌아가며 지켜보고 알려 주는 역할을 맡아요.';
 return '모둠을 2~3명으로 줄이고, 한 사람이 여러 역할을 번갈아 맡아요. 선생님이 한 모둠이 되어 함께해도 좋아요.';
}
function smallSpace(game:Pick<GameDef,'type'|'spaces'|'activityType'|'durationMinutes'>):string{
 if(desksStay(game.type))return '교실에서도 돼요. 책상은 그대로 두고 의자 옆에서 해요.';
 return activityFit(game).spaces.includes('교실')
  ?'교실에서도 돼요. 책상을 벽 쪽으로 밀어 길을 만들고, 뛰지 말고 걸어서 움직여요.'
  :'넓은 곳이 없으면 거리를 절반으로 줄이고 달리기는 빠르게 걷기로 바꿔요. 교실이라면 제자리에서 하는 동작으로 바꿔요.';
}

/** hasOwnLevels: 활동에 따로 적은 '쉽게·어렵게'가 이미 있으면 true(같은 내용을 두 번 보여 주지 않게). */
export function activityVariations(game:GameDef,hasOwnLevels:boolean):Variation[]{
 const level=LEVEL[activityGroup(game).id];
 return [
  ...(hasOwnLevels?[]:[{label:'더 쉽게' as const,text:level.easy},{label:'더 어렵게' as const,text:level.hard}]),
  {label:'인원이 적을 때',text:fewPeople(game)},
  {label:'좁은 곳에서',text:smallSpace(game)},
 ];
}
