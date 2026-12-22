import {useCallback,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {LOW_PACKS,LOW_WATCH_SECONDS,lowPlayNeedsGear,type LowPlayDef} from '../../../domain/lowPlays';
import {lowPlayResult} from '../../../domain/lowPlayResult';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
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

interface Props {play:LowPlayDef;onExit?:()=>void;enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}

/**
 * 1~2학년 놀이 화면: 한 화면에 동작 하나. 큰 그림과 짧은 말만 두고, 소리로 읽어 준다.
 * 동작마다 '먼저 봐요'(그림 보기) → '같이 해요'(따라 하기) 순서로 저절로 넘어가고, 선생님은 멈춤·다음만 누른다.
 */
export function LowPlay({play,onExit,enqueueAction}:Props){
 const [phase,setPhase]=useState<Phase>('intro'),[index,setIndex]=useState(0),[elapsed,setElapsed]=useState(0);
 const [paused,setPaused]=useState(false),[seated,setSeated]=useState(false),[slow,setSlow]=useState(false);
 const [done,setDone]=useState<ReadonlySet<number>>(()=>new Set());
 const still=useSyncExternalStore(subscribeReduced,reducedNow,()=>false);
 const classroomPaused=useActivityPause(),stopped=paused||classroomPaused;
 const voice=useTvVoice({paused:stopped});
 const {say,stop:stopVoice}=voice;
 const moved=useRef(0),submitted=useRef(false),stage=useRef<HTMLHeadingElement>(null);
 const step=play.steps[index],last=index===play.steps.length-1,running=phase==='watch'||phase==='do';
 const pace=slow?1.5:1,duration=(phase==='watch'?LOW_WATCH_SECONDS:step.seconds)*pace*1000;
 const left=Math.max(0,Math.ceil((duration-elapsed)/1000));
 const pack=LOW_PACKS.find(p=>p.id===play.pack)!;
 useReportLessonActivity(running?{gameId:play.id,phase:'playing'}:null);

 const goTo=useCallback((next:number)=>{setIndex(next);setElapsed(0);setPhase('watch');},[]);
 const finish=useCallback(()=>{setPhase('done');setElapsed(0);setPaused(false);sfxFanfare();},[]);
 const start=()=>{unlockAudio();sfxTap();moved.current=0;submitted.current=false;setDone(new Set());setPaused(false);goTo(0);};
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
 // 읽어 주기: 먼저 볼 때 한 문장, 시작할 때 '같이 해요', 끝나면 칭찬 한마디.
 useEffect(()=>{if(phase==='watch'&&!stopped)say(play.steps[index].say,{tone:'normal'});},[phase,index,stopped,say,play.steps]);
 useEffect(()=>{if(phase==='do'&&!stopped)say('같이 해요!',{tone:'normal'});},[phase,index,stopped,say]);
 useEffect(()=>{if(phase==='done')say(`참 잘했어요! ${play.question}`,{long:true});},[phase,say,play.question]);
 // 화면이 바뀌면 제목으로 초점을 옮겨 낭독기도 지금 동작을 알 수 있게 한다.
 useEffect(()=>{if(phase!=='intro')stage.current?.focus({preventScroll:phase!=='done'});},[phase,index]);

 const record=()=>{if(submitted.current)return;submitted.current=true;sfxSuccess();enqueueAction({payload:lowPlayResult(play,{done:done.size,seated,movedMs:moved.current})});};
 const figure=(move:typeof step.move,title:string)=><KidFigure move={move} prop={play.prop} still={still} seated={seated} title={title}/>;
 const gear=lowPlayNeedsGear(play);

 if(phase==='intro')return <section className="low-play" data-low-play={play.id} data-phase="intro" aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow"><span aria-hidden="true">{pack.emoji}</span> {pack.label} · 1~2학년</p><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-intro">
   <div className="low-intro-main">
    <h1 id="low-title"><span aria-hidden="true">{play.emoji}</span> {play.name}</h1>
    <ol className="low-rules" aria-label="놀이 방법">{play.rules.map((r,i)=><li key={r}><span aria-hidden="true">{i+1}</span>{r}</li>)}</ol>
    {gear&&<p className="low-note"><strong>준비물</strong> {play.equipment.join(' · ')}</p>}
    <button type="button" className="low-start" onClick={start} data-low-start><StartLabel sub="그림 보고 따라 하기"/></button>
    <div className="low-options" role="group" aria-label="놀이 방법 바꾸기">
     <button type="button" aria-pressed={seated} onClick={()=>setSeated(!seated)} data-low-seated><span aria-hidden="true">🪑</span> 앉아서 하기</button>
     <button type="button" aria-pressed={slow} onClick={()=>setSlow(!slow)} data-low-slow><span aria-hidden="true">🐢</span> 천천히 하기</button>
     <button type="button" onClick={()=>{unlockAudio();say(`${play.name}. ${play.rules.join(' ')}`,{priority:true,force:true,long:true});}}><span aria-hidden="true">🔈</span> 읽어 주기</button>
    </div>
    {seated&&<p className="low-note" role="note">{play.seated}</p>}
    <p className="low-note low-safe"><strong>안전</strong> {play.safety[0]}</p>
   </div>
   <ul className="low-preview" aria-label={`이런 동작을 해요 · ${play.steps.length}가지`}>{play.steps.map((s,i)=><li key={i}><div>{figure(s.move,s.cue)}</div><span><span aria-hidden="true">{s.emoji}</span> {s.cue}</span></li>)}</ul>
  </div>
 </section>;

 if(phase==='done')return <section className="low-play" data-low-play={play.id} data-phase="done" aria-labelledby="low-title">
  <div className="low-done">
   <p className="low-done-star" aria-hidden="true">🌟</p>
   <h1 id="low-title" ref={stage} tabIndex={-1}>참 잘했어요!</h1>
   <ul className="low-stickers" aria-label={`해 본 동작 ${done.size}개`}>{play.steps.map((s,i)=><li key={i} data-done={done.has(i)||undefined}><span aria-hidden="true">{s.emoji}</span><span className="sr-only">{s.cue} {done.has(i)?'해 봤어요':'다음에 해요'}</span></li>)}</ul>
   <p className="low-question"><span aria-hidden="true">💬</span> {play.question}</p>
   <button type="button" className="low-start" onClick={record} data-low-record>다 했어요</button>
   <div className="low-options"><button type="button" onClick={start}><span aria-hidden="true">🔁</span> 한 번 더 하기</button>{onExit&&<button type="button" onClick={onExit}>기록하지 않고 나가기</button>}</div>
  </div>
 </section>;

 const ratio=Math.max(0,Math.min(1,1-elapsed/duration));
 return <section className="low-play" data-low-play={play.id} data-phase={phase} data-low-step={index} data-paused={stopped||undefined} aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow">{play.name}</p><ol className="low-dots" aria-label={`${play.steps.length}가지 가운데 ${index+1}번째`}>{play.steps.map((s,i)=><li key={i} data-state={i<index?'past':i===index?'now':'next'}><span aria-hidden="true">{s.emoji}</span></li>)}</ol><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-stage">
   <div className="low-words">
    <p className="low-badge" role="status">{stopped?'잠깐 멈췄어요':phase==='watch'?'👀 먼저 봐요':'🙌 같이 해요'}</p>
    <span className="low-emoji" aria-hidden="true">{step.emoji}</span>
    <h1 id="low-title" ref={stage} tabIndex={-1}>{step.cue}</h1>
    <p className="low-say">{step.say}</p>
   </div>
   <div className="low-figure">{figure(step.move,`${step.cue} 동작 그림`)}</div>
   <div className="low-time" data-watch={phase==='watch'||undefined}><i style={{width:`${(ratio*100).toFixed(1)}%`}}/><span>{phase==='watch'?`${left}초 뒤 시작`:`${left}초`}</span></div>
  </div>
  <div className="low-controls">
   <button type="button" disabled={index===0} onClick={()=>{sfxTap();setPaused(false);goTo(index-1);}}>← 이전</button>
   <button type="button" onClick={()=>{sfxTap();stopVoice();setPaused(false);goTo(index);}}><span aria-hidden="true">🔁</span> 다시 보기</button>
   <button type="button" className="low-pause" aria-pressed={paused} onClick={()=>{if(paused)unlockAudio();else stopVoice();setPaused(!paused);}} data-low-pause>{paused?'▶ 이어서':'⏸ 멈춤'}</button>
   <button type="button" className="low-next" onClick={next} data-low-next>{phase==='watch'?'바로 하기 →':last?'끝내기 →':'다음 →'}</button>
  </div>
 </section>;
}
