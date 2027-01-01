import type {P} from '../fun/stickFigureJoints';
import type {BodyParts} from '../../../domain/solo/riddles';
import type {MotionId,PostureId} from '../../../domain/solo/making';
import type {DropMove} from '../../../domain/solo/types';
import {KID_MOVES,kidFrames,type KidFrame,type KidMove,type KidPose} from '../low/kidPoses';

/** 물방울의 자세. 저학년 놀이 그림 어린이의 관절을 그대로 쓰고, 물방울만 하는 자세를 더한다. */
const base:KidPose={head:[50,20],hip:[50,70],lElbow:[26,52],lHand:[16,66],rElbow:[74,52],rHand:[84,66],lKnee:[43,90],lFoot:[40,110],rKnee:[57,90],rFoot:[60,110]};
const p=(part:Partial<KidPose>,from:KidPose=base):KidPose=>({...from,...part});
const shift=(k:KidPose,dx:number,dy=0):KidPose=>Object.fromEntries(Object.entries(k).map(([key,[x,y]])=>[key,[x+dx,y+dy]])) as unknown as KidPose;
const mirror=(k:KidPose):KidPose=>{const X=(q:P):P=>[100-q[0],q[1]];return {head:X(k.head),hip:X(k.hip),lElbow:X(k.rElbow),lHand:X(k.rHand),rElbow:X(k.lElbow),rHand:X(k.lHand),lKnee:X(k.rKnee),lFoot:X(k.rFoot),rKnee:X(k.lKnee),rFoot:X(k.lFoot)};};
const go=(a:KidPose,b:KidPose,beat:number):KidMove=>({a,b,beat});

const scissors=p({lElbow:[30,14],lHand:[22,-14],rElbow:[70,14],rHand:[78,-14],head:[50,24],hip:[50,72],lKnee:[36,88],lFoot:[26,112],rKnee:[62,86],rFoot:[72,100]});
const leanL=p({head:[32,24],hip:[46,72],lElbow:[8,48],lHand:[-4,62],rElbow:[62,48],rHand:[74,56],lKnee:[34,92],lFoot:[38,110],rKnee:[56,90],rFoot:[62,108]});
const stepL=shift(p({lElbow:[24,30],lHand:[8,20],rElbow:[72,44],rHand:[86,34],lKnee:[36,88],lFoot:[28,110],rKnee:[62,86],rFoot:[72,104]}),-30);
const duck=p({head:[50,56],hip:[50,90],lElbow:[26,62],lHand:[34,44],rElbow:[74,62],rHand:[66,44],lKnee:[32,96],lFoot:[38,110],rKnee:[68,96],rFoot:[62,110]});
const windup=p({rElbow:[78,18],rHand:[72,-10],lElbow:[24,44],lHand:[10,36]}),release=p({head:[48,26],rElbow:[72,50],rHand:[58,78],lElbow:[26,54],lHand:[12,64]});
const sleepA=p({head:[46,44],hip:[50,86],lElbow:[28,76],lHand:[34,92],rElbow:[72,76],rHand:[66,92],lKnee:[32,98],lFoot:[28,110],rKnee:[68,98],rFoot:[72,110]});
/** 무릎을 굽히고 발을 벌려 버틴다. */
const brace=p({head:[50,34],hip:[50,80],lElbow:[16,42],lHand:[-4,54],rElbow:[84,42],rHand:[104,54],lKnee:[26,92],lFoot:[16,110],rKnee:[74,92],rFoot:[84,110]});
/** 차기 전: 공을 찰 발끝이 갈 쪽을 가리킨다. */
const aimL=p({head:[46,20],lElbow:[24,44],lHand:[10,36],rElbow:[76,44],rHand:[90,36],lKnee:[32,86],lFoot:[16,98]});
const kickL=p({head:[58,22],hip:[52,70],lElbow:[28,38],lHand:[12,24],rElbow:[80,48],rHand:[96,56],lKnee:[22,76],lFoot:[-8,72]});
const aimF=p({lElbow:[24,44],lHand:[10,36],rElbow:[76,44],rHand:[90,36],rKnee:[56,82],rFoot:[51,97]});
const belly=p({lElbow:[22,58],lHand:[43,70],rElbow:[78,58],rHand:[57,70]});
const pat=p({head:[50,28],hip:[50,74],lElbow:[24,58],lHand:[38,88],rElbow:[76,58],rHand:[62,88],lKnee:[38,92],rKnee:[62,92]});
const OWN:Partial<Record<DropMove,KidMove>>={
 scissors:go(p({},base),scissors,1),leanLeft:go(base,leanL,.5),leanRight:go(base,mirror(leanL),.5),
 stepLeft:go(stepL,shift(stepL,0,-8),.35),stepRight:go(mirror(stepL),shift(mirror(stepL),0,-8),.35),
 aimLeft:go(shift(aimL,0,-2),aimL,.5),aimRight:go(shift(mirror(aimL),0,-2),mirror(aimL),.5),aimFront:go(shift(aimF,0,-2),aimF,.5),kickLeft:go(aimL,kickL,.3),kickRight:go(mirror(aimL),mirror(kickL),.3),
 belly:go(p({lHand:[28,58],rHand:[72,58]},belly),belly,.35),pat:go(p({lHand:[30,70],rHand:[70,70]},pat),pat,.35),
 duck:go(duck,shift(duck,0,2),.5),throwDown:go(windup,release,.5),brace:go(brace,shift(brace,0,3),.4),sleepy:go(sleepA,p({head:[46,48]},sleepA),1.8),
};
export const dropMove=(move:DropMove):KidMove=>OWN[move]??KID_MOVES[move as keyof typeof KID_MOVES];
export function dropFrames(move:DropMove):KidFrame[]{
 const own=OWN[move];if(!own)return kidFrames(move as keyof typeof KID_MOVES,false);
 return [own.a,own.b,own.a].map((pose,i)=>({pose,seconds:i?own.beat:0}));
}
const ARM={up:[[26,18],[22,-10]],side:[[20,42],[-4,38]],down:[[22,56],[14,80]],hip:[[10,54],[28,66]]} as const;
/** '달라진 한 곳'의 자세: 팔 둘, 다리, 몸통을 따로 정한다. */
export function partsPose(b:BodyParts):KidPose{
 const [le,lh]=ARM[b.left],[re,rh]=ARM[b.right],X=(q:readonly [number,number]):P=>[100-q[0],q[1]];
 const legs:Partial<KidPose>=b.legs==='wide'?{lKnee:[34,90],lFoot:[18,110],rKnee:[66,90],rFoot:[82,110]}
  :b.legs==='left'?{lKnee:[24,82],lFoot:[22,100]}:b.legs==='right'?{rKnee:[76,82],rFoot:[78,100]}:{};
 const pose=p({lElbow:[...le],lHand:[...lh],rElbow:X(re),rHand:X(rh),...legs});
 const lean=b.lean==='left'?-16:b.lean==='right'?16:0;
 const tilt=(q:P):P=>[q[0]+lean,q[1]+Math.abs(lean)/8];
 return lean?{...pose,head:tilt(pose.head),lElbow:tilt(pose.lElbow),lHand:tilt(pose.lHand),rElbow:tilt(pose.rElbow),rHand:tilt(pose.rHand)}:pose;
}
/** 몸통(물방울 모양)의 가운데·폭. 웅크리면 납작하고 넓어지고, 뻗으면 길고 가늘어진다. */
export function dropBody(k:KidPose){
 const top=k.head[1]-24,bottom=k.hip[1]+8,height=Math.max(44,bottom-top),w=Math.min(37,Math.max(24,2240/height));
 const cx=k.head[0]*.35+k.hip[0]*.65,cy=bottom-w*.96,tip:P=[k.head[0]+(k.head[0]-k.hip[0])*.45,bottom-height];
 return {cx,cy,w,tip,bottom,face:[cx+(k.head[0]-k.hip[0])*.25,cy-w*.16] as P};
}
const n=(v:number)=>Math.round(v*10)/10;
export function bodyPath(k:KidPose):string{
 const {cx,cy,w,tip}=dropBody(k),h=cy-tip[1];
 return `M${n(tip[0])} ${n(tip[1])} C${n(tip[0]-w*.35)} ${n(tip[1]+h*.42)} ${n(cx-w)} ${n(cy-w*.72)} ${n(cx-w)} ${n(cy)} C${n(cx-w)} ${n(cy+w*1.28)} ${n(cx+w)} ${n(cy+w*1.28)} ${n(cx+w)} ${n(cy)} C${n(cx+w)} ${n(cy-w*.72)} ${n(tip[0]+w*.35)} ${n(tip[1]+h*.42)} ${n(tip[0])} ${n(tip[1])} Z`;
}
/* ── 내 동작 발명: 자세 하나에 움직임 하나를 섞는다 ── */
const POSTURE:Readonly<Record<PostureId,KidPose>>={
 tall:p({head:[50,16],lElbow:[36,4],lHand:[42,-22],rElbow:[64,4],rHand:[58,-22]}),small:duck,
 wide:p({lElbow:[18,38],lHand:[-8,30],rElbow:[82,38],rHand:[108,30],lKnee:[34,90],lFoot:[22,110],rKnee:[66,90],rFoot:[78,110]}),tilt:leanL,
};
const nudge=(k:KidPose,part:Partial<Record<keyof KidPose,P>>):KidPose=>{const out={...k};for(const key of Object.keys(part) as (keyof KidPose)[]){const [x,y]=k[key]!,[dx,dy]=part[key]!;out[key]=[x+dx,y+dy];}return out;};
export function mixMove(posture:PostureId,motion:MotionId):KidMove{
 const k=POSTURE[posture],upper=(dx:number)=>nudge(k,{head:[dx,0],lElbow:[dx,0],lHand:[dx*1.3,0],rElbow:[dx,0],rHand:[dx*1.3,0],hip:[dx*.35,0]});
 switch(motion){
  case 'hop':return go(k,shift(k,0,-16),.4);
  case 'sway':return go(upper(-13),upper(13),.6);
  case 'step':return go(nudge(k,{lKnee:[-4,-12],lFoot:[-2,-16]}),nudge(k,{rKnee:[4,-12],rFoot:[2,-16]}),.5);
  case 'flap':return go(nudge(k,{lElbow:[0,-6],lHand:[-4,-16],rElbow:[0,-6],rHand:[4,-16]}),nudge(k,{lElbow:[0,8],lHand:[0,22],rElbow:[0,8],rHand:[0,22]}),.35);
 }
}
