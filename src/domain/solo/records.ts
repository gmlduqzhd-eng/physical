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
};
/** 지난 내 기록과 견준 말. 다른 사람과는 견주지 않는다. */
export function bestLine(now:number,before:number|undefined,better:'low'|'high',say:(n:number)=>string):string{
 if(before===undefined)return `첫 기록이에요: ${say(now)}`;
 if(now===before)return `지난 내 최고 기록과 똑같아요: ${say(now)}`;
 return (better==='low'?now<before:now>before)?`내 최고 기록을 새로 썼어요! ${say(before)} → ${say(now)}`:`내 최고 기록은 ${say(before)}예요.`;
}
