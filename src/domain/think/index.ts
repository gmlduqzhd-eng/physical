import type {GameDef} from '../gamesData.js';
import type {LessonGameMeta} from '../../data/lessonGameCatalog.js';
import {PENDING_CURRICULUM_CODE} from '../curriculumCode.js';
import {THINK_PLAYS} from './plays.js';
import type {ThinkPackId,ThinkPlayDef} from './types.js';
export {THINK_PLAYS} from './plays.js';
export type {ThinkBoard,ThinkPackId,ThinkPlayDef,ThinkScene} from './types.js';

export interface ThinkPack {id:ThinkPackId;label:string;emoji:string;hint:string}
export const THINK_PACKS:readonly ThinkPack[]=[
 {id:'sort',label:'나누어 보기',emoji:'🗂️',hint:'스포츠와 표현의 갈래를 장면으로 나눠 봐요.'},
 {id:'judge',label:'판단하고 움직이기',emoji:'🚦',hint:'갈까, 멈출까, 어디로 보낼까를 정하고 몸으로 해요.'},
 {id:'care',label:'몸과 마음 돌보기',emoji:'💓',hint:'지어낸 이야기로 건강한 습관과 존중하는 말을 찾아요.'},
 {id:'hazard',label:'위험 찾기',emoji:'🔍',hint:'그림에서 위험을 찾고, 바꿀지 알릴지 정해요.'},
];
export const THINK_BY_ID:ReadonlyMap<string,ThinkPlayDef>=new Map(THINK_PLAYS.map(p=>[p.id,p]));
export const isThinkPlay=(id:string)=>THINK_BY_ID.has(id);
export const thinkPack=(p:ThinkPlayDef):ThinkPack=>THINK_PACKS.find(x=>x.id===p.pack)!;
/** 몸으로 해 보는 시간(초). */
export const THINK_MOVE_SECONDS=20;
/** 장면 하나에 1분쯤(보기·옮기기 20초, 까닭 20초, 몸으로 20초). 그림 찾기는 1분을 더한다. */
export const thinkMinutes=(p:ThinkPlayDef)=>p.scenes.length+(p.picture?2:1);
/** 5~6학년군 번호(reviewedStandards가 함께 쓴다). 두 학년군을 함께 하는 놀이에만 있다. */
export const THINK_OTHER_GRADE:Readonly<Record<string,string>>=Object.fromEntries(THINK_PLAYS.flatMap(p=>p.code6?[[p.id,p.code6]]:[]));
export const THINK_GEAR='별도 준비물 없음';

const LOOK:Record<ThinkPackId,Pick<GameDef,'color'|'border'|'glow'>>={
 sort:{color:'from-sky-600 to-blue-700',border:'border-sky-400/40',glow:'hover:shadow-sky-500/30'},
 judge:{color:'from-indigo-600 to-violet-700',border:'border-indigo-400/40',glow:'hover:shadow-indigo-500/30'},
 care:{color:'from-emerald-600 to-teal-700',border:'border-emerald-400/40',glow:'hover:shadow-emerald-500/30'},
 hazard:{color:'from-amber-600 to-orange-700',border:'border-amber-400/40',glow:'hover:shadow-amber-500/30'},
};
const sport=(p:ThinkPlayDef)=>p.sportType?{sportType:p.sportType}:{};
export const THINK_GAME_DEFS:GameDef[]=THINK_PLAYS.map((p):GameDef=>({
 type:p.id,name:p.name,emoji:p.emoji,desc:p.goal,...LOOK[p.pack],difficulty:1,domain:p.domain,...sport(p),subCategory:p.subCategory,
 achievement:{code:p.code??PENDING_CURRICULUM_CODE,title:p.name,desc:p.goal},grades:[...p.grades],durationMinutes:thinkMinutes(p),
 equipment:[THINK_GEAR],safetyTips:[...p.safety],spaces:[...p.spaces],physicalActivity:true,
 recommendedDevice:'데스크톱 PC',devices:['데스크톱 PC','태블릿 PC','스마트폰'],playMode:'협동',activityType:'모둠',
}));
/** 수업 자료 목록에 넣을 모양. */
export const thinkLessonMeta=():LessonGameMeta[]=>THINK_PLAYS.map(p=>({
 id:p.id,title:p.name,emoji:p.emoji,route:`/play/${p.id}`,description:p.goal,domain:p.domain,...sport(p),subCategory:p.subCategory,
 achievementCode:p.code??PENDING_CURRICULUM_CODE,grades:[...p.grades],activityModes:['모둠','학급 전체'],space:[...p.spaces],deviceMode:['교사용 1대'],
 recommendedPlayers:{min:2,max:32},intensity:'낮음',movementSkills:[...p.skills],learningKeywords:['생각 놀이',thinkPack(p).label,...p.skills],
 safetyNotes:[...p.safety],teachingTips:[p.tip,`쉽게: ${p.easy}`,`어렵게: ${p.hard}`],noDeviceAlternative:p.noDevice,
}));
