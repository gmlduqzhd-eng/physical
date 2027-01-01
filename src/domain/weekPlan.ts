import {reactionRows,type ClassProgress} from './classProgress';
import {recommendedMains} from './todayMains';
import {STAGE_LABEL,buildTodayPlan,isShortLesson,localDayKey,mainCandidates,planGear,plannedLessonPath,stagePlanText,type TodayPlan,type TodaySettings,type TodayStageKind} from './todayLesson';
import {FIELD_SPACE} from './todayMains';
import {LOW_PLAY_BY_ID,lowPlayNeedsGear} from './lowPlays';

/**
 * 여러 차시 계획: 한 번에 2~8차시의 수업(준비운동·본게임·정리운동·돌아보기)을 짠다.
 * 본게임은 우리 반 반응을 보고 고른다 — 👍가 많았던 활동과 아직 안 해 본 활동을 앞에, 👎가 많았던 활동은 뒤로.
 * 반응이 같으면 화면 게임과 공·도구 활동을 번갈아 두고, 운동장은 큰 화면 없이 할 수 있는 공·도구 활동을 먼저 쓴다.
 * 1~2학년은 '오늘 수업'처럼 짧은 놀이를 이어 하고, 차시마다 되도록 다른 놀이가 나오게 한다.
 * 같은 주·같은 설정이면 늘 같은 계획이 나온다.
 */
export const WEEK_LESSONS=[2,3,4,6,8] as const;
export type WeekLessons=typeof WEEK_LESSONS[number];
export const DEFAULT_WEEK_LESSONS:WeekLessons=3;
export const isWeekLessons=(n:unknown):n is WeekLessons=>(WEEK_LESSONS as readonly number[]).includes(Number(n));

export type PickReason='liked'|'new'|'again'|'retry';
export const PICK_REASON_LABEL:Record<PickReason,string>={liked:'👍 반응이 좋았어요',new:'🆕 아직 안 해 본 활동',again:'🔁 한 번 해 본 활동',retry:'🔧 지난번엔 아쉬웠어요 · 규칙을 쉽게 바꿔 다시'};
/** 1~2학년은 놀이 하나가 아니라 묶음이라 '들어 있어요'라고 적는다. */
const SHORT_REASON_LABEL:Record<PickReason,string>={liked:'👍 반응이 좋았던 놀이가 있어요',new:'🆕 아직 안 해 본 놀이',again:'🔁 해 본 놀이가 있어요',retry:'🔧 아쉬웠던 놀이가 있어요 · 쉽게 바꿔 다시'};
/**
 * mainId: 그 차시의 본게임. 짧은 놀이를 잇는 차시(1~2학년)면 첫 번째 짧은 놀이.
 * repeats: 이 계획의 앞 차시에 이미 나온 본게임·짧은 놀이(활동 id → 처음 나온 차시).
 */
export interface WeekLesson {no:number;plan:TodayPlan;mainId:string;reason:PickReason;repeats:Readonly<Record<string,number>>}
export interface WeekPlan {settings:TodaySettings;lessons:WeekLesson[];weekKey:string}

/** 반응이 이만큼은 쌓여야 좋다/아쉽다고 본다. */
const MIN_VOTES=2;
const reasonOf=(plays:number,up:number,down:number):PickReason=>{
 const votes=up+down;
 if(votes>=MIN_VOTES&&up/votes>=0.6)return 'liked';
 if(votes>=MIN_VOTES&&up/votes<0.4)return 'retry';
 return plays||votes?'again':'new';
};
const RANK:Record<PickReason,number>={liked:0,new:1,again:2,retry:3};

/** 그 주의 월요일 날짜(기기 시계 기준, 예: 2026-11-23). */
export function weekKeyOf(now:number):string{
 const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
const hash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};

/** 그 수업의 중심 활동: 본게임 하나, 또는 이어 하는 짧은 놀이들. */
const coreIds=(plan:TodayPlan)=>plan.stages.flatMap(x=>(x.kind==='main'||x.kind==='play')&&x.gameId?[x.gameId]:[]);
/** 짧은 놀이를 잇는 차시인지(1~2학년). */
export const isShortPlan=(plan:TodayPlan)=>plan.stages.some(x=>x.kind==='play');
/** 차시마다 앞 차시에 나온 활동을 찾아 적는다. 저장하지 않고 늘 다시 구해서, 예전에 정해 둔 계획도 바르게 보인다. */
function markRepeats(lessons:Omit<WeekLesson,'repeats'>[]):WeekLesson[]{
 const first=new Map<string,number>();
 return lessons.map(l=>{
  const repeats=Object.fromEntries(coreIds(l.plan).flatMap(id=>first.has(id)?[[id,first.get(id)!]]:[]));
  for(const id of coreIds(l.plan))if(!first.has(id))first.set(id,l.no);
  return {...l,repeats};
 });
}
/** 차시 머리에 다는 말. 앞 차시에 나온 활동이면 '아직 안 해 본'이라 하지 않고 어느 차시와 같은지 알린다. */
export function lessonNote(l:WeekLesson):string{
 const again=Object.values(l.repeats);
 if(!isShortPlan(l.plan))return again.length?`🔁 한 번 더 해요 · ${again[0]}차시와 같은 게임`:PICK_REASON_LABEL[l.reason];
 return again.length?`🔁 앞 차시 놀이 ${again.length}개를 한 번 더 해요`:SHORT_REASON_LABEL[l.reason];
}

/** 1~2학년 한 차시를 고를 때 견주어 보는 씨앗값의 수. 한 차시에 놀이가 네다섯 개라, 앞 차시와 하나도 안 겹치는 것을 찾으려면 이만큼은 보아야 한다. */
const SHORT_TRIES=800;
/** 짧은 놀이 차시: 정해진 씨앗값들 가운데 앞 차시와 가장 덜 겹치는 수업을 고른다. 겹침이 같으면 반응이 좋은 쪽. */
function shortLessons(settings:TodaySettings,count:number,base:number,reason:(id:string)=>PickReason):Omit<WeekLesson,'repeats'>[]{
 const used=new Map<string,number>(),lessons:Omit<WeekLesson,'repeats'>[]=[],times=(kind:TodayStageKind,id:string)=>used.get(`${kind} ${id}`)??0;
 const WEIGHT={main:0,play:100,warmup:60,cooldown:10,reflect:0} as const;
 // 동물 놀이는 준비운동과 놀이에 함께 쓰인다. 자리를 바꿔 다시 하는 것은 같은 자리에서 되풀이하는 것보다 훨씬 가볍게 친다.
 const OTHER_PLACE=15;
 let before=new Set<string>();
 for(let i=0;i<count;i++){
  let best:TodayPlan|undefined,low=Infinity;
  for(let k=0;k<SHORT_TRIES&&low>0;k++){
   const plan=buildTodayPlan(settings,(base+(i*SHORT_TRIES+k)*7919)%1e9);
   // 되풀이가 가장 크고, 바로 앞 차시와 겹치면 조금 더 나쁘게 친다.
   const cost=plan.stages.reduce((sum,x)=>x.gameId?sum+WEIGHT[x.kind]*(times(x.kind,x.gameId)+(before.has(x.gameId)?.5:0))+(x.kind==='play'?times('warmup',x.gameId):x.kind==='warmup'?times('play',x.gameId):0)*OTHER_PLACE+(x.kind==='play'?RANK[reason(x.gameId)]:0):sum,0);
   if(cost<low){low=cost;best=plan;}
  }
  const plan=best!,ids=plan.stages.flatMap(x=>x.gameId??[]),core=coreIds(plan),reasons=core.map(reason);
  for(const x of plan.stages)if(x.gameId)used.set(`${x.kind} ${x.gameId}`,times(x.kind,x.gameId)+1);
  before=new Set(ids);
  lessons.push({no:i+1,mainId:core[0],plan,reason:(['retry','liked','again'] as const).find(r=>reasons.includes(r))??'new'});
 }
 return lessons;
}

export function buildWeekPlan(input:TodaySettings,count:number,progress:ClassProgress,weekKey:string,shuffle=0):WeekPlan{
 const {mainId:_,...settings}=input;
 const rows=new Map(reactionRows(progress).map(r=>[r.id,r]));
 const reason=(id:string)=>{const r=rows.get(id);return reasonOf(r?.plays??0,r?.up??0,r?.down??0);};
 const base=hash(`${weekKey}|${settings.grade}|${settings.space}|${settings.minutes}|${shuffle}`);
 if(isShortLesson(settings))return {settings,weekKey,lessons:markRepeats(shortLessons(settings,count,base,reason))};
 const ranked=recommendedMains(settings.grade,settings.space,settings.noGear).map(g=>({id:g.id,kind:g.kind,reason:reason(g.id),tie:hash(`${base}|${g.id}`)}))
  .sort((a,b)=>RANK[a.reason]-RANK[b.reason]||a.tie-b.tie);
 // 반응이 같은 것끼리는 앞 차시와 다른 갈래를 먼저 고른다(운동장은 늘 공·도구 활동 먼저).
 for(let i=0;i<ranked.length;i++){
  const want=settings.space===FIELD_SPACE?'tool':i?(ranked[i-1].kind==='tool'?'screen':'tool'):undefined;
  const j=want?ranked.findIndex((g,k)=>k>=i&&g.kind===want&&g.reason===ranked[i].reason):-1;
  if(j>i)ranked.splice(i,0,...ranked.splice(j,1));
 }
 const lessons:Omit<WeekLesson,'repeats'>[]=[];
 for(let i=0;i<count&&ranked.length;i++){
  // 후보가 차시 수보다 적으면 앞에서부터 다시 돈다(바로 앞 차시와는 겹치지 않게).
  const picked=ranked[i%ranked.length];
  lessons.push({no:i+1,mainId:picked.id,reason:picked.reason,plan:buildTodayPlan({...settings,mainId:picked.id},(base+i*7919)%1e9)});
 }
 return {settings,lessons:markRepeats(lessons),weekKey};
}
/** 그 차시를 계획표와 똑같이 여는 '오늘 수업' 주소. */
export const lessonPath=(l:WeekLesson)=>plannedLessonPath({no:l.no,settings:l.plan.settings,seed:l.plan.seed});

/** 계획을 표로(내보내기·인쇄용). */
export const WEEK_HEADERS=['차시','준비운동','본게임','준비물','정리운동','돌아보기 질문','고른 까닭'];
/** 1~2학년은 놀이마다 횟수와 준비물이 달라 한 단계를 한 줄로 적는다. */
export const SHORT_WEEK_HEADERS=['차시','순서','활동','시간','준비물','참고'];
const isShortWeek=(plan:WeekPlan)=>plan.lessons.some(l=>isShortPlan(l.plan));
export const weekHeaders=(plan:WeekPlan)=>isShortWeek(plan)?SHORT_WEEK_HEADERS:WEEK_HEADERS;
export function weekRows(plan:WeekPlan):(string|number)[][]{
 if(isShortWeek(plan))return plan.lessons.flatMap(l=>l.plan.stages.map((x,i)=>{
  const p=x.gameId?LOW_PLAY_BY_ID.get(x.gameId):undefined,from=x.gameId?l.repeats[x.gameId]:undefined;
  return [`${l.no}차시`,STAGE_LABEL[x.kind],x.kind==='reflect'?l.plan.reflection:x.title,stagePlanText(x),p&&lowPlayNeedsGear(p)?p.equipment.join(' · '):'-',i===0?lessonNote(l):from?`${from}차시에도 해요`:''];
 }));
 const title=(p:TodayPlan,kind:string)=>{const s=p.stages.find(x=>x.kind===kind);return s?`${s.title} (${s.minutes}분)`:'-';};
 return plan.lessons.map(l=>[`${l.no}차시`,title(l.plan,'warmup'),title(l.plan,'main'),planGear(l.plan).flatMap(g=>g.items).join(' / ')||'-',title(l.plan,'cooldown'),l.plan.reflection,lessonNote(l)]);
}

/**
 * 고정한 계획: '이 계획으로 정하기'를 누르면 그 주의 차시 순서를 그대로 둔다(주중에 반응을 남겨도 바뀌지 않는다).
 * 주가 바뀌면 고정은 저절로 풀린다. 반마다 따로 저장한다.
 */
export interface PinnedLesson {mainId:string;reason:PickReason;seed:number}
export interface PinnedWeek {weekKey:string;pinnedAt:number;settings:Omit<TodaySettings,'mainId'>;lessons:PinnedLesson[]}
const REASONS=new Set<string>(Object.keys(PICK_REASON_LABEL));
const MAX_LESSONS=Math.max(...WEEK_LESSONS);

export function pinWeek(plan:WeekPlan,now:number):PinnedWeek{
 const {grade,space,minutes,teams,noGear}=plan.settings;
 return {weekKey:plan.weekKey,pinnedAt:now,settings:{grade,space,minutes,teams,...(noGear?{noGear:true}:{})},lessons:plan.lessons.map(l=>({mainId:l.mainId,reason:l.reason,seed:l.plan.seed}))};
}
/** 고정한 차시의 수업. 본게임이 있으면(1~2학년의 예전 계획 포함) 그 게임을 길게, 없으면 짧은 놀이를 잇는다. */
const pinnedLessonPlan=(settings:TodaySettings,l:PinnedLesson)=>buildTodayPlan(mainCandidates(settings.grade,settings.space,settings.noGear).some(g=>g.id===l.mainId)?{...settings,mainId:l.mainId}:settings,l.seed);
/** 저장소에서 읽은 값을 믿지 않고 걸러 낸다. 이번 주 것이 아니거나 모양이 이상하면 null. */
export function parsePinnedWeek(raw:unknown,weekKey:string,parseSettings:(raw:unknown)=>TodaySettings):PinnedWeek|null{
 if(!raw||typeof raw!=='object')return null;
 const input=raw as Partial<PinnedWeek>;
 if(input.weekKey!==weekKey||!Number.isFinite(input.pinnedAt)||!Array.isArray(input.lessons))return null;
 const settings=parseSettings(input.settings),valid=new Set<string>(mainCandidates(settings.grade,settings.space,settings.noGear).map(g=>g.id));
 const lessons=input.lessons.filter((l):l is PinnedLesson=>!!l&&typeof l==='object'&&typeof l.mainId==='string'&&(valid.has(l.mainId)||(settings.grade==='1~2학년'&&LOW_PLAY_BY_ID.has(l.mainId)))&&REASONS.has(String(l.reason))&&Number.isFinite(l.seed)).slice(0,MAX_LESSONS).map(l=>({mainId:l.mainId,reason:l.reason,seed:Math.abs(Math.trunc(l.seed))%1e9}));
 if(lessons.length<2)return null;
 return {weekKey,pinnedAt:Number(input.pinnedAt),settings,lessons};
}
/** 고정한 계획을 화면에 쓸 차시 목록으로. */
export function pinnedPlan(pin:PinnedWeek):WeekPlan{
 const settings:TodaySettings={...pin.settings};
 return {settings,weekKey:pin.weekKey,lessons:markRepeats(pin.lessons.map((l,i)=>({no:i+1,mainId:l.mainId,reason:l.reason,plan:pinnedLessonPlan(settings,l)})))};
}
/**
 * 차시마다 마쳤는지. 고정한 뒤에 그 본게임을 기록한 판 수로 센다
 * (같은 본게임이 두 차시에 있으면 두 번째 차시는 두 번째 판부터 '완료').
 * 짧은 놀이를 잇는 차시는 그 차시 놀이를 절반 이상 했으면 마친 것으로 본다. 한 놀이를 하루에 여러 번 하므로 날로 센다.
 */
export function lessonsDone(pin:PinnedWeek,progress:ClassProgress):boolean[]{
 const played=new Map<string,number>();
 for(const p of progress.plays)if(p.at>=pin.pinnedAt)played.set(p.id,(played.get(p.id)??0)+1);
 const days=new Map<string,Set<string>>();
 for(const p of progress.plays)if(p.at>=pin.pinnedAt)days.set(p.id,(days.get(p.id)??new Set<string>()).add(localDayKey(p.at)));
 const seen=new Map<string,number>();
 return pin.lessons.map(l=>{
  const plan=pinnedLessonPlan(pin.settings,l);
  if(isShortPlan(plan)){
   const ids=coreIds(plan),did=ids.filter(id=>{const nth=(seen.get(id)??0)+1;seen.set(id,nth);return (days.get(id)?.size??0)>=nth;});
   return did.length*2>=ids.length;
  }
  const nth=(seen.get(l.mainId)??0)+1;seen.set(l.mainId,nth);return (played.get(l.mainId)??0)>=nth;
 });
}
