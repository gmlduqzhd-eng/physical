import {MOVE_CARDS,type MoveCard} from './riddles.js';

/** 내 동작 발명: 자세·움직임·빠르기를 골라 섞고, 낱말 두 개를 골라 이름을 붙인다(글자를 쓰지 않는다). */
export type PostureId='tall'|'small'|'wide'|'tilt';
export type MotionId='hop'|'sway'|'step'|'flap';
export type SpeedId='slow'|'normal'|'quick';
export const POSTURES:readonly {id:PostureId;label:string}[]=[{id:'tall',label:'길쭉하게'},{id:'small',label:'작게'},{id:'wide',label:'활짝'},{id:'tilt',label:'기우뚱'}];
export const MOTIONS:readonly {id:MotionId;label:string}[]=[{id:'hop',label:'콩콩'},{id:'sway',label:'흔들흔들'},{id:'step',label:'성큼성큼'},{id:'flap',label:'팔랑팔랑'}];
export const SPEEDS:readonly {id:SpeedId;label:string;emoji:string;pace:number}[]=[{id:'slow',label:'느릿느릿',emoji:'🐢',pace:2.4},{id:'normal',label:'보통',emoji:'🚶',pace:1.2},{id:'quick',label:'재빨리',emoji:'🐇',pace:.75}];
export const FRONT_WORDS=['번개','구름','젤리','로켓','낙엽','팝콘','달빛','무지개','용수철','바람','고양이','보름달'] as const;
export const BACK_WORDS=['춤','걸음','인사','체조','헤엄','변신'] as const;
export interface Invention {posture:PostureId;motion:MotionId;speed:SpeedId;front:string;back:string}
export const inventionName=(v:Invention)=>`${v.front} ${v.back}`;
export const inventionHow=(v:Invention)=>[POSTURES.find(p=>p.id===v.posture)!.label,MOTIONS.find(p=>p.id===v.motion)!.label,SPEEDS.find(p=>p.id===v.speed)!.label].join(' · ');
export const paceOf=(speed:SpeedId)=>SPEEDS.find(s=>s.id===speed)!.pace;

/* 이 기기에 남길 때 쓰는 글: 발명은 'move:자세-움직임-빠르기-앞말-뒷말', 춤은 'dance:동작-동작-동작-동작'. */
export type Made={kind:'move';code:string;name:string;invention:Invention}|{kind:'dance';code:string;name:string;cards:MoveCard[]};
export const moveCode=(v:Invention)=>`move:${[v.posture,v.motion,v.speed,v.front,v.back].join('-')}`;
export const danceCode=(cards:readonly MoveCard[])=>`dance:${cards.map(c=>c.move).join('-')}`;
/** 우리가 적은 글이 아니면 null(저장된 것이 망가졌어도 화면은 열린다). */
export function readMade(code:string):Made|null{
 const [kind,rest='']=code.split(':'),parts=rest.split('-');
 if(kind==='move'&&parts.length===5){
  const [posture,motion,speed,front,back]=parts;
  const ok=POSTURES.some(p=>p.id===posture)&&MOTIONS.some(p=>p.id===motion)&&SPEEDS.some(p=>p.id===speed)&&(FRONT_WORDS as readonly string[]).includes(front)&&(BACK_WORDS as readonly string[]).includes(back);
  if(!ok)return null;
  const invention={posture,motion,speed,front,back} as Invention;return {kind,code,name:inventionName(invention),invention};
 }
 if(kind==='dance'&&parts.length===4){
  const cards=parts.map(m=>MOVE_CARDS.find(c=>c.move===m));
  return cards.every((c):c is MoveCard=>!!c)?{kind,code,name:cards.map(c=>c.label).join(' → '),cards}:null;
 }
 return null;
}
