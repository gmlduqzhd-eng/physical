import {useCallback,useEffect,useRef,useState} from 'react';

/** 가려진 사이 두 시계가 이만큼 넘게 벌어지면 기기가 잠들었던 것으로 본다(ms). */
const SLEEP_GAP_MS=1000;
interface Mark {tick:number;wall:number}
/** 화면이 가려져 있으면 그때의 두 시각, 보이면 null. */
const hiddenMark=():Mark|null=>document.visibilityState==='hidden'?{tick:performance.now(),wall:Date.now()}:null;
/**
 * 휴대폰과 맥은 기기가 잠든 동안 performance.now()가 멈춘다. 잠들기 전에는 화면이 먼저 가려지므로 그사이만 벽시계로 채운다.
 * 보이는 동안 벽시계가 뛰는 것은 기기 시각을 고친 것이라 세지 않는다.
 */
const asleep=(from:Mark|null)=>{if(!from)return 0;const gap=Date.now()-from.wall-(performance.now()-from.tick);return gap>SLEEP_GAP_MS?gap:0;};

/**
 * 달리는 동안 실제로 흐른 시간을 잰다. 다른 탭이나 화면을 보고 오거나 기기가 잠들었다 깨도 그 시간까지 센다.
 * 멈추면 그때까지의 시간을 쌓아 두고, 다시 달리면 이어서 센다.
 * initialMs: 새로고침 뒤 이어서 할 때 처음부터 쌓여 있던 시간(기본 0).
 */
export function useRunningClock(running:boolean,initialMs=0){
 const [ms,setMs]=useState(initialMs),base=useRef(initialMs),start=useRef<number|null>(null),hidden=useRef<Mark|null>(null);
 const read=useCallback(()=>base.current+(start.current===null?0:performance.now()-start.current+asleep(hidden.current)),[]);
 useEffect(()=>{
  if(!running)return;
  start.current=performance.now();hidden.current=hiddenMark();
  const tick=()=>setMs(read());
  const seen=()=>{base.current+=asleep(hidden.current);hidden.current=hiddenMark();tick();};
  const timer=setInterval(tick,100);document.addEventListener('visibilitychange',seen);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',seen);base.current=read();start.current=null;hidden.current=null;setMs(base.current);};
 },[running,read]);
 const reset=useCallback(()=>{base.current=0;if(start.current!==null){start.current=performance.now();hidden.current=hiddenMark();}setMs(0);},[]);
 return {ms,read,reset};
}
