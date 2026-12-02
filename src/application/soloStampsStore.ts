import {readJsonStorage,removeStorage,writeStorage} from './browserStorage';
import {parseSoloLog,type SoloLog} from '../domain/soloStamps';

/**
 * 혼자 해 보기 도장(이 기기에만). 이름·번호 없이 날짜와 느낌만 남는다.
 * 여러 날에 걸친 도장 지도라 localStorage에 둔다. 학교 공용 기기에서는 화면의 '도장 지우기'나
 * '기기 정보 지우기'(physical_* 모두 지움)로 지운다.
 */
export const SOLO_LOG_KEY='physical_solo_course_v1';
export const readSoloLog=():SoloLog=>parseSoloLog(readJsonStorage(SOLO_LOG_KEY));
export const writeSoloLog=(log:SoloLog)=>writeStorage(SOLO_LOG_KEY,JSON.stringify(log));
export const clearSoloLog=()=>removeStorage(SOLO_LOG_KEY);

/** 진행 중인 코스 단계(미션을 열었다 돌아와도 이어서). 탭을 닫으면 사라진다. */
export const SOLO_STEP_KEY='physical_solo_course_step_v1';
export type CourseStep='warmup'|'mission'|'cooldown'|'feel'|'done';
const STEPS:readonly CourseStep[]=['warmup','mission','cooldown','feel','done'];
export interface CourseProgress {day:string;mission:string;step:CourseStep;opened:boolean}
export function readCourseProgress(day:string,mission:string):CourseProgress{
 const raw=readJsonStorage(SOLO_STEP_KEY,'session') as Partial<CourseProgress>|null;
 if(raw&&raw.day===day&&raw.mission===mission&&STEPS.includes(raw.step as CourseStep))return {day,mission,step:raw.step as CourseStep,opened:raw.opened===true};
 return {day,mission,step:'warmup',opened:false};
}
export const writeCourseProgress=(p:CourseProgress)=>writeStorage(SOLO_STEP_KEY,JSON.stringify(p),'session');
