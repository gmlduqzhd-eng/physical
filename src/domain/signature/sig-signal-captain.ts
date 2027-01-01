import {seededRandom} from '../funLoop.js';
import {defineSignatureGame,nativeNum,pickCue} from './define.js';
import type {Pose,SignatureCue,SignatureCueContext} from './types.js';

/**
 * 신호 대장: 큰 신호에 맞게 움직이고, 라운드마다 규칙 카드가 바뀐다.
 * 출동(001)·새와 나무(011)·신호등(red_green)·숫자 모둠(101)을 한 게임의 규칙 카드로 합쳤다.
 */
export interface RuleCard {id:string;title:string;icon:string;rule:string;seatedRule:string;/** 카드가 바뀔 때 말해 줄 규칙(짧게: 다 읽을 때까지 다음 신호가 기다린다). */say:string;seatedSay?:string;
 /** 낱말마다 정해진 동작이 있는 카드의 신호들. 없으면 아래 신호 만드는 곳에 카드마다 따로 적는다. */ signals?:readonly {say:string;icon:string;do:string;seated?:string;pose:Pose}[]}
export const SIGNAL_CARDS:readonly RuleCard[]=[
 {id:'dispatch',title:'출동 카드',icon:'🚨',rule:'“출동!”이 붙은 말만 따라 해요. 없으면 그대로 멈춰요.',seatedRule:'“출동!”이 붙은 말만 앉은 채로 따라 해요.',say:'출동이 붙으면 따라 하고, 없으면 멈춰요!'},
 {id:'bird-tree',title:'새·나무 카드',icon:'🐦',rule:'새 = 두 팔 벌려 날기 · 나무 = 두 손 모아 위로',seatedRule:'새 = 앉아서 두 팔 벌리기 · 나무 = 두 손 모아 위로',say:'새는 날고, 나무는 두 손을 위로!',seatedSay:'새는 두 팔 벌리고, 나무는 두 손을 위로!'},
 {id:'traffic',title:'신호등 카드',icon:'🚦',rule:'초록 = 제자리 걷기 · 노랑 = 천천히 · 빨강 = 멈춤',seatedRule:'초록 = 앉아서 발 구르기 · 노랑 = 천천히 · 빨강 = 멈춤',say:'초록은 걷고, 노랑은 천천히, 빨강은 멈춰요!',seatedSay:'초록은 발을 구르고, 노랑은 천천히, 빨강은 멈춰요!'},
 {id:'number',title:'숫자 카드',icon:'🔢',rule:'숫자만큼 걸어가 모여서 손을 잡거나 나란히 서요.',seatedRule:'숫자만큼 손가락을 펴서 높이 들어요.',say:'부르는 수만큼 모둠을 만들어요. 걸어서 모여요!',seatedSay:'숫자만큼 손가락을 들어요!'},
 // 보기로 든 “왼쪽!”은 실제 신호(OPPOSITES)에 없는 말이다: 규칙 줄이 답을 미리 알려 주지 않게.
 {id:'opposite',title:'거꾸로 카드',icon:'🔄',rule:'말과 반대로 움직여요. “왼쪽!”이면 오른쪽으로!',seatedRule:'말과 반대로 움직여요. “왼쪽!”이면 오른쪽으로!',say:'이번엔 말과 반대로 움직여요!'},
 // round 194: 새 카드 일곱. 앞의 다섯 장은 자리(0번 연습, 4번 마지막 승부)를 쓰므로 뒤에 붙인다.
 {id:'animal',title:'동물 카드',icon:'🐾',rule:'토끼 = 콩콩 뛰기 · 곰 = 천천히 걷기 · 홍학 = 한 발 들기',seatedRule:'토끼 = 발끝 콩콩 · 곰 = 천천히 발 구르기 · 홍학 = 한 발 들기',say:'토끼는 콩콩, 곰은 천천히, 홍학은 한 발로!',seatedSay:'토끼는 발끝 콩콩, 곰은 천천히, 홍학은 한 발 들어요!',
  signals:[{say:'토끼',icon:'🐰',do:'콩콩 뛰기',seated:'발끝 콩콩',pose:'jump'},{say:'곰',icon:'🐻',do:'천천히 걷기',seated:'천천히 발 구르기',pose:'run'},{say:'홍학',icon:'🦩',do:'한 발 들기',pose:'oneLeg'}]},
 {id:'weather',title:'날씨 카드',icon:'🌦️',rule:'해 = 두 팔 활짝 · 비 = 두 손을 머리 위로 · 번개 = 얼음',seatedRule:'해 = 두 팔 활짝 · 비 = 두 손을 머리 위로 · 번개 = 얼음',say:'해는 활짝, 비는 두 손을 머리 위로, 번개는 얼음!',
  signals:[{say:'해',icon:'☀️',do:'두 팔 활짝',pose:'armsSide'},{say:'비',icon:'☔',do:'두 손을 머리 위로',pose:'armsUp'},{say:'번개',icon:'⚡',do:'얼음',pose:'freeze'}]},
 {id:'shape',title:'모양 카드',icon:'🔷',rule:'동그라미 = 팔을 머리 위로 둥글게 · 세모 = 두 손 앞으로 모으기 · 네모 = 양팔 옆으로',seatedRule:'동그라미 = 팔을 머리 위로 둥글게 · 세모 = 두 손 앞으로 모으기 · 네모 = 양팔 옆으로',say:'동그라미는 위로, 세모는 앞으로, 네모는 옆으로!',
  signals:[{say:'동그라미',icon:'⭕',do:'팔을 머리 위로 둥글게',pose:'armsUp'},{say:'세모',icon:'🔺',do:'두 손 앞으로 모으기',pose:'armsFront'},{say:'네모',icon:'🟦',do:'양팔 옆으로',pose:'armsSide'}]},
 {id:'mimic',title:'흉내 카드',icon:'🎭',rule:'소방관 = 두 손으로 물 뿌리기 · 지휘자 = 팔 젓기 · 골키퍼 = 양팔 벌려 막기',seatedRule:'소방관 = 두 손으로 물 뿌리기 · 지휘자 = 팔 젓기 · 골키퍼 = 양팔 벌려 막기',say:'소방관은 물 뿌리고, 지휘자는 팔을 젓고, 골키퍼는 막아요!',
  signals:[{say:'소방관',icon:'🚒',do:'두 손으로 물 뿌리기',pose:'armsFront'},{say:'지휘자',icon:'🎼',do:'팔 젓기',pose:'wave'},{say:'골키퍼',icon:'🧤',do:'양팔 벌려 막기',pose:'armsSide'}]},
 {id:'body',title:'몸 카드',icon:'🖐️',rule:'부르는 곳을 두 손으로 짚어요. 머리 · 어깨 · 무릎',seatedRule:'부르는 곳을 두 손으로 짚어요. 머리 · 어깨 · 무릎',say:'부르는 곳을 두 손으로 짚어요!',
  signals:[{say:'머리',icon:'🖐️',do:'두 손을 머리에',pose:'armsUp'},{say:'어깨',icon:'🖐️',do:'두 손을 어깨에',pose:'armsSide'},{say:'무릎',icon:'🖐️',do:'두 손을 무릎에',pose:'squat'}]},
 {id:'step',title:'한 걸음 카드',icon:'👣',rule:'부르는 쪽으로 한 걸음만 가요. “제자리!”면 얼음!',seatedRule:'부르는 쪽으로 몸을 기울여요. “제자리!”면 얼음!',say:'부르는 쪽으로 한 걸음만 가요. 제자리는 얼음!',seatedSay:'부르는 쪽으로 몸을 기울여요. 제자리는 얼음!',
  signals:[{say:'왼쪽',icon:'⬅️',do:'왼쪽으로 한 걸음',seated:'왼쪽으로 기울이기',pose:'stepLeft'},{say:'오른쪽',icon:'➡️',do:'오른쪽으로 한 걸음',seated:'오른쪽으로 기울이기',pose:'stepRight'},{say:'제자리',icon:'⏹️',do:'얼음',pose:'freeze'}]},
 {id:'clap',title:'손뼉 카드',icon:'👏',rule:'부르는 수만큼 손뼉을 치고 딱 멈춰요.',seatedRule:'부르는 수만큼 손뼉을 치고 딱 멈춰요.',say:'부르는 수만큼 손뼉을 치고 딱 멈춰요!'},
];
/** say는 화면의 짧은 동작 이름, call은 소리로 부르는 말(이름과 같으면 비워 둔다). */
const MOVES:readonly {say:string;pose:Pose;seated:string;opposite:string;call?:string;seatedCall?:string}[]=[
 {say:'팔 위로',pose:'armsUp',seated:'팔 위로',opposite:'팔 아래로'},
 {say:'손뼉 두 번',pose:'clap',seated:'손뼉 두 번',opposite:'손 무릎에'},
 {say:'한 발 들기',pose:'oneLeg',seated:'한 발 살짝 들기',opposite:'두 발 딛기',call:'한 발 들어요',seatedCall:'한 발 살짝 들어요'},
 {say:'옆으로 한 걸음',pose:'stepRight',seated:'몸을 옆으로 기울이기',opposite:'제자리 그대로',seatedCall:'몸을 옆으로 기울여요'},
 {say:'무릎 살짝 굽히기',pose:'squat',seated:'허리 쭉 펴기',opposite:'쭉 서기',call:'무릎 살짝 굽혀요',seatedCall:'허리를 쭉 펴요'},
 {say:'양팔 옆으로',pose:'armsSide',seated:'양팔 옆으로',opposite:'팔 몸에 붙이기'},
];
const OPPOSITES:readonly {say:string;do:string;pose:Pose;seated?:string}[]=[
 {say:'위!',do:'팔을 아래로',pose:'armsDown'},{say:'아래!',do:'팔을 위로',pose:'armsUp'},
 {say:'크게!',do:'몸을 작게',pose:'squat'},{say:'작게!',do:'몸을 크게',pose:'armsSide'},
 {say:'앞으로!',do:'팔을 뒤로',pose:'armsDown'},{say:'멈춰!',do:'제자리 걷기',pose:'run',seated:'앉아서 발 구르기'},
];
/** 라운드 카드 순서: 연습 판은 출동, 본게임은 6신호마다 카드를 바꾸고(출동과 나머지 열 장 가운데 세 장, 그리고 차례를 판마다 seed로 고른다), 마지막 승부는 거꾸로. */
export const CARD_EVERY=6,NUMBER_CUE_SECONDS=8;
/** 한 판에 나오는 카드 수와, 본게임에 나올 수 있는 카드(마지막 승부의 거꾸로 카드는 뺀다). */
const CARDS_PER_PLAY=4,PLAY_CARDS=SIGNAL_CARDS.filter(c=>c.id!=='opposite');
/** 연습 판에서 익힌 출동 카드는 늘 들어가고, 나머지 세 장과 차례는 판마다 seed로 정한다. */
function dealCards(seed:number):readonly RuleCard[]{
 const rnd=seededRandom(seed*6781+43),mix=<T,>(list:readonly T[])=>{const deck=[...list];for(let k=deck.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[deck[k],deck[j]]=[deck[j],deck[k]];}return deck;};
 const [dispatch,...rest]=PLAY_CARDS;
 return mix([dispatch,...mix(rest).slice(0,CARDS_PER_PLAY-1)]);
}
export function cardFor(ctx:Pick<SignatureCueContext,'phase'|'index'|'seed'>):RuleCard{
 if(ctx.phase==='tutorial')return SIGNAL_CARDS[0];
 if(ctx.phase==='climax')return SIGNAL_CARDS[4];
 return pickCue(dealCards(ctx.seed),{seed:ctx.seed,phase:'play',index:Math.floor(ctx.index/CARD_EVERY)},9);
}
/** 이번 판 본게임에 나올 카드 네 장(차례대로). */
export const playCards=(seed:number):readonly RuleCard[]=>Array.from({length:CARDS_PER_PLAY},(_,i)=>cardFor({phase:'play',index:i*CARD_EVERY,seed}));
/** 함정의 답. 신호가 끝날 무렵에만 보인다(연습 판은 처음부터). */
const TRAP_ANSWER='“출동!”이 없었어요 → 그대로 멈추기!';
const isAnnounce=(ctx:SignatureCueContext)=>ctx.phase==='play'&&ctx.index%CARD_EVERY===0||(ctx.phase!=='play'&&ctx.index===0);

/** 깜짝 '거꾸로!'가 뜻이 있는 카드. */
const REVERSIBLE=new Set(['dispatch','bird-tree','opposite']);
export function signalCaptainCue(ctx:SignatureCueContext):SignatureCue{
 const card=cardFor(ctx),rule=ctx.seated?card.seatedRule:card.rule;
 // 숫자·신호등·동물 같은 카드에는 '반대로'가 뜻이 없다(무엇의 반대인지 알 수 없음): 깜짝 '거꾸로!'를 걸지 않는다.
 const noReverse=!REVERSIBLE.has(card.id);
 const block=noReverse?{blockEvents:['reverse'] as const}:{};
 if(isAnnounce(ctx))return {text:`${card.icon} ${card.title}`,sub:rule,tone:'calm',move:card.title,scorable:false,say:(ctx.seated?card.seatedSay:undefined)??card.say,listen:true,rule:true,...block};
 const r=(list:readonly unknown[],salt=0)=>pickCue(list,ctx,salt);
 const prefix=ctx.phase==='tutorial'?'지금 ':'';
 let cue:SignatureCue;
 switch(card.id){
  case 'dispatch':{
   const m=r(MOVES) as typeof MOVES[number];
   // 셋 중 하나는 '출동' 없이 나오는 함정 신호. 연습 판은 카드 안내 바로 뒤부터 세어, 처음 세 신호 안에 함정이 꼭 하나 나온다.
   const trap=pickCue([false,false,true],ctx.phase==='tutorial'?{...ctx,index:ctx.index-1}:ctx,5);
   const move=ctx.seated?m.seated:m.say,call=(ctx.seated?m.seatedCall:m.call)??move;
   const real=`${prefix}출동! ${move}!`;
   if(!trap)cue={text:real,sub:rule,move,pose:m.pose,say:`출동! ${call}!`};
   else if(ctx.phase==='tutorial')cue={text:`${move}!`,sub:'“출동!”이 없어요 → 그대로 멈춰요',move:'함정에서 멈추기',pose:'freeze',say:`${call}!`};
   // 본게임의 함정은 '출동!'이 없는 것 말고는 진짜 신호와 똑같다: 그 동작을 하는 그림까지 보여 주어 헷갈리게 하고, 답은 끝에 연다.
   else cue={text:`${move}!`,sub:rule,move:'함정에서 멈추기',pose:m.pose,say:`${call}!`,sizeAs:real,reveal:{sub:TRAP_ANSWER,pose:'freeze'}};
   break;
  }
  case 'bird-tree':{
   const bird=r([true,false,true,false,false,true]) as boolean;
   cue=bird?{text:`${prefix}새!`,sub:rule,icon:'🐦',move:'새',pose:'armsSide',say:'새!'}:{text:`${prefix}나무!`,sub:rule,icon:'🌳',move:'나무',pose:'armsUp',say:'나무!'};
   break;
  }
  case 'traffic':{
   const light=r(['초록','노랑','빨강']) as '초록'|'노랑'|'빨강';
   const map={초록:{tone:'go',icon:'🟢',do:ctx.seated?'발 구르기':'제자리 걷기',pose:'run'},노랑:{tone:'warn',icon:'🟡',do:'천천히',pose:'stand'},빨강:{tone:'stop',icon:'🔴',do:'멈춤',pose:'freeze'}} as const;
   const x=map[light];
   cue={text:`${x.icon} ${light}!`,sub:rule,tone:x.tone,move:`${light} · ${x.do}`,pose:x.pose,say:`${light}!`};
   break;
  }
  case 'number':{
   const n=r([2,3,4,2,3]) as number;
   // 걸어가 모이고 손을 잡을 시간을 준다(8초).
   cue={text:`${n}!`,sub:ctx.seated?`손가락 ${n}개를 높이 들어요`:`${n}명이 걸어가 모여 손을 잡거나 나란히 서요`,icon:'👥',move:`${n}명 모이기`,pose:'wave',seconds:NUMBER_CUE_SECONDS,say:ctx.seated?`손가락 ${nativeNum(n)} 개!`:`${nativeNum(n)} 명씩 모여요!`};
   break;
  }
  case 'clap':{
   const n=r([2,3,4,1,5]) as number;
   cue={text:`손뼉 ${n}번!`,sub:rule,icon:'👏',move:`손뼉 ${n}번`,pose:'clap',say:`손뼉 ${nativeNum(n)} 번!`};
   break;
  }
  case 'opposite':{
   const o=r(OPPOSITES) as typeof OPPOSITES[number],act=ctx.seated?o.seated??o.do:o.do;
   // 답이 열리기 전에는 어느 신호나 똑같이 서 있는 그림이다.
   cue={text:o.say,sub:rule,icon:'🔄',move:`${o.say} → ${act}`,pose:'stand',say:o.say,reveal:{sub:`반대로 → ${act}`,pose:o.pose}};
   break;
  }
  default:{
   const x=r(card.signals!) as NonNullable<RuleCard['signals']>[number];
   cue={text:`${x.say}!`,sub:rule,icon:x.icon,move:`${x.say} · ${ctx.seated?x.seated??x.do:x.do}`,pose:x.pose,say:`${x.say}!`};
  }
 }
 // 깜짝 '거꾸로!' 동안에는 반대로 움직인다(거꾸로 카드는 이미 반대라 그대로).
 if(ctx.reversed&&card.id!=='opposite'&&!noReverse)cue={...cue,sub:'🔄 거꾸로! 신호와 반대로 움직여요'};
 // 순서가 정해져 있지 않아 귀로 듣고 반응하는 놀이: 신호는 늘 읽는다.
 return {...cue,listen:true,...block};
}

export const signalCaptain=defineSignatureGame({
 id:'sig-signal-captain',ready:true,
 name:'신호 대장',emoji:'🚨',
 oneLine:'큰 화면의 신호를 보고 몸으로 따라 해요. 라운드마다 규칙 카드가 바뀌어요!',
 rules:['화면에 나오는 신호를 보고 몸으로 따라 해요.','규칙 카드 열두 장 가운데 다섯 장이 나와요. 카드가 바뀌면 새 규칙으로 해요. 속이는 말의 답은 신호 끝에 나와요.','마지막 승부까지 하면 끝나요. 세 번 넘게 안 속은 사람은 손을 들어요.'],
 concept:'신호를 보고 빨리 움직이기',
 reflection:'어떤 규칙 카드가 가장 헷갈렸나요? 왜 그랬을까요?',
 nextChallenge:'다음에는 신호 간격을 더 짧게 해서 도전해 봐요.',
 // 신호마다 점수를 누르면 한 판에 서른 번 가까이 눌러야 한다. 점수판은 겨루고 싶은 반만 켠다.
 scoreboard:'optional',
 handsUp:{ask:'🙋 세 번 넘게 안 속은 사람, 손!',say:'세 번 넘게 안 속은 사람, 손!',solo:'🙋 세 번 넘게 안 속았나요?'},
 scoringHint:'신호마다: 모두 맞힌 팀 +1 · 틀린 사람이 나온 팀 −1',
 seatedNote:'모든 신호를 앉은 채로 팔·손·발 구르기로 바꿔서 해요.',
 demo:[
  {pose:'stand',caption:'화면을 보고 기다려요'},{pose:'armsUp',caption:'“출동! 팔 위로!” → 팔을 번쩍!'},
  {pose:'freeze',caption:'“팔 위로!”(출동 없음) → 그대로 멈춤'},{pose:'armsSide',caption:'“새!” → 두 팔 벌려 날기'},
  {pose:'run',caption:'🟢 초록! → 제자리 걷기'},{pose:'freeze',caption:'🔴 빨강! → 멈춤'},
 ],
 timing:{demo:14,tutorial:30,play:120,climax:40,cueSeconds:4},
 teamsDefault:2,
 mergedFrom:['phone-play-001','phone-play-011','red_green','phone-play-101','exp-tablet-06'],
 cue:signalCaptainCue,
 orderKey:seed=>playCards(seed).map(c=>c.id).join(),
 // 마지막 승부는 '거꾸로 카드'라 깜짝 '거꾸로!'는 아무것도 바꾸지 못한다 → 빼고, 본게임에서만 쓴다.
 surprises:{play:['golden','reverse','freeze','speed'],climax:['golden','speed']},
 eventSay:{reverse:'이제 반대로 움직여요!'},
 // 기본 움직임 기술은 교육과정의 '스포츠' 영역이다. 지도안은 영역으로 성취기준을 찾으므로 번호와 같은 영역이어야 나온다.
 domain:'스포츠',subCategory:'반응·민첩 대표 게임',
 achievement:{code:'[4체02-03]',title:'움직임 요소에 따른 기본 움직임 기술',desc:'움직임 요소에 따른 기본 움직임 기술의 수행 방법을 파악하고 시도한다.'},
 spaces:['교실','체육관','다목적실','운동장'],minutes:5,players:{min:4,max:30},intensity:'보통',
 safetyTips:['옆 친구와 팔을 벌려도 닿지 않게 간격을 벌려요.','숫자 카드에서는 뛰지 말고 걸어서 모여요.'],
 teachingTips:['속은 친구도 빼지 않아요. 씩 웃고 다음 신호부터 다시 해요.','한 수업에 두 판이 알맞아요. ‘한 판 더’를 누르면 다른 카드가 나와요.','팀끼리 겨루고 싶으면 ‘더보기’에서 점수판을 켜요.'],
});
