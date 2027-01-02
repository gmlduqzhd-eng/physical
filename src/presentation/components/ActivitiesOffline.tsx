import {useEffect,useState} from 'react';
import {prepareActivities} from '../../application/offlineReady';

/** 오늘 수업의 한 줄: 활동 화면을 모두 받아 둔 뒤에만 보인다. 받는 중이거나 못 받았으면 아무것도 보이지 않는다. */
export function ActivitiesOffline(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  let alive=true;
  const timer=window.setTimeout(()=>void prepareActivities().then(ok=>{if(alive)setReady(ok);}),2500);
  return()=>{alive=false;window.clearTimeout(timer);};
 },[]);
 return <p className="today-offline" role="status" data-activities-offline={ready?'ready':'wait'}>{ready&&'📶 와이파이가 끊겨도 활동을 시작할 수 있어요'}</p>;
}
