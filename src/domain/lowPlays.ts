/**
 * 1~2학년 놀이 24개: 동물 걸음 나라 8 · 이야기 따라 움직이기 6 · 공이랑 친해지기 10.
 * 글을 잘 못 읽어도 그림을 보고 따라 할 수 있게, 한 화면에 동작 하나만 둔다(LowPlay 화면).
 * 글은 모두 이 앱에서 새로 썼다. 성취기준 번호는 확인되지 않아 '연계 확인 필요'로 둔다.
 */
import type {GameDef} from './gamesData.js';
import type {LessonGameMeta} from '../data/lessonGameCatalog.js';

export type LowPackId='animal'|'story'|'ball';
/** 그림 어린이가 하는 동작. 그림은 presentation/components/low/kidPoses.ts에 있다. */
export const LOW_MOVES=[
 'march','bigStep','tiptoe','sneak','slowWalk','waddle','trunk','hop','bendUp','sideHop','flap','smallFlap','glide','look',
 'oneLeg','oneLegOther','star','small','grow','sway','stepOver','duckUnder','climb','swim','crab','wiggle','float','robot','wave',
 'umbrella','rainTap','rainbow','drive','hose','pushRoll','lift','melt','freeze','breathe','sleep','stretchTall','catStretch',
 'tapTwo','tapOne','tapOther','tapLow','hugBall','rollPush','stopHands','aroundWaist','aroundWaistOther','raiseBall','aroundKnees',
 'bagHead','bagHand','bagShoulder','tossLow','tossHigh','tossClap','tossAway','catchBall','basketNear','basketFar','bounceCatch','bouncePair',
 'footStop','kickSoft','kickOther','footWalk',
] as const;
export type LowMove=typeof LOW_MOVES[number];

export interface LowStep {/** 큰 그림 글자(동물·장면·공). */emoji:string;/** 화면에 크게 나오는 말. */cue:string;/** 소리로 읽어 주는 한 문장. */say:string;move:LowMove;seconds:number}
export interface LowPlayDef {
 id:string;pack:LowPackId;name:string;emoji:string;goal:string;
 rules:readonly [string,string,string];
 steps:readonly LowStep[];
 equipment:readonly string[];people:'개인'|'짝';
 spaces:readonly ('교실'|'체육관'|'운동장')[];
 subCategory:string;seated:string;easy:string;hard:string;safety:readonly string[];question:string;
 skills:readonly string[];calm?:boolean;/** 그림 어린이가 드는 물건(공 놀이만). */prop?:'balloon'|'ball'|'bag';
}
export interface LowPack {id:LowPackId;label:string;emoji:string;note:string}
export const LOW_PACKS:readonly LowPack[]=[
 {id:'animal',label:'동물 걸음 나라',emoji:'🐘',note:'동물처럼 걷고, 뛰고, 멈춰요.'},
 {id:'story',label:'이야기 따라 움직이기',emoji:'📖',note:'이야기를 들으며 몸으로 해 봐요.'},
 {id:'ball',label:'공이랑 친해지기',emoji:'🎈',note:'굴리고, 던지고, 받고, 차요.'},
];

/** 한 동작마다 먼저 그림을 보는 시간(초). */
export const LOW_WATCH_SECONDS=4;
type StepRow=[emoji:string,cue:string,say:string,move:LowMove,seconds:number];
const steps=(...rows:StepRow[]):LowStep[]=>rows.map(([emoji,cue,say,move,seconds])=>({emoji,cue,say,move,seconds}));
const NO_GEAR=['별도 준비물 없음'] as const;
const INDOOR=['교실','체육관','운동장'] as const,WIDE=['체육관','운동장'] as const;
const STEP_SAFE='옆 친구와 두 팔 벌린 만큼 떨어져요.';
const WALK_SAFE='달리지 않아요. 발밑의 가방과 줄을 먼저 치워요.';
const BALL_SAFE='“멈춰!” 하면 공을 꼭 안고 서요.';

export const LOW_PLAYS:readonly LowPlayDef[]=[
 // ── 동물 걸음 나라 ──────────────────────────────
 {id:'low-animal-parade',pack:'animal',name:'동물 걸음 행진',emoji:'🐘',goal:'일곱 동물의 걸음을 흉내 내며 천천히 걸어요.',
  rules:['그림 속 동물을 봐요.','그 동물처럼 걸어요.','그림이 바뀌면 걸음도 바꿔요.'],
  steps:steps(
   ['🐘','코끼리','코끼리처럼 긴 코를 흔들어요.','trunk',18],
   ['🐱','고양이','고양이처럼 살금살금 걸어요.','sneak',18],
   ['🐻','곰','곰처럼 쿵쿵 크게 걸어요.','bigStep',18],
   ['🦒','기린','기린처럼 키를 쭉 늘려요.','tiptoe',15],
   ['🐧','펭귄','펭귄처럼 뒤뚱뒤뚱 걸어요.','waddle',18],
   ['🐢','거북이','거북이처럼 아주 천천히 걸어요.','slowWalk',18],
   ['🐰','토끼','토끼처럼 작게 콩콩 뛰어요.','hop',12],
   ['🧒','다시 나','이제 나처럼 편하게 걸어요.','march',15]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'이동 움직임',
  seated:'의자에 앉아 팔과 발로 동물 흉내를 내요.',easy:'제자리에서 해요.',hard:'한 줄로 서서 함께 행진해요.',
  safety:[STEP_SAFE,WALK_SAFE],question:'어떤 동물 걸음이 제일 재미있었나요?',skills:['걷기','뛰기','흉내 내기']},
 {id:'low-animal-freeze',pack:'animal',name:'동물 얼음 놀이',emoji:'🧊',goal:'동물처럼 움직이다가 “얼음!”에 딱 멈춰요.',
  rules:['동물처럼 움직여요.','“얼음!” 하면 멈춰요.','움직여도 괜찮아요. 다시 해요.'],
  steps:steps(
   ['🐻','곰 걸음','곰처럼 쿵쿵 걸어요.','bigStep',15],
   ['🧊','얼음!','얼음! 그대로 멈춰요.','freeze',5],
   ['🐦','새 날갯짓','새처럼 팔을 펄럭여요.','flap',15],
   ['🧊','얼음!','얼음! 날개를 편 채 멈춰요.','star',5],
   ['🐧','펭귄 걸음','펭귄처럼 뒤뚱뒤뚱 걸어요.','waddle',15],
   ['🧊','얼음!','얼음! 그대로 멈춰요.','freeze',5],
   ['🐱','고양이 걸음','고양이처럼 살금살금 걸어요.','sneak',15],
   ['🧊','작은 얼음!','얼음! 몸을 작게 하고 멈춰요.','small',5],
   ['🦀','게 걸음','게처럼 옆으로 걸어요.','crab',15],
   ['🧊','큰 얼음!','얼음! 몸을 크게 하고 멈춰요.','star',5]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'이동 움직임',
  seated:'앉아서 팔로 흉내 내고, “얼음!”에 팔을 멈춰요.',easy:'얼음 시간을 짧게 해요.',hard:'얼음 때 한 발로 서 봐요.',
  safety:[STEP_SAFE,WALK_SAFE],question:'딱 멈출 때 몸에 어떤 힘을 줬나요?',skills:['걷기','멈추기','듣고 움직이기']},
 {id:'low-animal-bigsmall',pack:'animal',name:'큰 동물 작은 동물',emoji:'🐭',goal:'몸을 크게도 해 보고 작게도 해 봐요.',
  rules:['큰 동물은 몸을 크게!','작은 동물은 몸을 작게!','번갈아 해요.'],
  steps:steps(
   ['🐘','크게! 코끼리','코끼리처럼 크게 걸어요.','bigStep',15],
   ['🐭','작게! 생쥐','생쥐처럼 몸을 작게 해요.','small',12],
   ['🐋','크게! 고래','고래처럼 두 팔을 넓게 펴요.','glide',15],
   ['🐝','작게! 꿀벌','꿀벌처럼 작은 날갯짓을 해요.','smallFlap',15],
   ['🦒','길게! 기린','기린처럼 몸을 길게 늘려요.','stretchTall',12],
   ['🐌','작게! 달팽이','달팽이처럼 천천히 작게 가요.','slowWalk',15],
   ['🦁','크게! 사자','사자처럼 몸을 활짝 펴요.','star',12]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'이동 움직임',
  seated:'앉아서 팔을 넓게 폈다가 꼭 모아요.',easy:'큰 동물과 작은 동물 하나씩만 해요.',hard:'선생님 말만 듣고 크기를 바꿔요.',
  safety:[STEP_SAFE,'무릎은 편한 만큼만 굽혀요.'],question:'크게 할 때와 작게 할 때, 언제 더 힘들었나요?',skills:['몸 크기 바꾸기','걷기']},
 {id:'low-animal-fastslow',pack:'animal',name:'빠른 동물 느린 동물',emoji:'🐢',goal:'제자리에서 빠르게, 느리게 움직여요.',
  rules:['제자리에서 해요.','빠른 동물은 발을 빨리!','느린 동물은 아주 천천히!'],
  steps:steps(
   ['🐢','느리게! 거북이','거북이처럼 아주 천천히 걸어요.','slowWalk',15],
   ['🐎','빠르게! 말','말처럼 제자리에서 발을 빨리 굴러요.','march',10],
   ['🐌','느리게! 달팽이','달팽이처럼 느릿느릿 움직여요.','sneak',15],
   ['🐝','빠르게! 꿀벌','꿀벌처럼 날개를 빨리 움직여요.','smallFlap',10],
   ['🐨','느리게! 코알라','코알라처럼 천천히 나무를 올라요.','climb',15],
   ['🐇','빠르게! 토끼','토끼처럼 작게 빨리 콩콩해요.','hop',8],
   ['🦥','아주 느리게!','나무늘보처럼 천천히 숨 쉬어요.','breathe',15]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'이동 움직임',
  seated:'앉아서 발을 빠르게, 느리게 굴러요.',easy:'빠르게는 걷기만큼만 해요.',hard:'빠르게에서 느리게로 바로 바꿔요.',
  safety:['제자리에서만 해요. 앞으로 달리지 않아요.',STEP_SAFE],question:'빨리 움직인 다음 가슴이 어떻게 뛰었나요?',skills:['빠르기 바꾸기','제자리걸음']},
 {id:'low-animal-jump',pack:'animal',name:'폴짝 동물 뛰기',emoji:'🐸',goal:'작게 뛰고, 소리 없이 살짝 내려와요.',
  rules:['무릎을 굽혀요.','작게 폴짝 뛰어요.','발소리 없이 내려와요.'],
  steps:steps(
   ['🐸','개구리','무릎을 굽혔다가 쭉 펴요.','bendUp',12],
   ['🐰','토끼','토끼처럼 작게 콩콩 뛰어요.','hop',10],
   ['🌬️','쉬어요','천천히 숨을 쉬어요.','breathe',12],
   ['🦗','메뚜기','옆으로 작게 폴짝 뛰어요.','sideHop',10],
   ['🐻','곰','쉬면서 곰처럼 걸어요.','bigStep',15],
   ['🦘','캥거루','한 번 폴짝! 그리고 멈춰요.','hop',10],
   ['🐱','고양이','발소리 없이 살금살금 걸어요.','sneak',12]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'이동 움직임',
  seated:'앉아서 두 발을 콩콩 굴러요.',easy:'뛰지 않고 무릎만 굽혔다 펴요.',hard:'한 번 뛰고 셋까지 세며 멈춰요.',
  safety:['미끄럽지 않은 바닥에서 신발을 신고 해요.','무릎이 아프면 바로 쉬어요.',STEP_SAFE],question:'발소리가 안 나게 내려오려면 어떻게 하나요?',skills:['뛰기','살짝 내려오기']},
 {id:'low-animal-fly',pack:'animal',name:'하늘 동물 날기',emoji:'🦅',goal:'두 팔을 날개처럼 펴고 여러 모양으로 날아요.',
  rules:['두 팔이 날개예요.','그림처럼 날아요.','친구 날개와 닿지 않아요.'],
  steps:steps(
   ['🐦','참새','참새처럼 날개를 펄럭여요.','flap',15],
   ['🦅','독수리','독수리처럼 날개를 펴고 기울여요.','glide',18],
   ['🐝','꿀벌','꿀벌처럼 작게 붕붕해요.','smallFlap',12],
   ['🦉','부엉이','부엉이처럼 이쪽저쪽을 봐요.','look',12],
   ['🦋','나비','나비처럼 가볍게 날아요.','flap',15],
   ['🐧','펭귄','펭귄은 못 날아요. 뒤뚱뒤뚱!','waddle',12],
   ['🪺','둥지로','둥지에 앉듯 몸을 작게 해요.','small',12]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'이동 움직임',
  seated:'앉아서 두 팔로 날갯짓을 해요.',easy:'제자리에서 팔만 움직여요.',hard:'천천히 걸으면서 날아요.',
  safety:[STEP_SAFE,WALK_SAFE],question:'큰 날개와 작은 날개, 느낌이 어떻게 달랐나요?',skills:['팔 움직이기','기울이기']},
 {id:'low-animal-balance',pack:'animal',name:'동물 균형 잡기',emoji:'🦩',goal:'한 발로도, 발끝으로도 흔들리지 않게 서요.',
  rules:['앞의 한 점을 봐요.','그림처럼 서요.','흔들리면 두 발로 서요.'],
  steps:steps(
   ['⭐','불가사리','팔다리를 넓게 펴고 서요.','star',15],
   ['🦩','홍학','한 발을 살짝 들고 서요.','oneLeg',10],
   ['🦩','다른 발','발을 바꿔서 서 봐요.','oneLegOther',10],
   ['🦒','기린','뒤꿈치를 들고 키를 늘려요.','tiptoe',10],
   ['🦅','독수리','팔을 펴고 옆으로 기울여요.','glide',12],
   ['🌳','코알라 나무','나무처럼 살랑살랑 흔들려요.','sway',15],
   ['🐻','곰','두 발로 튼튼하게 서요.','freeze',8]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'균형·협응',
  seated:'앉아서 허리를 펴고 한 발씩 들어요.',easy:'벽이나 의자를 살짝 짚어요.',hard:'한 발로 서서 다섯까지 세요.',
  safety:['벽이나 의자 가까이에서 해요.','흔들리면 바로 두 발로 서요.'],question:'어디를 볼 때 덜 흔들렸나요?',skills:['균형 잡기','한 발 서기']},
 {id:'low-animal-sleep',pack:'animal',name:'아기 동물 잠자기',emoji:'😴',goal:'몸을 천천히 늘이고 조용히 쉬어요.',
  rules:['아주 천천히 해요.','숨을 편하게 쉬어요.','조용히 쉬면 끝나요.'],
  steps:steps(
   ['🦒','기린 기지개','기지개를 쭉 켜요.','stretchTall',15],
   ['🐱','고양이 등','등을 둥글게 굽혔다 펴요.','catStretch',18],
   ['🐘','코끼리 코','긴 코를 천천히 흔들어요.','trunk',15],
   ['🐢','거북이','몸을 작게 웅크려요.','small',15],
   ['🌬️','후우','천천히 숨을 쉬어요.','breathe',20],
   ['🌙','쿨쿨','눈을 감고 조용히 쉬어요.','sleep',20]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'정리·이완',calm:true,
  seated:'의자에 앉아서 그대로 할 수 있어요.',easy:'동작마다 한 번씩만 해요.',hard:'소리 내지 않고 끝까지 해요.',
  safety:['아프지 않을 만큼만 늘려요.','숨은 참지 않아요.'],question:'지금 몸이 어떤 느낌인가요?',skills:['몸 늘이기','편하게 숨 쉬기']},

 // ── 이야기 따라 움직이기 ─────────────────────────
 {id:'low-story-forest',pack:'story',name:'숲속 탐험',emoji:'🌳',goal:'숲길을 걸으며 만나는 것들을 몸으로 해 봐요.',
  rules:['이야기를 잘 들어요.','몸으로 따라 해요.','내 마음대로 해도 좋아요.'],
  steps:steps(
   ['🥾','숲길을 걸어요','숲길을 씩씩하게 걸어요.','march',18],
   ['🌳','큰 나무가 돼요','큰 나무처럼 살랑살랑 흔들려요.','sway',18],
   ['🪵','통나무를 넘어요','무릎을 들어 통나무를 넘어요.','stepOver',18],
   ['🌿','낮게 지나가요','나뭇가지 아래로 몸을 낮춰요.','duckUnder',15],
   ['🐻','쉿! 곰이 자요','곰이 자고 있어요. 살금살금!','sneak',18],
   ['🦋','나비를 따라가요','나비처럼 가볍게 날아요.','flap',18],
   ['⛰️','언덕을 올라요','두 손으로 바위를 잡고 올라요.','climb',18],
   ['🌬️','꼭대기예요!','맑은 공기를 천천히 마셔요.','breathe',18]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'모방 표현',
  seated:'앉아서 팔과 발로 이야기를 따라 해요.',easy:'장면을 네 개만 골라요.',hard:'다음에 무엇을 만날지 지어 봐요.',
  safety:[STEP_SAFE,WALK_SAFE],question:'숲에서 또 무엇을 만나고 싶나요?',skills:['걷기','넘기','몸으로 나타내기']},
 {id:'low-story-sea',pack:'story',name:'바닷속 여행',emoji:'🐠',goal:'바닷속 친구들을 만나 몸으로 흉내 내요.',
  rules:['이야기를 잘 들어요.','바닷속 친구가 돼요.','천천히 움직여요.'],
  steps:steps(
   ['🤿','준비해요','기지개를 켜고 물에 들어가요.','stretchTall',12],
   ['🐟','헤엄쳐요','두 팔로 물을 갈라요.','swim',18],
   ['🌿','미역이 돼요','물결 따라 흔들흔들해요.','sway',18],
   ['🦀','게가 돼요','게처럼 옆으로 걸어요.','crab',18],
   ['🐙','문어가 돼요','팔다리를 흐물흐물 흔들어요.','wiggle',18],
   ['🐚','조개가 돼요','몸을 닫았다가 활짝 열어요.','grow',18],
   ['🐋','큰 고래예요','두 팔을 넓게 펴고 헤엄쳐요.','glide',18],
   ['☀️','물 위로 나와요','천천히 숨을 쉬어요.','breathe',18]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'모방 표현',
  seated:'앉아서 두 팔로 바닷속 친구가 돼요.',easy:'제자리에서만 해요.',hard:'나만의 물고기를 만들어 봐요.',
  safety:[STEP_SAFE,'옆으로 걸을 때 옆을 먼저 봐요.'],question:'어떤 바다 친구가 제일 마음에 들었나요?',skills:['팔 움직이기','옆으로 걷기','몸으로 나타내기']},
 {id:'low-story-space',pack:'story',name:'우주 여행',emoji:'🚀',goal:'로켓을 타고 달나라에 다녀와요.',
  rules:['이야기를 잘 들어요.','우주에서는 천천히!','다 함께 돌아와요.'],
  steps:steps(
   ['🚀','로켓 출발','작게 앉았다가 쑥 올라가요.','grow',15],
   ['✨','하늘로 쭉','발끝으로 서서 팔을 올려요.','tiptoe',12],
   ['👩‍🚀','둥둥 떠요','우주에서 둥둥 천천히 걸어요.','float',20],
   ['🌙','달에 왔어요','달 위에서 크게 한 걸음씩!','stepOver',18],
   ['🤖','로봇을 만나요','로봇처럼 뚝딱 움직여요.','robot',18],
   ['👽','인사해요','새 친구에게 손을 흔들어요.','wave',12],
   ['🌟','별이 돼요','몸을 활짝 펴서 별이 돼요.','star',12],
   ['🌏','집에 왔어요','천천히 내려와 숨을 쉬어요.','breathe',18]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'모방 표현',
  seated:'앉아서 팔로 로켓과 로봇이 돼요.',easy:'동작을 작게 해요.',hard:'새 별의 친구를 몸으로 보여 줘요.',
  safety:[STEP_SAFE,WALK_SAFE],question:'우주에서 걷는 느낌은 어땠나요?',skills:['느리게 걷기','몸으로 나타내기']},
 {id:'low-story-rain',pack:'story',name:'비 오는 날 산책',emoji:'☔',goal:'우산을 쓰고 비 오는 길을 걸어요.',
  rules:['이야기를 잘 들어요.','비 소리에 맞춰 움직여요.','해가 나오면 쉬어요.'],
  steps:steps(
   ['☔','우산을 써요','우산을 들고 걸어요.','umbrella',18],
   ['💧','빗방울이 똑똑','손가락으로 빗방울을 만들어요.','rainTap',15],
   ['🌊','웅덩이를 넘어요','무릎을 들어 웅덩이를 넘어요.','stepOver',18],
   ['🌬️','바람이 불어요','바람 따라 몸이 흔들려요.','sway',15],
   ['⚡','우르르 쾅','몸을 작게 웅크려요.','small',10],
   ['🐸','개구리를 만나요','무릎을 굽혔다가 쭉 펴요.','bendUp',12],
   ['🌈','무지개가 떴어요','팔로 큰 무지개를 그려요.','rainbow',18],
   ['☀️','해가 나왔어요','따뜻한 해를 보며 숨을 쉬어요.','breathe',18]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'모방 표현',
  seated:'앉아서 손과 팔로 비와 무지개를 만들어요.',easy:'웅덩이는 걸어서 지나가요.',hard:'센 비와 약한 비를 다르게 해요.',
  safety:[STEP_SAFE,'진짜 우산은 쓰지 않아요.'],question:'어떤 날씨를 몸으로 할 때 재미있었나요?',skills:['걷기','넘기','몸으로 나타내기']},
 {id:'low-story-firefighter',pack:'story',name:'소방관의 하루',emoji:'🚒',goal:'소방관이 되어 사람들을 도와줘요.',
  rules:['이야기를 잘 들어요.','소방관처럼 움직여요.','서로 도와요.'],
  steps:steps(
   ['🧑‍🚒','옷을 입어요','팔을 쭉 뻗어 옷을 입어요.','stretchTall',12],
   ['🚒','소방차를 타요','운전대를 잡고 돌려요.','drive',18],
   ['🪜','사다리를 올라요','한 손씩 사다리를 잡아요.','climb',18],
   ['💦','물을 뿌려요','호스를 잡고 이쪽저쪽 뿌려요.','hose',18],
   ['💨','몸을 낮춰요','연기 아래로 낮게 지나가요.','duckUnder',15],
   ['🙋','여기예요!','손을 흔들어 친구를 불러요.','wave',12],
   ['🥾','함께 걸어요','차례차례 걸어서 나와요.','march',18],
   ['🌬️','다 끝났어요','수고했어요. 숨을 쉬어요.','breathe',18]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'모방 표현',
  seated:'앉아서 운전하고 물을 뿌려요.',easy:'장면을 네 개만 골라요.',hard:'둘이서 호스를 함께 잡는 척해요.',
  safety:['놀이예요. 진짜 불이 나면 어른에게 알리고 밖으로 나가요.',STEP_SAFE],question:'소방관은 어떤 힘이 필요할까요?',skills:['몸 낮추기','팔 움직이기','몸으로 나타내기']},
 {id:'low-story-snowman',pack:'story',name:'눈사람 만들기',emoji:'⛄',goal:'눈을 굴려 눈사람을 만들고 스르르 녹아요.',
  rules:['이야기를 잘 들어요.','눈을 크게 굴려요.','마지막엔 스르르 녹아요.'],
  steps:steps(
   ['❄️','눈길을 걸어요','눈을 꾹꾹 밟으며 걸어요.','bigStep',18],
   ['⚪','눈을 굴려요','두 손으로 눈을 굴려요.','pushRoll',18],
   ['☃️','머리를 올려요','눈덩이를 번쩍 들어 올려요.','lift',15],
   ['🧤','팔을 붙여요','두 팔을 옆으로 활짝 펴요.','star',12],
   ['⛄','눈사람이에요','눈사람처럼 가만히 서요.','freeze',8],
   ['🥶','아이 추워','추워서 몸을 부르르 떨어요.','wiggle',12],
   ['☀️','스르르 녹아요','천천히 작아져요.','melt',18],
   ['😌','물이 됐어요','조용히 숨을 쉬어요.','breathe',18]),
  equipment:NO_GEAR,people:'개인',spaces:INDOOR,subCategory:'모방 표현',
  seated:'앉아서 팔로 눈을 굴리고 천천히 고개를 숙여요.',easy:'무릎은 조금만 굽혀요.',hard:'열을 세는 동안 아주 천천히 녹아요.',
  safety:[STEP_SAFE,'무릎은 편한 만큼만 굽혀요.'],question:'천천히 녹을 때 몸이 어떻게 달라졌나요?',skills:['힘 주기와 빼기','몸으로 나타내기']},

 // ── 공이랑 친해지기 ─────────────────────────────
 {id:'low-ball-balloon',pack:'ball',prop:'balloon',name:'풍선 톡톡',emoji:'🎈',goal:'풍선이 바닥에 닿기 전에 톡톡 쳐요.',
  rules:['풍선을 위로 톡 쳐요.','떨어져도 괜찮아요.','“멈춰!” 하면 꼭 안아요.'],
  steps:steps(
   ['🎈','두 손으로 톡','두 손으로 풍선을 톡 쳐요.','tapTwo',25],
   ['✋','한 손으로 톡','한 손으로 풍선을 톡 쳐요.','tapOne',25],
   ['🤚','다른 손으로 톡','손을 바꿔서 톡 쳐요.','tapOther',25],
   ['⬇️','낮게 톡톡','풍선을 낮게 톡톡 쳐요.','tapLow',20],
   ['⬆️','높게 톡!','풍선을 높이 톡 쳐요.','tossHigh',20],
   ['🤗','꼭 안아요','풍선을 살살 안고 쉬어요.','hugBall',10]),
  equipment:['풍선 (1명에 1개)'],people:'개인',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'앉아서 풍선을 톡톡 쳐요.',easy:'한 번 치고 바로 잡아요.',hard:'앉았다 일어나며 쳐요.',
  safety:['풍선만 보다가 부딪히지 않게 넓게 서요.','터진 풍선 조각은 선생님이 바로 치워요.',BALL_SAFE],question:'풍선을 어떻게 치면 천천히 내려오나요?',skills:['치기','눈으로 따라가기']},
 {id:'low-ball-roll',pack:'ball',prop:'ball',name:'데굴데굴 굴리기',emoji:'🟠',goal:'공을 바닥에 붙여 곧게 굴려요.',
  rules:['둘이 마주 보고 서요.','두 손으로 공을 굴려요.','짝이 잡으면 바꿔요.'],
  steps:steps(
   ['🟠','공을 봐요','공을 꼭 잡고 짝을 봐요.','hugBall',10],
   ['👐','두 손으로 굴려요','두 손으로 공을 밀어 굴려요.','rollPush',30],
   ['🛑','공을 잡아요','굴러온 공을 두 손으로 잡아요.','stopHands',30],
   ['🐢','천천히 굴려요','공을 아주 천천히 굴려요.','rollPush',30],
   ['🎯','짝의 발 앞으로','짝의 발 앞까지 굴려요.','rollPush',30],
   ['🤗','공을 안아요','공을 안고 숨을 쉬어요.','hugBall',10]),
  equipment:['부드러운 큰 공 (둘이서 1개)'],people:'짝',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'바닥에 앉아 다리를 벌리고 공을 굴려요.',easy:'더 가까이에서 굴려요.',hard:'한 걸음씩 멀어져요.',
  safety:['공은 바닥으로만 보내요.','다른 짝과 두 걸음 떨어져요.',BALL_SAFE],question:'공이 곧게 가려면 손을 어떻게 하나요?',skills:['굴리기','받기']},
 {id:'low-ball-stop',pack:'ball',prop:'ball',name:'굴러오는 공 멈추기',emoji:'🛑',goal:'굴러오는 공을 손과 발로 멈춰요.',
  rules:['공이 오는 걸 끝까지 봐요.','공 앞으로 가서 서요.','손이나 발로 멈춰요.'],
  steps:steps(
   ['👀','공을 봐요','짝이 굴리는 공을 봐요.','look',10],
   ['👐','두 손으로 멈춰요','두 손으로 공을 막아요.','stopHands',30],
   ['✋','또 해 봐요','공 앞으로 가서 막아요.','stopHands',30],
   ['🦶','발로 멈춰요','발바닥을 공 위에 살짝 올려요.','footStop',30],
   ['🔄','바꿔서 굴려요','이번에는 내가 굴려 줘요.','rollPush',30],
   ['🤗','공을 안아요','공을 안고 숨을 쉬어요.','hugBall',10]),
  equipment:['부드러운 큰 공 (둘이서 1개)'],people:'짝',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'앉아서 두 손으로 공을 막아요.',easy:'짝이 아주 천천히 굴려 줘요.',hard:'옆으로 오는 공도 막아 봐요.',
  safety:['공 위에 올라서지 않아요.','공은 바닥으로만 보내요.',BALL_SAFE],question:'공을 멈추려고 어디로 움직였나요?',skills:['멈추기','눈으로 따라가기']},
 {id:'low-ball-around',pack:'ball',prop:'ball',name:'공이 빙글빙글',emoji:'🌀',goal:'큰 공을 몸 둘레로 돌려요.',
  rules:['공을 두 손으로 잡아요.','몸 둘레로 돌려요.','떨어지면 다시 주워요.'],
  steps:steps(
   ['🌀','허리 둘레','공을 허리 둘레로 돌려요.','aroundWaist',25],
   ['🔄','반대로','이번에는 반대로 돌려요.','aroundWaistOther',25],
   ['⬆️','머리 위로','공을 머리 위로 올렸다 내려요.','raiseBall',20],
   ['🦵','무릎 둘레','몸을 숙여 무릎 둘레로 돌려요.','aroundKnees',20],
   ['🌀','다시 허리','허리 둘레로 천천히 돌려요.','aroundWaist',20],
   ['🤗','꼭 안아요','공을 꼭 안고 쉬어요.','hugBall',10]),
  equipment:['큰 고무공 또는 부드러운 공 (1명에 1개)'],people:'개인',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'앉아서 공을 배 앞에서 돌려요.',easy:'가벼운 풍선이나 콩주머니로 해요.',hard:'공을 보지 않고 돌려 봐요.',
  safety:['떨어진 공은 걸어가서 주워요.',STEP_SAFE,BALL_SAFE],question:'어느 쪽으로 돌릴 때 더 쉬웠나요?',skills:['공 옮기기','양손 쓰기']},
 {id:'low-ball-carry',pack:'ball',prop:'bag',name:'콩주머니 나르기',emoji:'🫘',goal:'콩주머니를 몸에 올리고 살살 걸어요.',
  rules:['콩주머니를 몸에 올려요.','떨어지지 않게 걸어요.','떨어지면 주워서 다시 해요.'],
  steps:steps(
   ['✋','손바닥에','손바닥에 올리고 걸어요.','bagHand',25],
   ['💪','어깨에','어깨에 올리고 걸어요.','bagShoulder',25],
   ['🙂','머리에','머리에 올리고 천천히 걸어요.','bagHead',25],
   ['🐢','거북이처럼','머리에 올리고 더 천천히 걸어요.','bagHead',20],
   ['🎉','마음대로','올리고 싶은 곳에 올려요.','bagHand',25],
   ['🌬️','내려놓아요','콩주머니를 내려놓고 쉬어요.','breathe',12]),
  equipment:['콩주머니 (1명에 1개)'],people:'개인',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'앉아서 손바닥과 머리에 올리고 버텨요.',easy:'두 손으로 받쳐 들고 걸어요.',hard:'바닥 선을 따라 걸어요.',
  safety:[WALK_SAFE,'주울 때 앞뒤 친구를 먼저 봐요.'],question:'어디에 올렸을 때 제일 어려웠나요?',skills:['균형 잡기','걷기']},
 {id:'low-ball-toss',pack:'ball',prop:'bag',name:'던지고 잡기',emoji:'🙌',goal:'콩주머니를 살짝 던지고 두 손으로 잡아요.',
  rules:['두 손으로 살짝 던져요.','끝까지 봐요.','두 손으로 잡아요.'],
  steps:steps(
   ['🫘','낮게 던져요','가슴 높이로 던지고 잡아요.','tossLow',25],
   ['⬆️','조금 높이','머리 높이로 던지고 잡아요.','tossHigh',25],
   ['👏','손뼉 한 번','던지고 손뼉 치고 잡아요.','tossClap',25],
   ['🫘','다시 낮게','낮게 던지고 살며시 잡아요.','tossLow',20],
   ['⭐','다섯 번','떨어뜨리지 않고 다섯 번 해 봐요.','tossLow',25],
   ['🌬️','내려놓아요','콩주머니를 내려놓고 쉬어요.','breathe',12]),
  equipment:['콩주머니 또는 부드러운 공 (1명에 1개)'],people:'개인',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'앉아서 낮게 던지고 잡아요.',easy:'스카프처럼 천천히 떨어지는 것으로 해요.',hard:'손뼉을 두 번 치고 잡아요.',
  safety:['자기 머리 위로만 던져요.',STEP_SAFE],question:'잘 잡으려면 어디를 봐야 하나요?',skills:['던지기','받기']},
 {id:'low-ball-pair-toss',pack:'ball',prop:'ball',name:'짝에게 살짝 던지기',emoji:'🤝',goal:'짝이 잡기 쉽게 살짝 던져 줘요.',
  rules:['짝과 마주 보고 서요.','눈이 마주치면 던져요.','짝이 잡기 쉽게 던져요.'],
  steps:steps(
   ['👀','눈을 맞춰요','짝을 보고 손을 흔들어요.','wave',8],
   ['🫱','건네줘요','두 손으로 공을 건네줘요.','hugBall',20],
   ['🤝','살짝 던져요','아래에서 위로 살짝 던져요.','tossAway',30],
   ['👐','받아요','두 손을 내밀어 받아요.','catchBall',30],
   ['👣','한 걸음 뒤로','한 걸음 멀어져서 던져요.','tossAway',30],
   ['🙌','고마워!','짝에게 손을 흔들어 인사해요.','wave',10]),
  equipment:['콩주머니 또는 부드러운 공 (둘이서 1개)'],people:'짝',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'마주 앉아서 살짝 던져요.',easy:'던지지 않고 손에서 손으로 건네요.',hard:'한 걸음 더 멀어져요.',
  safety:['짝이 볼 때만 던져요. 얼굴 쪽으로 던지지 않아요.','다른 짝과 두 걸음 떨어져요.',BALL_SAFE],question:'짝이 잡기 쉬운 공은 어떤 공이었나요?',skills:['던지기','받기','눈 맞추기']},
 {id:'low-ball-basket',pack:'ball',prop:'bag',name:'바구니에 쏙',emoji:'🧺',goal:'콩주머니를 던져 바구니에 쏙 넣어요.',
  rules:['선 뒤에 서요.','바구니를 보고 던져요.','모두 던지면 함께 주워요.'],
  steps:steps(
   ['🧺','가까이에서','바구니 가까이에서 던져요.','basketNear',30],
   ['👣','한 걸음 뒤로','한 걸음 뒤에서 던져요.','basketFar',30],
   ['🛑','함께 주워요','모두 멈추면 걸어가서 주워요.','march',20],
   ['🤚','다른 손으로','다른 손으로도 던져 봐요.','basketNear',30],
   ['⭐','마지막 한 번','바구니를 잘 보고 던져요.','basketNear',20],
   ['🧹','함께 치워요','콩주머니를 모아 제자리에 둬요.','march',20]),
  equipment:['콩주머니 (1명에 2개) · 바구니나 상자 (모둠당 1개)'],people:'개인',spaces:INDOOR,subCategory:'조작 움직임',
  seated:'앉아서 앞에 둔 바구니에 넣어요.',easy:'바구니를 발 앞에 둬요.',hard:'바구니를 의자 위에 올려요.',
  safety:['던지는 동안에는 줍지 않아요.','“주워요!” 하면 모두 함께 걸어가요.'],question:'멀어졌을 때 던지기를 어떻게 바꿨나요?',skills:['던지기','겨냥하기']},
 {id:'low-ball-bounce',pack:'ball',prop:'ball',name:'통통 튀기고 잡기',emoji:'🏀',goal:'공을 바닥에 한 번 튀기고 두 손으로 잡아요.',
  rules:['공을 두 손으로 잡아요.','바닥에 통 떨어뜨려요.','올라오면 두 손으로 잡아요.'],
  steps:steps(
   ['🏀','떨어뜨려요','공을 놓고 튀어 오르면 잡아요.','bounceCatch',30],
   ['👇','살짝 눌러요','공을 살짝 밀고 잡아요.','bounceCatch',30],
   ['👏','손뼉 한 번','튀기고 손뼉 치고 잡아요.','bounceCatch',25],
   ['🤝','짝에게 통!','바닥에 한 번 튀겨 짝에게 보내요.','bouncePair',30],
   ['⭐','다섯 번','다섯 번 튀기고 잡아 봐요.','bounceCatch',25],
   ['🤗','꼭 안아요','공을 안고 숨을 쉬어요.','hugBall',10]),
  equipment:['잘 튀는 큰 고무공 (둘이서 1개)'],people:'짝',spaces:WIDE,subCategory:'조작 움직임',
  seated:'의자에 앉아 앞에 튀기고 잡아요.',easy:'떨어뜨린 공이 두 번 튄 뒤에 잡아요.',hard:'두 번 이어서 튀기고 잡아요.',
  safety:['굴러간 공은 걸어가서 주워요.',STEP_SAFE,BALL_SAFE],question:'공이 어디까지 올라왔을 때 잡기 쉬웠나요?',skills:['튀기기','받기']},
 {id:'low-ball-kick',pack:'ball',prop:'ball',name:'발로 살살 차기',emoji:'⚽',goal:'공을 발로 살살 밀고 멈춰요.',
  rules:['발 안쪽으로 살살 차요.','짝은 발로 멈춰요.','세게 차지 않아요.'],
  steps:steps(
   ['🦶','발을 올려요','발바닥을 공 위에 살짝 올려요.','footStop',20],
   ['⚽','살살 밀어요','발 안쪽으로 살살 밀어요.','kickSoft',30],
   ['🛑','멈춰요','짝이 보낸 공을 발로 멈춰요.','footStop',30],
   ['🔄','다른 발로','다른 발로도 살살 밀어요.','kickOther',30],
   ['🚶','공이랑 걸어요','공을 톡톡 밀며 천천히 걸어요.','footWalk',30],
   ['🌬️','쉬어요','공을 멈추고 숨을 쉬어요.','breathe',12]),
  equipment:['부드러운 큰 공 (둘이서 1개)'],people:'짝',spaces:WIDE,subCategory:'조작 움직임',
  seated:'앉아서 발로 공을 살살 밀어요.',easy:'멈춘 공만 살살 밀어요.',hard:'표식 두 개 사이로 보내요.',
  safety:['공 위에 올라서지 않아요.','공은 바닥으로만 살살 보내요.','다른 짝과 네 걸음 떨어져요.'],question:'공이 멀리 안 가게 하려면 어떻게 차나요?',skills:['차기','멈추기']},
];

export const LOW_PLAY_IDS=LOW_PLAYS.map(p=>p.id);
export const LOW_PLAY_BY_ID:ReadonlyMap<string,LowPlayDef>=new Map(LOW_PLAYS.map(p=>[p.id,p]));
export const isLowPlay=(id:string)=>LOW_PLAY_BY_ID.has(id);
/** 움직이는 시간과 그림을 먼저 보는 시간, 시작 설명 1분을 더한 분. */
export const lowPlaySeconds=(p:LowPlayDef)=>p.steps.reduce((n,s)=>n+s.seconds+LOW_WATCH_SECONDS,0);
export const lowPlayMinutes=(p:LowPlayDef)=>Math.max(3,Math.ceil((lowPlaySeconds(p)+60)/60));

const PACK_DOMAIN={animal:'운동',story:'표현',ball:'스포츠'} as const;
const PACK_LOOK:Record<LowPackId,Pick<GameDef,'color'|'border'|'glow'>>={
 animal:{color:'from-lime-600 to-emerald-700',border:'border-lime-400/40',glow:'hover:shadow-lime-500/30'},
 story:{color:'from-sky-600 to-indigo-700',border:'border-sky-400/40',glow:'hover:shadow-sky-500/30'},
 ball:{color:'from-orange-500 to-rose-600',border:'border-orange-400/40',glow:'hover:shadow-orange-500/30'},
};
export const lowPlayDomain=(p:LowPlayDef)=>PACK_DOMAIN[p.pack];
export const LOW_GAME_DEFS:GameDef[]=LOW_PLAYS.map((p):GameDef=>({
 type:p.id,name:p.name,emoji:p.emoji,desc:p.goal,...PACK_LOOK[p.pack],difficulty:1,
 domain:PACK_DOMAIN[p.pack],...(p.pack==='ball'?{sportType:'기술형' as const}:{}),subCategory:p.subCategory,
 achievement:{code:'연계 확인 필요',title:'1~2학년 신체 놀이',desc:p.goal},
 grades:['1~2학년'],durationMinutes:lowPlayMinutes(p),equipment:[...p.equipment],safetyTips:[...p.safety],spaces:[...p.spaces],
 physicalActivity:true,recommendedDevice:'데스크톱 PC',devices:['데스크톱 PC','태블릿 PC','스마트폰'],
 playMode:p.people==='짝'?'협동':'개인',activityType:p.people,
}));
/** 수업 자료 목록에 넣을 모양. */
export const lowLessonMeta=():LessonGameMeta[]=>LOW_PLAYS.map(p=>({
 id:p.id,title:p.name,emoji:p.emoji,route:`/play/${p.id}`,description:p.goal,domain:PACK_DOMAIN[p.pack],
 ...(p.pack==='ball'?{sportType:'기술형' as const}:{}),subCategory:p.subCategory,achievementCode:'연계 확인 필요',grades:['1~2학년'],
 activityModes:p.people==='짝'?['짝','학급 전체']:['개인','학급 전체'],space:[...p.spaces],deviceMode:['교사용 1대'],
 recommendedPlayers:{min:p.people==='짝'?2:1,max:30},intensity:p.calm?'낮음':'보통',
 movementSkills:[...p.skills],learningKeywords:[LOW_PACKS.find(x=>x.id===p.pack)!.label,'그림 보고 따라 하기','듣고 움직이기'],
 safetyNotes:[...p.safety],
 teachingTips:['TV에 띄우고 선생님이 옆에서 먼저 보여 줘요.','글을 못 읽어도 그림을 보고 따라 할 수 있어요.'],
 noDeviceAlternative:`선생님이 “${p.steps.slice(0,3).map(s=>s.cue).join('”, “')}”처럼 차례로 말하고 함께 해요.`,
}));
