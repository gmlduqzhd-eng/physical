/**
 * '오늘 수업' 화면에서 마지막으로 고른 학년·공간·시간·팀 수와, 오늘 '다른 활동으로'를 누른 횟수를 이 기기에 둔다.
 * 학생 정보가 아니라 수업 설정이라 오래 둬도 된다(서버로 보내지 않는다).
 */
import {readStorage,writeStorage} from './browserStorage';
import {autoGear,localDayKey,parseTodaySettings,type TodaySettings} from '../domain/todayLesson';

const SETTINGS_KEY='physical_today_settings_v1';
const SHUFFLE_KEY='physical_today_shuffle_v1';

/** 한 번도 고른 적이 없는 기기(처음 쓰는 선생님)에서는 준비물 없는 본게임부터 보여 준다(autoGear). '바꾸기'에서 바꿀 수 있다. */
export function loadTodaySettings():TodaySettings{
 const saved=readStorage(SETTINGS_KEY);
 if(saved===null)return autoGear({...parseTodaySettings(null),gearAuto:true});
 try{return parseTodaySettings(JSON.parse(saved));}catch{return parseTodaySettings(null);}
}
export function saveTodaySettings(s:TodaySettings){
 writeStorage(SETTINGS_KEY,JSON.stringify({grade:s.grade,space:s.space,minutes:s.minutes,teams:s.teams,...(s.noGear?{noGear:true}:{}),...(s.gearAuto?{gearAuto:true}:{})}));
}
const readShuffle=(now:number,key:'n'|'step'):number=>{
 try{
  const v=JSON.parse(readStorage(SHUFFLE_KEY)??'null') as {day?:unknown;n?:unknown;step?:unknown}|null,n=v?.[key];
  return v&&v.day===localDayKey(now)&&typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0;
 }catch{return 0;}
};
/** 오늘 '다른 활동으로'를 몇 번 눌렀는지(날이 바뀌면 0). */
export const loadTodayShuffle=(now:number)=>readShuffle(now,'n');
/** 오늘 본게임을 '화면 게임 ↔ 공·도구 활동'으로 바꾸며 넘긴 칸 수(날이 바뀌면 0, 예전 저장 값에는 없다). */
export const loadTodayMainStep=(now:number)=>readShuffle(now,'step');
export function saveTodayShuffle(now:number,n:number,step=0){writeStorage(SHUFFLE_KEY,JSON.stringify({day:localDayKey(now),n,...(step?{step}:{})}));}
