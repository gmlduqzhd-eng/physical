import type {GameDef} from '../gamesData.js';
import type {LessonGameMeta} from '../../data/lessonGameCatalog.js';
import {PENDING_CURRICULUM_CODE} from '../curriculumCode.js';
import {SOLO_PLAYS_1,SOLO_PLAYS_2,SOLO_PLAYS_3} from './plays.js';
import type {SoloGame,SoloKindId} from './types.js';
export type {SoloGame,SoloKindId,SoloFriend,SoloOutcome,DropMove,DropLook} from './types.js';

export interface SoloKind {id:SoloKindId;label:string;emoji:string;/** 종류 화면의 한 줄. */hint:string}
/** 혼자 하기 첫 화면의 그림 여섯 개. */
export const SOLO_KINDS:readonly SoloKind[]=[
 {id:'battle',label:'물방울과 겨루기',emoji:'⚔️',hint:'물방울과 동시에 몸으로 겨뤄요.'},
 {id:'tale',label:'내가 고르는 모험',emoji:'🗺️',hint:'갈림길을 고를 때마다 이야기가 달라져요.'},
 {id:'record',label:'내 기록에 도전',emoji:'🏁',hint:'다른 사람 말고, 지난번의 나와 겨뤄요.'},
 {id:'sound',label:'소리로 놀기',emoji:'🎧',hint:'화면을 안 봐도 돼요. 귀로 듣고 움직여요.'},
 {id:'riddle',label:'몸으로 푸는 수수께끼',emoji:'🧩',hint:'몸으로 외우고, 찾고, 맞혀요.'},
 {id:'make',label:'만들고 모으기',emoji:'🎨',hint:'동작과 춤을 만들고, 물방울 친구를 모아요.'},
];
export const SOLO_KIND_BY_ID:ReadonlyMap<string,SoloKind>=new Map(SOLO_KINDS.map(k=>[k.id,k]));
export const SOLO_PLAYS:readonly SoloGame[]=[...SOLO_PLAYS_1,...SOLO_PLAYS_2,...SOLO_PLAYS_3];
export const SOLO_PLAY_BY_ID:ReadonlyMap<string,SoloGame>=new Map(SOLO_PLAYS.map(p=>[p.id,p]));
export const isSoloPlay=(id:string)=>SOLO_PLAY_BY_ID.has(id);
export const soloPlaysIn=(kind:SoloKindId)=>SOLO_PLAYS.filter(p=>p.kind===kind);
export const soloPlayPath=(id:string,from='/solo')=>`/solo/play/${id}?returnTo=${encodeURIComponent(from)}`;

const gearOf=(p:SoloGame)=>p.gear?[...p.gear.equipment]:['별도 준비물 없음'];
const LOOK:Pick<GameDef,'color'|'border'|'glow'>={color:'from-sky-600 to-blue-700',border:'border-sky-400/40',glow:'hover:shadow-sky-500/30'};
const sport=(p:SoloGame)=>p.domain==='스포츠'?{sportType:'기술형' as const}:{};
export const SOLO_GAME_DEFS:GameDef[]=SOLO_PLAYS.map((p):GameDef=>({
 type:p.id,name:p.name,emoji:p.emoji,desc:p.goal,...LOOK,difficulty:1,domain:p.domain,...sport(p),subCategory:p.subCategory,
 achievement:{code:PENDING_CURRICULUM_CODE,title:p.name,desc:p.goal},
 grades:['1~2학년','3~4학년군','5~6학년군'],durationMinutes:p.minutes,equipment:gearOf(p),safetyTips:[...p.safety],spaces:['교실','체육관'],
 physicalActivity:true,recommendedDevice:'스마트폰',devices:['스마트폰','태블릿 PC','데스크톱 PC'],playMode:'개인',activityType:'개인',
}));
/** 수업 자료 목록에 넣을 모양. */
export const soloLessonMeta=():LessonGameMeta[]=>SOLO_PLAYS.map(p=>({
 id:p.id,title:p.name,emoji:p.emoji,route:`/play/${p.id}`,description:p.goal,domain:p.domain,...sport(p),subCategory:p.subCategory,
 achievementCode:PENDING_CURRICULUM_CODE,grades:['1~2학년','3~4학년군','5~6학년군'],activityModes:['개인'],space:['교실','체육관'],deviceMode:['학생 1인 1기기','교사용 1대'],
 recommendedPlayers:{min:1,max:1},intensity:'보통',movementSkills:[...p.skills],learningKeywords:[SOLO_KIND_BY_ID.get(p.kind)!.label,...p.skills],
 safetyNotes:[...p.safety],teachingTips:[`쉽게: ${p.easy}`,`어렵게: ${p.hard}`],noDeviceAlternative:p.noDevice,
}));

/** 오늘의 뽑기 세 장: 아직 안 해 본 놀이를 먼저, 종류가 겹치지 않게 고른다. */
export function drawThree(played:Readonly<Record<string,number>>,random:()=>number=Math.random,avoid:readonly string[]=[]):SoloGame[]{
 const shuffled=SOLO_PLAYS.map(p=>({p,at:random()})).sort((a,b)=>a.at-b.at).map(x=>x.p);
 // 방금 나온 카드는 뒤로, 준비물이 있는 놀이는 한 장까지만.
 const order=[...shuffled].sort((a,b)=>Number(avoid.includes(a.id))-Number(avoid.includes(b.id))||Number(!!played[a.id])-Number(!!played[b.id]));
 const out:SoloGame[]=[];
 const fits=(p:SoloGame,kinds:boolean)=>!out.includes(p)&&(!kinds||!out.some(o=>o.kind===p.kind))&&!(p.gear&&out.some(o=>o.gear));
 for(const kinds of [true,false])for(const p of order)if(out.length<3&&fits(p,kinds))out.push(p);
 return out;
}
