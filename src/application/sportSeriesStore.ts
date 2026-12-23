import {readJsonStorage,writeStorage} from './browserStorage';
import {classStorageKey} from '../domain/classRoster';
import {markLesson,parseSeriesProgress,type SeriesProgress} from '../domain/sportSeries';

/** 반마다 종목 연속 차시에서 마친 차시(이 기기에만). 반을 지우면 함께 지운다(CLASS_DATA_KEYS). */
export const SERIES_BASE='physical_sport_series_v1';
export const readSeries=(classId:string)=>parseSeriesProgress(readJsonStorage(classStorageKey(SERIES_BASE,classId)));
export const writeSeries=(classId:string,p:SeriesProgress)=>writeStorage(classStorageKey(SERIES_BASE,classId),JSON.stringify(p));
/** 저장된 진행을 다시 읽어 차시 하나만 바꾼다(다른 탭에서 표시한 차시가 사라지지 않게). */
export function markSeries(classId:string,seriesId:string,no:number,done:boolean):SeriesProgress{
 const next=markLesson(readSeries(classId),seriesId,no,done);
 writeSeries(classId,next);
 return next;
}
