import {stretchCompletion} from './fourthGameRules';
import type {GameResultDetails} from './gameResultDetails';

/** 스트레칭 타이머의 동작 여덟 가지와 시간 규칙. 화면과 상관없는 순수 함수만 둔다. */
export type StretchPoseId='reach_sky'|'side_stretch'|'shoulder_roll'|'calf'|'thigh'|'hamstring'|'ankle'|'breath';
export interface StretchPose {id:StretchPoseId;name:string;
 /** 서서 하는 방법. */ stand:string;/** 앉아서 하는 방법. */ seat:string;
 /** 안내 시간의 반이 지나면 하는 말. 양쪽을 번갈아 하는 동작에만 있다. */ half?:string}

const OTHER_SIDE='이제 반대쪽도 똑같이 해요.';
/** 위에서 아래로 내려오며 풀고, 천천히 숨쉬기로 끝낸다. 한 발로 서는 동작은 꼭 무엇을 잡게 한다. */
export const STRETCH_POSES:readonly StretchPose[]=[
 {id:'reach_sky',name:'기지개 켜기',stand:'두 팔을 머리 위로 천천히 뻗어 온몸을 길게 펴요.',seat:'의자에 앉아 허리를 펴고, 두 팔을 머리 위로 천천히 뻗어요.'},
 {id:'side_stretch',name:'옆구리 늘리기',stand:'한 손은 허리에 두고, 다른 팔을 머리 위로 넘겨 옆으로 천천히 기울여요.',seat:'한 손으로 의자를 잡고, 다른 팔을 머리 위로 넘겨 옆으로 천천히 기울여요.',half:OTHER_SIDE},
 {id:'shoulder_roll',name:'어깨 돌리기',stand:'손끝을 어깨에 올리고, 팔꿈치로 큰 원을 천천히 그려요.',seat:'의자에 앉아 손끝을 어깨에 올리고, 팔꿈치로 큰 원을 천천히 그려요.',half:'이제 반대 방향으로 돌려요.'},
 {id:'calf',name:'종아리 늘리기',stand:'벽이나 짝의 어깨를 짚고 한 발을 뒤로 보내요. 뒤쪽 무릎을 펴고 발뒤꿈치를 바닥에 붙여요.',seat:'의자를 잡고 한 다리를 앞으로 펴요. 발끝을 몸쪽으로 천천히 당겨요.',half:OTHER_SIDE},
 {id:'thigh',name:'허벅지 앞 늘리기',stand:'벽이나 짝의 어깨를 꼭 잡아요. 다른 손으로 발등을 잡고 엉덩이 쪽으로 천천히 당겨요.',seat:'의자를 잡고 한 발을 의자 밑으로 천천히 밀어 넣어요. 무릎은 바닥 쪽으로 내려요.',half:OTHER_SIDE},
 {id:'hamstring',name:'다리 뒤쪽 늘리기',stand:'한 발을 앞에 두고 발뒤꿈치만 바닥에 대요. 두 손은 굽힌 다리에 얹고 천천히 숙여요.',seat:'한 다리를 앞으로 펴고 발뒤꿈치를 바닥에 대요. 허리를 편 채 천천히 숙여요.',half:OTHER_SIDE},
 {id:'ankle',name:'발목 돌리기',stand:'벽이나 책상, 짝의 어깨를 잡아요. 한 발끝을 바닥에 대고 발목을 천천히 돌려요.',seat:'의자를 잡고 한 발을 살짝 들어요. 발목으로 작은 원을 천천히 그려요.',half:OTHER_SIDE},
 {id:'breath',name:'천천히 숨쉬기',stand:'두 손을 배에 얹어요. 코로 천천히 들이쉬고, 입으로 길게 내쉬어요.',seat:'편하게 앉아 두 손을 배에 얹어요. 코로 천천히 들이쉬고, 입으로 길게 내쉬어요.'},
];
/** 동작마다 버티는 시간(초). 20초면 한 번이 3분쯤이라 정리운동 시간에 맞고, 짧게 할 때 고를 시간도 남겨 둔다. */
export const STRETCH_SECONDS=[20,12,7] as const;
/** 다음 동작 그림을 먼저 보여 주는 시간(초). */
export const STRETCH_LEAD_SECONDS=3;
/** 처음부터 끝까지 걸리는 시간(초). */
export const stretchRunSeconds=(seconds:number)=>STRETCH_POSES.length*(seconds+STRETCH_LEAD_SECONDS);
/** 안내 시간의 반이 지나 반대쪽을 할 때인지. */
export const stretchFlipped=(pose:StretchPose,left:number,seconds:number)=>!!pose.half&&left<=Math.floor(seconds/2);
/** 차분하게 읽을 때 1초에 읽는 글자 수(넉넉하게 잡은 값). */
const SPOKEN_PER_SECOND=5;
/** 동작을 알리는 말. 반대쪽으로 바꾸라는 말이 나오기 전에 다 읽지 못할 만큼 짧은 시간을 골랐으면 이름만 읽는다. */
export function stretchSpeech(index:number,seated:boolean,seconds:number):string{
 const pose=STRETCH_POSES[index],room=STRETCH_LEAD_SECONDS+(pose.half?Math.ceil(seconds/2):seconds);
 const name=`${index===0?'첫 번째':index===STRETCH_POSES.length-1?'마지막':'다음'}, ${pose.name}.`,full=`${name} ${seated?pose.seat:pose.stand}`;
 return full.length<=room*SPOKEN_PER_SECOND?full:name;
}
/** 숨쉬기 동작의 지금 차례. 시간마다 숨을 딱 맞게 나누어 늘 길게 내쉬며 끝난다(20초: 4초·6초 두 번, 12초: 2초·4초 두 번, 7초: 3초·4초 한 번). */
export function breathStep(left:number,seconds:number){
 const breath=seconds/(seconds>=12?2:1),inhale=Math.round(breath*.4);
 return (seconds-left)%breath<inhale?'들이쉬어요':'내쉬어요';
}

/**
 * 기록: 끝까지 안내한 동작(held)만 한 동작으로 적는다. 건너뛴 동작은 '했어요'를 골라도 한 것으로 치지 않고,
 * '쉬었어요'를 고르면 아무 동작도 한 것으로 적지 않는다.
 */
export function stretchResult(held:readonly boolean[],{joined,seconds,seated}:{joined:boolean;seconds:number;seated:boolean}):{amount:number;details:GameResultDetails}{
 const performed=STRETCH_POSES.map((_,i)=>joined&&held[i]===true),count=performed.filter(Boolean).length;
 const skipped=STRETCH_POSES.filter((_,i)=>!performed[i]).map(p=>p.name);
 return {amount:count?100:0,details:{completion:stretchCompletion(performed),participation:count?'performed':'rested',criteria:STRETCH_POSES.map(p=>p.name),metrics:{
  '수행 확인':count===STRETCH_POSES.length?`${count}가지 동작을 모두 했어요.`:count?`${STRETCH_POSES.length}가지 중 ${count}가지를 했어요. 건너뛴 동작: ${skipped.join(', ')}`:'쉬거나 건너뛰었어요.',
  '자세':seated?'앉아서':'서서',
  '선택 시간':`동작마다 ${seconds}초 안내`,
  '기록 기준':'시간 경과로 수행을 판정하지 않아요. 직접 확인한 참여 기록이에요.'}}};
}
