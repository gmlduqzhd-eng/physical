import {useEffect,useRef,useState} from 'react';

/**
 * key가 바뀌면 count박을 친다. 소리는 소리 시계에 한꺼번에 걸어 두어 화면이 바빠도 박이 흔들리지 않는다.
 * 멈추면 남은 소리를 거두고, 이어 하면 이 마디를 처음부터 다시 친다. 지금 몇 번째 박인지(치지 않을 때 -1) 돌려준다.
 */
export function useBeats(key:string|null,{count,ms,sound,onEnd,paused}:{count:number;ms:number;sound:(beat:number,delayMs:number)=>(()=>void)|null;onEnd:()=>void;paused:boolean}):number{
 const [beat,setBeat]=useState(-1),latest=useRef({sound,onEnd});
 useEffect(()=>{latest.current={sound,onEnd};});
 useEffect(()=>{
  if(key===null||paused)return;
  const at=Array.from({length:count},(_,i)=>i*ms),sounds=at.map((t,i)=>latest.current.sound(i,t)),timers=at.map((t,i)=>window.setTimeout(()=>setBeat(i),t));
  const end=window.setTimeout(()=>{setBeat(-1);latest.current.onEnd();},count*ms);
  return()=>{sounds.forEach(stop=>stop?.());timers.forEach(t=>window.clearTimeout(t));window.clearTimeout(end);setBeat(-1);};
 },[key,paused,count,ms]);
 return beat;
}
