/** 수업 화면(/hub/screen/:활동)의 시간 고르기와 점수 읽기. */
export const SCREEN_MINUTES=[1,3,5,10,15] as const;
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** 점수는 이 탭에만 둔다(새로고침해도 이어지고, 다른 활동을 띄우면 0부터). 이상한 값이면 0:0. */
export function parseScreenScores(raw:unknown,type:string):[number,number]{
 if(!rec(raw)||raw.type!==type||!Array.isArray(raw.scores)||raw.scores.length!==2)return [0,0];
 const [a,b]=raw.scores;
 return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<1000&&b<1000?[a,b]:[0,0];
}

/** 휴대폰처럼 좁거나(세로) 아주 낮은(가로) 화면. ClassScreenPage.css의 화면 나눔과 같은 값이어야 한다. */
export const NARROW_SCREEN='(max-width:900px),(max-height:500px)';
export type ScreenPart='side'|'round'|'rules'|'actions';
/** 수업 화면에 놓는 차례. 좁은 화면은 지금 누를 것부터: 시간·점수 → 한 판 기록 → 규칙 → 인쇄 같은 다른 단추. 넓은 화면의 다른 단추는 제목 옆에 있다. */
export const screenOrder=(narrow:boolean):readonly ScreenPart[]=>narrow?['side','round','rules','actions']:['round','rules','side'];
