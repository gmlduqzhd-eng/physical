import {LOW_PLAY_BY_ID,type LowPlayDef} from './lowPlays';

/**
 * 때에 맞는 1~2학년 놀이 묶음: 네 계절 · 입학 첫 주 · 운동회 전.
 * 새 놀이와 이미 있는 놀이를 섞어 네 가지씩만 보여 준다. 지금 달에 맞는 묶음이 먼저 열린다.
 */
export interface LowTime {id:string;label:string;emoji:string;note:string;plays:readonly [string,string,string,string]}
export const LOW_TIMES:readonly LowTime[]=[
 {id:'spring',label:'봄',emoji:'🌷',note:'새싹처럼 기지개를 켜고 밖으로 나가요.',plays:['low-season-spring','low-story-forest','low-animal-fly','low-street-shadow']},
 {id:'summer',label:'여름',emoji:'🏖️',note:'더운 날엔 짧게 하고 물을 자주 마셔요.',plays:['low-season-summer','low-story-sea','low-story-rain','low-calm-wave']},
 {id:'autumn',label:'가을',emoji:'🍂',note:'선선한 날, 많이 걷고 뻗어요.',plays:['low-season-autumn','low-street-hopscotch','low-street-tail','low-animal-parade']},
 {id:'winter',label:'겨울',emoji:'⛄',note:'교실에서 몸을 천천히 데워요.',plays:['low-season-winter','low-story-snowman','low-ball-balloon','low-calm-snowman']},
 {id:'first-week',label:'입학 첫 주',emoji:'🏫',note:'서로 인사하고 학교 약속을 익혀요.',plays:['low-season-friend','low-season-school','low-habit-line','low-animal-freeze']},
 {id:'sports-day',label:'운동회 전',emoji:'🎽',note:'이기기보다 함께 움직이고 응원해요.',plays:['low-season-sports','low-season-cheer','low-ball-basket','low-street-circle']},
];
/** 그 날짜에 먼저 열 묶음: 3월 첫 두 주는 입학 첫 주, 나머지는 계절. 운동회 날짜는 학교마다 달라 직접 고른다. */
export function lowTimeFor(date:Date):LowTime{
 const month=date.getMonth()+1;
 const id=month===3&&date.getDate()<=14?'first-week':month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter';
 return LOW_TIMES.find(t=>t.id===id)!;
}
export const lowTimePlays=(t:LowTime):LowPlayDef[]=>t.plays.map(id=>LOW_PLAY_BY_ID.get(id)!);
