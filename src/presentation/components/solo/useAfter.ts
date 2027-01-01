import {useEffect,useRef} from 'react';

/** key가 바뀌면 ms 뒤에 fn을 한 번 부른다. 멈춘(paused) 동안은 시간이 가지 않는다. key가 null이면 아무것도 하지 않는다. */
export function useAfter(key:string|null,ms:number,fn:()=>void,paused:boolean){
 const state=useRef<{key:string|null;left:number}>({key:null,left:0}),latest=useRef({fn,ms});
 useEffect(()=>{latest.current={fn,ms};});
 useEffect(()=>{
  if(key===null){state.current={key:null,left:0};return;}
  if(state.current.key!==key)state.current={key,left:latest.current.ms};
  if(paused||state.current.left<0)return;
  const from=performance.now(),timer=window.setTimeout(()=>{state.current.left=-1;latest.current.fn();},state.current.left);
  return()=>{window.clearTimeout(timer);if(state.current.left>=0)state.current.left=Math.max(0,state.current.left-(performance.now()-from));};
 },[key,paused]);
}
/** 이 말을 소리로 다 읽는 데 넉넉히 걸리는 시간(ms). */
export const sayMs=(text:string,min=1600)=>Math.max(min,700+text.length*155);
