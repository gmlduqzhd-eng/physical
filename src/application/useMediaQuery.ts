import {useCallback,useSyncExternalStore} from 'react';

const query=(text:string)=>typeof window==='undefined'?undefined:window.matchMedia?.(text);
/** CSS의 @media와 같은 조건이 지금 맞는지. 화면을 돌리거나 창 크기를 바꾸면 다시 그린다. */
export function useMediaQuery(text:string):boolean{
 const subscribe=useCallback((notify:()=>void)=>{const m=query(text);m?.addEventListener?.('change',notify);return()=>m?.removeEventListener?.('change',notify);},[text]);
 return useSyncExternalStore(subscribe,()=>!!query(text)?.matches,()=>false);
}
