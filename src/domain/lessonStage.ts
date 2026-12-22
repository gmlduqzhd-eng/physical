/**
 * 수업 단계로 찾기: 준비운동 · 본활동 · 정리운동. 한 활동이 여러 단계에 들 수 있다(짧은 반응 놀이는 준비운동도, 본활동도 된다).
 * '오늘 수업' 40분 묶음의 준비·정리운동 후보(todayLesson)와 활동 분류(activityGroups)로 정한다.
 */
import type {GameDef} from './gamesData';
import {activityFit} from './activityFit';
import {activityGroup} from './activityGroups';
import {isMovementActivity} from './activityShelves';
import {needsNoSetup} from './quickPicks';
import {COOLDOWN_IDS,WARMUP_IDS} from './todayLesson';

export const LESSON_STAGES=[
 {id:'warmup',label:'준비운동',note:'짧고 준비물 없이 몸을 깨우는 활동'},
 {id:'main',label:'본활동',note:'수업의 중심이 되는 활동'},
 {id:'cooldown',label:'정리운동',note:'숨을 고르고 몸을 푸는 활동'},
] as const;
export type LessonStage=typeof LESSON_STAGES[number]['id'];
export const parseLessonStage=(raw:string|null):LessonStage|null=>LESSON_STAGES.some(s=>s.id===raw)?raw as LessonStage:null;

/** 몸을 깨우기 좋은 묶음: 반응·민첩, 이동·공간, 체력, 리듬, 균형·협응. 표현 활동(발표·장면 만들기)은 준비운동 후보에서 뺀다. */
const WARM_GROUPS=new Set(['reaction','moving','fitness','rhythm','balance']);

export function lessonStages(game:GameDef):LessonStage[]{
 const group=activityGroup(game).id;
 const calm=group==='calm'||(COOLDOWN_IDS as readonly string[]).includes(game.type);
 if(calm)return ['cooldown'];
 const warm=(WARMUP_IDS as readonly string[]).includes(game.type)||(game.domain!=='표현'&&isMovementActivity(game)&&WARM_GROUPS.has(group)&&activityFit(game).minutes<=6&&needsNoSetup(game));
 return warm?['warmup','main']:['main'];
}
export const fitsStage=(game:GameDef,stage:LessonStage)=>lessonStages(game).includes(stage);
