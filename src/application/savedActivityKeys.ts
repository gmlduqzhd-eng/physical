/**
 * 이 기기에 적어 둔 활동의 자리 이름. 처음 화면이 '적어 둔 것이 있는지'만 볼 때 활동 자료까지 받지 않게 따로 둔다.
 */
import {readJsonStorage} from './browserStorage';

/** 최근에 연 활동(recentActivities.ts). */
export const RECENT_ACTIVITIES_KEY='physical_recent_activities_v1';
/** 활동 즐겨찾기(useActivityFavorites.ts). */
export const FAVORITES_KEY='physical_favorites';
/** 지난번에 한 활동이나 즐겨찾기가 하나라도 적혀 있는지. */
export const hasSavedActivities=():boolean=>[RECENT_ACTIVITIES_KEY,FAVORITES_KEY].some(key=>{const saved=readJsonStorage(key);return Array.isArray(saved)&&saved.length>0;});
