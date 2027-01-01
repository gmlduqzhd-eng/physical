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
const CODE_MOVES:readonly {move:DropMove;label:string}[]=[
 {move:'clap',label:'손뼉'},{move:'oneLeg',label:'한 발 서기'},{move:'cheer',label:'만세'},{move:'star',label:'별'},{move:'small',label:'웅크리기'},{move:'robot',label:'로봇'},{move:'stomp',label:'발 구르기'},{move:'wave',label:'손 흔들기'},
];
export interface CodeKey {move:DropMove;label:string;digit:number}
/** slots: 한 칸에 보여 줄 동작들. 둘이면 더한 수가 비밀번호다. */
export interface CodeLock {keys:readonly CodeKey[];slots:readonly (readonly CodeKey[])[];answer:string}
const shuffle=<T,>(list:readonly T[],random:Random)=>list.map(v=>({v,at:random()})).sort((a,b)=>a.at-b.at).map(x=>x.v);
export const slotDigit=(slot:readonly CodeKey[])=>slot.reduce((n,k)=>n+k.digit,0);
export function codeLocks(random:Random=Math.random):CodeLock[]{
 const digits=shuffle([1,2,3,4,5,6],random),keys=shuffle(CODE_MOVES,random).slice(0,3).map((m,i):CodeKey=>({...m,digit:digits[i]}));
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
