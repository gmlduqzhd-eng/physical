import {reviewedGrades} from './lowGradeReview.js';
import {phoneMemoryTask,phoneFillOptions} from './phoneTaskRules.js';
import {isAvailableGame} from './gameLifecycle.js';
import {PHONE_PLAY_CLARITY} from './phonePlayClarity.js';
import type {GameDef} from './gamesData.js';
import {PHONE_PLAY_EXPANSION} from './phonePlayExpansion.js';
import {PHONE_PLAY_CLASSICS} from './phonePlayClassics.js';
import {CLASSIC_EASY_CUES} from './phonePlayClassicsMode.js';
import {PHONE_PLAY_VISUALS,type PhonePlayVisual} from './phonePlayVisuals.js';
import {PHONE_PLAY_KID,type PhoneSecret,type SeatedWay} from './phonePlayKid.js';

export const PHONE_CATEGORIES=['반응·민첩성','균형·협응','리듬·표현','이동·공간','전신 활동','협력·소통','판단·전략','정리·이완'] as const;
export type PhoneCategory=typeof PHONE_CATEGORIES[number];
export type PhoneKind='signal'|'memory'|'create'|'estimate'|'count'|'team'|'decision'|'observe';
export interface PhonePlay extends PhonePlayVisual {
 id:string;name:string;category:PhoneCategory;kind:PhoneKind;players:'혼자'|'짝'|'모둠';
 space:'제자리'|'두 걸음'|'넓은 공간';intensity:'낮음'|'보통';minutes:number;seconds:number;
 goal:string;rules:string[];rounds:string[];cues:string[];check:string;easy:string;hard:string;seated:string;
 options?:string[];related?:string;
 /** 과제마다 다른 신호(있을 때만). */ roundCues?:[string[],string[],string[]];
 /** 과제마다 함께하는 동작 문구(있을 때만). 없으면 놀이별 기본 문구를 쓴다. */ teamMotions?:[string,string,string];
 grades?:('1~2학년'|'3~4학년군'|'5~6학년군')[];
 /** 시작 화면 맨 위의 3줄 규칙: 무엇을 · 어떻게 · 언제 끝. */ rule3:[string,string,string];
 /** 반 전체 진행에서 신호 아래에 늘 보이는 규칙 한 줄(과제마다 다를 수 있다). */ ruleLine?:string|[string,string,string];
 /** 반 전체 진행에서만 쓰는 과제별 신호. */ classCues?:[string[],string[],string[]];
 /** 반 전체 진행 전에 정할 역할·번호(있으면 교사가 시작을 누를 때까지 기다린다). */ setup?:string;
 /** 기억 놀이에서 동작의 뜻. */ meanings?:Readonly<Record<string,string>>;
 /** 화면에 답을 보이면 안 되는 놀이(phonePlayKid의 PhoneSecret). */ secret?:PhoneSecret;
 /** 앉아서도 과제를 그대로 하는 놀이(phoneTaskRules의 seatedPlay가 쓴다). */ seatedWay?:SeatedWay;
 /** 이름을 쉽게 바꾼 놀이의 옛 이름(검색용). */ oldName?:string;
}
// Each row specifies a different task/rule/interaction, not a renamed timer.
// Delimiters are only an authoring shorthand; the runtime receives named fields.
export type PhonePlayRow=[number,string,number,PhoneKind,PhonePlay['players'],PhonePlay['space'],string,string,string,string,string,string,string,string,string?,string?];
const rows:PhonePlayRow[]=[
 ...PHONE_PLAY_EXPANSION,
 ...PHONE_PLAY_CLASSICS,
 [1,'우주 관제사의 예외 신호',0,'signal','혼자','제자리','명령 앞에 「출동」이 있을 때만 동작하고 나머지는 기다려요.','출동이 붙은 말만 실행해요|제자리에서 발을 번갈아 디뎌요|틀리면 멈춰 규칙을 말하고 다시 합류해요','출동 신호를 골라 움직여요|동작 이름만 나오면 기다려요|출동과 대기 신호를 섞어 구별해요','출동, 제자리 두 걸음|팔 펼치기, 움직이지 않기|출동, 팔을 옆으로|대기, 편안히 서기','출동이 있는 명령만 실행했나요?','두 신호만 구별해요.','동작 이름만 나오는 방해 신호에도 기다려요.','발 디디기 대신 손바닥을 번갈아 펴요.','red_green'],
 [15,'세 자세 기억 금고',1,'memory','혼자','제자리','세 가지 지지 자세의 순서를 기억해 몸으로 재현해요.','화면의 자세 순서를 먼저 읽어요|발을 바닥에서 높이 들지 않고 순서대로 자세를 바꿔요|마친 뒤 실행한 순서를 되짚어요','앞뒤 발 지지 순서를 익혀요|팔 방향까지 함께 기억해요|순서가 바뀌어도 천천히 연결해요','두 발 나란히|오른발 살짝 앞|왼발 살짝 앞','세 자세를 안전하게 연결하고 순서를 기억했나요?','두 발을 가까이 두고 작은 보폭으로 해요.','자세 사이에 팔 방향을 하나씩 더해요.','앉아서 오른손 앞·왼손 앞·양손 무릎 자세를 연결해요.','one_leg'],
 [29,'무성 영화의 세 장면',2,'create','짝','제자리','말없이 시작·사건·해결을 몸으로 표현하고 짝이 이야기를 연결해요.','한 명은 배우, 한 명은 관객이에요|움직임의 크기와 높낮이로 장면을 구별해요|장면 뒤 역할을 바꾸고 서로 본 내용을 이야기해요','바람에 모자가 날아간 장면|작은 문을 발견한 장면|길을 잃었다가 집을 찾은 장면','시작 자세|사건 표현|해결 자세','서로 다른 세 장면과 역할 바꾸기를 했나요?','한 장면을 두 동작으로 표현해요.','같은 장면을 느리게·보통 속도로 비교해요.','앉아서 팔·표정·몸통의 작은 움직임으로 표현해요.','emotion-thermometer'],
 [41,'짧고 긴 걸음의 거리 암호',3,'memory','짝','두 걸음','짝이 보낸 짧음·길음·쉼의 암호를 다른 왕복 거리로 번역해요.','짧음은 한 걸음 왕복, 길음은 작은 두 걸음 왕복이에요|보낸 순서를 기억해 자기 통로에서 걷고 매번 출발점으로 돌아와요|쉼은 제자리에서 쉬고 역할을 바꿔 거리 암호를 보내요','거리와 암호의 뜻을 익혀요|바뀐 순서의 거리 암호를 걸어요|짝에게 받은 순서를 몸짓으로 답해요','짧음: 한 걸음 왕복|길음: 두 걸음 왕복|쉼: 제자리 휴식','거리와 쉼을 구별해 왕복하고 암호 순서도 기억했나요?','한 걸음과 제자리 쉼 두 신호만 써요.','같은 거리 암호를 손짓으로도 전달해요.','앉아서 손을 짧게·조금 더 길게 왕복하고 쉼을 구별해요.'],
 [53,'짝수 완성 움직임 공장',4,'count','혼자','제자리','두 동작을 모두 해야 한 묶음으로 세는 움직임 도전을 해요.','제자리걸음 두 번과 양팔 벌리기를 연결해요|두 동작을 모두 마쳤을 때만 한 묶음으로 세요|횟수보다 같은 순서를 유지해요','두 동작 묶음의 횟수를 세요|순서를 거꾸로 바꾸어 세요|마지막 묶음까지 빠뜨림 없이 연결해요','제자리 두 걸음|양팔 벌리기|완성한 묶음만 세기','빠뜨린 동작 없이 완성한 묶음만 셌나요?','팔을 작게 벌리고 느리게 해요.','묶음 사이에 옆으로 한 발 디디기를 더해요.','앉아서 양손 무릎 두 번·양팔 벌리기를 한 묶음으로 해요.','fitness'],
 [65,'말 없는 출발 합의',5,'team','모둠','제자리','구호를 외치지 않고 서로를 보며 함께 동작을 시작해요.','서로 닿지 않는 간격으로 마주 봐요|한 명이 천천히 팔을 들면 눈을 맞추고 함께 시작해요|다음 신호를 보내는 사람을 바꾸고 모두 참여해요','같은 순간 팔을 펴요|같은 순간 제자리걸음을 시작해요|같은 순간 움직임을 마쳐요','눈 맞추기|함께 펼치기|함께 멈추기','모두가 신호 보내기와 따라 하기에 참여했나요?','시작 전 고개 끄덕임을 허용해요.','구호 없이 시작과 끝을 함께 맞춰요.','앉아서 손바닥 펴기와 팔 내리기로 맞춰요.','partner-robot-lab'],
 [79,'서로 다른 길의 합의',6,'decision','짝','두 걸음','두 사람의 이동 통로가 겹치지 않는 계획을 골라 실행해요.','각자의 두 걸음 통로를 손으로 가리켜요|둘 다 안전하게 움직일 계획을 고르고 이유를 말해요|폰을 놓고 계획을 실행한 뒤 시작 위치로 돌아와요','평행한 통로를 정해요|서로의 진행 방향을 확인해요|출발 시점을 바꾸어 비교해요','통로 확인|자기 길 걷기|출발점 귀환','통로가 겹치지 않고 둘 다 돌아왔나요?','두 사람이 번갈아 이동해요.','같은 시점에 출발하되 통로와 간격을 유지해요.','앉아서 각자 앞의 공중 공간에 서로 겹치지 않는 길을 그려요.','zigzag','서로 떨어진 평행 통로|같은 좁은 통로에서 마주 출발|서로의 길을 가로질러 출발'],
 [91,'움직임 뒤 몸의 날씨',7,'observe','혼자','제자리','작은 움직임 전후의 신체 느낌을 날씨 몸짓으로 표현해요.','편안한 제자리걸음 뒤 멈춰 신체 느낌을 살펴요|맑음·구름·바람 중 가까운 느낌을 팔로 표현해요|좋고 나쁨을 겨루지 않고 바뀐 느낌을 기억해요','걸음 전 신체 느낌을 표현해요|작은 걸음 뒤 느낌을 표현해요|쉬어 본 뒤 달라진 점을 표현해요','작은 걸음|편안히 멈춤|느낌을 몸짓으로','움직임 전후의 느낌을 비교했나요?','발을 옮기지 않고 손을 천천히 펴요.','느낌이 달라진 이유를 한 문장으로 말해요.','앉아서 손바닥 펴기 전후의 신체 느낌을 살펴요.','pulse-detective'],
];

/** 한 번 하는 데 걸리는 시간(분). 규칙 보기부터 끝 화면까지 재어 보면 2분 30초~3분이다('오늘 수업'의 '한 번 약 3분'과 같다). */
const PHONE_PLAY_MINUTES=3;
/** 지금까지 만든 놀이 전부. 옛 기록과 옛 주소를 읽을 때 쓴다. */
export const ALL_PHONE_PLAYS:PhonePlay[]=[...rows].sort((a,b)=>a[0]-b[0]).map(([n,name,c,kind,players,space,goal,rules,rounds,cues,check,easy,hard,seated,related,options]):Omit<PhonePlay,'rule3'>=>({
 ...PHONE_PLAY_VISUALS[`phone-play-${String(n).padStart(3,'0')}`],
 id:`phone-play-${String(n).padStart(3,'0')}`,name,category:PHONE_CATEGORIES[c],kind,players,space,
 intensity:c===7||c===1?'낮음':'보통',minutes:PHONE_PLAY_MINUTES,seconds:players==='모둠'?36:24,
 goal,rules:rules.split('|'),rounds:rounds.split('|'),cues:cues.split('|'),check,easy,hard,seated,related,options:options?.split('|'),
})).map(p=>{const c=PHONE_PLAY_CLARITY[p.id];return c?{...p,...c}:p;}).map((p):PhonePlay=>{
 // 쉬운 이름·3줄 규칙·동작어 신호(phonePlayKid). 3줄 규칙이 없는 옛 놀이는 목표·첫 규칙으로 만든다.
 const kid=PHONE_PLAY_KID[p.id],oldName=kid?.name&&kid.name!==p.name?p.name:undefined;
 return {...p,...kid,rule3:kid?.rule3??[p.goal,p.rules[0]??p.goal,'과제 3개를 하면 끝나요'],...(oldName?{oldName}:{})};
});
/** 목록에 보이는 놀이. 2026-11 정리로 모은 놀이는 빠진다. */
export const PHONE_PLAYS:PhonePlay[]=ALL_PHONE_PLAYS.filter(p=>isAvailableGame(p.id));
export const PHONE_PLAY_BY_ID=new Map(ALL_PHONE_PLAYS.map(p=>[p.id,p]));
export const isPhonePlay=(id:string)=>PHONE_PLAY_BY_ID.has(id);
export const phonePlayerRange=(p:PhonePlay)=>p.players==='혼자'?{min:1,max:1}:p.players==='짝'?{min:2,max:2}:{min:3,max:6};
export const phoneSetup=(p:PhonePlay)=>`${p.space==='제자리'?'팔다리를 펼쳐도 닿지 않는 제자리 공간':p.space==='두 걸음'?'각자 두 걸음 왕복할 통로 · 교실이면 책상을 밀어 통로를 만들어요':'서로 겹치지 않는 넉넉한 개인 통로 · 강당이나 넓은 교실에서 해요'} · 스마트폰 1대는 활동 구역 밖 안전한 곳에 내려놓아요. 표시물·촬영은 필요 없어요.`;
export const phoneSafety=['기기를 손에 들고 움직이지 않아요. 이동은 걷기로 하고 기기 쪽으로 접근하지 않아요.','서로 닿지 않는 간격을 확인하고 불편하면 멈추거나 작은 동작을 선택해요. 눈을 감거나 접촉을 강요하지 않아요.'];
export const PHONE_GAME_DEFS:GameDef[]=ALL_PHONE_PLAYS.map(p=>({
 type:p.id,name:p.name,emoji:p.emoji,desc:p.goal,
 color:'from-teal-600 to-cyan-700',border:'border-teal-400/40',glow:'hover:shadow-teal-500/30',difficulty:p.kind==='decision'?3:2,
 domain:p.category==='리듬·표현'?'표현':'운동',subCategory:p.category,
 achievement:{code:'연계 확인 필요',title:'준비물 없는 신체 놀이',desc:'실제 움직임과 선택·협력·자기 확인을 연결하는 놀이입니다.'},
 grades:phoneGrades(p),
 durationMinutes:p.minutes,equipment:['스마트폰 1대 · 별도 준비물 없음'],safetyTips:[...phoneSafety,p.seated],physicalActivity:true,
 recommendedDevice:'스마트폰',devices:['스마트폰','태블릿 PC','데스크톱 PC'],playMode:p.players==='혼자'?'개인':'협동',activityType:p.players==='혼자'?'개인':p.players,
}));

export interface PhoneRecord {round:number;outcome:'complete'|'partial'|'rest'|'observe';elapsedMs:number;count:number;answer:string[];participants:number[];easy?:boolean;challenge?:boolean;strategy?:'core'|'small'|'seated';created?:string[];before?:string;after?:string;comparison?:'compared'|'uncertain'|'skip';fill?:string;remainder?:number;goals?:number[];individual?:number[]}
/** 학년 표기. 반대로 하기·거울 추론·기억하며 이동·말로 설명하기와 판단 놀이는 3학년 이상. */
export function phoneGrades(p:PhonePlay):('1~2학년'|'3~4학년군'|'5~6학년군')[]{return reviewedGrades(p.id,p.grades??(p.kind==='decision'?['3~4학년군','5~6학년군']:['1~2학년','3~4학년군','5~6학년군']));}
/**
 * 과제의 신호. 과제마다 정해 둔 신호가 있으면 그것을 쓴다. 자극을 고르는 놀이(신호·기억)는 과제마다 시작 위치를 돌리고,
 * 순서가 곧 내용인 놀이(세기·만들기·관찰·판단·모둠)는 순서를 지킨다.
 */
export function phoneSequence(p:PhonePlay,round:number,easy=false,challenge=false):string[]{
 const r=Math.min(2,Math.max(0,round)),own=p.roundCues?.[r],easyOwn=CLASSIC_EASY_CUES[p.id]?.[r];
 // 쉬운 방법 신호를 따로 정해 둔 놀이는 그것을 쓴다. 나머지는 앞 신호 두 개로 줄인다.
 if(easy&&easyOwn)return easyOwn;
 // 맞히는 놀이는 줄이면 물어볼 '?'가 사라지므로 정해 둔 순서를 다 쓴다.
 if(own)return easy&&p.secret?.kind!=='guess'?own.slice(0,Math.min(2,own.length)):own;
 const cues=p.cues,shift=p.kind==='signal'||p.kind==='memory'?round:0;
 return Array.from({length:easy?Math.min(2,cues.length):challenge?4:Math.min(4,cues.length)},(_,i)=>cues[(i+shift)%cues.length]);
}
export function phoneTarget(round:number){return [8,10,12][round]??10;}
export function phoneRecordValid(p:PhonePlay,r:PhoneRecord,players:number):boolean{
 const quiet=r.outcome==='rest'||r.outcome==='observe';
 return Number.isInteger(r.round)&&r.round>=0&&r.round<3&&['complete','partial','rest','observe'].includes(r.outcome)&&Number.isFinite(r.elapsedMs)&&r.elapsedMs>=(quiet?0:p.kind==='estimate'?1000:p.seconds*1000)&&r.elapsedMs<=120000
  &&Number.isInteger(r.count)&&r.count>=0&&r.count<=(p.id==='phone-play-061'&&r.individual?594:99)&&Array.isArray(r.participants)&&(quiet||r.participants.length>0)&&new Set(r.participants).size===r.participants.length&&r.participants.every(n=>Number.isInteger(n)&&n>=1&&n<=players)
  &&Array.isArray(r.answer)&&r.answer.length<=4&&r.answer.every(s=>p.cues.includes(s)||(p.id==='phone-play-033'&&phoneFillOptions(r.round).includes(s)))
  &&(!quiet||r.count===0&&r.answer.length===0&&r.participants.length===0&&r.individual===undefined)
  &&(r.remainder===undefined||r.remainder===0||r.remainder===1)
  &&(r.individual===undefined||r.count===r.individual.reduce((n,v)=>n+v,0))
  &&([r.goals,r.individual].every(list=>list===undefined||list.length===players&&list.every(n=>Number.isInteger(n)&&n>=0&&n<=99)))
  &&(r.outcome!=='complete'||(r.participants.length===players&&(p.kind!=='memory'||JSON.stringify(r.answer)===JSON.stringify(phoneMemoryTask(p,r.round,r.easy===true,r.challenge===true,r.fill).expected))&&(p.kind!=='observe'||['compared','uncertain','skip'].includes(r.comparison??''))&&(p.kind!=='count'||r.count>0)&&(p.kind!=='estimate'||Math.abs(r.elapsedMs-phoneTarget(r.round)*1000)<=3500)));
}
