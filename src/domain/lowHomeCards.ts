import type {LowMove} from './lowPlays';

/**
 * 집에서 한 가지(1~2학년): 준비물 없이 5분 안에 하는 인쇄 카드.
 * 숙제가 아니다. 함께할 사람이 없어도 할 수 있게 모든 카드에 혼자 하는 방법을 둔다. 이름·기록은 받지 않는다.
 */
export interface HomeCard {id:string;name:string;emoji:string;move:LowMove;steps:readonly [string,string,string];/** 혼자이거나 못 하는 상황일 때. */alone:string;safety:string}
export const HOME_CARDS:readonly HomeCard[]=[
 {id:'mirror',name:'거울 놀이',emoji:'🪞',move:'sway',
  steps:['둘이 마주 보고 서요.','한 사람이 천천히 움직여요.','거울처럼 따라 하고, 바꿔요.'],alone:'진짜 거울을 보고 해요.',safety:'서로 부딪히지 않게 한 걸음 떨어져요.'},
 {id:'clap',name:'손뼉 이어 치기',emoji:'👏',move:'clap',
  steps:['한 사람이 손뼉을 쳐요. 짝, 짝짝!','다른 사람이 똑같이 쳐요.','조금씩 길게 이어 봐요.'],alone:'무릎과 손뼉을 번갈아 쳐요.',safety:'늦은 밤에는 손가락으로 살살 쳐요.'},
 {id:'balance',name:'한 발로 함께 서기',emoji:'🦩',move:'oneLeg',
  steps:['손을 잡고 나란히 서요.','한 발을 살짝 들어요.','다섯까지 세고 발을 바꿔요.'],alone:'벽을 살짝 짚어요.',safety:'미끄러운 양말은 벗고, 모서리에서 떨어져요.'},
 {id:'animal',name:'동물 걸음으로 가기',emoji:'🐧',move:'waddle',
  steps:['방에서 거실까지 갈 거예요.','펭귄, 곰, 고양이 가운데 골라요.','그 동물처럼 천천히 걸어요.'],alone:'세 동물을 모두 해 봐요.',safety:'달리지 않아요. 바닥의 물건을 먼저 치워요.'},
 {id:'slow',name:'세상에서 가장 느린 걸음',emoji:'🐢',move:'slowWalk',
  steps:['방 끝에 나란히 서요.','아주아주 천천히 걸어요.','멈추지 않고 끝까지 가요.'],alone:'노래 한 곡 동안 걸어요.',safety:'뒤로 걷지 않아요.'},
 {id:'letters',name:'몸으로 글자 만들기',emoji:'✏️',move:'strokeA',
  steps:['ㅏ, ㅜ, ㅇ 가운데 골라요.','몸으로 글자를 만들어요.','무슨 글자인지 맞혀요.'],alone:'내 이름의 첫 글자를 만들어요.',safety:'팔을 벌려도 닿지 않는 곳에서 해요.'},
 {id:'highfive',name:'여러 가지 하이파이브',emoji:'🙌',move:'highFive',
  steps:['손바닥을 살짝 마주 대요.','높이, 낮게, 팔꿈치로도 해요.','우리만의 인사를 만들어요.'],alone:'내 두 손으로 해요.',safety:'세게 치지 않아요. 싫으면 손만 흔들어요.'},
 {id:'tidy',name:'다섯 개 제자리 놀이',emoji:'🧺',move:'pickUp',
  steps:['방에서 물건 다섯 개를 찾아요.','무릎을 굽혀 하나씩 주워요.','제자리에 놓고 손뼉 쳐요.'],alone:'똑같이 할 수 있어요.',safety:'무겁거나 깨지는 물건은 어른이 옮겨요.'},
 {id:'morning',name:'아침 기지개',emoji:'🌞',move:'stretchTall',
  steps:['일어나서 발을 바닥에 붙여요.','두 팔을 위로 쭉 뻗어요.','천천히 내리며 숨을 쉬어요.'],alone:'똑같이 할 수 있어요.',safety:'아프지 않을 만큼만 늘려요.'},
 {id:'breath',name:'등 대고 숨쉬기',emoji:'🌬️',move:'balloonArms',
  steps:['등을 맞대고 편하게 앉아요.','천천히 숨을 쉬어요.','등이 움직이는 걸 느껴요.'],alone:'배에 손을 올려요.',safety:'숨은 참지 않아요.'},
 {id:'hug',name:'잠들기 전 토닥토닥',emoji:'🌙',move:'selfHug',
  steps:['두 팔로 나를 안아요.','어깨를 살살 토닥여요.','오늘 좋았던 일을 말해요.'],alone:'마음속으로 말해요.',safety:'말하고 싶지 않으면 안 해도 돼요.'},
 {id:'walk',name:'동그라미 찾기 산책',emoji:'🔍',move:'march',
  steps:['어른과 함께 집 근처를 걸어요.','동그란 것 세 개를 찾아요.','무엇을 찾았는지 이야기해요.'],alone:'밖에 못 나가면 집 안에서 찾아요.',safety:'꼭 어른과 함께 가고, 찻길에서는 손을 잡아요.'},
];
export const CARDS_PER_SHEET=4;
/** 인쇄할 종이: 한 장에 네 칸. same이면 카드 하나로 한 장을 채워 반 전체에 나눠 줄 수 있다. */
export function homeCardSheets(ids:readonly string[],same:boolean):HomeCard[][]{
 const cards=HOME_CARDS.filter(c=>ids.includes(c.id));
 if(same)return cards.map(c=>Array.from({length:CARDS_PER_SHEET},()=>c));
 return Array.from({length:Math.ceil(cards.length/CARDS_PER_SHEET)},(_,i)=>cards.slice(i*CARDS_PER_SHEET,(i+1)*CARDS_PER_SHEET));
}
