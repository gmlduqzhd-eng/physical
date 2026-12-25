import {isStudentRoute} from '../../../../application/audience';

/**
 * 선생님이 TV·교실 기기 한 대로 진행하는 활동 화면인지 주소로 판단한다(오늘 수업, 활동 찾기에서 연 활동).
 * 혼자 하기(/solo/play)와 학생 폰(수업방 정보가 붙은 주소)은 학생이 스스로 기록을 남기는 곳이라 아니다.
 * 주소를 알 수 없으면(화면 밖에서 그려 볼 때) 아니라고 본다.
 */
export function isTeacherRun():boolean{
 if(typeof window==='undefined'||!window.location?.pathname)return false;
 const {pathname,search}=window.location;
 return pathname.startsWith('/play/')&&!isStudentRoute(pathname,search);
}

/** 오늘 수업의 준비·정리운동으로 쓰는 표현 활동(todayLesson의 후보와 같다. 그 파일을 불러오면 활동 화면이 수업 자료 전체를 받게 되어 여기에 적는다). */
export const LESSON_EXPRESSIONS:readonly string[]=['weather_dance','seed_sprout'];

/** 화면을 한 번도 누르지 않아 브라우저가 아직 말을 막는 때인지(주소로 바로 열었거나 새로고침한 화면). 알려 주지 않는 브라우저에서는 막히지 않았다고 본다. */
export const speechBlocked=()=>typeof navigator!=='undefined'&&(navigator as {userActivation?:{hasBeenActive:boolean}}).userActivation?.hasBeenActive===false;
