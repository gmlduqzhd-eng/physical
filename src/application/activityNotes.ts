import {useCallback,useEffect,useState} from 'react';
import {readJsonStorage,writeStorage,isRecord,isUnsaved} from './browserStorage';
import {watchStorage} from './storageSync';
import {mergedTargetId} from '../domain/homeCatalog';

/**
 * 선생님 메모: 활동마다 '유의할 점'과 '다음에 바꿔 볼 점'을 이 기기에만 적어 둔다(서버로 보내지 않는다).
 * 선생님이 '기록 파일로 보관'을 누르면 그 파일에는 함께 담긴다. 계정 보관에는 올리지 않는다.
 * 다음에 그 활동을 열면(활동 준비 화면·수업 화면) 보여 주고, 수업 화면을 인쇄할 때도 함께 나온다.
 * 학생 이름 같은 개인정보는 적지 않도록 칸 아래에 안내한다.
 */
export const NOTES_KEY='physical_activity_notes_v1';
const EVENT='activity-notes-change';
export const NOTE_MAX=300;
const MAX_ACTIVITIES=300;
export interface ActivityNote {caution:string;tip:string;at:number}
const live=(id:string)=>mergedTargetId(id)||id;
/** 줄바꿈·탭은 두고 나머지 제어 문자는 뺀다. */
const clean=(v:unknown)=>typeof v==='string'?[...v].filter(ch=>{const c=ch.charCodeAt(0);return c===9||c===10||c===13||(c>=32&&c!==127);}).join('').slice(0,NOTE_MAX):'';

export function parseNotes(raw:unknown):Record<string,ActivityNote>{
 const out:Record<string,ActivityNote>={};
 if(!isRecord(raw))return out;
 const rows=Object.entries(raw).filter(([key,value])=>/^[\w-]{1,80}$/.test(key)&&isRecord(value));
 for(const [key,value] of rows.slice(-MAX_ACTIVITIES)){
  const v=value as Record<string,unknown>,note={caution:clean(v.caution),tip:clean(v.tip),at:typeof v.at==='number'&&Number.isFinite(v.at)?v.at:0};
  if(note.caution.trim()||note.tip.trim())out[live(key)]=note;
 }
 return out;
}
/** 메모를 바꾼 다음 모음. 두 칸이 모두 비면 지운다. */
export function withNote(notes:Record<string,ActivityNote>,id:string,caution:string,tip:string,at=Date.now()):Record<string,ActivityNote>{
 const next={...notes},key=live(id),c=clean(caution),t=clean(tip);
 delete next[key];
 if(c.trim()||t.trim())next[key]={caution:c,tip:t,at};
 return next;
}
export const readNotes=()=>parseNotes(readJsonStorage(NOTES_KEY));
export const readNote=(id:string):ActivityNote|undefined=>readNotes()[live(id)];

/** 이 활동의 메모가 저장이 막혀 이 탭에만 있는지. 다른 활동의 메모가 막힌 것과 섞지 않게, 기기에 저장된 것과 견준다. */
export function noteUnsaved(id:string):boolean{
 if(!isUnsaved(NOTES_KEY))return false;
 let saved:unknown=null;try{saved=JSON.parse(window.localStorage.getItem(NOTES_KEY)??'null');}catch{/* 저장소를 못 읽으면 저장된 것이 없다고 본다 */}
 return JSON.stringify(readNote(id))!==JSON.stringify(parseNotes(saved)[live(id)]);
}

export function useActivityNote(id:string){
 const [note,setNote]=useState<ActivityNote|undefined>(()=>readNote(id));
 useEffect(()=>{
  const on=()=>setNote(readNote(id));on();
  const off=watchStorage(NOTES_KEY,on);
  window.addEventListener(EVENT,on);
  return()=>{off();window.removeEventListener(EVENT,on);};
 },[id]);
 /** 저장했으면 true. 막혔으면 적은 글은 이 탭에만 남는다. */
 const save=useCallback((caution:string,tip:string)=>{
  const saved=writeStorage(NOTES_KEY,JSON.stringify(withNote(readNotes(),id,caution,tip)));
  try{window.dispatchEvent(new Event(EVENT));}catch{/* 서버 렌더링 등 */}
  return saved;
 },[id]);
 return {note,save};
}
