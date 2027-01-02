import {SPORT_EVENT_DATA} from './sportsClassroomData.js';

/** 종목 교실: 종목마다 교실·강당에서 바로 하는 리드업 게임 하나와 수업 여섯 단계. */
export type SportGroup='target'|'net'|'combat'|'record'|'race'|'art';
export type SportGrade='1-2'|'3-4'|'5-6';
export interface SportEvent {
 id:string; group:SportGroup; name:string; sub:string; icon:string; guide:string; missionTitle:string;
 gear:string[]; rules:string[]; easy:[string,string][]; easyTip:string; hard:string[]; safety:string[];
 roles:[string,number][]; mode:'score'|'time'; values?:number[]; unit?:string; btnLabel?:string; timers:number[];
 warmup:[string,string][]; place:string[]; grades:SportGrade[]; lowGear:boolean; quiet:boolean; goal:string; reflect:string;
 lowerWins?:boolean; penalty?:number;
}
export const SPORT_GROUPS:Record<SportGroup,string>={target:'표적·타겟형',net:'네트·필드형',combat:'투기·경쟁형',record:'기록·체력형',race:'레이스·릴레이형',art:'표현·예술형'};
export const SPORT_EVENTS:readonly SportEvent[]=SPORT_EVENT_DATA;
export const SPORT_BY_ID:ReadonlyMap<string,SportEvent>=new Map(SPORT_EVENTS.map(e=>[e.id,e]));
/** 준비물이 간단하고 교실·강당에서 바로 할 수 있는 종목. */
export const RECOMMENDED_SPORTS:readonly string[]=['archery','basketball','badminton','soccer','taekwondo','weightlifting','relay','breaking'];

export const SPORT_FILTERS=[
 {id:'recommended',label:'추천'},{id:'classroom',label:'교실'},{id:'hall',label:'강당·운동장'},{id:'lowgear',label:'도구 간단'},{id:'quiet',label:'조용히'},{id:'all',label:'전체'},
] as const;
export type SportFilter=typeof SPORT_FILTERS[number]['id'];
export function filterSports(filter:SportFilter,grade:SportGrade|'all'='all'):SportEvent[]{
 return SPORT_EVENTS.filter(e=>(grade==='all'||e.grades.includes(grade))&&(
  filter==='recommended'?RECOMMENDED_SPORTS.includes(e.id):filter==='classroom'?e.place.includes('교실'):filter==='hall'?e.place.some(p=>p==='강당'||p==='운동장'):filter==='lowgear'?e.lowGear:filter==='quiet'?e.quiet:true));
}

export const LESSON_STAGES=[
 {id:'warmup',label:'준비운동'},{id:'mission',label:'오늘의 미션'},{id:'ready',label:'준비·안전'},{id:'match',label:'경기'},{id:'award',label:'시상'},{id:'reflect',label:'돌아보기'},
] as const;
export type LessonStage=typeof LESSON_STAGES[number]['id'];

export const TEAM_NAMES=['청팀','홍팀','황팀','녹팀'] as const;
/** 팀 색은 CSS 변수로 둔다. 밝은·어두운 테마마다 글자 대비를 맞춘 값이 SportsClassroom.css에 있다. */
export const TEAM_COLORS=['var(--sports-team-0)','var(--sports-team-1)','var(--sports-team-2)','var(--sports-team-3)'] as const;
export type Medal='gold'|'silver'|'bronze';
export const MEDAL_LABEL:Record<Medal,string>={gold:'금',silver:'은',bronze:'동'};
/** 점수 경기는 점수, 시간 경기는 걸린 초(벌칙 포함). 아직 기록이 없는 팀은 null. */
export type TeamResult={team:number;value:number|null};

/**
 * 순위와 메달. 점수 경기는 높은 점수가(타수 경기는 낮은 점수가), 시간 경기는 짧은 시간이 앞선다.
 * 같은 기록은 같은 순위·같은 메달을 받고 다음 순위는 그만큼 건너뛴다. 기록이 없는 팀은 순위에 넣지 않는다.
 */
export function rankTeams(event:Pick<SportEvent,'mode'|'lowerWins'>,results:readonly TeamResult[]):{team:number;value:number;rank:number;medal:Medal|null}[]{
 const lower=event.mode==='time'||event.lowerWins===true;
 const done=results.filter((r):r is {team:number;value:number}=>r.value!==null&&Number.isFinite(r.value)).sort((a,b)=>lower?a.value-b.value:b.value-a.value);
 return done.map((r,i)=>{const rank=done.findIndex(o=>o.value===r.value)+1;void i;return {...r,rank,medal:rank===1?'gold':rank===2?'silver':rank===3?'bronze':null};});
}
/** 시상은 모든 팀에 기록이 있을 때만 한다. 아무도 경기하지 않았는데 메달이 나가지 않게 한다. */
export const awardReady=(values:readonly (number|null)[])=>values.length>0&&values.every(v=>v!==null&&Number.isFinite(v));
/** 점수 경기를 시작하면 기록이 없는 팀을 0점으로 둔다. 낮은 점수가 이기는 종목은 그 팀이 직접 기록해야 하므로 그대로 둔다. */
export const startScores=(event:Pick<SportEvent,'mode'|'lowerWins'>,values:readonly (number|null)[])=>event.mode==='score'&&!event.lowerWins?values.map(v=>v??0):[...values];
export const blankResults=()=>Array<number|null>(4).fill(null);

/** 경기 시계: 적은 때까지 흐른 시간(ms)과 그때 가고 있었는지. seconds는 고른 경기 시간, penalties는 팀마다 더한 벌칙(초). */
export interface MatchClock {ms:number;running:boolean;savedAt:number;seconds?:number;penalties?:number[]}
const CLOCK_MAX_MS=6*60*60*1000,CLOCK_STALE_MS=60*60*1000;
const inRange=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
export function parseMatchClock(raw:unknown):MatchClock|null{
 if(!raw||typeof raw!=='object')return null;const r=raw as Record<string,unknown>;
 if(!inRange(r.ms,CLOCK_MAX_MS)||!inRange(r.savedAt,Number.MAX_SAFE_INTEGER))return null;
 const penalties=Array.isArray(r.penalties)&&r.penalties.length<=4&&r.penalties.every(v=>inRange(v,100000))?r.penalties as number[]:undefined;
 return {ms:r.ms,running:r.running===true,savedAt:r.savedAt,...(inRange(r.seconds,3600)?{seconds:r.seconds}:{}),...(penalties?{penalties}:{})};
}
/** 다시 열 때 시계가 가리킬 시간. 가던 시계는 그사이 흐른 시간까지 센다(경기는 멈추지 않으니까). 1시간 넘게 떠나 있었으면 적은 때의 시간에서 멈춰 둔다(stale). */
export function resumeClock(clock:MatchClock|null|undefined,now:number):{ms:number;running:boolean;stale:boolean}{
 if(!clock)return {ms:0,running:false,stale:false};
 const gap=now-clock.savedAt,stale=clock.running&&(gap<0||gap>CLOCK_STALE_MS),running=clock.running&&!stale;
 return {ms:Math.min(CLOCK_MAX_MS,clock.ms+(running?gap:0)),running,stale};
}

/** 새로고침해도 이어지도록 이 탭에 반마다 남기는 수업 진행 상태. day: 수업한 날(날이 바뀌면 잇지 않는다). */
export interface LessonProgress {sport:string;day:string;clock?:MatchClock;stage:number;teams:number;level:'easy'|'basic'|'hard';scores:(number|null)[];awarded:boolean;/** 시상했지만 메달을 저장하지 못했을 때의 메달 수(저장하려던 글 그대로). */pendingTally?:string}
export function parseLessonProgress(raw:unknown,sport:string,day:string):LessonProgress|null{
 if(!raw||typeof raw!=='object')return null;const r=raw as Record<string,unknown>;
 if(r.sport!==sport||r.day!==day||!Number.isInteger(r.stage)||Number(r.stage)<0||Number(r.stage)>=LESSON_STAGES.length||![2,3,4].includes(Number(r.teams))||!['easy','basic','hard'].includes(String(r.level))||!Array.isArray(r.scores)||r.scores.length!==4)return null;
 if(!r.scores.every(v=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<100000)))return null;
 const clock=parseMatchClock(r.clock);
 return {sport,day,...(clock?{clock}:{}),stage:Number(r.stage),teams:Number(r.teams),level:r.level as LessonProgress['level'],scores:r.scores as (number|null)[],awarded:r.awarded===true,...(typeof r.pendingTally==='string'?{pendingTally:r.pendingTally}:{})};
}
export function formatResult(event:Pick<SportEvent,'mode'|'unit'>,value:number):string{
 if(event.mode!=='time')return `${value}${event.unit??'점'}`;
 const total=Math.max(0,Math.round(value*10)/10),m=Math.floor(total/60),s=total-m*60;return m?`${m}분 ${s.toFixed(1)}초`:`${s.toFixed(1)}초`;
}

/** 우리 반 종합 메달: 수업마다 시상한 메달을 팀별로 더한다. 금, 은, 동 순으로 겨룬다. */
export type MedalTally=Record<string,{gold:number;silver:number;bronze:number}>;
export function addMedals(tally:MedalTally,awards:readonly {team:number;medal:Medal|null}[]):MedalTally{
 const next:MedalTally=Object.fromEntries(Object.entries(tally).map(([k,v])=>[k,{...v}]));
 for(const a of awards){if(!a.medal||!TEAM_NAMES[a.team])continue;const name=TEAM_NAMES[a.team];next[name]??={gold:0,silver:0,bronze:0};next[name][a.medal]++;}
 return next;
}
export function medalStandings(tally:MedalTally):{team:string;gold:number;silver:number;bronze:number}[]{
 return Object.entries(tally).map(([team,m])=>({team,...m})).filter(m=>m.gold+m.silver+m.bronze>0).sort((a,b)=>b.gold-a.gold||b.silver-a.silver||b.bronze-a.bronze||a.team.localeCompare(b.team,'ko'));
}
export function parseMedalTally(value:unknown):MedalTally{
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 const out:MedalTally={};
 for(const name of TEAM_NAMES){const v=(value as Record<string,unknown>)[name];if(!v||typeof v!=='object')continue;const m=v as Record<string,unknown>;const n=(x:unknown)=>Number.isInteger(x)&&Number(x)>=0&&Number(x)<=999?Number(x):0;out[name]={gold:n(m.gold),silver:n(m.silver),bronze:n(m.bronze)};}
 return out;
}

/**
 * 점수 변경의 종류. 'same'은 무시하고, 'start'(시작할 때 빈 점수가 0점이 되는 것)는 점수에 반영하되 되돌리기 목록에는 넣지 않는다.
 * 빈 점수(null)와 0점은 다르게 본다. 0:0으로 시작해야 0:0 경기도 시상할 수 있다.
 */
export function scoreChange(prev:readonly (number|null)[],next:readonly (number|null)[]):'same'|'start'|'change'{
 if(prev.length!==next.length)return 'change';
 if(next.every((v,i)=>v===prev[i]))return 'same';
 return next.every((v,i)=>v===prev[i]||(prev[i]===null&&v===0))?'start':'change';
}
