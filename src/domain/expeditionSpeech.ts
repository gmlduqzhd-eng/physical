/**
 * 원정·신체 놀이에서 소리 내어 읽는 말. 화면 글('좁은 길: 옆걸음')은 멀리서 보기 좋은 짧은 이름표라
 * 그대로 읽으면 기계처럼 들린다. 그래서 선생님이 말하듯 고친 문장을 따로 둔다. 화면 글은 바꾸지 않는다.
 *
 * - 지금 고를 수 있는 원정은 모두 한 줄씩 직접 썼다. 쉬운 동작을 켜면 그 줄 대신 쉬운 동작 줄을 읽는다(뒤에 덧붙이지 않는다).
 * - 표에 없는 원정·합쳐진 놀이는 spokenLine이 이름표를 해요체로 바꾼다.
 */
import {withParticle} from './koreanParticle.js';

const SHAPE=/[●▲■◆★♥○△□◇]/g,SHAPE_NAME:Readonly<Record<string,string>>={'●':'동그라미','▲':'세모','■':'네모','◆':'마름모','★':'별','♥':'하트'};
/** 색 이름표를 꾸미는 말로: '빨강 ●' → '빨간'. */
const COLOR_WORD:Readonly<Record<string,string>>={빨강:'빨간',파랑:'파란',노랑:'노란',초록:'초록',보라:'보라',주황:'주황'};
const colorIn=(text:string)=>COLOR_WORD[/빨강|파랑|노랑|초록|보라|주황/.exec(text)?.[0]??'']??'';

const parts=(ch:string)=>{const c=ch.charCodeAt(0)-0xac00;return c<0||c>11171?null:{lead:Math.floor(c/588),vowel:Math.floor(c%588/28),tail:c%28};};
const join=(lead:number,vowel:number,tail=0)=>String.fromCharCode(0xac00+lead*588+vowel*28+tail);
/** 규칙대로 바꾸면 틀리는 말. */
const IRREGULAR:readonly (readonly [string,string])[]=[['걷','걸어'],['듣','들어'],['싣','실어'],['딛','디뎌'],['잇','이어'],['젓','저어'],['짓','지어'],['눕','누워'],['줍','주워'],['돕','도와'],['따르','따라']];
/** '던지'(던지기의 줄기) → '던져요'. */
export function politeVerb(stem:string):string{
 for(const [from,to] of IRREGULAR)if(stem.endsWith(from))return stem.slice(0,-from.length)+to+'요';
 const last=parts(stem.slice(-1)),head=stem.slice(0,-1);
 if(!last)return stem+'해요';
 if(stem.endsWith('하'))return head+'해요';
 const before=parts(head.slice(-1)),bright=(v:number|undefined)=>v===0||v===8;
 if(last.tail)return stem+(bright(last.vowel)?'아요':'어요');
 switch(last.vowel){
  case 8:return head+join(last.lead,9)+'요';// 보 → 봐
  case 13:return head+join(last.lead,14)+'요';// 멈추 → 멈춰
  case 20:return head+join(last.lead,6)+'요';// 던지 → 던져
  case 11:return head+join(last.lead,10)+'요';// 되 → 돼
  case 16:return stem+'어요';// 쉬 → 쉬어
  case 18:
   if(last.lead===5&&before&&!before.tail)return head.slice(0,-1)+join(before.lead,before.vowel,8)+(bright(before.vowel)?'라요':'러요');// 고르 → 골라, 구르 → 굴러
   return head+join(last.lead,bright(before?.vowel)?0:4)+'요';// 모으 → 모아, 쓰 → 써
  default:return stem+'요';// 가·서·보내
 }
}
/** 이름씨로 끝난 말의 마무리. 앞에서부터 먼저 맞는 것을 쓴다. */
const NOUN_END:readonly (readonly [RegExp,string])[]=[
 [/^(?![\s\S]*제자리\s한 걸음$)([\s\S]*?)(?:\s|^)한 걸음$/,'$1 한 걸음 가요'],[/작은 걸음$/,'작게 걸어요'],[/작은 (.+) 딛기$/,'작게 $1 디뎌요'],[/넓은 걸음$/,'넓게 걸어요'],[/큰 걸음$/,'크게 걸어요'],[/옆걸음$/,'옆으로 걸어요'],[/제자리걸음$/,'제자리에서 걸어요'],
 [/준비$/,'준비해요'],[/지지$/,'버텨요'],[/원$/,'원을 그려요'],[/작은 원$/,'작은 원을 그려요'],[/동작$/,'움직여요'],[/위로$/,'위로 올려요'],[/(왼쪽|오른쪽|정면)으로$/,'$1으로 돌아요'],[/(보기|받기|보내기) 역할$/,'$1 역할을 해요'],[/로$/,'로 가요'],
 [/(표현|비교|연결|유지|통과|이동|관찰|교대|확인|조절|회수|방문|정리|기록|운반|도착|귀환|배치|재시도|참여|배송|시도|선택)$/,'$1해요'],
];
/**
 * 이름표 한 줄을 해요체 한 문장으로 바꾼다. 이미 문장(…요./…다.)이면 기호만 걷어 낸다.
 * '빨강 ● 표적에 던지기' → '빨간 표적에 던져요.'
 */
export function spokenLine(label:string):string{
 const clean=label.replace(/[(（][^)）]*[)）]?/g,'').replace(/((?:빨강|파랑|노랑|초록|보라|주황|정지)) [●▲■◆★♥]/g,'$1').replace(SHAPE,c=>SHAPE_NAME[c]??'').replace(/\s*→\s*/g,', ').replace(/(빨강|파랑|노랑)(?=\s+[가-힣])/g,c=>COLOR_WORD[c])
  .replace(/([가-힣]):\s+/g,'$1, ').replace(/\s*·\s*/g,', ').replace(/스텝를/g,'스텝을').replace(/\s{2,}/g,' ').trim();
 return clean.match(/[\s\S]*?(?:[.!?](?=\s)|$)/g)!.map(s=>s.trim()).map(sentence=>{
  const body=sentence.replace(/[.!?,\s]+$/,'');
  if(!body)return '';
  if(/(요|다)$/.test(body))return body+(/[!?]$/.test(sentence)?sentence.slice(-1):'.');
  if(/기$/.test(body)&&!/(크기|굵기|빠르기|세기|이야기|경기)$/.test(body)){
   const words=body.split(' '),verb=words.pop()!;
   // 앞 토막도 '-기'로 이어져 있으면('공 굴리기, 막기') 앞은 '-고'로 잇는다.
   return [...words.map(w=>/[가-힣]기,$/.test(w)?w.slice(0,-2)+'고':w),politeVerb(verb.slice(0,-1))].join(' ')+'.';
  }
  for(const [end,to] of NOUN_END)if(end.test(body))return body.replace(end,to).trim()+'.';
  // 갈 곳만 적힌 이름표('초록 ◆', '왼쪽', '중앙 출발점')
  if(COLOR_WORD[body])return `${COLOR_WORD[body]} 쪽으로 가요.`;
  if(/(앞|뒤|왼쪽|오른쪽|출발점|\d열|구역)$/.test(body))return withParticle(body,'으로')+' 가요.';
  return withParticle(body,'을를')+' 해요.';
 }).filter(Boolean).join(' ');
}

type Lines=readonly [say:string,easy:string];
interface SpokenStep {title:string;instruction:string;beats?:readonly string[]}
/** 원정마다 직접 쓴 말. 앞은 기본 동작, 뒤는 쉬운 동작(거리를 줄이거나 앉아서 팔로). */
const LINES:Readonly<Record<string,(step:SpokenStep,color:string)=>Lines|null>>={
 S03:s=>{const [,rule,side]=/^(거꾸로|그대로)! (왼쪽|오른쪽)/.exec(s.instruction)??[];return rule?[`${rule}! ${side}!`,`${rule}! 팔을 ${side}으로!`]:null;},
 S05:()=>['기억한 순서대로 다녀와요.','기억한 순서대로 팔로 가리켜요.'],
 S06:s=>{const sum=/값이 (\d+)인/.exec(s.instruction)?.[1];return sum?[`더해서 ${sum}! 두 숫자를 찾아가요.`,`더해서 ${sum}! 두 숫자를 가리켜요.`]:null;},
 S07:(s,c)=>s.instruction.endsWith('세우기')?[`${c} 콘을 세워요.`,`${c} 콘 쪽이에요. 팔을 세워요.`]:[`${c} 콘을 눕혀요.`,`${c} 콘 쪽이에요. 팔을 눕혀요.`],
 S10:s=>/평지/.test(s.instruction)?['평지예요. 크게 걸어요!','평지예요. 팔을 크게 저어요!']:/좁은 길/.test(s.instruction)?['좁은 길이에요. 옆으로 걸어요!','좁은 길이에요. 팔을 옆으로 뻗어요!']:['풀숲이에요. 무릎을 들고 걸어요!','풀숲이에요. 팔을 번갈아 들어요!'],
 S12:()=>['네 칸에서 박자에 맞춰 발을 옮겨요.','박자에 맞춰 양팔을 번갈아 움직여요.'],
 S19:s=>{const [from,to]=[...s.instruction.matchAll(/빨강|파랑|노랑|초록/g)].map(m=>COLOR_WORD[m[0]]);return [/갔다 와요/.test(s.instruction)?`${from} 곳에서 ${to} 곳까지 갔다 와요. 스카프는 손을 바꿔 받아요.`:`${from} 곳에서 ${to} 곳으로 가요. 스카프는 손을 바꿔 받아요.`,'박자에 맞춰 양팔을 번갈아 움직여요.'];},
 S30:()=>['내 빠르기로 다녀와요. 돌아오면 단추를 눌러요.','내 빠르기로 팔을 저어요. 다 하면 단추를 눌러요.'],
 S31:(s,c)=>/회수/.test(s.instruction)?['모두 멈춰요! 다 멈추면 공을 가지러 가요.','모두 멈춰요! 다 멈추면 천천히 가져와요.']:/바꾸기/.test(s.instruction)?[`${c} 쪽으로 던질 자리를 옮겨요.`,`${c} 쪽으로 몸을 돌려요.`]:((n:string)=>[`${c} 표적에 ${n}던져요!`,`가까이에서 ${c} 표적에 ${n}던져요!`] as const)(/1개/.test(s.instruction)?'한 개 ':/2개/.test(s.instruction)?'두 개 ':''),
 S32:s=>/왼쪽/.test(s.instruction)?['왼쪽이에요. 공을 벽에 보내고 받아요!','왼쪽이에요. 가까이에서 공을 보내고 받아요!']:/가운데/.test(s.instruction)?['가운데로 옆걸음! 공을 벽에 보내고 받아요.','가운데예요. 가까이에서 공을 보내고 받아요!']:['오른쪽으로 가요. 공을 벽에 보내고 받아요!','오른쪽이에요. 가까이에서 공을 보내고 받아요!'],
 S33:(s,c)=>{if(/번갈아/.test(s.instruction)){const both=[...s.instruction.matchAll(/빨강|파랑/g)].map(m=>`${COLOR_WORD[m[0]]} 문`).join(', ');return [`${both}에 번갈아 굴려요! 짝은 옆걸음으로 막아요.`,`${both}에 번갈아 살살 굴려요. 짝은 앉아서 막아요.`];}return /역할/.test(s.instruction)?['역할을 바꿔요!','역할을 바꿔요!']:[`${c} 문으로 굴려요! 짝은 옆걸음으로 막아요.`,`${c} 문으로 살살 굴려요. 짝은 앉아서 막아요.`];},
 S35:s=>/1번/.test(s.instruction)?['1번 자리예요. 왼손으로 풍선을 띄워요!','1번 자리예요. 앉아서 왼손으로 풍선을 띄워요!']:/2번/.test(s.instruction)?['2번 자리예요. 오른손으로 풍선을 띄워요!','2번 자리예요. 앉아서 오른손으로 풍선을 띄워요!']:['3번 자리예요. 두 손으로 번갈아 풍선을 띄워요!','3번 자리예요. 앉아서 두 손으로 번갈아 풍선을 띄워요!'],
 S36:(s,c)=>/멈추기/.test(s.instruction)?['콘 옆이에요. 발바닥으로 공을 멈춰요!','콘 쪽에서 팔을 멈춰요!']:[`${c} 콘까지 발로 공을 몰아요!`,`${c} 콘 쪽으로 팔을 뻗어요!`],
 S37:s=>/역할/.test(s.instruction)?['역할을 바꿔요!','역할을 바꿔요!']:/가운데/.test(s.instruction)?['가운데로 왔다가 오른쪽으로! 공을 받아요.','이번에는 오른쪽! 팔을 뻗어 받아요.']:['왼쪽으로 옆걸음! 공을 받아요.','왼쪽이에요. 팔을 뻗어 받아요.'],
 S38:s=>/1번/.test(s.instruction)?['1번 자리예요. 라켓 위에 공을 올리고 멈춰요.','1번 자리예요. 앉아서 라켓 위 공을 멈춰요.']:/2번/.test(s.instruction)?['2번 자리예요. 공을 한 번 튀기고 받아요.','2번 자리예요. 앉아서 한 번 튀기고 받아요.']:['3번 자리예요. 방향을 바꿔 돌아와요.','3번 자리예요. 라켓 방향을 천천히 바꿔요.'],
 T01:()=>['내 표식을 찾아가요. 모두 서면 손을 들어요!','내 표식을 가리켜요. 다 찾으면 손을 들어요!'],
 T02:s=>{if(/흩어져/.test(s.instruction))return ['흩어져서 천천히 걸어요.','팔을 풀고 천천히 흔들어요.'];const shape=/한 줄|세모|네모/.exec(s.instruction)?.[0]??'';return /다시/.test(s.instruction)?[`다시 ${shape} 모양으로 서요!`,`다시 팔로 ${shape} 모양을 만들어요!`]:[`${shape} 모양으로 서요. 서로 밀지 않아요.`,`팔로 ${shape} 모양을 만들어요.`];},
 T06:s=>/글자의 뜻/.test(s.instruction)?['글자의 뜻을 봐요. 그 색 표식에 한 사람씩 다녀와요.','글자의 뜻을 보고 맞는 색을 가리켜요.']:['이번에는 글자의 색을 봐요. 그 색 표식에 한 사람씩 다녀와요.','이번에는 글자의 색을 보고 맞는 색을 가리켜요.'],
 T07:()=>['한 사람씩 가요. 내 숫자를 차례로 밟고 와요.','한 사람씩 해요. 내 숫자를 차례로 가리켜요.'],
 T21:s=>/서서 공 보내기/.test(s.instruction)?['내 표식에 서서 공을 보내요.','앉아서 공을 굴려 보내요.']:/빈자리로 이동/.test(s.instruction)?['공을 보냈으면 빈자리로 가요!','공을 보냈으면 빈자리를 가리켜요!']:['모두 받고 움직일 때까지 이어 가요.','모두 받을 때까지 이어 가요.'],
 T26:(s,c)=>/정지/.test(s.instruction)?['정지! 발바닥으로 공을 멈춰요!','정지! 팔을 멈춰요!']:[`${c} 출구로 공을 몰아요!`,`${c} 출구 쪽으로 팔을 뻗어요!`],
 T31:s=>/운반/.test(s.instruction)?['천에 공을 싣고 함께 옆으로 걸어요.','앉아서 천을 함께 들어요.']:/회전/.test(s.instruction)?['이제 넓게 돌아서 가요.','천을 함께 천천히 돌려요.']:['공이 떨어지지 않게 천을 함께 낮춰요.','천을 함께 천천히 낮춰요.'],
 T34:s=>/놓아요/.test(s.instruction)?['뒤에 있는 발판을 한 걸음 앞에 놓아요.','발판을 손이 닿는 앞자리에 놓아요.']:['앞 발판으로 걸어가요. 도착할 때까지 이어 가요!','발판을 손으로 하나씩 짚으며 이어 가요!'],
 T35:s=>{const order=[...s.instruction.matchAll(/빨강|파랑|노랑|초록/g)].map(m=>m[0]).join(', ');return order?[`한 사람씩 콘을 놓아요. ${order} 순서예요.`,`${order} 순서로 콘을 가리켜요.`]:['그림과 콘 순서가 같은지 함께 봐요.','그림과 콘 순서가 같은지 함께 봐요.'];},
 T37:(s,c)=>/둥근/.test(s.instruction)?['규칙이 바뀌었어요! 둥근 공은 첫째 바구니로 옮겨요.','규칙이 바뀌었어요! 둥근 공은 첫째 바구니에 넣어요.']:/네모난/.test(s.instruction)?['네모난 콩주머니는 둘째 바구니로 옮겨요.','앉아서 네모난 콩주머니를 둘째 바구니에 넣어요.']:[`${c} 콩주머니는 ${c} 바구니로 옮겨요.`,`앉아서 ${c} 콩주머니를 ${c} 바구니에 넣어요.`],
 T42:s=>/바꿔/.test(s.instruction)?['이제 구역을 바꿔요!','이제 맡은 동작을 바꿔요!']:['내 구역에서 맡은 동작을 해요.','앉아서 맡은 동작을 해요.'],
};
/** 말 한 번의 가장 긴 길이. 넘으면 앞부분(꾸밈말)을 떼고 읽는다. */
export const SPOKEN_MAX=60;
/** 원정 한 단계에서 읽을 말. easy=쉬운 동작을 켰을 때 대신 읽는 말. */
export function expeditionSay(spec:string,step:SpokenStep,easy=false):string{
 const own=LINES[spec]?.(step,colorIn(step.instruction));
 if(own)return own[easy?1:0];
 // 표에 없는 원정: '하는 일: 대상' 꼴이면 대상만 읽는다.
 const colon=step.instruction.indexOf(': '),base=spokenLine(colon>=0?step.instruction.slice(colon+2):step.instruction.replace(/ 같은 8박자를 .*$/,'')),whole=easy?`팔로 해 봐요. ${base}`:base;
 if(whole.length<=SPOKEN_MAX)return whole;
 const first=/^[\s\S]*?[.!?](?=\s)/.exec(base)?.[0]??base;
 return first.length<=SPOKEN_MAX?first:spokenLine(step.title.replace(/…$/,''));
}
/** 기억 라운드에서 순서를 보여 줄 때. */
export const PREVIEW_LINE='순서를 잘 기억해요!';
/** 점수 없는 연습이 끝났을 때(기록하지 않으므로 '기록해 볼까요'라고 하지 않는다). */
export const PRACTICE_DONE_LINE='연습이 끝났어요. 이제 진짜로 해 봐요!';
