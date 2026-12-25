import type {QuestMetadata} from './extendedMovementQuests.js';
import type {QuestRound,QuestSettings} from './movementQuests.js';

/**
 * 교실에서 책상에 앉은 채로 하는 공·도구 활동 네 가지. 비가 와도 반 전체가 한꺼번에 할 수 있다.
 * 배우는 것이 서로 다르다: 네트 넘기기(풍선 배구) · 힘 조절(컬링) · 협동(이어 치기) · 막기(컵 문).
 * 풍선은 바람에 날려 운동장에는 권하지 않는다.
 */
export const DESK_QUEST_IDS=['desk-balloon-volley','desk-beanbag-curling','desk-balloon-relay','desk-paper-ball-gate'] as const;
export type DeskQuestId=typeof DESK_QUEST_IDS[number];
export const isDeskQuest=(id:string):id is DeskQuestId=>(DESK_QUEST_IDS as readonly string[]).includes(id);

const BALLOON=['터진 풍선 조각은 바로 주워 버려요. 풍선은 선생님이 손 펌프로 미리 불어 두고, 입으로 나눠 불지 않아요.','고무(라텍스) 알레르기가 있으면 비치볼이나 비닐봉지 공으로 바꿔요.'] as const;
const DESK='가방은 치우고 모둠끼리 책상 하나만큼 떨어져요. 책상에 올라가거나 뛰지 않아요.';
/** 풍선은 닿지 않는 곳에 잘 떨어진다. 의자에서 몸을 뻗어 줍지 않게, 줍는 사람을 정해 둔다. */
const SIT='엉덩이를 의자나 바닥에 붙이고 쳐요. 떨어진 풍선은 가까운 한 사람이 걸어가서 주워요.';
interface DeskMeta extends QuestMetadata {equipment:string[];safety:string[];spaces:string[];people:'짝'|'모둠';subCategory:string;achievement:{code:string;title:string;desc:string}}
const NET={code:'[4체02-06]',title:'전략형 스포츠 기본 움직임',desc:'전략형 스포츠에 적합한 기본 움직임을 수행한다.'};
const meta=(m:Omit<DeskMeta,'setup'|'team'>):DeskMeta=>({...m,team:true,setup:`${m.equipment.join(' · ')} · 기기 내려놓기`});

export const DESK_QUEST_META:Record<DeskQuestId,DeskMeta>={
 'desk-balloon-volley':meta({name:'앉아서 하는 풍선 배구',emoji:'🏐',description:'테이프 선을 사이에 두고 마주 앉아, 두 사람이 이어 쳐서 두 번 만에 풍선을 넘겨요.',
  equipment:['풍선 2개(미리 불기, 하나는 여분) · 모둠당','종이테이프 선 1줄(두 편 가운데에 붙이기) · 모둠당'],
  rules:['선을 가운데 두고 두 편이 마주 앉아요.','두 번 만에 선 너머로 넘겨요. 첫 사람이 띄우고 둘째 사람이 넘겨요. 한 편이 한 사람이면 혼자 두 번 쳐요.','풍선이 떨어진 쪽의 상대가 1점! 5점을 먼저 얻으면 끝!'],
  alternative:'팔을 들기 어려우면 풍선을 책상에 놓고 밀어서 넘겨요.',easyLabel:'책상 위에서 밀어서 넘기기',minPlayers:3,startPlayers:4,maxPlayers:6,people:'모둠',spaces:['교실','체육관'],
  safety:[SIT,DESK,...BALLOON],subCategory:'교실체육 · 비 오는 날 네트 활동 (도구 활용)',achievement:NET}),
 'desk-beanbag-curling':meta({name:'콩주머니 컬링',emoji:'🥌',description:'콩주머니를 살살 밀어 테이프 과녁 가까이에 세우고, 어느 편이 더 가까운지 봐요.',
  equipment:['콩주머니 6개(3개에는 종이를 붙여 편 나누기) · 모둠당','테이프 과녁 1개(큰 네모 안에 작은 네모)와 미는 선 · 모둠당'],
  rules:['미는 선 뒤에서 두 편이 콩주머니를 하나씩 번갈아 밀어요.','세 개씩 다 밀면 모두 멈추고 과녁을 봐요.','한가운데에 가장 가까운 편이 1점! 차례를 바꿔 다시 해요.'],
  alternative:'앉아서 이어 붙인 책상 위로 콩주머니를 밀어요.',easyLabel:'책상 위에서 앉아서 밀기',minPlayers:3,startPlayers:4,maxPlayers:6,people:'모둠',spaces:['교실','체육관'],
  safety:['던지지 않고 바닥이나 책상에 붙여 밀어요. 다 밀고 멈춘 뒤에 걸어서 가져와요.',DESK],subCategory:'교실체육 · 비 오는 날 표적 활동 (조작 움직임)',achievement:{code:'[4체02-05]',title:'기술형 표적 활동 기본 움직임',desc:'기술형 스포츠에 적합한 기본 움직임을 수행한다.'}}),
 'desk-balloon-relay':meta({name:'풍선 이어 치기',emoji:'🎈',description:'둥글게 앉아 모두가 차례로 한 번씩 쳐서 풍선을 떨어뜨리지 않고 이어 가요.',
  equipment:['풍선 2개(미리 불기, 하나는 여분) · 모둠당'],
  rules:['4~6명이 둥글게 앉아 치는 차례를 정해요.','차례대로 한 번씩 치고, 몇 번 이었는지 함께 세어요.','떨어지면 하나부터 다시! 가장 많이 이은 수를 기억해요.'],
  alternative:'팔을 들기 어려우면 책상 위에서 풍선을 밀어 옆 사람에게 보내요.',easyLabel:'책상 위에서 밀어서 이어 가기',minPlayers:3,startPlayers:4,maxPlayers:6,people:'모둠',spaces:['교실','체육관'],
  safety:[SIT,DESK,...BALLOON],subCategory:'교실체육 · 비 오는 날 협력 활동 (조작 움직임)',achievement:{code:'[4체02-03]',title:'기본 움직임 기술 수행',desc:'움직임 요소에 따라 기본 움직임 기술을 수행한다.'}}),
 'desk-paper-ball-gate':meta({name:'종이공 컵 문 지키기',emoji:'🥤',description:'책상 위로 종이공을 굴려 건너편 종이컵 문에 넣고, 내 문은 손으로 막아요.',
  equipment:['종이공 3개(신문지를 단단히 뭉치기, 탁구공도 좋아요) · 짝당','종이컵 4개(문 하나에 2개씩) · 짝당'],
  rules:['마주 앉아 내 앞에 종이컵 두 개로 문을 세워요. 문은 손바닥 두 개 너비예요.','한 사람이 종이공을 세 번 굴려요. 건너편은 손을 무릎에 두었다가 공이 굴러오면 막아요.','문을 지나면 1점! 할 일을 바꿔 세 번 더 해요.'],
  alternative:'손을 뻗기 어려우면 공책을 문 옆에 세워 두었다가 공이 오면 밀어 막아요.',easyLabel:'공책을 밀어 문 막기',maxPlayers:2,people:'짝',spaces:['교실'],
  safety:['공은 책상 위로만 굴려요. 던지지 않아요. 바닥에 떨어진 공은 밟지 않게 바로 주워요.',DESK],subCategory:'교실체육 · 비 오는 날 막기 활동 (조작 움직임)',achievement:NET}),
};

/** 앉은 옆모습 그림에서 하는 동작과 든 물건. 모든 신호에 그림이 있게 신호 글과 함께 적는다. */
export type SeatAct='up'|'over'|'catch'|'push'|'block'|'look'|'swap'|'pick';
export type SeatThing='balloon'|/** 책상 위에서 미는 풍선 */'deskBalloon'|'ball'|/** 바닥에서 미는 콩주머니 */'bag'|/** 책상 위에서 미는 콩주머니 */'deskBag';
interface DeskCue {say:string;act:SeatAct;thing:SeatThing}
const CUES=new Map<string,DeskCue>();
/**
 * 신호 글(화면)과 소리 내어 읽을 말, 그림을 한 번에 적는다. 말을 따로 적지 않으면 신호 글을 그대로 읽는다.
 * 그림은 글로 찾으므로, 그림이 다르면 글도 달라야 한다(앉아서 하기도 자기 글을 쓴다).
 */
const cue=(text:string,act:SeatAct,thing:SeatThing,say=`${text}.`):string=>{CUES.set(text,{say,act,thing});return text;};
export const deskCue=(text:string):DeskCue|undefined=>CUES.get(text);

/** 작전마다 붙는 제목. */
const TITLES:Record<DeskQuestId,readonly [string,string,string]>={
 'desk-balloon-volley':['한 손으로 넘기기','두 손으로 넘기기','반대 손으로 넘기기'],
 'desk-beanbag-curling':['가운데로 살살','앞을 막아 세우기','밀어내고 들어가기'],
 'desk-balloon-relay':['손바닥으로 잇기','손등으로 잇기','팔꿈치로 잇기'],
 'desk-paper-ball-gate':['가운데로 굴리기','구석으로 굴리기','반대 손으로 하기'],
};
const two=(near:[string,string],far:[string,string])=>[{id:'near',label:near[0],detail:near[1]},{id:'far',label:far[0],detail:far[1]}];

/** 앉아서 하기(s.seated)는 모든 신호가 책상 위 그림이고, 걷거나 팔을 높이 드는 말이 없다. 주워 오는 일은 친구가 하거나 부탁한다. */
export function makeDeskQuest(id:DeskQuestId,round:number,s:QuestSettings,choice?:string):QuestRound{
 const far=choice==='far';
 const plan=(p:Pick<QuestRound,'goal'|'hint'|'choices'|'cues'|'confirmation'>):QuestRound=>({title:TITLES[id][round],cueMs:s.gentle?6000:5000,repeats:1,...p});
 switch(id){
  case 'desk-balloon-volley':{
   const hand=['한 손으로','두 손으로','반대 손으로'][round];
   if(s.seated)return plan({goal:`${hand} 밀어서 두 번 만에 넘기기`,hint:'풍선을 책상에 놓고 밀어요. 살살 밀면 같은 편이 이어 밀기 쉬워요.',
    choices:two(['선 가까이 앉기','조금만 밀어도 넘어가요.'],['선에서 한 팔 떨어져 앉기','더 길게 밀어야 해요.']),
    cues:s.practice?[cue(`풍선을 ${hand} 살살 밀어요`,'push','deskBalloon'),cue(far?'한 번 더 길게 밀어 선을 넘겨요':'한 번 더 밀어 선을 넘겨요','push','deskBalloon'),cue('떨어지면 주워 달라고 부탁해요','look','deskBalloon')]
     :[cue(`첫 사람이 ${hand} 살살 밀어요`,'push','deskBalloon'),cue(far?'둘째 사람이 선 너머로 길게 밀어요':'둘째 사람이 선 너머로 밀어요','push','deskBalloon'),
      cue('건너편 첫 사람도 살살 밀어요','push','deskBalloon'),cue('건너편 둘째 사람이 밀어 돌려보내요','push','deskBalloon'),
      cue('책상 위 풍선을 끝까지 봐요','look','deskBalloon'),cue('떨어지면 가까운 친구가 주워 줘요','look','deskBalloon')],
    confirmation:s.practice?'혼자 풍선을 밀어 선을 넘기는 연습을 했어요':'같은 편 두 사람이 한 번씩 밀어 풍선을 넘겼어요'});
   return plan({goal:`${hand} 쳐서 두 번 만에 넘기기`,hint:'의자에 앉은 채로 해요. 세게 치기보다 높이 띄우면 같은 편이 이어 치기 쉬워요.',
    choices:two(['선 가까이 앉기','조금만 쳐도 넘어가요.'],['선에서 한 팔 떨어져 앉기','더 높고 멀리 쳐야 해요.']),
    cues:s.practice?[cue(`${hand} 위로 톡 쳐요`,'up','balloon'),cue(far?'한 번 더 쳐서 멀리 보내요':'한 번 더 쳐서 앞으로 보내요','over','balloon'),cue('걸어가서 풍선을 주워 와요','pick','balloon')]
     :[cue(`첫 사람이 ${hand} 위로 톡 쳐요`,'up','balloon'),cue(far?'둘째 사람이 높고 멀리 넘겨요':'둘째 사람이 선 너머로 넘겨요','over','balloon'),
      cue('건너편 첫 사람도 위로 톡 쳐요','up','balloon'),cue('건너편 둘째 사람이 돌려보내요','over','balloon'),
      cue('엉덩이를 붙이고 풍선을 끝까지 봐요','look','balloon'),cue('떨어지면 가까운 사람이 걸어가서 주워요','pick','balloon')],
    confirmation:s.practice?'혼자 풍선을 띄우고 보내는 연습을 했어요':'같은 편 두 사람이 한 번씩 치고 풍선을 넘겼어요'});
  }
  case 'desk-beanbag-curling':{
   const goal=['과녁 가운데에 가깝게 세우기','과녁 앞을 막아 세우기',s.practice?'세워 둔 콩주머니를 밀어내기':'상대 콩주머니를 밀어내기'][round],confirmation=`힘을 바꿔 가며 콩주머니를 ${s.practice?'세 개':'세 개씩'} 밀고 과녁을 살폈어요`,knock=round===2;
   if(s.seated)return plan({goal,confirmation,hint:'콩주머니를 책상에 붙여 밀어요. 방금 멈춘 곳을 보고 힘을 조금씩 바꿔요.',
    choices:two(['과녁을 가깝게 두기','책상 두 개만큼 앞에 둬요.'],['과녁을 멀리 두기','책상 세 개만큼 앞이라 더 길게 밀어요.']),
    cues:s.practice?[cue(['책상 과녁 가운데로 살살 밀어요','책상 과녁 앞에 하나 세워 둬요','책상 과녁에 하나를 먼저 세워요'][round],'push','deskBag'),
      cue(knock?far?'책상 위로 두 개를 길게 밀어 맞혀요':'책상 위로 두 개를 밀어 맞혀요':far?'앉아서 두 개를 더 길게 밀어요':'앉아서 두 개를 더 밀어요','push','deskBag'),
      cue('책상 과녁에 얼마나 가까운지 봐요','look','deskBag'),cue('콩주머니를 모아 달라고 부탁해요','look','deskBag')]
     :[cue(['첫 편이 책상 과녁으로 살살 밀어요','첫 편이 책상 과녁 앞을 막아 세워요','첫 편이 책상 과녁에 하나를 세워요'][round],'push','deskBag'),
      cue(knock?far?'둘째 편이 길게 밀어 톡 맞혀요':'둘째 편이 살짝 밀어 톡 맞혀요':far?'둘째 편도 책상 위로 길게 밀어요':'둘째 편도 책상 위로 하나를 밀어요','push','deskBag'),
      cue('앉아서 세 개씩 번갈아 밀어요','push','deskBag'),cue('멈추고 책상 위 과녁을 봐요','look','deskBag'),
      cue('책상 과녁에 가장 가까운 편을 찾아요','look','deskBag'),cue('친구가 콩주머니를 모아 줘요','look','deskBag')]});
   return plan({goal,confirmation,hint:'콩주머니를 바닥에 붙여 밀어요. 방금 멈춘 곳을 보고 힘을 조금씩 바꿔요.',
    choices:two(['가까운 선에서 밀기','세 걸음쯤 떨어져요.'],['한 걸음 뒤에서 밀기','더 길게 밀어야 해요.']),
    // 세 번째 작전은 앞 작전에서 콩주머니를 다 가져온 뒤라, 밀어낼 것을 먼저 세운다.
    cues:s.practice?[cue(['과녁 가운데로 살살 밀어요','과녁 앞에 하나 세워 둬요','과녁에 하나를 먼저 세워요'][round],'push','bag'),
      cue(knock?far?'한 걸음 뒤에서 두 개로 밀어내요':'나머지 두 개로 살짝 밀어내요':far?'한 걸음 뒤에서 두 개 더 밀어요':'콩주머니를 두 개 더 밀어요','push','bag'),
      cue('과녁에 얼마나 가까운지 봐요','look','bag'),cue('걸어가서 콩주머니를 가져와요','pick','bag')]
     :[cue(['첫 편이 과녁 가운데로 살살 밀어요','첫 편이 과녁 앞에 세워 길을 막아요','첫 편이 과녁에 하나를 세워요'][round],'push','bag'),
      cue(knock?far?'둘째 편이 한 걸음 뒤에서 밀어내요':'둘째 편이 그것을 살짝 밀어내요':far?'둘째 편도 한 걸음 뒤에서 밀어요':'둘째 편도 하나를 밀어요','push','bag'),
      cue('세 개씩 다 밀 때까지 번갈아 밀어요','push','bag'),cue('다 밀었으면 멈추고 과녁을 봐요','look','bag'),
      cue('한가운데에 가장 가까운 편을 찾아요','look','bag'),cue('걸어가서 콩주머니를 가져와요','pick','bag')]});
  }
  case 'desk-balloon-relay':{
   const part=['손바닥으로','손등으로','팔꿈치로'][round];
   if(s.seated)return plan({goal:`${part} 이어서 밀기`,hint:'세게 밀기보다 다음 사람 손 앞으로 천천히 보내는 것이 좋아요.',
    choices:two(['가깝게 둘러앉기','손을 조금만 뻗어도 닿아요.'],['책상을 하나 더 붙이기','더 길게 밀어야 이어져요.']),
    cues:s.practice?[cue(`혼자 ${part} 살살 밀어요`,'push','deskBalloon'),cue(far?'길게 밀고 반대쪽 손으로 또 밀어요':'반대쪽 손으로 막고 또 밀어요','push','deskBalloon'),cue('몇 번 밀었는지 세어 봐요','look','deskBalloon')]
     :[cue(`첫 사람이 ${part} 살살 밀어요`,'push','deskBalloon'),cue(far?'옆 사람에게 길게 밀어 보내요':'옆 사람에게 살살 밀어 보내요','push','deskBalloon'),
      cue('다음 사람은 책상 위에 손을 둬요','block','deskBalloon'),cue('밀 때마다 함께 수를 세어요','push','deskBalloon'),cue('모두 한 번씩 밀면 한 바퀴예요','push','deskBalloon'),
      cue('떨어지면 친구가 줍고 하나부터 세어요','look','deskBalloon','떨어지면 친구가 주워 줘요. 하나부터 다시 세어요.')],
    confirmation:s.practice?'혼자 풍선을 이어 밀고 횟수를 세었어요':'모두 한 번씩 밀고 함께 횟수를 세었어요'});
   return plan({goal:`${part} 이어서 치기`,hint:'잘 치는 것보다 다음 사람이 치기 쉽게 높이 띄우는 것이 좋아요.',
    choices:two(['가깝게 둥글게 앉기','팔을 조금만 뻗어도 닿아요.'],['한 걸음 넓게 앉기','더 높이 띄워야 이어져요.']),
    cues:s.practice?[cue(`혼자 ${part} 위로 톡 쳐요`,'up','balloon'),cue(far?'더 높이 띄우고 또 쳐요':'떨어지기 전에 또 쳐요','up','balloon'),cue('몇 번 이었는지 세어 봐요','look','balloon')]
     :[cue(`첫 사람이 ${part} 톡 쳐요`,'up','balloon'),cue(far?'옆 사람에게 높이 띄워 보내요':'옆 사람에게 살짝 보내요','over','balloon'),
      cue('다음 사람은 칠 준비를 해요','catch','balloon'),cue('이을 때마다 함께 수를 세어요','up','balloon'),cue('모두 한 번씩 치면 한 바퀴예요','over','balloon'),
      cue('떨어지면 한 사람이 줍고 하나부터 세어요','pick','balloon','떨어지면 가까운 한 사람이 걸어가서 주워요. 하나부터 다시 세어요.')],
    confirmation:s.practice?'혼자 풍선을 이어 치고 횟수를 세었어요':'모두 한 번씩 치고 함께 횟수를 세었어요'});
  }
  case 'desk-paper-ball-gate':{
   const aim=cue(['종이공을 문 가운데로 굴려요','종이공을 문 구석으로 굴려요','종이공을 반대 손으로 굴려요'][round],'push','ball'),swap=()=>cue('세 번 굴리면 할 일을 바꿔요','swap','ball','세 번 굴렸으면 서로 할 일을 바꿔요.');
   const choices=two(['컵 문을 넓게','손바닥 두 개가 들어가요.'],['컵 문을 좁게','손바닥 하나가 들어가요.']);
   if(s.practice)return plan({goal:['문 가운데로 굴리기','문 구석을 노리고 끝까지 보기','반대 손으로 굴리기'][round],hint:'공은 책상에 붙여 굴려요. 컵이 쓰러지면 다시 세우고 살살 굴려요.',choices,
    cues:[aim,cue(far?'좁은 문을 지나는지 끝까지 봐요':'넓은 문을 지나는지 끝까지 봐요','look','ball'),s.seated?cue('종이공을 주워 달라고 부탁해요','look','ball'):cue('걸어가서 종이공을 주워요','pick','ball')],
    confirmation:'종이공을 굴려 컵 문을 지나게 했어요'});
   if(s.seated)return plan({goal:['문 가운데로 굴리고 공책으로 막기','구석을 노리고 끝까지 보기','반대 손으로 굴리고 공책으로 막기'][round],hint:'공은 책상에 붙여 굴려요. 공책은 문 옆에 세워 두었다가 공이 오면 밀어요.',choices,
    cues:[aim,cue(far?'공이 오면 공책을 조금만 밀어 막아요':'공이 오면 공책을 밀어 막아요','block','ball'),cue('막은 공은 책상 위에 모아 둬요','look','ball'),swap(),
      cue('이번에는 건너편이 굴려요','push','ball'),cue('공이 오는 쪽으로 공책을 밀어요','block','ball')],
    confirmation:'굴리기와 막기를 둘 다 해 봤어요'});
   return plan({goal:['문 가운데로 굴리고 손바닥으로 막기','구석을 노리고 끝까지 보기','반대 손으로 굴리고 막기'][round],hint:'공은 책상에 붙여 굴려요. 막는 사람은 손을 문 안에 두고 기다리지 않아요. 무릎에 두었다가 공이 오면 막아요.',choices,
    cues:[aim,cue(far?'건너편은 공이 오면 손끝으로 막아요':'건너편은 공이 오면 손바닥으로 막아요','block','ball'),cue('막은 공은 두 손으로 잡아요','catch','ball'),swap(),
      cue('이번에는 건너편이 굴려요','push','ball'),cue('공이 오는 쪽으로 손을 옮겨 막아요','block','ball')],
    confirmation:'굴리기와 막기를 둘 다 해 봤어요'});
  }
 }
}
// 신호 글마다 읽을 말과 그림을 미리 다 적어 둔다(그림·말을 찾을 때 미션을 먼저 만들지 않아도 되게).
for(const id of DESK_QUEST_IDS)for(const round of [0,1,2])for(const choice of ['near','far'])for(const seated of [false,true])for(const practice of [false,true])makeDeskQuest(id,round,{seated,practice,gentle:true,players:4},choice);
