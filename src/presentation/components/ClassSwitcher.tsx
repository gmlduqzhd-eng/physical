import {useEffect,useRef,useState} from 'react';
import {MAX_CLASS_NAME,DEFAULT_CLASS_ID,canAddClass,cleanClassName,currentClass} from '../../domain/classRoster';
import {keptRecords} from '../../domain/classBackup';
import {chooseClass,createClass,deleteClass,renameClassTo,restoreClass,retryRoster,rosterSaveFailed,useClassRoster,type DeletedClass} from '../../application/classRosterStore';
import {UNDO_SECONDS,UndoNotice} from './UndoNotice';
import {BackupCompare,ImportFailed,RestoreUndo} from './BackupRestore';
import {restoreBackup} from '../../application/importUndoStore';
import {SaveFailedNote} from './SaveFailed';
import {downloadBackup,lostClasses,readBackupFile,type BackupContents} from '../../application/classBackupStore';
import {cloudState,loadFromAccount,type CloudState} from '../../application/classCloudStore';
import {setAutoSync,uploadNow,useAutoSyncOn} from '../../application/cloudAutoSync';
import {SCREEN} from '../../domain/glossary';
import './ClassSwitcher.css';

/** 계정에서 가져온 기록처럼 덤(메모·즐겨찾기 등)이 없는 것. */
const NO_EXTRAS={classes:new Map(),device:{}};

/**
 * 방금 지운 반(되돌리기용)과 되돌린 결과. 반을 지우면 지금 반이 바뀌어 화면(원정 지도 등)이 새로 그려지므로
 * 컴포넌트 상태가 아니라 여기에 둔다. 되돌리기는 지운 때부터 UNDO_SECONDS 동안만 보인다.
 */
let lastDeleted:{token:DeletedClass;name:string;at:number}|null=null;
let lastUndoNote:{text:string;at:number}|null=null;
const undoLeft=()=>lastDeleted?UNDO_SECONDS-Math.floor((Date.now()-lastDeleted.at)/1000):0;
const freshNote=()=>lastUndoNote&&Date.now()-lastUndoNote.at<10000?lastUndoNote.text:'';

/**
 * 반 고르기 + 반 관리(추가·이름 바꾸기·지우기) + 기록 파일 보관·가져오기.
 * 기록(👍/👎, 원정 지도)은 고른 반에 쌓인다. 반 이름만 이 기기에 저장하고 학생 정보는 없다.
 * 파일에는 선생님 메모·즐겨찾기 같은 이 기기 기록까지 모두 담고, 계정에는 반 기록만 올린다. 두 가지를 화면에 적어 둔다.
 */
export function ClassSwitcher({manage=true}:{manage?:boolean}){
 const roster=useClassRoster(),now=currentClass(roster);
 const [open,setOpen]=useState(false),[name,setName]=useState(''),[rename,setRename]=useState(''),[confirmDelete,setConfirmDelete]=useState(false);
 // 반을 지운 직후 잠깐 되돌릴 수 있게 지운 반과 기록을 들고 있는다.
 const [deleted,setDeleted]=useState(()=>undoLeft()>0?lastDeleted:null),[undoNote,setUndoNote]=useState(freshNote);
 const closeUndo=()=>{lastDeleted=null;setDeleted(null);};
 const [pending,setPending]=useState<BackupContents|null>(null),[note,setNote]=useState(''),[importFailed,setImportFailed]=useState(false);
 const file=useRef<HTMLInputElement>(null);
 // 선생님 계정 보관: 관리 칸을 열 때 로그인 여부를 한 번 확인한다(로그인하지 않았으면 이 줄은 보이지 않는다).
 const [cloud,setCloud]=useState<CloudState|null>(null),[busy,setBusy]=useState(false),autoOn=useAutoSyncOn();
 useEffect(()=>{if(!open||!manage)return;let live=true;void cloudState().then(s=>{if(live)setCloud(s);});return()=>{live=false;};},[open,manage]);
 const upload=async()=>{setBusy(true);const r=await uploadNow();setBusy(false);
  if(r.status==='ready'){setCloud(r);setNote('모든 반의 기록을 선생님 계정에 올렸어요. 다른 기기에서 로그인해 ‘계정에서 가져오기’를 누르면 이어 쓸 수 있어요.');}
  else setNote(r.status==='too-big'?'기록이 너무 커서 계정에 올릴 수 없어요. ‘기록 파일로 보관’을 써 주세요.':r.status==='signed-out'?'선생님 로그인이 필요해요.':'지금은 계정에 올릴 수 없어요. 잠시 뒤 다시 해 보거나 ‘기록 파일로 보관’을 써 주세요.');};
 const download=async()=>{setBusy(true);const r=await loadFromAccount();setBusy(false);
  if(r.status==='found'){setPending(r.parsed);setNote('');setImportFailed(false);}
  else setNote(r.status==='empty'?'계정에 올려 둔 기록이 아직 없어요.':r.status==='signed-out'?'선생님 로그인이 필요해요.':'지금은 계정에서 가져올 수 없어요. 잠시 뒤 다시 해 보세요.');};
 const add=()=>{if(!cleanClassName(name))return;createClass(name);setName('');setNote(rosterSaveFailed()?'':'새 반을 만들고 그 반으로 바꿨어요.');};
 const pick=async(input:HTMLInputElement)=>{
  const f=input.files?.[0];input.value='';if(!f)return;
  const parsed=await readBackupFile(await f.text().catch(()=>''));
  if(parsed==='offline'){setPending(null);setNote('지금은 파일을 열 수 없어요. 인터넷 연결을 확인하고 다시 해 보세요. 이 기기의 기록은 그대로예요.');return;}
  if(!parsed){setPending(null);setNote('땀방울 원정대 기록 파일이 아니에요. ‘기록 파일로 보관’으로 받은 파일을 골라 주세요.');return;}
  setPending(parsed);setNote('');setImportFailed(false);
 };
 const lost=pending?lostClasses(pending):[],kept=pending?[...(pending.extras?[]:['한 줄 메모']),...keptRecords(pending.extras??NO_EXTRAS)]:[];
 // 관리 없이 고르기만 하는 자리(오늘 수업)는 반이 하나뿐이면 보이지 않는다.
 if(!manage&&roster.classes.length<2)return null;
 return <section className="class-switcher" aria-label="반 고르기" data-class-switcher>
  <label className="class-switcher-pick"><span>기록할 반</span>
   <select value={roster.current} onChange={e=>{chooseClass(e.target.value);setConfirmDelete(false);setNote('');}} data-class-select>
    {roster.classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
   </select></label>
  {manage&&<button type="button" className="class-switcher-toggle" aria-expanded={open} onClick={()=>{setOpen(!open);setRename(now.name);setConfirmDelete(false);setPending(null);setNote('');}}>{open?'닫기':'반 관리 · 기록 파일'}</button>}
  {manage&&open&&<div className="class-switcher-panel">
   <div className="class-switcher-row"><label>새 반 이름<input value={name} maxLength={MAX_CLASS_NAME} placeholder="예: 5학년 2반" onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')add();}} data-class-new/></label>
    <button type="button" onClick={add} disabled={!cleanClassName(name)||!canAddClass(roster)} data-class-add>반 추가</button></div>
   {!canAddClass(roster)&&<p className="class-switcher-note">반은 {roster.classes.length}개까지 만들 수 있어요.</p>}
   <div className="class-switcher-row"><label>지금 반 이름 바꾸기<input value={rename} maxLength={MAX_CLASS_NAME} onChange={e=>setRename(e.target.value)} data-class-rename/></label>
    <button type="button" onClick={()=>{renameClassTo(now.id,rename);setNote(rosterSaveFailed()?'':'반 이름을 바꿨어요.');}} disabled={!cleanClassName(rename)||cleanClassName(rename)===now.name}>이름 바꾸기</button>
    {now.id!==DEFAULT_CLASS_ID&&<button type="button" onClick={()=>setConfirmDelete(true)} data-class-delete>이 반 지우기</button>}</div>
   {confirmDelete&&<div className="class-switcher-confirm" role="alert"><p>‘{now.name}’ 반과 이 반의 기록(반응·{SCREEN.journey} 도장·‘해 봤어요’ 표시·이번 주 계획·학기 계획·종목 메달·리그전 점수)을 모두 지울까요? 지운 뒤 이 화면에서 {UNDO_SECONDS}초 안에는 되돌릴 수 있어요.</p>
    <button type="button" onClick={()=>setConfirmDelete(false)}>그대로 두기</button><button type="button" className="primary" onClick={()=>{const token=deleteClass(now.id);setConfirmDelete(false);setNote('');lastUndoNote=null;setUndoNote('');lastDeleted=token?{token,name:now.name,at:Date.now()}:null;setDeleted(lastDeleted);}} data-class-delete-yes>네, 지워요</button></div>}
   <div className="class-switcher-row class-switcher-backup">
    <button type="button" onClick={()=>{downloadBackup();setNote('모든 반의 기록과 선생님 메모를 파일로 받았어요. 새 기기에서 ‘기록 파일 가져오기’로 이어 쓸 수 있어요.');}} data-class-backup>⬇ 기록 파일로 보관</button>
    <button type="button" onClick={()=>file.current?.click()} data-class-restore>⬆ 기록 파일 가져오기</button>
    <input ref={file} type="file" accept="application/json,.json" hidden onChange={e=>{void pick(e.currentTarget);}} data-class-file/>
    <p className="class-switcher-note" data-backup-contents>파일에 담는 것 · 모든 반의 반응·한 줄 메모·도장·연속 차시·‘해 봤어요’ 표시·이번 주 계획·학기 계획·종목 메달·리그전 점수, 그리고 선생님 메모·즐겨찾기·가진 준비물. 메모도 들어 있으니 파일은 선생님만 보관해 주세요.</p></div>
   {cloud?.status==='ready'&&<div className="class-switcher-row class-switcher-backup" data-class-cloud>
    <button type="button" onClick={()=>{void upload();}} disabled={busy} data-class-cloud-save>☁ 계정에 올리기</button>
    <button type="button" onClick={()=>{void download();}} disabled={busy} data-class-cloud-load>☁ 계정에서 가져오기</button>
    <span className="class-switcher-note">{cloud.savedAt?`계정에 마지막으로 올린 때 · ${new Date(cloud.savedAt).toLocaleString('ko-KR')}`:'계정에 올려 둔 기록이 아직 없어요.'}</span>
    <label className="class-switcher-auto"><input type="checkbox" checked={autoOn} onChange={e=>setAutoSync(e.target.checked)} data-class-cloud-auto/> 기록이 바뀌면 자동으로 올리기</label>
    <p className="class-switcher-note" data-cloud-contents>계정에 올리는 것 · 반 이름과 반응·도장·연속 차시, 반이 고른 놀이 규칙과 동물만. 선생님 메모·반응에 붙인 한 줄 메모·‘해 봤어요’ 표시·이번 주 계획·학기 계획·즐겨찾기·준비물·메달·리그전은 올리지 않으니 파일로 받아 두세요.</p></div>}
   {pending&&<div className="class-switcher-confirm" role="alert"><p>가져온 기록으로 바꿀까요? 이 기기의 지금 기록은 아래 내용으로 덮어써요. 가져온 뒤 {UNDO_SECONDS}초 안에는 되돌릴 수 있어요.</p>
    <BackupCompare parsed={pending} from={pending.extras?'가져올 파일':'계정 기록'}/>
    {lost.length>0&&<p className="class-switcher-warn" data-restore-lost>가져올 내용에 없는 반({lost.map(c=>c.name).join(', ')})은 그 반의 기록과 함께 이 기기에서 지워져요.</p>}
    {kept.length>0&&<p className="class-switcher-note" data-restore-kept>가져올 내용에 없어서 이 기기의 것을 그대로 두는 것 · {kept.join('·')}</p>}
    <button type="button" onClick={()=>setPending(null)}>그대로 두기</button><button type="button" className="primary" onClick={()=>{const ok=restoreBackup(pending,'switcher',UNDO_SECONDS);setImportFailed(!ok);setPending(null);if(ok){closeUndo();lastUndoNote=null;setUndoNote('');}}} data-class-restore-yes>네, 가져와요</button></div>}
   {importFailed&&!pending&&!note&&<ImportFailed/>}
   {note&&<p className="class-switcher-note" role="status">{note}</p>}
   <p className="class-switcher-note">반 이름과 기록은 이 기기에 저장돼요{cloud?.status==='ready'?(autoOn?'. 기록이 바뀌면 선생님 계정에도 한 벌이 자동으로 보관돼요':'. ‘계정에 올리기’를 누를 때만 선생님 계정에 한 벌 보관돼요'):''}. 학생 이름이나 개인 기록은 담지 않아요.</p>
  </div>}
  {/* 반을 더하면 수업 도장 지도는 새로 그려지며 관리 칸이 닫힌다. 그래도 보이게 칸 밖에 둔다. */}
  {manage&&rosterSaveFailed()&&<SaveFailedNote what="반 목록을" retry={retryRoster}/>}
  {manage&&<RestoreUndo place="switcher"/>}
  {deleted&&<UndoNotice key={deleted.at} seconds={Math.max(1,undoLeft())} message={`‘${deleted.name}’ 반을 지웠어요.`} onUndo={()=>{const r=restoreClass(deleted.token);lastUndoNote={text:r==='ok'?`‘${deleted.name}’ 반과 기록을 되살렸어요.`:r==='changed'?'그사이 반을 새로 만들거나 지워서 되돌릴 수 없어요.':'이 기기에 저장하지 못해 되돌리지 못했어요. 저장 공간을 확인해 주세요.',at:Date.now()};setUndoNote(lastUndoNote.text);}} onClose={closeUndo}/>}
  {undoNote&&<p className="class-switcher-note class-switcher-undo-done" role="status" data-undo-done>{undoNote}</p>}
 </section>;
}
