import {useEffect,useState} from 'react';

/** 일정 간격으로 지금 시각을 다시 읽는다('지금 N분째' 표시용). */
export function useNow(everyMs:number){
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const t=window.setInterval(()=>setNow(Date.now()),everyMs);return ()=>window.clearInterval(t);},[everyMs]);
 return now;
}
