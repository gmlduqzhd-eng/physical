import {useCallback,useEffect,useMemo,useState} from 'react';
import {readJsonStorage,writeStorage,isRecord} from './browserStorage';
import {watchStorage} from './storageSync';
import {classKey,onClassChange} from './classRosterStore';
import {useClassProgress} from './classProgressStore';
import {mergedTargetId} from '../domain/homeCatalog';

/**
 * '해 봤어요' 표시. 우리 반 기록(이 기기에 남은 판 기록)에 있는 활동은 저절로 '해 봤어요'가 되고,
 * 선생님이 직접 켜고 끌 수도 있다(앱 밖에서 한 수업도 표시할 수 있게). 반마다 따로, 이 기기에만 적는다.
 * 저장 값: { 활동 번호: true(해 봤어요) | false(기록이 있어도 표시 끄기) }
 */
export const DONE_KEY='physical_done_activities_v1';
const EVENT='done-activities-change';
const MAX=400;
const live=(id:string)=>mergedTargetId(id)||id;
export type DoneMarks=Record<string,boolean>;

export function parseDoneMarks(raw:unknown):DoneMarks{
 const out:DoneMarks={};
 if(!isRecord(raw))return out;
 for(const [key,value] of Object.entries(raw).slice(-MAX))if(/^[\w-]{1,80}$/.test(key)&&typeof value==='boolean')out[live(key)]=value;
 return out;
}
/** 기록(판) + 직접 표시로 '해 봤어요'인 활동 번호 모음. */
export function doneSet(playedIds:readonly string[],marks:DoneMarks):Set<string>{
 const done=new Set(playedIds.map(live));
 for(const [id,value] of Object.entries(marks)){if(value)done.add(id);else done.delete(id);}
 return done;
}
/** 켜고 끈 다음 표시. 기록만으로 같은 상태가 되면 직접 표시를 지워 둔다(표시 목록이 늘어나기만 하지 않게). */
export function toggledMarks(marks:DoneMarks,id:string,played:boolean,nowDone:boolean):DoneMarks{
 const next={...marks},want=!nowDone;
 if(want===played)delete next[id];else next[id]=want;
 return next;
}
/** 하나 뽑기: 안 해 본 것이 있으면 그 가운데서, 없으면 모두 가운데서 고른다(활동 고르기·저학년 놀이터가 함께 쓴다). */
export function drawUndone<T>(list:readonly T[],isDone:(item:T)=>boolean,random:()=>number=Math.random):T|undefined{
 const undone=list.filter(x=>!isDone(x)),from=undone.length?undone:list;
 return from[Math.floor(random()*from.length)];
}
const readMarks=()=>parseDoneMarks(readJsonStorage(classKey(DONE_KEY)));

export function useDoneActivities(){
 const progress=useClassProgress();
 const [marks,setMarks]=useState<DoneMarks>(readMarks);
 useEffect(()=>{
  const on=()=>setMarks(readMarks());
  // 반을 바꾸면 저장 자리도 바뀌므로, 지켜보는 자리를 새 반으로 옮긴다.
  let unwatch=watchStorage(classKey(DONE_KEY),on);
  window.addEventListener(EVENT,on);
  const off=onClassChange(()=>{unwatch();unwatch=watchStorage(classKey(DONE_KEY),on);on();});
  return()=>{window.removeEventListener(EVENT,on);unwatch();off();};
 },[]);
 const played=useMemo(()=>new Set(progress.plays.map(p=>live(p.id))),[progress]);
 const done=useMemo(()=>doneSet([...played],marks),[played,marks]);
 const isDone=useCallback((type:string)=>done.has(live(type)),[done]);
 const toggleDone=useCallback((type:string)=>{
  const id=live(type),next=toggledMarks(readMarks(),id,played.has(id),done.has(id));
  writeStorage(classKey(DONE_KEY),JSON.stringify(next));setMarks(next);
  try{window.dispatchEvent(new Event(EVENT));}catch{/* 서버 렌더링 등 */}
 },[played,done]);
 return {isDone,toggleDone,doneCount:done.size,doneKey:classKey(DONE_KEY)};
}
