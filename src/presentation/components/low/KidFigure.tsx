import type {LowMove,LowPlayDef,LowStep} from '../../../domain/lowPlays';
import type {P} from '../fun/stickFigureJoints';
import {KID_MOVES,kidFrames,seatedMove,type KidFrame,type KidMove,type KidPose} from './kidPoses';
import './KidFigure.css';

type Prop=NonNullable<LowPlayDef['prop']>;
const pts=(...list:P[])=>list.map(([x,y])=>`${x},${y}`).join(' ');
const shoulders=(k:KidPose):[P,P]=>[[k.head[0]-10,k.head[1]+20],[k.head[0]+10,k.head[1]+20]];
const EASE='0.4 0 0.6 1';
const total=(frames:readonly KidFrame[])=>frames.reduce((n,f)=>n+f.seconds,0);
const keyTimes=(frames:readonly KidFrame[])=>{const all=total(frames);let at=0;return frames.map((f,i)=>{at+=f.seconds;return i===frames.length-1?'1':String(Math.round(at/all*1e4)/1e4);}).join(';');};

/** 자세들을 부드럽게 지나가는 값 하나(SVG 자체 애니메이션). 움직임 줄이기 설정이면 그리지 않는다. */
const Tween=({attr,frames,at,moving}:{attr:string;frames:readonly KidFrame[];at:(k:KidPose)=>string|number;moving:boolean})=>{
 if(!moving)return null;
 const values=frames.map(f=>at(f.pose));
 if(values.every(v=>v===values[0]))return null;
 return <animate attributeName={attr} values={values.join(';')} dur={`${Math.round(total(frames)*100)/100}s`} repeatCount="indefinite" calcMode="spline" keyTimes={keyTimes(frames)} keySplines={frames.slice(1).map(()=>EASE).join(';')}/>;
};

function Kid({frames,moving,prop,basket,tool,round,seated,face}:{/** 지나가는 자세들. 첫 자세가 멈춰 있을 때의 모습이다. */frames:readonly KidFrame[];moving:boolean;prop?:Prop;/** 바구니가 놓인 자리. */basket?:P;tool?:KidMove['tool'];round?:boolean;seated:boolean;face?:'oh'}){
 const a=frames[0].pose;
 const move=(attr:string,at:(k:KidPose)=>string|number)=><Tween attr={attr} frames={frames} at={at} moving={moving}/>;
 const limb=(key:string,cls:string,at:(k:KidPose)=>P[])=>{const f=(k:KidPose)=>pts(...at(k));return <polyline key={key} className={cls} points={f(a)}>{move('points',f)}</polyline>;};
 const dot=(key:string,cls:string,at:(k:KidPose)=>P,r:number)=><circle key={key} className={cls} cx={at(a)[0]} cy={at(a)[1]} r={r}>{move('cx',k=>at(k)[0])}{move('cy',k=>at(k)[1])}</circle>;
 const [aL,aR]=shoulders(a);
 const off=(k:KidPose,x:number,y:number):P=>[k.head[0]+x,k.head[1]+y];
 const hipL=(k:KidPose):P=>[k.hip[0]-5,k.hip[1]],hipR=(k:KidPose):P=>[k.hip[0]+5,k.hip[1]];
 const smile=(k:KidPose)=>pts(off(k,-4.5,5),off(k,-2,7.2),off(k,2,7.2),off(k,4.5,5));
 const tail=(k:KidPose)=>k===a?`M${k.hip[0]+7} ${k.hip[1]-4} q22 8 14 34`:`M${k.hip[0]+7} ${k.hip[1]-4} q30 2 26 30`;
 const held=(k:KidPose):P=>k.prop??a.prop??[50,60];
 return <>
  {seated&&<path className="kf-chair" d="M30 90 H70 M34 90 V114 M66 90 V114"/>}
  {tool==='tail'&&<path className="kf-tail" d={tail(a)}>{move('d',tail)}</path>}
  {tool==='rail'&&<path className="kf-pole" d="M76 61 H112 M96 61 V113"/>}
  {tool==='rope'&&<path className="kf-pole" d={`M-20 ${seated?66:56} H48`}/>}
  {tool==='tap'&&<><path className="kf-pole" d={seated?'M110 60 V48 H84 V54':'M88 50 V38 H62 V44'}/><path className="kf-water" d={seated?'M84 58 V96':'M62 48 V92'}/></>}
  {limb('ll','kf-leg',k=>[hipL(k),k.lKnee,k.lFoot])}
  {limb('rl','kf-leg',k=>[hipR(k),k.rKnee,k.rFoot])}
  {dot('lf','kf-shoe',k=>k.lFoot,6)}{dot('rf','kf-shoe',k=>k.rFoot,6)}
  {limb('body','kf-body',k=>[off(k,0,24),k.hip])}
  {round?<path className="kf-arm" d={`M${aL[0]} ${aL[1]} C${a.head[0]-46} ${a.head[1]+8} ${a.head[0]-34} ${a.lHand[1]} ${a.lHand[0]} ${a.lHand[1]} M${aR[0]} ${aR[1]} C${a.head[0]+46} ${a.head[1]+8} ${a.head[0]+34} ${a.rHand[1]} ${a.rHand[0]} ${a.rHand[1]}`}/>
   :<>{limb('la','kf-arm',k=>[shoulders(k)[0],k.lElbow,k.lHand])}
  {limb('ra','kf-arm',k=>[shoulders(k)[1],k.rElbow,k.rHand])}</>}
  {dot('hair','kf-hair',k=>off(k,0,-2.5),15)}
  {dot('face','kf-face',k=>off(k,0,1.5),12.5)}
  {dot('e1','kf-ink',k=>off(k,-4.5,0),1.7)}{dot('e2','kf-ink',k=>off(k,4.5,0),1.7)}
  {dot('c1','kf-cheek',k=>off(k,-8,5),2.2)}{dot('c2','kf-cheek',k=>off(k,8,5),2.2)}
  {face==='oh'?<>{dot('oh','kf-oh',k=>off(k,0,6.8),2.7)}{limb('b1','kf-smile',k=>[off(k,-7.4,-5.4),off(k,-5,-6.8),off(k,-2.4,-5.8)])}{limb('b2','kf-smile',k=>[off(k,2.4,-5.8),off(k,5,-6.8),off(k,7.4,-5.4)])}</>
   :<polyline className="kf-smile" points={smile(a)}>{move('points',smile)}</polyline>}
  {dot('lh','kf-hand',k=>k.lHand,5)}{dot('rh','kf-hand',k=>k.rHand,5)}
  {tool==='brush'&&limb('brush','kf-brush',k=>[[k.rHand[0]+5,k.rHand[1]-2],[k.rHand[0]-15,k.rHand[1]]])}
  {tool==='umbrella'&&<g className="kf-umbrella"><path className="kf-pole" d={`M${a.rHand[0]} ${a.rHand[1]+8} V-18`}/><path className="kf-canopy" d={`M${a.rHand[0]-38} -8 Q${a.rHand[0]} -52 ${a.rHand[0]+38} -8 Z`}/></g>}
  {prop&&a.prop&&(prop==='bag'
   ?<rect className="kf-bag" x={held(a)[0]-8} y={held(a)[1]-5.5} width={16} height={11} rx={4}>{move('x',k=>held(k)[0]-8)}{move('y',k=>held(k)[1]-5.5)}</rect>
   :dot('prop',prop==='balloon'?'kf-balloon':'kf-ball',held,prop==='balloon'?13:10))}
  {basket&&<path className="kf-basket" d={`M${basket[0]-17} 88 H${basket[0]+17} L${basket[0]+12} 114 H${basket[0]-12} Z`}/>}
 </>;
}

/**
 * 1~2학년 놀이의 그림 어린이. 동작의 자세를 천천히 지나가며 보여 준다.
 * count(세어서 하는 동작)면 정한 횟수만큼만 하고 잠깐 쉰 뒤 다시 보여 준다.
 * still(움직임 줄이기)이면 두 자세를 나란히 두고 화살표로 잇는다. 세는 동작은 횟수(×2)를 함께 적는다.
 */
export function KidFigure({move,count,prop,still=false,seated=false,pose=false,hold=false,face,title}:{move:LowMove;count?:LowStep['count'];prop?:Prop;still?:boolean;/** 카드 그림처럼 자세 하나만 가만히 보여 준다. */pose?:boolean;/** '얼음!': 끝 자세로 멈춰 있는 모습만 보여 준다. */hold?:boolean;seated?:boolean;/** '어?' 하고 놀란 얼굴(입을 동그랗게, 눈썹을 올린다). 없으면 웃는 얼굴. */face?:'oh';title:string}){
 const m=seated?seatedMove(KID_MOVES[move]):KID_MOVES[move];
 const shared={prop,basket:m.basket?(m.b.prop??[84,84] as P):undefined,tool:m.tool,round:m.round,seated,face};
 const two=still&&!m.still&&!pose&&!hold,one=(k:KidPose):KidFrame[]=>[{pose:k,seconds:0}];
 // 움직임 줄이기: 세는 동작이 둘이면 두 동작을 하나씩, 아니면 처음과 끝 자세를 보여 준다.
 const second=count?.[1]&&(seated?seatedMove(KID_MOVES[count[1][0]]):KID_MOVES[count[1][0]]);
 const left=two&&second?m.b:m.a,right=second?second.b:m.b,moving=!still&&!m.still&&!pose&&!hold;
 const frames=moving?kidFrames(move,seated,count):one(hold?m.b:left);
 return <svg className="kid-figure" data-kid-move={move} data-kid-count={count?.map(c=>c[1]).join('+')} data-still={still||undefined} data-kid-face={face} viewBox={two?'-20 -56 290 176':'-22 -56 144 176'} role="img" aria-label={title} preserveAspectRatio="xMidYMax meet">
  <ellipse className="kf-ground" cx={50} cy={115} rx={62} ry={5}/>
  <Kid frames={frames} moving={moving} {...shared}/>
  {m.partner&&!two&&!seated&&<g transform="translate(126 0) scale(-1 1)"><Kid frames={frames} moving={moving} {...shared}/></g>}
  {two&&<>{second?<path className="kf-arrow" d="M129 50 V70 M119 60 H139"/>:<path className="kf-arrow" d="M120 60 H138 M130 50 L140 60 L130 70"/>}<ellipse className="kf-ground" cx={205} cy={115} rx={60} ry={5}/><g transform="translate(155 0)"><Kid frames={one(right)} moving={false} {...shared}/></g></>}
  {two&&count&&<>{<text className="kf-times" x={second?-14:252} y={-30} textAnchor={second?'start':'end'}>×{count[0][1]}</text>}{second&&<text className="kf-times" x={262} y={-30} textAnchor="end">×{count[1][1]}</text>}</>}
 </svg>;
}
