import {useLayoutEffect,type RefObject} from 'react';

/** 아무리 넘쳐도 이보다 작게 줄이지 않는다(교실 뒤에서 읽혀야 한다). 그래도 넘치면 칸 안에서 스크롤한다. */
const SMALLEST=.55,STEP=.05;
/** 휴대폰을 가로로 눕힌 낮은 화면에서는 원래 글자가 작아, 더 줄이면 읽을 수 없다. */
const SHORT_SCREEN=500,SMALLEST_SHORT=.8;
/**
 * 큰 신호 칸의 내용이 넘치면 칸에 다 들어갈 때까지 글씨·그림을 함께 줄인다(--pc-fit → zoom).
 * 놀이마다 규칙·그림·힌트 줄 수가 달라 글자 크기만으로는 노트북 화면(1366×650 등)에서 아래가 잘렸다.
 * content가 바뀔 때, 칸 크기나 화면 설정(TV 모드·글씨 크게)이 바뀔 때만 다시 잰다.
 */
export function useFitSignal(root:RefObject<HTMLElement|null>,content:string){
 useLayoutEffect(()=>{
  const box=root.current?.querySelector<HTMLElement>('.pc-signal');
  if(!box)return;
  const fit=()=>{
   box.style.removeProperty('--pc-fit');
   const smallest=window.innerHeight<SHORT_SCREEN?SMALLEST_SHORT:SMALLEST;
   for(let scale=1-STEP;box.scrollHeight>box.clientHeight+1&&scale>=smallest-.001;scale-=STEP)box.style.setProperty('--pc-fit',scale.toFixed(2));
  };
  fit();
  if(typeof ResizeObserver==='undefined')return;
  let size=`${box.clientWidth}x${box.clientHeight}`;
  const resized=new ResizeObserver(()=>{const now=`${box.clientWidth}x${box.clientHeight}`;if(now!==size){size=now;fit();}});
  const changed=new MutationObserver(fit);
  resized.observe(box);changed.observe(document.documentElement,{attributes:true,attributeFilter:['data-tv-mode','data-text-scale']});
  return()=>{resized.disconnect();changed.disconnect();};
 },[root,content]);
}
