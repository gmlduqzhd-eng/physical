/**
 * 제목이나 활동 이름을 줄이 나뉘어도 읽히는 덩어리로 가른다.
 * '출동! 할 / 때만', '발 모양 세 / 가지', '🥁 / 하나씩', '연구소 / · 코딩'처럼 붙어 있어야 할 말이 갈라지지 않게 한다.
 * 글자는 하나도 바꾸지 않는다(이어 붙이면 원래 글). 그래서 검색과 화면 읽기에 영향이 없다.
 */
export interface LineChunk {text:string;keep:boolean}
/** 이보다 긴 덩어리는 묶지 않는다(좁은 칸을 넘치지 않게). */
export const MAX_KEEP=11;
const EMOJI=/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\p{Regional_Indicator})+$/u;
const COUNT=/^(?:한|두|세|네|몇|다섯|여섯|\d+(?:~\d+)?)$/;
const UNIT=/^(?:가지|번|명|개|분|초|판|장|줄|칸|쪽|차시|점|바퀴|팀|걸음|사람|발|손|박자|단계)/;
/** 앞말과 뒷말이 한 덩어리인 짝: '할 때', '안 한', '적을 때'. */
const PAIRS:readonly (readonly [RegExp,RegExp])[]=[[/^(?:할|갈|볼|쓸|될)$/,/^(?:때|수|것|줄|곳)/],[/^(?:안|못)$/,/^(?:한|된|해|돼)/],[/(?:을|는)$/,/^(?:때|수(?:$|가|도|는))/]];
/** 앞말(a)과 뒷말(b) 사이에서 줄을 나누면 안 되는지. */
export function glued(a:string,b:string):boolean{
 return EMOJI.test(a)||/^[·→▶/)]/.test(b)||(COUNT.test(a)&&UNIT.test(b))||PAIRS.some(([x,y])=>x.test(a)&&y.test(b));
}
export function lineChunks(text:string):LineChunk[]{
 const words=text.split(' '),groups:string[][]=[];
 words.forEach((word,i)=>{
  const last=groups.at(-1);
  if(last&&glued(words[i-1],word)&&[...last.join(' '),...word].length<MAX_KEEP)last.push(word);
  else groups.push([word]);
 });
 const out:LineChunk[]=[];
 const push=(part:string,keep:boolean)=>{const prev=out.at(-1);if(prev&&!prev.keep&&!keep)prev.text+=part;else out.push({text:part,keep});};
 groups.forEach((group,i)=>{
  if(i)push(' ',false);
  const joined=group.join(' ');
  // 뒤보기 정규식은 옛 아이폰에서 앱을 못 열게 하므로 쓰지 않는다(r173).
  // 띄어쓰기 없는 '상체·하체'는 가운뎃점 앞에서 끊기지 않게 한다.
  if(group.length>1||(/\S·\S/.test(joined)&&[...joined].length<=MAX_KEEP))push(joined,true);
  else if(/\S·\S/.test(joined))(joined.match(/[^·]*·|[^·]+/g)??[]).forEach(part=>push(part,part.length>1&&[...part].length<=MAX_KEEP));
  else push(joined,false);
 });
 return out;
}
