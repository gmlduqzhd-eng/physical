import {seededRandom} from '../funLoop.js';
import {defineSignatureGame,nativeNum} from './define.js';
import type {SignatureCue,SignatureCueContext} from './types.js';

/**
 * 비밀 법칙 탐정: 탐정 모둠이 TV를 등지고 선 동안 화면이 나머지 아이들에게만 '비밀 법칙'을 5초 보여 준다.
 * 법칙이 가려지면 모두 그 법칙을 지키며 움직이고, 탐정이 돌아서서 보고 법칙을 맞힌다.
 * 판은 선생님이 단추로 넘긴다(맞혔어요·아니에요). 그래서 엔진의 신호는 늘 같은 한 줄이고, 판의 흐름은 아래 lawStep이 맡는다.
 * 엔진 신호·말·리모컨에는 법칙 글이 한 번도 실리지 않는다: 법칙은 lawScreen()의 law 칸에만, 보여 줄 때와 판이 끝났을 때만 있다.
 */
export interface SecretLaw {id:string;/** 화면에 5초 보이는 법칙 한 줄. */ text:string;/** 세 번 틀리면 보여 주는 한 줄. 어디를 볼지만 알려 준다. */ hint:string}
/**
 * 처음 내놓는 법칙. 보면 바로 드러나는 것만, 책상 사이 제자리에서 해도 되는 것만 둔다.
 * 빠르게 옮겨 다니기·바닥에 몸 대기·눈 가리기·친구 몸에 손대기·뒤로 걷기가 드는 법칙은 넣지 않는다.
 */
export const LAWS:readonly SecretLaw[]=[
 {id:'hands-high',text:'한 손은 늘 머리 위로 들어요',hint:'손이 어디에 있는지 봐요'},
 {id:'three-steps',text:'세 걸음 걷고 꼭 멈춰요',hint:'걸음 수를 세어 봐요'},
 {id:'hand-on-head',text:'한 손은 늘 머리 위에 올려요',hint:'두 손이 어디에 있는지 봐요'},
 {id:'heels-up',text:'발뒤꿈치를 들고 걸어요',hint:'발을 봐요'},
 {id:'elbows-in',text:'팔꿈치를 옆구리에 꼭 붙여요',hint:'팔이 몸에서 얼마나 떨어지는지 봐요'},
 {id:'hands-on-waist',text:'두 손을 허리에 올려요',hint:'두 손이 어디에 있는지 봐요'},
 {id:'slow',text:'아주 느리게만 움직여요',hint:'빠르기를 봐요'},
 {id:'knees-bent',text:'무릎을 굽힌 채로 움직여요',hint:'키가 어떻게 달라졌는지 봐요'},
 {id:'clap-stop',text:'멈출 때마다 손뼉을 한 번 쳐요',hint:'멈출 때 무엇을 하는지 봐요'},
 {id:'sideways',text:'옆으로만 걸어요',hint:'걷는 방향을 봐요'},
 {id:'fists',text:'두 손은 늘 주먹을 쥐어요',hint:'손 모양을 봐요'},
 {id:'wave',text:'친구와 눈이 마주치면 손을 흔들어요',hint:'친구를 만날 때 무엇을 하는지 봐요'},
 {id:'arm-straight',text:'한 팔은 늘 위로 쭉 뻗어요',hint:'팔 모양을 봐요'},
 {id:'small-steps',text:'걸음을 아주 작게 걸어요',hint:'걸음 크기를 봐요'},
 {id:'face-tv',text:'멈출 때마다 TV 쪽을 봐요',hint:'멈췄을 때 어디를 보는지 봐요'},
 {id:'head-tilt',text:'고개를 한쪽으로 기울여요',hint:'머리를 봐요'},
 {id:'palms-up',text:'손바닥이 늘 천장을 봐요',hint:'손바닥이 어디를 보는지 봐요'},
 {id:'arms-crossed',text:'두 팔을 가슴 앞에서 엇갈려요',hint:'팔 모양을 봐요'},
];
const LAW_BY_ID=new Map(LAWS.map(l=>[l.id,l]));
export const lawOf=(id:string)=>LAW_BY_ID.get(id)??LAWS[0];

/** 법칙이 화면에 떠 있는 시간(초). */
export const SHOW_SECONDS=5;
/** 이만큼 틀리면 힌트를 준다. 힌트를 보고도 틀리면 바로 알려 준다: 오래 끌면 움직이는 쪽이 먼저 지친다. */
export const HINT_AFTER=3;

/**
 * 이 판의 법칙 차례. 씨앗이 같으면 늘 같고, 한 번도 되풀이하지 않는다.
 * seen: 이 수업에서 이미 나온 법칙. 맨 뒤로 보내, 새 법칙이 남아 있는 동안에는 다시 나오지 않는다.
 */
export function lawOrder(seed:number,seen:readonly string[]=[]):readonly string[]{
 const rnd=seededRandom((seed>>>0)*2671+89),order=LAWS.map(l=>l.id);
 for(let k=order.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[order[k],order[j]]=[order[j],order[k]];}
 const old=new Set(seen);
 return [...order.filter(id=>!old.has(id)),...order.filter(id=>old.has(id))];
}

/** turn 탐정이 돌아서는 중 · show 법칙이 보이는 5초 · move 가리고 움직이며 맞히는 중 · answer 법칙을 알려 준 뒤. */
export type LawStep='turn'|'show'|'move'|'answer';
/** 끝난 판 하나. 남기는 것은 '몇 번 만에 맞혔나'뿐이다. tries 0은 알려 준 판. */
export interface LawRound {law:string;tries:number}
export interface LawGame {
 /** 이 판을 시작할 때 이미 나온 법칙(차례를 정하는 데만 쓴다). */ seen:readonly string[];
 /** 차례에서 지금 법칙의 자리. 들켜서 버린 법칙도 한 자리를 쓴다. */ at:number;
 step:LawStep;/** 지금 법칙에서 틀린 수. */ misses:number;
 /** 방금 들켜서 새 법칙을 뽑았는지(돌아서라는 말을 바꾼다). */ redrawn:boolean;
 rounds:readonly LawRound[];
}
export const newLawGame=(seen:readonly string[]=[]):LawGame=>({seen:[...seen],at:0,step:'turn',misses:0,redrawn:false,rounds:[]});
/** ready 탐정이 다 돌아섰다 · hide 5초가 지났다 · right 맞혔다 · wrong 틀렸다 · caught 탐정이 화면을 봤다 · next 다음 판. */
export type LawAction='ready'|'hide'|'right'|'wrong'|'caught'|'next';
export const currentLaw=(seed:number,g:LawGame):SecretLaw=>{const order=lawOrder(seed,g.seen);return lawOf(order[g.at%order.length]);};
export const hintShown=(g:LawGame)=>g.step==='move'&&g.misses>=HINT_AFTER;
/** 받을 수 없는 때의 명령은 그대로 돌려준다(단추가 꺼진 것과 같은 규칙). */
export function lawStep(seed:number,g:LawGame,action:LawAction):LawGame{
 const law=currentLaw(seed,g).id;
 switch(action){
  case 'ready':return g.step==='turn'?{...g,step:'show'}:g;
  case 'hide':return g.step==='show'?{...g,step:'move'}:g;
  case 'right':return g.step==='move'?{...g,step:'answer',rounds:[...g.rounds,{law,tries:g.misses+1}]}:g;
  case 'wrong':
   if(g.step!=='move')return g;
   return g.misses>=HINT_AFTER?{...g,step:'answer',rounds:[...g.rounds,{law,tries:0}]}:{...g,misses:g.misses+1};
  // 본 법칙은 버리고 다음 법칙으로 간다. 탐정은 다시 돌아서야 한다.
  case 'caught':return g.step==='show'||g.step==='move'?{...g,at:g.at+1,step:'turn',misses:0,redrawn:true}:g;
  case 'next':return g.step==='answer'?{...g,at:g.at+1,step:'turn',misses:0,redrawn:false}:g;
 }
}
/** 지금까지 화면에 나온 법칙(이 판에서 나온 것까지). 다음 판의 seen으로 쓴다. */
export function lawsSeen(seed:number,g:LawGame):string[]{
 const order=lawOrder(seed,g.seen),shown=g.step==='turn'?g.at:g.at+1;
 return [...new Set([...g.seen,...Array.from({length:shown},(_,i)=>order[i%order.length])])];
}
export const roundLine=(r:LawRound)=>r.tries>0?`${nativeNum(r.tries)} 번 만에 맞혔어요`:'법칙을 알려 줬어요';

export interface LawButton {action:LawAction;label:string;/** 가장 큰 단추. */ main?:boolean}
export interface LawScreen {
 step:LawStep;
 /** 큰 신호 칸. */ text:string;sub:string;icon:string;tone:'stop'|'go'|'gold'|'calm';
 /** 법칙 글. show와 answer에만 있다. 가린 동안(turn·move)에는 이 값이 아예 없다. */ law?:string;
 /** 법칙 카드 위의 한 줄. */ lawLabel?:string;
 hint?:string;
 /** 탐정이 틀린 수를 동그라미로 보여 줄 때의 한 줄. */ tries?:string;
 buttons:readonly LawButton[];
 /** 읽어 줄 말. 법칙을 가린 동안에는 법칙이 들어가지 않고, 보여 주는 5초에는 아무 말도 하지 않는다(탐정이 듣는다). */ say:string;
 /** 같은 말을 두 번 하지 않게 구분하는 이름. */ sayKey:string;
}
const CAUGHT:LawButton={action:'caught',label:'👀 탐정이 화면을 봤어요 · 새 법칙'};
/** 지금 화면에 실을 것 전부. 화면 부품은 이 값만 그린다. */
export function lawScreen(seed:number,g:LawGame):LawScreen{
 const law=currentLaw(seed,g),key=`law:${g.at}:${g.step}`,first=g.at===0&&!g.rounds.length;
 if(g.step==='turn')return {step:g.step,icon:'🙈',tone:'stop',text:'탐정은 뒤돌아요',
  sub:g.redrawn?'새 법칙을 뽑았어요. 탐정은 다시 TV를 등지고 서요':first?'탐정 모둠은 TV를 등지고 서요. 나머지는 TV를 봐요':'탐정 모둠을 바꿔요. 새 탐정은 TV를 등지고 서요',
  buttons:[{action:'ready',label:'🙈 다 돌아섰어요 · 법칙 보기',main:true}],
  say:g.redrawn?'새 법칙을 뽑았어요. 탐정은 다시 뒤돌아요.':first?'탐정은 뒤돌아요.':'탐정 모둠을 바꿔요. 새 탐정은 뒤돌아요.',sayKey:key};
 if(g.step==='show')return {step:g.step,icon:'🤫',tone:'stop',text:'탐정은 뒤돌아요',sub:`쉿, 눈으로만 읽어요. ${SHOW_SECONDS}초 뒤에 가려져요`,
  law:law.text,lawLabel:'비밀 법칙',buttons:[CAUGHT],say:'',sayKey:key};
 if(g.step==='move'){
  const hinted=hintShown(g),left=HINT_AFTER-g.misses;
  return {step:g.step,icon:'🕵️',tone:'go',text:'법칙을 지키며 움직여요',sub:'탐정은 돌아서서 봐요. 무슨 법칙일까요?',
   tries:hinted?'힌트를 보고 한 번 더 맞혀 봐요':g.misses?`${nativeNum(left)} 번 더 틀리면 힌트가 나와요`:'맞는지는 움직인 친구들이 알려 줘요',
   ...(hinted?{hint:law.hint}:{}),
   buttons:[{action:'right',label:'⭕ 맞혔어요',main:true},{action:'wrong',label:hinted?'🤷 모르겠어요 · 법칙 알려 주기':'❌ 아니에요'},CAUGHT],
   say:hinted?`힌트예요. ${law.hint}.`:'법칙을 가렸어요. 탐정은 돌아서서 맞혀 봐요.',sayKey:`${key}:${hinted?'hint':'go'}`};
 }
 const last=g.rounds[g.rounds.length-1],solved=!!last&&last.tries>0;
 return {step:g.step,icon:solved?'🎉':'💡',tone:'gold',text:solved?roundLine(last):'법칙을 알려 줄게요',sub:solved?'탐정에게 박수를 보내요':'어려운 법칙이었어요. 모두에게 박수를 보내요',
  law:law.text,lawLabel:'법칙은 이거였어요',buttons:[{action:'next',label:'▶ 다음 판 · 탐정 모둠 바꾸기',main:true}],
  say:solved?`${roundLine(last)}. 탐정에게 박수!`:`법칙을 알려 줄게요. ${law.text}.`,sayKey:key};
}

/** 엔진이 돌리는 신호. 화면 부품이 판마다 큰 칸을 바꿔 그리므로, 여기에는 법칙도 판의 흐름도 없다(리모컨에는 이 글만 간다). */
// 말은 첫 판의 첫 단계(돌아서기)와 같은 말·같은 이름이라, 화면 부품의 말과 겹쳐도 한 번만 나온다.
const HOLD:SignatureCue={text:'탐정 놀이',sub:'TV의 단추로 판을 넘겨요',icon:'🕵️',tone:'calm',say:'탐정은 뒤돌아요.',sayKey:'law:0:turn',scorable:false};
export function secretLawCue(ctx:SignatureCueContext):SignatureCue{
 if(ctx.phase!=='tutorial')return {...HOLD,seconds:ctx.state.timing.play};
 return ctx.index%2===0
  ?{text:'탐정 모둠을 정해요',sub:'한 모둠이 탐정이에요. 판마다 탐정 모둠을 바꿔요',icon:'🕵️',tone:'calm',scorable:false,say:'탐정 모둠을 정해요. 판마다 탐정 모둠을 바꿔요.',rule:true}
  :{text:'나머지는 비밀 법칙을 지켜요',sub:'탐정은 친구들이 움직이는 모습을 보고 법칙을 맞혀요',icon:'🤫',tone:'calm',scorable:false,say:'나머지는 비밀 법칙을 지키며 움직여요. 탐정은 보고 법칙을 맞혀요.',rule:true};
}

export const secretLaw=defineSignatureGame({
 id:'sig-secret-law',ready:true,hidesTime:true,
 name:'비밀 법칙 탐정',emoji:'🕵️',
 oneLine:'탐정이 뒤돈 사이에 비밀 법칙을 봐요. 모두 법칙대로 움직이면 탐정이 보고 맞혀요.',
 rules:['탐정 모둠이 TV를 등지고 서면, 나머지가 화면의 비밀 법칙을 5초 동안 봐요.','법칙이 가려지면 모두 법칙을 지키며 자리 둘레를 천천히 걸어요. 탐정은 돌아서서 보고 법칙을 말해요.','세 번 틀리면 힌트가 나와요. 맞히거나 법칙을 알려 주면 탐정 모둠을 바꿔요.'],
 concept:'움직임을 보고 규칙 찾기',
 reflection:'오늘 법칙은 몸의 어디에 대한 것이 많았나요? 어떤 법칙이 가장 찾기 어려웠나요?',
 nextChallenge:'다음에는 우리 모둠이 법칙을 하나 만들어서 탐정에게 내 봐요.',
 // 겨루는 점수도 빠지는 사람도 없다. 남기는 것은 몇 번 만에 맞혔나뿐이다.
 scoreboard:'none',teamsMin:1,
 handsUp:{ask:'🙋 법칙을 직접 만들어 보고 싶은 사람, 손!',say:'법칙을 직접 만들어 보고 싶은 사람, 손!',solo:'🙋 법칙을 직접 만들어 보고 싶나요?'},
 seatedNote:'앉은 채로 손과 팔, 고개로 법칙을 지켜요. 걷는 법칙은 발을 제자리에서 굴러요.',
 demo:[
  {pose:'stand',caption:'탐정 모둠은 TV를 등지고 서요'},{pose:'point',caption:'나머지는 화면의 비밀 법칙을 봐요'},
  {pose:'armsDown',caption:'법칙이 가려지면 법칙대로 움직여요'},{pose:'wave',caption:'탐정이 돌아서서 법칙을 맞혀요'},
 ],
 // 한 판(법칙 하나)이 1~2분이라 8분이면 네댓 모둠이 한 번씩 탐정을 한다. 판은 선생님이 넘기므로 마지막 승부는 없다.
 timing:{demo:12,tutorial:16,play:480,climax:0,cueSeconds:5},
 cue:secretLawCue,
 orderKey:seed=>lawOrder(seed).slice(0,5).join(),
 surprises:{play:[],climax:[]},
 domain:'표현',subCategory:'움직임 탐정 놀이',
 achievement:{code:'연계 확인 필요',title:'움직임을 보고 규칙 찾기',desc:'친구들의 움직임에서 같은 점을 찾아 말하고, 정한 규칙을 지키며 움직인다.'},
 grades:['3~4학년군','5~6학년군'],spaces:['교실','체육관','다목적실'],minutes:8,players:{min:6,max:30},intensity:'낮음',
 safetyTips:['자리 둘레에서 천천히 걸어서만 움직여요. 팔을 벌려도 친구와 책상에 닿지 않게 서요.','법칙을 지키느라 발밑을 놓치지 않게, 걸을 때는 앞을 봐요.'],
 teachingTips:['탐정이 화면을 봤으면 ‘탐정이 화면을 봤어요’를 눌러 새 법칙을 뽑아요.','탐정의 답이 맞는지는 움직인 친구들에게 물어봐요. 말이 조금 달라도 뜻이 같으면 맞힌 거예요.','탐정이 못 맞혀도 괜찮아요. 누구도 놀이에서 빠지지 않아요.','익숙해지면 아이들이 만든 법칙을 쪽지로 받아, 선생님이 탐정 몰래 보여 줘도 좋아요.'],
});
