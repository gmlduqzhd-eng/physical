/** 수업 화면(/hub/screen/:활동)의 시간 고르기와 점수 읽기. */
export const SCREEN_MINUTES=[1,3,5,10,15] as const;
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** 점수는 이 탭에만 둔다(새로고침해도 이어지고, 다른 활동을 띄우면 0부터). 이상한 값이면 0:0. */
export function parseScreenScores(raw:unknown,type:string):[number,number]{
 if(!rec(raw)||raw.type!==type||!Array.isArray(raw.scores)||raw.scores.length!==2)return [0,0];
 const [a,b]=raw.scores;
 return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<1000&&b<1000?[a,b]:[0,0];
}
