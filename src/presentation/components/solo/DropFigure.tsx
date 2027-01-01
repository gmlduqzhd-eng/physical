import {useId} from 'react';
import type {P} from '../fun/stickFigureJoints';
import type {KidFrame,KidMove,KidPose} from '../low/kidPoses';
import type {DropLook,DropMove} from '../../../domain/solo/types';
import {bodyPath,dropBody,dropFrames,dropMove} from './dropPoses';
import './DropFigure.css';

const EASE='0.4 0 0.6 1';
const pts=(...list:P[])=>list.map(([x,y])=>`${Math.round(x*10)/10},${Math.round(y*10)/10}`).join(' ');
const PLAIN:DropLook={color:'sky',face:'smile'};

/**
 * 팔다리가 있는 물방울. 학생과 마주 보고 시범을 보이고 함께 겨룬다.
 * still(움직임 줄이기)이면 동작의 끝 자세로 가만히 있는다. pose를 주면 그 자세 하나만 그린다.
 */
export function DropFigure({move='freeze',motion,pace=1,pose,look=PLAIN,still=false,hold=false,face,title}:{move?:DropMove;/** 학생이 지은 동작(move 대신). */motion?:KidMove;/** 클수록 느리다. */pace?:number;pose?:KidPose;look?:DropLook;still?:boolean;/** 끝 자세로 멈춘 모습. */hold?:boolean;face?:DropLook['face'];/** 없으면 꾸밈 그림(읽어 주지 않는다). */title?:string}){
 const id=useId(),m=motion??dropMove(move),quiet=!!pose||still||hold||m.still;
 const frames:KidFrame[]=quiet?[{pose:pose??m.b,seconds:0}]:(motion?[motion.a,motion.b,motion.a].map((at,i)=>({pose:at,seconds:i?motion.beat:0})):dropFrames(move)).map(f=>({...f,seconds:f.seconds*pace}));
 const all=frames.reduce((n,f)=>n+f.seconds,0);
 const tween=(attr:string,at:(k:KidPose)=>string|number)=>{
  if(quiet)return null;
  const values=frames.map(f=>at(f.pose));if(values.every(v=>v===values[0]))return null;
  let t=0;const times=frames.map((f,i)=>{t+=f.seconds;return i===frames.length-1?'1':String(Math.round(t/all*1e4)/1e4);}).join(';');
  return <animate attributeName={attr} values={values.join(';')} dur={`${Math.round(all*100)/100}s`} repeatCount="indefinite" calcMode="spline" keyTimes={times} keySplines={frames.slice(1).map(()=>EASE).join(';')}/>;
 };
 const a=frames[0].pose;
 const limb=(cls:string,at:(k:KidPose)=>P[])=><polyline className={cls} points={pts(...at(a))}>{tween('points',k=>pts(...at(k)))}</polyline>;
 const dot=(cls:string,at:(k:KidPose)=>P,r:number,ry=r)=><ellipse className={cls} cx={at(a)[0]} cy={at(a)[1]} rx={r} ry={ry}>{tween('cx',k=>Math.round(at(k)[0]*10)/10)}{tween('cy',k=>Math.round(at(k)[1]*10)/10)}</ellipse>;
 const on=(dx:number,dy:number)=>(k:KidPose):P=>{const f=dropBody(k).face;return [f[0]+dx,f[1]+dy];};
 const side=(s:1|-1)=>(k:KidPose):P=>{const b=dropBody(k);return [b.cx+s*b.w*.86,b.cy-b.w*.1];};
 const leg=(s:1|-1)=>(k:KidPose):P=>{const b=dropBody(k);return [b.cx+s*9,b.bottom-5];};
 const line=(cls:string,...at:((k:KidPose)=>P)[])=>limb(cls,k=>at.map(f=>f(k)));
 const text=(emoji:string,at:(k:KidPose)=>P,size:number)=><text className="df-thing" textAnchor="middle" fontSize={size} x={at(a)[0]} y={at(a)[1]}>{emoji}{tween('x',k=>at(k)[0])}{tween('y',k=>at(k)[1])}</text>;
 const mood=face??look.face;
 return <svg className="drop-figure" data-drop-move={pose?undefined:move} data-color={look.color} viewBox="-28 -44 156 164" preserveAspectRatio="xMidYMax meet" {...(title?{role:'img','aria-label':title}:{'aria-hidden':true as const})}>
  <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop className="df-light" offset="0"/><stop className="df-deep" offset="1"/></linearGradient></defs>
  <ellipse className="df-ground" cx={50} cy={115} rx={56} ry={5}/>
  {line('df-limb',leg(-1),k=>k.lKnee,k=>k.lFoot)}{line('df-limb',leg(1),k=>k.rKnee,k=>k.rFoot)}
  {dot('df-shoe',k=>[k.lFoot[0]-2,k.lFoot[1]],8.5,5.5)}{dot('df-shoe',k=>[k.rFoot[0]+2,k.rFoot[1]],8.5,5.5)}
  <path d={bodyPath(a)} fill={`url(#${id})`}>{tween('d',bodyPath)}</path>
  {dot('df-shine',k=>{const b=dropBody(k);return [b.cx-b.w*.5,b.cy-b.w*.72];},3.6,7)}
  {mood==='sleep'||mood==='wink'?line('df-line',on(7,-1),on(10.5,-3.5),on(14,-1)):mood==='cool'?null:dot('df-ink',on(10.5,-2),3,4)}
  {mood==='sleep'?line('df-line',on(-14,-1),on(-10.5,-3.5),on(-7,-1)):mood==='cool'?null:dot('df-ink',on(-10.5,-2),3,4)}
  {mood==='cool'&&<>{dot('df-ink',on(-10,-2),7.5,6)}{dot('df-ink',on(10,-2),7.5,6)}{line('df-line',on(-5,-3),on(5,-3))}{dot('df-white',on(-12,-4),2,1.6)}{dot('df-white',on(8,-4),2,1.6)}</>}
  {dot('df-cheek',on(-17,6),3.2,2.2)}{dot('df-cheek',on(17,6),3.2,2.2)}
  {mood==='oh'?dot('df-ink',on(0,9),3.4,4.2):line('df-line',on(-5.5,7),on(-2.4,10),on(2.4,10),on(5.5,7))}
  {line('df-limb',side(-1),k=>k.lElbow,k=>k.lHand)}{line('df-limb',side(1),k=>k.rElbow,k=>k.rHand)}
  {dot('df-hand',k=>k.lHand,7)}{dot('df-hand',k=>k.rHand,7)}
  {look.hat&&text(look.hat,k=>{const b=dropBody(k);return [b.tip[0],b.tip[1]+14];},30)}
  {look.item&&text(look.item,k=>[k.rHand[0]+4,k.rHand[1]+8],26)}
 </svg>;
}
