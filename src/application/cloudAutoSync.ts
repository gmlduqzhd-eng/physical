import {useSyncExternalStore} from 'react';
import {readStorage} from './browserStorage';
import {readAccount,saveToAccount} from './classCloudStore';
import {SYNC_KEY,exportBackupText} from './classBackupStore';
import {EMPTY_SYNC,contentKey,decideSync,isEmptyBackup,parseSyncRecord,type SyncRecord} from '../domain/cloudSync';
import {accountCopy,hasNotes,type ClassBackup} from '../domain/classBackup';

/**
 * 계정 자동 보관. 로그인한 선생님이면 기록이 바뀔 때 계정에 조용히 한 벌 올린다.
 * - 기록이 그대로면 서버에 묻지도 않는다(1분마다 이 기기 기록만 비교).
 * - 다른 기기에서 그 뒤에 다른 기록을 올렸으면 올리지 않고 선생님께 묻는다.
 * - 이 기기가 비어 있고 계정에 기록이 있으면 가져올지 묻는다.
 */
export {SYNC_KEY};
export type SyncPrompt={kind:'conflict'|'offer-load';serverAt:string|null};

const listeners=new Set<()=>void>();
let prompt:SyncPrompt|null=null,running=false,checkedServer=false,unavailableAt=0;
const emit=()=>listeners.forEach(l=>l());

export function readSyncRecord():SyncRecord{
 try{const raw=window.localStorage.getItem(SYNC_KEY);return raw?parseSyncRecord(JSON.parse(raw)):EMPTY_SYNC;}catch{return EMPTY_SYNC;}
}
function writeSyncRecord(next:SyncRecord){try{window.localStorage.setItem(SYNC_KEY,JSON.stringify(next));}catch{/* 저장이 막히면 다음에 다시 비교한다 */}emit();}
const hasTeacherLogin=()=>!!(readStorage('physical_supabase_auth','session')||readStorage('physical_supabase_auth'));
const localBackup=():ClassBackup|null=>{try{return JSON.parse(exportBackupText()) as ClassBackup;}catch{return null;}};

export type SyncResult='off'|'signed-out'|'unavailable'|'same'|'uploaded'|'asked'|'skipped';
/** 한 번 맞춰 본다. force면 기록이 그대로여도 서버를 확인한다(앱을 처음 열 때). */
export async function syncOnce(force=false):Promise<SyncResult>{
 const rec=readSyncRecord();
 if(rec.off)return 'off';
 if(!hasTeacherLogin())return 'signed-out';
 const local=localBackup();if(!local)return 'skipped';
 const key=contentKey(local);
 if(!force&&key===rec.key)return 'same';
 const server=await readAccount();
 if(typeof server==='string')return server;
 // 계정을 읽는 사이 기록을 가져오거나 되돌렸으면(또는 새 기록이 생겼으면) 옛 비교로 정하지 않고 다음 차례에 다시 본다.
 const still=localBackup();
 if(!still||contentKey(still)!==key||JSON.stringify(readSyncRecord())!==JSON.stringify(rec))return 'skipped';
 const serverBackup=server.payload&&typeof server.payload==='object'&&Array.isArray((server.payload as ClassBackup).classes)?server.payload as ClassBackup:null;
 // 다른 기기가 한 줄 메모만 지우고 다시 올린 것이면 내용은 그대로라, 그 뒤에 아무도 올리지 않은 것으로 본다.
 const at=serverBackup?.notesRemovedFrom&&serverBackup.notesRemovedFrom===rec.serverAt?rec.serverAt:server.updatedAt;
 const decision=decideSync(rec,{key,empty:isEmptyBackup(local)},{key:serverBackup?contentKey(accountCopy(serverBackup)):null,at});
 // 예전에 계정에 함께 올라간 한 줄 메모가 남아 있으면, 메모를 뺀 같은 기록으로 바꿔 올려 계정에서 지운다.
 if(decision==='same'&&!(serverBackup&&hasNotes(serverBackup)&&!isEmptyBackup(local))){writeSyncRecord({...rec,key,serverAt:server.updatedAt,dismissedAt:null,own:rec.key===key&&rec.serverAt===server.updatedAt?rec.own:undefined});setPrompt(null);return 'same';}
 if(decision==='skip-empty')return 'skipped';
 if(decision==='conflict'||decision==='offer-load'){
  // '나중에'를 고른 그 서버 기록이면 다시 묻지 않는다(자동 보관은 멈춘 채).
  setPrompt(rec.dismissedAt===server.updatedAt?null:{kind:decision,serverAt:server.updatedAt});
  return 'asked';
 }
 const saved=await (decision==='same'?uploadNow(server.updatedAt??undefined):uploadNow());
 return saved.status==='ready'?'uploaded':saved.status==='signed-out'?'signed-out':'unavailable';
}

function setPrompt(next:SyncPrompt|null){if(JSON.stringify(next)!==JSON.stringify(prompt)){prompt=next;emit();}}
/** '나중에': 이 서버 기록으로는 다시 묻지 않는다. */
export function dismissPrompt(){const rec=readSyncRecord();writeSyncRecord({...rec,dismissedAt:prompt?.serverAt??null});setPrompt(null);}
/**
 * 이 기기 기록을 계정에 올리고, 이 기기가 올린 것으로 적어 둔다(다른 기기에서 올린 것을 덮어쓴다).
 * notesRemovedFrom: 계정과 같은 기록에서 메모만 지우러 올릴 때, 지우기 전 기록의 저장 시각. 새로 올린 기록이 아니므로 이 기기 것이라고 적지 않는다(가져오기를 되돌리면 다시 묻게).
 */
export async function uploadNow(notesRemovedFrom?:string){
 const local=localBackup(),saved=await saveToAccount(notesRemovedFrom?{notesRemovedFrom}:{});
 if(local&&saved.status==='ready'){writeSyncRecord({...readSyncRecord(),key:contentKey(local),serverAt:saved.savedAt,dismissedAt:null,own:notesRemovedFrom?undefined:true});setPrompt(null);}
 return saved;
}
export const keepThisDevice=async():Promise<boolean>=>(await uploadNow()).status==='ready';
export function setAutoSync(on:boolean){writeSyncRecord({...readSyncRecord(),off:on?undefined:true});if(on)void syncOnce(true);else setPrompt(null);}

const getPrompt=()=>prompt;
const subscribe=(l:()=>void)=>{listeners.add(l);return()=>{listeners.delete(l);};};
export const useSyncPrompt=()=>useSyncExternalStore(subscribe,getPrompt,()=>null);
export const useAutoSyncOn=()=>useSyncExternalStore(subscribe,()=>!readSyncRecord().off,()=>true);

async function tick(force=false){
 if(running)return;running=true;
 // 서버에 기능이 없거나 연결이 안 되면 10분 동안은 다시 묻지 않는다.
 if(!force&&Date.now()-unavailableAt<600_000){running=false;return;}
 try{const r=await syncOnce(force||!checkedServer);if(r==='unavailable')unavailableAt=Date.now();if(r!=='signed-out'&&r!=='off')checkedServer=true;}catch{/* 다음 차례에 다시 */}finally{running=false;}
}
/** 앱이 뜬 뒤 한 번, 그 뒤 1분마다(화면이 보일 때), 그리고 화면을 떠날 때 맞춘다. */
export function startAutoSync(){
 if(typeof window==='undefined')return;
 // 로그인하지 않았으면 매번 저장소만 보고 끝난다(서버 부품도 받지 않는다). 수업 중에 로그인해도 다음 차례부터 맞춘다.
 const idle=(window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>void}).requestIdleCallback;
 const first=()=>{void tick(true);};
 if(idle)idle(first,{timeout:15_000});else window.setTimeout(first,5_000);
 window.setInterval(()=>{if(document.visibilityState==='visible'&&navigator.onLine!==false)void tick();},60_000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&navigator.onLine!==false)void tick();});
}
