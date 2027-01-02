import {useEffect,useState} from 'react';
import {activityRoomPaused} from '../domain/fourthGameRules';
import {openServer} from './serverLink';
import type {supabase as Supabase} from '../data/supabase';
/** held: 선생님이 '모두 멈춤'을 눌렀다. event: 보스 레이드·타임어택처럼 참여 화면에서 함께 하는 이벤트가 열렸다. gone: 방이 없어졌거나 이 기기의 참여가 끝났다. */
export type ActivityRoomStatus='checking'|'playing'|'waiting'|'paused'|'finished'|'unavailable'|'held'|'event'|'gone';
/** 원터치 휘슬: 방 상태는 그대로 두고 공지 칸에 이 글자만 넣는다(모둠 폰 화면과 같은 약속). */
export const WHISTLE='WHISTLE';
const ROOM_EVENTS=['boss_raid','time_attack','defense','zombie','mafia'];
const activityStatus=(status:unknown):ActivityRoomStatus=>typeof status!=='string'?'unavailable':['playing','waiting','paused','finished'].includes(status)?status as ActivityRoomStatus:status==='tsunami'?'held':ROOM_EVENTS.includes(status)?'event':'unavailable';
const MESSAGES:Partial<Record<ActivityRoomStatus,string>>={paused:'선생님이 수업을 잠시 멈췄어요.',finished:'오늘 수업이 끝났어요.',waiting:'선생님의 수업 시작을 기다려요.',checking:'수업 연결을 확인하고 있어요.',held:'모두 멈춤! 선생님을 바라봐요.',event:'선생님이 특별 이벤트를 열었어요.',gone:'이 수업방에 더는 들어와 있지 않아요.'};

// Realtime delivers teacher pause/finish at once; the poll is only a backstop.
export const ACTIVITY_STATUS_POLL_MS=5000;
// While realtime is connected the teacher's pause arrives at once, so the backstop read can wait longer.
export const ACTIVITY_STATUS_POLL_LIVE_MS=15000;
// A gym Wi-Fi blip must not stop children mid-activity. While the last confirmed state
// was "playing", keep going for this many missed checks (about 30 seconds). The server
// still rejects submissions that are not allowed, and results wait in the sync queue.
export const ACTIVITY_STATUS_GRACE_CHECKS=6;

type RoomState={room:string|null;status:ActivityRoomStatus;announcement?:string|null};
/** 연결 파일을 못 받았을 때 다시 받아 보는 간격. */
const LINK_RETRY_MS=5000;

/** 방의 상태를 지켜보기 시작한다. 돌려준 함수를 부르면 멈춘다. */
function watchRoom(supabase:typeof Supabase,roomId:string,setState:(next:RoomState)=>void){
  let alive=true,pending=false,again=false,revision=0,misses=0,confirmed:ActivityRoomStatus|null=null;let controller:AbortController|null=null;
  const missed=()=>{misses++;if(alive&&(confirmed!=='playing'||misses>=ACTIVITY_STATUS_GRACE_CHECKS))setState({room:roomId,status:'unavailable'});};
  const refresh=async()=>{
   if(!alive)return;
   // 확인하는 사이에 온 알림(휘슬·일시정지)은 놓치지 않고 바로 한 번 더 확인한다.
   if(pending){again=true;return;}
   pending=true;const current=++revision;controller=new AbortController();
   const timeout=setTimeout(()=>controller?.abort(),5000);
   try{const {data,error}=await supabase.from('game_rooms').select('status,announcement').eq('id',roomId).abortSignal(controller.signal).maybeSingle();
    if(!alive||current!==revision)return;
    if(error){missed();return;}
    // No row means the room is gone or this device may not read it: that is not a network blip.
    const status=data?activityStatus(data.status):'gone';
    misses=0;confirmed=status==='unavailable'||status==='gone'?null:status;setState({room:roomId,status,announcement:typeof data?.announcement==='string'?data.announcement:null});
   }catch{if(alive&&current===revision)missed();}finally{clearTimeout(timeout);pending=false;if(again){again=false;void refresh();}}
  };
  const offline=()=>{revision++;controller?.abort();missed();};
  const visibility=()=>{if(!document.hidden)void refresh();};
  let live=false,timer:ReturnType<typeof setTimeout>|null=null;
  const schedule=()=>{if(!alive)return;timer=setTimeout(()=>{if(!navigator.onLine)offline();else void refresh();schedule();},live?ACTIVITY_STATUS_POLL_LIVE_MS:ACTIVITY_STATUS_POLL_MS);};
  void refresh();schedule();
  const channel=supabase.channel(`activity-status-${roomId}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'game_rooms',filter:`id=eq.${roomId}`},()=>void refresh()).subscribe(status=>{
   // A dropped channel goes back to the 5-second check at once.
   const next=status==='SUBSCRIBED';if(next===live)return;live=next;if(timer!==null)clearTimeout(timer);schedule();if(!live)void refresh();
  });
  window.addEventListener('offline',offline);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',visibility);
  return()=>{alive=false;controller?.abort();if(timer!==null)clearTimeout(timer);void supabase.removeChannel(channel);window.removeEventListener('offline',offline);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',visibility);};
}

export function useClassroomActivityStatus(roomId:string|null){
 const [state,setState]=useState<RoomState>({room:roomId,status:roomId?'checking':'playing'});
 useEffect(()=>{
  if(!roomId)return;
  let alive=true,stop:(()=>void)|null=null,timer:ReturnType<typeof setTimeout>|null=null;
  const link=()=>{void openServer().then(({supabase})=>{if(alive)stop=watchRoom(supabase,roomId,setState);})
   .catch(()=>{if(!alive)return;setState({room:roomId,status:'unavailable'});timer=setTimeout(link,LINK_RETRY_MS);});};
  link();
  return()=>{alive=false;if(timer!==null)clearTimeout(timer);stop?.();};
 },[roomId]);
 const status=!roomId?'playing':state.room===roomId?state.status:'checking';
 const announcement=state.room===roomId?state.announcement:undefined,whistle=status==='playing'&&announcement===WHISTLE;
 return {status,paused:activityRoomPaused(status)||whistle,message:whistle?'휘슬! 선생님을 바라봐요.':MESSAGES[status]??'연결 확인 중에는 활동을 멈춰요.',
  /** 선생님이 보낸 짧은 공지(휘슬은 뺀다). 공지가 없으면 null, 아직 모르면 undefined. */ notice:announcement===WHISTLE?null:announcement};
}
