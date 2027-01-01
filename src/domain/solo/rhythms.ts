import {pick} from './battles.js';
import type {DropMove} from './types.js';
/** 쿵(발)·짝(손뼉)·쉼. */
export type Beat='stomp'|'clap'|'rest';
export const BEAT_TEXT:Readonly<Record<Beat,{emoji:string;label:string}>>={stomp:{emoji:'🦶',label:'쿵'},clap:{emoji:'👏',label:'짝'},rest:{emoji:'🤫',label:'쉿'}};
/** 메아리: 네 박자씩 여섯 번. 뒤로 갈수록 쉼이 섞이고 조금 빨라진다. */
export const ECHO_ROUNDS=6;
export function echoPatterns(random:()=>number=Math.random):Beat[][]{
 const out:Beat[][]=[];
 while(out.length<ECHO_ROUNDS){
  const level=out.length;
  const beats=Array.from({length:4},(_,i):Beat=>level>=2&&i>0&&random()<.3?'rest':pick(['stomp','clap'] as const,random));
  const rests=beats.filter(b=>b==='rest').length,kinds=new Set(beats.filter(b=>b!=='rest')).size;
  if(kinds<2||rests>1||(level>=4&&!rests)||out.some(p=>p.join()===beats.join()))continue;
  out.push(beats);
 }
 return out;
}
/** 한 박의 길이(ms). */
export const echoBeatMs=(round:number)=>round<2?720:round<4?660:600;

/* ── 사라지는 박자 ── */
export interface KeepRound {/** 한 박(ms). */ms:number;/** 들려주는 박. */lead:number;/** 소리가 사라지는 박. */gap:number;/** 다시 들리는 박. */back:number}
export function keepRounds(random:()=>number=Math.random):KeepRound[]{
 const speeds=[[680,620],[600,540],[680,620],[560,520]];
 return speeds.map((s,i)=>({ms:pick(s,random),lead:8,gap:i<2?4:8,back:4}));
}

/* ── 느려지는 음악 ── */
export type Tempo='normal'|'slow'|'slowest';
/** 음 하나의 길이(ms)와 물방울 동작의 느린 정도. */
export const TEMPO:Readonly<Record<Tempo,{ms:number;pace:number;cue:string}>>={normal:{ms:290,pace:1,cue:'음악에 맞춰요'},slow:{ms:500,pace:2,cue:'느리게~'},slowest:{ms:860,pace:4,cue:'아주아주 느리게…'}};
export interface SlowRound {tempos:readonly Tempo[];notes:readonly number[]}
/** 우리가 지은 짧은 가락(MIDI 번호). */
const TUNES:readonly (readonly number[])[]=[[72,76,79,76,81,79,76,74],[79,76,72,74,76,79,84,79],[72,74,76,79,76,74,72,67],[76,79,81,84,81,79,76,72],[67,72,76,72,74,79,76,74]];
const SLOWS:readonly (readonly Tempo[])[]=[['slowest','normal','slowest'],['normal','slowest','slow'],['slow','normal','slowest']];
export const SLOW_ROUNDS=4;
export function slowRounds(random:()=>number=Math.random):SlowRound[]{
 const tunes=[...TUNES].map(t=>({t,at:random()})).sort((a,b)=>a.at-b.at).map(x=>x.t);
 return Array.from({length:SLOW_ROUNDS},(_,i)=>({tempos:i<2?['normal','slow','slowest']:pick(SLOWS,random),notes:tunes[i]}));
}

/* ── 내 몸 악기 ── */
export type BodySound='belly'|'knee'|'clap'|'stomp';
export const BODY_SOUNDS:readonly {id:BodySound;label:string;word:string;move:DropMove}[]=[
 {id:'belly',label:'배 통',word:'통',move:'belly'},{id:'knee',label:'무릎 탁',word:'탁',move:'pat'},{id:'clap',label:'손뼉 짝',word:'짝',move:'clap'},{id:'stomp',label:'발 쿵',word:'쿵',move:'stomp'},
];
export const bodySound=(id:BodySound)=>BODY_SOUNDS.find(b=>b.id===id)!;
