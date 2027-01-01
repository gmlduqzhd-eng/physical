/**
 * 짧은 놀이(신체 미션·원정·표현·준비물 없는 놀이·1~2학년) 이어 하기.
 * 새로고침해도 앞에서 확인한 기록이 사라지지 않게, 몇 번째 과제까지 했는지와 그 판의 기록만 이 탭(sessionStorage)에 적어 둔다.
 * 대표 게임은 판 전체를 따로 적어 둔다(funSession). 여기서는 그 과제의 처음부터 다시 시작한다.
 */
export const PLAY_RESUME_TTL_MS=2*60*60*1000;
export interface PlayResume {/** 이어 할 과제(0부터). */step:number;data:Record<string,unknown>}
interface Stored extends PlayResume {v:1;id:string;at:number;/** 오늘 수업의 어느 단계에서 했는지(시작 시각). 수업 밖이면 0. */stage:number;/** 어느 반에서 했는지. 혼자 해 보기는 빈 글. */cls:string}

export const isRecordOf=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const isCount=(v:unknown,max:number,min=0):v is number=>Number.isInteger(v)&&(v as number)>=min&&(v as number)<=max;
export const isPace=(v:unknown):v is number=>v===1||v===1.3||v===1.6;

/**
 * 혼자 해 보기와 수업 화면은 따로 적는다. 수업방 학생 화면(/mobile, ?room=)에서는 쓰지 않는다:
 * 거기서는 선생님이 활동을 바꾸고 점수도 서버가 받으므로, 이 기기에 남은 예전 판을 이어 하면 어긋난다.
 */
function keyOf(id:string):string|null{
 try{
  const {pathname,search}=window.location,mode=/^\/(solo\/)?play\//.exec(pathname);
  return mode&&!new URLSearchParams(search).has('room')?`play-resume:${mode[1]?'solo':'class'}:${id}`:null;
 }catch{return null;}
}
/**
 * 다른 차시(다음 반)에 같은 놀이를 열면 앞 반의 판을 권하지 않는다.
 * 오늘 수업 상태(todayLessonStore)에서 단계 시작 시각만 본다. 그 파일을 불러오면 활동 화면이 수업 자료 전체를 함께 받게 되어 직접 읽는다.
 */
function stageNow(key:string):number{
 if(key.startsWith('play-resume:solo:'))return 0;
 try{
  const run=JSON.parse(sessionStorage.getItem('physical_today_run_v1')??'null') as {stageStartedAt?:unknown;finishedAt?:unknown}|null;
  return typeof run?.stageStartedAt==='number'&&typeof run.finishedAt!=='number'?run.stageStartedAt:0;
 }catch{return 0;}
}
/** 지금 고른 반(classRosterStore의 저장 자리). 활동 목록에서 바로 연 놀이도 앞 반의 판을 다음 반에 권하지 않는다. */
function classNow(key:string):string{
 if(key.startsWith('play-resume:solo:'))return '';
 try{const now=(JSON.parse(localStorage.getItem('physical_classes_v1')??'null') as {current?:unknown}|null)?.current;return typeof now==='string'?now:'default';}catch{return 'default';}
}

export function savePlayResume(id:string,step:number,data:Record<string,unknown>,now=Date.now()):void{
 const key=keyOf(id);if(!key)return;
 try{sessionStorage.setItem(key,JSON.stringify({v:1,id,at:now,stage:stageNow(key),cls:classNow(key),step,data} satisfies Stored));}catch{/* 저장이 막혀도 놀이는 그대로 */}
}
export function clearPlayResume(id:string):void{
 const key=keyOf(id);if(key)try{sessionStorage.removeItem(key);}catch{/* 무시 */}
}
/** '지금부터 40분'으로 수업 단계의 시작 시각을 옮기면, 그 단계에서 하던 놀이도 새 시각으로 옮겨 적는다('이어 하기'가 사라지지 않게). */
export function movePlayResume(id:string,from:number,to:number):void{
 const key=`play-resume:class:${id}`;
 try{
  const v=JSON.parse(sessionStorage.getItem(key)??'null') as Partial<Stored>|null;
  if(v?.stage===from)sessionStorage.setItem(key,JSON.stringify({...v,stage:to}));
 }catch{/* 저장이 막혔거나 깨진 값: 이어 하기만 권하지 않는다 */}
}
/** 남은 판을 읽는다. 2시간이 지났거나, 다른 날·다른 반·다른 수업 단계의 것이거나, 모양이 틀리면 지우고 null. 안쪽 data는 놀이마다 따로 검사한다. */
export function loadPlayResume(id:string,now=Date.now()):PlayResume|null{
 const key=keyOf(id);if(!key)return null;
 try{
  const text=sessionStorage.getItem(key);if(!text)return null;
  const v=JSON.parse(text) as Partial<Stored>|null;
  if(v&&v.v===1&&v.id===id&&typeof v.at==='number'&&now>=v.at&&now-v.at<=PLAY_RESUME_TTL_MS&&new Date(now).toDateString()===new Date(v.at).toDateString()
   &&v.stage===stageNow(key)&&v.cls===classNow(key)&&isCount(v.step,99)&&isRecordOf(v.data))return {step:v.step,data:v.data};
 }catch{/* 깨진 값 */}
 clearPlayResume(id);
 return null;
}
/** 놀이마다 다른 검사(parse)를 거쳐 읽는다. 검사에 걸리면 이어 하기를 권하지 않는다. */
export function loadPlay<T>(id:string,parse:(saved:PlayResume)=>T|null):T|null{
 const saved=loadPlayResume(id);if(!saved)return null;
 try{const value=parse(saved);if(value)return value;}catch{/* 모양이 틀린 값 */}
 clearPlayResume(id);
 return null;
}

/** 표현 활동: 몇 번째 단계였는지와 단계마다 머문 시간. step이 단계 수와 같으면 돌아보기(별점) 화면이다. 적은 글과 별점은 남기지 않는다. */
export type ExpressionResume={step:number;seconds:number[];total:number;group:number;small:boolean;pace:number;video:boolean};
export function parseExpressionResume({step,data:d}:PlayResume,steps:number):ExpressionResume|null{
 if(step>steps||!Array.isArray(d.seconds)||d.seconds.length>steps||!isCount(d.total,36000)||!isCount(d.group,99,1)||!isPace(d.pace)||(step===0&&d.group===1))return null;
 return {step,seconds:Array.from({length:steps},(_,i)=>isCount((d.seconds as unknown[])[i],36000)?(d.seconds as number[])[i]:0),total:d.total,group:d.group,small:d.small===true,pace:d.pace,video:d.video===true};
}
/** 1~2학년 놀이: 몇 번째 동작이었는지, 해 본 동작, 끝까지 마친 횟수. seed는 차례와 시간을 섞는 놀이에서 하던 판을 그대로 다시 만드는 씨앗(예전에 남긴 값에는 없다). */
export type LowResume={step:number;done:number[];round:number;hard:boolean;seated:boolean;slow:boolean;movedMs:number;seed?:number};
/** steps: 자료에 적힌 동작 수(해 본 동작의 번호). run: 한 판에 하는 동작 수(섞는 놀이는 같은 동작이 두 번 나와 더 많다). */
export function parseLowResume({step,data:d}:PlayResume,steps:number,run=steps):LowResume|null{
 if(step>=run||!Array.isArray(d.done)||!isCount(d.round,99)||(step===0&&d.round===0)||!isCount(d.movedMs,7200000))return null;
 return {step,done:[...new Set(d.done.filter((n):n is number=>isCount(n,steps-1)))],round:d.round,hard:d.hard===true,seated:d.seated===true,slow:d.slow===true,movedMs:d.movedMs,...(isCount(d.seed,2**32-1)?{seed:d.seed}:{})};
}
/** 단계별 활동: 몇 번째 단계였는지, 그 단계와 앞 단계마다 지난 시간(초). way는 고른 방법(쉽게·어렵게·앉아서). */
export type CourseResume={step:number;seconds:number[];way:string};
export function parseCourseResume({step,data:d}:PlayResume,steps:number):CourseResume|null{
 if(step>=steps||!Array.isArray(d.seconds)||d.seconds.length>steps||typeof d.way!=='string'||d.way.length>10)return null;
 return {step,seconds:Array.from({length:steps},(_,i)=>isCount((d.seconds as unknown[])[i],36000)?(d.seconds as number[])[i]:0),way:d.way};
}
