/**
 * 오늘 수업의 지금 단계에서 1~2학년 놀이를 끝까지 몇 번 했는지. 기록하고 다시 열거나 새로고침해도 이어서 센다.
 * 단계는 시작 시각(stageStartedAt)으로 구분하고 지금 단계 하나만 이 탭에 둔다.
 */
const KEY='physical_low_rounds_v1';
export interface LowRounds {rounds:number;/** 해 본 동작 번호. */done:readonly number[];/** 마지막 한 번을 이미 기록했는지. */recorded:boolean;/** '천천히 하기'로 했는지. 예전에 적은 값에는 없고, 그때는 보통 빠르기로 본다. */slow?:boolean}
export const NO_ROUNDS:LowRounds={rounds:0,done:[],recorded:false};
const tag=(gameId:string,startedAt:number)=>`${gameId}:${startedAt}`;
export function loadLowRounds(gameId:string,startedAt:number|undefined):LowRounds{
 if(startedAt===undefined)return NO_ROUNDS;
 try{
  const v=JSON.parse(sessionStorage.getItem(KEY)??'null');
  if(!v||v.stage!==tag(gameId,startedAt)||!Number.isInteger(v.rounds)||v.rounds<0||!Array.isArray(v.done))return NO_ROUNDS;
  return {rounds:Math.min(v.rounds,99),done:v.done.filter(Number.isInteger),recorded:v.recorded===true,...(v.slow===true?{slow:true}:{})};
 }catch{return NO_ROUNDS;}
}
export function saveLowRounds(gameId:string,startedAt:number|undefined,value:LowRounds){
 if(startedAt===undefined)return;
 try{sessionStorage.setItem(KEY,JSON.stringify({stage:tag(gameId,startedAt),...value}));}catch{/* 저장이 막혀도 화면 안에서는 센다 */}
}
