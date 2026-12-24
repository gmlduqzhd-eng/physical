/**
 * 학년으로 찾기: 검색칸에 적은 학년 말('3학년'·'5~6학년'·'고학년'·'초3')을 '학년' 조건과 같은 학년 묶음으로 바꾼다.
 * 활동의 학년은 활동 자료(grades) 한 곳에서만 읽어, 검색과 '학년' 조건이 서로 다르게 답하지 않게 한다.
 */
import type {GameDef} from './gamesData';

export const GRADE_OPTIONS=['1~2학년','3~4학년군','5~6학년군'] as const;
export type GradeOption=typeof GRADE_OPTIONS[number];
/** '학년' 조건과 검색이 함께 쓰는 기준. */
export const fitsGrade=(game:Pick<GameDef,'grades'>,grade:string):boolean=>game.grades.some(g=>g===grade);

const RANGE='~∼〜‐–—−-',JOIN=`[,、·・ᆞ./&${RANGE}]`;
const TAIL='(?:(?:군|용|생|이|은|도|에|에게)(?=\\s|$))?(?:\\s*\\d{1,2}반(?=\\s|$))?';
/** 낱말이 시작되는 자리에서만 찾는다('13학년'이나 '10초 3번'은 학년이 아니다). '3학년 2반'처럼 반을 붙여 적어도 학년만 읽는다. */
const NUMBERS=new RegExp(`(^|\\s)(?:초(?:등(?:학교|학생)?)?\\s*)?((?:[1-6](?:\\s*학년)?\\s*${JOIN}\\s*)*[1-6])\\s*학년${TAIL}`,'g');
const SHORT=new RegExp(`(^|\\s)초(?:등(?:학교|학생)?\\s*)?((?:[1-6]\\s*${JOIN}\\s*)*[1-6])(?=\\s|$)`,'g');
const LEVELS=new RegExp(`(^|\\s)([저중고](?:\\s*${JOIN}?\\s*[저중고])*)\\s*학년${TAIL}`,'g');
/** 학년과 함께 적으면 뜻이 없는 말. '3학년 활동'·'3학년 체육 수업'은 '3학년'과 같은 답을 준다. */
const FILLER=/^(?:활동|체육|수업|놀이|게임|추천)+$/;

/** '3~5'는 3·4·5학년, '3,5'는 3·5학년. */
function gradeNumbers(text:string):number[]{
 const found:number[]=[];let range=false;
 for(const ch of text){
  if(ch>='1'&&ch<='6'){
   const n=Number(ch),from=range&&found.length?found[found.length-1]:n;
   for(let i=Math.min(from,n);i<=Math.max(from,n);i++)found.push(i);
   found.push(n);range=false;
  }else if(RANGE.includes(ch))range=true;
 }
 return found;
}

/**
 * 검색어에 학년 말이 있으면 그 학년 묶음과 나머지 낱말로 나눈다(예: '5학년 교실' → 5~6학년군 + '교실').
 * 묶음이 여럿이면('2,3학년') 모두가 함께 할 수 있는 활동을 찾는다는 뜻이다. 학년 말이 없으면 검색어를 그대로 돌려준다.
 */
export function splitGradeQuery(query:string):{grades:GradeOption[];rest:string}{
 const groups=new Set<number>();
 const numbers=(_:string,lead:string,text:string)=>{for(const n of gradeNumbers(text))groups.add(Math.ceil(n/2)-1);return `${lead} `;};
 const levels=(_:string,lead:string,text:string)=>{for(const ch of text){const i='저중고'.indexOf(ch);if(i>=0)groups.add(i);}return `${lead} `;};
 const left=query.normalize('NFKC').replace(NUMBERS,numbers).replace(SHORT,numbers).replace(LEVELS,levels);
 if(!groups.size)return {grades:[],rest:query};
 const edge=new RegExp(`^${JOIN}+|${JOIN}+$`,'g');
 const words=left.split(/\s+/).map(w=>w.replace(edge,'')).filter(Boolean);
 return {grades:GRADE_OPTIONS.filter((_,i)=>groups.has(i)),rest:words.every(w=>FILLER.test(w))?'':words.join(' ')};
}
