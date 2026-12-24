/**
 * 수업방 화면(TV 점수판·학생 폰)이 '언제 무슨 소리를 낼지' 고르는 규칙. 화면과 떼어 두어 따로 검사한다.
 * 한 순간에는 소리를 하나만 고른다.
 */
/** 저절로 0초가 된 순간인지. 방 정보를 받기 전의 기본값(300초)에서 0으로 바뀐 것은 이미 끝난 수업을 연 것이라 알리지 않는다. */
export const timeJustEnded=(before:number,now:number)=>before>0&&before<=60&&now<=0;

export interface BoardState {id:string;status:string;whistle:boolean;left:number;scores:readonly {id:string;score:number}[]}
/** go=시작 · stop=멈춤 · finish=끝+결과 발표 · result=이미 멈춘 뒤 결과 발표 · coin=점수 */
export type BoardSound='go'|'stop'|'finish'|'result'|'coin';
const RESTING=new Set(['waiting','paused','locked','tsunami','finished']);
const moving=(s:BoardState)=>!RESTING.has(s.status)&&!s.whistle;
const running=(s:BoardState)=>moving(s)&&s.left>0;
/** 점수판이 바뀔 때 낼 소리 하나. 점수를 고치거나 되돌려 줄어든 때는 소리가 없다. */
export function boardSound(before:BoardState|null,now:BoardState):BoardSound|null{
 const held=(s:BoardState)=>s.whistle||s.status==='tsunami';
 // 멈춤 중인 점수판을 새로 열면 바로 알린다. 그 밖에는 처음 받은 상태에 소리를 내지 않는다.
 if(!before||before.id!==now.id)return held(now)?'stop':null;
 if(now.status==='finished')return before.status==='finished'?null:running(before)?'finish':'result';
 if(held(now)&&!held(before))return 'stop';
 if(running(before)&&(['paused','locked'].includes(now.status)||timeJustEnded(before.left,now.left)))return 'stop';
 // 시작·다시 시작. 남은 시간은 한 박자 늦게 맞춰지므로 보지 않는다.
 if(moving(now)&&!moving(before))return 'go';
 const was=new Map(before.scores.map(s=>[s.id,s.score]));
 return now.scores.some(s=>{const old=was.get(s.id);return old!==undefined&&s.score>old;})?'coin':null;
}
