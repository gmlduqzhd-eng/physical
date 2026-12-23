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
const isPlayId=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=64;
/** 이 탭에서 오늘 기록한 수업들(수업 이름 → 마지막 판 번호). 다른 날 것이거나 값이 이상하면 버린다. */
export function recordedToday(raw:unknown,day:string):Record<string,string>{
 if(!raw||typeof raw!=='object'||(raw as {day?:unknown}).day!==day)return {};
 const plays=(raw as {plays?:unknown}).plays;
 return plays&&typeof plays==='object'&&!Array.isArray(plays)?Object.fromEntries(Object.entries(plays).filter((e):e is [string,string]=>isPlayId(e[1]))):{};
}
/** 같은 날 같은 수업(차시)을 이미 기록했으면 그 판 번호. 다른 종목을 기록하고 돌아와도 이어진다. 아니면 null(새 수업). */
export function openedSportPlay(raw:unknown,lesson:string,day:string):string|null{
 const plays=recordedToday(raw,day);
 return Object.hasOwn(plays,lesson)?plays[lesson]:null;
}
