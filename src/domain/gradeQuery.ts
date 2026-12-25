/**
 * 학년으로 찾기: 검색칸에 적은 학년 말('3학년'·'5~6학년'·'고학년'·'초3'·'1학년부터 3학년')을 '학년' 조건과 같은 학년 묶음으로 바꾼다.
 * 활동의 학년은 활동 자료(grades) 한 곳에서만 읽어, 검색과 '학년' 조건이 서로 다르게 답하지 않게 한다.
 */
import type {GameDef} from './gamesData';

export const GRADE_OPTIONS=['1~2학년','3~4학년군','5~6학년군'] as const;
export type GradeOption=typeof GRADE_OPTIONS[number];
/** '학년' 조건과 검색이 함께 쓰는 기준. */
export const fitsGrade=(game:Pick<GameDef,'grades'>,grade:string):boolean=>game.grades.some(g=>g===grade);

const RANGE='~∼〜‐–—−-',JOINS=',、·・ᆞ./&',JOIN=`[${JOINS}${RANGE}]`,MARKS=`${JOINS}?!:;()${RANGE}`,MARK=`[${MARKS}]`;
// 아래 규칙은 띄어쓰기를 한 칸으로 줄인 글에만 쓴다. 같은 글을 두 가지로 읽을 수 있는 자리가 없어야 긴 글에서도 멈추지 않는다.
const AND='이랑|랑|이나|하고|과|와|부터|에서',SEP=` ?(?:${JOIN}|${AND}) ?`,NUMBERS=`([1-6](?:${SEP}[1-6])*)`,SCHOOL='초(?:등(?:학교|학생)?)? ?';
/** 학년 뒤에 붙는 말: '3학년이랑'·'4학년들도'·'5학년까지'. */
const PARTICLE=`${AND}|까지|으로|에게|끼리|에|의|을|를|이|은|도|만`,TAIL=`(?:군|들|생|용){0,2}(?: ?(${PARTICLE}))?`;
/** '3학년'·'초등 5~6학년'·'저중학년'. 뒤에 붙는 말은 거기서 낱말이 끝나거나 다른 학년이 이어질 때만 뗀다('3학년과학'의 '과'는 남긴다). */
const FULL=`(?:(?:${SCHOOL})?${NUMBERS}|([저중고](?:(?:${SEP}| ?)[저중고])*)) ?학년(?:${TAIL}(?=[ 1-6]|${MARK}|$))?`;
/** '학년' 없이 적은 '초3'·'초 3'은 거기서 낱말이 끝나야 학년이다('초 3분'은 아니다). */
const SHORT=`${SCHOOL}${NUMBERS}${TAIL}(?=${MARK}*(?: |$)|${MARK}+초)`;
/** 학년 한 토막. '3학년 2반'처럼 반을 붙여 적어도 학년만 읽는다. */
const PIECE=new RegExp(`([ ${MARKS}]*)(?:${FULL}|${SHORT})(?: ?\\d{1,2}반(?:${PARTICLE})?(?= |${MARK}|$))?`,'y');
const EDGE=new RegExp(`^${MARK}+|${MARK}+$`,'g'),LEVEL_GRADES:Readonly<Record<string,string>>={저:'1~2',중:'3~4',고:'5~6'};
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
 const text=query.normalize('NFKC').replace(/\s+/g,' ');
 if(!/학년|초/.test(text))return {grades:[],rest:query};
 // 낱말이 시작되는 자리나 다른 학년 바로 뒤에서만 찾는다('13학년'이나 '10초 3번'은 학년이 아니다).
 let said='',left='',from=false;
 for(let at=0;at<text.length;){
  PIECE.lastIndex=at;const piece=PIECE.exec(text);
  // '10 초 3'처럼 숫자 뒤에 띄어 적은 '초'는 초등이 아니라 시간이다.
  if(piece&&!(piece[5]&&/초 \d/.test(piece[0])&&/\d $/.test(left.slice(-2)))){
   const [whole,lead,numbers,levels,tail,short,shortTail]=piece;
   said+=`${from?'~':lead},${numbers??levels??short}`;from=/부터|에서/.test(tail??shortTail??'');
   left+=' ';at+=whole.length;
  }else{
   const end=text.indexOf(' ',at)+1||text.length;
   left+=text.slice(at,end);at=end;from=false;
  }
 }
 const groups=new Set(gradeNumbers(said.replace(/부터|에서/g,'~').replace(/[저중고]/g,level=>LEVEL_GRADES[level])).map(n=>Math.ceil(n/2)-1));
 if(!groups.size)return {grades:[],rest:query};
 const words=left.split(' ').map(w=>w.replace(EDGE,'')).filter(Boolean);
 return {grades:GRADE_OPTIONS.filter((_,i)=>groups.has(i)),rest:words.every(w=>FILLER.test(w))?'':words.join(' ')};
}
