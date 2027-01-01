/* ── 마음속 10초 ── */
export const TEN_TARGET=10;
export const TEN_TRIES=3;
/** 10초에서 얼마나 벗어났는지(0.1초 단위). */
export const tenGap=(ms:number)=>Math.round(Math.abs(ms/1000-TEN_TARGET)*10)/10;
export function tenLine(ms:number):string{
 const gap=tenGap(ms);
 return gap===0?'딱 10초예요!':`${gap}초 ${ms/1000<TEN_TARGET?'빨랐어요':'늦었어요'}`;
}
/* ── 다섯 번 던지기·받기 ── */
export interface TallyLevel {id:string;emoji:string;label:string}
export interface Tally {levels:readonly TallyLevel[];pickAsk:string;tries:number;/** 한 번마다 묻는 말. */yes:string;no:string;/** 결과 이름. */metric:string;unit:string;tip:string}
export const TALLIES:Readonly<Record<string,Tally>>={
 'solo-record-sock':{pickAsk:'몇 발 떨어져서 던질까요?',tries:5,yes:'들어갔어요',no:'빗나갔어요',metric:'들어간 공',unit:'개',tip:'네 개 넘게 들어갔어요. 다음에는 한 칸 더 멀리서 해 봐요.',
  levels:[{id:'3',emoji:'👣',label:'세 발'},{id:'5',emoji:'👣👣',label:'다섯 발'},{id:'7',emoji:'👣👣👣',label:'일곱 발'},{id:'9',emoji:'🚀',label:'아홉 발'}]},
 'solo-record-paper':{pickAsk:'어떻게 잡을까요?',tries:5,yes:'잡았어요',no:'떨어졌어요',metric:'잡은 횟수',unit:'번',tip:'네 번 넘게 잡았어요. 다음에는 더 어려운 방법으로 해 봐요.',
  levels:[{id:'two',emoji:'🙌',label:'두 손으로'},{id:'one',emoji:'🖐️',label:'한 손으로'},{id:'back',emoji:'🤚',label:'손등으로 받기'},{id:'behind',emoji:'🔄',label:'한 바퀴 돌고 잡기'}]},
};
/** 지난 내 기록과 견준 말. 다른 사람과는 견주지 않는다. */
export function bestLine(now:number,before:number|undefined,better:'low'|'high',say:(n:number)=>string):string{
 if(before===undefined)return `첫 기록이에요: ${say(now)}`;
 if(now===before)return `지난 내 최고 기록과 똑같아요: ${say(now)}`;
 return (better==='low'?now<before:now>before)?`내 최고 기록을 새로 썼어요! ${say(before)} → ${say(now)}`:`내 최고 기록은 ${say(before)}예요.`;
}
/* ── 종이컵 탑: 30초씩 두 번, 발을 바꿔서 ── */
export const TOWER_SECONDS=30;
export const TOWER_TURNS=[{id:'one',label:'한쪽 발',cue:'한 발로 서요'},{id:'other',label:'반대쪽 발',cue:'발을 바꿔 서요'}] as const;
export const TOWER_MAX=30;
/* ── 손등 위 지우개: 한 바퀴씩 두 번, 손을 바꿔서 ── */
export const LAP_TURNS=[{id:'one',label:'한쪽 손등',cue:'손등에 올려요'},{id:'other',label:'반대쪽 손등',cue:'손을 바꿔 올려요'}] as const;
/** 떨어뜨린 횟수의 대답. 네 번 넘게는 4로 적는다. */
export const LAP_DROPS=[{n:0,label:'한 번도 안 떨어졌어요'},{n:1,label:'한 번'},{n:2,label:'두 번'},{n:3,label:'세 번'},{n:4,label:'더 많이'}] as const;
