import {useCallback,useEffect,useState} from 'react';
import {readJsonStorage,writeStorage} from './browserStorage';
import {watchStorage} from './storageSync';
import {isKnownGameId,mergedTargetId} from '../domain/homeCatalog';
import {FAVORITES_KEY} from './savedActivityKeys';

/** 활동 즐겨찾기. 활동 목록(/hub)과 기록·즐겨찾기(/hub/tools)가 같은 저장 값을 쓴다. 옛 활동 번호는 이어지는 활동으로 센다. */
export {FAVORITES_KEY};
const EVENT='activity-favorites-change';
const live=(id:string)=>mergedTargetId(id)||id;
/** 저장소나 보관 파일에서 읽은 값에서 아는 활동 번호만 남긴다. */
export const parseFavorites=(saved:unknown):string[]=>Array.isArray(saved)?[...new Set(saved.filter((v):v is string=>typeof v==='string'&&isKnownGameId(v)))]:[];
export const readFavorites=():Set<string>=>new Set(parseFavorites(readJsonStorage(FAVORITES_KEY)));
/** 켜고 끈 다음 즐겨찾기. 옛 번호로 담긴 같은 활동도 함께 뺀다. */
export function toggledFavorites(favorites:ReadonlySet<string>,type:string,on:boolean):Set<string>{
 const next=new Set(favorites);
 for(const id of favorites)if(live(id)===type)next.delete(id);
 if(on)next.add(type);
 return next;
}
export function useActivityFavorites(){
 const [favorites,setFavorites]=useState<Set<string>>(readFavorites);
 useEffect(()=>{
  const on=()=>setFavorites(readFavorites()),off=watchStorage(FAVORITES_KEY,on);
  window.addEventListener(EVENT,on);
  return()=>{off();window.removeEventListener(EVENT,on);};
 },[]);
 const isFavorite=useCallback((type:string)=>[...favorites].some(id=>live(id)===type),[favorites]);
 // 누를 때만 저장한다. 저장된 값을 다시 읽어 거기에 더하거나 빼므로 다른 탭에서 고른 것이 남는다.
 const toggleFavorite=useCallback((type:string)=>{
  const next=toggledFavorites(readFavorites(),type,!isFavorite(type));
  writeStorage(FAVORITES_KEY,JSON.stringify([...next]));setFavorites(next);
  try{window.dispatchEvent(new Event(EVENT));}catch{/* 서버 렌더링 등 */}
 },[isFavorite]);
 return {favorites,isFavorite,toggleFavorite,favoriteTypes:new Set([...favorites].map(live))};
}
