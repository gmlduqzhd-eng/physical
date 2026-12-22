/**
 * 이번 주 테마: 날짜로 한 주에 하나씩 테마가 바뀌고, 날마다 그 테마 활동 3개를 첫 화면에 보여 준다(서버 없이).
 * 테마에 드는 활동은 미리 만든 목록(homeIndex.generated.ts의 HOME_THEMES)에 있다. 만드는 규칙은 themeMembers.
 */
import type {GameDef} from './gamesData';
import {activityGroup,type ActivityGroupId} from './activityGroups';

export const WEEKLY_THEMES=[
 {id:'together',label:'함께 힘을 모으는 주',emoji:'🤝',groups:['team','expedition']},
 {id:'quick',label:'재빠르게 반응하는 주',emoji:'⚡',groups:['reaction','thinking']},
 {id:'rhythm',label:'리듬에 맞춰 표현하는 주',emoji:'🎵',groups:['rhythm']},
 {id:'power',label:'체력 쑥쑥 주',emoji:'💪',groups:['fitness','moving']},
 {id:'ball',label:'공·도구 다루는 주',emoji:'🎯',groups:['ball']},
 {id:'balance',label:'균형 잡고 몸 푸는 주',emoji:'🤸',groups:['balance','calm']},
] as const satisfies readonly {id:string;label:string;emoji:string;groups:readonly ActivityGroupId[]}[];
export type WeeklyThemeId=typeof WEEKLY_THEMES[number]['id'];
export const THEME_DAILY_COUNT=3;

/** 테마에 드는 활동인지(만드는 쪽: scripts/gen-game-index.ts). */
export function inTheme(game:Pick<GameDef,'subCategory'|'name'|'desc'|'domain'>,id:WeeklyThemeId):boolean{
 const theme=WEEKLY_THEMES.find(t=>t.id===id)!;
 return (theme.groups as readonly string[]).includes(activityGroup(game).id);
}

const DAY=24*60*60*1000;
/** 이 기기 날짜 기준으로 1970-01-05(월요일)부터 며칠째인지. */
const dayNumber=(date:Date)=>Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(1970,0,5))/DAY);
/** 이번 주 테마(월요일마다 바뀐다). */
export function weeklyTheme(date:Date):typeof WEEKLY_THEMES[number]{
 const week=Math.floor(dayNumber(date)/7);
 return WEEKLY_THEMES[((week%WEEKLY_THEMES.length)+WEEKLY_THEMES.length)%WEEKLY_THEMES.length];
}
/** 오늘의 3개: 테마 목록에서 날마다 3개씩 차례로 넘긴다(같은 날이면 늘 같은 3개). */
export function dailyPicks<T>(pool:readonly T[],date:Date,count=THEME_DAILY_COUNT):T[]{
 if(pool.length<=count)return [...pool];
 const start=(dayNumber(date)*count)%pool.length;
 return Array.from({length:count},(_,i)=>pool[(start+i)%pool.length]);
}
