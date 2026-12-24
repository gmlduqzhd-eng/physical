import {useCallback,useEffect,useRef,useState} from 'react';

/** 두 시계가 이만큼 넘게 벌어지면 기기가 잠들었던 것으로 본다(ms). */
const SLEEP_GAP_MS=1000;
interface Mark {tick:number;wall:number}
const mark=():Mark=>({tick:performance.now(),wall:Date.now()});
/** 휴대폰과 맥은 기기가 잠든 동안 performance.now()가 멈춘다. 그때는 벽시계로 지난 시간을 센다. */
const since=(from:Mark)=>{const now=mark(),tick=now.tick-from.tick,wall=now.wall-from.wall;return wall-tick>SLEEP_GAP_MS?wall:tick;};

/**
 * 달리는 동안 실제로 흐른 시간을 잰다. 다른 탭이나 화면을 보고 오거나 기기가 잠들었다 깨도 그 시간까지 센다.
 * 멈추면 그때까지의 시간을 쌓아 두고, 다시 달리면 이어서 센다.
 * initialMs: 새로고침 뒤 이어서 할 때 처음부터 쌓여 있던 시간(기본 0).
 */
export function useRunningClock(running:boolean,initialMs=0){
 const [ms,setMs]=useState(initialMs),base=useRef(initialMs),start=useRef<Mark|null>(null);
 const read=useCallback(()=>base.current+(start.current===null?0:since(start.current)),[]);
 useEffect(()=>{
  if(!running)return;
  start.current=mark();
  const tick=()=>setMs(read());
  const timer=setInterval(tick,100);document.addEventListener('visibilitychange',tick);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);base.current=read();start.current=null;setMs(base.current);};
 },[running,read]);
 const reset=useCallback(()=>{base.current=0;if(start.current!==null)start.current=mark();setMs(0);},[]);
 return {ms,read,reset};
}
