/** 효과음 설정(켜기·끄기, 크기). 음성 안내·배경음악과 따로 고른다. 이 기기에만 저장한다. */
import {useSyncExternalStore} from 'react';
import {readStorage,writeStorage} from './browserStorage';
import {setFxPrefs as applyFx,type FxPrefs} from './soundEffects';

export type {FxLevel,FxPrefs} from './soundEffects';
export const FX_PREFS_KEY='physical_fx_v1';
export const DEFAULT_FX_PREFS:FxPrefs={on:true,level:'normal'};
export function parseFxPrefs(raw:string|null|undefined):FxPrefs{
 try{const v=JSON.parse(raw??'null') as Partial<FxPrefs>|null;return {on:typeof v?.on==='boolean'?v.on:true,level:v?.level==='soft'?'soft':'normal'};}
 catch{return {...DEFAULT_FX_PREFS};}
}
let cache:FxPrefs|null=null;
const listeners=new Set<()=>void>();
const reload=()=>{cache=null;applyFx(getFxPrefs());listeners.forEach(l=>l());};
export function getFxPrefs():FxPrefs{return cache??=parseFxPrefs(readStorage(FX_PREFS_KEY));}
export function setFxPrefs(change:Partial<FxPrefs>){
 // 바꾼 항목만 지금 저장된 값 위에 덮어쓴다(다른 탭에서 바꾼 것을 되돌리지 않게).
 cache={...parseFxPrefs(readStorage(FX_PREFS_KEY)),...change};
 writeStorage(FX_PREFS_KEY,JSON.stringify(cache));applyFx(cache);listeners.forEach(l=>l());
}
export const useFxPrefs=()=>useSyncExternalStore(l=>{listeners.add(l);return()=>{listeners.delete(l);};},getFxPrefs,getFxPrefs);
if(typeof window!=='undefined'){
 window.addEventListener?.('physical-device-cleared',reload);
 window.addEventListener?.('storage',event=>{if(event.key===null||event.key===FX_PREFS_KEY)reload();});
}
