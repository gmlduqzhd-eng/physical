import {SPORT_RECORD_PREFIX,isSportRecord} from './classProgress';
import {SPORT_BY_ID} from './sportsClassroom';

/** 학기 정리의 영역 이름. */
export const SPORT_RECORD_DOMAIN='종목 교실';
/** 종목 교실 기록의 이름('🏀 종목 · 농구'). 종목 기록이 아니면 undefined, 지금은 없는 종목이면 번호 대신 '종목 교실'. */
export function sportRecordName(id:string):string|undefined{
 if(!isSportRecord(id))return undefined;
 const e=SPORT_BY_ID.get(id.slice(SPORT_RECORD_PREFIX.length));
 return e?`${e.icon} 종목 · ${e.name}`:SPORT_RECORD_DOMAIN;
}
/** 이 탭에 남긴 '이미 기록한 수업'이 같은 날 같은 수업이면 그 판 번호. 다른 종목·다른 차시·다른 날이거나 값이 이상하면 null(새 수업). */
export function openedSportPlay(raw:unknown,lesson:string,day:string):string|null{
 if(!raw||typeof raw!=='object')return null;
 const r=raw as {lesson?:unknown;day?:unknown;play?:unknown};
 return r.lesson===lesson&&r.day===day&&typeof r.play==='string'&&r.play.length>0&&r.play.length<=64?r.play:null;
}
