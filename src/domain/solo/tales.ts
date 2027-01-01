import type {DropMove} from './types.js';

/** 모험의 한 장면. 물방울이 move를 하는 동안 학생도 따라 한다. alarm이면 그 사이 언제인가 '불빛이다!' 같은 일이 일어난다. */
export interface TaleScene {pics:readonly string[];cue:string;say:string;move:DropMove;seconds:number;alarm?:boolean;next:string|readonly TaleChoice[]}
export interface TaleChoice {emoji:string;label:string;to:string}
export interface TaleEnding {pics:readonly string[];title:string;say:string;move:DropMove}
export interface Tale {
 /** 배경 빛깔. */world:'night'|'kitchen'|'sea'|'space'|'valley';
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
 'solo-tale-kitchen':{
  world:'kitchen',alarm:{emoji:'👣',cue:'거인이다! 숨어!',say:'쿵! 거인이 온다! 작게 웅크려 숨어!',move:'small',seconds:4},
  starts:['table','sink'],
  scenes:{
   table:{pics:['🥄','🍽️'],cue:'숟가락 다리를 건너요',say:'식탁 위에 숟가락 다리가 놓여 있어. 두 팔을 벌리고 한 줄로 천천히 건너.',move:'footWalk',seconds:14,alarm:true,next:[go('🍯','꿀단지','honey'),go('🧀','치즈 산','cheese')]},
   sink:{pics:['🚰','🫧'],cue:'비눗방울을 헤치고 가요',say:'설거지통이야! 비눗방울이 가득해. 헤엄치듯 두 팔로 헤치고 가.',move:'swim',seconds:14,alarm:true,next:[go('🧀','치즈 산','cheese'),go('🍯','꿀단지','honey')]},
   honey:{pics:['🍯','🐝'],cue:'끈적한 꿀 위를 걸어요',say:'바닥이 온통 꿀이야. 발이 쩍쩍 붙어! 무릎을 높이 들어 천천히 떼어 봐.',move:'stepOver',seconds:14,alarm:true,next:[go('🫖','주전자','teapot'),go('🎂','케이크','cake')]},
   cheese:{pics:['🧀','🐭'],cue:'치즈 구멍을 지나가요',say:'치즈에 구멍이 뻥 뚫렸네. 몸을 낮추고 쏙 지나가.',move:'duckUnder',seconds:14,alarm:true,next:[go('🐭','생쥐의 집','mouse'),go('🧂','소금 눈밭','salt')]},
   teapot:{pics:['🫖','♨️'],cue:'김을 타고 떠올라요',say:'주전자에서 김이 폴폴 나. 두 팔을 펴고 둥실둥실 떠올라 보자.',move:'float',seconds:12,next:'window'},
   cake:{pics:['🎂','🍓'],cue:'케이크를 기어올라요',say:'케이크는 삼 층이야. 손으로 잡고 발로 딛고 기어올라.',move:'climb',seconds:12,alarm:true,next:'party'},
   mouse:{pics:['🐭','🚪'],cue:'살금살금 따라가요',say:'생쥐가 따라오래. 발뒤꿈치를 들고 살금살금.',move:'sneak',seconds:12,alarm:true,next:'friend'},
   salt:{pics:['🧂','⛄'],cue:'소금 눈을 굴려요',say:'소금이 눈처럼 쌓였어. 두 손으로 동그랗게 굴려 보자.',move:'rollPush',seconds:12,next:'giant'},
  },
  endings:{
   window:{pics:['🪟','🌤️'],title:'김을 타고 창밖으로 나왔어요!',say:'김을 타고 창문 밖으로 슝! 집에 왔어. 정말 시원하다.',move:'glide'},
   party:{pics:['🎂','🎉'],title:'케이크 꼭대기에서 잔치를 열었어요!',say:'꼭대기에 딸기가 있어! 오늘은 우리 생일이 아니지만 잔치다!',move:'cheer'},
   friend:{pics:['🐭','🧀'],title:'생쥐가 지름길을 알려 줬어요!',say:'생쥐네 집 뒷문이 바로 우리 집이었어. 생쥐야, 다음에 또 놀자!',move:'wave'},
   giant:{pics:['🧑‍🍳','💧'],title:'거인은 사실 다정한 요리사였어요!',say:'거인이 소금 눈사람을 보고 웃었어. 우리를 손바닥에 태워 집까지 데려다줬지!',move:'bow'},
  }},
 'solo-tale-ship':{
  world:'sea',alarm:{emoji:'🌊',cue:'큰 파도다! 버텨!',say:'큰 파도다! 무릎을 굽히고 버텨!',move:'brace',seconds:4},
  starts:['deck','fog'],
  scenes:{
   deck:{pics:['⛵','🌬️'],cue:'돛줄을 당겨요',say:'바람이 분다! 두 손으로 돛줄을 영차영차 당겨.',move:'tug',seconds:14,alarm:true,next:[go('🏝️','작은 섬','isle'),go('🌩️','먹구름 속','storm')]},
   fog:{pics:['⛵','🌫️'],cue:'안개 속을 살펴요',say:'안개가 자욱해. 이마에 손을 얹고 이쪽저쪽 살펴봐.',move:'look',seconds:14,alarm:true,next:[go('🌩️','먹구름 속','storm'),go('🏝️','작은 섬','isle')]},
   isle:{pics:['🏝️','🦀'],cue:'게처럼 옆으로 걸어요',say:'섬에 내렸어. 모래가 뜨거워! 게처럼 옆으로 총총 걸어.',move:'crab',seconds:14,next:[go('🗝️','낡은 상자','chest'),go('🐢','커다란 거북','turtle')]},
   storm:{pics:['🌩️','⛵'],cue:'기우뚱! 한 발로 버텨요',say:'배가 기우뚱해! 두 팔을 벌리고 한 발로 중심을 잡아.',move:'oneLeg',seconds:12,alarm:true,next:[go('🐋','고래 소리','whale'),go('💡','반짝이는 불빛','light')]},
   chest:{pics:['🗝️','📦'],cue:'상자를 영차 들어요',say:'상자가 모래에 묻혔어. 무릎을 굽혔다가 영차 들어 올려.',move:'lift',seconds:12,next:'treasure'},
   turtle:{pics:['🐢','🌊'],cue:'거북 등에서 헤엄쳐요',say:'거북이 태워 준대! 팔을 저으며 함께 헤엄치자.',move:'swim',seconds:12,alarm:true,next:'sea'},
   whale:{pics:['🐋','🎵'],cue:'고래 노래에 흔들흔들',say:'고래가 노래를 불러. 몸을 천천히 흔들며 대답해 줘.',move:'sway',seconds:12,next:'song'},
   light:{pics:['💡','⛵'],cue:'불빛을 향해 노를 저어요',say:'저기 불빛이 보여! 두 팔로 노를 힘껏 저어.',move:'tug',seconds:12,alarm:true,next:'lighthouse'},
  },
  endings:{
   treasure:{pics:['🎁','✨'],title:'상자에서 조개 피리가 나왔어요!',say:'상자 안에 조개 피리가 있었어. 부니까 비가 그치고 무지개가 떴어!',move:'rainbow'},
   sea:{pics:['🐢','🏠'],title:'거북이 집 앞까지 데려다줬어요!',say:'거북은 바다에서 가장 느리지만 길은 한 번도 안 잃어버린대. 고마워, 거북아!',move:'wave'},
   song:{pics:['🐋','🌈'],title:'고래가 파도를 잠재웠어요!',say:'고래 노래에 파도가 잠들었어. 우리도 가만히 숨을 쉬어 보자.',move:'breathe'},
   lighthouse:{pics:['🗼','💧'],title:'등대에 무사히 닿았어요!',say:'등대지기 물방울이 기다리고 있었어. 잘 왔어! 정말 씩씩했어.',move:'cheer'},
  }},
 'solo-tale-space':{
  world:'space',alarm:{emoji:'⚡',cue:'전기가 나갔다! 멈춰!',say:'앗, 전기가 나갔다! 로봇처럼 그대로 멈춰!',move:'freeze',seconds:4},
  starts:['dock','garden'],
  scenes:{
   dock:{pics:['🛰️','🔧'],cue:'둥둥 떠서 들어가요',say:'우주에서는 몸이 둥둥 떠. 두 팔을 펴고 천천히 들어가.',move:'float',seconds:14,alarm:true,next:[go('📡','고장 난 안테나','antenna'),go('🤖','멈춘 로봇','robot')]},
   garden:{pics:['🛰️','🪴'],cue:'우주 꽃에 물을 줘요',say:'우주 정원이야. 꽃이 목말라 보여. 물뿌리개로 이쪽저쪽 뿌려 줘.',move:'hose',seconds:14,alarm:true,next:[go('🤖','멈춘 로봇','robot'),go('📡','고장 난 안테나','antenna')]},
   antenna:{pics:['📡','⭐'],cue:'내 몸이 안테나! 높이높이',say:'안테나가 부러졌어. 네 몸으로 안테나가 되어 줘! 두 팔을 하늘 높이 쭉.',move:'stretchTall',seconds:12,alarm:true,next:[go('👽','이상한 신호','signal'),go('☄️','별똥별','comet')]},
   robot:{pics:['🤖','🔩'],cue:'로봇에게 걷는 법을 알려 줘요',say:'로봇이 걷는 법을 잊었대. 삐걱삐걱, 로봇처럼 걸어서 알려 줘.',move:'robot',seconds:14,alarm:true,next:[go('⚙️','커다란 톱니','gear'),go('🎵','음악 단추','dance')]},
   signal:{pics:['👽','📻'],cue:'몸으로 인사해요',say:'누가 인사를 보냈어! 팔을 크게 흔들어 대답하자.',move:'wave',seconds:12,next:'friend'},
   comet:{pics:['☄️','🌌'],cue:'별똥별을 타고 미끄러져요',say:'별똥별이 지나간다! 무릎을 살짝 굽히고 쭉 미끄러지듯 타.',move:'glide',seconds:12,alarm:true,next:'earth'},
   gear:{pics:['⚙️','🔧'],cue:'톱니를 영차 밀어요',say:'톱니가 꽉 끼었어. 두 손으로 영차영차 밀어 돌려.',move:'pushRoll',seconds:12,alarm:true,next:'fixed'},
   dance:{pics:['🎵','🤖'],cue:'로봇과 콩콩 뛰어요',say:'음악이 나오니까 로봇이 신났어! 같이 콩콩 뛰자.',move:'hop',seconds:12,next:'party'},
  },
  endings:{
   friend:{pics:['👽','🤝'],title:'우주 친구가 답장을 보냈어요!',say:'삐리리! 반갑다는 뜻이래. 우주 친구가 생겼어!',move:'star'},
   earth:{pics:['🌍','💧'],title:'별똥별을 타고 지구로 돌아왔어요!',say:'슝! 구름을 지나서 지구에 쏙. 다녀왔습니다!',move:'bow'},
   fixed:{pics:['🛰️','✨'],title:'우주 정거장이 다시 움직여요!',say:'톱니가 돌아가니까 불이 모두 켜졌어! 네 덕분이야, 고마워.',move:'cheer'},
   party:{pics:['🤖','🪩'],title:'로봇이 춤을 배웠어요!',say:'로봇이 이제 걷는 것보다 춤을 더 잘 춰. 또 가르쳐 달래!',move:'sway'},
  }},
 'solo-tale-egg':{
  world:'valley',alarm:{emoji:'💨',cue:'바람이다! 알을 안아!',say:'센 바람이다! 알을 꼭 안고 웅크려!',move:'hugBall',seconds:4},
  starts:['forest','hill'],
  scenes:{
   forest:{pics:['🥚','🌲'],cue:'거인 걸음으로 걸어요',say:'알을 둥지까지 데려다주자. 나무뿌리가 많아. 거인처럼 큰 걸음으로 천천히.',move:'bigStep',seconds:14,alarm:true,next:[go('🌉','흔들다리','bridge'),go('🕳️','낮은 동굴','cave')]},
   hill:{pics:['🥚','⛰️'],cue:'까치발로 조용히 걸어요',say:'언덕에 아기 새가 자고 있어. 알을 안고 까치발로 조용히.',move:'tiptoe',seconds:14,alarm:true,next:[go('🕳️','낮은 동굴','cave'),go('🌉','흔들다리','bridge')]},
   bridge:{pics:['🌉','🌊'],cue:'한 줄로 살살 건너요',say:'흔들다리야. 발을 한 줄로 놓고 살살 건너자.',move:'footWalk',seconds:14,alarm:true,next:[go('🪨','징검돌','stones'),go('🛝','미끄럼 길','slide')]},
   cave:{pics:['🕳️','🦇'],cue:'몸을 낮춰 지나가요',say:'천장이 낮은 동굴이야. 알이 부딪히지 않게 몸을 낮춰.',move:'duckUnder',seconds:14,next:[go('💎','반짝이는 길','crystal'),go('🦕','긴 목의 그림자','longneck')]},
   stones:{pics:['🪨','💦'],cue:'징검돌을 콩 콩 건너요',say:'돌이 띄엄띄엄 있어. 두 발로 가볍게 콩, 콩.',move:'hop',seconds:12,next:'nest'},
   slide:{pics:['🛝','🍃'],cue:'알을 살살 굴려요',say:'미끄러운 풀밭이야. 두 손으로 알을 살살 굴리며 내려가.',move:'rollPush',seconds:12,alarm:true,next:'hatch'},
   crystal:{pics:['💎','✨'],cue:'한 발로 서서 비켜요',say:'반짝이는 돌이 길을 막았어. 한 발로 서서 살짝 비켜 가.',move:'oneLeg',seconds:12,next:'warm'},
   longneck:{pics:['🦕','🌿'],cue:'목을 길게 늘여 인사해요',say:'목이 긴 공룡이야! 우리도 몸을 쭉 늘여 인사하자.',move:'stretchTall',seconds:12,alarm:true,next:'ride'},
  },
  endings:{
   nest:{pics:['🪺','🦖'],title:'알을 둥지에 잘 데려다줬어요!',say:'엄마 공룡이 기다리고 있었어. 알을 살며시 내려놓자. 이제 안심이야.',move:'bow'},
   hatch:{pics:['🐣','🦕'],title:'가는 길에 아기 공룡이 태어났어요!',say:'톡, 톡! 알에서 아기 공룡이 나왔어. 너를 보고 처음으로 웃었어!',move:'cheer'},
   warm:{pics:['💎','🥚'],title:'따뜻한 돌 위에서 알이 춤을 췄어요!',say:'반짝이는 돌이 아주 따뜻해. 알이 기분 좋은지 흔들흔들 춤을 춰.',move:'sway'},
   ride:{pics:['🦕','☁️'],title:'긴 목 공룡이 태워다 줬어요!',say:'긴 목 공룡이 우리를 머리에 태워 줬어. 구름이 손에 닿아!',move:'star'},
  }},
};
/** 장면이 몇 초 지났을 때 갑자기 멈출지. 짧은 장면에는 한 번, 긴 장면에는 한두 번. 앞뒤로 숨 돌릴 틈을 둔다. */
export function alarmTimes(scene:Pick<TaleScene,'seconds'|'alarm'>,random:()=>number=Math.random):number[]{
 if(!scene.alarm)return [];
 const first=4+random()*3;
 return random()<.5&&scene.seconds-first>=7?[first,first+4+random()*(scene.seconds-first-6)]:[first+random()*2];
}
