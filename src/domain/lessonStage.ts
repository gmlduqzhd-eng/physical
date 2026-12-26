/**
 * 수업 단계로 찾기: 준비운동 · 본활동 · 정리운동. 한 활동이 여러 단계에 들 수 있다(짧은 반응 놀이는 준비운동도, 본활동도 된다).
 * '오늘 수업' 40분 묶음의 준비·정리운동 후보(todayLesson)와 활동 분류(activityGroups)로 정한다.
 */
import type {GameDef} from './gamesData';
import {activityFit} from './activityFit';
import {activityGroup} from './activityGroups';
import {isMovementActivity} from './activityShelves';
import {needsNoSetup} from './quickPicks';
import {getSignatureGame} from './signatureGames';
import {LOW_PLAY_BY_ID} from './lowPlays';
import {COOLDOWN_IDS,WARMUP_IDS} from './todayLesson';

export const LESSON_STAGES=[
 {id:'warmup',label:'준비운동',note:'짧고 준비물 없이 몸을 깨우는 활동'},
 {id:'main',label:'본활동',note:'수업의 중심이 되는 활동'},
 {id:'cooldown',label:'정리운동',note:'숨을 고르고 몸을 푸는 활동'},
] as const;
export type LessonStage=typeof LESSON_STAGES[number]['id'];
export const parseLessonStage=(raw:string|null):LessonStage|null=>LESSON_STAGES.some(s=>s.id===raw)?raw as LessonStage:null;
/** 검색칸에 적은 수업 단계 말. 띄어 써도, 비슷한 말('몸풀기'·'마무리운동')이어도 같은 단계로 본다. */
const STAGE_WORDS:readonly [RegExp,LessonStage][]=[
 [/(?:^|\s)(?:준비\s*(?:운동|체조)|몸\s*풀기|워밍\s*업)/,'warmup'],[/(?:^|\s)(?:정리\s*(?:운동|체조)|마무리\s*운동|쿨\s*다운)/,'cooldown'],[/(?:^|\s)(?:본\s*(?:활동|운동|게임)|주\s*활동)/,'main'],
];
/** 검색어에 수업 단계 말이 있으면 그 단계와 나머지 낱말로 나눈다(예: '준비운동 교실' → warmup + '교실'). */
export function splitStageQuery(query:string):{stage:LessonStage|null;rest:string}{
 for(const [re,stage] of STAGE_WORDS)if(re.test(query))return {stage,rest:query.replace(re,' ').replace(/\s+/g,' ').trim()};
 return {stage:null,rest:query};
}

/** 몸을 깨우기 좋은 묶음: 반응·민첩, 이동·공간, 체력, 리듬, 균형·협응. 표현 활동(발표·장면 만들기)은 준비운동 후보에서 뺀다. */
const WARM_GROUPS=new Set(['reaction','moving','fitness','rhythm','balance']);

export function lessonStages(game:GameDef):LessonStage[]{
 if(getSignatureGame(game.type)?.warmupOnly)return ['warmup'];
 // 물방울이 틀리는 놀이는 생활 지도에 가까운 5분 토막이라 수업의 중심(본활동)으로 권하지 않는다.
 if(LOW_PLAY_BY_ID.get(game.type)?.wrong)return ['warmup'];
 const group=activityGroup(game).id;
 const calm=group==='calm'||(COOLDOWN_IDS as readonly string[]).includes(game.type);
 if(calm)return ['cooldown'];
 const warm=(WARMUP_IDS as readonly string[]).includes(game.type)||(game.domain!=='표현'&&isMovementActivity(game)&&WARM_GROUPS.has(group)&&activityFit(game).minutes<=6&&needsNoSetup(game));
 return warm?['warmup','main']:['main'];
}
export const fitsStage=(game:GameDef,stage:LessonStage)=>lessonStages(game).includes(stage);
