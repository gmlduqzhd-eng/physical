import {PENDING_CURRICULUM_CODE} from './curriculumCode';
import {COURSE_OTHER_GRADE} from './courses/index';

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
};
/** 견주어 보았지만 어느 학년군에도 맞는 번호가 없던 활동. 추천 번호도 붙이지 않는다. */
export const NO_STANDARD_ACTIVITIES:ReadonlySet<string>=new Set(['stopwatch','memory','pulse-detective','sig-secret-law']);
/** 맞는 번호가 없을 때 지도안과 선생님 안내에 적는 말. */
export const NO_STANDARD_NOTE='이 활동에 꼭 맞는 성취기준 번호를 찾지 못했어요. 수업에서 다룬 내용에 맞는 번호를 골라 적어 주세요.';

/** 사람이 정한 번호들. 빈 목록은 '맞는 번호 없음'이고, 아직 견주어 보지 않은 활동은 undefined다(이때만 추천 번호를 쓴다). */
export function reviewedCodes(id:string,ownCode:string):string[]|undefined{
 if(ownCode!==PENDING_CURRICULUM_CODE)return OTHER_GRADE_STANDARD[id]?[ownCode,OTHER_GRADE_STANDARD[id]]:[ownCode];
 return NO_STANDARD_ACTIVITIES.has(id)?[]:undefined;
}
