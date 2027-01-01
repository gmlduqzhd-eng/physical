import {AVAILABLE_GAMES,type GameDef} from './gamesData';
import {activityFit,FIT_SPACES,type FitSpace} from './activityFit';
import {LOW_PLAYS,LOW_PLAY_BY_ID,lowPlayNeedsGear,lowPlaySeconds,type LowPackId,type LowPlayDef} from './lowPlays';
import {atSeat,desksFor,type Desks} from './lowDesks';
import {isCourse} from './courses/index';
import {hashText,isMainId,mainCandidates,mainFits,mainOf,mainOrder,recommendedMains,type TodayMain} from './todayMains';

import {TODAY_GRADES,type TodayGrade} from './todayGrades';
export {MAIN_KIND,courseTime,mainCandidates,mainOf,type MainKind,type TodayMain} from './todayMains';

/**
 * '오늘 수업' 40분 묶음: 준비운동 → 본게임(화면 게임 또는 공·도구 활동) → 정리운동 → 돌아보기를 학년·공간·시간에 맞춰 한 번에 짠다.
 * 화면과 상관없는 순수 함수만 둔다. 같은 설정과 같은 seed면 늘 같은 묶음이 나온다.
 */
export {TODAY_GRADES,type TodayGrade} from './todayGrades';
export const TODAY_SPACES:readonly FitSpace[]=FIT_SPACES;
export const TODAY_MINUTES=[30,40,45] as const;
export type TodayMinutes=typeof TODAY_MINUTES[number];
export const TODAY_TEAMS=[2,3,4] as const;

export interface TodaySettings {grade:TodayGrade;space:FitSpace;minutes:TodayMinutes;teams:number;mainId?:string;
 /** 따로 챙길 준비물이 없는 놀이로만 짠다(1~2학년은 짧은 놀이, 3~6학년은 화면 게임). */ noGear?:boolean;
 /** 준비물을 쓸지 아직 고르지 않은 처음 쓰는 기기. 준비물 없는 수업부터 권하되 운동장에서는 권하지 않는다(autoGear). */ gearAuto?:true}
export const DEFAULT_TODAY:TodaySettings={grade:'3~4학년군',space:FIT_SPACES[0],minutes:40,teams:2};

/** play: 1~2학년 수업에서 이어 하는 짧은 놀이. */
export type TodayStageKind='warmup'|'main'|'play'|'cooldown'|'reflect';
export const STAGE_LABEL:Record<TodayStageKind,string>={warmup:'준비운동',main:'본게임',play:'짧은 놀이',cooldown:'정리운동',reflect:'돌아보기'};
export interface TodayStage {kind:TodayStageKind;minutes:number;title:string;
 /** 활동 화면으로 여는 단계의 활동 id. 돌아보기는 없다. */ gameId?:string;emoji:string;
 /** 이 단계에서 선생님이 읽어 줄 한 줄 안내. */ note:string}
export interface TodayPlan {settings:TodaySettings;seed:number;stages:TodayStage[];reflection:string}

/** 단계별 시간(분). 본게임이 가장 길고, 총합은 늘 고른 시간과 같다. */
export const STAGE_MINUTES:Record<TodayMinutes,Record<Exclude<TodayStageKind,'play'>,number>>={
 30:{warmup:5,main:18,cooldown:5,reflect:2},
 40:{warmup:6,main:25,cooldown:6,reflect:3},
 45:{warmup:7,main:28,cooldown:7,reflect:3},
};

/**
 * 1~2학년 수업의 단계별 시간(분): 집중이 끊기지 않게 활동 하나를 5~7분으로 짧게 잇는다. 총합은 고른 시간과 같다.
 * 놀이마다 재어 보면 설명까지 두 번 하는 데 5~7분 반이 걸린다(lowStageRounds). 같은 놀이를 세 번 하지 않아도 시간이 차게 놀이 수를 정했고,
 * 7분 자리는 그날 가장 긴 놀이가 쓴다.
 */
export const LOW_STAGE_MINUTES:Record<TodayMinutes,{warmup:number;plays:readonly number[];cooldown:number;reflect:number}>={
 30:{warmup:6,plays:[7,7],cooldown:6,reflect:4},
 40:{warmup:6,plays:[7,6,6,6],cooldown:5,reflect:4},
 45:{warmup:6,plays:[7,6,6,6,6],cooldown:5,reflect:3},
};

/** 3~6학년의 첫 준비운동. 설명 없이 바로 알고 반 전체가 한꺼번에 움직인다. */
export const FIRST_WARMUP='sig-surprise-freeze';
/** 준비운동 후보: 반 전체가 TV 한 대로 바로 할 수 있는 짧은 신체 놀이. */
export const WARMUP_IDS=[FIRST_WARMUP,'phone-play-010','phone-play-031','phone-play-066','phone-play-104','phone-play-102','phone-play-056','phone-play-020','weather_dance','seed_sprout'] as const;
/** 앞사람이 할 때까지 차례를 기다리는 준비운동. 책상이 있는 교실에서는 줄 세우고 기다리다 끝나므로 넓은 곳에서만 권한다. */
const WAITING_WARMUPS:readonly string[]=['phone-play-010','phone-play-031','phone-play-066'];
/** 그 대신 교실에서 하는 것: 제자리에서 반 전체가 한꺼번에 같은 신호를 따라 한다. */
const ROOM_WARMUPS:readonly string[]=['phone-play-056','phone-play-020'];
/** 정리운동 후보: 숨을 고르고 몸을 천천히 푸는 활동. */
export const COOLDOWN_IDS=['phone-play-093','phone-play-094','phone-play-097','phone-play-099','stretch'] as const;

const BY_ID=new Map(AVAILABLE_GAMES.map(g=>[g.type,g]));
const fitsGrade=(g:GameDef,grade:TodayGrade)=>!g.grades?.length||g.grades.includes(grade);
const fitsSpace=(g:GameDef,space:FitSpace)=>activityFit(g).spaces.includes(space);
/** 준비·정리운동 후보 가운데 학년과 공간이 맞는 활동. */
export function stageCandidates(kind:'warmup'|'cooldown',grade:TodayGrade,space:FitSpace):GameDef[]{
 const ids:readonly string[]=kind==='cooldown'?COOLDOWN_IDS:WARMUP_IDS.filter(id=>!(space===CLASSROOM_SPACE?WAITING_WARMUPS:ROOM_WARMUPS).includes(id));
 return ids.map(id=>BY_ID.get(id)).filter((g):g is GameDef=>!!g&&fitsGrade(g,grade)&&fitsSpace(g,space));
}

/**
 * 오늘(day)보다 앞서 한 활동 번호를 최근 것부터 겹치지 않게. 오늘 남긴 기록은 넣지 않아서,
 * 수업을 하고 기록해도 오늘 계획은 바뀌지 않는다.
 */
export function historyBefore(plays:readonly {id:string;at:number}[],day:string):string[]{
 const [y,m,d]=day.split('-').map(Number),from=new Date(y,m-1,d).getTime();
 return [...new Set(plays.filter(p=>p.at<from).sort((a,b)=>b.at-a.at).map(p=>p.id))];
}
/** 최근에 한 것을 뺀 후보. 남는 것이 둘보다 적으면 덜 최근 것부터 다시 넣는다. */
function freshest<T>(list:readonly T[],idOf:(x:T)=>string,recent:readonly string[]):readonly T[]{
 for(const n of [12,8,4,2]){const skip=new Set(recent.slice(0,n)),left=list.filter(x=>!skip.has(idOf(x)));if(left.length>=Math.min(2,list.length))return left;}
 return list;
}

/** seed로 고르는 작은 난수(같은 seed면 같은 결과). */
const pick=<T,>(list:readonly T[],seed:number,salt:number):T|undefined=>{
 if(!list.length)return undefined;
 let x=(seed^Math.imul(salt+1,0x9e3779b1))>>>0;x=Math.imul(x^(x>>>16),0x45d9f3b)>>>0;x=(x^(x>>>16))>>>0;
 return list[x%list.length];
};

export const DEFAULT_REFLECTION='오늘 가장 즐거웠던 순간은 언제였나요? 친구에게 고마웠던 일을 하나 말해 볼까요?';

/** 직접 고른 본게임(학년·공간·준비물 조건에 맞을 때만). */
const chosenMain=({grade,space,noGear,mainId}:TodaySettings)=>mainId?mainCandidates(grade,space,noGear).find(g=>g.id===mainId):undefined;
/** 1~2학년은 짧은 놀이를 이어 한다(여러 차시 계획도 같다). 본게임을 직접 고르면 다른 학년처럼 본게임 하나를 길게 한다. */
export const isShortLesson=(settings:TodaySettings)=>settings.grade==='1~2학년'&&!chosenMain(settings);
/** 진행 중인 수업이 짧은 놀이를 잇는 수업인지. */
export const isShortRun=(run:TodayRun)=>run.plan.stages.some(s=>s.kind==='play');
const lowFits=(p:LowPlayDef,space:FitSpace)=>{const g=BY_ID.get(p.id);return !!g&&fitsSpace(g,space);};
/** 짧은 놀이를 뽑는 묶음. */
const PLAY_PACKS:readonly LowPackId[]=['street','story','ball','learn','season'];
/** 준비물 없는 놀이로만 짤 때: 공 놀이는 모두 준비물이 있어 준비운동에서 안 쓴 동물 놀이로 바꾼다. */
const NO_GEAR_PACKS:readonly LowPackId[]=['street','story','season','learn','animal'];
export const lowPlayCandidates=(pack:LowPackId,space:FitSpace,noGear=false):LowPlayDef[]=>LOW_PLAYS.filter(p=>p.pack===pack&&!p.calm&&lowFits(p,space)&&!(noGear&&lowPlayNeedsGear(p)));
/** 본게임 자리에서 그 묶음으로 할 놀이. 교실의 동물 놀이는 책상 옆에서 바로 할 수 있는 것(폴짝 뛰기 등)과 동물 얼음 놀이만 쓴다. */
const packPlays=(pack:LowPackId,space:FitSpace,noGear=false)=>lowPlayCandidates(pack,space,noGear).filter(p=>pack!=='animal'||space!==CLASSROOM_SPACE||atSeat(p.id)||p.id==='low-animal-freeze');
/** 그 장소에서 돌려 쓸 묶음. 할 놀이가 없는 묶음(교실의 준비물 없는 골목놀이)은 차례를 건너뛴다. 교실에는 골목놀이가 적어 동물 놀이도 함께 돌린다. */
const playPacks=(space:FitSpace,noGear?:boolean)=>[...(noGear?NO_GEAR_PACKS:PLAY_PACKS),...(!noGear&&space===CLASSROOM_SPACE?['animal' as const]:[])].filter(p=>packPlays(p,space,noGear).length);
const lowStage=(kind:TodayStageKind,minutes:number,p:LowPlayDef,note:string):TodayStage=>({kind,minutes,title:p.name,gameId:p.id,emoji:p.emoji,note:lowPlayNeedsGear(p)?`${note} 준비물: ${p.equipment.join(' · ')}`:note});

/** history: 오늘보다 앞서 한 활동(최근 것부터). 최근에 한 놀이는 되도록 다시 뽑지 않는다. */
function buildLowPlan(settings:TodaySettings,seed:number,history:readonly string[]=[]):TodayPlan{
 const {space,minutes,noGear}=settings,m=LOW_STAGE_MINUTES[minutes],packs=playPacks(space,noGear);
 const recent=history.filter(id=>LOW_PLAY_BY_ID.has(id)||(COOLDOWN_IDS as readonly string[]).includes(id)),fresh=(list:readonly LowPlayDef[])=>freshest(list,p=>p.id,recent);
 const warm=pick(fresh(lowPlayCandidates('animal',space,noGear)),seed,1)!;
 // 묶음을 돌려 가며 뽑아, 한 수업에 같은 묶음의 놀이가 되도록 겹치지 않게 한다. 이미 뽑은 놀이(준비운동까지)는 다시 뽑지 않는다.
 const shift=seed%packs.length,plays:LowPlayDef[]=[];
 m.plays.forEach((_,i)=>plays.push(pick(fresh(packPlays(packs[(shift+i)%packs.length],space,noGear).filter(p=>p!==warm&&!plays.includes(p))),seed,i+4)!));
 // 긴 자리는 오래 걸리는 놀이가 쓴다.
 const slots=[...m.plays].sort((a,b)=>b-a),long=[...plays].sort((a,b)=>lowPlaySeconds(b)-lowPlaySeconds(a));
 const calm=[...LOW_PLAYS.filter(p=>p.calm&&lowFits(p,space)).map(p=>BY_ID.get(p.id)!),...stageCandidates('cooldown',settings.grade,space)];
 const cool=pick(freshest(calm,g=>g.type,recent),seed,3)??BY_ID.get('stretch')!;
 const reflection=plays[plays.length-1].question;
 return {settings,seed,reflection,stages:[
  lowStage('warmup',m.warmup,warm,warm.id==='low-animal-bear'?'곰이 자는 동안 살금살금 걸으며 몸을 깨워요.':'화면의 어린이를 따라 몸을 깨워요.'),
  ...plays.map(p=>lowStage('play',slots[long.indexOf(p)],p,p.goal)),
  {kind:'cooldown',minutes:m.cooldown,title:cool.name,gameId:cool.type,emoji:cool.emoji||'🌙',note:'숨을 고르고 몸을 천천히 풀어요.'},
  {kind:'reflect',minutes:m.reflect,title:'도장판 보고 돌아보기',emoji:'🎨',note:reflection},
 ]};
}

/**
 * 그날의 준비운동. past(지난 기록)가 없으면 씨앗만으로 고른다: 여러 차시 계획표와 그 차시를 연 수업이 똑같아야 한다.
 * 깜짝 얼음을 아직 해 본 적이 없으면 그것부터 하고('다른 활동으로'를 눌렀으면 다른 것으로), 그 뒤로는 최근에 한 것을 피한다.
 * 최근에 한 준비운동부터 빼되 둘은 남긴다(freshest는 본게임까지 함께 세어, 교실처럼 후보가 셋이면 바로 전에 한 것이 또 나올 수 있다).
 */
function warmupOf(grade:TodayGrade,space:FitSpace,seed:number,past?:{history:readonly string[];shuffle:number}):GameDef|undefined{
 const list=stageCandidates('warmup',grade,space),first=list.find(g=>g.type===FIRST_WARMUP);
 if(!past||!first)return pick(list,seed,1); // 1~2학년은 예전처럼 씨앗으로만
 if(!past.history.includes(FIRST_WARMUP))return past.shuffle?pick(list.filter(g=>g!==first),seed,1)??first:first;
 const recent=new Set(past.history.filter(id=>list.some(g=>g.type===id)).slice(0,Math.max(1,list.length-2))),fresh=list.filter(g=>!recent.has(g.type));
 return pick(fresh.length?fresh:list,seed,1);
}
/** 3~6학년 준비운동의 한 줄 안내. 장소를 옮기면 이 글도 함께 바뀐다(swapToSpace). */
const warmupNote=(space:FitSpace)=>space===CLASSROOM_SPACE?'몸을 깨워요. 의자 옆에 서서 천천히 시작해요.':'몸을 깨워요. 넓게 흩어져 천천히 시작해요.';
/** 본게임 단계. 공·도구 활동은 한 반이 함께 하는 방법을 안내에 적는다. */
const mainStage=(main:TodayMain,minutes:number,note=main.how??`${main.oneLine} 시간이 남으면 '한 판 더'로 이어 해요.`):TodayStage=>({kind:'main',minutes,title:main.name,gameId:main.id,emoji:main.emoji,note});
/** past: 오늘보다 앞서 한 활동과 '다른 활동으로'를 누른 횟수. 준비운동을 고를 때만 쓴다. */
export function buildTodayPlan(settings:TodaySettings,seed:number,past?:{history:readonly string[];shuffle:number}):TodayPlan{
 if(isShortLesson(settings))return buildLowPlan(settings,seed);
 const {grade,space,minutes}=settings;
 const m=STAGE_MINUTES[minutes];
 const warm=warmupOf(grade,space,seed,past)??BY_ID.get('stretch');
 const cool=pick(stageCandidates('cooldown',grade,space),seed,3)??BY_ID.get('stretch');
 const main=chosenMain(settings)??mainOrder(grade,space,!!settings.noGear,seed)[0];
 const reflection=main?.reflection||DEFAULT_REFLECTION;
 const stages:TodayStage[]=[];
 if(warm)stages.push({kind:'warmup',minutes:m.warmup,title:warm.name,gameId:warm.type,emoji:warm.emoji||'🔥',note:warmupNote(space)});
 if(main)stages.push(mainStage(main,m.main));
 if(cool)stages.push({kind:'cooldown',minutes:m.cooldown,title:cool.name,gameId:cool.type,emoji:cool.emoji||'🌙',note:'숨을 고르고 몸을 천천히 풀어요.'});
 stages.push({kind:'reflect',minutes:m.reflect,title:'오늘 수업 돌아보기',emoji:'💬',note:reflection});
 return {settings,seed,stages,reflection};
}

/** 기기 시계 기준 오늘 날짜 키(예: 2026-11-22). */
export function localDayKey(now:number):string{const d=new Date(now);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}

/**
 * 같은 날·같은 설정이면 늘 같은 수업 계획이 나오게 하는 씨앗값.
 * 집에서 미리 본 계획과 교실에서 여는 계획이 같다. 바꾸고 싶으면 '다른 활동으로'(shuffle+1)로만 바꾼다.
 */
export function todaySeed(day:string,settings:TodaySettings,shuffle=0):number{
 return hashText(`${day}|${settings.grade}|${settings.space}|${settings.minutes}|${settings.teams}|${shuffle}`)%1e9;
}

/**
 * 오늘 화면에 보일 계획. 같은 날·같은 설정·같은 지난 기록이면 늘 같다.
 * shuffle은 '다른 활동으로', step은 '화면 게임 ↔ 공·도구 활동 바꾸기'로 넘긴 칸 수다(step은 본게임만 바꾸고 준비·정리운동은 그대로 둔다).
 * 여러 차시 계획에서 연 차시는 계획표와 똑같아야 하므로 이 함수 대신 buildTodayPlan을 쓴다.
 */
export function todayPlan(day:string,settings:TodaySettings,shuffle:number,step:number,history:readonly string[]):TodayPlan{
 const seed=todaySeed(day,settings,shuffle);
 if(isShortLesson(settings))return buildLowPlan(settings,seed,history);
 const order=chosenMain(settings)?[]:dayOrder(day,settings,history),main=order[(shuffle+step)%order.length],past={history,shuffle};
 return main?{...buildTodayPlan({...settings,mainId:main.id},seed,past),settings}:buildTodayPlan(settings,seed,past);
}
/** 오늘의 본게임 순서. 시간·팀 수를 바꿔도 본게임(과 바꿔 둔 갈래)이 그대로이게 학년·장소로만 정한다. */
const dayOrder=(day:string,{grade,space,noGear}:TodaySettings,history:readonly string[])=>mainOrder(grade,space,!!noGear,hashText(`${day}|${grade}|${space}`),history);
/** 지금 본게임(currentId)과 다른 갈래가 나올 때까지 넘긴 칸 수. 다른 갈래 후보가 없으면 undefined. */
export function otherKindStep(day:string,settings:TodaySettings,shuffle:number,step:number,history:readonly string[],currentId:string|undefined):number|undefined{
 const order=dayOrder(day,settings,history),kind=mainOf(currentId)?.kind;
 for(let k=1;k<=order.length;k++)if(order[(shuffle+step+k)%order.length].kind!==kind)return step+k;
 return undefined;
}

/** 저장해 둔 '오늘 수업' 설정을 읽는다. 알 수 없는 값은 기본값으로 돌린다(본게임 고르기는 저장하지 않는다). */
export function parseTodaySettings(raw:unknown):TodaySettings{
 const v=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>;
 const grade=TODAY_GRADES.some(g=>g.id===v.grade)?v.grade as TodayGrade:DEFAULT_TODAY.grade;
 const space=(TODAY_SPACES as readonly unknown[]).includes(v.space)?v.space as FitSpace:DEFAULT_TODAY.space;
 const minutes=(TODAY_MINUTES as readonly unknown[]).includes(v.minutes)?v.minutes as TodayMinutes:DEFAULT_TODAY.minutes;
 const teams=(TODAY_TEAMS as readonly unknown[]).includes(v.teams)?v.teams as number:DEFAULT_TODAY.teams;
 return {grade,space,minutes,teams,...(v.noGear===true?{noGear:true}:{}),...(v.gearAuto===true?{gearAuto:true as const}:{})};
}
/**
 * 처음 쓰는 기기의 준비물 기본값: 공이 없어 첫 수업을 못 하는 일이 없게 준비물 없는 수업부터 권한다.
 * 다만 3~6학년의 준비물 없는 본게임은 모두 화면 게임이라, TV가 없는 운동장에서는 공·도구 활동을 권한다. 선생님이 한 번이라도 고르면 그대로 따른다.
 */
export function autoGear(s:TodaySettings):TodaySettings{
 if(!s.gearAuto)return s;
 const {noGear:_,...rest}=s;
 return s.space===FIELD_SPACE&&s.grade!=='1~2학년'?rest:{...rest,noGear:true};
}

/**
 * 여러 차시 계획의 한 차시를 '오늘 수업'으로 그대로 여는 주소. 계획을 짠 조건과 씨앗값을 모두 담아,
 * 오늘 날짜나 이 기기에 저장한 설정(준비물 없는 놀이 등)과 상관없이 계획표와 똑같은 수업이 열린다.
 */
export interface PlannedLesson {no:number;settings:TodaySettings;seed:number}
export const MAX_PLANNED_NO=8;
/** 계획한 차시를 담는 주소 값 이름. 계획에서 벗어날 때 주소에서 함께 지운다. */
export const PLANNED_KEYS=['main','lesson','seed','grade','space','minutes','teams','gear'] as const;
export function plannedLessonPath({no,settings,seed}:PlannedLesson):string{
 const {grade,space,minutes,teams,mainId,noGear}=settings;
 return `/today?${new URLSearchParams({...(mainId?{main:mainId}:{}),lesson:String(no),seed:String(seed),grade,space,minutes:String(minutes),teams:String(teams),...(noGear?{gear:'none'}:{})}).toString()}`;
}
/** 주소의 값을 믿지 않고 하나씩 확인한다. 하나라도 이상하면 계획한 차시로 보지 않는다(null). */
export function parsePlannedLesson(q:URLSearchParams):PlannedLesson|null{
 const no=Number(q.get('lesson')),rawSeed=q.get('seed')??'',gear=q.get('gear'),main=q.get('main')??undefined;
 if(!Number.isInteger(no)||no<1||no>MAX_PLANNED_NO||!/^\d{1,9}$/.test(rawSeed)||(gear!==null&&gear!=='none'))return null;
 const raw={grade:q.get('grade'),space:q.get('space'),minutes:Number(q.get('minutes')),teams:Number(q.get('teams'))},s=parseTodaySettings(raw);
 if(s.grade!==raw.grade||s.space!==raw.space||s.minutes!==raw.minutes||s.teams!==raw.teams)return null;
 // 본게임이 없는 차시는 짧은 놀이를 잇는 1~2학년 수업뿐이다.
 if(main===undefined?s.grade!=='1~2학년':!mainCandidates(s.grade,s.space,!!gear).some(g=>g.id===main))return null;
 return {no,seed:Number(rawSeed),settings:{...s,...(main?{mainId:main}:{}),...(gear?{noGear:true}:{})}};
}

/** 단계 하나의 결과: 다 했어요 / 건너뛰었어요. 걸린 시간(초)을 함께 남긴다. game: 계획한 것 말고 다른 본게임을 시작했으면 그 게임. */
export interface TodayStageResult {status:'done'|'skipped';seconds:number;game?:string}
/**
 * recordsSince: 이 수업의 판·반응을 찾을 때 쓰는 시작 시각. '이어 하기'로 startedAt(표시용)을 당겨도 처음 시작한 때를 지킨다.
 * stagePlays: 끝 화면에서 단계마다 반응을 붙일 판 id. 한 번 정하면 그대로 두어, 다시 누르거나 새로고침해도 같은 판의 반응만 바뀐다.
 * extraMains: 본게임 단계에서 '다른 본게임으로 한 판 더'로 연 게임(연 순서대로, 겹치지 않게). 이 게임들도 본게임으로 친다.
 * extraPlays: 끝 화면에서 extraMains마다 반응을 붙일 판 id(extraMains와 같은 순서·같은 길이).
 * begunAt·begunGame: 이 단계의 활동을 정말 시작한 시각(화면을 열기만 한 때가 아니라 '▶ 시작'을 누른 뒤)과 그 활동. 단계를 넘어가거나 다른 활동으로 바꾸면 쓰이지 않는다.
 */
export interface TodayRun {plan:TodayPlan;index:number;startedAt:number;stageStartedAt:number;results:TodayStageResult[];finishedAt?:number;recordsSince?:number;begunAt?:number;begunGame?:string;stagePlays?:string[];extraMains?:string[];extraPlays?:string[];
 /** 비가 와서 교실로 바꾼 수업이면 원래 본게임 id(끝 화면에 '교실로 바꿨어요'를 적는다). */ rainFrom?:string;
 /** 본게임 갈래(화면 게임 ↔ 공·도구 활동)를 바꾸기 전의 본게임 id. 다시 바꾸면 이것으로 돌아온다. */ swapFrom?:string;
 /** 여러 차시 계획에서 연 수업이면 어느 반의 어느 차시인지. 반마다 같은 차시의 주소가 닮아서 이것으로 구분한다. */ planKey?:string;
 /** 이 수업을 시작할 때 고른 반 id. 다음 시간 다른 반이 열었을 때 앞 반 수업임을 알아본다(예전에 저장한 수업에는 없다). */ cls?:string;
 /** 이 단계의 게임이 마지막으로 시작했거나 끝난 시각. 게임이 길어 단계도 기록도 그대로인 수업을 멈춘 수업으로 보지 않게 한다. */ playedAt?:number;
 /** '앞 수업이 남아 있어요'에서 '이어 하기'를 누른 시각. 같은 까닭으로 곧바로 다시 묻지 않는다. */ keptAt?:number;
 /** 계획한 시간이 지난 수업을 이어 할 때 새로 정한 끝나는 시각. 없으면 시작한 때에 계획한 시간을 더한다. */ keptEndAt?:number;
 /** 끝난 수업을 다시 이어서 지금 단계의 시간을 새로 세기 시작한 때. stageStartedAt은 그대로 두어 앞서 기록한 판도 함께 센다. 다음 단계로 가면 쓰이지 않는다. */ clockAt?:number;
 /** 선생님이 학교 종에 맞춰 끝나는 시각을 옮긴 만큼(분, 앞당기면 음수). 예전에 저장한 수업에는 없다. */ endShift?:number;
 /** 마친 뒤 새 수업 계획을 이미 본 수업. 다른 화면에 다녀와도 끝 화면 대신 새 계획을 보여 준다('방금 마친 수업 다시 보기'를 누르면 지운다). */ aside?:true}
/** 이 수업의 판·반응을 찾는 시작 시각. */
export const recordsSince=(run:TodayRun)=>run.recordsSince??run.startedAt;

export function startRun(plan:TodayPlan,now:number):TodayRun{return {plan,index:0,startedAt:now,stageStartedAt:now,results:[]};}
/** 지금 단계를 마치고(또는 건너뛰고) 다음 단계로 간다. 마지막 단계 뒤에는 finishedAt이 생긴다. */
export function advanceRun(run:TodayRun,status:'done'|'skipped',now:number):TodayRun{
 if(run.finishedAt!==undefined||run.index>=run.plan.stages.length)return run;
 const seconds=Math.max(0,Math.round((now-run.stageStartedAt)/1000));
 const other=stageBegun(run)&&run.begunGame!==run.plan.stages[run.index].gameId?run.begunGame:undefined;
 const results=[...run.results,{status,seconds,...(other?{game:other}:{})}];
 const index=run.index+1;
 return {...run,index,results,stageStartedAt:now,finishedAt:index>=run.plan.stages.length?now:undefined};
}
export const currentStage=(run:TodayRun):TodayStage|undefined=>run.finishedAt===undefined?run.plan.stages[run.index]:undefined;
/** 지금 단계의 활동을 시작했다고 적는다. 이미 적었으면 같은 객체다(다시 저장하지 않게). 본게임을 바꿔 가며 했으면 마지막에 시작한 것이 남는다. */
export function markBegun(run:TodayRun,now:number,gameId=currentStage(run)?.gameId):TodayRun{
 const begun=stageBegun(run);
 if(!currentStage(run)||(begun&&run.begunGame===gameId))return run;
 return {...run,begunAt:begun?run.begunAt:Math.max(now,run.stageStartedAt),begunGame:gameId};
}
/** 지금 단계의 활동을 시작했는지(화면만 열어 본 것은 아니다). 시작한 뒤 다른 활동으로 바꿨으면 새 활동은 아직 시작하지 않은 것이다. */
export const stageBegun=(run:TodayRun)=>run.begunAt!==undefined&&run.begunAt>=run.stageStartedAt&&(run.begunGame===undefined||stageGameIds(run,run.index).includes(run.begunGame));
/**
 * '다음 ▶' 하나로 넘어갈 때 이 단계를 어떻게 남길지. 선생님에게 '했어요'와 '건너뛰기' 가운데 고르게 하지 않고 앱이 정한다.
 * 기록한 판이 있거나 활동을 시작했으면 done, 화면만 보고 넘어갔으면 skipped다(1초 만에 넘긴 본게임이 '했어요'로 남지 않게).
 * 활동이 없는 돌아보기는 그 화면에서 넘어가면 한 것이다.
 */
export const stepStatus=(run:TodayRun,plays:readonly {id:string;at:number}[]):'done'|'skipped'=>!currentStage(run)?.gameId||stageBegun(run)||stageRounds(run,plays)>0?'done':'skipped';
/** 활동 화면 주소. 활동을 마치고 나가면 '오늘 수업'으로 돌아온다. */
export function stagePath(stage:TodayStage,teams:number):string|undefined{
 if(!stage.gameId)return undefined;
 return stage.kind==='main'?mainPath(stage.gameId,teams):`/play/${stage.gameId}?${new URLSearchParams({returnTo:'/today'}).toString()}`;
}

/**
 * 단계를 넘긴 뒤 열 주소. 할 시간이 없는 단계(0분)는 활동을 바로 열지 않고, 까닭과 '다음 단계'를 보여 주는 '오늘 수업' 화면으로 간다.
 * 돌아보기와 끝난 수업도 그 화면이다.
 */
export const lessonPath=(run:TodayRun):string=>{const s=currentStage(run);return s&&stageBudget(run)>0&&stagePath(s,run.plan.settings.teams)||'/today';};

/** '한 판 더'로 열 수 있는 본게임 수의 상한(저장 값이 끝없이 길어지지 않게). */
export const MAX_EXTRA_MAINS=6;
/** 본게임 단계에서 다른 본게임으로 한 판 더 할 때 그 게임을 수업에 적어 둔다(이미 있거나 본게임 단계가 아니면 그대로). */
export function addExtraMain(run:TodayRun,gameId:string):TodayRun{
 const stage=currentStage(run);
 const extras=run.extraMains??[];
 if(stage?.kind!=='main'||gameId===stage.gameId||!isMainId(gameId)||extras.includes(gameId)||extras.length>=MAX_EXTRA_MAINS)return run;
 return {...run,extraMains:[...extras,gameId]};
}
/** i번째 단계에서 한 활동들: 본게임은 계획한 게임 + '한 판 더'로 연 다른 본게임. */
export function stageGameIds(run:TodayRun,i:number):string[]{
 const s=run.plan.stages[i];
 if(!s?.gameId)return [];
 return s.kind==='main'?[s.gameId,...(run.extraMains??[])]:[s.gameId];
}
/** 지금 단계의 활동인지(본게임 단계면 '한 판 더'로 연 다른 본게임도). */
export function isStageGame(run:TodayRun,gameId:string):boolean{
 if(run.finishedAt!==undefined)return false;
 return stageGameIds(run,run.index).includes(gameId);
}
/**
 * 단계 이름: 본게임에 다른 본게임을 더 했으면 '신호 대장 + 우리 반 보스전'처럼 함께 적는다.
 * shown(gameId): 실제로 한(기록했거나 반응을 남긴) 게임만 이름에 넣는다. '한 판 더' 링크를 눌렀다가 바로 나온 게임은 빼려고 쓴다.
 */
export function stageTitle(run:TodayRun,i:number,shown:(gameId:string)=>boolean=()=>true):string{
 return stageGames(run,i,shown).map(g=>g.name).join(' + ');
}
/** 단계 이름 앞에 두는 그림: 처음 적는 활동의 것. */
export const stageEmoji=(run:TodayRun,i:number,shown?:(gameId:string)=>boolean)=>stageGames(run,i,shown)[0]?.emoji??'';
/** 단계 이름에 적을 활동들. 끝난 단계에서는 정말 한 것만 적는다: 비가 와서 바꾸거나 다른 본게임만 했으면 계획한 것은 뺀다. */
function stageGames(run:TodayRun,i:number,shown:(gameId:string)=>boolean=()=>true):{name:string;emoji:string}[]{
 const s=run.plan.stages[i];
 if(!s)return [];
 const planned={name:s.title,emoji:s.emoji},result=run.results[i];
 const extras=s.kind==='main'?(run.extraMains??[]).filter(shown).map(id=>({name:mainOf(id)?.name??id,emoji:mainOf(id)?.emoji??s.emoji})):[];
 if(!result||!s.gameId||shown(s.gameId))return [planned,...extras];
 const begun=mainOf(result.game);
 return extras.length?extras:[begun??planned];
}
/**
 * i번째 단계의 시간 창(ms). 단계마다 남긴 걸린 시간을 지금 단계 시작 시각에서 거꾸로 빼서 구한다(1초 반올림 여유를 둔다).
 * 지금 단계는 끝이 없다(Infinity). 아직 오지 않은 단계는 null.
 * '이어 하기'로 하루를 넘긴 수업은 지난 단계의 창이 오늘로 옮겨져 잡히므로, 시작은 recordsSince보다 앞서지 않게만 맞춘다.
 */
export function stageWindow(run:TodayRun,i:number):{from:number;to:number}|null{
 if(i<0||i>=run.plan.stages.length||i>run.index)return null;
 const back=(k:number)=>run.results.slice(k,run.index).reduce((a,r)=>a+r.seconds,0)*1000;
 const from=Math.max(recordsSince(run),run.stageStartedAt-back(i)-1000);
 if(i===run.index)return {from,to:Infinity};
 return {from,to:from+(run.results[i]?.seconds??0)*1000+2000};
}
/**
 * 수업 중 활동 목록에서 직접 연 다른 본게임도, 본게임 단계 시간 안에 기록했으면 '한 판 더'로 한 게임처럼 센다.
 * (그래야 단계 화면의 'N판 했어요'와 끝 화면의 단계 이름·반응 칸이 같은 판을 센다.) 새로 찾은 게임이 없으면 같은 객체를 돌려준다.
 */
export function withRecordedExtras(run:TodayRun,plays:readonly {id:string;at:number}[]):TodayRun{
 const m=run.plan.stages.findIndex(s=>s.kind==='main');
 const stage=run.plan.stages[m],win=stageWindow(run,m);
 if(!stage||!win)return run;
 const extras=[...(run.extraMains??[])],before=extras.length;
 for(const x of [...plays].sort((a,b)=>a.at-b.at)){
  if(x.at<win.from||x.at>win.to||x.id===stage.gameId||!isMainId(x.id)||extras.includes(x.id)||extras.length>=MAX_EXTRA_MAINS)continue;
  extras.push(x.id);
 }
 return extras.length===before?run:{...run,extraMains:extras};
}
/** 게임 id의 이름과 그림(끝 화면 반응 칸 제목). */
export const mainGameLabel=(id:string)=>{const g=mainOf(id);return g?`${g.emoji} ${g.name}`:id;};

const isTime=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0;
/** sessionStorage에서 읽은 값이 올바른 진행 상태인지 확인한다(새로고침 이어 하기). */
export function parseRun(raw:unknown):TodayRun|null{
 if(!raw||typeof raw!=='object')return null;
 const r=raw as Partial<TodayRun>;
 const p=r.plan as Partial<TodayPlan>|undefined;
 if(!p||!Array.isArray(p.stages)||!p.stages.length||typeof p.seed!=='number'||!p.settings)return null;
 if(typeof r.index!=='number'||!Number.isInteger(r.index)||r.index<0||r.index>p.stages.length)return null;
 if(!isTime(r.startedAt)||!isTime(r.stageStartedAt)||!Array.isArray(r.results))return null;
 if(r.results.length!==r.index)return null;
 if(!r.results.every(x=>!!x&&(x.status==='done'||x.status==='skipped')&&typeof x.seconds==='number'&&Number.isFinite(x.seconds)&&x.seconds>=0&&(x.game===undefined||isMainId(x.game))))return null;
 // 끝 표시와 단계 위치가 서로 맞아야 한다: 마지막 단계 뒤면 끝난 수업, 아니면 진행 중.
 if(r.finishedAt!==undefined&&(!isTime(r.finishedAt)||r.finishedAt<r.startedAt))return null;
 if(r.recordsSince!==undefined&&(!isTime(r.recordsSince)||r.recordsSince>r.startedAt))return null;
 if(r.stagePlays!==undefined&&(!Array.isArray(r.stagePlays)||r.stagePlays.length!==p.stages.length||!r.stagePlays.every(x=>typeof x==='string'&&x.length<=64)))return null;
 if(r.extraMains!==undefined&&(!Array.isArray(r.extraMains)||r.extraMains.length>MAX_EXTRA_MAINS||!r.extraMains.every(isMainId)||new Set(r.extraMains).size!==r.extraMains.length))return null;
 if(r.extraPlays!==undefined&&(!Array.isArray(r.extraPlays)||r.extraPlays.length!==(r.extraMains?.length??0)||!r.extraPlays.every(x=>typeof x==='string'&&x.length>0&&x.length<=64)))return null;
 if(r.rainFrom!==undefined&&!isMainId(r.rainFrom)||r.swapFrom!==undefined&&!isMainId(r.swapFrom))return null;
 if(r.planKey!==undefined&&(typeof r.planKey!=='string'||r.planKey.length>300))return null;
 if(r.cls!==undefined&&(typeof r.cls!=='string'||!r.cls||r.cls.length>100))return null;
 if(r.playedAt!==undefined&&!isTime(r.playedAt)||r.keptAt!==undefined&&!isTime(r.keptAt)||r.clockAt!==undefined&&!isTime(r.clockAt)||r.begunAt!==undefined&&!isTime(r.begunAt)||r.begunGame!==undefined&&typeof r.begunGame!=='string')return null;
 if(r.keptEndAt!==undefined&&!isTime(r.keptEndAt)||r.endShift!==undefined&&(!Number.isInteger(r.endShift)||Math.abs(r.endShift)>MAX_END_SHIFT))return null;
 if(r.aside!==undefined&&r.aside!==true)return null;
 if((r.index===p.stages.length)!==(r.finishedAt!==undefined))return null;
 const st=p.settings as Partial<TodaySettings>;
 if(!TODAY_GRADES.some(g=>g.id===st.grade)||!TODAY_SPACES.includes(st.space as FitSpace)||!(TODAY_MINUTES as readonly number[]).includes(st.minutes as number))return null;
 if(typeof st.teams!=='number'||!(TODAY_TEAMS as readonly number[]).includes(st.teams))return null;
 if(st.mainId!==undefined&&typeof st.mainId!=='string')return null;
 if(st.noGear!==undefined&&typeof st.noGear!=='boolean')return null;
 const kinds:TodayStageKind[]=['warmup','main','play','cooldown','reflect'];
 for(const s of p.stages){if(!s||!kinds.includes(s.kind as TodayStageKind)||typeof s.minutes!=='number'||!Number.isFinite(s.minutes)||s.minutes<=0||typeof s.title!=='string')return null;if(s.gameId!==undefined&&!BY_ID.has(s.gameId)&&!isMainId(s.gameId))return null;}
 return r as TodayRun;
}
/** 1~2학년 그림 놀이로 하는 단계. */
export const isLowStage=(stage:TodayStage)=>stage.kind==='play'||(!!stage.gameId&&LOW_PLAY_BY_ID.has(stage.gameId));
/** 처음 설명하고 자리를 잡는 시간, 한 번 하고 다시 시작하기까지 걸리는 시간(초). */
export const LOW_SETUP_SECONDS=60,LOW_TURN_SECONDS=20;
/** 같은 그림 놀이를 되풀이하는 횟수의 상한. 두 번째는 조금 어렵게 하고, 세 번째부터는 아이들이 지루해한다. */
export const LOW_MAX_ROUNDS=2;
/** 계획한 시간을 채우려면 그 놀이를 몇 번 하면 되는지(1~2번). 그림 놀이가 아니면 1. */
export function lowStageRounds(stage:Pick<TodayStage,'gameId'|'minutes'>):number{
 const p=stage.gameId?LOW_PLAY_BY_ID.get(stage.gameId):undefined;
 return p?Math.max(1,Math.min(LOW_MAX_ROUNDS,Math.round((stage.minutes*60-LOW_SETUP_SECONDS)/(lowPlaySeconds(p)+LOW_TURN_SECONDS)))):1;
}
/** 그림 놀이를 한 번 더 할지. 놀이의 끝 화면(LowPlay)과 같은 규칙이다: 횟수가 남았고, 한 번 더 해도 계획을 1분 넘게 넘기지 않을 때. pace는 '천천히 하기'로 한 놀이의 빠르기(LOW_SLOW_PACE). */
export function lowAgain(stage:Pick<TodayStage,'gameId'|'minutes'>,rounds:number,spentMs:number,pace=1):boolean{
 const p=stage.gameId?LOW_PLAY_BY_ID.get(stage.gameId):undefined;
 return !!p&&rounds<lowStageRounds(stage)&&spentMs+lowPlaySeconds(p)*pace*1000<=(stage.minutes+1)*60000;
}
/** 그 놀이 한 번에 걸리는 시간(분, 반올림). */
const lowOnceMinutes=(id:string)=>Math.max(1,Math.round(lowPlaySeconds(LOW_PLAY_BY_ID.get(id)!)/60));
/** '한 번 약 2분 · 2번'. 그림 놀이가 아니면 빈 글. */
export const lowRoundText=(stage:TodayStage):string=>stage.gameId&&LOW_PLAY_BY_ID.has(stage.gameId)?`한 번 약 ${lowOnceMinutes(stage.gameId)}분 · ${lowStageRounds(stage)}번`:'';
/** 교실에서 하는 1~2학년 짧은 놀이 수업이면 책상을 어떻게 둘지. 다른 수업이면 없다. */
export const planDesks=(plan:TodayPlan):Desks|undefined=>plan.settings.space===CLASSROOM_SPACE&&plan.stages.some(s=>s.kind==='play')?desksFor(plan.stages.flatMap(s=>s.gameId??[])):undefined;
export interface PlanGear {title:string;emoji:string;items:readonly string[]}
/** 오늘 챙길 것: 준비물이 있는 1~2학년 놀이와 공·도구 본게임의 준비물(수업 순서대로). 다른 활동은 TV 한 대면 된다. */
export const planGear=(plan:TodayPlan):PlanGear[]=>plan.stages.flatMap(s=>{const main=s.kind==='main'?mainOf(s.gameId):undefined;if(main?.gear.length)return [{title:main.name,emoji:main.emoji,items:main.gear}];const p=s.gameId?LOW_PLAY_BY_ID.get(s.gameId):undefined;return p&&lowPlayNeedsGear(p)?[{title:p.name,emoji:p.emoji,items:p.equipment}]:[];});
/** 3분쯤 걸리는 준비·정리운동 단계(그림 놀이는 놀이마다 시간이 달라 lowStageRounds가 따로 센다). */
export const isPacedStage=(stage:TodayStage)=>(stage.kind==='warmup'||stage.kind==='cooldown')&&!!stage.gameId&&!isLowStage(stage);
/** 준비·정리운동 한 번에 걸리는 시간(초): 규칙 보기부터 기록까지 재어 보면 2분 40초~3분이다. */
export const PACED_ONCE_SECONDS=170;
/** 계획한 시간을 채우려면 준비·정리운동을 몇 번 하면 되는지(5·6·7분이면 2번). */
export const pacedRounds=(stage:Pick<TodayStage,'minutes'>)=>Math.max(1,Math.round(stage.minutes*60/180));
/** 계획보다 이만큼(초)은 넘어도 한 번 더 권한다. 처음 한 번만으로는 계획의 반쯤이라 더 너그럽고, 두 번 뒤에는 거의 맞을 때만. */
const PACED_OVER_FIRST=90,PACED_OVER_LATER=30;
/** 한 번 더 하고도 뒤 단계를 짧게라도 할 시간이 남아야 권한다. 이만큼(초)까지는 모자라도 된다(제시간에 하는 30분 수업의 정리운동은 전처럼 두 번 하게). */
const PACED_SHORT=30;
export interface StageRepeat {
 /** 한 번 더 하기를 큰 단추로 권한다(아니면 다음 단계). */ again:boolean;
 /** 계획한 시간을 다 썼다. */ used:boolean;
 /** 이 단계에서 지금까지 보낸 시간(분, 반올림). */ minutes:number;
 /** 한 번 더 하면 계획 시간과 1분 반 안쪽으로 맞는다. */ fits:boolean;
 /** 남은 수업 시간에 맞춰 고친 이 단계의 시간(분). 계획 그대로면 없다. */ plan?:number}
/**
 * 준비·정리운동을 마친 뒤 한 번 더 할지 다음 단계로 갈지. 결과 카드와 '오늘 수업' 화면이 함께 쓰는 규칙 하나다.
 * 지금까지 보낸 시간에 한 번 더 할 시간을 더해도 계획 안(조금 넘는 것은 괜찮다)이면 한 번 더를 권한다.
 * 한 번에 걸린 시간은 이 반이 실제로 쓴 시간에서 배우되, 줄 서는 데 오래 걸린 시간까지 한 번으로 치지 않게 상한을 둔다.
 * 계획을 조금 넘겨도 된다고 했지만, 그러면 수업이 끝나 뒤 단계를 못 할 때는 권하지 않는다.
 * 본게임·그림 놀이·돌아보기 단계거나 아직 한 번도 안 했으면 null(그 단계들은 저마다의 규칙이 있다).
 */
export function stageRepeat(run:TodayRun,plays:readonly {id:string;at:number}[],now:number):StageRepeat|null{
 const stage=currentStage(run),rounds=stageRounds(run,plays);
 if(!stage||!isPacedStage(stage)||rounds<1)return null;
 const budget=stageBudget(run),plan=budget*60,from=stageFrom(run),spent=Math.max(0,(now-from)/1000);
 const timed=from===run.stageStartedAt?rounds:playsInStage(run,plays).filter(x=>x.at>=from).length; // 이어 한 수업은 다시 센 뒤에 한 것으로만 한 번의 시간을 잰다
 const once=timed?Math.min(PACED_ONCE_SECONDS,spent/timed):PACED_ONCE_SECONDS,after=spent+once,used=spent>=plan;
 const room=now+(once+sum(run.plan.stages.slice(run.index+1).map(leastMinutes))*60-PACED_SHORT)*1000<=lessonEndAt(run);
 return {again:!used&&room&&after<=plan+(rounds===1?PACED_OVER_FIRST:PACED_OVER_LATER),used,minutes:Math.max(1,Math.round(spent/60)),fits:Math.abs(after-plan)<=PACED_OVER_FIRST,...(budget===stage.minutes?{}:{plan:budget})};
}
/** 결과 카드 맨 위에 적는 한 줄: 얼마나 했고 무엇을 하면 되는지. */
export function stageRepeatText(stage:Pick<TodayStage,'minutes'>,r:StageRepeat):string{
 const plan=r.plan??stage.minutes;
 if(r.used)return `계획한 ${plan}분을 다 썼어요`;
 return `⏱ ${r.minutes}분 했어요 · 계획 ${plan}분. ${!r.again?'이만하면 충분해요':r.fits?'한 번 더 하면 딱 맞아요':'한 번 더 할 시간이 있어요'}`;
}
/** 수업 순서 줄에 적는 계획 시간. 준비·정리운동은 한 번이 3분쯤이라 되풀이해야 계획 시간이 찬다는 것을 함께 알린다. */
export function stagePlanText(stage:TodayStage):string{
 if(stage.kind==='main'&&isCourse(stage.gameId??''))return `단계별로 · 약 ${stage.minutes}분`;
 if(stage.kind==='main')return oneMainOnly(stage.minutes)?`한 판 · 약 ${stage.minutes}분`:`여러 판 · 약 ${stage.minutes}분`;
 if(stage.kind==='reflect')return `약 ${stage.minutes}분`;
 if(isLowStage(stage))return [lowRoundText(stage),`약 ${stage.minutes}분`].filter(Boolean).join(' · ');
 return `한 번 약 3분 · ${pacedRounds(stage)}번 · 약 ${stage.minutes}분`;
}
const playsInStage=<P extends {id:string;at:number}>(run:TodayRun,plays:readonly P[]):P[]=>{
 const stage=currentStage(run);
 return stage?plays.filter(x=>x.at>=run.stageStartedAt&&(stage.kind==='main'?isMainId(x.id):x.id===stage.gameId)):[];
};
/** 지금 단계에서 기록한 판 수(본게임 단계는 다른 본게임으로 한 판도 함께 센다). */
export const stageRounds=(run:TodayRun,plays:readonly {id:string;at:number}[]):number=>playsInStage(run,plays).length;
/** 지금 단계에서 마지막으로 기록한 시각(없으면 0). */
export const lastStagePlayAt=(run:TodayRun,plays:readonly {id:string;at:number}[]):number=>Math.max(0,...playsInStage(run,plays).map(x=>x.at));
/** 이 수업에서 마지막으로 기록한 시각(어느 활동이든, 없으면 0). */
export const lastLessonPlayAt=(run:TodayRun,plays:readonly {id:string;at:number}[]):number=>Math.max(0,...plays.map(x=>x.at).filter(at=>at>=recordsSince(run)));
/** 지금 단계의 시간을 세기 시작한 때. 보통은 단계를 시작한 때이고, 끝난 수업을 이어 했으면 이어 한 때다. */
export const stageFrom=(run:TodayRun)=>Math.max(run.stageStartedAt,run.clockAt??0);
/** 지금 단계를 시작한 지 몇 분째인지(1분째부터 센다). */
export const stageMinute=(run:TodayRun,now:number)=>Math.max(1,Math.floor(Math.max(0,now-stageFrom(run))/60000)+1);
/* ── 수업 끝나는 시각과 남은 시간 ── */
/** 끝나는 시각을 한 번에 옮기는 시간과 옮길 수 있는 폭(분). */
export const END_SHIFT_STEP=5,MAX_END_SHIFT=30;
const sum=(list:readonly number[])=>list.reduce((a,x)=>a+x,0);
/** 수업이 끝나는 시각(ms): 시작한 때부터 계획한 시간만큼(이어 한 수업은 그때 새로 정한 시각), 선생님이 종에 맞춰 옮긴 만큼 더한다. */
export const lessonEndAt=(run:TodayRun)=>(run.keptEndAt??run.startedAt+planMinutes(run)*60000)+(run.endShift??0)*60000;
/** 수업 끝까지 남은 시간(분, 올림). 끝났으면 0이고 음수는 없다. 기기 시계가 뒤로 가도 지금 단계를 시작한 때보다 앞서지 않는다. */
export const remainingMinutes=(run:TodayRun,now:number)=>Math.max(0,Math.ceil((lessonEndAt(run)-Math.max(now,stageFrom(run)))/60000));
/** 수업 시간이 끝났는지. */
export const lessonOver=(run:TodayRun,now:number)=>remainingMinutes(run,now)===0;
/** 끝난 수업을 늦출 때 적어도 이만큼(분)은 남긴다(눌렀는데 곧바로 또 끝나지 않게). */
const EXTEND_MIN=2;
/**
 * 끝나는 시각을 옮긴다(앞뒤 30분까지). 이미 지난 시각으로는 앞당기지 않는다. 옮길 수 없으면 같은 객체를 돌려준다.
 * 이미 끝난 수업을 늦추면 한 번에 지금보다 뒤로 옮긴다. 두 시간 이어 하는 수업처럼 30분을 넘으면 끝나는 시각을 새로 정한다.
 */
export function shiftLessonEnd(run:TodayRun,by:number,now:number):TodayRun{
 if(by>0&&lessonOver(run,now)){
  const end=lessonEndAt(run),more=by*Math.max(1,Math.ceil((now+EXTEND_MIN*60000-end)/(by*60000))),shift=(run.endShift??0)+more;
  return shift<=MAX_END_SHIFT?{...run,endShift:shift}:{...run,keptEndAt:end+more*60000,endShift:undefined};
 }
 const was=run.endShift??0,endShift=Math.max(-MAX_END_SHIFT,Math.min(MAX_END_SHIFT,was+by)),next={...run,endShift};
 return endShift===was||(by<0&&lessonEndAt(next)<=now)?run:next;
}
/** '10시 40분'. */
const endClock=(run:TodayRun)=>{const d=new Date(lessonEndAt(run)),m=d.getMinutes();return `${d.getHours()%12||12}시${m?` ${m}분`:''}`;};
/** '10시 40분에 끝나요'(끝났으면 '끝났어요'). */
export const endClockText=(run:TodayRun,now:number)=>`${endClock(run)}에 ${lessonOver(run,now)?'끝났어요':'끝나요'}`;
/** 첫 단계를 이만큼 넘게 띄워 두기만 했으면, 수업 전에 미리 눌러 둔 것일 수 있다고 본다. */
const WAITED_MS=3*60000;
/** 수업 시간이 지났어도 마지막 기록이 이보다 가까우면 이제 막 시작한 수업일 수 있다고 본다. */
const JUST_PLAYED_MS=10*60000;
/**
 * '지금부터 40분': 수업 전에 미리 눌러 둔 수업을 지금 시작한 것으로 다시 센다. 누를 까닭이 없으면 undefined(단추도 보이지 않는다).
 * 첫 단계를 3분 넘게 띄워 두고 아직 한 번도 기록하지 않았을 때만 권한다. playing이면 활동을 시작하기 전까지 기다린 시간으로 본다.
 * 수업 시간이 다 지나도록 첫 단계에 있으면 한 번 기록한 뒤에도 권한다. 이때는 단계 시작을 그대로 두어 기록한 것도 함께 센다.
 * 다만 마지막 기록(lastPlayAt)이 오래되었으면 '다음 단계'를 누르지 않고 진짜로 마친 수업이므로 권하지 않는다.
 * 선생님이 옮긴 시각은 지우므로 끝나는 시각은 늘 '지금 + 계획한 시간'이다. 저절로 고치지는 않는다: 정말 늦게 시작한 수업이면 종보다 늦게 끝나기 때문이다.
 */
export function restartLesson(run:TodayRun,{now,rounds,playing=false,lastPlayAt=0}:{now:number;rounds:number;playing?:boolean;/** 이 수업에서 마지막으로 기록한 시각(어느 활동이든). 없으면 0. */lastPlayAt?:number}):TodayRun|undefined{
 if(run.index!==0||!currentStage(run))return undefined;
 const at=Math.max(now,stageFrom(run)),waited=(playing?run.playedAt??0:at)-stageFrom(run);
 const played=rounds>0||lastPlayAt>=run.stageStartedAt;
 if(lessonOver(run,at)?lastPlayAt>0&&at-lastPlayAt>JUST_PLAYED_MS:played||waited<WAITED_MS)return undefined;
 const next:TodayRun=played?{...run,clockAt:at,keptEndAt:at+planMinutes(run)*60000,endShift:undefined}
  :{...run,recordsSince:recordsSince(run),startedAt:at,stageStartedAt:at,clockAt:undefined,keptEndAt:undefined,endShift:undefined,...(run.playedAt!==undefined&&run.playedAt>=run.stageStartedAt?{playedAt:at}:{}),...(stageBegun(run)?{begunAt:at}:{})};
 return Math.abs(lessonEndAt(next)-lessonEndAt(run))<60000?undefined:next;
}
const planMinutes=(run:TodayRun)=>sum(run.plan.stages.map(s=>s.minutes));
/** 그 단추에 적는 말. 끝나는 시각이 어떻게 되는지 늘 함께 적는다: '지금부터 40분 · 10시 43분까지'. */
export const restartText=(next:TodayRun)=>`지금부터 ${planMinutes(next)}분 · ${endClock(next)}까지`;
/** 끝난 수업을 막대에서 늦추는 단추의 말: '5분 더 · 10시 45분까지'. */
export const extendText=(next:TodayRun)=>`${END_SHIFT_STEP}분 더 · ${endClock(next)}까지`;
/** 본게임 한 판에 드는 시간(분). 이만큼도 못 남기면 본게임은 건너뛰고 정리하러 간다. */
const MAIN_ONCE_MINUTES=4;
/** 본게임 시간이 이만큼(분)이면 한 판만 한다. */
export const oneMainOnly=(minutes:number)=>minutes<MAIN_ONCE_MINUTES*2;
/** 본게임에 이만큼(분)도 남지 않았으면 새 판을 권하지 않는다(한 판은 3~4분이라 정리운동 시간을 쓰게 된다). */
const MAIN_LAST_MINUTES=3;
/** 본게임 자리: 본게임이나 1~2학년이 잇는 짧은 놀이. 수업이 늦거나 이르면 이 단계의 시간을 조절한다. */
const isMainPart=(s:Pick<TodayStage,'kind'>)=>s.kind==='main'||s.kind==='play';
/** 늦은 수업에서도 지키는 시간(분): 준비·정리운동과 놀이는 한 번 할 만큼, 돌아보기는 1분. */
function leastMinutes(s:TodayStage):number{
 const p=s.gameId?LOW_PLAY_BY_ID.get(s.gameId):undefined;
 return Math.min(s.minutes,p?Math.ceil((LOW_SETUP_SECONDS+lowPlaySeconds(p))/60):s.kind==='main'?MAIN_ONCE_MINUTES:s.kind==='reflect'?1:3);
}
/** 시간이 남을 때 늘릴 수 있는 만큼(분): 짧은 놀이는 두 번까지만 되풀이한다. */
function mostMinutes(s:TodayStage):number{
 const p=s.gameId?LOW_PLAY_BY_ID.get(s.gameId):undefined;
 return p?Math.max(s.minutes,Math.ceil((LOW_SETUP_SECONDS+LOW_MAX_ROUNDS*(lowPlaySeconds(p)+LOW_TURN_SECONDS))/60)):Infinity;
}
/**
 * 남은 단계들에 남은 시간(분)을 나눈다. 계획과 1분 안쪽으로 맞으면 계획 그대로다.
 * 늦었으면 본게임(짧은 놀이)부터 줄이고, 한 판 할 시간만 남으면 정리운동과 돌아보기를 줄인다. 그래도 모자라면 본게임을 건너뛴다(0분).
 * 이르면 남는 시간은 본게임이 쓴다.
 */
function fitStages(stages:readonly TodayStage[],left:number):number[]{
 const plan=stages.map(s=>s.minutes),out=[...plan],least=stages.map(leastMinutes),most=stages.map(mostMinutes);
 const at=stages.map((_,i)=>i),flex=at.filter(i=>isMainPart(stages[i])),fixed=at.filter(i=>!isMainPart(stages[i])),total=sum(plan);
 let gap=Math.max(-180,Math.min(180,Math.trunc(left-total)));
 for(;gap>0;gap--){const i=flex.filter(k=>out[k]<most[k]).sort((a,b)=>out[a]-plan[a]-(out[b]-plan[b]))[0];if(i===undefined)break;out[i]++;}
 while(gap<0&&flex.length&&sum(least)>left){const i=flex.pop()!;gap+=plan[i];out[i]=least[i]=0;}
 for(const group of [flex,fixed])while(gap<0){
  const i=[...group].sort((a,b)=>out[b]-least[b]-(out[a]-least[a]))[0],cut=i===undefined?0:Math.min(1,-gap,out[i]-least[i]);
  if(cut<=0)break;
  out[i]-=cut;gap+=cut;
 }
 return out;
}
/** 지금 단계에 쓸 수 있는 시간(분). 단계를 시작한 때 남아 있던 시간으로 정해서 그 단계를 하는 동안에는 바뀌지 않는다. */
export const stageBudget=(run:TodayRun):number=>currentStage(run)?fitStages(run.plan.stages.slice(run.index),(lessonEndAt(run)-stageFrom(run))/60000)[0]:0;
/** 지금 단계(시간은 남은 수업 시간에 맞춘 것). 계획 그대로면 같은 객체다. 시간으로 무엇을 권할 때는 currentStage 대신 이것을 쓴다. */
export function pacedStage(run:TodayRun):TodayStage|undefined{
 const s=currentStage(run),minutes=stageBudget(run);
 return !s||minutes===s.minutes?s:{...s,minutes};
}
/** 수업 순서에 보일 단계들: 마친 단계는 계획 그대로, 앞으로 할 단계는 지금 남은 시간으로 맞춘다(지금 단계는 제시간에 마치는 것으로 본다). */
export function pacedStages(run:TodayRun,now:number):TodayStage[]{
 const here=pacedStage(run);
 if(!here)return run.plan.stages;
 const next=run.plan.stages.slice(run.index+1),from=Math.max(now,stageFrom(run)+here.minutes*60000),fit=fitStages(next,(lessonEndAt(run)-from)/60000);
 return [...run.plan.stages.slice(0,run.index),here,...next.map((s,i)=>fit[i]===s.minutes?s:{...s,minutes:fit[i]})];
}
/** 계획과 달라진 까닭 한 줄: '늦어져서 6분 줄였어요'. 계획 그대로면 빈 글. */
export function paceNote(run:TodayRun,plan:number,minutes:number):string{
 const d=Math.round(minutes-plan);
 if(!d)return '';
 if(minutes<=0)return '이번에는 할 시간이 없어요';
 const why=(run.endShift??0)*d>0?'끝나는 시각에 맞춰':d<0?'늦어져서':run.keptEndAt===undefined||run.clockAt!==undefined?'시간이 남아':run.keptAt===undefined?'끝나는 시각에 맞춰':'이어 해서';
 return `${why} ${Math.abs(d)}분 ${d<0?'줄였어요':'늘렸어요'}`;
}
/** 지금 단계에서 지난 시간(ms). 화면의 시계는 15초마다 바뀌어 방금 연 단계보다 앞설 수 있으므로 0보다 작아지지 않는다. */
export const stageSpent=(run:TodayRun,now:number)=>Math.max(0,now-stageFrom(run));
/** 지금 단계에 쓸 시간을 다 썼는지. 할 시간이 없는 단계(0분)는 열자마자 다 쓴 것이다. */
export const stageUsed=(run:TodayRun,now:number)=>stageSpent(run,now)>=stageBudget(run)*60000;
/**
 * 본게임을 이만하고 다음 단계로 갈 때인지. '오늘 수업' 화면·결과 화면·수업 화면이 함께 쓰는 규칙 하나다.
 * 시간을 다 썼거나, 한 판만 하기로 한 짧은 본게임에서 한 판을 했거나, 새 판을 하기에는 남은 시간이 짧을 때다.
 */
export function mainEnough(run:TodayRun,rounds:number,now:number):boolean{
 if(stageUsed(run,now)||lessonOver(run,now))return true;
 const budget=stageBudget(run);
 return oneMainOnly(budget)||isCourse(currentStage(run)?.gameId??'')?rounds>0:budget*60000-stageSpent(run,now)<MAIN_LAST_MINUTES*60000;
}
/** ok: 하던 대로, wrap: 본게임(짧은 놀이는 마지막 놀이)에 쓸 시간을 다 써서 정리할 때, over: 수업 시간이 끝났다. */
export type LessonPace='ok'|'wrap'|'over';
export function lessonPace(run:TodayRun,now:number):LessonPace{
 if(lessonOver(run,now))return 'over';
 const stage=currentStage(run);
 return stage&&isMainPart(stage)&&stageUsed(run,now)&&!pacedStages(run,now).slice(run.index+1).some(s=>isMainPart(s)&&s.minutes>0)?'wrap':'ok';
}
/** 본게임 화면과 결과 화면에 함께 쓰는 한 줄: '⏱ 본게임 3분째 · 계획 19분 · 2판 했어요'. */
export function mainClockText(run:TodayRun,now:number,rounds:number):string{
 const plan=stageBudget(run);
 return `⏱ 본게임 ${stageMinute(run,now)}분째${plan>0?` · 계획 ${plan}분`:''}${rounds>0?` · ${rounds}판 했어요`:''}`;
}
/** 1~2학년 놀이 화면에 넘기는 이 단계의 횟수와 시간. 할 시간이 없는 단계를 그래도 열었으면 한 번만 하게 한다. startedAt은 횟수를 찾는 데, from은 지난 시간을 세는 데 쓴다. */
export function lowLessonPace(run:TodayRun):{rounds:number;minutes:number;startedAt:number;from:number}|undefined{
 const s=pacedStage(run);
 return s&&{rounds:lowStageRounds(s),minutes:s.minutes>0?s.minutes:leastMinutes(currentStage(run)!),startedAt:run.stageStartedAt,from:stageFrom(run)};
}
/**
 * 본게임 단계에서 '다른 본게임으로 한 판 더'에 보여 줄 것(except로 넘긴 지금 게임은 빼고, 학년·공간이 맞는 것).
 * 수업 중에 새 준비물을 가지러 가지 않게, 공·도구 활동은 지금 꺼내 둔 준비물로 할 수 있는 것만 두 개까지 앞에 두고 나머지는 화면 게임으로 채운다.
 * 이 수업에서 이미 연 게임은 뒤로 보낸다.
 */
export function otherMains(run:TodayRun,limit=3,except=currentStage(run)?.gameId):TodayMain[]{
 const stage=currentStage(run);
 if(stage?.kind!=='main')return [];
 const {grade,space,noGear}=run.plan.settings,opened=new Set(stageGameIds(run,run.index)),kit=new Set(mainOf(except)?.kit);
 const list=recommendedMains(grade,space,noGear).filter(g=>g.id!==except&&(g.kind==='screen'||g.kit.every(k=>kit.has(k)))).sort((a,b)=>Number(opened.has(a.id))-Number(opened.has(b.id)));
 return [...list.filter(g=>g.kind==='tool').slice(0,2),...list.filter(g=>g.kind==='screen')].slice(0,limit);
}
/** 아직 시작하지 않은 본게임을 다른 갈래로 바꾼 수업(준비물이 없거나 화면을 못 쓸 때). 바꿀 것이 없으면 undefined. */
export function swapMainKind(run:TodayRun,history:readonly string[]=[]):TodayRun|undefined{
 const stage=currentStage(run),{grade,space,noGear}=run.plan.settings,kind=mainOf(stage?.gameId)?.kind;
 if(stage?.kind!=='main'||!kind)return undefined;
 const other=(m:TodayMain)=>(m.kind==='screen')!==(kind==='screen'),back=mainCandidates(grade,space,!!noGear).find(m=>m.id===run.swapFrom&&other(m));
 const next=back??mainOrder(grade,space,!!noGear,run.plan.seed,history).find(other);
 return next&&{...run,swapFrom:stage.gameId,plan:{...run.plan,reflection:next.reflection,settings:{...run.plan.settings,mainId:next.id},stages:run.plan.stages.map((s,i)=>i===run.index?mainStage(next,s.minutes):s.kind==='reflect'?{...s,note:next.reflection}:s)}};
}
/* ── 비 오는 날: 진행 중인 수업을 실내로 ── */
export const CLASSROOM_SPACE:FitSpace=FIT_SPACES[0];
export const GYM_SPACE:FitSpace=FIT_SPACES[1];
export const FIELD_SPACE:FitSpace=FIT_SPACES[2];
const mainIndexOf=(run:TodayRun)=>run.plan.stages.findIndex(s=>s.kind==='main');
/** 옮겨 갈 수 있는 실내: 운동장이면 체육관·강당 또는 교실, 체육관이면 교실. 본게임을 마쳤으면 없다. */
export function rainTargets(run:TodayRun):FitSpace[]{
 const at=mainIndexOf(run);
 if(run.finishedAt!==undefined||at<0||run.index>at)return [];
 const {space}=run.plan.settings;
 return space===FIT_SPACES[2]?[GYM_SPACE,CLASSROOM_SPACE]:space===GYM_SPACE?[CLASSROOM_SPACE]:[];
}
/** 짧은 놀이 수업에서 옮겨 갈 수 있는 실내(아직 안 한 놀이가 남아 있을 때만). */
export function lowRainTargets(run:TodayRun):FitSpace[]{
 if(run.finishedAt!==undefined||!isShortRun(run)||!run.plan.stages.some((s,i)=>i>=run.index&&s.kind==='play'))return [];
 const {space}=run.plan.settings;
 return space===FIT_SPACES[2]?[GYM_SPACE,CLASSROOM_SPACE]:space===GYM_SPACE?[CLASSROOM_SPACE]:[];
}
/** did: 지금 단계의 놀이를 이미 했는지(했으면 그 단계는 그대로 둔다). 짧은 놀이 수업을 실내로: 아직 안 한 놀이 가운데 그 공간에서 못 하는 것만, 되도록 같은 묶음의 다른 놀이로, 없으면 동물 놀이로 바꾼다(교실이면 자리에서 바로 하는 것). */
export function swapLowToSpace(run:TodayRun,space:FitSpace,did=false):TodayRun{
 if(!lowRainTargets(run).includes(space))return run;
 const used=new Set(run.plan.stages.map(s=>s.gameId));
 const stages=run.plan.stages.map((s,i)=>{
  const g=s.gameId?BY_ID.get(s.gameId):undefined;
  if(i<run.index||(did&&i===run.index)||!g||fitsSpace(g,space))return s;
  if(s.kind==='cooldown'){const alt=stageCandidates('cooldown',run.plan.settings.grade,space)[0];return alt?{...s,title:alt.name,gameId:alt.type,emoji:alt.emoji||s.emoji}:s;}
  const pack=LOW_PLAY_BY_ID.get(g.type)?.pack;
  const {noGear}=run.plan.settings;
  const next=[...(pack?[pack]:[]),'animal' as const,...playPacks(space,noGear)].flatMap(p=>packPlays(p,space,noGear)).find(p=>!used.has(p.id));
  if(!next)return s;
  used.add(next.id);
  return lowStage(s.kind,s.minutes,next,next.goal);
 });
 return {...run,plan:{...run.plan,settings:{...run.plan.settings,space},stages}};
}
/**
 * 1~2학년 수업의 돌아보기에서 시간이 넉넉히 남았을 때 하나 더 할 놀이(아주 빨리 넘긴 수업). 없으면 undefined.
 * 계획에 없고 이 수업에서 아직 하지 않은, 그 장소와 준비물에 맞는 놀이 가운데 한 번 하고도 돌아보기 시간이 남는 것만 고른다.
 * 수업 계획은 바꾸지 않는다: 놀이를 열었다가 나오면 다시 돌아보기다.
 */
export function lowExtraPlay(run:TodayRun,plays:readonly {id:string;at:number}[],now:number):LowPlayDef|undefined{
 const stage=currentStage(run);
 if(!stage||stage.kind!=='reflect'||!isShortRun(run))return undefined;
 const {space,noGear}=run.plan.settings,since=recordsSince(run),room=remainingMinutes(run,now)-stage.minutes;
 const did=new Set([...run.plan.stages.flatMap(s=>s.gameId??[]),...plays.filter(p=>p.at>=since).map(p=>p.id)]);
 return pick(playPacks(space,noGear).flatMap(p=>packPlays(p,space,noGear)).filter(p=>!did.has(p.id)&&lowOnceMinutes(p.id)<room),run.plan.seed,did.size);
}
/**
 * 그 공간으로 옮길 때 보여 줄 본게임(2~3개). 같은 수업이면 늘 같은 순서로 보여 준다(seed로 돌린다).
 * 급히 옮길 때 바로 할 수 있게 화면 게임을 권하고, 이미 준비물을 챙긴 공·도구 활동이 그 공간에서도 되면 그대로 하기도 함께 둔다.
 */
export function rainCandidates(run:TodayRun,space:FitSpace=CLASSROOM_SPACE,limit=3):TodayMain[]{
 if(!rainTargets(run).includes(space))return [];
 const {grade}=run.plan.settings,current=mainOf(run.plan.stages[mainIndexOf(run)].gameId),keep=current&&current.kind!=='screen'&&mainFits(current,grade,space)?[current]:[];
 const list=mainCandidates(grade,space,true).filter(g=>g!==current),shift=list.length?run.plan.seed%list.length:0;
 return [...[...list.slice(shift),...list.slice(0,shift)].slice(0,limit-keep.length),...keep];
}
/**
 * 남은 단계를 그 공간용으로 바꾼다: 본게임은 고른 게임으로, 아직 시작하지 않은 준비·정리운동은 그 공간의 후보가 아니면 후보 가운데 하나로.
 * 이미 마친 단계와 '한 판 더'로 한 게임 기록은 그대로 둔다.
 */
export function swapToSpace(run:TodayRun,gameId:string,space:FitSpace):TodayRun{
 if(!rainCandidates(run,space,99).some(g=>g.id===gameId))return run;
 const main=mainOf(gameId)!;
 const {grade}=run.plan.settings,at=mainIndexOf(run),from=run.plan.stages[at].gameId;
 const stages=run.plan.stages.map((stage,i)=>{
  if(i<run.index)return stage;
  // 아직 끝내지 않은 준비운동의 안내는 옮긴 곳에 맞춘다(교실로 왔는데 '넓게 흩어져'가 남지 않게). 하던 준비운동도 활동은 두고 글만 바꾼다.
  const s=stage.kind==='warmup'?{...stage,note:warmupNote(space)}:stage;
  if(i===at){const line=main.how??main.oneLine;return mainStage(main,s.minutes,space===CLASSROOM_SPACE?`${line} 교실이 좁으면: ${main.seatedNote}`:line);}
  if((s.kind==='warmup'||s.kind==='cooldown')&&s.gameId&&(i!==run.index||!stageBegun(run))){
   const list=stageCandidates(s.kind,grade,space);
   if(list.some(g=>g.type===s.gameId))return s;
   const alt=pick(list,run.plan.seed,i);
   return alt?{...s,title:alt.name,gameId:alt.type,emoji:alt.emoji||s.emoji}:s;
  }
  // 돌아보기 질문도 바뀐 본게임의 것으로 맞춘다(그대로 하면 질문도 그대로).
  return s.kind==='reflect'?{...s,note:main.reflection}:s;
 });
 return {...run,rainFrom:run.rainFrom??from,plan:{...run.plan,reflection:main.reflection,settings:{...run.plan.settings,space,mainId:main.id},stages}};
}
export const swapToClassroom=(run:TodayRun,gameId:string)=>swapToSpace(run,gameId,CLASSROOM_SPACE);
/**
 * 수업 중에 여는 본게임 주소(끝나면 '오늘 수업'으로 돌아온다). 공·도구 활동의 활동 화면은 한 사람이나 한 모둠이 기기를 보며
 * 하는 것이라, 한 반이 함께 할 때는 규칙·시간·점수가 한 화면에 있는 수업 화면(/hub/screen)으로 연다.
 */
export const mainPath=(gameId:string,teams:number)=>mainOf(gameId)?.kind==='tool'?`/hub/screen/${gameId}?${new URLSearchParams({returnTo:'/today'}).toString()}`:`/play/${gameId}?${new URLSearchParams({returnTo:'/today',teams:String(teams)}).toString()}`;
export const formatSeconds=(sec:number)=>sec<60?`${sec}초`:`${Math.floor(sec/60)}분${sec%60?` ${sec%60}초`:''}`;

/** 두 시각이 같은 날(이 기기의 지역 날짜)인지. */
export const sameLocalDay=(a:number,b:number)=>new Date(a).toDateString()===new Date(b).toDateString();
/** 다른 날 시작한 수업인지(교실 PC 탭을 켜 둔 채 다음 날 연 경우). */
export const isStaleRun=(run:TodayRun,now:number)=>!sameLocalDay(run.startedAt,now);
/**
 * 어제 수업을 오늘 이어 한다. 이미 한 단계의 걸린 시간은 그대로 두고, 밤사이 흐른 시간은 빼서
 * 지금 단계는 지금부터, 전체 시간은 한 단계들의 합부터 다시 센다('1400분' 같은 값이 나오지 않게).
 */
export function resumeRun(run:TodayRun,now:number):TodayRun{
 const spent=run.results.reduce((a,r)=>a+r.seconds,0)*1000;
 // 한 단계를 아주 오래 띄워 둔 수업도 오늘 수업으로 보이게, 표시용 시작 시각은 오늘 0시보다 앞서지 않는다(이어 하기 안내가 되풀이되지 않게).
 const day=new Date(now);day.setHours(0,0,0,0);
 return {...run,recordsSince:recordsSince(run),startedAt:Math.max(now-spent,day.getTime()),stageStartedAt:now,...(stageBegun(run)?{begunAt:now}:{})};
}
/* ── 종이 울려도 마치지 않은 앞 수업 ── */
/** 계획보다 이만큼 지났고, 이만큼 아무 일도 없었으면 앞 시간에 하던 수업으로 본다. */
export const LEFT_OVER_MS=5*60000;
/** '이어 하기'를 누른 뒤에는 남은 계획이 짧아도 이만큼은 다시 묻지 않는다. */
const KEPT_MIN_MS=10*60000;
/**
 * 이 수업에서 마지막으로 무슨 일이 있었던 시각: 단계 넘김·기록한 판(lastPlayAt)·'이어 하기'·게임 시작과 끝.
 * 게임은 시작한 뒤 5분까지 하고 있는 것으로 본다(긴 게임을 하다 돌아와도 묻지 않게).
 */
export const lastActiveAt=(run:TodayRun,now:number,lastPlayAt=0)=>Math.max(run.stageStartedAt,run.keptAt??0,lastPlayAt,run.playedAt===undefined?0:Math.min(now,run.playedAt+LEFT_OVER_MS));
/**
 * 오늘 안에 남은 앞 수업인지: 'class'는 다른 반을 골랐다, 'over'는 계획한 시간이 5분 넘게 지났고 5분 넘게 아무 일도 없었다.
 * 날짜가 바뀐 수업은 isStaleRun으로 따로 묻는다(여기서도 앞 수업으로 보면 같은 수업을 두 번 묻는다). 게임 화면이 아니라 '오늘 수업' 화면을 열거나 돌아왔을 때만 부른다.
 */
export type LeftOverReason='class'|'over';
export function leftOverReason(run:TodayRun,{now,cls,lastPlayAt=0}:{now:number;cls?:string;lastPlayAt?:number}):LeftOverReason|null{
 if(run.finishedAt!==undefined||isStaleRun(run,now))return null;
 if(run.cls&&cls&&run.cls!==cls)return 'class';
 const minutes=(from:number)=>run.plan.stages.slice(from).reduce((a,s)=>a+s.minutes,0)*60000;
 // '이어 하기'를 눌렀으면 그때부터 남은 계획만큼 새로 센다(두 시간 이어 하는 수업에 자꾸 묻지 않게). 선생님이 종에 맞춰 늦춘 시각보다 일찍 묻지도 않는다.
 const until=run.keptAt===undefined?lessonEndAt(run):Math.max(lessonEndAt(run),run.keptAt+Math.max(KEPT_MIN_MS,minutes(run.index)));
 return now-until>=LEFT_OVER_MS&&now-lastActiveAt(run,now,lastPlayAt)>=LEFT_OVER_MS?'over':null;
}
/** 이만큼(30분) 넘게 손대지 않은 수업은 이어 할 때 지금 단계의 시간을 처음부터 다시 센다('지금 56분째'가 되지 않게). */
const LONG_BREAK_MS=30*60000;
/** 앞 수업(다른 날 하던 수업도)을 지금 고른 반으로 이어 한다. */
export function keepRun(run:TodayRun,{now,cls,lastPlayAt=0}:{now:number;cls:string;lastPlayAt?:number}):TodayRun{
 const fresh=isStaleRun(run,now)||now-lastActiveAt(run,now,lastPlayAt)>=LONG_BREAK_MS,next={...(fresh?resumeRun(run,now):run),cls,keptAt:now};
 if(!fresh&&!lessonOver(run,now))return next;
 // 끝난 시각이 지난 수업을 이어 하면 남은 단계의 계획만큼 새로 센다('수업 시간이 끝났어요'가 내내 떠 있지 않게).
 // 지금 단계도 지금부터 센다(쉬는 시간까지 더해 '계획 69분'이라고 적지 않게). 단계 시작은 그대로라 앞서 한 판은 계속 센다.
 return {...next,clockAt:now,keptEndAt:now+sum(run.plan.stages.slice(run.index).map(s=>s.minutes))*60000,endShift:undefined};
}
/** 종이 울려 여기서 마친다: 하던 단계는 지금까지의 시간으로, 남은 단계는 건너뛴 것으로 적는다. */
export function endRun(run:TodayRun,now:number,current:'done'|'skipped'='skipped'):TodayRun{
 const next=advanceRun(run,current,now);
 if(next.finishedAt!==undefined)return next;
 const total=run.plan.stages.length;
 return {...next,index:total,results:[...next.results,...Array.from({length:total-next.index},()=>({status:'skipped' as const,seconds:0}))],finishedAt:now};
}

/** 수업에 걸린 시간(초): 단계마다 걸린 시간의 합. 밤사이 흐른 시간은 들어가지 않는다. */
export const runSeconds=(run:TodayRun)=>run.results.reduce((a,r)=>a+r.seconds,0);

/**
 * 끝 화면에 보여 줄 단계 결과.
 * - played: 활동을 열어 결과까지 기록했어요(돌아보기는 '마치기'를 누르면 played)
 * - passed: 활동을 열지 않았거나 기록 없이 '다음 단계'로 넘겼어요
 * - skipped: 건너뛰었어요
 * recorded(gameId): 수업 시간 안에 그 활동을 기록한 판이 있는지.
 */
export type StageOutcome='played'|'passed'|'skipped';
export function stageOutcomes(run:TodayRun,recorded:(gameId:string)=>boolean):StageOutcome[]{
 return run.plan.stages.map((s,i)=>{
  const r=run.results[i];
  // 결과를 기록한 활동은 '건너뛰기'로 나갔어도 한 것으로 본다(본게임은 '한 판 더'로 한 다른 본게임도).
  if(stageGameIds(run,i).some(recorded))return 'played';
  if(!r||r.status==='skipped')return 'skipped';
  return s.gameId?'passed':'played';
 });
}

/** 끝 화면 반응 칸의 판 id(그 활동에 남긴 판이 없을 때). 같은 수업·같은 단계면 늘 같아서 새로고침해도 표가 두 번 쌓이지 않는다. */
export const summaryPlayId=(run:TodayRun,index:number)=>`today-${recordsSince(run).toString(36)}-${index}`;
/**
 * 끝 화면에서 단계마다 반응을 붙일 판 id를 한 번 정한다(이미 정했으면 그대로).
 * lookup(gameId): 수업 중 그 활동에 남긴 판(기록한 판, 없으면 반응만 누른 판). 없으면 이 수업·이 단계로 정해지는 id.
 * 돌아보기처럼 활동이 없는 단계는 빈 문자열.
 */
export function bindStagePlays(run:TodayRun,lookup:(gameId:string)=>string|undefined):TodayRun{
 const extras=run.extraMains??[];
 const stagesBound=run.stagePlays?.length===run.plan.stages.length;
 const extrasBound=(run.extraPlays?.length??0)===extras.length;
 if(stagesBound&&extrasBound)return run;
 return {...run,
  stagePlays:stagesBound?run.stagePlays:run.plan.stages.map((s,i)=>s.gameId?lookup(s.gameId)??summaryPlayId(run,i):''),
  ...(extras.length?{extraPlays:extrasBound?run.extraPlays:extras.map((id,k)=>run.extraPlays?.[k]??lookup(id)??extraPlayId(run,k))}:{})};
}
/** '한 판 더'로 한 다른 본게임에 남긴 판이 없을 때 쓰는 반응 칸 id(같은 수업·같은 순서면 늘 같다). */
export const extraPlayId=(run:TodayRun,k:number)=>`today-${recordsSince(run).toString(36)}-x${k}`;
