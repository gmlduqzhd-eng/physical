import {seededRandom} from '../funLoop.js';
import {defineSignatureGame,pickCue} from './define.js';
import type {Pose,SignatureCue,SignatureCueContext} from './types.js';

/**
 * 깜짝 얼음: 제자리에서 움직이다가 "얼음!"이 나오면 멈춘다. 3~6학년 수업의 준비운동.
 * 언제 나올지 모르는 것이 놀이의 전부라, 멈출 때는 씨앗으로만 정하고 다음 신호까지 남은 시간은 화면·말·리모컨 어디에도 두지 않는다.
 */
export interface FreezeShape {id:string;name:string;/** "…멈춰요"로 끝나는 방법 한 줄. */how:string;seatedHow?:string;pose:Pose}
/** 첫 마당의 모양. 다음 마당부터는 SHAPES에서 고른다. */
export const STILL:FreezeShape={id:'still',name:'그대로 얼음',how:'그대로 멈춰요',pose:'freeze'};
export const SHAPES:readonly FreezeShape[]=[
 {id:'one-leg',name:'한 발로 얼음',how:'한 발로 멈춰요',seatedHow:'한 발을 들고 멈춰요',pose:'oneLeg'},
 // 다가가지 않는다. 떨어져 선 그대로 손바닥만 내밀어, 닿지 않아도 된다.
 {id:'palms',name:'짝과 손바닥 얼음',how:'제자리에서 옆 친구 쪽으로 손바닥을 펴고 멈춰요',seatedHow:'앉은 채로 옆 친구 쪽으로 손바닥을 펴고 멈춰요',pose:'armsFront'},
 {id:'low',name:'가장 낮게 얼음',how:'가장 낮게 웅크리고 멈춰요',seatedHow:'앉은 채로 가장 낮게 웅크리고 멈춰요',pose:'squat'},
 {id:'wide',name:'가장 넓게 얼음',how:'친구에게 닿지 않을 만큼 가장 넓게 멈춰요',pose:'armsSide'},
];
/** '얼'로 시작하지만 얼음이 아닌 말. 말장난일 뿐이라 흉내 내지 않고 하던 움직임을 계속한다. */
export const FAKE_WORDS:readonly string[]=['얼룩말!','얼굴!','얼쑤!','얼른!'];
const REAL='얼음!';
/** 의자 옆 제자리에서 할 수 있는 움직임만 둔다. */
const MOVES:readonly {text:string;pose:Pose;seated?:string}[]=[
 {text:'제자리에서 걸어요',pose:'run',seated:'앉아서 발을 굴러요'},
 {text:'팔을 크게 흔들어요',pose:'wave'},
 {text:'무릎을 높이 들며 걸어요',pose:'run',seated:'앉아서 무릎을 번갈아 들어요'},
 {text:'손뼉 치며 걸어요',pose:'clap',seated:'앉아서 손뼉을 쳐요'},
 {text:'몸을 좌우로 흔들어요',pose:'stepLeft'},
 {text:'팔로 큰 원을 그려요',pose:'armsUp'},
 {text:'무릎을 굽혔다 펴요',pose:'squat',seated:'어깨를 올렸다 내려요'},
 {text:'살금살금 걸어요',pose:'run',seated:'발끝으로 살살 굴러요'},
];
const ROUND_NAMES=['첫째 마당','둘째 마당','마지막 마당'] as const;

/** 움직이는 시간과 신호가 떠 있는 시간(초). 진짜와 가짜는 같은 범위에서 뽑는다: 길이로 답이 새지 않게. */
export const MOVE_SECONDS=[4,14] as const,SIGNAL_SECONDS=[4,6] as const;
/** 앞에서 움직인 시간과 이만큼은 다르게 한다. 비슷한 길이가 이어지면 박자처럼 맞히게 된다. */
const MOVE_GAP=2;
const ANNOUNCE_SECONDS=5,ROUND_SECONDS=45,ROUND_SLACK=5;
export type FreezeStep=
 |{kind:'round';round:number;shape:FreezeShape;seconds:number}
 |{kind:'move';round:number;move:number;seconds:number}
 |{kind:'signal';round:number;word:string;real:boolean;seconds:number};

/** 이 판의 마당별 모양. 둘째·마지막 마당은 서로 다른 모양이다. */
export function freezeShapes(seed:number):readonly [FreezeShape,FreezeShape,FreezeShape]{
 const at=(index:number)=>pickCue(SHAPES,{seed,phase:'play',index},3);
 return [STILL,at(0),at(1)];
}
const between=(rnd:()=>number,[from,to]:readonly [number,number])=>Math.round((from+rnd()*(to-from))*10)/10;
/** 앞에서 움직인 시간(last)과 MOVE_GAP 넘게 다른 길이. */
function moveSeconds(rnd:()=>number,last:number):number{
 let s=between(rnd,MOVE_SECONDS);
 while(Math.abs(s-last)<MOVE_GAP)s=between(rnd,MOVE_SECONDS);
 return s;
}
/** 한 마당의 (움직임, 신호) 길이들. 마지막 마당은 판이 끝날 때까지 하므로 넉넉히 만든다. */
function roundPairs(seed:number,round:number,last:number):[number,number][]{
 const goal=round===2?ROUND_SECONDS*2:ROUND_SECONDS-ROUND_SLACK;
 for(let turn=0;;turn++){
  const rnd=seededRandom(seed*37+round*7919+turn*104729),out:[number,number][]=[];
  for(let sum=0,prev=last;sum<goal;){const move=moveSeconds(rnd,prev),signal=between(rnd,SIGNAL_SECONDS);out.push([move,signal]);sum+=move+signal;prev=move;}
  // 어느 판이든 마당 길이가 비슷하게(그래야 마지막 마당이 짧아지지 않는다).
  if(round===2||turn>60||out.reduce((n,[a,b])=>n+a+b,0)<=ROUND_SECONDS+ROUND_SLACK)return out;
 }
}
/** 가짜가 들어갈 자리: 둘째 마당부터 신호 세 번에 한 번, 잇달아 나오지는 않게. */
function fakeAt(seed:number,round:number,count:number):Set<number>{
 const out=new Set<number>();
 if(!round)return out;
 const rnd=seededRandom(seed*53+round*6007);
 for(let from=0;from<count;from+=3){const k=Math.floor(rnd()*3);out.add(from+(k===0&&out.has(from-1)?1:k));}
 return out;
}
/** 신호 하나를 그릴 때마다 판 전체를 다시 만들지 않게 지금 판만 기억한다. */
let cached:{seed:number;plan:readonly FreezeStep[]}|undefined;
/** 본게임 한 판의 차례. 같은 씨앗이면 늘 같고, 판마다 멈추는 때가 다르다. */
export function freezePlan(seed:number):readonly FreezeStep[]{
 if(cached?.seed===seed)return cached.plan;
 const plan:FreezeStep[]=[];let moves=0,fakes=0,last=0;
 freezeShapes(seed).forEach((shape,round)=>{
  plan.push({kind:'round',round,shape,seconds:ANNOUNCE_SECONDS});
  const pairs=roundPairs(seed,round,last),fake=fakeAt(seed,round,pairs.length);
  pairs.forEach(([move,signal],i)=>{
   plan.push({kind:'move',round,move:moves++,seconds:move});
   const real=!fake.has(i);
   plan.push({kind:'signal',round,real,word:real?REAL:pickCue(FAKE_WORDS,{seed,phase:'play',index:fakes++},5),seconds:signal});
  });
  last=pairs[pairs.length-1][0];
 });
 cached={seed,plan};return plan;
}

const howOf=(shape:FreezeShape,seated:boolean)=>seated&&shape.seatedHow||shape.how;
function moveCue(ctx:Pick<SignatureCueContext,'seed'|'phase'|'seated'>,index:number,seconds:number,sub:string):SignatureCue{
 const m=pickCue(MOVES,{seed:ctx.seed,phase:ctx.phase,index},1),text=ctx.seated&&m.seated||m.text;
 return {text,sub,pose:m.pose,tone:'go',seconds,say:`${text}.`,listen:true,scorable:false};
}
export function surpriseFreezeCue(ctx:SignatureCueContext):SignatureCue{
 // 연습 판: 한 번 움직이고 한 번 멈춘다. 연습 판의 신호는 1.6배로 길어지므로 그만큼 짧게 적는다.
 if(ctx.phase==='tutorial'){
  if(ctx.index!==1)return moveCue(ctx,ctx.index,between(seededRandom(ctx.seed*41+ctx.index),[2.8,4]),`“${REAL}”이 나오면 그 자리에서 멈춰요`);
  return {text:REAL,sub:'지금 그 자리에서 멈춰요',pose:'freeze',tone:'calm',seconds:MOVE_SECONDS[1],say:REAL,listen:true,scorable:false};
 }
 const plan=freezePlan(ctx.seed),step=plan[Math.min(ctx.index,plan.length-1)],shape=freezeShapes(ctx.seed)[step.round],how=howOf(shape,ctx.seated);
 // 규칙 줄은 움직일 때도 신호가 나올 때도 똑같다. 신호가 진짜인지 가짜인지는 말 하나로만 가린다.
 const rule=step.round?`“${REAL}”에만 ${how}`:`“${REAL}”이 나오면 ${how}`;
 if(step.kind==='round')return {
  text:shape.name,icon:'🧊',kicker:ROUND_NAMES[step.round],
  sub:step.round===1?`${rule} · 비슷한 말에는 계속 움직여요`:rule,
  say:step.round===0?'얼음이 언제 나올지는 아무도 몰라요.':step.round===1?`이번엔 ${shape.name}! 비슷한 말에는 속지 마요.`:`마지막 마당, ${shape.name}!`,
  seconds:step.seconds,listen:true,rule:true,scorable:false,
 };
 if(step.kind==='move')return moveCue(ctx,step.move,step.seconds,rule);
 const cue:SignatureCue={text:step.word,sub:rule,tone:'calm',seconds:step.seconds,needSeconds:SIGNAL_SECONDS[0],say:step.word,listen:true,scorable:false};
 // 첫 마당에는 가짜가 없어 멈추는 그림을 바로 보여 준다. 다음 마당부터는 진짜도 가짜도 답을 끝에 연다: 그림이 먼저 나오면 그림만 보고 안다.
 if(!step.round)return {...cue,sub:how,pose:shape.pose};
 return {...cue,sizeAs:REAL,reveal:step.real?{sub:`얼음이 맞아요 → ${how}`,pose:shape.pose}:{sub:'얼음이 아니에요 → 계속 움직여요',pose:'run'}};
}

export const surpriseFreeze=defineSignatureGame({
 id:'sig-surprise-freeze',ready:true,warmupOnly:true,hidesTime:true,
 name:'깜짝 얼음',emoji:'🧊',
 oneLine:'움직이다가 “얼음!”이 나오면 그 자리에서 멈춰요. 언제 나올지는 아무도 몰라요.',
 rules:['제자리에서 나오는 움직임을 따라 해요.','“얼음!”이 나오면 멈춰요. “얼룩말!”처럼 비슷한 말에는 계속 움직여요.','세 마당을 하면 끝나요. 마당마다 멈추는 모양이 바뀌어요.'],
 concept:'움직이다가 멈추기',
 reflection:'어느 모양으로 멈출 때 가장 흔들렸나요? 덜 흔들리려면 어떻게 하면 좋을까요?',
 nextChallenge:'다음에는 한 곳을 바라보며 멈춰 봐요.',
 // 벌도 탈락도 점수도 없다. 흔들리면 씩 웃고 다시 한다.
 scoreboard:'none',teamsMin:1,
 handsUp:{ask:'🙋 한 번도 안 흔들린 사람, 손!',say:'한 번도 안 흔들린 사람, 손!',solo:'🙋 한 번도 안 흔들렸나요?'},
 seatedNote:'앉아서 발을 구르고 팔을 흔들다가 그대로 멈춰요.',
 demo:[
  {pose:'run',caption:'제자리에서 나오는 움직임을 따라 해요'},{pose:'freeze',caption:'“얼음!” → 그 자리에서 멈춰요'},
  {pose:'run',caption:'“얼룩말!” → 속지 말고 계속 움직여요'},{pose:'oneLeg',caption:'둘째 마당부터 멈추는 모양이 바뀌어요'},
 ],
 // 규칙을 읽고 연습하고 세 마당을 하면 3분쯤이다. 마지막 승부는 두지 않는다: 10초를 거꾸로 세면 언제 끝나는지 알고 기다리게 된다.
 timing:{demo:10,tutorial:12,play:150,climax:0,cueSeconds:5},
 cue:surpriseFreezeCue,
 orderKey:seed=>freezeShapes(seed).map(s=>s.id).join(),
 surprises:{play:[],climax:[]},
 domain:'스포츠',subCategory:'반응·민첩 준비운동',
 achievement:{code:'[4체02-03]',title:'움직임 요소에 따른 기본 움직임 기술',desc:'움직임 요소에 따른 기본 움직임 기술의 수행 방법을 파악하고 시도한다.'},
 grades:['3~4학년군','5~6학년군'],spaces:['교실','체육관','다목적실','운동장'],minutes:3,players:{min:2,max:30},intensity:'보통',
 safetyTips:['팔을 벌려도 옆 친구와 의자에 닿지 않게 떨어져 서요. 교실에서는 의자 옆에 서요.','미끄러운 양말은 벗고, 뛰지 않고 제자리에서 움직여요.'],
 teachingTips:['흔들리거나 속은 친구도 빼지 않아요. 씩 웃고 다시 해요.','체육관이나 운동장에서는 천천히 걸어 다니면서 해도 돼요.','‘짝과 손바닥 얼음’은 손이 닿지 않아도 돼요. 친구 쪽으로 다가가지 않아요.'],
});
