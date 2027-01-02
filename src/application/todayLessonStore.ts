import {useSyncExternalStore} from 'react';
import {isStaleRun,parseRun,recordsSince,type TodayRun} from '../domain/todayLesson';

/**
 * '오늘 수업' 진행 상태를 이 탭의 sessionStorage에 둔다. 새로고침해도 이어진다.
 * 탭을 닫거나 브라우저가 꺼져도 잃지 않게 하던 수업을 이 기기(localStorage)에 한 벌 더 둔다. 그 한 벌은 저절로 이어지지 않고
 * '오늘 수업' 화면이 이어 할지 묻는 데에만 쓴다(closedTodayRun). 다음 반이 앞 반 수업을 모르고 이어받지 않게 하려는 것이다.
 * 화면 여러 곳(오늘 수업 화면, 게임 위 단계 막대)이 같은 값을 보도록 작은 구독 저장소로 감싼다.
 */
const KEY='physical_today_run_v1',COPY_KEY='physical_today_run_copy_v1';
const listeners=new Set<()=>void>();
let cache:TodayRun|null|undefined;

function read():TodayRun|null{
 try{const raw=sessionStorage.getItem(KEY);return raw?parseRun(JSON.parse(raw)):null;}catch{return null;}
}
export function loadTodayRun():TodayRun|null{if(cache===undefined)cache=read();return cache;}
function readCopy():TodayRun|null{
 try{const raw=localStorage.getItem(COPY_KEY);return raw?parseRun(JSON.parse(raw)):null;}catch{return null;}
}
/** 하던 수업이면 한 벌을 새로 적고, 마쳤거나 치웠으면 그 수업의 한 벌만 지운다(다른 탭에서 하는 수업의 것은 그대로 둔다). */
function keepCopy(run:TodayRun|null,before:TodayRun|null){
 try{
  if(run&&run.finishedAt===undefined){localStorage.setItem(COPY_KEY,JSON.stringify(run));return;}
  const ended=run??before,copy=readCopy();
  if(!copy||!ended||recordsSince(copy)===recordsSince(ended))localStorage.removeItem(COPY_KEY);
 }catch{/* 한 벌을 두지 못해도 이 탭의 수업은 그대로다 */}
}
/** 탭이 닫혀 이 탭에는 없지만 오늘 하던 수업. 이 탭에 수업이 있으면(마친 수업도) 없는 것으로 본다. */
export function closedTodayRun(now=Date.now()):TodayRun|null{
 if(loadTodayRun())return null;
 const copy=readCopy();
 return copy&&copy.finishedAt===undefined&&!isStaleRun(copy,now)?copy:null;
}
/** dropped: 이 탭에 들이지 않고 치우는 수업(닫힌 수업을 묻는 화면에서 새 수업을 골랐을 때). 그 수업의 한 벌만 지우게 알려 준다. */
export function saveTodayRun(run:TodayRun|null,dropped:TodayRun|null=null){
 const before=loadTodayRun()??dropped;
 cache=run;
 try{if(run)sessionStorage.setItem(KEY,JSON.stringify(run));else sessionStorage.removeItem(KEY);}catch{/* 저장이 막혀도 화면 안에서는 이어진다 */}
 keepCopy(run,before);
 listeners.forEach(l=>l());
}
const subscribe=(l:()=>void)=>{listeners.add(l);return ()=>{listeners.delete(l);};};
/** 오늘 시작한 수업만(게임 위 단계 막대 등). 다른 날 남은 수업은 '오늘 수업' 화면에서 이어 할지 묻는다. */
const loadFreshRun=()=>{const run=loadTodayRun();return run&&!isStaleRun(run,Date.now())?run:null;};
export const useTodayRun=()=>useSyncExternalStore(subscribe,loadFreshRun,()=>null);
/** 날짜와 상관없이 남아 있는 수업('오늘 수업' 화면이 어제 수업을 알아보는 데 쓴다). */
export const useStoredTodayRun=()=>useSyncExternalStore(subscribe,loadTodayRun,()=>null);
// '기기 정보 지우기'를 누르면 화면이 들고 있던 수업도 잊는다(다음에 저장하며 되살아나지 않게).
if(typeof window!=='undefined')window.addEventListener?.('physical-device-cleared',()=>{cache=undefined;listeners.forEach(l=>l());});
