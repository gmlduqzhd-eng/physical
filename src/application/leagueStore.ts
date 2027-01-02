import {isRecord,readJsonStorage,writeStorage} from './browserStorage';
import {classKey} from './classRosterStore';
import {bumpScore,matchKey,type MatchScore} from '../domain/classTools';

/** 반마다 두는 리그 대진표 점수(이 기기에만, 팀 번호와 점수만). 기본 반은 예전 자리 그대로다(CLASS_DATA_KEYS). 점수는 경기마다 [번호가 작은 팀, 번호가 큰 팀] 순서다. */
export const LEAGUE_KEY='physical_class_league_v1';
export interface LeagueState {teams:number;scores:Record<string,MatchScore|undefined>}

/** 저장소나 보관 파일에서 읽은 값을 믿지 않고 걸러 낸다. 모양이 이상하면 null. */
export function parseLeague(raw:unknown):LeagueState|null{
 if(!isRecord(raw)||typeof raw.teams!=='number'||!Number.isInteger(raw.teams)||raw.teams<3||raw.teams>8||!isRecord(raw.scores))return null;
 const scores:LeagueState['scores']={};
 for(const [key,value] of Object.entries(raw.scores)){
  const m=/^(\d)-(\d)$/.exec(key);
  if(!m||Number(m[1])>=Number(m[2])||Number(m[2])>=raw.teams)continue;
  if(Array.isArray(value)&&value.length===2&&value.every(v=>Number.isInteger(v)&&v>=0&&v<1000))scores[key]=[value[0],value[1]];
 }
 return {teams:raw.teams,scores};
}
/** 지금 고른 반의 대진표 자리. */
export const leagueKey=()=>classKey(LEAGUE_KEY);
export const readLeague=():LeagueState=>parseLeague(readJsonStorage(leagueKey()))??{teams:4,scores:{}};
export const writeLeague=(state:LeagueState)=>writeStorage(leagueKey(),JSON.stringify(state));

/** 점수를 한 번 바꾼 일(되돌리기용). */
export interface LeagueStep {match:{home:number;away:number};side:0|1;amount:number;before:MatchScore|undefined;after:MatchScore}
/** 그 한 번만 되돌린다. 다른 경기와, 그 뒤 다른 탭에서 같은 경기에 더한 점수는 남긴다. */
export function undoLeagueStep(state:LeagueState,step:LeagueStep):LeagueState{
 const key=matchKey(step.match),now=state.scores[key],scores={...state.scores};
 if(!now)return state;
 const untouched=!!step.after&&now[0]===step.after[0]&&now[1]===step.after[1];
 if(!untouched)scores[key]=bumpScore(step.match,now,step.side,-step.amount);
 else if(step.before)scores[key]=step.before;
 else delete scores[key];
 return {teams:state.teams,scores};
}
