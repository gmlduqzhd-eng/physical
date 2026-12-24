import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {downloadBytes} from '../../application/documentExport';
import {holdBgm,playVoiceBuffer,unlockAudio} from '../../application/soundEffects';
import {SPEECH_VOLUME} from '../../application/speechAnnouncer';
import {openTeacherVoice,removeClips,saveClips,setTeacherVoiceOn,storedClips,teacherVoiceBuffer,useTeacherVoice,type VoiceClip} from '../../application/teacherVoice';
import {makeClip,MAX_FILE_BYTES,MAX_TAKE_MS,PROBLEM_TEXT,readVoiceFile,startTake,VoiceError,voiceFileText,voiceProblem} from '../../application/teacherVoiceClip';
import {useTvVoice} from '../../application/useTvVoice';
import {VOICE_LINE_GROUPS,VOICE_LINES,type VoiceLineId} from '../../application/voiceLines';
import './TeacherVoiceRecorder.css';

const ALL=VOICE_LINE_GROUPS.flatMap(g=>g.ids),SECONDS=MAX_TAKE_MS/1000;
/** 지금 하는 일. ask: 마이크 켜는 중, rec: 녹음 중, work: 다듬고 저장하는 중, play: 듣는 중. */
interface Job {id:VoiceLineId;step:'ask'|'rec'|'work'|'play'}
interface Note {bad?:boolean;text:string;/** 누르면 되돌릴 예전 녹음. */ undo?:VoiceClip[]}
const STEP_TEXT:Readonly<Record<Job['step'],string>>={ask:'마이크를 켜고 있어요',rec:`녹음 중 · 지금 말해요 (${SECONDS}초까지)`,work:'소리를 다듬고 있어요',play:'듣고 있어요'};

/** 우리 선생님 목소리: 자주 쓰는 짧은 말을 선생님 목소리로 녹음해 음성 안내에 쓴다. 이 기기에만 저장한다. */
export function TeacherVoiceRecorder(){
 const {on,ids,storage}=useTeacherVoice();
 const [job,setJob]=useState<Job|null>(null),[note,setNote]=useState<Note|null>(null);
 const [incoming,setIncoming]=useState<{clips:VoiceClip[];skipped:number;replaced:number}|null>(null),[clearing,setClearing]=useState(false),[moving,setMoving]=useState(false);
 const taking=useRef<{abort:AbortController;stop:(()=>void)|null}|null>(null),stopPlay=useRef<(()=>void)|null>(null),fileRef=useRef<HTMLInputElement>(null);
 const recording=job!==null&&job.step!=='play',locked=recording||moving;
 // 녹음하는 동안에는 음성 안내와 놀이 음악이 함께 녹음되지 않게 멈춘다(배경음악은 이 화면에서 나지 않는다).
 const {prefs}=useTvVoice({paused:recording});
 useEffect(()=>{holdBgm('teacher-voice',recording);return()=>holdBgm('teacher-voice',false);},[recording]);
 useEffect(()=>{
  void openTeacherVoice();
  const quit=()=>taking.current?.abort.abort();
  // 화면을 떠나거나 휴대폰 화면이 꺼지면 녹음을 버리고 마이크를 끈다.
  const hidden=()=>{if(document.hidden)quit();};
  document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',quit);
  return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',quit);quit();stopPlay.current?.();stopPlay.current=null;};
 },[]);

 const hush=()=>{stopPlay.current?.();stopPlay.current=null;};
 const fail=(error:unknown)=>{const problem=voiceProblem(error);setNote({bad:true,text:PROBLEM_TEXT[problem]+(problem==='quiet'||problem==='short'||problem.startsWith('file')?'':' 그동안 음성 안내는 원래 목소리로 나와요.')});};
 const record=async(id:VoiceLineId)=>{
  if(taking.current){const now=taking.current;if(now.stop)now.stop();else now.abort.abort();return;}
  hush();setNote(null);setIncoming(null);setClearing(false);
  const mine={abort:new AbortController(),stop:null as (()=>void)|null},{signal}=mine.abort;
  taking.current=mine;setJob({id,step:'ask'});
  try{
   const take=await startTake(signal);
   mine.stop=take.stop;setJob({id,step:'rec'});
   const sound=await take.done;
   setJob({id,step:'work'});
   const before=await saveClips([makeClip(id,sound)]);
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
 /** 저장 자리를 바꾸는 일을 하나씩 한다. */
 const move=async(work:()=>Promise<Note>)=>{
  hush();setJob(null);setMoving(true);setIncoming(null);setClearing(false);
  try{setNote(await work());}catch(error){fail(error);}finally{setMoving(false);}
 };
 const remove=(id:VoiceLineId)=>move(async()=>({undo:await removeClips([id]),text:`‘${VOICE_LINES[id]}’ 녹음을 지웠어요. 이제 원래 목소리로 읽어요.`}));
 const removeAll=()=>move(async()=>{await removeClips();return {text:'녹음을 모두 지웠어요. 이제 원래 목소리로 읽어요.'};});
 const undo=(clips:VoiceClip[])=>move(async()=>{await saveClips(clips);return {text:'예전 녹음으로 되돌렸어요.'};});
 const save=()=>move(async()=>{
  const clips=await storedClips();
  downloadBytes(new TextEncoder().encode(voiceFileText(clips)),`우리-선생님-목소리-${clips.length}개.json`,'application/json');
  return {text:`녹음 ${clips.length}개를 파일로 저장했어요. 교실 컴퓨터로 옮긴 뒤 이 화면에서 ‘파일에서 가져오기’를 눌러요.`};
 });
 const bring=({clips,skipped}:{clips:VoiceClip[];skipped:number})=>move(async()=>{
  const before=await saveClips(clips).catch(error=>{throw voiceProblem(error)==='decode'?new VoiceError('file-broken'):error;});
  return {text:`녹음 ${clips.length}개를 가져왔어요.${skipped?` 지금은 쓰지 않는 말 ${skipped}개는 뺐어요.`:''}`,...(before.length?{undo:before}:{})};
 });
 const choose=async(event:ChangeEvent<HTMLInputElement>)=>{
  const file=event.target.files?.[0];event.target.value='';
  if(!file)return;
  hush();setJob(null);setNote(null);setClearing(false);setIncoming(null);
  try{
   if(file.size>MAX_FILE_BYTES)throw new VoiceError('file-big');
   const found=readVoiceFile(await file.text().catch(()=>{throw new VoiceError('file-broken');}));
   const replaced=found.clips.filter(c=>ids.has(c.id)).length;
   if(replaced)setIncoming({...found,replaced});else await bring(found);
  }catch(error){fail(error);}
 };

 const button='ui-btn teacher-voice-btn';
 return <section className="teacher-voice" aria-labelledby="teacher-voice-title" data-teacher-voice data-busy={job?.step}>
  <h2 id="teacher-voice-title">우리 선생님 목소리</h2>
  <p>자주 쓰는 짧은 말을 선생님 목소리로 녹음해 두면, 음성 안내가 그 말을 할 때 녹음한 목소리가 나와요. 몇 개만 녹음해도 돼요.</p>
  <ul className="teacher-voice-notes">
   <li>이 기기에만 저장돼요. 인터넷으로 보내지 않아요.</li>
   <li>선생님 목소리만 녹음해 주세요. 학생 목소리는 녹음하지 않아요.</li>
   <li>기기 정보 지우기를 하면 함께 지워져요.</li>
   <li>조용한 곳에서 마이크와 한 뼘쯤 떨어져, 수업하듯 또렷하게 말해요.</li>
  </ul>
  {storage==='blocked'&&<p className="teacher-voice-note" data-bad role="status">{PROBLEM_TEXT.storage}</p>}
  <div className="teacher-voice-top">
   <p className="teacher-voice-count" data-voice-count={ids.size}><b>{ALL.length}개 중 {ids.size}개 녹음</b><progress max={ALL.length} value={ids.size} aria-hidden="true"/></p>
   <label className="teacher-voice-switch"><input type="checkbox" checked={on} disabled={!ids.size} onChange={event=>setTeacherVoiceOn(event.target.checked)}/> 우리 선생님 목소리 쓰기 <b>{ids.size?on?'켜짐':'꺼짐':'녹음하면 켜져요'}</b></label>
  </div>
  {ids.size>0&&on&&!prefs.on&&<p className="teacher-voice-hint">지금은 음성 안내가 꺼져 있어 녹음도 나오지 않아요. 음성 안내를 켜면 나와요.</p>}
  <div className="teacher-voice-status" role="status" aria-live="polite">{note&&<p className="teacher-voice-note" data-bad={note.bad||undefined} data-voice-note><span>{note.text}</span>{note.undo?.length?<button type="button" className={button} disabled={locked} data-voice-undo onClick={()=>void undo(note.undo!)}>예전 녹음 되돌리기</button>:null}</p>}</div>
  {VOICE_LINE_GROUPS.map(group=><section key={group.title} className="teacher-voice-group" aria-label={group.title}>
   <h3>{group.title} <span>{group.ids.length}개 중 {group.ids.filter(id=>ids.has(id)).length}개</span></h3>
   <ul>{group.ids.map(id=>{
    const mine=job?.id===id?job.step:null,has=ids.has(id),line=VOICE_LINES[id],live=mine==='ask'||mine==='rec';
    return <li key={id} data-voice-line={id} data-step={mine??undefined}>
     <div><b>{line}</b><span>{mine?STEP_TEXT[mine]:has?'녹음했어요':'아직 녹음하지 않았어요'}</span></div>
     {/* 녹음과 멈추기는 같은 단추다: 누른 자리에서 그대로 멈출 수 있고 키보드 초점도 남는다. */}
     <button type="button" className={`${button}${live?' ui-btn--primary':''}`} data-voice-record disabled={storage==='blocked'||(locked&&!live)} aria-label={`${mine==='rec'?'멈추기':mine==='ask'?'그만두기':has?'다시 녹음':'녹음'}: ${line}`} onClick={()=>void record(id)}><span aria-hidden="true">{live?'■':'●'}</span> {mine==='rec'?'멈추기':mine==='ask'?'그만두기':has?'다시 녹음':'녹음'}</button>
     <button type="button" className={button} data-voice-play disabled={!has||locked} aria-label={`${mine==='play'?'그만 듣기':'듣기'}: ${line}`} onClick={()=>play(id)}><span aria-hidden="true">{mine==='play'?'■':'▶'}</span> {mine==='play'?'그만 듣기':'듣기'}</button>
     <button type="button" className={`${button} ui-btn--danger`} data-voice-delete disabled={!has||locked} aria-label={`지우기: ${line}`} onClick={()=>void remove(id)}>지우기</button>
    </li>;})}</ul>
  </section>)}
  <h3>다른 기기로 옮기기</h3>
  <p>휴대폰에서 녹음한 다음 파일로 저장해, 교실 컴퓨터의 이 화면에서 가져올 수 있어요. 파일에는 선생님 목소리가 들어 있으니 다른 사람에게 보내지 않게 조심해요.</p>
  <div className="teacher-voice-actions">
   <button type="button" className={button} data-voice-export disabled={!ids.size||locked} onClick={()=>void save()}>파일로 저장</button>
   <button type="button" className={button} data-voice-import disabled={storage==='blocked'||locked} onClick={()=>fileRef.current?.click()}>파일에서 가져오기</button>
   <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="목소리 파일 고르기" onChange={event=>void choose(event)}/>
   <button type="button" className={`${button} ui-btn--danger`} data-voice-clear disabled={!ids.size||locked} aria-expanded={clearing} onClick={()=>{setClearing(c=>!c);setIncoming(null);}}>녹음 모두 지우기</button>
  </div>
  {incoming&&<div className="teacher-voice-ask" role="group" aria-label="가져오기 확인">
   <p>파일에 녹음 {incoming.clips.length}개가 있어요. 이 기기에 이미 있는 {incoming.replaced}개는 파일의 녹음으로 바뀌고, 나머지는 그대로 있어요. 가져올까요?</p>
   <button type="button" className={`${button} ui-btn--primary`} autoFocus data-voice-import-ok onClick={()=>void bring(incoming)}>가져오기</button>
   <button type="button" className={button} onClick={()=>setIncoming(null)}>그만두기</button>
  </div>}
  {clearing&&<div className="teacher-voice-ask" role="group" aria-label="모두 지우기 확인">
   <p>녹음 {ids.size}개를 이 기기에서 모두 지울까요? 지우면 되돌릴 수 없어요.</p>
   <button type="button" className={`${button} ui-btn--danger`} data-voice-clear-ok onClick={()=>void removeAll()}>모두 지우기</button>
   <button type="button" className={button} autoFocus onClick={()=>setClearing(false)}>그만두기</button>
  </div>}
 </section>;
}
