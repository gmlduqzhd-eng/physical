import {seededRandom} from '../funLoop.js';

/**
 * 판 규칙: '한 판 더'로 여는 둘째 판부터 판마다 하나씩 붙는 말로만 하는 약속.
 * 준비물이 없고 교실에서도 되며, TV 소리를 꺼 두어도 되는 것만 둔다(화면 글만 보고도 할 수 있다).
 * 친구를 빼거나 막는 규칙, 눈을 감고 움직이는 규칙은 넣지 않는다.
 * 놀이마다 그 놀이의 신호와 부딪히지 않는 것만 골랐다(예: 문제를 말로 푸는 빙고에는 '말 없이'가 없다).
 */
export interface Twist {id:string;/** 짧은 이름(판 중에 작게 보인다). */ name:string;/** 화면에 크게 보일 한 줄. */ line:string;/** 읽어 줄 말. */ say:string}
const t=(id:string,name:string,line:string):Twist=>({id,name,line,say:`이번 판은 ${line}`});

export const TWISTS:Readonly<Record<string,readonly Twist[]>>={
 'sig-signal-captain':[
  t('quiet','말 없이','말 없이 해요. 모일 때도 손짓으로 불러요.'),
  t('echo','따라 말하기','신호를 따라 말하고 움직여요.'),
  // 빠르기를 바꾸는 규칙은 두지 않는다: 신호등의 '노랑 = 천천히'와 '빨리빨리!'가 뜻을 잃는다.
  t('big','크게 크게','동작을 아주 크게 해요.'),
  t('tiptoe','살금살금','발소리가 안 나게 움직여요.'),
 ],
 'sig-boss-raid':[
  t('count','함께 세기','다 같이 소리 내어 수를 세요.'),
  t('quiet','속으로 세기','말 없이 해요. 수는 속으로 세요.'),
  t('beat','박자 맞추기','팀이 같이 시작하고 같이 끝내요.'),
  // 발소리를 줄이는 규칙은 두지 않는다: 앉아서 하기의 '발 구르기'와 반대다.
  t('big','크게 크게','동작을 크고 또박또박 해요.'),
 ],
 'sig-memory-relay':[
  t('quiet','말 없이','말 없이 눈으로만 외워요.'),
  t('name','이름 부르기','동작 이름을 말하면서 해요.'),
  t('step','또박또박','동작마다 잠깐 멈췄다가 이어 해요.'),
  t('clap','박수 세 번','끝낸 모둠에게 박수를 세 번 쳐요.'),
 ],
 'sig-mirror-pair':[
  t('quiet','말 없이','말 없이 해요. 찾은 곳은 손으로 가리켜요.'),
  t('face','표정도 거울','표정도 똑같이 따라 해요.'),
  t('tell','말로 알리기','찾은 곳을 짝에게 말로 알려 줘요.'),
  t('wave','손 인사','리더가 바뀔 때 짝과 손 인사를 해요.'),
 ],
 'sig-move-bingo':[
  t('count','함께 세기','동작을 다 같이 소리 내어 세요.'),
  t('turns','돌아가며 고르기','칸은 한 사람씩 돌아가며 골라요.'),
  t('clap','박수 보내기','다른 팀이 해내면 박수를 쳐 줘요.'),
  t('soft','사뿐히','발소리가 안 나게 사뿐히 움직여요.'),
 ],
 'sig-stage-show':[
  t('slow','느린 화면','느린 화면처럼 천천히 보여 줘요.'),
  t('face','표정 크게','표정을 크게 지어서 보여 줘요.'),
  t('hold','끝은 얼음','끝 자세에서 속으로 셋을 세며 멈춰요.'),
  t('quiet','말 없이 준비','준비도 말 없이 손짓으로 정해요.'),
 ],
 // 법칙은 화면이 정하므로, 법칙과 겹치지 않게 탐정과 맞히는 방법만 바꾼다.
 'sig-secret-law':[
  t('talk','탐정 회의','탐정끼리 의논하고 한 사람이 답해요.'),
  t('small','작게 작게','법칙을 작게 지켜서 탐정을 헷갈리게 해요.'),
  t('ask','하나만 묻기','탐정이 답하기 전에 하나만 물어볼 수 있어요.'),
 ],
 // 제자리에서 움직이다 멈추는 준비운동: 멈추는 모양은 마당마다 화면이 정하므로(한 발로, 가장 낮게…) 모양과 겹치지 않는 것만 둔다.
 'sig-surprise-freeze':[
  t('face','재미있는 표정','재미있는 표정으로 멈춰요.'),
  t('hush','소리도 얼음','멈출 때 아무 소리도 내지 않아요.'),
  t('tiptoe','살금살금','움직일 때 발소리가 안 나게 해요.'),
 ],
};
export const twistsOf=(gameId:string|undefined):readonly Twist[]=>(gameId&&TWISTS[gameId])||[];
export const getTwist=(gameId:string|undefined,id:string|undefined|null):Twist|undefined=>id?twistsOf(gameId).find(x=>x.id===id):undefined;

/**
 * 이 판의 규칙. 첫 판(round 0)에는 없고, 둘째 판부터 씨앗과 판 번호로 정한다(같은 값이면 늘 같다).
 * prev: 바로 앞 판의 규칙. 같은 규칙이 연달아 나오지 않게 뺀다.
 */
export function twistFor(gameId:string,seed:number,round:number,prev?:string|null):Twist|undefined{
 if(!(round>=1))return undefined;
 const all=twistsOf(gameId),pool=all.length>1?all.filter(x=>x.id!==prev):all;
 return pool[Math.floor(seededRandom((seed>>>0)*31+round)()*pool.length)];
}
/** 수업 끝에 고를 세 장. 씨앗이 같으면 같은 세 장이 같은 차례로 나온다. 규칙이 없는 놀이는 빈 목록. */
export function twistChoices(gameId:string|undefined,seed:number,count=3):Twist[]{
 const rnd=seededRandom((seed>>>0)+17),list=[...twistsOf(gameId)];
 for(let k=list.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[list[k],list[j]]=[list[j],list[k]];}
 return list.slice(0,count);
}
