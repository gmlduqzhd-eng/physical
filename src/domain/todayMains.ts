import {AVAILABLE_GAMES,type GameDef} from './gamesData';
import {activityFit,FIT_SPACES,type FitSpace} from './activityFit';
import {READY_SIGNATURE_GAMES} from './signatureGames';

/**
 * '오늘 수업'의 본게임 후보. 두 갈래를 함께 둔다.
 * - screen(화면 게임): 큰 화면을 보며 반 전체가 하는 대표 게임. 따로 챙길 것이 없다.
 * - tool(공·도구 활동): 이미 있는 공·콩주머니·천 활동 가운데, 화면 신호 없이 규칙만 듣고 모둠마다 동시에 할 수 있어
 *   한 반이 20~25분을 채울 수 있는 것만 골랐다. 화면이 부르는 색·번호를 따라야 하는 활동과 바람에 날리는 풍선 활동은 뺐다.
 */
export type MainKind='screen'|'tool';
export const MAIN_KIND:Record<MainKind,{icon:string;label:string}>={screen:{icon:'📺',label:'화면 게임'},tool:{icon:'🎒',label:'공·도구 활동'}};
export interface TodayMain {id:string;name:string;emoji:string;kind:MainKind;oneLine:string;reflection:string;
 /** 자리가 좁거나 앉아서 할 때. */ seatedNote:string;
 /** 챙길 것. 활동 자료의 준비물 글을 쓰고, 반 전체로 할 때 양이 모자라게 읽히는 활동만 따로 적는다. 화면 게임은 비어 있다. */ gear:readonly string[];
 /** 공·도구 활동을 한 반이 함께 하는 방법. */ how?:string;
 /** 수업 화면에 보일 규칙. 활동 자료의 규칙이 앱 화면(라운드·교대 소리)을 전제로 할 때만 따로 적는다. */ rules?:readonly string[];
 /** 준비물 종류와 넉넉함(marker-many 사람 수만큼의 표식, ball-pair 둘에 하나씩인 공). 지금 꺼내 둔 준비물로 이어서 할 수 있는 활동을 찾는 데 쓴다. */ kit:readonly string[]}

interface ToolPick {id:string;kit:readonly string[];gear?:readonly string[];rules?:readonly string[];how:string;seated:string;reflection:string}
const TOOL_PICKS:readonly ToolPick[]=[
 {id:'pass-gate-rescue',kit:['ball','marker','marker-many'],how:'4~6명씩 둥글게 서고 모둠마다 공 하나를 써요. 한 판이 끝나면 원을 조금 넓혀요.',seated:'책상을 둥글게 두고 앉아서 공을 굴려요.',reflection:'공을 보낸 다음 빈자리를 어떻게 찾았나요?'},
 {id:'target',kit:['beanbag','marker'],gear:['콩주머니 3개(없으면 부드러운 공) · 한 줄당','바닥 표적 3개(왼쪽·가운데·오른쪽) · 한 줄당'],how:'4~5명씩 한 줄로 서서 차례로 세 번 던져요. 모두 멈춘 뒤에 주워요. 한 판이 끝나면 표적을 한 걸음 뒤로 옮겨요.',seated:'앉아서 책상 위 표적으로 부드러운 공을 굴려요.',reflection:'힘을 어떻게 바꾸니 표적에 더 가까워졌나요?'},
 {id:'exp-tablet-37',kit:['beanbag','ball','hoop'],gear:['빨강·파랑 콩주머니 4개씩 · 모둠당','공 2개 · 모둠당','바구니나 후프 2개(첫째 빨강·둘째 파랑) · 모둠당'],
  rules:['콩주머니를 하나씩 들고 걸어서 바구니에 옮겨요.','첫 판은 색깔대로 나눠요. 다음 판은 공도 섞어 둥근 것과 네모난 것으로 나눠요.','정한 대로 모두 옮기면 성공!'],how:'4명씩 바구니 두 개를 3~5걸음 앞에 놓아요. 하나씩 들고 걸어서 옮기고, 판마다 나누는 규칙을 바꿔요.',seated:'앉아서 옆 친구에게 건네며 바구니에 나눠 담아요.',reflection:'잘 나누려고 우리 모둠은 어떤 약속을 했나요?'},
 {id:'exp-tablet-31',kit:['cloth','ball','marker'],gear:['수건이나 보자기 1장 · 모둠당','가벼운 공 1개 · 모둠당','출발·도착 표식 2개 · 모둠당'],how:'4명씩 천의 네 귀퉁이를 잡고 모둠마다 다른 길로 걸어요. 한 판이 끝나면 자리를 바꾸고 돌아오는 길도 더해요.',seated:'앉아서 천을 함께 잡고 공을 가운데에 오래 머물게 해요.',reflection:'공을 떨어뜨리지 않으려고 서로 어떤 말을 했나요?'},
 {id:'exp-tablet-42',kit:['ball','marker','beanbag'],gear:['부드러운 공 1개 · 모둠당','콩주머니 2개 · 모둠당','표식 4개 · 모둠당'],
  rules:['공 굴리기 구역은 짝과 공을 굴려 주고받아요.','옆걸음 구역은 콩주머니를 하나씩 들고 반대쪽 표식까지 옆걸음으로 옮겨요.','호루라기가 울리면 구역을 바꿔요. 두 구역을 다 하면 성공!'],how:'모둠을 둘로 나눠 두 구역에서 함께 시작해요. 호루라기가 울리면 구역을 바꿔서 한 판 더 해요.',seated:'앉아서 공을 굴리고, 콩주머니는 옆 친구에게 건네요.',reflection:'두 구역 가운데 어디가 더 어려웠나요? 왜 그랬을까요?'},
 {id:'exp-phone-33',kit:['ball','marker','marker-many','ball-pair'],how:'둘씩 4~5걸음 떨어져 서고, 다섯 번 굴리면 역할을 바꿔요. 판마다 짝을 새로 만나요. 색 표식이 모자라면 물병에 빨강·파랑 종이를 붙여 문을 만들어요.',seated:'앉아서 공을 굴리고 두 손으로 막아요.',reflection:'공이 어느 쪽으로 올지 무엇을 보고 알았나요?'},
 {id:'exp-phone-37',kit:['ball','marker','marker-many','ball-pair'],how:'둘씩 3~4걸음 떨어져 서요. 공은 아래에서 두 손으로 살살 보내고, 다섯 번 받으면 역할을 바꿔요. 판마다 짝을 새로 만나요.',seated:'앉아서 왼쪽·오른쪽으로 오는 공을 두 손으로 받아요.',reflection:'공이 있는 곳으로 먼저 가려면 어떻게 움직이면 좋을까요?'},
 {id:'badminton-drop-clear',kit:['shuttle','marker'],gear:['스카프나 셔틀 1개 · 짝당','표적 2개(앞·뒤) · 짝당','선택(체육관에서만): 어린이 라켓'],how:'둘씩 3~4걸음 떨어져 마주 서고, 앞 표적과 뒤 표적을 하나씩 놓아요. 교실에서는 라켓 없이 손으로 스카프를 보내요. 체육관에서 라켓을 쓰면 옆 짝과 두 걸음 넘게 떨어져요. 세 번 보내면 역할을 바꾸고, 판마다 짝을 새로 만나요.',seated:'앉아서 스카프를 가까운 책상과 먼 책상 표적으로 보내요.',reflection:'상대가 어디에 있을 때 빈 곳이 잘 보였나요?'},
];

const GAME_BY_ID=new Map(AVAILABLE_GAMES.map(g=>[g.type,g]));
const SCREEN_MAINS:readonly TodayMain[]=READY_SIGNATURE_GAMES.map(g=>({id:g.id,name:g.name,emoji:g.emoji,kind:'screen',oneLine:g.oneLine,reflection:g.reflection,seatedNote:g.seatedNote,gear:[],kit:[]}));
// 정리되어 목록에서 빠진 활동은 후보에서도 저절로 빠진다.
const TOOL_MAINS:readonly TodayMain[]=TOOL_PICKS.flatMap(t=>{const g=GAME_BY_ID.get(t.id);return g?[{id:t.id,name:g.name,emoji:g.emoji,kind:'tool' as const,oneLine:g.desc,reflection:t.reflection,seatedNote:t.seated,gear:t.gear??g.equipment??[],how:t.how,...(t.rules?{rules:t.rules}:{}),kit:t.kit}]:[];});
const MAIN_BY_ID=new Map([...SCREEN_MAINS,...TOOL_MAINS].map(m=>[m.id,m]));
export const mainOf=(id:string|undefined):TodayMain|undefined=>id===undefined?undefined:MAIN_BY_ID.get(id);
export const isMainId=(id:unknown):id is string=>typeof id==='string'&&MAIN_BY_ID.has(id);

export const FIELD_SPACE:FitSpace=FIT_SPACES[2];
const SIG_SPACE:Record<FitSpace,readonly string[]>={[FIT_SPACES[0]]:['교실'],[FIT_SPACES[1]]:['체육관','다목적실'],[FIT_SPACES[2]]:['운동장']};
const SIG_BY_ID=new Map<string,typeof READY_SIGNATURE_GAMES[number]>(READY_SIGNATURE_GAMES.map(g=>[g.id,g]));
/** 그 학년과 공간에서 할 수 있는 본게임인지. 공·도구 활동은 3~6학년만 한다(1~2학년은 짧은 놀이에 공 놀이가 들어 있다). */
export function mainFits(m:TodayMain,grade:string,space:FitSpace):boolean{
 const sig=SIG_BY_ID.get(m.id);
 if(sig)return (sig.grades as readonly string[]).includes(grade)&&sig.spaces.some(s=>SIG_SPACE[space].includes(s));
 const g:GameDef|undefined=GAME_BY_ID.get(m.id);
 return !!g&&grade!=='1~2학년'&&(!g.grades?.length||(g.grades as readonly string[]).includes(grade))&&activityFit(g).spaces.includes(space);
}
/** 본게임 후보: 학년과 공간이 맞는 화면 게임과 공·도구 활동. noGear면 따로 챙길 것이 없는 화면 게임만. */
export const mainCandidates=(grade:string,space:FitSpace,noGear=false):TodayMain[]=>[...SCREEN_MAINS,...(noGear?[]:TOOL_MAINS)].filter(m=>mainFits(m,grade,space));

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
 const sorted=mainCandidates(grade,space,noGear).map(m=>({m,late:late(m.id),tie:hashText(`${seed}|${m.id}`)})).sort((a,b)=>a.late-b.late||a.tie-b.tie).map(x=>x.m);
 const first:MainKind=space===FIELD_SPACE?'tool':last?(last.kind==='tool'?'screen':'tool'):hashText(`${seed}`)%2?'tool':'screen';
 const a=sorted.filter(m=>m.kind===first&&m!==last),b=sorted.filter(m=>m.kind!==first&&m!==last);
 const order:TodayMain[]=[];
 for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])order.push(a[i]);if(b[i])order.push(b[i]);}
 return last&&sorted.includes(last)?[...order,last]:order;
}
