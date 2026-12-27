/**
 * 우리 반이 '우리 반 동물 발명'에서 만든 동물. 카드 세 장과 이름 조각의 번호만 적는다(글자를 받아 적지 않아 학생 이름·개인 정보가 들어갈 길이 없다).
 * 반마다 최근 다섯 마리까지만 둔다(새 동물이 맨 앞). 보관 파일도 이 모양만 읽는다: 카드·이름 목록을 끌어오지 않게 여기서는 모양만 보고,
 * 지금 있는 카드·이름인지는 쓰는 곳(animalInvent)에서 본다.
 */
export interface ClassAnimal {/** 다리 카드 id */ legs:string;/** 팔 카드 id */ arms:string;/** 표정 카드 id */ face:string;/** 이름 id('앞 조각-뒤 조각') */ name:string;/** 이름을 지은 때(ms) */ at:number}
export const CLASS_ANIMAL_MAX=5;
const ID=/^[a-z0-9-]{1,40}$/;
const one=(raw:unknown):ClassAnimal|null=>{
 if(!raw||typeof raw!=='object')return null;
 const {legs,arms,face,name,at}=raw as Record<string,unknown>;
 if(![legs,arms,face,name].every(v=>typeof v==='string'&&ID.test(v))||typeof at!=='number'||!Number.isFinite(at)||at<0)return null;
 return {legs:legs as string,arms:arms as string,face:face as string,name:name as string,at:Math.round(at)};
};
/** 저장된 값을 믿지 않고 걸러 낸다. 모양이 틀린 동물은 빼고, 다섯 마리까지만 남긴다. */
export const parseClassAnimals=(raw:unknown):ClassAnimal[]=>Array.isArray(raw)?raw.map(one).filter((a):a is ClassAnimal=>!!a).slice(0,CLASS_ANIMAL_MAX):[];
