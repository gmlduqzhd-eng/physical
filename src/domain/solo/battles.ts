import type {DropMove} from './types.js';

type Random=()=>number;
export const pick=<T,>(list:readonly T[],random:Random):T=>list[Math.min(list.length-1,Math.floor(random()*list.length))];
const between=(from:number,to:number,random:Random)=>Math.round(from+(to-from)*random());

/* ── 온몸 가위바위보 ── */
export type Hand='rock'|'scissors'|'paper';
export const HANDS:readonly {id:Hand;emoji:string;label:string;move:DropMove}[]=[
 {id:'rock',emoji:'✊',label:'바위',move:'small'},{id:'scissors',emoji:'✌️',label:'가위',move:'scissors'},{id:'paper',emoji:'🖐️',label:'보',move:'star'},
];
export const handOf=(id:Hand)=>HANDS.find(h=>h.id===id)!;
const BEATS:Record<Hand,Hand>={rock:'scissors',scissors:'paper',paper:'rock'};
export type Duel='win'|'lose'|'draw';
export const duel=(me:Hand,drop:Hand):Duel=>me===drop?'draw':BEATS[me]===drop?'win':'lose';
export const RPS_ROUNDS=5;

/* ── 보고 피하기: 속임수 대장 · 날아오는 공 ── */
export type Dir='left'|'right'|'down'|'center';
/** 화면에서 본 방향. 학생도 화면을 마주 보고 같은 쪽으로 움직인다. */
export const DIR_TEXT:Record<Dir,{arrow:string;label:string}>={left:{arrow:'⬅️',label:'이쪽으로'},right:{arrow:'➡️',label:'이쪽으로'},down:{arrow:'⬇️',label:'숙여요'},center:{arrow:'⏺️',label:'가운데'}};
export interface ReactCue {/** 미리 보이는 낌새. */ready:{move:DropMove;ms:number};/** 진짜로 일어나는 일. lane은 공이 오는 길. */go:{move:DropMove;ms:number;lane?:Dir};/** 피할 쪽. 조금 늦게 보여 준다. */answer:Dir}
export interface ReactSet {/** 공이 올 때 외치는 말과 공 그림. */shout?:string;ball?:string;cues:ReactCue[];/** 끝나고 묻는 말. */ask:string;/** 좋은 쪽부터 네 가지. */options:readonly {label:string;headline:string}[];metric:string}
const FEINTS=8,BALLS=10;
/** 같은 쪽이 세 번 이어지지 않게 고른다. */
function sides<T>(n:number,list:readonly T[],random:Random):T[]{
 const out:T[]=[];
 while(out.length<n){const next=pick(list,random);if(out.length>1&&out.at(-1)===next&&out.at(-2)===next)continue;out.push(next);}
 return out;
}
export function feintSet(random:Random=Math.random):ReactSet{
 const real=sides(FEINTS,['left','right'] as const,random);
 return {metric:'속은 횟수',ask:'몇 번 속았나요?',cues:real.map((side,i)=>{
  // 처음 한 번은 속이지 않고, 그 뒤로는 세 번에 두 번쯤 속인다.
  const fake=i>0&&random()<.65,lean=fake?(side==='left'?'right':'left'):side;
  return {ready:{move:lean==='left'?'leanLeft':'leanRight',ms:between(1200,2000,random)},go:{move:side==='left'?'stepLeft':'stepRight',ms:i<4?2100:1600},answer:side==='left'?'right':'left'};
 }),options:[
  {label:'한 번도 안 속았어요',headline:'속임수를 모두 알아챘어요!'},{label:'1~2번',headline:'거의 안 속았어요!'},
  {label:'3~4번',headline:'반쯤 알아챘어요!'},{label:'더 많이',headline:'물방울이 정말 감쪽같았네요!'}]};
}
export function dodgeSet(random:Random=Math.random):ReactSet{
 return {metric:'맞은 횟수',ask:'공에 몇 번 맞았나요?',cues:sides(BALLS,['left','right','down'] as const,random).map((lane,i)=>({
  ready:{move:'throwDown',ms:between(600,1200,random)},go:{move:'throwDown',ms:i<5?2000:1600,lane},answer:lane==='left'?'right':lane==='right'?'left':'down'})),options:[
  {label:'한 번도 안 맞았어요',headline:'공을 모두 피했어요!'},{label:'1~2번',headline:'거의 다 피했어요!'},
  {label:'3~4번',headline:'반 넘게 피했어요!'},{label:'더 많이',headline:'공이 정말 빨랐지요!'}]};
}

/* ── 골키퍼 한판 ── */
const KICKS=8;
const AIM:Record<'left'|'right'|'center',{aim:DropMove;kick:DropMove}>={left:{aim:'aimLeft',kick:'kickLeft'},right:{aim:'aimRight',kick:'kickRight'},center:{aim:'aimFront',kick:'kickSoft'}};
/** 차기 전 발끝이 공이 갈 쪽을 가리킨다. 뒤로 갈수록 발끝을 짧게 보여 준다. 막을 쪽은 공이 오는 쪽과 같다. */
export function keeperSet(random:Random=Math.random):ReactSet{
 return {metric:'막은 공',ask:'공을 몇 번 막았나요?',shout:'막아요!',ball:'⚽',cues:sides(KICKS,['left','right','center'] as const,random).map((lane,i)=>({
  ready:{move:AIM[lane].aim,ms:i<3?between(1700,2100,random):between(950,1500,random)},go:{move:AIM[lane].kick,ms:i<3?1300:1000,lane},answer:lane})),options:[
  {label:'여덟 번 모두',headline:'골문을 모두 지켰어요!'},{label:'5~7번',headline:'든든한 골키퍼였어요!'},
  {label:'3~4번',headline:'발끝이 조금씩 보였지요!'},{label:'0~2번',headline:'물방울의 슛이 정말 빨랐어요!'}]};
}

/* ── 물방울의 실수 찾기 ── */
export const MISTAKE_ROUNDS=3;
/** 고른 세 동작 가운데 하나를, 고르지 않은 동작으로 바꿔 놓는다. */
export function mistake(picked:readonly DropMove[],all:readonly DropMove[],random:Random=Math.random):{at:number;shown:DropMove[]}{
 const at=Math.min(picked.length-1,Math.floor(random()*picked.length)),wrong=pick(all.filter(m=>!picked.includes(m)),random);
 return {at,shown:picked.map((m,i)=>i===at?wrong:m)};
}
