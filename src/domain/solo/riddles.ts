import {pick} from './battles.js';
import type {DropMove} from './types.js';
type Random=()=>number;

/* ── 달라진 한 곳 ── */
export type Arm='up'|'side'|'down'|'hip';
export type Legs='stand'|'wide'|'left'|'right';
export type Lean='mid'|'left'|'right';
/** 화면에서 본 왼쪽·오른쪽. */
export interface BodyParts {left:Arm;right:Arm;legs:Legs;lean:Lean}
export type PartId=keyof BodyParts;
export const PART_LABEL:Readonly<Record<PartId,string>>={left:'화면 왼쪽 팔',right:'화면 오른쪽 팔',legs:'다리',lean:'몸통 기울기'};
const ARMS:readonly Arm[]=['up','side','down','hip'],LEGS:readonly Legs[]=['stand','wide','left','right'],LEANS:readonly Lean[]=['mid','left','right'];
const CHOICES:{[K in PartId]:readonly BodyParts[K][]}={left:ARMS,right:ARMS,legs:LEGS,lean:LEANS};
/** 한 발을 들면 몸을 기울이지 않는다(넘어지기 쉽다). */
const steady=(b:BodyParts)=>b.lean==='mid'||b.legs==='stand'||b.legs==='wide';
export interface SpotRound {before:BodyParts;after:BodyParts;changed:PartId}
export const SPOT_ROUNDS=6;
export function spotRounds(random:Random=Math.random):SpotRound[]{
 const out:SpotRound[]=[];
 while(out.length<SPOT_ROUNDS){
  const before:BodyParts={left:pick(ARMS,random),right:pick(ARMS,random),legs:pick(LEGS,random),lean:random()<.7?'mid':pick(LEANS,random)};
  // 처음 두 판은 잘 보이는 팔과 다리만 바꾼다.
  const changed=pick<PartId>(out.length<2?['left','right','legs']:['left','right','legs','lean'],random);
  const after={...before,[changed]:pick((CHOICES[changed] as readonly string[]).filter(v=>v!==before[changed]),random)} as BodyParts;
  if(steady(before)&&steady(after)&&out.at(-1)?.changed!==changed)out.push({before,after,changed});
 }
 return out;
}

/* ── 몸 비밀번호 ── */
/** 여러 놀이가 함께 쓰는 동작 카드 여덟 장. */
export interface MoveCard {move:DropMove;label:string;emoji:string}
export const MOVE_CARDS:readonly MoveCard[]=[
 {move:'clap',label:'손뼉',emoji:'👏'},{move:'oneLeg',label:'한 발 서기',emoji:'🦩'},{move:'cheer',label:'만세',emoji:'🙌'},{move:'star',label:'별',emoji:'⭐'},{move:'small',label:'웅크리기',emoji:'🥚'},{move:'robot',label:'로봇',emoji:'🤖'},{move:'stomp',label:'발 구르기',emoji:'🦶'},{move:'wave',label:'손 흔들기',emoji:'👋'},
];
export interface CodeKey {move:DropMove;label:string;digit:number}
/** slots: 한 칸에 보여 줄 동작들. 둘이면 더한 수가 비밀번호다. */
export interface CodeLock {keys:readonly CodeKey[];slots:readonly (readonly CodeKey[])[];answer:string}
export const shuffle=<T,>(list:readonly T[],random:Random)=>list.map(v=>({v,at:random()})).sort((a,b)=>a.at-b.at).map(x=>x.v);
export const slotDigit=(slot:readonly CodeKey[])=>slot.reduce((n,k)=>n+k.digit,0);
export function codeLocks(random:Random=Math.random):CodeLock[]{
 const digits=shuffle([1,2,3,4,5,6],random),keys=shuffle(MOVE_CARDS,random).slice(0,3).map(({move,label},i):CodeKey=>({move,label,digit:digits[i]}));
 const lock=(known:readonly CodeKey[],slots:readonly (readonly CodeKey[])[]):CodeLock=>({keys:known,slots,answer:slots.map(slotDigit).join('')});
 const two=shuffle(keys.slice(0,2),random);
 const pairs=keys.flatMap((a,i)=>keys.slice(i+1).map(b=>[a,b])).filter(s=>slotDigit(s)<=9);
 return [
  lock(keys.slice(0,2),two.map(k=>[k])),
  lock(keys,shuffle(keys,random).map(k=>[k])),
  // 마지막 금고: 두 동작을 이어서 하면 숫자를 더한다.
  lock(keys,[pick(pairs,random),[pick(keys,random)]]),
 ];
}
export const cardOf=(move:DropMove)=>MOVE_CARDS.find(c=>c.move===move)!;

/* ── 동작 더하기 ── */
export interface AddPart {move:DropMove;label:string;n:number}
export interface AddRound {parts:readonly AddPart[];/** '두 번씩 세 묶음'이면 묶음 수. */groups?:number;cue:string;say:string;total:number;options:readonly number[]}
const ADD_MOVES:readonly {move:DropMove;label:string}[]=[{move:'clap',label:'손뼉'},{move:'hop',label:'콩콩'},{move:'stomp',label:'발 구르기'},{move:'cheer',label:'만세'}];
const COUNT=['','한','두','세','네','다섯','여섯','일곱','여덟','아홉'];
/** 한 판의 어려움: 더하는 수의 가짓수와 합의 가장 큰 값. 0이면 묶음 문제다. */
const ADD_LEVELS:readonly (readonly [terms:number,max:number])[]=[[2,5],[2,7],[2,9],[3,9],[0,9],[3,9]];
export const ADD_ROUNDS=ADD_LEVELS.length;
export function addRounds(random:Random=Math.random):AddRound[]{
 return ADD_LEVELS.map(([terms,max]):AddRound=>{
  const moves=shuffle(ADD_MOVES,random);
  let parts:AddPart[],groups:number|undefined;
  if(!terms){const [n,g]=pick([[2,3],[2,4],[3,2],[3,3]],random);parts=[{...moves[0],n}];groups=g;}
  else do parts=moves.slice(0,terms).map(m=>({...m,n:1+Math.floor(random()*4)}));while(parts.reduce((t,p)=>t+p.n,0)>max||parts.every(p=>p.n===1));
  const total=parts.reduce((t,p)=>t+p.n,0)*(groups??1);
  const near=shuffle([total-2,total-1,total+1,total+2].filter(v=>v>0),random).slice(0,3);
  return {parts,groups,total,options:[total,...near].sort((a,b)=>a-b),
   cue:groups?`${parts[0].label} ${parts[0].n}번씩 ${groups}묶음`:parts.map(p=>`${p.label} ${p.n}번`).join(' + '),
   say:groups?`${parts[0].label} ${COUNT[parts[0].n]} 번씩 ${COUNT[groups]} 묶음!`:`${parts.map(p=>`${p.label} ${COUNT[p.n]} 번`).join(', ')}!`};
 });
}

/* ── 다음은 뭘까 ── */
export interface NextRound {/** 보여 주는 차례. */shown:readonly MoveCard[];next:MoveCard;options:readonly MoveCard[]}
/** 마지막 글자가 답이다. 뒤로 갈수록 규칙이 길다. */
const RULES:readonly (readonly string[])[]=[['ABABA','ABABAB'],['AABAAB','ABBABB'],['ABCABC','ABCABCA'],['AABBAABB','ABACABAC'],['ABAABAAAB','ABCBABCB']];
export const NEXT_ROUNDS=RULES.length;
export function nextRounds(random:Random=Math.random):NextRound[]{
 return RULES.map(list=>{
  const rule=pick(list,random),cards=shuffle(MOVE_CARDS,random).slice(0,3),at=(ch:string)=>cards['ABC'.indexOf(ch)],all=[...rule].map(at);
  return {shown:all.slice(0,-1),next:all[all.length-1],options:shuffle(cards,random)};
 });
}

/* ── 청개구리 명령 ── */
export interface FrogCall {/** 물방울이 외치는 말. */call:string;/** 해야 할 동작. */move:DropMove;cue:string;/** '진짜로'가 붙어 그대로 하는 명령. */real:boolean}
interface FrogPair {call:string;same:{move:DropMove;cue:string};flip:{move:DropMove;cue:string}}
const FROG:readonly FrogPair[]=[
 {call:'앉아!',same:{move:'duck',cue:'앉아요'},flip:{move:'stretchTall',cue:'일어서요'}},
 {call:'일어서!',same:{move:'stretchTall',cue:'일어서요'},flip:{move:'duck',cue:'앉아요'}},
 {call:'빨리 걸어!',same:{move:'march',cue:'빨리 걸어요'},flip:{move:'slowWalk',cue:'느릿느릿 걸어요'}},
 {call:'천천히 걸어!',same:{move:'slowWalk',cue:'느릿느릿 걸어요'},flip:{move:'march',cue:'빨리 걸어요'}},
 {call:'몸을 크게!',same:{move:'star',cue:'크게 벌려요'},flip:{move:'small',cue:'작게 웅크려요'}},
 {call:'몸을 작게!',same:{move:'small',cue:'작게 웅크려요'},flip:{move:'star',cue:'크게 벌려요'}},
 {call:'팔을 올려!',same:{move:'cheer',cue:'팔을 올려요'},flip:{move:'freeze',cue:'팔을 내려요'}},
 {call:'왼쪽으로 한 걸음!',same:{move:'stepLeft',cue:'⬅️ 왼쪽'},flip:{move:'stepRight',cue:'➡️ 오른쪽'}},
 {call:'오른쪽으로 한 걸음!',same:{move:'stepRight',cue:'➡️ 오른쪽'},flip:{move:'stepLeft',cue:'⬅️ 왼쪽'}},
 {call:'한 발로 서!',same:{move:'oneLeg',cue:'한 발로 서요'},flip:{move:'freeze',cue:'두 발로 서요'}},
 {call:'움직이지 마!',same:{move:'freeze',cue:'멈춰요'},flip:{move:'wiggle',cue:'마구 움직여요'}},
];
/** 앞의 여섯은 모두 거꾸로, 뒤의 여섯에는 '진짜로'가 두세 번 섞인다. */
export const FROG_HALF=6;
export function frogCalls(random:Random=Math.random):FrogCall[]{
 const one=(p:FrogPair,real:boolean):FrogCall=>({call:real?`진짜로 ${p.call}`:p.call,...(real?p.same:p.flip),real});
 const first=shuffle(FROG,random).slice(0,FROG_HALF),second=shuffle(FROG.filter(p=>p!==first[FROG_HALF-1]),random).slice(0,FROG_HALF),reals=new Set(shuffle([0,1,2,3,4,5],random).slice(0,random()<.5?2:3));
 return [...first.map(p=>one(p,false)),...second.map((p,i)=>one(p,reals.has(i)))];
}
