import {RECOMMENDED_SPORTS,SPORT_EVENTS,type SportEvent,type SportGrade} from './sportsClassroom';
import {isSportRecord,sportRecordId} from './classProgress';
import {hashText} from './todayMains';
import {FIT_SPACES,type FitSpace} from './activityFit';
import type {TodayGrade} from './todayLesson';

const GRADE:Record<TodayGrade,SportGrade>={'1~2학년':'1-2','3~4학년군':'3-4','5~6학년군':'5-6'};
const PLACE:Record<FitSpace,string>={[FIT_SPACES[0]]:'교실',[FIT_SPACES[1]]:'강당',[FIT_SPACES[2]]:'운동장'};
/**
 * 오늘 수업의 본게임 아래에 권하는 종목 수업 하나. 학년과 장소가 맞는 종목 가운데 준비물이 간단한 추천 종목을 먼저 본다.
 * 같은 날·같은 학년·같은 장소면 늘 같고, 지난번에 한 종목은 되도록 뺀다.
 */
export function sportForToday(grade:TodayGrade,space:FitSpace,day:string,history:readonly string[]=[]):SportEvent|undefined{
 const fit=SPORT_EVENTS.filter(e=>e.grades.includes(GRADE[grade])&&e.place.includes(PLACE[space]));
 const easy=fit.filter(e=>RECOMMENDED_SPORTS.includes(e.id)),pool=easy.length>1?easy:fit;
 const last=history.find(isSportRecord),fresh=pool.filter(e=>sportRecordId(e.id)!==last),list=fresh.length?fresh:pool;
 return list.length?list[hashText(`${day}|${grade}|${space}`)%list.length]:undefined;
}
