import {useCallback,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {LOW_PACKS,isFreezeStep,lowPlayNeedsGear,lowPlaySeconds,lowWatchSeconds,type LowPlayDef,type LowStep} from '../../../domain/lowPlays';
import {SEATED_MOVES,seatedText,spokenStep} from '../../../domain/lowWords';
import {loadLowRounds,saveLowRounds} from '../../../application/lowRounds';
import {lowPlayResult} from '../../../domain/lowPlayResult';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
import {clearPlayResume,loadPlay,parseLowResume,savePlayResume} from '../../../application/playResume';
import {PlayResumeCard} from '../PlayResumeCard';
import {sfxFanfare,sfxPop,sfxSuccess,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {StartLabel} from '../StartLabel';
import {useReportLessonActivity} from '../todayLessonActivity';
import {KidFigure} from './KidFigure';
import './LowPlay.css';

type Phase='intro'|'watch'|'do'|'done';
const REDUCED='(prefers-reduced-motion: reduce)';
const subscribeReduced=(on:()=>void)=>{const m=window.matchMedia?.(REDUCED);m?.addEventListener?.('change',on);return()=>m?.removeEventListener?.('change',on);};
const reducedNow=()=>!!window.matchMedia?.(REDUCED).matches;

/** '조금 어렵게'의 규칙을 첫 동작 앞에서 한 번 읽어 주는 시간(초). */
const HARD_INTRO_SECONDS=4;

/** 오늘 수업의 지금 단계로 열렸을 때의 계획: 몇 번, 몇 분, 언제 시작했는지. */
export interface LowLesson {rounds:number;minutes:number;startedAt:number}
interface Props {play:LowPlayDef;lesson?:LowLesson;onExit?:()=>void;enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}

/**
 * 1~2학년 놀이 화면: 한 화면에 동작 하나. 큰 그림과 짧은 말만 두고, 소리로 읽어 준다.
 * 동작마다 '먼저 봐요'(그림 보기) → '같이 해요'(따라 하기) 순서로 저절로 넘어가고, 선생님은 멈춤·다음만 누른다.
 * '얼음!'은 미리 보여 주지 않고 바로 멈추게 한다. 앉아서 하면 말도 앉아서 하는 말로 바꾼다.
 * 한 번은 2~3분이라, 수업 중이면 계획한 횟수를 알려 주고 '조금 어렵게 한 번 더'를 먼저 권한다.
 */
export function LowPlay({play,lesson,onExit,enqueueAction}:Props){
 const [phase,setPhase]=useState<Phase>('intro'),[index,setIndex]=useState(0),[elapsed,setElapsed]=useState(0);
 const [paused,setPaused]=useState(false),[seated,setSeated]=useState(false),[slow,setSlow]=useState(false);
 // 해 본 동작은 한 번 더 해도 이어서 모은다. round는 끝까지 마친 횟수, spent는 이 단계에서 지난 시간(ms).
 const startedAt=lesson?.startedAt;
 const [before]=useState(()=>loadLowRounds(play.id,startedAt));
 const [done,setDone]=useState<ReadonlySet<number>>(()=>new Set(before.done)),[round,setRound]=useState(before.rounds),[hard,setHard]=useState(false),[spent,setSpent]=useState(0),[recorded,setRecorded]=useState(before.recorded);
 // 새로고침 이어 하기: 하던 동작이 이 탭에 남아 있으면 첫 화면에서 고를 수 있다(횟수는 오늘 수업이면 lowRounds가 센다).
 const [resume,setResume]=useState(()=>loadPlay(play.id,s=>parseLowResume(s,play.steps.length)));
 // 그림은 단계·구간이 바뀌거나 다시 볼 때마다 처음부터 시작한다(세는 동작이 말과 어긋나지 않게).
 const [shown,setShown]=useState(0);
 const still=useSyncExternalStore(subscribeReduced,reducedNow,()=>false);
 const classroomPaused=useActivityPause(),stopped=paused||classroomPaused;
 const voice=useTvVoice({paused:stopped});
 const {say:speak,stop:stopVoice}=voice,voiceOn=voice.prefs.on&&(voice.status==='ok'||voice.status==='unknown');
 const tone=play.calm?'calm' as const:'normal' as const;
 const say=useCallback((text:string,opts?:Parameters<typeof speak>[1])=>speak(text,{tone,...opts}),[speak,tone]);
 const words=(s:LowStep)=>seated?{cue:seatedText(s.cue),say:seatedText(s.say)}:{cue:s.cue,say:s.say};
 const moved=useRef(0),submitted=useRef(false),stage=useRef<HTMLHeadingElement>(null);
 const step=play.steps[index],text=words(step),spoken=spokenStep(text.cue,text.say),freeze=isFreezeStep(step),hardIntro=hard&&index===0,last=index===play.steps.length-1,running=phase==='watch'||phase==='do';
 const pace=slow?1.5:1,duration=(phase==='watch'?lowWatchSeconds(step)+(hardIntro?HARD_INTRO_SECONDS:0):step.seconds)*pace*1000;
 const left=Math.max(0,Math.ceil((duration-elapsed)/1000));
 const pack=LOW_PACKS.find(p=>p.id===play.pack)!;
 const goTo=useCallback((next:number)=>{setShown(n=>n+1);setIndex(next);setElapsed(0);setPhase(isFreezeStep(play.steps[next])?'do':'watch');},[play.steps]);
 // 쉬는 놀이는 조용히 끝낸다(팡파르를 울리지 않는다).
 const finish=useCallback(()=>{setPhase('done');setElapsed(0);setPaused(false);setRound(n=>n+1);setRecorded(false);submitted.current=false;if(startedAt!==undefined)setSpent(Date.now()-startedAt);if(play.calm)sfxPop();else sfxFanfare();},[play.calm,startedAt]);
 const start=()=>{unlockAudio();sfxTap();setPaused(false);goTo(0);};
 const resumeRun=()=>{
  if(!resume)return;
  unlockAudio();sfxTap();moved.current=resume.movedMs;setSeated(resume.seated);setSlow(resume.slow);setHard(resume.hard);setDone(d=>new Set([...d,...resume.done]));if(startedAt===undefined)setRound(resume.round);
  setResume(null);setPaused(false);goTo(resume.step);
 };
 useEffect(()=>{
  if(phase==='intro')return;
  if(phase==='done'||(index===0&&round===0))clearPlayResume(play.id);
  else savePlayResume(play.id,index,{done:[...done],round,hard,seated,slow,movedMs:Math.round(moved.current)});
 },[play.id,phase,index,done,round,hard,seated,slow]);
 const again=(harder:boolean)=>{stopVoice();setHard(harder);start();};
 /** 지금 동작을 반 넘게 했으면 '한 동작'으로 친다. */
 const mark=useCallback(()=>{if(phase==='do'&&elapsed>=duration/2)setDone(d=>new Set(d).add(index));},[phase,elapsed,duration,index]);
 const next=()=>{sfxTap();stopVoice();setPaused(false);if(phase==='watch'){setElapsed(0);setPhase('do');return;}mark();if(last)finish();else goTo(index+1);};

 useEffect(()=>{const hide=()=>{if(document.hidden){setPaused(true);stopVoice();}};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[stopVoice]);
 useEffect(()=>{
  if(!running||stopped)return;
  let before=performance.now();
  const timer=window.setInterval(()=>{const now=performance.now(),delta=now-before;before=now;if(document.hidden)return;if(phase==='do')moved.current+=delta;setElapsed(n=>Math.min(duration,n+delta));},100);
  return()=>window.clearInterval(timer);
 },[running,phase,stopped,duration]);
 useEffect(()=>{
  if(!running||stopped||elapsed<duration)return;
  if(phase==='watch'){setElapsed(0);setPhase('do');return;}
  mark();
  if(last)finish();else{sfxPop();goTo(index+1);}
 },[running,phase,stopped,elapsed,duration,last,index,mark,finish,goTo]);
 // 읽어 주기: 먼저 볼 때 큰 글씨와 한 문장, 시작할 때 '같이 해요'(얼음은 그 말만), 끝나면 칭찬 한마디.
 useEffect(()=>{if(phase==='watch'&&!stopped)say(hardIntro?`${play.hard} ${spoken}`:spoken,hardIntro?{long:true}:undefined);},[phase,index,stopped,say,spoken,hardIntro,play.hard]);
 useEffect(()=>{if(phase==='do'&&!stopped)say(freeze?spoken:'같이 해요!');},[phase,index,stopped,say,freeze,spoken]);
 useEffect(()=>{if(phase==='done')say(`참 잘했어요! ${play.question}`,{long:true});},[phase,say,play.question]);
 // 화면이 바뀌면 제목으로 초점을 옮겨 낭독기도 지금 동작을 알 수 있게 한다.
 useEffect(()=>{if(phase!=='intro')stage.current?.focus({preventScroll:phase!=='done'});},[phase,index]);
 // 시작 단추를 누르려고 내려온 만큼 이름과 그림이 위쪽 막대 뒤로 숨었다. 동작이 바뀔 때마다 맨 위(막대 바로 아래)로 맞춘다.
 useEffect(()=>{if(phase==='watch'||phase==='do')window.scrollTo(0,0);},[phase,index]);

 const record=()=>{if(submitted.current)return;submitted.current=true;setRecorded(true);saveLowRounds(play.id,startedAt,{rounds:Math.max(1,round),done:[...done],recorded:true});sfxSuccess();enqueueAction({payload:lowPlayResult(play,{done:done.size,seated,movedMs:moved.current})});};
 const figure=(s:LowStep,title:string,key?:string)=><KidFigure key={key} hold={isFreezeStep(s)} move={seated?SEATED_MOVES[s.say]??s.move:s.move} count={s.count} prop={play.prop} still={still} seated={seated} title={title}/>;
 // 끝까지 한 번 할 때마다 횟수를 적어 둔다(새로고침하거나 다시 열어도 이어서 센다).
 useEffect(()=>{if(phase==='done'&&!recorded)saveLowRounds(play.id,startedAt,{rounds:round,done:[...done],recorded:false});},[phase,recorded,play.id,startedAt,round,done]);
 const gear=lowPlayNeedsGear(play);
 // '오늘 수업' 막대에 알린다: 한 번을 마쳤거나 반 넘게 했으면 막대에서 바로 도장을 찍고 넘어갈 수 있다.
 const canRecord=!recorded&&(round>0||done.size>=play.steps.length/2);
 const live=useRef({record,paused});
 useEffect(()=>{live.current={record,paused};});
 const [bar]=useState(()=>({record:()=>live.current.record(),hold:()=>{if(live.current.paused)return false;setPaused(true);return true;},release:()=>setPaused(false)}));
 useReportLessonActivity(recorded?null:running?{gameId:play.id,phase:'playing',hold:bar.hold,release:bar.release,...(canRecord?{record:bar.record}:{})}:phase==='done'||canRecord?{gameId:play.id,phase:'result',record:bar.record}:null);

 if(phase==='intro')return <section className="low-play" data-low-play={play.id} data-phase="intro" aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow"><span aria-hidden="true">{pack.emoji}</span> {pack.label} · 1~2학년</p><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-intro">
   <div className="low-intro-main">
    <h1 id="low-title" ref={stage} tabIndex={-1}><span aria-hidden="true">{play.emoji}</span> {play.name}</h1>
    {resume&&<PlayResumeCard label={`${resume.round>0?`${resume.round+1}번째 놀이 `:''}${resume.step+1}번째 동작`} onResume={resumeRun} onRestart={()=>{clearPlayResume(play.id);setResume(null);stage.current?.focus({preventScroll:true});}}/>}
    <ol className="low-rules" aria-label="놀이 방법">{play.rules.map((r,i)=><li key={r}><span aria-hidden="true">{i+1}</span>{r}</li>)}</ol>
    {gear&&<p className="low-note"><strong>준비물</strong> {play.equipment.join(' · ')}</p>}
    <button type="button" className={resume?'play-resume-start':'low-start'} onClick={start} data-low-start><StartLabel sub="그림 보고 따라 하기"/></button>
    <div className="low-options" role="group" aria-label="놀이 방법 바꾸기">
     <button type="button" aria-pressed={seated} onClick={()=>setSeated(!seated)} data-low-seated><span aria-hidden="true">🪑</span> 앉아서 하기</button>
     <button type="button" aria-pressed={slow} onClick={()=>setSlow(!slow)} data-low-slow><span aria-hidden="true">🐢</span> 천천히 하기</button>
     <button type="button" onClick={()=>{unlockAudio();say(`${play.name}. ${play.rules.join(' ')}`,{priority:true,force:true,long:true});}}><span aria-hidden="true">🔈</span> 읽어 주기</button>
    </div>
    {seated&&<p className="low-note" role="note">{play.seated}</p>}
    <p className="low-note low-safe"><strong>안전</strong> {play.safety[0]}</p>
   </div>
   <ul className="low-preview" aria-label={`이런 동작을 해요 · ${play.steps.length}가지`}>{play.steps.map((s,i)=><li key={i}><div>{figure(s,words(s).cue)}</div><span><span aria-hidden="true">{s.emoji}</span> {words(s).cue}</span></li>)}</ul>
  </div>
 </section>;

 if(phase==='done'){
  // 계획한 횟수가 남았고 한 번 더 할 시간이 되면(1분까지는 넘어가도 된다) '한 번 더'를 큰 단추로 권한다.
  const more=!!lesson&&round<lesson.rounds&&spent+lowPlaySeconds(play)*pace*1000<=(lesson.minutes+1)*60000;
  const harder=!seated,againLabel=harder&&!play.calm?'조금 어렵게 한 번 더':'한 번 더 하기';
  const againButton=(cls?:string)=><button type="button" className={cls} onClick={()=>again(harder)} data-low-again>{!cls&&<span aria-hidden="true">🔁 </span>}{againLabel}</button>;
  const recordButton=(cls?:string)=><button type="button" className={cls} onClick={record} data-low-record>다 했어요</button>;
  return <section className="low-play" data-low-play={play.id} data-phase="done" aria-labelledby="low-title">
  <div className="low-done">
   <p className="low-done-star" aria-hidden="true">🌟</p>
   <h1 id="low-title" ref={stage} tabIndex={-1}>참 잘했어요!</h1>
   <ul className="low-stickers" aria-label={`해 본 동작 ${done.size}개`}>{play.steps.map((s,i)=><li key={i} data-done={done.has(i)||undefined}><span aria-hidden="true">{s.emoji}</span><span className="sr-only">{words(s).cue} {done.has(i)?'해 봤어요':'다음에 해요'}</span></li>)}</ul>
   <p className="low-question"><span aria-hidden="true">💬</span> {play.question}</p>
   {lesson&&<p className="low-lesson" data-low-rounds>{lesson.rounds}번 가운데 <b>{round}번</b> 했어요 · {Math.max(1,Math.round(spent/60000))}분 지났어요 (계획 {lesson.minutes}분)</p>}
   {more?againButton('low-start'):recordButton('low-start')}
   {harder&&<p className="low-note"><strong>{play.calm?'한 번 더 한다면':'조금 어렵게'}</strong> {play.hard}</p>}
   <div className="low-options">{more?recordButton():againButton()}{onExit&&<button type="button" onClick={onExit}>기록하지 않고 나가기</button>}</div>
  </div>
 </section>;
 }

 const ratio=Math.max(0,Math.min(1,1-elapsed/duration));
 return <section className="low-play" data-low-play={play.id} data-phase={phase} data-low-step={index} data-paused={stopped||undefined} aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow">{play.name}{round>0&&` · ${round+1}번째`}</p><ol className="low-dots" aria-label={`${play.steps.length}가지 가운데 ${index+1}번째`}>{play.steps.map((s,i)=><li key={i} data-state={i<index?'past':i===index?'now':'next'}><span aria-hidden="true">{s.emoji}</span></li>)}</ol><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-stage">
   <div className="low-words">
    <p className="low-badge" role="status">{stopped?'잠깐 멈췄어요':phase==='watch'?'👀 먼저 봐요':freeze?'🧊 그대로 멈춰요':'🙌 같이 해요'}</p>
    <span className="low-emoji" aria-hidden="true">{step.emoji}</span>
    {/* 음성을 끈 채 저절로 넘어갈 때도 낭독기가 새 동작을 읽게, 동작마다 새 제목으로 만든다(초점은 위에서 옮긴다). */}
    <h1 key={voiceOn?'step':index} id="low-title" ref={stage} tabIndex={-1}>{text.cue}</h1>
    <p className="low-say">{text.say}</p>
    {(seated||hard)&&<p className="low-way">{seated?<><span aria-hidden="true">🪑</span> {play.seated}</>:<><span aria-hidden="true">⭐</span> {play.hard}</>}</p>}
   </div>
   <div className="low-figure">{figure(step,`${text.cue} 동작 그림`,`${index}-${phase}-${shown}`)}</div>
   <div className="low-time" data-watch={phase==='watch'||undefined}><i style={{width:`${(ratio*100).toFixed(1)}%`}}/><span>{phase==='watch'?`${left}초 뒤 시작`:`${left}초`}</span></div>
  </div>
  <div className="low-controls">
   <button type="button" disabled={index===0} onClick={()=>{sfxTap();setPaused(false);goTo(index-1);}}>← 이전</button>
   <button type="button" onClick={()=>{sfxTap();stopVoice();setPaused(false);goTo(index);}}><span aria-hidden="true">🔁</span> 다시 보기</button>
   <button type="button" className="low-pause" aria-pressed={paused} onClick={()=>{if(paused){unlockAudio();setShown(n=>n+1);}else stopVoice();setPaused(!paused);}} data-low-pause>{paused?'▶ 이어서':'⏸ 멈춤'}</button>
   <button type="button" className="low-next" onClick={next} data-low-next>{phase==='watch'?'바로 하기 →':last?'끝내기 →':'다음 →'}</button>
  </div>
 </section>;
}
