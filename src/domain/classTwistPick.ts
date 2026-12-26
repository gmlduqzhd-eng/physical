/**
 * 우리 반이 수업 끝에 고른 판 규칙 하나. 다음 시간에 그 놀이의 첫 판에 붙이고, 그 판을 기록하면 used가 된다.
 * 반마다 하나만 둔다(새로 고르면 앞의 것을 덮어쓴다). 학생 정보는 없다.
 * 보관 파일도 이 모양만 읽는다: 놀이·규칙 목록을 끌어오지 않게(앱 첫 묶음이 커지지 않게) 여기서는 모양만 보고, 지금 있는 규칙인지는 쓰는 곳에서 본다.
 */
export interface ClassTwistPick {/** 놀이 id */ game:string;/** 규칙 id(twists.ts) */ rule:string;/** 고른 때(ms) */ at:number;/** 다음 시간 첫 판에 이미 썼으면 true */ used?:true}
const ID=/^[a-z0-9-]{1,40}$/;
/** 저장된 값을 믿지 않고 걸러 낸다. 모양이 틀리면 null. */
export function parseClassTwist(raw:unknown):ClassTwistPick|null{
 if(!raw||typeof raw!=='object')return null;
 const {game,rule,at,used}=raw as Record<string,unknown>;
 if(typeof game!=='string'||!ID.test(game)||typeof rule!=='string'||!ID.test(rule)||typeof at!=='number'||!Number.isFinite(at)||at<0)return null;
 return {game,rule,at:Math.round(at),...(used===true?{used:true as const}:{})};
}
