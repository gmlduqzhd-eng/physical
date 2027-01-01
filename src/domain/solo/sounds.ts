import type {DropMove} from './types.js';

/** 소리 탐험가가 듣는 소리. 녹음이 아니라 기기가 그때그때 만든다(application/soundEffects의 sfxScape). */
export type ScapeId='rain'|'snow'|'sea'|'wind'|'thunder'|'horse'|'clock'|'drip';
export interface Scape {id:ScapeId;label:string;emoji:string;/** 알려 줄 때의 말. */say:string;/** 화면의 한 줄. */cue:string;move:DropMove}
export const SCAPES:readonly Scape[]=[
 {id:'rain',label:'빗소리',emoji:'🌧️',say:'빗소리였어! 우산을 쓰고 걸어 보자.',cue:'우산을 쓰고 걸어요',move:'umbrella'},
 {id:'snow',label:'눈 밟는 소리',emoji:'⛄',say:'눈 밟는 소리였어! 큰 걸음으로 눈을 밟아 보자.',cue:'뽀드득, 눈을 밟아요',move:'bigStep'},
 {id:'sea',label:'파도 소리',emoji:'🌊',say:'파도 소리였어! 바다에서 헤엄쳐 보자.',cue:'파도에서 헤엄쳐요',move:'swim'},
 {id:'wind',label:'바람 소리',emoji:'🍃',say:'바람 소리였어! 나무처럼 흔들려 보자.',cue:'나무처럼 흔들려요',move:'sway'},
 {id:'thunder',label:'천둥소리',emoji:'⛈️',say:'천둥소리였어! 작게 웅크려 숨어 보자.',cue:'작게 웅크려요',move:'small'},
 {id:'horse',label:'말발굽 소리',emoji:'🐎',say:'말발굽 소리였어! 말처럼 다그닥다그닥 걸어 보자.',cue:'말처럼 다그닥다그닥',move:'march'},
 {id:'clock',label:'시계 소리',emoji:'🕰️',say:'시계 소리였어! 로봇처럼 똑딱똑딱 움직여 보자.',cue:'똑딱똑딱 움직여요',move:'robot'},
 {id:'drip',label:'물 떨어지는 소리',emoji:'💧',say:'물 떨어지는 소리였어! 까치발로 피해 보자.',cue:'까치발로 피해요',move:'tiptoe'},
];
export const SCAPE_ROUNDS=5;
export const scapeRounds=(random:()=>number=Math.random):Scape[]=>SCAPES.map(s=>({s,at:random()})).sort((a,b)=>a.at-b.at).slice(0,SCAPE_ROUNDS).map(x=>x.s);
