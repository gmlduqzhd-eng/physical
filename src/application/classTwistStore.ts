import {useState,useSyncExternalStore} from 'react';
import {readJsonStorage,removeStorage,writeStorage} from './browserStorage';
import {currentClassId} from './classRosterStore';
import {useStorageWatch} from './storageSync';
import {loadTodayRun} from './todayLessonStore';
import {classStorageKey} from '../domain/classRoster';
import {parseClassTwist,runTwist,type ClassTwistPick} from '../domain/classTwist';

/** 반마다 수업 끝에 고른 판 규칙 하나(이 기기에만). 반을 지우거나 보관·가져올 때 함께 다룬다(CLASS_DATA_KEYS). */
export const TWIST_BASE='physical_class_twist_v1';
const listeners=new Set<()=>void>(),tell=()=>listeners.forEach(l=>l());
const subscribe=(l:()=>void)=>{listeners.add(l);return ()=>{listeners.delete(l);};};
let version=0;
export const readClassTwist=(classId:string):ClassTwistPick|null=>parseClassTwist(readJsonStorage(classStorageKey(TWIST_BASE,classId)));
/** 고른 규칙을 적는다(null이면 지운다). */
export function writeClassTwist(classId:string,pick:ClassTwistPick|null){
 const key=classStorageKey(TWIST_BASE,classId);
 if(pick)writeStorage(key,JSON.stringify(pick));else removeStorage(key);
 version++;tell();
}
/** 그 규칙을 붙인 판을 기록했다: 다시 붙지 않게 '씀'으로 바꾼다(그사이 다른 규칙을 골랐으면 그대로 둔다). */
export function markClassTwistUsed(gameId:string,rule:string,classId=currentClassId()){
 const pick=readClassTwist(classId);
 if(pick&&!pick.used&&pick.game===gameId&&pick.rule===rule)writeClassTwist(classId,{...pick,used:true});
}
/** 지금 수업에서 이 놀이의 첫 판에 붙일 '우리 반이 고른 규칙'(없으면 undefined). */
export const lessonTwist=(gameId:string)=>{const cls=currentClassId();return runTwist(readClassTwist(cls),loadTodayRun(),gameId,cls);};
/** 이 반이 고른 규칙. 다른 탭·기록 가져오기·반 지우기로 바뀌어도 다시 읽는다. */
export function useClassTwist(classId:string):ClassTwistPick|null{
 const [,bump]=useState(0);
 useSyncExternalStore(subscribe,()=>version,()=>0);
 useStorageWatch(classStorageKey(TWIST_BASE,classId),()=>bump(n=>n+1));
 return readClassTwist(classId);
}
