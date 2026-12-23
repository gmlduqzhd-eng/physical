import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {backupSummary,compareBackups,type CompareRow} from '../../domain/classBackup';
import {currentContents,type BackupContents} from '../../application/classBackupStore';
import {dismissImport,importUndone,lastImport,subscribeImport,takeBackImport,type ImportPlace} from '../../application/importUndoStore';
import {UNDO_SECONDS,UndoNotice} from './UndoNotice';
import './ClassSwitcher.css';
import './SaveFailed.css';

/** 저장이 막혀 가져오지 못했다는 알림. 지금 기록은 바뀌지 않았다는 것까지 알린다. */
export const ImportFailed=()=><div className="save-failed" role="alert" data-save-failed data-import-failed><p>⚠ 이 기기에 저장하지 못해서 가져오지 않았어요(저장 공간이 꽉 찼거나 막혀 있어요). 지금 기록은 그대로예요. 브라우저의 저장 공간을 비운 뒤 다시 가져와 주세요.</p></div>;

/** 가져오기 전에 지금 이 기기의 기록과 가져올 기록을 나란히 보여 준다. */
export function BackupCompare({parsed,from}:{parsed:BackupContents;from:string}){
 const [rows,setRows]=useState<CompareRow[]|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;setRows(null);setFailed(false);
  void currentContents(!!parsed.extras).catch(()=>null).then(now=>{if(!live)return;if(now)setRows(compareBackups(now,parsed));else setFailed(true);});
  return()=>{live=false;};},[parsed]);
 if(!rows)return <p className="class-switcher-note" role="status">{from} · {backupSummary(parsed)}{!failed&&' · 지금 기록과 견주어 보는 중이에요…'}</p>;
 return <table className="backup-compare" data-restore-compare><thead><tr><th scope="col">기록</th><th scope="col">지금</th><th scope="col">→ {from}</th></tr></thead>
  <tbody>{rows.map((r,i)=><tr key={i} data-lost={r.lost||undefined}><th scope="row">{r.name}</th><td>{r.now}</td><td>{r.next}</td></tr>)}</tbody></table>;
}

export function RestoreUndo({place}:{place:ImportPlace}){
 const now=useSyncExternalStore(subscribeImport,lastImport,()=>null),box=useRef<HTMLDivElement>(null);
 // 가져온 기록으로 화면이 새로 그려지면(원정 지도는 반이 바뀌면 통째로) 알림이 화면 밖으로 밀려난다. 되돌릴 수 있는 동안 놓치지 않게 보이는 곳으로 옮긴다.
 const at=now?.place===place?now.at:0;
 useEffect(()=>{if(at&&Date.now()-at<2000)box.current?.scrollIntoView({block:'center'});},[at]);
 if(!now)return importUndone(place)?<p className="class-switcher-note" role="status" data-undo-done>가져오기를 되돌렸어요. 가져오기 전 기록 그대로예요.</p>:null;
 if(now.place!==place)return null;
 if(now.ask)return <div className="class-switcher-confirm" role="alert" data-restore-undo-ask={now.ask}>
  <p>{now.ask==='changed'?'가져온 뒤에 새로 남긴 기록이 있어요. 지금 되돌리면 그 기록도 함께 사라져요. 그래도 되돌릴까요?':'이 기기에 저장하지 못해 되돌리지 못했어요. 가져온 기록은 그대로예요. 브라우저의 저장 공간을 비운 뒤 다시 눌러 주세요.'}</p>
  <button type="button" onClick={()=>dismissImport(now)}>그대로 두기</button><button type="button" className="primary" onClick={()=>takeBackImport(now.ask==='changed')} data-restore-undo-yes>{now.ask==='changed'?'그래도 되돌리기':'다시 되돌리기'}</button></div>;
 return <div ref={box}><UndoNotice key={now.at} message={`기록을 가져왔어요. 잘못 가져왔으면 ${UNDO_SECONDS}초 안에 되돌릴 수 있어요.`} onUndo={()=>takeBackImport(false)} onClose={()=>dismissImport(now)}/></div>;
}
