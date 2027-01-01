import type {DropMove} from './types.js';

/** 모험의 한 장면. 물방울이 move를 하는 동안 학생도 따라 한다. alarm이면 그 사이 언제인가 '불빛이다!' 같은 일이 일어난다. */
export interface TaleScene {pics:readonly string[];cue:string;say:string;move:DropMove;seconds:number;alarm?:boolean;next:string|readonly TaleChoice[]}
export interface TaleChoice {emoji:string;label:string;to:string}
export interface TaleEnding {pics:readonly string[];title:string;say:string;move:DropMove}
export interface Tale {
 world:'night'|'kitchen'|'sea'|'space'|'valley';
 /** 갑자기 일어나는 일: 이때만 하는 동작. */alarm:{emoji:string;cue:string;say:string;move:DropMove;seconds:number};
 /** 첫 장면 후보. 판마다 하나를 고른다. */starts:readonly string[];
 scenes:Readonly<Record<string,TaleScene>>;endings:Readonly<Record<string,TaleEnding>>;
}
const go=(emoji:string,label:string,to:string):TaleChoice=>({emoji,label,to});

export const TALES:Readonly<Record<string,Tale>>={
 'solo-tale-museum':{
  world:'night',alarm:{emoji:'🔦',cue:'불빛이다! 멈춰!',say:'불빛이다! 멈춰!',move:'freeze',seconds:4},
  starts:['hall','garden'],
  scenes:{
   hall:{pics:['🏛️','🌙'],cue:'살금살금 들어가요',say:'박물관 문이 열렸어. 발소리가 안 나게 살금살금 걸어.',move:'sneak',seconds:14,alarm:true,next:[go('🦖','공룡 방','dino'),go('🖼️','그림 방','paint')]},
   garden:{pics:['🌳','🏛️'],cue:'까치발로 지나가요',say:'뒷마당이야. 낙엽이 바스락거리지 않게 까치발로 걸어.',move:'tiptoe',seconds:14,alarm:true,next:[go('🖼️','그림 방','paint'),go('🦖','공룡 방','dino')]},
   dino:{pics:['🦖','🦴'],cue:'공룡 뼈를 넘어가요',say:'바닥에 공룡 뼈가 가득해. 무릎을 높이 들어 하나씩 넘어가.',move:'stepOver',seconds:14,alarm:true,next:[go('🥚','커다란 알','egg'),go('🪜','높은 계단','stairs')]},
   paint:{pics:['🖼️','🎻'],cue:'그림 속 춤을 따라 해요',say:'그림 속 사람이 춤을 춰. 우리도 똑같이 흔들흔들.',move:'sway',seconds:14,alarm:true,next:[go('🚪','아주 작은 문','door'),go('🪞','거울 길','mirror')]},
   egg:{pics:['🥚','✨'],cue:'알을 살살 굴려요',say:'알 속에서 소리가 나! 두 손으로 살살 굴려 보자.',move:'rollPush',seconds:12,next:'baby'},
   stairs:{pics:['🪜','⭐'],cue:'높이높이 올라가요',say:'계단이 아주 높아. 손으로 잡으며 한 칸씩 올라가.',move:'climb',seconds:12,alarm:true,next:'roof'},
   door:{pics:['🚪','🕸️'],cue:'몸을 낮춰 지나가요',say:'문이 아주 작아. 몸을 낮추고 옆으로 지나가.',move:'duckUnder',seconds:12,alarm:true,next:'guard'},
   mirror:{pics:['🪞','💧'],cue:'거울 속 나에게 인사해요',say:'거울 속에 물방울이 또 있어! 팔을 크게 흔들어 봐.',move:'wave',seconds:12,next:'twin'},
  },
  endings:{
   baby:{pics:['🦕','🎩'],title:'아기 공룡이 모자를 쓰고 나왔어요!',say:'알이 깨지고 아기 공룡이 나왔어. 내 모자를 쓰고 있네! 너 가져. 잘 어울려.',move:'cheer'},
   roof:{pics:['🌟','🎩'],title:'지붕 위에서 모자를 찾았어요!',say:'지붕 꼭대기에 모자가 걸려 있어! 별도 아주 잘 보여.',move:'stretchTall'},
   guard:{pics:['👮','🎩'],title:'경비원이 모자를 돌려줬어요!',say:'어? 경비원 아저씨야! 모자를 찾아 두셨대. 고맙습니다!',move:'bow'},
   twin:{pics:['🪞','🎩'],title:'거울 친구가 모자를 건네줬어요!',say:'거울 속 물방울이 모자를 쏙 내밀었어. 거울 친구야, 고마워!',move:'star'},
  }},
};
/** 장면이 몇 초 지났을 때 갑자기 멈출지. 짧은 장면에는 한 번, 긴 장면에는 한두 번. 앞뒤로 숨 돌릴 틈을 둔다. */
export function alarmTimes(scene:Pick<TaleScene,'seconds'|'alarm'>,random:()=>number=Math.random):number[]{
 if(!scene.alarm)return [];
 const first=4+random()*3;
 return random()<.5&&scene.seconds-first>=7?[first,first+4+random()*(scene.seconds-first-6)]:[first+random()*2];
}
