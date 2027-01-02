/** 수업 화면(/hub/screen/:활동)의 시계·점수판과, 한 판으로 기록할 만큼 했는지 정하는 규칙. */
export const SCREEN_MINUTES=[1,3,5,10,15] as const;
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;

/* ── 점수판 ── */
/** 점수를 이 탭에 적어 두는 자리. */
export const SCORE_KEY='physical_class_screen_v1';
/** 어느 반의 어느 날 점수인지. 수업 밖에서 점수판만 쓸 때 반을 바꾸거나 날이 바뀌면 0부터 센다. */
export const scoreOwner=(cls:string,day:string)=>`${cls}|${day}`;
/**
 * 점수는 이 탭에만 둔다(새로고침해도 이어지고, 다른 활동을 띄우면 0부터). 다음 반 수업에 앞 반 점수가 나오지 않게
 * 수업 중이면 단계(stage)를, 수업 밖이면 반과 날짜(owner)를 본다. 이상한 값이면 0:0.
 */
export function parseScreenScores(raw:unknown,type:string,stage=0,owner?:string):[number,number]{
 if(!rec(raw)||raw.type!==type||(raw.stage??0)!==stage||(!stage&&raw.owner!==owner)||!Array.isArray(raw.scores)||raw.scores.length!==2)return [0,0];
 const [a,b]=raw.scores;
 return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<1000&&b<1000?[a,b]:[0,0];
}
/** '더보기'에서 점수판을 열어 두었는지. 열고 닫은 적이 없으면 매기던 점수가 있을 때만 연다(새로고침에 점수가 숨지 않게). */
export const boardOpened=(raw:unknown,type:string,stage=0,owner?:string):boolean=>rec(raw)&&raw.type===type&&(typeof raw.open==='boolean'?raw.open:parseScreenScores(raw,type,stage,owner).some(Boolean));
/** 점수판을 바로 보여 줄 활동 하나. 점수판은 활동마다 '수업 화면'에 붙어 있어, 아무것도 고르지 않아도 뜨는 화면이 따로 없다. */
export const SCOREBOARD_SAMPLE={id:'target',name:'콩주머니 표적 던지기'} as const;
/** '점수판 · 시간 재기' 바로가기 주소. score=1이면 어떤 활동이든 점수판을 처음부터 편다. */
export const SCOREBOARD_PATH=`/hub/screen/${SCOREBOARD_SAMPLE.id}?returnTo=%2Fhub&score=1`;
/** 점수판을 처음부터 보여 줄 주소인지. 즐겨찾기에 남은 예전 바로가기(score가 없는 같은 활동)도 점수판을 보러 온 것이다. */
export const asksForBoard=(id:string,score:string|null,back:string):boolean=>score==='1'||(id===SCOREBOARD_SAMPLE.id&&back==='/hub');

/* ── 시계 한 판 ── */
/** 수업 중 시계를 이 탭에 적어 두는 자리. */
export const CLOCK_KEY='physical_class_clock_v1';
/**
 * 시계 한 판. 처음부터 끝까지 이 값 하나로 그린다.
 * left는 멈춰 있을 때 남은 초이고, 가는 동안에는 끝나는 시각(endAt)만 본다(화면이 잠들었다 깨도 맞게).
 * startedAt·play는 이 판을 처음 시작한 때와 판 번호다. 멈췄다 이어 해도 그대로여서 한 판을 두 번 기록하지 않는다.
 */
export interface ScreenClock {/** 이 단계에서 화면을 처음 연 때 */openedAt:number;total:number;left:number;endAt?:number;startedAt?:number;play?:string}
export type ClockState='fresh'|'running'|'paused'|'over';
export const newClock=(now:number,minutes=3):ScreenClock=>({openedAt:now,total:minutes*60,left:minutes*60});
export const clockLeft=(c:ScreenClock,now:number):number=>c.endAt===undefined?c.left:Math.min(c.total,Math.max(0,(c.endAt-now)/1000));
export const clockState=(c:ScreenClock):ClockState=>c.endAt!==undefined?'running':c.startedAt===undefined?'fresh':c.left>0?'paused':'over';
/** 처음 상태로. 시간을 새로 고르면 그 시간으로 한다. */
export const resetClock=(c:ScreenClock,minutes=c.total/60):ScreenClock=>newClock(c.openedAt,minutes);
export const startClock=(c:ScreenClock,now:number,play:string):ScreenClock=>({...c,endAt:now+c.left*1000,startedAt:c.startedAt??now,play:c.play??play});
export const pauseClock=(c:ScreenClock,now:number):ScreenClock=>({...c,left:clockLeft(c,now),endAt:undefined});
export const finishClock=(c:ScreenClock):ScreenClock=>({...c,left:0,endAt:undefined});
/** 새로고침하거나 다른 화면에 다녀와도 이어 갈 시계. 같은 활동, 같은 단계(stage: 단계를 시작한 시각)의 것만 쓴다. 다음 반 수업에 앞 반 시계가 나오지 않게. */
export function parseScreenClock(raw:unknown,id:string,stage:number):ScreenClock|undefined{
 if(!rec(raw)||raw.id!==id||raw.stage!==stage||!num(raw.openedAt)||!num(raw.total)||!num(raw.left)||raw.total<=0||raw.left>raw.total)return undefined;
 const {openedAt,total,left}=raw,begun=num(raw.startedAt)&&typeof raw.play==='string'&&!!raw.play;
 return {openedAt,total,left:begun?left:total,...(begun?{startedAt:raw.startedAt as number,play:raw.play as string,...(num(raw.endAt)?{endAt:raw.endAt}:{})}:{})};
}

/**
 * 화면을 다시 열었을 때 이어 갈 시계. 나가 있던 동안(leftAt: 화면을 나간 때)은 이 화면을 띄워 둔 시간으로 세지 않는다.
 * 1초 열어 보고 나갔다가 한참 뒤 다시 열어도 한 판을 한 것이 되지 않게 한다.
 */
export function reopenClock(raw:unknown,id:string,stage:number,now:number):ScreenClock|undefined{
 const c=parseScreenClock(raw,id,stage);
 return c&&{...c,openedAt:c.openedAt+Math.max(0,now-leftAt(raw,now))};
}
const leftAt=(raw:unknown,now:number)=>rec(raw)&&num(raw.leftAt)?raw.leftAt:now;
/**
 * 시계를 켜 둔 채 다른 화면으로 나가 있는 판: 끝난 때(시간이 다 됐으면 그때, 아니면 지금)와 판 번호.
 * 그 화면으로 돌아가지 않고 넘어가도 한 판이 빠지지 않게 한다. 기록할 만큼 하지 않았으면 undefined.
 * 시계를 쓰지 않은 선생님의 판은 화면을 나간 때로 남고 판 번호가 없다. played·scored: worthRecording과 같다.
 */
export function leftRound(raw:unknown,id:string,stage:number,now:number,played:boolean,scored=false):{at:number;play?:string}|undefined{
 const c=parseScreenClock(raw,id,stage);
 if(!c||clockState(c)==='over')return undefined;
 const left=leftAt(raw,now);
 if(c.play&&worthRecording(c,now,true))return {at:Math.min(now,c.endAt??left),play:c.play};
 return worthRecording(c,left,played,scored)?{at:left,play:c.play}:undefined;
}

/* ── 기록 ── */
/** 시계를 쓰지 않는 선생님: 이 화면을 이만큼 띄워 두었으면 한 판을 한 것으로 본다. 규칙을 설명하고 준비물을 나누는 시간(몇 분)은 세지 않게 길게 잡는다. */
export const RECORD_OPEN_MS=10*60000;
/** 시계를 쓰는 선생님: 시계가 이만큼 갔으면 한 판을 한 것으로 본다. 멈춰 둔 동안은 세지 않는다. */
export const RECORD_CLOCK_MS=30000;
/**
 * 판을 끝내지 않고 '다음 ▶'으로 넘어갈 때 한 판으로 기록할지. 열자마자 넘긴 본게임이 '했어요'로 남지 않게 한다.
 * played: 이번 단계에서 이 활동을 이미 기록했는지. 시계를 안 쓴 채 띄워 둔 시간은 한 번도 기록하지 않았을 때만 본다(끝낸 판을 또 세지 않게).
 * scored: 점수판에 점수가 있는지. 점수를 매겼으면 시계 없이 한 것이므로 오래 띄워 두지 않았어도 센다(잘못 누른 한 번은 세지 않게 잠깐은 지나야 한다).
 */
export const worthRecording=(c:ScreenClock,now:number,played:boolean,scored=false):boolean=>clockState(c)!=='over'&&((c.total-clockLeft(c,now))*1000>=RECORD_CLOCK_MS||(!played&&now-c.openedAt>=(scored?RECORD_CLOCK_MS:RECORD_OPEN_MS)));

/* ── 화면 배치 ── */
/** 휴대폰처럼 좁거나(세로) 아주 낮은(가로) 화면. ClassScreenPage.css의 화면 나눔과 같은 값이어야 한다. */
export const NARROW_SCREEN='(max-width:900px),(max-height:500px)';
export type ScreenPart='side'|'rules';
/** 수업 화면에 놓는 차례. 좁은 화면은 지금 누를 것(시계와 시작)부터, 넓은 화면은 왼쪽의 규칙부터. */
export const screenOrder=(narrow:boolean):readonly ScreenPart[]=>narrow?['side','rules']:['rules','side'];
/**
 * '반 전체로 하기'를 첫 화면에 둘 말과 '더보기'에 둘 말로 나눈다. 첫 문장(몇 명이 어떻게 서는지)이면 시작할 수 있고,
 * 다음 판·모자란 인원 이야기는 그때 찾아본다. 라켓을 쓸 때의 약속은 안전이라 첫 화면에 남긴다.
 */
export function splitHow(how:string):{first:string;later:string}{
 const lines=(how.match(/[^.!?]+[.!?]*/g)??[]).map(x=>x.trim()).filter(Boolean),first=lines.filter((x,i)=>i===0||x.includes('라켓'));
 return {first:first.join(' '),later:lines.filter(x=>!first.includes(x)).join(' ')};
}
