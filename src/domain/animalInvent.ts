import {seededRandom} from './funLoop.js';
import {INVENT_ID,type LowMove} from './lowPlays.js';
import {CLASS_ANIMAL_MAX,type ClassAnimal} from './classAnimalPick.js';

/**
 * 1~2학년 '우리 반 동물 발명': 카드 세 장(다리·팔·표정)으로 새 동물을 만들고, 그 동물이 어떻게 걷는지는 모둠이 정한다.
 * 화면은 카드와 '이렇게 해 봐요' 한 줄만 준다. 처음이라 카드는 갈래마다 네 장만 둔다(4×4×4=64마리).
 * 카드 동작은 교실 제자리와 책상 사이에서 할 수 있는 것만 넣었다: 달리기·눕기·기어가기·눈 감기는 없다.
 */
export {INVENT_ID};
export type AnimalPart='legs'|'arms'|'face';
export interface AnimalCard {id:string;part:AnimalPart;/** 카드에 크게 적는 말. */label:string;/** '이렇게 해 봐요' 한 줄. */hint:string;/** 그림 어린이의 동작(다리·팔 카드). */move?:LowMove;/** 표정 카드의 그림 글자. */emoji?:string}
const card=(part:AnimalPart,id:string,label:string,hint:string,show:LowMove|string):AnimalCard=>({id,part,label,hint,...(part==='face'?{emoji:show}:{move:show as LowMove})});
export const PART_LABEL:Readonly<Record<AnimalPart,string>>={legs:'다리',arms:'팔',face:'얼굴'};
export const ANIMAL_CARDS:Readonly<Record<AnimalPart,readonly AnimalCard[]>>={
 legs:[
  card('legs','hop','깡충깡충','제자리에서 작게 뛰어요.','hop'),
  card('legs','sneak','살금살금','발소리가 안 나게 걸어요.','sneak'),
  card('legs','side','옆으로 한 발씩','옆으로 한 발씩 옮겨요.','crab'),
  card('legs','big','크게 한 걸음씩','무릎을 높이 들고 걸어요.','bigStep'),
 ],
 arms:[
  card('arms','wing','날개처럼','두 팔을 위아래로 펄럭여요.','flap'),
  card('arms','trunk','긴 코처럼','두 손을 모아 길게 흔들어요.','trunk'),
  card('arms','swim','헤엄치듯','두 팔로 물을 갈라요.','swim'),
  card('arms','tall','머리 위로 쭉','두 팔을 높이 뻗어요.','stretchTall'),
 ],
 // 소리 없이 얼굴로만 한다. 눈을 감는 표정은 넣지 않는다(졸린 얼굴도 눈은 뜬다).
 face:[
  card('face','sleepy','졸린 얼굴','눈은 뜨고 크게 하품해요.','🥱'),
  card('face','surprised','깜짝 놀란 얼굴','눈과 입을 동그랗게 해요.','😮'),
  card('face','smile','활짝 웃는 얼굴','이가 보이게 웃어요.','😄'),
  card('face','pout','입을 쭉 내민 얼굴','입술을 앞으로 쭉 내밀어요.','😗'),
 ],
};
export const ANIMAL_PARTS:readonly AnimalPart[]=['legs','arms','face'];
/**
 * 이름 조각. 하늘·숲에서 온 말과 귀여운 끝말만 쓴다: 몸 생김새·빠르기·잘하고 못함을 가리키는 말, 사람 이름으로 흔한 말,
 * 붙였을 때 다른 뜻이 되는 말은 넣지 않았다(48가지를 모두 읽어 보고 정했다). 글자는 받지 않고 이 조각으로만 만든다.
 */
export const NAME_FRONTS:readonly (readonly [id:string,text:string])[]=[['byeol','별'],['sol','솔'],['dal','달'],['gureum','구름'],['banjjak','반짝'],['kong','콩'],['bangul','방울'],['porong','포롱']];
export const NAME_BACKS:readonly (readonly [id:string,text:string])[]=[['tori','토리'],['nyangi','냥이'],['gomi','곰이'],['mongi','몽이'],['pongi','퐁이'],['mungchi','뭉치']];
export const NAME_CHOICES=3;
/** 이름 id('byeol-tori')를 화면 글('별토리')로. 지금 없는 조각이면 undefined. */
export function animalName(id:string):string|undefined{
 const [f,b,...rest]=id.split('-'),front=NAME_FRONTS.find(x=>x[0]===f),back=NAME_BACKS.find(x=>x[0]===b);
 return front&&back&&!rest.length?front[1]+back[1]:undefined;
}
export interface InventedAnimal {cards:readonly [AnimalCard,AnimalCard,AnimalCard];/** 이름 후보 id 세 개. */names:readonly string[]}
const cardOf=(part:AnimalPart,id:string)=>ANIMAL_CARDS[part].find(c=>c.id===id);
const sameCards=(a:Pick<ClassAnimal,AnimalPart>,legs:string,arms:string,face:string)=>a.legs===legs&&a.arms===arms&&a.face===face;
/**
 * 이번 판의 새 동물과 이름 후보 세 개. 같은 씨앗과 같은 반 동물이면 늘 같다(화면을 다시 그리거나 새로고침해도 그 동물이다).
 * 우리 반에 이미 있는 동물과 똑같은 카드 조합, 이미 쓴 이름은 뽑지 않는다. 후보 셋은 앞 조각도 뒤 조각도 서로 다르다.
 */
export function inventAnimal(seed:number,have:readonly ClassAnimal[]=[]):InventedAnimal{
 const rnd=seededRandom(seed),pick=<T,>(list:readonly T[])=>list[Math.floor(rnd()*list.length)];
 let legs=pick(ANIMAL_CARDS.legs),arms=pick(ANIMAL_CARDS.arms),face=pick(ANIMAL_CARDS.face);
 // 저장은 다섯 마리까지라 겹치지 않는 조합이 늘 남아 있다.
 while(have.some(a=>sameCards(a,legs.id,arms.id,face.id))){legs=pick(ANIMAL_CARDS.legs);arms=pick(ANIMAL_CARDS.arms);face=pick(ANIMAL_CARDS.face);}
 const used=new Set(have.map(a=>a.name)),names:string[]=[];
 const fronts=[...NAME_FRONTS],backs=[...NAME_BACKS];
 while(names.length<NAME_CHOICES){
  const f=pick(fronts),b=pick(backs),id=`${f[0]}-${b[0]}`;
  if(used.has(id))continue;
  names.push(id);fronts.splice(fronts.indexOf(f),1);backs.splice(backs.indexOf(b),1);
 }
 return {cards:[legs,arms,face],names};
}
/** 저장된 동물을 카드와 이름으로 푼다. 지금 없는 카드·이름이면 undefined(화면에 내지 않는다). */
export function shownAnimal(a:ClassAnimal):{cards:readonly [AnimalCard,AnimalCard,AnimalCard];name:string}|undefined{
 const legs=cardOf('legs',a.legs),arms=cardOf('arms',a.arms),face=cardOf('face',a.face),name=animalName(a.name);
 return legs&&arms&&face&&name?{cards:[legs,arms,face],name}:undefined;
}
/** 지난번 우리 반 동물: 화면에 낼 수 있는 가장 새 동물. */
export const lastAnimal=(have:readonly ClassAnimal[])=>have.map(shownAnimal).find(a=>!!a);
/** 새 동물을 맨 앞에 넣고 다섯 마리까지만 남긴다. */
export const keepAnimal=(have:readonly ClassAnimal[],animal:InventedAnimal,name:string,at:number):ClassAnimal[]=>
 [{legs:animal.cards[0].id,arms:animal.cards[1].id,face:animal.cards[2].id,name,at},...have].slice(0,CLASS_ANIMAL_MAX);
