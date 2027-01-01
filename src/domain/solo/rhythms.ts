import {pick} from './battles.js';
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
