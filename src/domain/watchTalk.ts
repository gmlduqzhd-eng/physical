import type {GameDef} from './gamesData';

/** 보고 말하기: 친구의 작품이나 상대의 동작을 보고 말할 때 쓰는 문장 틀. 점수나 순위를 말하지 않고, 본 것을 말하게 돕는다. */
export const WATCH_TALK:Readonly<Record<'표현'|'스포츠'|'혼자 겨루기',readonly string[]>>={
 표현:['가장 기억에 남는 장면은 ____ 이에요. ____ 하는 느낌이 들었어요.','____ 을 나타내려고 ____ 하게 움직인 것 같아요.','나라면 ____ 부분을 ____ 하게 해 보고 싶어요.'],
 스포츠:['상대가 ____ 할 때 잘했어요.','우리 편 ____ 번이 빈 곳으로 움직여서 도움이 됐어요.','다음 판에는 ____ 을 따라 해 보고 싶어요.'],
 '혼자 겨루기':['친구가 ____ 할 때 잘했어요.','친구는 ____ 을 보고 ____ 을 바꾼 것 같아요.','다음에는 나도 ____ 을 따라 해 보고 싶어요.'],
};
/** 영역에 맞는 틀. 상대가 없는 기술형·생태형 스포츠는 짝의 움직임을 말한다. 운동 영역은 겨루거나 보여 주는 일이 적어 쓰지 않는다. */
export const watchTalkFor=(game:Pick<GameDef,'domain'|'sportType'>|undefined):readonly string[]=>game?.domain==='표현'?WATCH_TALK.표현:game?.domain==='스포츠'?WATCH_TALK[game.sportType==='전략형'?'스포츠':'혼자 겨루기']:[];
