import {useEffect,useState} from 'react';
import {STEP_CONFIRM,createStepKeys,holdStepKeys,type StepButton} from '../../application/stepKeys';
import {isRemotePanelOpen} from './fun/remotePanelState';
import './StepKeys.css';

const shown=(el:Element)=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
/** 떠 있는 창. 화면에 없는(숨긴) 창은 세지 않는다. 확인 창이 먼저, 그다음 초점이 있는 창, 그다음 나중에 그린 창. */
function topDialog():Element|null{
 const open=[...document.querySelectorAll('[aria-modal="true"],[role="alertdialog"],dialog[open]')].filter(shown),ask=open.filter(d=>d.getAttribute('role')==='alertdialog');
 const focused=document.activeElement?.closest('[role="dialog"],dialog[open]');
 return ask[ask.length-1]??(focused&&shown(focused)?focused:null)??open[open.length-1]??null;
}
/** 맨 위에 붙어 있는 막대. 화면을 내려 단추가 이 밑으로 들어간 것은 가려진 것이 아니라 지나간 것이다. */
const TOP_BARS='.today-bar,.game-utilities-bar';
function placeOf(el:HTMLElement):StepButton['place']{
 if((el as HTMLButtonElement).disabled||el.getAttribute('aria-disabled')==='true')return 'off';
 const r=el.getBoundingClientRect(),x=Math.max(r.left,0),y=Math.max(r.top,0),w=Math.min(r.right,window.innerWidth)-x,h=Math.min(r.bottom,window.innerHeight)-y;
 if(w<r.width/2||h<r.height/2)return 'away';
 const hit=document.elementFromPoint(x+w/2,y+h/2);
 return hit&&el.contains(hit)?'seen':hit?.closest(TOP_BARS)&&!el.closest(TOP_BARS)?'away':'covered';
}
function findButtons(){
 const dialog=topDialog();
 const list=[...document.querySelectorAll<HTMLElement>('[data-step-next]')].filter(el=>shown(el)&&!el.closest('[inert],[aria-hidden="true"]'))
  .map(el=>({el,label:el.textContent??'',confirm:el.dataset.stepNext===STEP_CONFIRM,place:placeOf(el),inDialog:!!dialog?.contains(el),bar:!!el.closest('.today-bar')}));
 return {list,dialogOpen:!!dialog};
}
/** 화면을 덮은 칸 안에서 아래로 밀려난 단추: 초점이 그 칸 밖에 있으면 키로는 그 칸이 내려가지 않아 아무 일도 없어 보인다. 대신 내려 준다. */
function reveal(el:HTMLElement):boolean{
 for(let box=el.parentElement;box&&box!==document.body;box=box.parentElement){
  if(box.scrollHeight<=box.clientHeight||!/auto|scroll/.test(getComputedStyle(box).overflowY))continue;
  if(box.contains(document.activeElement))return false;
  const before=box.scrollTop;el.scrollIntoView({block:'center',behavior:'instant'});
  return box.scrollTop!==before;
 }
 return false;
}
/** 휴대폰 리모컨 창과 선생님이 수업방을 멈춘 덮개: 닫히고 나서 진행한다. 놀이의 일시정지 덮개에는 '다시 시작'이 있어 그 단추를 누른다. 다만 확인 창에서 고르라고 멈춘 동안에는 받지 않는다(하던 판을 기록 없이 넘기지 않게, 눈으로 보고 고른다). */
const blocked=()=>isRemotePanelOpen()||[...document.querySelectorAll('.activity-classroom-pause,.fun-paused[data-confirming]')].some(shown);

/**
 * 앱에 하나만 둔다. 어느 수업 화면에서나 스페이스나 발표용 리모컨(PageDown) 한 번이면 [data-step-next] 단추를 대신 눌러 준다.
 * 화면에는 하는 도중에 넘기려 할 때 '한 번 더 누르면 넘어가요'만 잠깐 보인다. 판단은 application/stepKeys.ts에 있다.
 */
export function StepKeys(){
 const [asking,setAsking]=useState(false);
 useEffect(()=>{
  let timer=0;
  const keys=createStepKeys<HTMLElement>({blocked,buttons:findButtons,press:el=>el.click(),reveal,now:()=>performance.now(),
   ask:on=>{window.clearInterval(timer);if(on)timer=window.setInterval(()=>keys.settle(),200);setAsking(on);}});
  const last=(e:KeyboardEvent)=>keys.last(e);
  // 대표 게임의 처리기는 나중에 걸린다. 누를 때마다 맨 뒤로 다시 걸어, 게임이 쓴 키인지 알고 나서 듣는다.
  const first=(e:KeyboardEvent)=>{keys.first(e);window.removeEventListener('keydown',last);window.addEventListener('keydown',last);};
  // 초점이 있는 단추를 스페이스로 바로 누른 것(detail 0)도 넘어간 것으로 세어, 튄 누름이 다음 화면을 또 넘기지 않게 한다.
  const clicked=(e:MouseEvent)=>{if(e.isTrusted&&e.detail===0&&e.target instanceof Element&&e.target.closest('[data-step-next]'))holdStepKeys();};
  window.addEventListener('keydown',first,true);document.addEventListener('click',clicked,true);
  return()=>{window.clearInterval(timer);window.removeEventListener('keydown',first,true);window.removeEventListener('keydown',last);document.removeEventListener('click',clicked,true);};
 },[]);
 return <div className="step-keys-hint" role="status" aria-live="assertive">{asking&&<b>한 번 더 누르면 넘어가요</b>}</div>;
}
