import {useEffect,useRef,useState} from 'react';
import {NotebookPen} from 'lucide-react';
import {NOTES_KEY,NOTE_MAX,noteUnsaved,useActivityNote,type ActivityNote} from '../../application/activityNotes';
import {SaveFailed} from './SaveFailed';
import './ActivityNote.css';

/** 지난번 메모 보기(활동 준비 화면·수업 화면). 메모가 없으면 아무것도 그리지 않는다. */
export function ActivityNoteView({id,className=''}:{id:string;className?:string}){
 const {note}=useActivityNote(id);
 if(!note)return null;
 return <NoteBox note={note} className={className}/>;
}
function NoteBox({note,className}:{note:ActivityNote;className:string}){
 return <aside className={`activity-note-view ${className}`.trim()} aria-label="선생님 메모" data-activity-note-view>
  <strong>📝 지난번 선생님 메모</strong>
  {note.caution.trim()&&<p><b>유의할 점</b> {note.caution}</p>}
  {note.tip.trim()&&<p><b>다음에 바꿔 볼 점</b> {note.tip}</p>}
 </aside>;
}

/** 메모 쓰기(활동 카드의 '자세히' 안). 이 기기에만 남는다(보관 파일에는 함께 담긴다). */
export function ActivityNoteEditor({id,name}:{id:string;name:string}){
 const {note,save}=useActivityNote(id);
 const [caution,setCaution]=useState(note?.caution??''),[tip,setTip]=useState(note?.tip??'');
 const [status,setStatus]=useState('');
 const typed=useRef(false);
 const unsaved=noteUnsaved(id);
 const changed=caution!==(note?.caution??'')||tip!==(note?.tip??'');
 // 칸을 열면 저장된 글로 맞춘다. 열림 알림(toggle)은 조금 늦게 오므로, 그사이 적기 시작한 글은 지우지 않는다.
 return <details className="activity-note" data-activity-note onToggle={e=>{if(!e.currentTarget.open){typed.current=false;return;}if(!typed.current){setCaution(note?.caution??'');setTip(note?.tip??'');setStatus('');}}}>
  <summary>📝 선생님 메모{unsaved?' (저장 안 됨)':note?' (있음)':''}</summary>
  <label>유의할 점<textarea value={caution} maxLength={NOTE_MAX} rows={2} onChange={e=>{typed.current=true;setCaution(e.target.value);setStatus('');}} aria-label={`${name} 유의할 점`} placeholder="예: 반환점 콘을 벽에서 두 걸음 떨어뜨려요"/></label>
  <label>다음에 바꿔 볼 점<textarea value={tip} maxLength={NOTE_MAX} rows={2} onChange={e=>{typed.current=true;setTip(e.target.value);setStatus('');}} aria-label={`${name} 다음에 바꿔 볼 점`} placeholder="예: 3학년은 신호를 두 가지로 줄이니 잘했어요"/></label>
  <p className="activity-note-hint">이 기기에만 남고 서버로 보내지 않아요. ‘기록 파일로 보관’을 누르면 그 파일에 함께 담겨요. 다음에 이 활동을 열면 준비 화면과 수업 화면에 보여요. 학생 이름은 적지 마세요.</p>
  <div className="activity-note-actions"><button type="button" className="primary" disabled={!changed} onClick={()=>setStatus(!save(caution,tip)?'':caution.trim()||tip.trim()?'저장했어요.':'메모를 지웠어요.')}>저장</button>
   {note&&<button type="button" onClick={()=>{const saved=save('','');setCaution('');setTip('');setStatus(saved?'메모를 지웠어요.':'');}}>메모 지우기</button>}
   <span role="status">{status}</span></div>
  {unsaved&&<SaveFailed keys={[NOTES_KEY]} what="메모를">적은 글은 아직 여기에 있지만 이 창을 닫으면 사라져요. 글을 다른 곳에 옮겨 적어 두거나 다시 저장해 주세요.</SaveFailed>}
 </details>;
}

/**
 * 활동 화면 위쪽 단추 줄의 '메모': 메모가 있으면 처음 열 때 한 번 펼쳐 보여 주고,
 * 화면의 다른 곳을 누르거나 Esc·닫기를 누르면 접는다(놀이 단추를 가리지 않게).
 */
export function ActivityNoteToolbar({id}:{id:string}){
 const {note}=useActivityNote(id);
 const [open,setOpen]=useState(true);
 const button=useRef<HTMLButtonElement>(null),pop=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!open||!note)return;
  const outside=(e:PointerEvent)=>{const t=e.target as Node;if(!button.current?.contains(t)&&!pop.current?.contains(t))setOpen(false);};
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',esc);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',esc);};
 },[open,note]);
 if(!note)return null;
 return <>
  <button ref={button} className="icon-toolbar-action" type="button" title="선생님 메모" aria-expanded={open} aria-controls="activity-note-pop" onClick={()=>setOpen(!open)} data-note-toggle><NotebookPen aria-hidden="true"/><span>메모</span></button>
  {open&&<div ref={pop} id="activity-note-pop" className="activity-note-pop" data-note-pop><NoteBox note={note} className=""/><button type="button" onClick={()=>{setOpen(false);button.current?.focus();}}>닫기</button></div>}
 </>;
}
