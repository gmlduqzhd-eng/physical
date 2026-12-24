import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {downloadBytes} from '../../application/documentExport';
import {playVoiceBuffer,unlockAudio} from '../../application/soundEffects';
import {SPEECH_VOLUME} from '../../application/speechAnnouncer';
import {dismissLostVoice,getTeacherVoice,openTeacherVoice,removeClips,saveClips,setTeacherVoiceOn,storedClips,teacherVoiceBuffer,useTeacherVoice,type VoiceClip} from '../../application/teacherVoice';
import {makeClip,MAX_FILE_BYTES,MAX_TAKE_MS,PROBLEM_TEXT,readVoiceFile,startTake,VoiceError,voiceFileText,voiceProblem} from '../../application/teacherVoiceClip';
import {useTvVoice} from '../../application/useTvVoice';
import {VOICE_LINE_GROUPS,VOICE_LINES,type VoiceLineId} from '../../application/voiceLines';
import {softDisabled} from '../softDisabled';
import './TeacherVoiceRecorder.css';

const ALL=VOICE_LINE_GROUPS.flatMap(g=>g.ids),SECONDS=MAX_TAKE_MS/1000;
/** 지금 하는 일. ask: 마이크 켜는 중, rec: 녹음 중, work: 다듬고 저장하는 중, play: 듣는 중. */
interface Job {id:VoiceLineId;step:'ask'|'rec'|'work'|'play'}
interface Note {bad?:boolean;text:string;/** 누르면 되돌릴 예전 녹음. */ undo?:VoiceClip[];/** 지우기 전에 스위치가 꺼져 있었다. */ wasOff?:boolean}
const STEP_TEXT:Readonly<Record<Job['step'],string>>={ask:'마이크를 켜고 있어요',rec:`녹음 중 · 지금 말해요 (${SECONDS}초까지)`,work:'소리를 다듬고 있어요',play:'듣고 있어요'};

/** 우리 선생님 목소리: 자주 쓰는 짧은 말을 선생님 목소리로 녹음해 음성 안내에 쓴다. 이 기기에만 저장한다. */
export function TeacherVoiceRecorder(){
 const {on,ids,storage,wiped,lost}=useTeacherVoice();
 const [job,setJob]=useState<Job|null>(null),[note,setNote]=useState<Note|null>(null);
 const [incoming,setIncoming]=useState<{clips:VoiceClip[];skipped:number;replaced:number}|null>(null),[clearing,setClearing]=useState(false),[moving,setMoving]=useState(false);
 const taking=useRef<{abort:AbortController;stop:(()=>void)|null}|null>(null),stopPlay=useRef<(()=>void)|null>(null),fileRef=useRef<HTMLInputElement>(null);
 const recording=job!==null&&job.step!=='play',locked=recording||moving;
 // 녹음하는 동안에는 음성 안내와 놀이 음악이 함께 녹음되지 않게 멈춘다(둘 다 paused로 멈춘다).
 const {prefs}=useTvVoice({paused:recording});
 useEffect(()=>{
  void openTeacherVoice();
  const quit=()=>taking.current?.abort.abort();
  // 화면을 떠나거나 휴대폰 화면이 꺼지면 녹음을 버리고 마이크를 끈다.
  const hidden=()=>{if(document.hidden)quit();};
  document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',quit);
  return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',quit);quit();stopPlay.current?.();stopPlay.current=null;};
 },[]);
 // 다른 탭에서 녹음을 모두 지웠거나 기기 정보를 지웠다: 이 화면이 들고 있던 녹음도 버리고, 하던 녹음도 그만둔다.
 const wipedBefore=useRef(wiped);
 useEffect(()=>{
  if(wipedBefore.current===wiped)return;wipedBefore.current=wiped;
  taking.current?.abort.abort();stopPlay.current?.();stopPlay.current=null;
  setJob(null);setNote(null);setIncoming(null);setClearing(false);
 },[wiped]);
 // 누른 단추가 사라지거나 꺼지면 초점을 가까운 단추로 옮긴다. 그사이 다른 곳으로 옮겨 갔으면 그대로 둔다.
 const rootRef=useRef<HTMLElement>(null),focusNext=useRef<string|null>(null);
 useEffect(()=>{
  const want=focusNext.current;if(!want||moving||incoming||clearing)return;focusNext.current=null;
  const now=document.activeElement;
  if(!now||now===document.body||(now as HTMLButtonElement).disabled)rootRef.current?.querySelector<HTMLElement>(want)?.focus();
 },[moving,incoming,clearing,lost]);
 const lineButton=(id:VoiceLineId)=>`[data-voice-line="${id}"] [data-voice-record]`,IMPORT='[data-voice-import]';

 const hush=()=>{stopPlay.current?.();stopPlay.current=null;};
 const fail=(error:unknown)=>{const problem=voiceProblem(error);setNote({bad:true,text:PROBLEM_TEXT[problem]+(problem==='quiet'||problem==='short'||problem.startsWith('file')?'':' 그동안 음성 안내는 원래 목소리로 나와요.')});};
 const record=async(id:VoiceLineId)=>{
  if(taking.current){const now=taking.current;if(now.stop)now.stop();else now.abort.abort();return;}
  hush();setNote(null);setIncoming(null);setClearing(false);
  const mine={abort:new AbortController(),stop:null as (()=>void)|null},{signal}=mine.abort;
  taking.current=mine;setJob({id,step:'ask'});
  const {wiped:wipedAt}=getTeacherVoice();
  try{
   const take=await startTake(signal);
   mine.stop=take.stop;setJob({id,step:'rec'});
   const sound=await take.done;
   setJob({id,step:'work'});
   const before=await saveClips([makeClip(id,sound)]);
   // 저장하는 사이에 모두 지웠으면 남은 녹음이 없다. 녹음했다고 말하지 않는다.
   if(getTeacherVoice().wiped!==wipedAt)return;
   setNote({text:`‘${VOICE_LINES[id]}’ 녹음했어요. 듣기를 눌러 확인해 보세요.`,...(before.length?{undo:before}:{})});
  }catch(error){if(!signal.aborted)fail(error);}
  finally{if(taking.current===mine){taking.current=null;setJob(null);}}
 };
 const play=(id:VoiceLineId)=>{
  const same=job?.id===id&&job.step==='play';
  hush();setJob(null);
  if(same)return;
  const buffer=teacherVoiceBuffer(id);if(!buffer)return;
  unlockAudio();
  stopPlay.current=playVoiceBuffer(buffer,SPEECH_VOLUME[prefs.volume],()=>{stopPlay.current=null;setJob(now=>now?.step==='play'?null:now);});
  if(stopPlay.current)setJob({id,step:'play'});else setNote({bad:true,text:'지금은 소리를 낼 수 없어요. 화면을 한 번 누르고 다시 들어 보세요.'});
 };
 /** 저장 자리를 바꾸는 일을 하나씩 한다. focus: 누른 단추가 없어지면 초점을 옮길 단추. */
 const move=async(focus:string,work:()=>Promise<Note>)=>{
  hush();setJob(null);setMoving(true);setIncoming(null);setClearing(false);focusNext.current=focus;
  const {wiped:wipedAt}=getTeacherVoice();
  try{const done=await work();if(getTeacherVoice().wiped===wipedAt)setNote(done);}catch(error){fail(error);}finally{setMoving(false);}
 };
 const remove=(id:VoiceLineId)=>move(lineButton(id),async()=>({wasOff:!on,undo:await removeClips([id]),text:`‘${VOICE_LINES[id]}’ 녹음을 지웠어요. 이제 원래 목소리로 읽어요.`}));
 const removeAll=()=>move(IMPORT,async()=>{await removeClips();return {text:'녹음을 모두 지웠어요. 이제 원래 목소리로 읽어요.'};});
 const undo=(clips:VoiceClip[],wasOff=false)=>move(clips.length===1?lineButton(clips[0].id):IMPORT,async()=>{await saveClips(clips);if(wasOff)setTeacherVoiceOn(false);return {text:'예전 녹음으로 되돌렸어요.'};});
 const save=()=>move('[data-voice-export]',async()=>{
  const clips=await storedClips();
  downloadBytes(new TextEncoder().encode(voiceFileText(clips)),`우리-선생님-목소리-${clips.length}개.json`,'application/json');
  return {text:`녹음 ${clips.length}개를 파일로 저장했어요. 교실 컴퓨터로 옮긴 뒤 이 화면에서 ‘파일에서 가져오기’를 눌러요.`};
 });
 const bring=({clips,skipped}:{clips:VoiceClip[];skipped:number})=>move(IMPORT,async()=>{
  const before=await saveClips(clips).catch(error=>{throw voiceProblem(error)==='decode'?new VoiceError('file-broken'):error;});
  return {text:`녹음 ${clips.length}개를 가져왔어요.${skipped?` 지금은 쓰지 않는 말 ${skipped}개는 뺐어요.`:''}`,...(before.length?{undo:before}:{})};
 });
 const choose=async(event:ChangeEvent<HTMLInputElement>)=>{
  const file=event.target.files?.[0];event.target.value='';
  if(!file)return;
  const {wiped:wipedAt}=getTeacherVoice();
  hush();setJob(null);setNote(null);setClearing(false);setIncoming(null);
  try{
   if(file.size>MAX_FILE_BYTES)throw new VoiceError('file-big');
   const found=readVoiceFile(await file.text().catch(()=>{throw new VoiceError('file-broken');}));
   const replaced=found.clips.filter(c=>ids.has(c.id)).length;
   if(getTeacherVoice().wiped!==wipedAt)return;
   if(replaced)setIncoming({...found,replaced});else await bring(found);
  }catch(error){fail(error);}
 };

 const button='ui-btn teacher-voice-btn';
 return <section ref={rootRef} className="teacher-voice" aria-labelledby="teacher-voice-title" data-teacher-voice data-busy={job?.step}>
  <h2 id="teacher-voice-title">우리 선생님 목소리</h2>
  <p>자주 쓰는 짧은 말을 선생님 목소리로 녹음해 두면, 음성 안내가 그 말을 할 때 녹음한 목소리가 나와요. 몇 개만 녹음해도 돼요.</p>
  <ul className="teacher-voice-notes">
   <li>이 기기에만 저장돼요. 인터넷으로 보내지 않아요.</li>
   <li>선생님 목소리만 녹음해 주세요. 학생 목소리는 녹음하지 않아요.</li>
   <li>기기 정보 지우기를 하면 함께 지워져요.</li>
   <li>브라우저가 자리를 정리하다가 녹음을 지울 때도 있어요. 녹음을 마치면 ‘파일로 저장’으로 한 벌 남겨 두세요.</li>
   <li>조용한 곳에서 마이크와 한 뼘쯤 떨어져, 수업하듯 또렷하게 말해요.</li>
  </ul>
  {storage==='blocked'&&<p className="teacher-voice-note" data-bad role="status">{PROBLEM_TEXT.storage}</p>}
  {lost>0&&<div className="teacher-voice-note" data-bad role="status" data-voice-lost><span>이 기기에 있던 녹음 {lost}개가 사라졌어요. 브라우저가 자리를 정리하면서 지운 것 같아요. 저장해 둔 파일이 있으면 ‘파일에서 가져오기’로 다시 넣어 주세요.</span><button type="button" className={button} onClick={()=>{focusNext.current=IMPORT;dismissLostVoice();}}>알겠어요</button></div>}
  <div className="teacher-voice-top">
   <p className="teacher-voice-count" data-voice-count={ids.size}><b>{ALL.length}개 중 {ids.size}개 녹음</b><progress max={ALL.length} value={ids.size} aria-hidden="true"/></p>
   <label className="teacher-voice-switch"><input type="checkbox" checked={on} disabled={!ids.size} onChange={event=>setTeacherVoiceOn(event.target.checked)}/> 우리 선생님 목소리 쓰기 <b>{ids.size?on?'켜짐':'꺼짐':'녹음하면 켜져요'}</b></label>
  </div>
  {ids.size>0&&on&&!prefs.on&&<p className="teacher-voice-hint">지금은 음성 안내가 꺼져 있어 녹음도 나오지 않아요. 음성 안내를 켜면 나와요.</p>}
  <div className="teacher-voice-status" role="status" aria-live="polite">{note&&<p className="teacher-voice-note" data-bad={note.bad||undefined} data-voice-note><span>{note.text}</span>{note.undo?.length?<button type="button" className={button} {...softDisabled(locked,()=>void undo(note.undo!,note.wasOff))} data-voice-undo>예전 녹음 되돌리기</button>:null}</p>}</div>
  {VOICE_LINE_GROUPS.map(group=><section key={group.title} className="teacher-voice-group" aria-label={group.title}>
   <h3>{group.title} <span>{group.ids.length}개 중 {group.ids.filter(id=>ids.has(id)).length}개</span></h3>
   <ul>{group.ids.map(id=>{
    const mine=job?.id===id?job.step:null,has=ids.has(id),line=VOICE_LINES[id],live=mine==='ask'||mine==='rec';
    return <li key={id} data-voice-line={id} data-step={mine??undefined}>
     <div><b>{line}</b><span>{mine?STEP_TEXT[mine]:has?'녹음했어요':'아직 녹음하지 않았어요'}</span></div>
     {/* 녹음과 멈추기는 같은 단추다: 누른 자리에서 그대로 멈출 수 있고 키보드 초점도 남는다. */}
     <button type="button" className={`${button}${live?' ui-btn--primary':''}`} data-voice-record disabled={storage==='blocked'} {...softDisabled(locked&&!live,()=>void record(id))} aria-label={`${mine==='rec'?'멈추기':mine==='ask'?'그만두기':has?'다시 녹음':'녹음'}: ${line}`}><span aria-hidden="true">{live?'■':'●'}</span> {mine==='rec'?'멈추기':mine==='ask'?'그만두기':has?'다시 녹음':'녹음'}</button>
     <button type="button" className={button} data-voice-play disabled={!has} {...softDisabled(locked,()=>play(id))} aria-label={`${mine==='play'?'그만 듣기':'듣기'}: ${line}`}><span aria-hidden="true">{mine==='play'?'■':'▶'}</span> {mine==='play'?'그만 듣기':'듣기'}</button>
     <button type="button" className={`${button} ui-btn--danger`} data-voice-delete disabled={!has} {...softDisabled(locked,()=>void remove(id))} aria-label={`지우기: ${line}`}>지우기</button>
    </li>;})}</ul>
  </section>)}
  <h3>파일로 남기고 옮기기</h3>
  <p>휴대폰에서 녹음한 다음 파일로 저장해, 교실 컴퓨터의 이 화면에서 가져올 수 있어요. 녹음이 지워졌을 때도 이 파일로 되살려요. 파일에는 선생님 목소리가 들어 있으니 다른 사람에게 보내지 않게 조심해요. 저장한 파일은 기기 정보 지우기로 지워지지 않아요. 같이 쓰는 컴퓨터에서는 옮긴 뒤 파일을 지워 주세요.</p>
  <div className="teacher-voice-actions">
   <button type="button" className={button} data-voice-export disabled={!ids.size} {...softDisabled(locked,()=>void save())}>파일로 저장</button>
   <button type="button" className={button} data-voice-import disabled={storage==='blocked'} {...softDisabled(locked,()=>fileRef.current?.click())}>파일에서 가져오기</button>
   <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="목소리 파일 고르기" onChange={event=>void choose(event)}/>
   <button type="button" className={`${button} ui-btn--danger`} data-voice-clear disabled={!ids.size} aria-expanded={clearing} {...softDisabled(locked,()=>{setClearing(!clearing);setIncoming(null);})}>녹음 모두 지우기</button>
  </div>
  {incoming&&<div className="teacher-voice-ask" role="group" aria-label="가져오기 확인">
   <p>파일에 녹음 {incoming.clips.length}개가 있어요. 이 기기에 이미 있는 {incoming.replaced}개는 파일의 녹음으로 바뀌고, 나머지는 그대로 있어요. 가져올까요?</p>
   <button type="button" className={`${button} ui-btn--primary`} autoFocus data-voice-import-ok onClick={()=>void bring(incoming)}>가져오기</button>
   <button type="button" className={button} onClick={()=>{focusNext.current=IMPORT;setIncoming(null);}}>그만두기</button>
  </div>}
  {clearing&&<div className="teacher-voice-ask" role="group" aria-label="모두 지우기 확인">
   <p>녹음 {ids.size}개를 이 기기에서 모두 지울까요? 지우면 되돌릴 수 없어요.</p>
   <button type="button" className={`${button} ui-btn--danger`} data-voice-clear-ok onClick={()=>void removeAll()}>모두 지우기</button>
   <button type="button" className={button} autoFocus onClick={()=>{focusNext.current='[data-voice-clear]';setClearing(false);}}>그만두기</button>
  </div>}
 </section>;
}
