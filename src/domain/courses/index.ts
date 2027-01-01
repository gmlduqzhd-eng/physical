import type {GameDef} from '../gamesData.js';
import type {LessonGameMeta} from '../../data/lessonGameCatalog.js';
import {PENDING_CURRICULUM_CODE} from '../curriculumCode.js';
import {AGAIN_COURSES} from './again.js';
import {DANCE_COURSES} from './dance.js';
import {FITNESS_COURSES} from './fitness.js';
import {FOLK_COURSES} from './folk.js';
import {LONG_COURSES} from './long.js';
import {NEWSPORT_COURSES} from './newsport.js';
import {OUTDOOR_COURSES} from './outdoor.js';
import type {CourseDef,CoursePackId} from './types.js';
export type {CourseDef,CoursePackId,CourseStage} from './types.js';

export interface CoursePack {id:CoursePackId;label:string;emoji:string;hint:string}
/** 묶음과 보이는 차례. */
export const COURSE_PACKS:readonly CoursePack[]=[
 {id:'outdoor',label:'밖에서 하는 활동',emoji:'🌳',hint:'학교 안을 걸으며 길을 찾고 자연을 만나요.'},
 {id:'folk',label:'전통놀이',emoji:'🪁',hint:'쉬운 방법부터 차례로 익혀 모둠과 겨뤄요.'},
 {id:'long',label:'작전 세우고 다시 하기',emoji:'🧭',hint:'한 번 해 보고, 작전을 짜서 다시 해요. 본활동으로 좋아요.'},
 {id:'newsport',label:'새로 만나는 종목',emoji:'🥏',hint:'발야구, 피클볼, 원반처럼 교과서에 나오는 종목을 쉬운 규칙으로 해 봐요.'},
 {id:'dance',label:'춤과 표현 (5~6학년)',emoji:'💃',hint:'기본 걸음을 익히고, 우리 모둠 방식으로 바꿔 보여 줘요.'},
 {id:'again',label:'한 가지만 바꿔 다시',emoji:'🔁',hint:'해 보고, 하나만 바꾸고, 달라진 점을 말해요.'},
 {id:'fitness',label:'체력 수업 (5~6학년)',emoji:'💪',hint:'재 보고, 내 수준을 골라 운동하고, 다시 재 봐요. 친구와 견주지 않아요.'},
];
export const COURSES:readonly CourseDef[]=[...OUTDOOR_COURSES,...FOLK_COURSES,...LONG_COURSES,...NEWSPORT_COURSES,...DANCE_COURSES,...AGAIN_COURSES,...FITNESS_COURSES];
export const COURSE_BY_ID:ReadonlyMap<string,CourseDef>=new Map(COURSES.map(c=>[c.id,c]));
export const isCourse=(id:string)=>COURSE_BY_ID.has(id);
export const coursesIn=(pack:CoursePackId)=>COURSES.filter(c=>c.pack===pack);
/** 단계 시간을 모두 더한 분. */
export const courseMinutes=(c:CourseDef)=>c.stages.reduce((n,s)=>n+s.minutes,0);
/** 5~6학년군 번호(reviewedStandards가 함께 쓴다). */
export const COURSE_OTHER_GRADE:Readonly<Record<string,string>>=Object.fromEntries(COURSES.flatMap(c=>c.code6?[[c.id,c.code6]]:[]));

const LOOK:Record<CoursePackId,Pick<GameDef,'color'|'border'|'glow'>>={
 outdoor:{color:'from-emerald-600 to-teal-700',border:'border-emerald-400/40',glow:'hover:shadow-emerald-500/30'},
 folk:{color:'from-amber-600 to-orange-700',border:'border-amber-400/40',glow:'hover:shadow-amber-500/30'},
 long:{color:'from-blue-600 to-indigo-700',border:'border-blue-400/40',glow:'hover:shadow-blue-500/30'},
 newsport:{color:'from-cyan-600 to-blue-700',border:'border-cyan-400/40',glow:'hover:shadow-cyan-500/30'},
 dance:{color:'from-fuchsia-600 to-purple-700',border:'border-fuchsia-400/40',glow:'hover:shadow-fuchsia-500/30'},
 again:{color:'from-teal-600 to-emerald-700',border:'border-teal-400/40',glow:'hover:shadow-teal-500/30'},
 fitness:{color:'from-rose-600 to-pink-700',border:'border-rose-400/40',glow:'hover:shadow-rose-500/30'},
};
const sport=(c:CourseDef)=>c.sportType?{sportType:c.sportType}:{};
export const COURSE_GAME_DEFS:GameDef[]=COURSES.map((c):GameDef=>({
 type:c.id,name:c.name,emoji:c.emoji,desc:c.goal,...LOOK[c.pack],difficulty:2,domain:c.domain,...sport(c),subCategory:c.subCategory,
 achievement:{code:c.code??PENDING_CURRICULUM_CODE,title:c.name,desc:c.goal},
 grades:[...c.grades],durationMinutes:courseMinutes(c),equipment:[...c.equipment],safetyTips:[...c.safety],spaces:[...c.spaces],
 physicalActivity:true,recommendedDevice:c.pack==='outdoor'?'스마트폰':'데스크톱 PC',devices:['데스크톱 PC','태블릿 PC','스마트폰'],playMode:'협동',activityType:c.people,
}));
/** 수업 자료 목록에 넣을 모양. */
export const courseLessonMeta=():LessonGameMeta[]=>COURSES.map(c=>({
 id:c.id,title:c.name,emoji:c.emoji,route:`/play/${c.id}`,description:c.goal,domain:c.domain,...sport(c),subCategory:c.subCategory,
 achievementCode:c.code??PENDING_CURRICULUM_CODE,grades:[...c.grades],activityModes:[c.people,'학급 전체'],space:[...c.spaces],deviceMode:['교사용 1대'],
 recommendedPlayers:{...c.players},intensity:'보통',movementSkills:[...c.skills],learningKeywords:[COURSE_PACKS.find(p=>p.id===c.pack)!.label,...c.skills],
 safetyNotes:[...c.safety],teachingTips:[c.tip,`쉽게: ${c.easy}`,`어렵게: ${c.hard}`],noDeviceAlternative:c.noDevice,
}));
