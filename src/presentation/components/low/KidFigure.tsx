import type {LowMove,LowPlayDef} from '../../../domain/lowPlays';
import type {P} from '../fun/stickFigureJoints';
import {KID_MOVES,seatedPose,type KidMove,type KidPose} from './kidPoses';
import './KidFigure.css';

type Prop=NonNullable<LowPlayDef['prop']>;
const pts=(...list:P[])=>list.map(([x,y])=>`${x},${y}`).join(' ');
const shoulders=(k:KidPose):[P,P]=>[[k.head[0]-10,k.head[1]+20],[k.head[0]+10,k.head[1]+20]];
const EASE='0.4 0 0.6 1;0.4 0 0.6 1';

/** 두 자세를 부드럽게 오가는 값 하나(SVG 자체 애니메이션). 움직임 줄이기 설정이면 그리지 않는다. */
const Tween=({attr,a,b,beat,moving}:{attr:string;a:string|number;b:string|number;beat:number;moving:boolean})=>moving&&a!==b
 ?<animate attributeName={attr} values={`${a};${b};${a}`} dur={`${beat*2}s`} repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines={EASE}/>:null;

function Kid({a,b,beat,moving,prop,basket,tool,round,seated}:{a:KidPose;b:KidPose;beat:number;moving:boolean;prop?:Prop;basket?:boolean;tool?:KidMove['tool'];round?:boolean;seated:boolean}){
 const limb=(key:string,cls:string,pa:P[],pb:P[])=><polyline key={key} className={cls} points={pts(...pa)}><Tween attr="points" a={pts(...pa)} b={pts(...pb)} beat={beat} moving={moving}/></polyline>;
 const dot=(key:string,cls:string,pa:P,pb:P,r:number)=><circle key={key} className={cls} cx={pa[0]} cy={pa[1]} r={r}><Tween attr="cx" a={pa[0]} b={pb[0]} beat={beat} moving={moving}/><Tween attr="cy" a={pa[1]} b={pb[1]} beat={beat} moving={moving}/></circle>;
 const [aL,aR]=shoulders(a),[bL,bR]=shoulders(b);
 const off=(k:KidPose,x:number,y:number):P=>[k.head[0]+x,k.head[1]+y];
 const hipL=(k:KidPose):P=>[k.hip[0]-5,k.hip[1]],hipR=(k:KidPose):P=>[k.hip[0]+5,k.hip[1]];
 const smile=(k:KidPose)=>pts(off(k,-4.5,5),off(k,-2,7.2),off(k,2,7.2),off(k,4.5,5));
 const propA=a.prop,propB=b.prop??a.prop;
 const basketAt=basket?(b.prop??[84,84]):undefined;
 return <>
  {seated&&<path className="kf-chair" d="M30 90 H70 M34 90 V114 M66 90 V114"/>}
  {tool==='tail'&&<path className="kf-tail" d={`M${a.hip[0]+7} ${a.hip[1]-4} q22 8 14 34`}><Tween attr="d" a={`M${a.hip[0]+7} ${a.hip[1]-4} q22 8 14 34`} b={`M${b.hip[0]+7} ${b.hip[1]-4} q30 2 26 30`} beat={beat} moving={moving}/></path>}
  {tool==='rail'&&<path className="kf-pole" d="M76 61 H112 M96 61 V113"/>}
  {tool==='rope'&&<path className="kf-pole" d={`M-20 ${seated?66:56} H48`}/>}
  {limb('ll','kf-leg',[hipL(a),a.lKnee,a.lFoot],[hipL(b),b.lKnee,b.lFoot])}
  {limb('rl','kf-leg',[hipR(a),a.rKnee,a.rFoot],[hipR(b),b.rKnee,b.rFoot])}
  {dot('lf','kf-shoe',a.lFoot,b.lFoot,6)}{dot('rf','kf-shoe',a.rFoot,b.rFoot,6)}
  {limb('body','kf-body',[off(a,0,24),a.hip],[off(b,0,24),b.hip])}
  {round?<path className="kf-arm" d={`M${aL[0]} ${aL[1]} C${a.head[0]-46} ${a.head[1]+8} ${a.head[0]-34} ${a.lHand[1]} ${a.lHand[0]} ${a.lHand[1]} M${aR[0]} ${aR[1]} C${a.head[0]+46} ${a.head[1]+8} ${a.head[0]+34} ${a.rHand[1]} ${a.rHand[0]} ${a.rHand[1]}`}/>
   :<>{limb('la','kf-arm',[aL,a.lElbow,a.lHand],[bL,b.lElbow,b.lHand])}
  {limb('ra','kf-arm',[aR,a.rElbow,a.rHand],[bR,b.rElbow,b.rHand])}</>}
  {dot('hair','kf-hair',off(a,0,-2.5),off(b,0,-2.5),15)}
  {dot('face','kf-face',off(a,0,1.5),off(b,0,1.5),12.5)}
  {dot('e1','kf-ink',off(a,-4.5,0),off(b,-4.5,0),1.7)}{dot('e2','kf-ink',off(a,4.5,0),off(b,4.5,0),1.7)}
  {dot('c1','kf-cheek',off(a,-8,5),off(b,-8,5),2.2)}{dot('c2','kf-cheek',off(a,8,5),off(b,8,5),2.2)}
  <polyline className="kf-smile" points={smile(a)}><Tween attr="points" a={smile(a)} b={smile(b)} beat={beat} moving={moving}/></polyline>
  {dot('lh','kf-hand',a.lHand,b.lHand,5)}{dot('rh','kf-hand',a.rHand,b.rHand,5)}
  {tool==='brush'&&limb('brush','kf-brush',[[a.rHand[0]+5,a.rHand[1]-2],[a.rHand[0]-15,a.rHand[1]]],[[b.rHand[0]+5,b.rHand[1]-2],[b.rHand[0]-15,b.rHand[1]]])}
  {tool==='umbrella'&&<g className="kf-umbrella"><path className="kf-pole" d={`M${a.rHand[0]} ${a.rHand[1]+8} V-18`}/><path className="kf-canopy" d={`M${a.rHand[0]-38} -8 Q${a.rHand[0]} -52 ${a.rHand[0]+38} -8 Z`}/></g>}
  {prop&&propA&&propB&&(prop==='bag'
   ?<rect className="kf-bag" x={propA[0]-8} y={propA[1]-5.5} width={16} height={11} rx={4}><Tween attr="x" a={propA[0]-8} b={propB[0]-8} beat={beat} moving={moving}/><Tween attr="y" a={propA[1]-5.5} b={propB[1]-5.5} beat={beat} moving={moving}/></rect>
   :dot('prop',prop==='balloon'?'kf-balloon':'kf-ball',propA,propB,prop==='balloon'?13:10))}
  {basketAt&&<path className="kf-basket" d={`M${basketAt[0]-17} 88 H${basketAt[0]+17} L${basketAt[0]+12} 114 H${basketAt[0]-12} Z`}/>}
 </>;
}

/**
 * 1~2학년 놀이의 그림 어린이. 동작의 두 자세를 천천히 오가며 보여 준다.
 * still(움직임 줄이기)이면 두 자세를 나란히 두고 화살표로 잇는다.
 */
export function KidFigure({move,prop,still=false,seated=false,pose=false,title}:{move:LowMove;prop?:Prop;still?:boolean;/** 카드 그림처럼 자세 하나만 가만히 보여 준다. */pose?:boolean;seated?:boolean;title:string}){
 const m=KID_MOVES[move],a=seated?seatedPose(m.a):m.a,b=seated?seatedPose(m.b,m.foot):m.b;
 const shared={beat:m.beat,prop,basket:m.basket,tool:m.tool,round:m.round,seated};
 const two=still&&!m.still&&!pose;
 return <svg className="kid-figure" data-kid-move={move} data-still={still||undefined} viewBox={two?'-20 -56 290 176':'-22 -56 144 176'} role="img" aria-label={title} preserveAspectRatio="xMidYMax meet">
  <ellipse className="kf-ground" cx={50} cy={115} rx={62} ry={5}/>
  <Kid a={a} b={b} moving={!still&&!m.still&&!pose} {...shared}/>
  {m.partner&&!two&&!seated&&<g transform="translate(126 0) scale(-1 1)"><Kid a={a} b={b} moving={!still&&!pose} {...shared}/></g>}
  {two&&<><path className="kf-arrow" d="M120 60 H138 M130 50 L140 60 L130 70"/><ellipse className="kf-ground" cx={205} cy={115} rx={60} ry={5}/><g transform="translate(155 0)"><Kid a={b} b={b} moving={false} {...shared}/></g></>}
 </svg>;
}
