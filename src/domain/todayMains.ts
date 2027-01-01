import {AVAILABLE_GAMES,type GameDef} from './gamesData';
import {activityFit,FIT_SPACES,type FitSpace} from './activityFit';
import {COURSES,COURSE_BY_ID,courseMinutes} from './courses/index';
import {MAIN_SIGNATURE_GAMES} from './signatureGames';

/**
 * '오늘 수업'의 본게임 후보. 두 갈래를 함께 둔다.
 * - screen(화면 게임): 큰 화면을 보며 반 전체가 하는 대표 게임. 따로 챙길 것이 없다.
 * - tool(공·도구 활동): 이미 있는 공·콩주머니·천 활동 가운데, 화면 신호 없이 규칙만 듣고 모둠마다 동시에 할 수 있어
 *   한 반이 20~25분을 채울 수 있는 것만 골랐다. 화면이 부르는 색·번호를 따라야 하는 활동은 뺐다.
 *   풍선은 밖에서는 바람에 날리지만 교실에서는 괜찮아서, 책상에 앉아 하는 활동(desk-*)과 함께 교실에만 권한다.
 * - course(단계별 활동): 연습 → 작전 회의 → 다시 하기처럼 단계를 밟아 15~20분 이어 하는 활동. 한 가지로 본활동을 다 채우고 챙길 것도 많아
 *   앱이 먼저 권하지 않는다(mainOrder에 없다). 선생님이 목록에서 고르거나 활동에서 '이 활동으로 수업하기'를 눌렀을 때만 쓴다.
 */
export type MainKind='screen'|'tool'|'course';
export const MAIN_KIND:Record<MainKind,{icon:string;label:string}>={screen:{icon:'📺',label:'화면 게임'},tool:{icon:'🎒',label:'공·도구 활동'},course:{icon:'👣',label:'단계별 활동'}};
export interface TodayMain {id:string;name:string;emoji:string;kind:MainKind;oneLine:string;reflection:string;
 /** 자리가 좁거나 앉아서 할 때. */ seatedNote:string;
 /** 챙길 것. 활동 자료의 준비물 글을 쓰고, 반 전체로 할 때 양이 모자라게 읽히는 활동만 따로 적는다. 화면 게임은 비어 있다. */ gear:readonly string[];
 /** 공·도구 활동을 한 반이 함께 하는 방법. */ how?:string;
 /** 수업 화면에 보일 규칙. 활동 자료의 규칙이 앱 화면(라운드·교대 소리)을 전제로 할 때만 따로 적는다. */ rules?:readonly string[];
 /** 판마다 바꿔 볼 한 가지(2판째부터 차례로). 같은 것을 되풀이하면 다섯 판을 하기 전에 지루해진다. */ rounds:readonly string[];
 /** 두 편이 점수를 겨루는 활동('1점'이 규칙에 있다). 수업 화면이 점수판을 처음부터 보여 주고, 나머지 활동은 '더보기'에서 연다. */ scores?:boolean;
 /** 준비물 종류와 넉넉함(marker-many 사람 수만큼의 표식, ball-pair 둘에 하나씩인 공). 지금 꺼내 둔 준비물로 이어서 할 수 있는 활동을 찾는 데 쓴다. */ kit:readonly string[]}

interface ToolPick {id:string;kit:readonly string[];gear?:readonly string[];rules?:readonly string[];how:string;seated:string;reflection:string;rounds:readonly string[];scores?:boolean;
 /** 여기에만 권한다. 앉아서 하는 활동은 체육관에서도 되지만, 넓은 곳에서는 크게 움직이는 활동을 먼저 권한다. */ only?:FitSpace}
const TOOL_PICKS:readonly ToolPick[]=[
 {id:'pass-gate-rescue',kit:['ball','marker','marker-many'],how:'4~6명씩 둥글게 서고 모둠마다 공 하나를 써요. 한 판이 끝나면 원을 조금 넓혀요.',seated:'책상을 둥글게 두고 앉아서 공을 굴려요.',reflection:'공을 보낸 다음 빈자리를 어떻게 찾았나요?',
  rounds:['원을 한 걸음 넓혀요.','받을 친구 이름을 부르고 보내요.','반대 방향으로 돌려요.','반대 손으로 굴려요.','말하지 않고 눈으로만 신호를 보내요.']},
 {id:'target',kit:['beanbag','marker'],gear:['콩주머니 3개(없으면 부드러운 공) · 한 줄당','바닥 표적 3개(왼쪽·가운데·오른쪽) · 한 줄당'],how:'4~5명씩 한 줄로 서서 차례로 세 번 던져요. 모두 멈춘 뒤에 주워요. 한 판이 끝나면 표적을 한 걸음 뒤로 옮겨요.',seated:'앉아서 책상 위 표적으로 부드러운 공을 굴려요.',reflection:'힘을 어떻게 바꾸니 표적에 더 가까워졌나요?',
  rounds:['표적을 한 걸음 뒤로 옮겨요.','가운데 표적은 1점, 양쪽 표적은 2점이에요.','반대 손으로 던져요.','맞힐 표적을 먼저 말하고 던져요.','줄마다 점수를 더해 10점을 먼저 모아요.']},
 {id:'exp-tablet-37',kit:['beanbag','ball','hoop'],gear:['빨강·파랑 콩주머니 4개씩 · 모둠당','공 2개 · 모둠당','바구니나 후프 2개(첫째 빨강·둘째 파랑) · 모둠당'],
  rules:['콩주머니를 하나씩 들고 걸어서 바구니에 옮겨요.','첫 판은 색깔대로 나눠요. 다음 판은 공도 섞어 둥근 것과 네모난 것으로 나눠요.','정한 대로 모두 옮기면 성공!'],how:'4명씩 바구니 두 개를 3~5걸음 앞에 놓아요. 하나씩 들고 걸어서 옮기고, 판마다 나누는 규칙을 바꿔요.',seated:'앉아서 옆 친구에게 건네며 바구니에 나눠 담아요.',reflection:'잘 나누려고 우리 모둠은 어떤 약속을 했나요?',
  rounds:['공도 섞어 둥근 것과 네모난 것으로 나눠요.','둘이 하나를 함께 들고 옮겨요.','말하지 않고 나눠요.','바구니를 한 걸음 더 멀리 놓아요.','반대 손으로 들고 옮겨요.']},
 {id:'exp-tablet-31',kit:['cloth','ball','marker'],gear:['수건이나 보자기 1장 · 모둠당','가벼운 공 1개 · 모둠당','출발·도착 표식 2개 · 모둠당'],how:'4명씩 천의 네 귀퉁이를 잡고 모둠마다 다른 길로 걸어요. 한 판이 끝나면 자리를 바꾸고 돌아오는 길도 더해요.',seated:'앉아서 천을 함께 잡고 공을 가운데에 오래 머물게 해요.',reflection:'공을 떨어뜨리지 않으려고 서로 어떤 말을 했나요?',
  rounds:['자리를 바꿔 잡고, 돌아오는 길도 함께 가요.','모두 옆걸음으로 가요.','말하지 않고 눈으로만 맞춰요.','가운데에서 천을 낮췄다가 다시 들고 가요.','다른 모둠과 길을 바꿔서 가요.']},
 {id:'exp-tablet-42',kit:['ball','marker','beanbag'],gear:['부드러운 공 1개 · 모둠당','콩주머니 2개 · 모둠당','표식 4개 · 모둠당'],
  rules:['공 굴리기 구역은 짝과 공을 굴려 주고받아요.','옆걸음 구역은 콩주머니를 하나씩 들고 반대쪽 표식까지 옆걸음으로 옮겨요.','호루라기가 울리면 구역을 바꿔요. 두 구역을 다 하면 성공!'],how:'모둠을 둘로 나눠 두 구역에서 함께 시작해요. 호루라기가 울리면 구역을 바꿔서 한 판 더 해요.',seated:'앉아서 공을 굴리고, 콩주머니는 옆 친구에게 건네요.',reflection:'두 구역 가운데 어디가 더 어려웠나요? 왜 그랬을까요?',
  rounds:['반대 손으로 공을 굴려요.','옆걸음을 반대쪽부터 시작해요.','짝을 바꿔서 해요.','표식 사이를 한 걸음 넓혀요.','공을 받으면 손뼉을 한 번 치고 보내요.']},
 {id:'exp-phone-33',kit:['ball','marker','marker-many','ball-pair'],how:'둘씩 4~5걸음 떨어져 서고, 다섯 번 굴리면 역할을 바꿔요. 판마다 짝을 새로 만나요. 색 표식이 모자라면 물병에 빨강·파랑 종이를 붙여 문을 만들어요.',seated:'앉아서 공을 굴리고 두 손으로 막아요.',reflection:'공이 어느 쪽으로 올지 무엇을 보고 알았나요?',
  rounds:['굴리기 전에 다른 문을 보며 속여요.','반대 손으로 굴려요.','한 걸음 가까이에서 굴려요.','막는 사람은 가운데에서 손뼉을 치고 시작해요.','문을 한 걸음 넓혀요.']},
 {id:'exp-phone-37',kit:['ball','marker','marker-many','ball-pair'],how:'둘씩 3~4걸음 떨어져 서요. 공은 아래에서 두 손으로 살살 보내고, 다섯 번 받으면 역할을 바꿔요. 판마다 짝을 새로 만나요.',seated:'앉아서 왼쪽·오른쪽으로 오는 공을 두 손으로 받아요.',reflection:'공이 있는 곳으로 먼저 가려면 어떻게 움직이면 좋을까요?',
  rounds:['한 걸음 더 떨어져 서요.','어느 쪽으로 보낼지 말하지 않아요.','받고 나서 가운데로 돌아와 손뼉을 쳐요.','왼쪽과 오른쪽을 번갈아 다섯 번 이어요.','떨어뜨리지 않고 몇 번 잇는지 세어요.']},
 {id:'badminton-drop-clear',kit:['shuttle','marker'],gear:['스카프나 셔틀 1개 · 짝당','표적 2개(앞·뒤) · 짝당','선택(체육관에서만): 어린이 라켓'],how:'둘씩 3~4걸음 떨어져 마주 서고, 앞 표적과 뒤 표적을 하나씩 놓아요. 교실에서는 라켓 없이 손으로 스카프를 보내요. 체육관에서 라켓을 쓰면 옆 짝과 두 걸음 넘게 떨어져요. 세 번 보내면 역할을 바꾸고, 판마다 짝을 새로 만나요.',seated:'앉아서 스카프를 가까운 책상과 먼 책상 표적으로 보내요.',reflection:'상대가 어디에 있을 때 빈 곳이 잘 보였나요?',
  rounds:['상대가 말없이 자리를 옮겨요.','반대 손으로 보내요.','앞 표적은 1점, 뒤 표적은 2점이에요.','한 걸음 더 떨어져 서요.','보낸 뒤 손뼉을 한 번 치고 다시 준비해요.']},
 // 교실에서 책상에 앉아 하는 활동 네 가지: 네트 넘기기 · 힘 조절 · 협동 · 막기.
 {id:'desk-balloon-volley',kit:['balloon','tape'],scores:true,only:FIT_SPACES[0],how:'4~6명이 두 편으로 나눠 앉고, 모둠마다 풍선 하나로 한꺼번에 해요. 책상 두세 개를 붙여 가운데에 테이프 선을 붙여요. 한 판이 끝나면 같은 편끼리 앉은 자리를 바꿔요. 세 명뿐인 모둠은 혼자인 편이 두 번 쳐서 넘겨요.',seated:'처음부터 앉아서 해요. 팔을 들기 어려우면 책상 위에서 밀어 넘겨요.',reflection:'같은 편이 치기 쉽게 하려고 풍선을 어떻게 띄웠나요?',
  rounds:['두 손으로만 쳐요.','반대 손으로만 쳐요.','두 번 말고 세 번 만에 넘겨요.','선에서 한 팔 더 떨어져 앉아요.','말하지 않고 눈으로만 신호를 보내요.']},
 {id:'desk-beanbag-curling',kit:['beanbag','tape'],scores:true,only:FIT_SPACES[0],how:'4~6명이 두 편으로 나눠 모둠마다 과녁 하나를 써요. 책상 사이 바닥이나 이어 붙인 책상 서너 개 위에서 밀어요. 기다리는 사람은 과녁 옆에서 어느 것이 가까운지 봐요. 세 명뿐인 모둠은 혼자인 편이 세 개를 모두 밀어요.',seated:'이어 붙인 책상 위에서 앉은 채로 밀어요.',reflection:'콩주머니가 지나치거나 모자랄 때 힘을 어떻게 바꿨나요?',
  rounds:['과녁을 조금 더 멀리 옮겨 붙여요.','작은 네모는 3점, 큰 네모는 1점이에요.','반대 손으로 밀어요.','상대 콩주머니를 맞혀 밀어내 봐요.','같은 편이 어디에 세울지 손가락으로 알려 줘요.']},
 {id:'desk-balloon-relay',kit:['balloon'],only:FIT_SPACES[0],how:'4~6명이 의자나 바닥에 둥글게 앉고, 모둠마다 풍선 하나로 한꺼번에 해요. 3분 동안 가장 많이 이은 수를 모둠 기록으로 남겨요. 세 명뿐인 모둠도 같은 방법으로 해요.',seated:'처음부터 앉아서 해요. 팔을 들기 어려우면 책상 위에서 밀어 보내요.',reflection:'오래 이어 가려고 서로 어떤 말을 해 줬나요?',
  rounds:['손등으로만 쳐요.','치면서 다음 사람 이름을 불러요.','팔꿈치로만 쳐요.','치는 차례를 반대 방향으로 바꿔요.','말하지 않고 눈으로 신호를 보내요. 수는 마음속으로 세어요.']},
 {id:'desk-paper-ball-gate',kit:['paperball','cup'],scores:true,only:FIT_SPACES[0],how:'둘씩 책상 하나를 사이에 두고 앉아, 온 반이 한꺼번에 해요. 세 번 굴리면 굴리기와 막기를 바꾸고, 판마다 마주 앉은 두 줄 가운데 한 줄만 옆으로 한 자리씩 옮겨 새 상대를 만나요. 끝 사람은 반대쪽 끝으로 가요.',seated:'처음부터 앉아서 해요. 손을 뻗기 어려우면 공책을 문 옆에 세워 두었다가 밀어 막아요.',reflection:'공이 어디로 올지 무엇을 보고 알았나요?',
  rounds:['컵 문을 손바닥 하나 너비로 좁혀요.','반대 손으로 굴리고 막아요.','굴리기 전에 다른 쪽을 보며 속여요.','손등으로만 막아요.','종이공 두 개를 이어서 굴려요.']},
];

const GAME_BY_ID=new Map(AVAILABLE_GAMES.map(g=>[g.type,g]));
// 준비운동으로만 하는 대표 게임(깜짝 얼음)은 3분짜리라 여기에 없다.
const SCREEN_MAINS:readonly TodayMain[]=MAIN_SIGNATURE_GAMES.map(g=>({id:g.id,name:g.name,emoji:g.emoji,kind:'screen',oneLine:g.oneLine,reflection:g.reflection,seatedNote:g.seatedNote,gear:[],kit:[],rounds:[]}));
// 정리되어 목록에서 빠진 활동은 후보에서도 저절로 빠진다.
const TOOL_MAINS:readonly TodayMain[]=TOOL_PICKS.flatMap(t=>{const g=GAME_BY_ID.get(t.id);return g?[{id:t.id,name:g.name,emoji:g.emoji,kind:'tool' as const,oneLine:g.desc,reflection:t.reflection,seatedNote:t.seated,gear:t.gear??g.equipment??[],how:t.how,...(t.rules?{rules:t.rules}:{}),...(t.scores?{scores:true}:{}),kit:t.kit,rounds:t.rounds}]:[];});
/** 미리 지점 카드를 붙여 두어야 하는 지도 찾기는 수업 직전에 고를 수 없어 뺀다. */
const COURSE_MAINS:readonly TodayMain[]=COURSES.filter(c=>c.id!=='course-out-map'&&GAME_BY_ID.has(c.id)).map(c=>({id:c.id,name:c.name,emoji:c.emoji,kind:'course',oneLine:c.goal,reflection:c.question,seatedNote:c.seated,gear:c.equipment,rules:c.rules,kit:[],rounds:[]}));
const ONLY=new Map(TOOL_PICKS.flatMap(t=>t.only?[[t.id,t.only] as const]:[]));
const MAIN_BY_ID=new Map([...SCREEN_MAINS,...TOOL_MAINS,...COURSE_MAINS].map(m=>[m.id,m]));
export const mainOf=(id:string|undefined):TodayMain|undefined=>id===undefined?undefined:MAIN_BY_ID.get(id);
/** 적어 둔 방법을 다 쓴 뒤에 권할 말. */
export const ROUND_IDEA_FREE='지금까지 한 방법 가운데 하나를 함께 골라요.';
/** 이 활동의 n번째 판에 바꿔 볼 것. 첫 판은 규칙대로 하므로 없다. */
export const roundIdea=(id:string,n:number):string|undefined=>{const rounds=mainOf(id)?.rounds??[];return rounds.length&&n>=2?rounds[n-2]??ROUND_IDEA_FREE:undefined;};
export const isMainId=(id:unknown):id is string=>typeof id==='string'&&MAIN_BY_ID.has(id);

export const FIELD_SPACE:FitSpace=FIT_SPACES[2];
const SIG_SPACE:Record<FitSpace,readonly string[]>={[FIT_SPACES[0]]:['교실'],[FIT_SPACES[1]]:['체육관','다목적실'],[FIT_SPACES[2]]:['운동장']};
const SIG_BY_ID=new Map<string,typeof MAIN_SIGNATURE_GAMES[number]>(MAIN_SIGNATURE_GAMES.map(g=>[g.id,g]));
/** 그 학년과 공간에서 할 수 있는 본게임인지. 공·도구 활동은 3~6학년만 한다(1~2학년은 짧은 놀이에 공 놀이가 들어 있다). */
export function mainFits(m:TodayMain,grade:string,space:FitSpace):boolean{
 const sig=SIG_BY_ID.get(m.id);
 if(sig)return (sig.grades as readonly string[]).includes(grade)&&sig.spaces.some(s=>SIG_SPACE[space].includes(s));
 const g:GameDef|undefined=GAME_BY_ID.get(m.id);
 return !!g&&grade!=='1~2학년'&&(!g.grades?.length||(g.grades as readonly string[]).includes(grade))&&activityFit(g).spaces.includes(space)&&(ONLY.get(m.id)??space)===space;
}
/** 본게임 후보: 학년과 공간이 맞는 화면 게임과 공·도구 활동. noGear면 따로 챙길 것이 없는 화면 게임만. 단계별 활동은 고를 수 있지만 앱이 권하는 차례(recommendedMains)에는 없다. */
export const mainCandidates=(grade:string,space:FitSpace,noGear=false):TodayMain[]=>[...SCREEN_MAINS,...(noGear?[]:[...TOOL_MAINS,...COURSE_MAINS])].filter(m=>mainFits(m,grade,space));

/** 단계별 활동을 끝까지 하는 데 걸리는 시간(분). 단계별 활동이 아니면 undefined. */
export const courseTime=(id:string|undefined):number|undefined=>{const c=id?COURSE_BY_ID.get(id):undefined;return c&&courseMinutes(c);};
/** 앱이 먼저 권해도 되는 후보: 준비가 가볍고 한 판이 짧아 시간이 달라져도 맞출 수 있는 것. */
export const recommendedMains=(grade:string,space:FitSpace,noGear=false):TodayMain[]=>mainCandidates(grade,space,noGear).filter(m=>m.kind!=='course');

export const hashText=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
/** 최근에 한 본게임을 몇 개까지 뒤로 미룰지. */
const RECENT_MAINS=3;
/**
 * 오늘 권할 본게임 순서. 첫 번째가 오늘의 본게임이고 '다른 활동으로'를 누를 때마다 다음 것이 나온다.
 * 화면 게임과 공·도구 활동을 번갈아 두되, 지난번에 한 것과 다른 갈래부터 시작한다. 운동장은 큰 화면이 없을 때가 많아 공·도구 활동부터.
 * history(오늘보다 앞서 한 활동, 최근 것부터)의 최근 본게임은 뒤로 미루고, 가장 최근 것은 맨 끝에 둔다(후보가 하나뿐이면 그대로).
 */
export function mainOrder(grade:string,space:FitSpace,noGear:boolean,seed:number,history:readonly string[]=[]):TodayMain[]{
 const done=history.filter(isMainId),last=mainOf(done[0]);
 const late=(id:string)=>{const i=done.indexOf(id);return i<0||i>=RECENT_MAINS?0:RECENT_MAINS-i;};
 const sorted=recommendedMains(grade,space,noGear).map(m=>({m,late:late(m.id),tie:hashText(`${seed}|${m.id}`)})).sort((a,b)=>a.late-b.late||a.tie-b.tie).map(x=>x.m);
 const first:MainKind=space===FIELD_SPACE?'tool':last?(last.kind==='tool'?'screen':'tool'):hashText(`${seed}`)%2?'tool':'screen';
 const a=sorted.filter(m=>m.kind===first&&m!==last),b=sorted.filter(m=>m.kind!==first&&m!==last);
 const order:TodayMain[]=[];
 for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])order.push(a[i]);if(b[i])order.push(b[i]);}
 return last&&sorted.includes(last)?[...order,last]:order;
}
