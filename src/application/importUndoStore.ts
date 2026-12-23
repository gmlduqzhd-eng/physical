import {importBackup,undoImport,type BackupContents,type ImportUndo} from './classBackupStore';

/**
 * 방금 가져온 기록(되돌리기용)과 되돌린 결과. 가져오면 반이 바뀌어 화면이 새로 그려지므로 컴포넌트 밖에 둔다.
 * 이 탭의 메모리에만 있다: 저장소에도 서버에도 옛 기록을 따로 남기지 않는다.
 * place: 가져오기를 누른 자리(반 고르기 칸·계정 알림)에서만 보인다.
 */
export type ImportPlace='switcher'|'prompt';
export interface LastImport {place:ImportPlace;undo:ImportUndo;at:number;/** 바로 되돌리지 못해 선생님께 묻는 중 */ask?:'changed'|'storage'}
let last:LastImport|null=null,done:{place:ImportPlace;at:number}|null=null;
const listeners=new Set<()=>void>();
const set=(next:LastImport|null)=>{last=next;listeners.forEach(l=>l());};
export const subscribeImport=(l:()=>void)=>{listeners.add(l);return()=>{listeners.delete(l);};};
export const lastImport=()=>last;
export const importUndone=(place:ImportPlace)=>done?.place===place&&Date.now()-done.at<10_000;
export const dismissImport=(it:LastImport)=>{if(last===it)set(null);};
/** 가져오고, 잘됐으면 seconds초 동안 되돌리기 알림을 띄운다. */
export function restoreBackup(parsed:BackupContents,place:ImportPlace,seconds:number):boolean{
 const undo=importBackup(parsed);if(!undo)return false;
 done=null;set({place,undo,at:Date.now()});
 // 다른 화면으로 나가 있어도 시간이 지나면 들고 있던 옛 기록을 놓는다.
 window.setTimeout(()=>{if(last?.undo===undo&&!last.ask)set(null);},seconds*1000);
 return true;
}
export function takeBackImport(force:boolean){
 if(!last)return;
 const r=undoImport(last.undo,force);
 if(r==='ok'){done={place:last.place,at:Date.now()};set(null);}else set({...last,ask:r});
}
