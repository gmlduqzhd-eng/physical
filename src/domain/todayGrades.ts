/**
 * '오늘 수업'의 학년 셋. 처음 화면도 쓰므로 활동 자료를 받지 않는 가벼운 파일에 따로 둔다.
 */
export type TodayGrade='1~2학년'|'3~4학년군'|'5~6학년군';
export const TODAY_GRADES:readonly {id:TodayGrade;label:string}[]=[{id:'1~2학년',label:'1~2학년'},{id:'3~4학년군',label:'3~4학년'},{id:'5~6학년군',label:'5~6학년'}];
/** 처음 화면의 학년 단추: 그 학년의 새 '오늘 수업'을 연다. */
export const gradeLessonPath=(grade:TodayGrade)=>`/today?grade=${encodeURIComponent(grade)}`;
/** 처음 화면의 '선생님이에요': 학년은 오늘 수업 화면에서 고른다. 마친 수업이 남아 있어도 새 계획을 보여 준다. */
export const NEW_LESSON_PATH='/today?new=1';
