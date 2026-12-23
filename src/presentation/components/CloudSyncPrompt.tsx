import {useState} from 'react';
import {dismissPrompt,keepThisDevice,useSyncPrompt} from '../../application/cloudAutoSync';
import {loadFromAccount} from '../../application/classCloudStore';
import {lostClasses,type BackupContents} from '../../application/classBackupStore';
import {BackupCompare,ImportFailed,RestoreUndo} from './BackupRestore';
import {restoreBackup} from '../../application/importUndoStore';
import {UNDO_SECONDS} from './UndoNotice';
import './ClassSwitcher.css';

const when=(at:string|null)=>at?new Date(at).toLocaleString('ko-KR'):'';

/** 계정 자동 보관이 멈춘 이유를 묻는 한 줄: 다른 기기에서 더 최근에 올렸거나, 이 기기가 비어 있을 때. */
export function CloudSyncPrompt(){
 const prompt=useSyncPrompt();
 const [busy,setBusy]=useState(false),[note,setNote]=useState(''),[importFailed,setImportFailed]=useState(false);
 const [preview,setPreview]=useState<BackupContents|null>(null),lost=preview?lostClasses(preview):[];
 if(!prompt)return <div data-cloud-sync-note>{note&&<p className="class-switcher-note" role="status">{note}</p>}<RestoreUndo place="prompt"/></div>;
 const takeAccount=async()=>{
  // 두 번째 누름: 화면에 보여 준 그 기록을 가져온다. 저장이 막히면 아무것도 바꾸지 않고 물음도 그대로 둔다.
  if(preview){if(restoreBackup(preview,'prompt',UNDO_SECONDS)){setNote('');dismissPrompt();}else setImportFailed(true);setPreview(null);return;}
  setImportFailed(false);setBusy(true);const r=await loadFromAccount();setBusy(false);
  if(r.status==='found'){setPreview(r.parsed);setNote('');}else setNote('지금은 계정에서 가져올 수 없어요. 잠시 뒤 다시 해 보세요.');
 };
 const keep=async()=>{setBusy(true);setNote(await keepThisDevice()?'이 기기의 기록을 계정에 올렸어요.':'지금은 계정에 올릴 수 없어요. 잠시 뒤 다시 해 보세요.');setBusy(false);};
 const conflict=prompt.kind==='conflict';
 return <div className="class-switcher-confirm" role="alert" data-cloud-sync-prompt={prompt.kind}>
  <p>{conflict
   ?`다른 기기에서 ${when(prompt.serverAt)}에 계정에 올린 기록이 이 기기 기록과 달라요. 어느 쪽을 남길까요? 정할 때까지 자동 보관은 멈춰 있어요.`
   :`선생님 계정에 ${when(prompt.serverAt)}에 올린 기록이 있어요. 이 기기로 가져올까요?`}</p>
  {preview&&<><BackupCompare parsed={preview} from="계정 기록"/>
   {lost.length>0&&<p className="class-switcher-warn">계정 기록에 없는 반({lost.map(c=>c.name).join(', ')})은 그 반의 기록과 함께 이 기기에서 지워져요.</p>}
   <p className="class-switcher-note">{conflict?'가져오면 이 기기의 지금 기록은 덮어써요. ':''}가져온 뒤 {UNDO_SECONDS}초 안에는 되돌릴 수 있어요.</p></>}
  {importFailed&&<ImportFailed/>}
  {note&&<p className="class-switcher-note" role="status">{note}</p>}
  <button type="button" className="primary" onClick={()=>{void takeAccount();}} disabled={busy} data-cloud-sync-load>{preview?'네, 가져와요':'☁ 계정 기록 가져오기'}</button>
  {conflict&&<button type="button" onClick={()=>{void keep();}} disabled={busy} data-cloud-sync-keep>이 기기 기록으로 계정 덮어쓰기</button>}
  <button type="button" onClick={()=>{setPreview(null);dismissPrompt();}} disabled={busy} data-cloud-sync-later>나중에</button>
 </div>;
}
