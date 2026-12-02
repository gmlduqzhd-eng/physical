/**
 * 혼자 해 보기의 도장 지도: 하루에 오늘의 코스를 마치면 도장 한 개, 7칸을 채우면 배지 한 개.
 * 날짜가 이어지지 않아도 된다(연속 기록으로 압박하지 않는다). 이 기기에만 남고 학생 정보는 없다.
 * 마친 뒤 고른 느낌(쉬웠어요·딱 좋았어요·어려웠어요)으로 다음 코스의 도전 수준을 한 칸씩 바꾼다.
 */
export type SoloLevel='easy'|'basic'|'hard';
export type SoloFeel='easy'|'ok'|'hard';
export const SOLO_LEVELS:readonly SoloLevel[]=['easy','basic','hard'];
export const SOLO_LEVEL_TEXT:Record<SoloLevel,string>={easy:'쉽게',basic:'기본',hard:'어렵게'};
export const SOLO_FEEL_TEXT:Record<SoloFeel,{emoji:string;label:string}>={
 easy:{emoji:'😄',label:'쉬웠어요'},ok:{emoji:'🙂',label:'딱 좋았어요'},hard:{emoji:'😮‍💨',label:'어려웠어요'},
};
export const CARD_SIZE=7;

export interface SoloLog {
 /** 도장을 받은 날(YYYY-MM-DD, 오래된 것부터, 겹치지 않음). */ days:string[];
 /** 날마다 고른 느낌. */ feels:Record<string,SoloFeel>;
 /** 다음 코스의 도전 수준. */ level:SoloLevel;
}
export const EMPTY_SOLO_LOG:SoloLog={days:[],feels:{},level:'basic'};

const DAY=/^\d{4}-\d{2}-\d{2}$/;
const isFeel=(v:unknown):v is SoloFeel=>v==='easy'||v==='ok'||v==='hard';
export function parseSoloLog(raw:unknown):SoloLog{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return EMPTY_SOLO_LOG;
 const r=raw as Record<string,unknown>;
 const days=Array.isArray(r.days)?[...new Set(r.days.filter((d):d is string=>typeof d==='string'&&DAY.test(d)))].sort():[];
 const feels:Record<string,SoloFeel>={};
 if(r.feels&&typeof r.feels==='object')for(const [d,f] of Object.entries(r.feels as Record<string,unknown>))if(DAY.test(d)&&isFeel(f))feels[d]=f;
 const level=SOLO_LEVELS.includes(r.level as SoloLevel)?r.level as SoloLevel:'basic';
 return {days,feels,level};
}

/** 느낌에 따라 도전 수준을 한 칸 올리거나 내린다(맨 끝에서는 그대로). */
export function nextLevel(level:SoloLevel,feel:SoloFeel):SoloLevel{
 const i=SOLO_LEVELS.indexOf(level),step=feel==='easy'?1:feel==='hard'?-1:0;
 return SOLO_LEVELS[Math.min(SOLO_LEVELS.length-1,Math.max(0,i+step))];
}

/** 오늘 코스를 마쳤다: 오늘 도장(이미 있으면 그대로)과 느낌을 남기고 다음 수준을 정한다. */
export function finishCourse(log:SoloLog,day:string,feel:SoloFeel):SoloLog{
 if(!DAY.test(day))return log;
 const already=log.days.includes(day);
 // 같은 날 코스를 다시 하면 도장은 늘지 않는다. 수준은 그날 처음 고른 느낌으로만 바꾼다.
 return {
  days:already?log.days:[...log.days,day].sort(),
  feels:already?log.feels:{...log.feels,[day]:feel},
  level:already?log.level:nextLevel(log.level,feel),
 };
}
export const stampedOn=(log:SoloLog,day:string)=>log.days.includes(day);

export interface StampCard {
 /** 지금 카드에 찍힌 칸 수(1~7, 도장이 없으면 0). 7칸을 막 채운 날은 7로 보여 준다. */ filled:number;
 /** 지금까지 받은 배지(7칸을 채울 때마다 하나). */ badges:number;
 /** 몇 번째 카드인지(1부터). */ card:number;
 /** 지금 카드의 날짜들. */ days:string[];
}
export function stampCard(log:SoloLog):StampCard{
 const n=log.days.length;
 if(!n)return {filled:0,badges:0,card:1,days:[]};
 const card=Math.floor((n-1)/CARD_SIZE);
 return {filled:n-card*CARD_SIZE,badges:Math.floor(n/CARD_SIZE),card:card+1,days:log.days.slice(card*CARD_SIZE)};
}

/** 마친 화면의 다음 안내 한 줄. */
export function nextLevelLine(before:SoloLevel,after:SoloLevel):string{
 if(after===before)return before==='hard'&&after==='hard'?'가장 어려운 방법이에요. 다음에도 이 방법으로 도전해요.':'다음에도 같은 방법으로 해요.';
 return SOLO_LEVELS.indexOf(after)>SOLO_LEVELS.indexOf(before)?`다음에는 조금 더 어렵게(${SOLO_LEVEL_TEXT[after]}) 해 봐요.`:`다음에는 조금 더 쉽게(${SOLO_LEVEL_TEXT[after]}) 해 봐요.`;
}

/** 이 기기의 오늘 날짜(YYYY-MM-DD). */
export function localDay(at=Date.now()):string{
 const d=new Date(at);
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
