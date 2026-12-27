import {useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {LOW_PACKS,lowPlaySeconds,type LowMove} from '../../../domain/lowPlays';
import {WRONG_ROUNDS,WRONG_ROUTINES,WRONG_SECONDS,wrongRounds} from '../../../domain/lowWrong';
import {spokenStep} from '../../../domain/lowWords';
import {loadLowRounds,saveLowRounds} from '../../../application/lowRounds';
import {lowPlayResult} from '../../../domain/lowPlayResult';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
import {sfxCheer,sfxPop,sfxSuccess,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {VOICE_LINES} from '../../../application/voiceLines';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {StartLabel} from '../StartLabel';
import {StartPicture} from '../StartPicture';
import {holdNext,justMoved} from '../pressGuard';
import {useReportLessonActivity} from '../todayLessonActivity';
import {KidFigure} from './KidFigure';
import type {LowPlay} from './LowPlay';
import './LowPlay.css';
import './LowWrongPlay.css';

/** ready: 판 알리기 · step: 동작 보여 주기 · oops: '어?' · claim: '나 맞았는데?' · end: 판 마치기 */
type Mode='ready'|'step'|'oops'|'claim'|'end';
interface At {round:number;step:number;mode:Mode}
const REDUCED='(prefers-reduced-motion: reduce)';
const subscribeReduced=(on:()=>void)=>{const m=window.matchMedia?.(REDUCED);m?.addEventListener?.('change',on);return()=>m?.removeEventListener?.('change',on);};
const reducedNow=()=>!!window.matchMedia?.(REDUCED).matches;
const newSeed=()=>Math.floor(Math.random()*2**32);
const ORDER=['첫','둘째','셋째','넷째'] as const;
/** 마지막 질문은 앞말이 끝난 뒤에 읽는다. 이만큼 기다려도 안 끝나면 그냥 읽는다. */
const QUESTION_WAIT_MS=8000;
const CLAIM={cue:'나 맞았는데?',say:'지금은 틀리지 않았어요.'} as const;

/**
 * '물방울이 이상해!' 화면. 물방울(물빛 옷을 입은 그림 어린이)이 손 씻기·이 닦기를 하나씩 보여 주고 아이들이 따라 한다.
 * 틀린 동작은 아이들이 알아챌 때까지 그대로 보여 준다. 남은 시간은 보이지 않는다(멈춰 있다고 틀린 곳인 줄 알면 놀이가 안 된다).
 * 단추는 하나다: 아이들이 “안 돼!” 하면 누른다. 틀린 곳이면 '어?' 하고 바르게 다시 하고, 아니면 '나 맞았는데?' 하고 이어 간다.
 * 시작·끝 화면과 도장·수업 횟수는 그림 따라 하기 화면(LowPlay)과 같은 규칙이다.
 */
export function LowWrongPlay({play,lesson,stamp=false,onNext,onExit,enqueueAction}:Parameters<typeof LowPlay>[0]){
 const [phase,setPhase]=useState<'intro'|'play'|'done'>('intro'),[at,setAt]=useState<At>({round:0,step:0,mode:'ready'}),[elapsed,setElapsed]=useState(0),[paused,setPaused]=useState(false);
 const startedAt=lesson?.startedAt,from=lesson?.from??startedAt;
 const [before]=useState(()=>loadLowRounds(play.id,startedAt));
 const [done,setDone]=useState<ReadonlySet<number>>(()=>new Set(before.done)),[times,setTimes]=useState(before.rounds),[spent,setSpent]=useState(0),[recorded,setRecorded]=useState(before.recorded);
 // 같은 씨앗이면 다시 그려도 같은 네 판이고, 시작할 때와 '한 번 더' 할 때 새 씨앗을 쓴다.
 const [seed,setSeed]=useState(newSeed),rounds=useMemo(()=>wrongRounds(seed),[seed]);
 const [shown,setShown]=useState(0);
 const still=useSyncExternalStore(subscribeReduced,reducedNow,()=>false);
 const classroomPaused=useActivityPause(),stopped=paused||classroomPaused;
 const voice=useTvVoice({paused:stopped});
 const {say,stop:stopVoice,busy:voiceBusy}=voice;
 const moved=useRef(0),submitted=useRef(false),tried=useRef(false),stage=useRef<HTMLHeadingElement>(null);
 const round=rounds[at.round],step=round.steps[at.step],routine=WRONG_ROUTINES[round.routine],running=phase==='play';
 const most=done.size>=play.steps.length/2,pack=LOW_PACKS.find(p=>p.id===play.pack)!;
 // 틀린 동작은 시간이 다 돼도 넘어가지 않는다.
 const waits=at.mode==='step'&&!!step.wrong,duration=(at.mode==='step'?step.seconds:WRONG_SECONDS[at.mode])*1000;
 const redo=at.mode==='step'&&!!round.steps[at.step-1]?.wrong;
 const go=useCallback((next:At)=>{setAt(next);setElapsed(0);},[]);
 const finish=useCallback(()=>{holdNext();setPhase('done');setElapsed(0);setPaused(false);if(tried.current)setTimes(n=>n+1);tried.current=false;setRecorded(false);submitted.current=false;if(from!==undefined)setSpent(Date.now()-from);},[from]);
 /** 지금 장면을 마치고 다음으로 간다. 바른 동작을 반 넘게 했으면 '한 동작'으로 친다. */
 const advance=useCallback(()=>{
  if(at.mode==='ready'||at.mode==='claim'){go({...at,mode:'step'});return;}
  if(at.mode==='end'){if(at.round<rounds.length-1)go({round:at.round+1,step:0,mode:'ready'});else finish();return;}
  if(at.mode==='step'&&step.at!==undefined&&elapsed>=duration/2){const n=step.at;tried.current=true;setDone(d=>new Set(d).add(n));}
  go(at.step<round.steps.length-1?{...at,step:at.step+1,mode:'step'}:{...at,mode:'end'});
 },[at,rounds.length,round.steps.length,step.at,elapsed,duration,go,finish]);
 const start=()=>{unlockAudio();sfxTap();tried.current=false;setSeed(newSeed());setPaused(false);setPhase('play');go({round:0,step:0,mode:'ready'});};
 const again=()=>{if(phase==='done'&&justMoved())return;stopVoice();start();};
 /** “안 돼!” 했어요: 틀린 동작이면 '어?', 바른 동작이면 '나 맞았는데?'. 다른 장면에서는 다음으로 넘긴다. 연달아 두 번 눌린 것은 한 번으로 친다. */
 const press=()=>{
  if(justMoved())return;
  holdNext();stopVoice();setPaused(false);
  if(at.mode==='step')go({...at,mode:step.wrong?'oops':'claim'});else advance();
 };

 useEffect(()=>{const hide=()=>{if(document.hidden){setPaused(true);stopVoice();}};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[stopVoice]);
 useEffect(()=>{
  if(!running||stopped)return;
  let last=performance.now();
  const timer=window.setInterval(()=>{const now=performance.now(),delta=now-last;last=now;if(document.hidden)return;if(at.mode==='step')moved.current+=delta;setElapsed(n=>Math.min(duration,n+delta));},100);
  return()=>window.clearInterval(timer);
 },[running,stopped,at.mode,duration]);
 useEffect(()=>{if(running&&!stopped&&!waits&&elapsed>=duration)advance();},[running,stopped,waits,elapsed,duration,advance]);
 // 읽어 주기: 장면이 바뀔 때마다 화면의 말을 한 번 읽는다. 틀린 동작도 바른 동작과 똑같이 읽어, 소리로 먼저 알 수 없게 한다.
 useEffect(()=>{
  if(!running||stopped)return;
  const line=at.mode==='ready'?`${ORDER[at.round]} 판, ${routine.label}. 물방울을 잘 보고 따라 해요.`
   :at.mode==='oops'?`어? ${round.steps[at.step].wrong!.fix}`
   :at.mode==='claim'?`${CLAIM.cue} ${CLAIM.say}`
   :at.mode==='end'?round.spot?`고마워요. 이제 바르게 ${round.routine==='hands'?'씻어요':'닦아요'}.`:'다 맞았어요. 이번 판은 틀린 곳이 없었어요.'
   :step.wrong?step.say:spokenStep(step.cue,step.say);
  if(!say(line,at.mode==='ready'?{long:true}:undefined))sfxPop();
 },[running,stopped,at,shown,say,routine.label,round,step]);
 // 끝: 반 넘게 했을 때만 칭찬하고 손뼉을 친다. 질문은 앞말이 끝난 뒤에 따로 읽는다.
 useEffect(()=>{
  if(phase!=='done')return;
  if(most)sfxCheer();
  if(!say(most?VOICE_LINES.great:'여기까지 해요.')&&!most)sfxPop();
  const began=performance.now(),timer=window.setInterval(()=>{if(voiceBusy()&&performance.now()-began<QUESTION_WAIT_MS)return;window.clearInterval(timer);say(play.question,{after:true,long:true});},200);
  return()=>window.clearInterval(timer);
 },[phase,most,say,voiceBusy,play.question]);
 // 화면이 바뀌면 제목으로 초점을 옮겨 낭독기도 지금 장면을 알 수 있게 하고, 맨 위로 맞춘다.
 useEffect(()=>{if(phase!=='intro')stage.current?.focus({preventScroll:phase!=='done'});if(phase==='play')window.scrollTo(0,0);},[phase,at]);

 const stampPress=()=>{if(!justMoved())record(stamp);};
 const record=(confirmed=false)=>{if(submitted.current)return;submitted.current=true;setRecorded(true);saveLowRounds(play.id,startedAt,{rounds:Math.max(1,times),done:[...done],recorded:true});sfxSuccess();enqueueAction({payload:lowPlayResult(play,{done:done.size,seated:false,movedMs:moved.current,confirmed})});};
 useEffect(()=>{if(phase==='done'&&!recorded&&done.size>0)saveLowRounds(play.id,startedAt,{rounds:times,done:[...done],recorded:false});},[phase,recorded,play.id,startedAt,times,done]);
 // '오늘 수업' 막대에 알린다(LowPlay와 같은 규칙): 한 번을 마쳤거나 반 넘게 했으면 막대에서 바로 도장을 찍고 넘어갈 수 있다.
 const canRecord=!recorded&&done.size>0&&(times>0||most);
 const live=useRef({record,paused});
 useEffect(()=>{live.current={record,paused};});
 const [bar]=useState(()=>({record:()=>live.current.record(),hold:()=>{if(live.current.paused)return false;setPaused(true);return true;},release:()=>setPaused(false)}));
 useReportLessonActivity(recorded?null:running?{gameId:play.id,phase:'playing',hold:bar.hold,release:bar.release,...(canRecord?{record:bar.record}:{})}:phase==='done'||canRecord?{gameId:play.id,phase:'result',ownsNext:phase==='done'&&!!onNext,...(canRecord?{record:bar.record}:{})}:null);

 const kid=(move:LowMove,title:string,opts:{pose?:boolean;hold?:boolean;face?:'oh'}={},key?:string)=><KidFigure key={key} move={move} still={still} title={title} {...opts}/>;
 if(phase==='intro'){
  const preview=[{emoji:WRONG_ROUTINES.hands.emoji,cue:WRONG_ROUTINES.hands.label,move:'rubHands' as const},{emoji:WRONG_ROUTINES.teeth.emoji,cue:WRONG_ROUTINES.teeth.label,move:'brushFront' as const},{emoji:'💧',cue:'어?',move:'rubHands' as const,face:'oh' as const}];
  return <section className="low-play low-wrong" data-low-play={play.id} data-phase="intro" aria-labelledby="low-title">
   <header className="low-head"><p className="low-eyebrow"><span aria-hidden="true">{pack.emoji}</span> {pack.label} · 1~2학년</p><TvVoiceToggle voice={voice} className="low-voice"/></header>
   <div className="low-intro">
    <div className="low-intro-main">
     <h1 id="low-title" ref={stage} tabIndex={-1}><span aria-hidden="true">{play.emoji}</span> {play.name}</h1>
     <ol className="low-rules" aria-label="놀이 방법">{play.rules.map((r,i)=><li key={r}><span aria-hidden="true">{i+1}</span>{r}</li>)}</ol>
     <button type="button" className="low-start" onClick={start} data-low-start data-step-next=""><StartLabel sub={`${WRONG_ROUNDS}판 · 틀린 곳 찾기`}/></button>
     <div className="low-options"><button type="button" onClick={()=>{unlockAudio();say(`${play.name} ${play.rules.join(' ')}`,{priority:true,force:true,long:true});}}><span aria-hidden="true">🔈</span> 읽어 주기</button></div>
     <p className="low-note low-safe"><StartPicture id={play.id} line={false}/><span><strong>안전</strong> {play.safety[0]}</span></p>
    </div>
    <ul className="low-preview" aria-label="물방울이 이런 동작을 해요">{preview.map(s=><li key={s.cue}><div>{kid(s.move,s.cue,{pose:true,face:s.face})}</div><span><span aria-hidden="true">{s.emoji}</span> {s.cue}</span></li>)}</ul>
   </div>
  </section>;
 }

 if(phase==='done'){
  // 끝 화면의 단추는 LowPlay와 같다: 계획한 횟수가 남았고 시간이 되면 '한 번 더'를 큰 단추로 권한다.
  const more=!!lesson&&times<lesson.rounds&&spent+lowPlaySeconds(play)*1000<=(lesson.minutes+1)*60000,askAgain=more&&(most||!onNext);
  const againButton=(big:boolean)=><button type="button" className={big?'low-start':undefined} onClick={again} data-low-again data-step-next={big?'':undefined}><span aria-hidden="true">🔁 </span>{stamp?'한 번 더':'한 번 더 하기'}</button>;
  const recordButton=(big:boolean)=><button type="button" className={big?'low-start':undefined} onClick={stampPress} data-low-record data-step-next={big?'':undefined}>{stamp?'도장 찍기':'다 했어요'}</button>;
  const nextButton=(big:boolean)=>onNext?<button type="button" className={big?'low-start':undefined} onClick={onNext} data-lesson-next="low" data-step-next={big?'':undefined}>다음 ▶</button>:recordButton(big);
  return <section className="low-play low-wrong" data-low-play={play.id} data-phase="done" aria-labelledby="low-title">
   <div className="low-done">
    <p className="low-done-star" aria-hidden="true">🌟</p>
    <h1 id="low-title" ref={stage} tabIndex={-1}>{most?'참 잘했어요!':'여기까지 해요'}</h1>
    <ul className="low-stickers" aria-label={`해 본 동작 ${done.size}개`}>{play.steps.map((s,i)=><li key={i} data-done={done.has(i)||undefined}><span aria-hidden="true">{s.emoji}</span><span className="sr-only">{s.cue} {done.has(i)?'해 봤어요':'다음에 해요'}</span></li>)}</ul>
    <p className="low-question"><span aria-hidden="true">💬</span> {play.question}</p>
    {lesson&&<p className="low-lesson" data-low-rounds>{lesson.rounds}번 가운데 <b>{times}번</b> 했어요 · {Math.max(1,Math.round(spent/60000))}분 지났어요 (계획 {lesson.minutes}분)</p>}
    {stamp?<div className="low-pair">{askAgain?againButton(true):nextButton(true)}{askAgain?nextButton(false):againButton(false)}</div>:more?againButton(true):recordButton(true)}
    <p className="low-note"><strong>조금 어렵게</strong> {play.hard}</p>
    {!stamp?<div className="low-options">{more?recordButton(false):againButton(false)}{onExit&&<button type="button" onClick={onExit}>기록하지 않고 나가기</button>}</div>
     :!onNext&&onExit&&<details className="low-more"><summary>더보기</summary><button type="button" onClick={onExit}>기록하지 않고 나가기</button></details>}
   </div>
  </section>;
 }

 const scene=at.mode==='ready'?{badge:`${ORDER[at.round]} 판`,emoji:routine.emoji,cue:routine.label,say:'물방울을 잘 보고 따라 해요.'}
  :at.mode==='oops'?{badge:'💧 물방울이 멈췄어요',emoji:'❓',cue:'어?',say:step.wrong!.fix}
  :at.mode==='claim'?{badge:'💧 물방울이 말해요',emoji:'💧',...CLAIM}
  :at.mode==='end'?round.spot?{badge:'👏 한 판 끝',emoji:'💧',cue:'고마워요',say:`이제 바르게 ${round.routine==='hands'?'씻어요':'닦아요'}.`}:{badge:'👏 한 판 끝',emoji:'⭕',cue:'다 맞았어요',say:'이번 판은 틀린 곳이 없었어요.'}
  :{badge:redo?'⭕ 바르게 다시 해요':'🙌 같이 해요',emoji:step.emoji,cue:step.cue,say:step.say};
 const title=`${scene.cue} 물방울 그림`,key=`${at.round}-${at.step}-${at.mode}-${shown}`;
 const figure=at.mode==='ready'?kid(round.steps[0].move,title,{pose:true},key):at.mode==='oops'?kid(step.move,title,{hold:true,face:'oh'},key):at.mode==='claim'?kid(step.move,title,{pose:true},key):at.mode==='end'?kid('cheer',title,{},key):kid(step.move,title,{},key);
 const ratio=Math.max(0,Math.min(1,1-elapsed/duration));
 return <section className="low-play low-wrong" data-low-play={play.id} data-phase="play" data-wrong-mode={at.mode} data-wrong-round={at.round} data-low-step={at.step} data-paused={stopped||undefined} aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow">{play.name}{times>0&&` · ${times+1}번째`}</p><ol className="low-dots" aria-label={`${rounds.length}판 가운데 ${ORDER[at.round]} 판`}>{rounds.map((r,i)=><li key={i} data-state={i<at.round?'past':i===at.round?'now':'next'}><span aria-hidden="true">{WRONG_ROUTINES[r.routine].emoji}</span></li>)}</ol><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-stage">
   <div className="low-words">
    <p className="low-badge" role="status">{stopped?'잠깐 멈췄어요':scene.badge}</p>
    <span className="low-emoji" aria-hidden="true">{scene.emoji}</span>
    <h1 key={key} id="low-title" ref={stage} tabIndex={-1}>{scene.cue}</h1>
    <p className="low-say">{scene.say}</p>
   </div>
   <div className="low-figure">{figure}</div>
   <div className="low-time">{at.mode==='step'?<span>틀리면 “안 돼!” 하고 팔로 가위표</span>:<><i style={{width:`${(ratio*100).toFixed(1)}%`}}/><span>곧 이어서 해요</span></>}</div>
  </div>
  <div className="low-controls low-wrong-controls">
   <button type="button" className="low-pause" aria-pressed={paused} onClick={()=>{if(paused){unlockAudio();setShown(n=>n+1);}else stopVoice();setPaused(!paused);}} data-low-pause data-step-next={paused?'':undefined}>{paused?'▶ 이어서':'⏸ 멈춤'}</button>
   <button type="button" className="low-next" onClick={press} data-low-next data-wrong-shout={at.mode==='step'||undefined} data-step-next={paused?undefined:''}>{at.mode==='step'?'✋ “안 돼!” 했어요':'다음 →'}</button>
  </div>
 </section>;
}
