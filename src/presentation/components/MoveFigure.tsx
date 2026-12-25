import {POSE_JOINTS,type Joints,type P} from './fun/stickFigureJoints';
import {activityMoveFigure,moveFigures,type BodyPose,type FeetPose,type FigureMark,type FootPath,type HeelPose,type MoveFigure} from '../../domain/moveFigures';
import type {SeatAct,SeatThing} from '../../domain/deskBallQuests';
import './MoveFigure.css';

/**
 * 신호 옆 동작 그림. 막대 사람은 앞에서(그림의 오른쪽이 내 오른쪽), 발자국은 내 발을 내려다본 모습이다.
 * 색은 currentColor(신호 글자색)를 따르고, 길·화살표는 강조색(--ui-action)을 쓴다.
 */
const base=POSE_JOINTS.stand;
const J:Readonly<Record<BodyPose,Joints>>={
 stand:base,armsUp:POSE_JOINTS.armsUp,armsSide:POSE_JOINTS.armsSide,armsFront:POSE_JOINTS.armsFront,armsDown:POSE_JOINTS.armsDown,
 clap:POSE_JOINTS.clap,oneLeg:POSE_JOINTS.oneLeg,squat:POSE_JOINTS.squat,freeze:POSE_JOINTS.freeze,wave:POSE_JOINTS.wave,point:POSE_JOINTS.point,
 armsHalf:{...base,lElbow:[36,44],lHand:[24,52],rElbow:[64,44],rHand:[76,52]},
 handsChest:{...base,lElbow:[36,54],lHand:[47,46],rElbow:[64,54],rHand:[53,46]},
 kneeTap:{...base,head:[50,24],hip:[50,72],lElbow:[38,58],lHand:[41,86],rElbow:[62,58],rHand:[59,86],lKnee:[40,90],lFoot:[42,108],rKnee:[60,90],rFoot:[58,108]},
 march:{...base,lElbow:[40,50],lHand:[46,60],rElbow:[62,48],rHand:[68,60],rKnee:[64,76],rFoot:[62,96]},
 star:{...base,lElbow:[32,28],lHand:[16,16],rElbow:[68,28],rHand:[84,16],lKnee:[38,88],lFoot:[28,108],rKnee:[62,88],rFoot:[72,108]},
 narrow:{...base,lElbow:[45,52],lHand:[45,68],rElbow:[55,52],rHand:[55,68],lKnee:[48,88],lFoot:[47,108],rKnee:[52,88],rFoot:[53,108]},
 waveLeft:{...base,lElbow:[32,24],lHand:[24,8]},
 pointLeft:{...base,lElbow:[30,32],lHand:[10,24]},
 armsRight:{...base,lElbow:[62,40],lHand:[78,42],rElbow:[70,34],rHand:[90,32]},
 armsLeft:{...base,lElbow:[30,34],lHand:[10,32],rElbow:[38,40],rHand:[22,42]},
 heart:{...base,lElbow:[30,20],lHand:[48,6],rElbow:[70,20],rHand:[52,6]},
 roof:{...base,lElbow:[38,22],lHand:[49,6],rElbow:[62,22],rHand:[51,6]},
 surprise:{...base,lElbow:[34,32],lHand:[36,14],rElbow:[66,32],rHand:[64,14]},
 chick:{...base,lElbow:[30,48],lHand:[42,40],rElbow:[70,48],rHand:[58,40],rKnee:[62,80],rFoot:[60,98]},
 hold:{...base,lElbow:[32,48],lHand:[44,56],rElbow:[68,48],rHand:[56,56]},
 thumb:{...base,rElbow:[66,50],rHand:[66,34]},
 bow:{...base,head:[70,36],lElbow:[66,64],lHand:[64,80],rElbow:[70,64],rHand:[68,80]},
 tilt:{...base,head:[41,20]},
};
const SH=(j:Joints):P=>[j.head[0],j.head[1]+18];
const ln=(a:P,b:P,key:string)=><line key={key} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}/>;
const arrowHead=(x:number,y:number,deg:number,key='a')=><path key={key} d="M-5 -4 L0 0 L-5 4" transform={`translate(${x} ${y}) rotate(${deg})`}/>;

function Mark({mark,j}:{mark:FigureMark;j:Joints}){
 const [hx,hy]=j.rHand;
 switch(mark){
  case 'circle':return <g className="mf-path"><circle cx={hx} cy={hy} r={12} strokeDasharray="4 4"/>{arrowHead(hx+12,hy,90)}</g>;
  case 'zigzag':return <g className="mf-path"><polyline points={`${hx-14},${hy+10} ${hx-7},${hy-6} ${hx},${hy+10} ${hx+7},${hy-6} ${hx+14},${hy+10}`}/></g>;
  case 'wave':{const y=Math.min(j.lHand[1],j.rHand[1])-9;return <g className="mf-path"><path d={`M12 ${y} q6 -7 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0`}/></g>;}
  case 'roll':return <g className="mf-path"><path d="M30 30 a8 8 0 1 1 6 12"/>{arrowHead(36,42,120)}<path d="M70 30 a8 8 0 1 0 -6 12"/>{arrowHead(64,42,60,'b')}</g>;
  case 'tap':return <g className="mf-path"><path d="M44 34 l-5 -6 M50 32 v-8 M56 34 l5 -6"/></g>;
  case 'grow':return <g className="mf-path"><path d="M18 60 h-12"/>{arrowHead(6,60,180)}<path d="M82 60 h12"/>{arrowHead(94,60,0,'b')}</g>;
  case 'shrink':return <g className="mf-path"><path d="M4 60 h12"/>{arrowHead(16,60,0)}<path d="M96 60 h-12"/>{arrowHead(84,60,180,'b')}</g>;
  case 'hook':return <g className="mf-path"><path d={`M${hx-8} ${hy+2} q0 -12 10 -12 q10 0 10 10 q0 8 -10 10 v8`}/></g>;
  case 'look':return <g className="mf-path"><path d="M34 12 q-8 6 0 14"/>{arrowHead(34,26,60)}<path d="M66 12 q8 6 0 14"/>{arrowHead(66,26,120,'b')}</g>;
  case 'updown':return <g className="mf-path"><path d="M92 20 v44"/>{arrowHead(92,20,-90)}{arrowHead(92,64,90,'b')}</g>;
 }
}

function Body({pose,mark,side}:{pose:BodyPose;mark?:FigureMark;side?:'R'|'L'}){
 const j=J[pose],sh=SH(j),neck:P=[j.head[0],j.head[1]+10];
 return <>
  <g className="mf-body">
   <circle cx={j.head[0]} cy={j.head[1]} r={9} fill="currentColor" stroke="none"/>
   {ln(neck,j.hip,'b')}{ln(sh,j.lElbow,'la')}{ln(j.lElbow,j.lHand,'lh')}{ln(sh,j.rElbow,'ra')}{ln(j.rElbow,j.rHand,'rh')}
   {ln(j.hip,j.lKnee,'ll')}{ln(j.lKnee,j.lFoot,'lf')}{ln(j.hip,j.rKnee,'rl')}{ln(j.rKnee,j.rFoot,'rf')}
  </g>
  {side==='R'&&<text className="mf-side" x={96} y={129} textAnchor="end">오른쪽 →</text>}
  {side==='L'&&<text className="mf-side" x={4} y={129}>← 왼쪽</text>}
  {mark&&<Mark mark={mark} j={j}/>}
 </>;
}

/** 위에서 본 발 하나(앞이 위쪽). ghost면 옮기기 전 자리(점선). */
function Foot({x,y,side,ghost=false}:{x:number;y:number;side:'L'|'R';ghost?:boolean}){
 const toe=side==='L'?-3:3;
 return <g className={ghost?'mf-foot mf-ghost':'mf-foot'}>
  <path d={`M${x} ${y-17} c6 0 9 6 8 14 c-1 8 -2 12 -2 18 c0 4 -3 6 -6 6 c-3 0 -6 -2 -6 -6 c0 -6 -1 -10 -2 -18 c-1 -8 2 -14 8 -14 z`} transform={`rotate(${toe} ${x} ${y}) translate(${x} ${y}) scale(1.3) translate(${-x} ${-y})`}/>
 </g>;
}
function Arrow({x1,y1,x2,y2,both=false}:{x1:number;y1:number;x2:number;y2:number;both?:boolean}){
 const deg=Math.atan2(y2-y1,x2-x1)*180/Math.PI;
 return <g className="mf-path"><line x1={x1} y1={y1} x2={x2} y2={y2}/>{arrowHead(x2,y2,deg)}{both&&arrowHead(x1,y1,deg+180,'b')}</g>;
}
function Feet({feet}:{feet:FeetPose}){
 switch(feet){
  case 'together':return <><Foot x={38} y={60} side="L"/><Foot x={62} y={60} side="R"/><text className="mf-foot-label" x={50} y={128} textAnchor="middle">두 발 나란히</text></>;
  case 'wide':return <><Foot x={22} y={60} side="L"/><Foot x={78} y={60} side="R"/><text className="mf-foot-label" x={50} y={128} textAnchor="middle">발 넓게</text></>;
  case 'rightFront':return <><Foot x={40} y={68} side="L"/><Foot x={60} y={68} side="R" ghost/><Foot x={60} y={40} side="R"/><text className="mf-foot-label" x={50} y={128} textAnchor="middle">오른발 살짝 앞</text></>;
  case 'leftFront':return <><Foot x={60} y={68} side="R"/><Foot x={40} y={68} side="L" ghost/><Foot x={40} y={40} side="L"/><text className="mf-foot-label" x={50} y={128} textAnchor="middle">왼발 살짝 앞</text></>;
  case 'walk':return <><Foot x={38} y={92} side="L"/><Foot x={62} y={46} side="R"/><Arrow x1={82} y1={100} x2={82} y2={16}/></>;
  case 'narrowWalk':return <><Foot x={50} y={94} side="L"/><Foot x={50} y={36} side="R"/><Arrow x1={82} y1={100} x2={82} y2={16}/></>;
  case 'stepForward':return <><Foot x={36} y={94} side="L" ghost/><Foot x={62} y={94} side="R" ghost/><Foot x={36} y={30} side="L"/><Foot x={62} y={30} side="R"/><Arrow x1={88} y1={94} x2={88} y2={30}/></>;
  case 'stepBack':return <><Foot x={36} y={30} side="L" ghost/><Foot x={62} y={30} side="R" ghost/><Foot x={36} y={94} side="L"/><Foot x={62} y={94} side="R"/><Arrow x1={88} y1={30} x2={88} y2={94}/></>;
  case 'stepOut':return <><Foot x={36} y={88} side="L"/><Foot x={62} y={88} side="R" ghost/><Foot x={62} y={32} side="R"/><Arrow x1={90} y1={88} x2={90} y2={30} both/><text className="mf-foot-label" x={50} y={128} textAnchor="middle">앞으로 한 걸음</text></>;
  case 'stepSide':return <><Foot x={24} y={56} side="L"/><Foot x={46} y={56} side="R" ghost/><Foot x={78} y={56} side="R"/><Arrow x1={46} y1={104} x2={80} y2={104} both/><text className="mf-foot-label" x={50} y={128} textAnchor="middle">옆으로 한 걸음</text></>;
  case 'weightFront':case 'weightBack':case 'weightCenter':{
   const y=feet==='weightFront'?45:feet==='weightBack'?75:60;
   return <><Foot x={38} y={60} side="L"/><Foot x={62} y={60} side="R"/><circle className="mf-dot" cx={50} cy={y} r={7}/>
    {feet==='weightFront'&&<Arrow x1={50} y1={34} x2={50} y2={14}/>}{feet==='weightBack'&&<Arrow x1={50} y1={86} x2={50} y2={106}/>}
    <text className="mf-foot-label" x={50} y={128} textAnchor="middle">{feet==='weightFront'?'앞쪽에 무게':feet==='weightBack'?'뒤쪽에 무게':'발바닥 가운데'}</text></>;
  }
 }
}
/** 옆에서 본 발. 뒤꿈치를 들거나 내린다. */
function Heel({heel}:{heel:HeelPose}){
 const up=heel!=='bothDown';
 const foot=up?'M22 96 L62 100 L74 100 L80 92 L60 70 L44 62 L34 74 Z':'M22 98 L76 98 L80 90 L62 78 L40 66 L28 78 Z';
 return <>
  <line className="mf-ground" x1={8} y1={101} x2={92} y2={101}/>
  <g className="mf-foot"><path d={foot}/><path d="M40 66 L42 20" className="mf-leg"/></g>
  {up?<Arrow x1={20} y1={86} x2={20} y2={58}/>:<Arrow x1={20} y1={58} x2={20} y2={86}/>}
  <text className="mf-foot-label" x={50} y={128} textAnchor="middle">{heel==='rightUp'?'오른발 뒤꿈치':heel==='leftUp'?'왼발 뒤꿈치':up?'뒤꿈치 들기':'천천히 내리기'}</text>
 </>;
}
/** 한 발은 그대로, 다른 발끝으로 바닥에 그리는 길(위에서 본 모습). */
function FootPathView({foot,path}:{foot:'R'|'L';path:FootPath}){
 const s=foot==='R'?1:-1,stay:'L'|'R'=foot==='R'?'L':'R',mx=50+s*12,sx=50-s*12;
 const route=path==='semicircle'?`M${mx} 34 A26 26 0 0 ${foot==='R'?1:0} ${mx} 86`
  :path==='circle'?`M${mx} 34 A26 26 0 1 ${foot==='R'?1:0} ${mx} 86 A26 26 0 0 ${foot==='R'?1:0} ${mx-s*8} 35`
  :`M${mx} 30 L${mx+s*30} 64`;
 const end:[number,number,number]=path==='semicircle'?[mx,86,180]:path==='circle'?[mx-s*8,35,s>0?-20:200]:[mx+s*30,64,Math.atan2(34,s*30)*180/Math.PI];
 return <>
  <Foot x={sx} y={60} side={stay}/>
  <Foot x={mx} y={60} side={foot} ghost/>
  <g className="mf-path mf-route"><path d={route} strokeDasharray="5 5"/>{arrowHead(end[0],end[1],end[2])}</g>
  {path==='frontSide'&&<><circle className="mf-dot" cx={mx} cy={30} r={5}/><circle className="mf-dot" cx={mx+s*30} cy={64} r={5}/><text className="mf-step" x={mx-s*10} y={26} textAnchor="middle">1</text><text className="mf-step" x={mx+s*30} y={84} textAnchor="middle">2</text></>}
  <text className="mf-foot-label" x={mx} y={128} textAnchor="middle">{foot==='R'?'오른발 끝':'왼발 끝'}</text>
 </>;
}

/** 책상에 앉은 옆모습: 의자와 책상은 가는 선, 물건과 가는 쪽 화살표는 강조색. 콩주머니는 바닥에 무릎을 대고 민다. */
interface SeatPose {head:P;hip:P;knee:P;foot:P;arms:readonly (readonly [P,P])[]}
const SEATED:Omit<SeatPose,'arms'>={head:[34,26],hip:[32,78],knee:[58,78],foot:[58,108]},KNEEL:Omit<SeatPose,'arms'>={head:[36,48],hip:[26,88],knee:[44,106],foot:[18,108]},LAP:readonly [P,P]=[[42,62],[54,72]];
const SEAT_POSE:Readonly<Record<SeatAct,SeatPose>>={
 up:{...SEATED,arms:[[[48,40],[58,24]],[[46,56],[60,54]]]},over:{...SEATED,arms:[[[50,42],[66,34]],LAP]},catch:{...SEATED,arms:[[[48,50],[64,42]],[[48,60],[64,58]]]},
 push:{...SEATED,arms:[[[50,56],[66,62]],LAP]},block:{...SEATED,arms:[[[50,56],[66,58]],LAP]},look:{...SEATED,arms:[LAP]},swap:{...SEATED,arms:[LAP]},
 low:{head:[48,36],hip:[32,78],knee:[58,78],foot:[52,108],arms:[[[62,70],[72,92]]]},pick:{head:[68,40],hip:[34,62],knee:[42,84],foot:[36,108],arms:[[[62,72],[70,90]]]},
};
/** 물건 자리와 화살표(처음 x,y → 끝 x,y). */
const SEAT_THING:Readonly<Record<SeatAct,{at:P;arrow?:readonly [number,number,number,number]}>>={
 up:{at:[68,12],arrow:[88,40,88,12]},over:{at:[80,22],arrow:[72,46,96,46]},catch:{at:[78,46],arrow:[96,22,86,34]},push:{at:[78,60],arrow:[74,42,96,42]},block:{at:[84,60],arrow:[98,42,78,42]},
 look:{at:[82,58]},swap:{at:[82,60]},low:{at:[82,100]},pick:{at:[80,100]},
};
function Seat({act,thing}:{act:SeatAct;thing:SeatThing}){
 const floor=thing==='bag'&&(act==='push'||act==='look'),standing=act==='pick',p:SeatPose=floor?{...KNEEL,arms:[act==='push'?[[52,82],[66,96]]:[[46,82],[50,98]]]}:SEAT_POSE[act],spot=SEAT_THING[act];
 const [x,y]:P=floor?[80,101]:act==='look'&&thing==='balloon'?[80,32]:spot.at,arrow=floor?act==='push'?[72,82,96,82] as const:undefined:spot.arrow,sh:P=[p.head[0]-(standing?8:0),p.head[1]+(standing?10:18)];
 return <>
  <g className="mf-ground">{floor||standing?<line x1={6} y1={112} x2={96} y2={112}/>:<><path d="M18 50 V84 H46 M22 84 V112 M44 84 V112" fill="none"/>{act!=='low'&&<path d="M66 70 H98 M92 70 V112" fill="none"/>}</>}</g>
  <g className="mf-body"><circle cx={p.head[0]} cy={p.head[1]} r={9} fill="currentColor" stroke="none"/>{ln([p.head[0]-(standing?4:0),p.head[1]+(standing?6:10)],p.hip,'b')}{ln(p.hip,p.knee,'t')}{ln(p.knee,p.foot,'s')}{p.arms.map(([elbow,hand],i)=><g key={i}>{ln(sh,elbow,'a')}{ln(elbow,hand,'h')}</g>)}{act==='block'&&ln([68,46],[68,66],'palm')}</g>
  {floor&&act==='look'&&<g className="mf-path"><rect x={64} y={86} width={32} height={26}/></g>}
  {thing==='balloon'?<g className="mf-thing"><circle cx={x} cy={y} r={10}/><path d={`M${x} ${y+10} l-3 4 h6 z`}/></g>:thing==='bag'||thing==='deskBag'?<rect className="mf-thing" x={x-9} y={y-6} width={18} height={13} rx={4}/>:<circle className="mf-thing" cx={x} cy={y} r={7}/>}
  {arrow&&<Arrow x1={arrow[0]} y1={arrow[1]} x2={arrow[2]} y2={arrow[3]}/>}
  {act==='swap'&&<><Arrow x1={66} y1={30} x2={94} y2={30}/><Arrow x1={94} y1={44} x2={66} y2={44}/></>}
 </>;
}

export function MoveFigureView({figure,size=120}:{figure:MoveFigure;size?:number}){
 return <svg className="move-figure" data-figure={figure.kind==='body'?figure.pose:figure.kind==='feet'?figure.feet:figure.kind==='heel'?figure.heel:figure.kind==='seat'?`seat-${figure.act}-${figure.thing}`:`${figure.foot}-${figure.path}`} viewBox="0 0 100 132" width={size} height={size*1.32} aria-hidden="true" focusable="false">
  <g fill="none" stroke="currentColor" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
   {figure.kind==='body'&&<Body pose={figure.pose} mark={figure.mark} side={figure.side}/>}
   {figure.kind==='feet'&&<Feet feet={figure.feet}/>}
   {figure.kind==='heel'&&<Heel heel={figure.heel}/>}
   {figure.kind==='seat'&&<Seat act={figure.act} thing={figure.thing}/>}
   {figure.kind==='path'&&<FootPathView foot={figure.foot} path={figure.path}/>}
  </g>
 </svg>;
}

/** 신호 문구에 맞는 그림(없으면 아무것도 그리지 않는다). 동작이 여러 개면 작은 그림을 나란히 놓고 이름을 단다. */
export function MoveFigures({text,size=120,className=''}:{text:string;size?:number;className?:string}){
 const parts=moveFigures(text);
 if(!parts.length)return null;
 const many=parts.length>1,each=many?Math.max(Math.min(56,size),Math.round(size*(parts.length>3?0.5:0.7))):size;
 return <div className={`move-figures ${className}`.trim()} data-move-figures={parts.length} aria-hidden="true">
  {parts.map((part,i)=><figure key={i}><MoveFigureView figure={part.figure} size={each}/>{many&&<figcaption>{part.label.replace(/^(\d번)( 구석)?:? /,'$1 ')}</figcaption>}</figure>)}
 </div>;
}

/** 원정대 박자 신호·신체 미션 신호용: 몸 동작 하나로 그릴 수 있을 때만 그림 한 장을 보여 준다. */
export function ActivityMoveFigure({text,size=110,className=''}:{text:string;size?:number;className?:string}){
 const figure=activityMoveFigure(text);
 if(!figure)return null;
 return <div className={`move-figures ${className}`.trim()} data-move-figures={1} aria-hidden="true"><figure><MoveFigureView figure={figure} size={size}/></figure></div>;
}
