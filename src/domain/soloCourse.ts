import {PHONE_PLAYS,PHONE_PLAY_BY_ID,type PhonePlay} from './phonePlayCatalog';
import type {SoloLevel} from './soloStamps';
import {isUnderstandingActivity} from './activityShelves';
import type {MoveFigure} from './moveFigures';

/**
 * 오늘의 5분 코스(혼자 해 보기): 준비운동 1분 → 오늘의 미션(준비물 없는 혼자 놀이 한 개) → 숨 고르기 30초.
 * 미션은 날짜로 정해서 같은 날에는 같은 미션이 나온다. 체육 시간 끝에 TV QR로 들어오면(?from=)
 * 그 수업에서 한 활동을 이어 하고, 혼자 하기 어려운 활동이면 같은 영역의 혼자 놀이로 바꾼다.
 * 준비운동·숨 고르기 문구는 이 앱이 직접 쓴 것이다.
 */
/**
 * 준비물 없이 한 사람이 제자리·두 걸음 안에서 하는 놀이. 말하기·관찰이 중심인 놀이와
 * 정리·이완 놀이는 뺀다(움직이는 시간이 짧고, 코스에 이미 숨 고르기가 있다).
 */
export const SOLO_MISSIONS:readonly PhonePlay[]=PHONE_PLAYS.filter(p=>p.players==='혼자'&&p.space!=='넓은 공간'&&p.category!=='정리·이완'&&!isUnderstandingActivity(p.id));
const MISSION_IDS=new Set(SOLO_MISSIONS.map(p=>p.id));
export const isSoloMission=(id:string)=>MISSION_IDS.has(id);

/** say: 소리로 읽을 말(없으면 cue를 그대로 읽는다). figure: 혼자 하는 학생이 글을 다 읽지 않아도 따라 할 수 있게 붙이는 막대 사람 그림(뜻이 분명한 동작에만). */
export interface CourseMove {name:string;cue:string;say?:string;seconds:number;figure?:MoveFigure}
export const SOLO_WARMUP:readonly CourseMove[]=[
 {name:'제자리 걷기',cue:'팔을 크게 흔들며 제자리에서 걸어요.',seconds:20,figure:{kind:'body',pose:'march'}},
 {name:'어깨 돌리기',cue:'두 손을 어깨에 얹고 팔꿈치로 큰 원을 그려요.',say:'두 손을 어깨에 얹어요. 팔꿈치로 큰 원을 그려요.',seconds:20,figure:{kind:'body',pose:'armsHalf',mark:'roll'}},
 {name:'무릎 살짝 굽혔다 펴기',cue:'발을 어깨너비로 벌리고 의자에 앉듯 살짝 굽혔다 펴요.',say:'발을 어깨너비로 벌려요. 의자에 앉듯 무릎을 살짝 굽혔다 펴요.',seconds:20,figure:{kind:'body',pose:'squat'}},
];
export const SOLO_COOLDOWN:CourseMove={name:'숨 고르기',cue:'코로 4초 들이쉬고, 입으로 4초 천천히 내쉬어요.',say:'코로 천천히 들이쉬어요. 입으로 후, 길게 내쉬어요.',seconds:30};
/** 소리로 읽을 말: 이름표(‘무릎 살짝 굽혔다 펴기’)가 아니라 어떻게 하는지를 말한다. */
export const moveSpeech=(move:CourseMove)=>move.say??move.cue;
export const BREATH_SECONDS=4;
export const courseSeconds=(moves:readonly CourseMove[])=>moves.reduce((s,m)=>s+m.seconds,0);

/** 날짜 글자로 만든 고정된 번호(같은 날은 늘 같은 미션). */
function dayIndex(day:string,size:number):number{
 let h=0;for(const ch of day)h=(h*31+ch.charCodeAt(0))>>>0;
 return size?h%size:0;
}
export function dailyMission(day:string):PhonePlay{
 return SOLO_MISSIONS[dayIndex(day,SOLO_MISSIONS.length)];
}

export interface CourseMission {play:PhonePlay;/** 체육 시간에 한 활동에서 왔는지: 'same' 그대로, 'similar' 비슷한 혼자 놀이, null 오늘의 미션. */ from:'same'|'similar'|null}
/**
 * 오늘 할 미션. from(수업에서 한 활동 번호들, 쉼표로 이음)이 있으면 그중 혼자 할 수 있는 첫 활동을 쓰고,
 * 없으면 그 활동들과 같은 영역의 혼자 놀이를 날짜로 고른다. 아무것도 맞지 않으면 오늘의 미션.
 */
export function courseMission(day:string,from:string|null):CourseMission{
 const ids=(from??'').split(',').map(s=>s.trim()).filter(Boolean).slice(0,6);
 const same=ids.find(isSoloMission);
 if(same)return {play:PHONE_PLAY_BY_ID.get(same)!,from:'same'};
 const cats=new Set(ids.flatMap(id=>{const p=PHONE_PLAY_BY_ID.get(id);return p?[p.category]:[];}));
 const similar=SOLO_MISSIONS.filter(p=>cats.has(p.category));
 if(similar.length)return {play:similar[dayIndex(day,similar.length)],from:'similar'};
 return {play:dailyMission(day),from:null};
}

/** 도전 수준에 맞춘 오늘의 방법 한 줄(쉽게·어렵게는 놀이마다 적어 둔 방법을 쓴다). */
export function levelHow(play:PhonePlay,level:SoloLevel):string{
 return level==='easy'?play.easy:level==='hard'?play.hard:play.rule3[1];
}

/** 체육 시간 끝 QR이 여는 주소. 수업에서 한 활동 번호를 함께 넘긴다(학생·반 정보는 없다). */
export function followUpPath(stageIds:readonly (string|undefined)[]):string{
 const ids=[...new Set(stageIds.filter((id):id is string=>!!id))].slice(0,6);
 return ids.length?`/solo/today?${new URLSearchParams({from:ids.join(',')})}`:'/solo/today';
}
