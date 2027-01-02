import {isRecord} from './browserStorage';
import {parseNotes} from './activityNotes';
import {parseDoneMarks} from './doneActivities';
import {parseFavorites} from './useActivityFavorites';
import {parseLeague} from './leagueStore';
import {parseGear} from '../domain/ownedGear';
import {medalStandings,parseMedalTally} from '../domain/sportsClassroom';
import {parseTodaySettings} from '../domain/todayLesson';
import {parsePinnedWeek,weekKeyOf} from '../domain/weekPlan';
import {parseTermChoice} from '../domain/termPlan';
import type {BackupExtras} from '../domain/classBackup';
import {DEFAULT_CLASS_ID,type ClassRoster} from '../domain/classRoster';

/**
 * 보관 파일의 덤(메모·즐겨찾기·'해 봤어요' 등)을 화면마다 쓰는 거르기 함수로 거른다.
 * 활동 자료가 커서 파일을 가져올 때만 받는다(classBackupStore의 readBackupFile).
 * 비었거나 모양이 이상한 칸은 없는 것으로 본다. 그래서 가져와도 이 기기의 것을 빈 값으로 지우지 않는다.
 */
export function parseBackupExtras(raw:unknown,roster:ClassRoster,now=Date.now()):BackupExtras{
 const file=isRecord(raw)?raw:{},rows=Array.isArray(file.classes)?file.classes.filter(isRecord):[],device=isRecord(file.device)?file.device:{};
 const some=<T extends object>(v:T)=>Object.keys(v).length?v:undefined;
 const classes:BackupExtras['classes']=new Map();
 // 메달과 리그전을 모든 반이 함께 쓰던 때의 파일은 device에 들어 있다. 그때 화면이 보여 주던 대로 처음 반의 것으로 읽는다.
 const shared=rows.some(r=>r.medals||r.league)?{}:{medals:device.medals,league:device.league};
 for(const {id} of roster.classes){
  const own=rows.find(r=>String(r.id)===id);if(!own)continue;
  const row=id===DEFAULT_CLASS_ID?{...shared,...own}:own;
  const term=isRecord(row.term)?{v:1,...parseTermChoice(row.term)}:undefined;
  // 지난주에 정한 계획은 이미 풀린 것이라 가져오지 않는다.
  const done=some(parseDoneMarks(row.done)),week=parsePinnedWeek(row.week,weekKeyOf(now),parseTodaySettings);
  const medals=parseMedalTally(row.medals),league=parseLeague(row.league),hasMedals=medalStandings(medals).length>0,hasLeague=!!league&&Object.keys(league.scores).length>0;
  if(done||week||term||hasMedals||hasLeague)classes.set(id,{...(done?{done}:{}),...(week?{week}:{}),...(term?{term}:{}),...(hasMedals?{medals}:{}),...(hasLeague?{league}:{})});
 }
 const notes=some(parseNotes(device.notes)),favorites=some(parseFavorites(device.favorites)),gear=some(parseGear(device.gear));
 return {classes,device:{...(notes?{notes}:{}),...(favorites?{favorites}:{}),...(gear?{gear}:{})}};
}
