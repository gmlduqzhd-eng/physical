import {useState,useSyncExternalStore} from 'react';
import {readJsonStorage,removeStorage,writeStorage} from './browserStorage';
import {useStorageWatch} from './storageSync';
import {classStorageKey} from '../domain/classRoster';
import {parseClassAnimals,type ClassAnimal} from '../domain/classAnimalPick';

/** 반마다 '우리 반 동물 발명'에서 만든 동물 몇 마리(이 기기에만). 반을 지우거나 보관·가져올 때 함께 다룬다(CLASS_DATA_KEYS). */
export const ANIMALS_BASE='physical_class_animals_v1';
const listeners=new Set<()=>void>(),tell=()=>listeners.forEach(l=>l());
const subscribe=(l:()=>void)=>{listeners.add(l);return ()=>{listeners.delete(l);};};
let version=0;
export const readClassAnimals=(classId:string):ClassAnimal[]=>parseClassAnimals(readJsonStorage(classStorageKey(ANIMALS_BASE,classId)));
/** 그 반의 동물을 적는다(비면 자리를 지운다). 다섯 마리까지만 남는다. */
export function writeClassAnimals(classId:string,animals:readonly ClassAnimal[]){
 const key=classStorageKey(ANIMALS_BASE,classId),list=parseClassAnimals(animals);
 if(list.length)writeStorage(key,JSON.stringify(list));else removeStorage(key);
 version++;tell();
}
/** 이 반의 동물(새것부터). 다른 탭·기록 가져오기·반 지우기로 바뀌어도 다시 읽는다. */
export function useClassAnimals(classId:string):ClassAnimal[]{
 const [,bump]=useState(0);
 useSyncExternalStore(subscribe,()=>version,()=>0);
 useStorageWatch(classStorageKey(ANIMALS_BASE,classId),()=>bump(n=>n+1));
 return readClassAnimals(classId);
}
