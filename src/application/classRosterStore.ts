import {useSyncExternalStore} from 'react';
import {EMPTY_ROSTER,addClass,classStorageKey,parseRoster,removeClass,renameClass,selectClass,type ClassRoster} from '../domain/classRoster';

/** 반 목록과 지금 고른 반. 이 기기에만 저장한다(반 이름만, 학생 정보 없음). */
export const CLASS_ROSTER_KEY='physical_classes_v1';
/** 반별로 따로 저장하는 기록 자리(기본 이름). 반을 지우거나 파일로 보관할 때 함께 다룬다. */
export const CLASS_DATA_KEYS=['physical_class_progress_v1','physical_class_journey_v1','physical_week_plan_v1','physical_done_activities_v1','physical_class_twist_v1','physical_class_animals_v1','physical_term_plan_v1','physical_sport_series_v1','physical_class_medals_v1','physical_class_league_v1'] as const;
// 계정 보관에는 반응 기록·원정 지도·종목 연속 차시 진행·수업 끝에 고른 판 규칙·우리 반 동물만 올린다. 이번 주 고정 계획과 '해 봤어요' 표시, 종목 메달과 리그전 점수는 보관 파일에만 담는다.

const listeners=new Set<()=>void>();
/** 지금 고른 반이나 기록이 바뀌었을 때만 부른다. 다른 탭에서 반 이름만 고친 것으로 아직 저장하지 못한 기록을 버리지 않는다. */
const classListeners=new Set<()=>void>();
const tellAll=()=>{listeners.forEach(l=>l());classListeners.forEach(l=>l());};
let cache:ClassRoster|null=null;
/** 마지막 저장이 막혔는지. 막힌 동안에는 저장소의 옛 목록으로 돌아가지 않고 이 탭의 목록을 쓴다. */
let blocked=false;

function load():ClassRoster{
 try{const raw=window.localStorage.getItem(CLASS_ROSTER_KEY);return raw?parseRoster(JSON.parse(raw)):EMPTY_ROSTER;}catch{return EMPTY_ROSTER;}
}
export function getRoster():ClassRoster{return cache??=load();}
/** 반 목록을 바꾸기 직전에 저장된 목록을 다시 읽는다(다른 탭에서 만든 반이 사라지지 않게). */
function latest():ClassRoster{if(!blocked){const now=load();if(JSON.stringify(now)!==JSON.stringify(getRoster()))cache=now;}return getRoster();}
export const currentClassId=()=>getRoster().current;
/** 반 목록을 마지막으로 바꿀 때 저장이 막혔는지(이 탭에만 있다). */
export const rosterSaveFailed=()=>blocked;
export function retryRoster():boolean{if(blocked)try{window.localStorage.setItem(CLASS_ROSTER_KEY,JSON.stringify(getRoster()));blocked=false;cache={...getRoster()};listeners.forEach(l=>l());}catch{/* 아직 막혀 있다 */}return !blocked;}
/** 지금 고른 반의 저장 자리 이름. */
export const classKey=(base:string)=>classStorageKey(base,currentClassId());

function save(next:ClassRoster){
 if(next===getRoster())return;
 cache=next;
 try{window.localStorage.setItem(CLASS_ROSTER_KEY,JSON.stringify(next));blocked=false;}catch{blocked=true;/* 저장이 막혀도 이번 화면에서는 쓴다 */}
 tellAll();
}
const newId=()=>{try{return crypto.randomUUID().replace(/-/g,'').slice(0,8);}catch{return Math.random().toString(36).slice(2,10).padEnd(8,'0');}};

export function createClass(name:string){save(addClass(latest(),name,newId()));}
export function renameClassTo(id:string,name:string){save(renameClass(latest(),id,name));}
export function chooseClass(id:string){save(selectClass(latest(),id));}
/** 반과 그 반의 기록을 함께 지운다. */
/** 반을 지운 직후 되돌리기에 쓰는 것: 지우기 전 반 목록, 지운 뒤 반 목록, 그 반의 기록 원문. */
export interface DeletedClass {before:ClassRoster;after:string;data:[string,string|null][]}
export function deleteClass(id:string):DeletedClass|null{
 const before=latest(),next=removeClass(before,id);
 if(next===before)return null;
 const data:[string,string|null][]=[];
 try{CLASS_DATA_KEYS.forEach(base=>{const key=classStorageKey(base,id);data.push([key,window.localStorage.getItem(key)]);window.localStorage.removeItem(key);});}catch{/* 저장소를 못 쓰면 목록만 지운다 */}
 save(next);
 return {before,after:JSON.stringify(next),data};
}
/**
 * 방금 지운 반과 그 반의 기록을 되살린다. 다른 반을 고른 것은 괜찮지만, 반 목록 자체가 바뀌었으면(새 반 추가 등)
 * 덮어쓰지 않고 'changed'. 저장이 막혀 기록을 다 쓰지 못하면 쓴 것을 거두고 'storage'.
 */
export function restoreClass(token:DeletedClass):'ok'|'changed'|'storage'{
 if(JSON.stringify(latest().classes)!==JSON.stringify((JSON.parse(token.after) as ClassRoster).classes))return 'changed';
 const written:string[]=[];
 try{token.data.forEach(([key,raw])=>{if(raw!==null){window.localStorage.setItem(key,raw);written.push(key);}});}
 catch{try{written.forEach(key=>window.localStorage.removeItem(key));}catch{/* 지울 수도 없으면 둔다 */}return 'storage';}
 save(token.before);
 return 'ok';
}
function subscribe(listener:()=>void){
 listeners.add(listener);
 return()=>{listeners.delete(listener);};
}
/** 반 목록이 바뀌면(다른 탭 포함) 다시 그린다. */
export function useClassRoster():ClassRoster{return useSyncExternalStore(subscribe,getRoster,()=>EMPTY_ROSTER);}
/** 반을 바꿀 때 다른 저장소(반응 기록 등)가 다시 읽도록 알린다. */
export function onClassChange(listener:()=>void){classListeners.add(listener);return()=>{classListeners.delete(listener);};}

/** 저장된 목록을 다시 읽는다. cleared: 기록까지 지워졌을 수 있어서, 고른 반이 그대로여도 기록을 다시 읽게 한다. */
const reload=(cleared:boolean)=>{const was=currentClassId();cache=null;blocked=false;if(cleared||currentClassId()!==was)tellAll();else listeners.forEach(l=>l());};
/** 기록 파일을 가져오거나 되돌려 저장 값이 한꺼번에 바뀐 뒤, 반 목록과 반 기록을 다시 읽게 한다. */
export const reloadRoster=()=>reload(true);
if(typeof window!=='undefined'){
 // '기기 정보 지우기'를 누르면 반 목록도 처음으로 돌린다.
 window.addEventListener?.('physical-device-cleared',()=>reload(true));
 // 다른 탭에서 반 목록을 바꾸면 반 고르기가 없는 화면에 있어도 다시 읽어 둔다.
 window.addEventListener?.('storage',(e:StorageEvent)=>{if(e.key===CLASS_ROSTER_KEY||e.key===null)reload(e.key===null);});
 window.addEventListener?.('pageshow',(e:PageTransitionEvent)=>{if(e.persisted)reload(false);});
}
