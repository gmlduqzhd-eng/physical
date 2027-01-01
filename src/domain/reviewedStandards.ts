import {PENDING_CURRICULUM_CODE} from './curriculumCode';
import {COURSE_OTHER_GRADE} from './courses/index';
import {THINK_OTHER_GRADE} from './think/index';
import {SAFETY_LESSON_IDS} from './safetyLessons';

/**
 * 활동 내용과 고시 문장을 사람이 견주어 정한 성취기준 번호(r181).
 * 활동 자료의 번호는 한 학년군 것 하나뿐이라, 두 학년군에 걸친 활동의 다른 학년군 번호를 여기에 둔다.
 * 낱말이 비슷하다고 번호를 붙이면 지도안에 틀린 번호가 찍히므로, 견주어 본 활동에는 여기 적힌 번호만 쓴다.
 */
export const OTHER_GRADE_STANDARD:Readonly<Record<string,string>>={
 'sig-boss-raid':'[6체01-05]',
 target:'[6체02-02]','desk-beanbag-curling':'[6체02-02]',
 'pass-gate-rescue':'[6체02-05]','dribble-rhythm':'[6체02-05]','desk-balloon-volley':'[6체02-05]',
 'badminton-drop-clear':'[6체02-06]',
 'desk-balloon-relay':'[6체02-11]',
 ...COURSE_OTHER_GRADE,
 ...THINK_OTHER_GRADE,
};
/**
 * 활동 자료에 번호가 없던 추천 활동을 고시 문장과 견주어 정한 번호(r195). 학년군마다 하나이고, 맞는 것이 없는 학년군은 적지 않는다.
 * 활동의 영역 이름표와 번호의 영역이 다를 수 있다(걷다가 신호에 멈추는 놀이는 '운동'으로 묶여 있지만, 문장은 기본 움직임 기술에 가깝다).
 * 수업에서 다룬 내용이 기준이므로 쓰기 전에 선생님이 한 번 확인한다.
 */
export const REVIEWED_STANDARDS:Readonly<Record<string,readonly string[]>>={
 // 신호에 맞춰 걷고 멈추기, 방향과 걷는 방법 바꾸기: 움직임 요소에 따른 기본 움직임 기술
 'phone-play-102':['[4체02-03]'],'phone-play-104':['[4체02-03]'],'phone-play-010':['[4체02-03]'],'phone-play-093':['[4체02-03]'],
 'exp-phone-03':['[4체02-03]'],'exp-phone-10':['[4체02-03]'],'exp-tablet-02':['[4체02-03]'],'sig-move-bingo':['[4체02-03]'],
 // 여러 동작을 순서대로 잇기, 걷기와 옮기기를 잇기: 연결한 복합적인 움직임 기술
 'sig-memory-relay':['[4체02-04]'],'phone-play-066':['[4체02-04]'],'exp-tablet-34':['[4체02-04]'],'exp-tablet-37':['[4체02-04]'],
 // 쫓고 피하기, 공을 보내고 받기: 전략형 스포츠에 적합한 기본 움직임 기술
 'phone-play-103':['[4체02-06]'],'exp-phone-32':['[4체02-06]','[6체02-05]'],'exp-phone-37':['[4체02-06]','[6체02-05]'],
 // 도구를 함께 다루며 팀원과 맞추기
 'exp-tablet-31':['[4체02-03]','[6체02-11]'],
 // 동작을 정한 횟수만큼 바르게 하기: 기본 체력운동의 방법
 'phone-play-106':['[4체01-02]'],
 // 표현
 'sig-mirror-pair':['[4체03-02]'],'phone-play-035':['[4체03-03]'],'sig-stage-show':['[4체03-04]','[6체03-07]'],
 'phone-play-031':['[4체03-05]'],'phone-play-036':['[4체03-05]'],'expedition-loop':['[4체03-05]'],
 // 안전: 생활 속 위험 상황의 예방과 대처 방법은 5~6학년군에만 있다
 ...Object.fromEntries(SAFETY_LESSON_IDS.map(id=>[id,['[6체01-04]']])),
};
/** 견주어 보았지만 어느 학년군에도 맞는 번호가 없던 활동. 추천 번호도 붙이지 않는다. */
export const NO_STANDARD_ACTIVITIES:ReadonlySet<string>=new Set(['stopwatch','memory','pulse-detective','sig-secret-law','expedition-map','exp-tablet-01']);
/** 맞는 번호가 없을 때 지도안과 선생님 안내에 적는 말. */
export const NO_STANDARD_NOTE='이 활동에 꼭 맞는 성취기준 번호를 찾지 못했어요. 수업에서 다룬 내용에 맞는 번호를 골라 적어 주세요.';

/** 사람이 정한 번호들. 빈 목록은 '맞는 번호 없음'이고, 아직 견주어 보지 않은 활동은 undefined다(이때만 추천 번호를 쓴다). */
export function reviewedCodes(id:string,ownCode:string):string[]|undefined{
 if(ownCode!==PENDING_CURRICULUM_CODE)return OTHER_GRADE_STANDARD[id]?[ownCode,OTHER_GRADE_STANDARD[id]]:[ownCode];
 if(Object.hasOwn(REVIEWED_STANDARDS,id))return [...REVIEWED_STANDARDS[id]];
 return NO_STANDARD_ACTIVITIES.has(id)?[]:undefined;
}
