import {useEffect,useRef} from 'react';
import {useLocation} from 'react-router-dom';

/** 화면에 보이는 요소인가(접히거나 숨긴 구역의 제목은 건너뛴다). */
const shown=(el:Element)=>el.getClientRects().length>0;
/** 키보드 위치가 사라졌나: 아무 데도 없거나, 있던 단추가 숨겨지거나 꺼졌을 때. */
const focusLost=()=>{const a=document.activeElement;return !a||a===document.body||a===document.documentElement||!shown(a)||(a as HTMLButtonElement).disabled===true;};
/** 새 화면의 제목. 제목이 없는 화면은 본문(main)으로 간다. */
const pageTitle=()=>[...document.querySelectorAll<HTMLElement>('main h1,h1')].find(h=>shown(h)&&!h.closest('[role=dialog],[aria-hidden=true]'));

function focusQuietly(el:HTMLElement){
 if(!el.hasAttribute('tabindex')){
  el.setAttribute('tabindex','-1');
  // 본문(main)은 '본문으로 건너뛰기'가 쓰므로 그대로 두고, 제목은 떠나면 원래대로 돌린다.
  if(el.tagName!=='MAIN')el.addEventListener('blur',()=>el.removeAttribute('tabindex'),{once:true});
 }
 el.focus({preventScroll:true});
}

/**
 * 키보드 위치 지키기(화면에는 아무것도 그리지 않는다).
 * 1) 앱 안에서 화면을 옮기면 새 화면의 제목으로 위치를 옮긴다. 새 화면이 스스로 위치를 정했으면(입력칸·대화 상자) 그대로 둔다.
 * 2) 키보드로 누른 단추가 잠깐 꺼졌다 켜지면(보내는 중·확인 중) 그 단추로 위치를 되돌린다.
 */
export function FocusKeeper(){
 const {pathname,search,hash}=useLocation(),last=useRef({pathname,search}),pressedOn=useRef<Element|null>(null);
 useEffect(()=>{
  const before=last.current;last.current={pathname,search};
  // 처음 연 화면(과 그 자리에서 이어 준 주소)과 #자리표는 브라우저에 맡긴다.
  if((before.pathname===pathname&&before.search===search)||hash||navigator.userActivation?.hasBeenActive===false)return;
  // 같은 화면에서 ?값만 바뀌면(고르기·탭) 누른 것이 사라졌을 때만 옮긴다.
  // 단추를 눌러도 위치가 생기지 않는 기기(아이폰)에서는 고를 때마다 제목으로 튀지 않게 손대지 않는다.
  const samePage=before.pathname===pathname,from=pressedOn.current;pressedOn.current=null;
  if(samePage&&(!from||shown(from)||!focusLost()))return;
  let placed=false,fallback=0;
  const settle=(mainToo=false)=>{
   if(!focusLost()){placed=true;return;}
   const main=document.querySelector<HTMLElement>('main,[role=main]'),target=pageTitle()??(mainToo?main:null);
   if(target){placed=true;focusQuietly(target);}
   // 제목이 뒤늦게 나오는 화면이 있어 잠깐 기다렸다가, 끝내 없으면 본문으로 간다.
   else if(main&&!fallback)fallback=window.setTimeout(()=>settle(true),700);
  };
  // 나눠 받는 화면은 늦게 그려진다. 옮긴 뒤에도 잠깐 지켜보다 '불러오는 중' 제목이 바뀌면 다시 옮긴다.
  const watch=new MutationObserver(()=>settle());
  const stop=()=>{watch.disconnect();window.clearTimeout(fallback);window.clearTimeout(limit);};
  const limit=window.setTimeout(stop,10000);
  // 새 화면에서 이미 무언가 누르기 시작했으면 더 옮기지 않는다.
  const touched=()=>{if(placed)stop();};
  settle();
  if(!samePage)watch.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('keydown',touched,true);document.addEventListener('pointerdown',touched,true);
  return()=>{stop();document.removeEventListener('keydown',touched,true);document.removeEventListener('pointerdown',touched,true);};
 },[pathname,search,hash]);
 useEffect(()=>{
  let watch:MutationObserver|null=null,button:HTMLButtonElement|null=null;
  const stop=()=>{watch?.disconnect();watch=null;button=null;};
  const pressed=(e:MouseEvent)=>{
   const active=document.activeElement;
   pressedOn.current=active!==document.body&&e.target instanceof Node&&active?.contains(e.target)?active:null;
   const target=e.target instanceof Element?e.target.closest('button'):null;
   stop();if(!target||e.detail!==0)return; // detail 0 = 키보드나 화면 읽기로 누름
   button=target;
   watch=new MutationObserver(()=>{if(!target.isConnected)stop();else if(!target.disabled&&focusLost())target.focus({preventScroll:true});});
   watch.observe(target,{attributes:true,attributeFilter:['disabled']});
  };
  const moved=(e:FocusEvent)=>{if(e.target!==button)stop();};
  document.addEventListener('click',pressed,true);document.addEventListener('focusin',moved);document.addEventListener('pointerdown',stop,true);
  return()=>{stop();document.removeEventListener('click',pressed,true);document.removeEventListener('focusin',moved);document.removeEventListener('pointerdown',stop,true);};
 },[]);
 return null;
}
