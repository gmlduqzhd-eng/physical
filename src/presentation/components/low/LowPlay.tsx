import {useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {LOW_PACKS,LOW_SLOW_PACE,isFreezeStep,lowPlayNeedsGear,lowPlaySeconds,lowWatchSeconds,startsNow,type BearState,type LowPlayDef,type LowStep} from '../../../domain/lowPlays';
import {lowRun,lowRunLength} from '../../../domain/lowRun';
import {SEATED_MOVES,seatedText,spokenStep} from '../../../domain/lowWords';
import {loadLowRounds,saveLowRounds} from '../../../application/lowRounds';
import {lowPlayResult} from '../../../domain/lowPlayResult';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
import {clearPlayResume,loadPlay,parseLowResume,savePlayResume} from '../../../application/playResume';
import {PlayResumeCard} from '../PlayResumeCard';
import {sfxChange,sfxCheer,sfxPop,sfxSuccess,sfxSurprise,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {VOICE_LINES} from '../../../application/voiceLines';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {StartLabel} from '../StartLabel';
import {StartPicture} from '../StartPicture';
import {holdNext,justMoved} from '../pressGuard';
import {useReportLessonActivity} from '../todayLessonActivity';
import {KidFigure} from './KidFigure';
import './LowPlay.css';
import './LowBear.css';

type Phase='intro'|'watch'|'do'|'done';
const REDUCED='(prefers-reduced-motion: reduce)';
const subscribeReduced=(on:()=>void)=>{const m=window.matchMedia?.(REDUCED);m?.addEventListener?.('change',on);return()=>m?.removeEventListener?.('change',on);};
const reducedNow=()=>!!window.matchMedia?.(REDUCED).matches;

/** '조금 어렵게'의 규칙을 첫 동작 앞에서 한 번 읽어 주는 시간(초). */
const HARD_INTRO_SECONDS=4;
/** 설명을 아직 읽고 있으면 따라 할 차례를 이만큼까지만 미룬다(느린 목소리·끝 알림이 없는 기기에서도 멈추지 않게). */
const WATCH_WAIT_MS=5000;
/** 마지막 질문은 앞말이 끝난 뒤에 읽는다. 이만큼 기다려도 안 끝나면 그냥 읽는다. */
const QUESTION_WAIT_MS=8000;

/** 차례와 시간을 섞는 놀이의 이번 판 씨앗. */
const newSeed=()=>Math.floor(Math.random()*2**32);

/** 자는 곰: 곰의 모습마다 위쪽 한마디와 큰 그림 글자. 그림은 새로 그리지 않고 그림 글자와 화면 밝기로만 나타낸다. */
const BEAR:Readonly<Record<BearState,{badge:string;face:string;mark:string;alt:string}>>={
 sleep:{badge:'💤 쿨쿨',face:'🐻',mark:'💤',alt:'곰이 자고 있어요'},
 stir:{badge:'💭 뒤척뒤척',face:'🐻',mark:'💭',alt:'곰이 뒤척여요'},
 awake:{badge:'👀 번쩍',face:'🐻',mark:'👀',alt:'곰이 깼어요'},
};

/** '조금 어렵게' 규칙을 '이번엔 …'으로 이어 읽는다('다음에'로 시작하는 규칙은 때를 나타내는 말이 겹쳐 그대로 읽는다). */
const hardLine=(rule:string)=>/^다음/.test(rule)?rule:`이번엔 ${rule}`;

/** 오늘 수업의 지금 단계로 열렸을 때의 계획: 몇 번, 몇 분, 언제 시작했는지. from은 지난 시간을 세기 시작한 때(끝난 수업을 이어 했으면 이어 한 때). */
export interface LowLesson {rounds:number;minutes:number;startedAt:number;from?:number}
interface Props {play:LowPlayDef;lesson?:LowLesson;
 /** 선생님 화면(오늘 수업·활동 목록)이라 우리 반 도장을 찍는 놀이인지. 혼자 하기와 수업방 학생 폰은 전과 같은 화면을 쓴다. */ stamp?:boolean;
 /** 오늘 수업의 다음 단계로 간다(이 판을 기록하고 도장도 찍는다). 수업 중일 때만 준다. */ onNext?:()=>void;
 onExit?:()=>void;enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}

/**
 * 1~2학년 놀이 화면: 한 화면에 동작 하나. 큰 그림과 짧은 말만 두고, 소리로 읽어 준다.
 * 동작마다 '먼저 봐요'(그림 보기) → '같이 해요'(따라 하기) 순서로 저절로 넘어가고, 선생님은 멈춤·다음만 누른다.
 * '얼음!'은 미리 보여 주지 않고 바로 멈추게 한다: 얼음이 있는 놀이는 다음 그림을 가리고, 차례와 시간을 섞는 놀이(play.mix)는 남은 시간도 가린다. 앉아서 하면 말도 앉아서 하는 말로 바꾼다.
 * 자는 곰(play.bear)은 그림 어린이 대신 곰 그림 글자를 두고, 무대의 밝기로 잠·뒤척임·깸을 알린다(LowBear.css).
 * 한 번은 2~3분이라, 수업 중이면 계획한 횟수를 알려 주고 '한 번 더'(조금 어렵게)를 먼저 권한다.
 */
export function LowPlay({play,lesson,stamp=false,onNext,onExit,enqueueAction}:Props){
 const [phase,setPhase]=useState<Phase>('intro'),[index,setIndex]=useState(0),[elapsed,setElapsed]=useState(0);
 const [paused,setPaused]=useState(false),[seated,setSeated]=useState(false),[slow,setSlow]=useState(false);
 // 해 본 동작은 한 번 더 해도 이어서 모은다. round는 끝까지 마친 횟수, spent는 이 단계에서 지난 시간(ms).
 const startedAt=lesson?.startedAt,from=lesson?.from??startedAt;
 const [before]=useState(()=>loadLowRounds(play.id,startedAt));
 const [done,setDone]=useState<ReadonlySet<number>>(()=>new Set(before.done)),[round,setRound]=useState(before.rounds),[hard,setHard]=useState(false),[spent,setSpent]=useState(0),[recorded,setRecorded]=useState(before.recorded);
 // 새로고침 이어 하기: 하던 동작이 이 탭에 남아 있으면 첫 화면에서 고를 수 있다(횟수는 오늘 수업이면 lowRounds가 센다).
 const [resume,setResume]=useState(()=>loadPlay(play.id,s=>parseLowResume(s,play.steps.length,lowRunLength(play))));
 // 이번 판에 할 동작. 씨앗이 그대로면 다시 그려도 같은 판이고, 시작할 때와 '한 번 더' 할 때 새 씨앗을 쓴다.
 // later: 한 판을 끝낸 뒤의 판인지(자는 곰은 둘째 판부터 속임이 섞인다). 판을 시작할 때만 정해, 끝 화면에서 차례가 바뀌지 않는다.
 const [seed,setSeed]=useState(newSeed),[later,setLater]=useState(false),steps=useMemo(()=>lowRun(play,seed,later?1:0),[play,seed,later]);
 // 그림은 단계·구간이 바뀌거나 다시 볼 때마다 처음부터 시작한다(세는 동작이 말과 어긋나지 않게).
 const [shown,setShown]=useState(0);
 const still=useSyncExternalStore(subscribeReduced,reducedNow,()=>false);
 const classroomPaused=useActivityPause(),stopped=paused||classroomPaused;
 const voice=useTvVoice({paused:stopped});
 const {say:speak,stop:stopVoice,busy:voiceBusy}=voice,voiceOn=voice.prefs.on&&(voice.status==='ok'||voice.status==='unknown');
 const tone=play.calm?'calm' as const:'normal' as const;
 const say=useCallback((text:string,opts?:Parameters<typeof speak>[1])=>speak(text,{tone,...opts}),[speak,tone]);
 const words=(s:LowStep)=>seated?{cue:seatedText(s.cue),say:seatedText(s.say)}:{cue:s.cue,say:s.say};
 const menu=useRef<HTMLDetailsElement>(null),moved=useRef(0),submitted=useRef(false),joined=useRef<number|null>(null),stage=useRef<HTMLHeadingElement>(null);
 const step=steps[index],at=step.at,text=words(step),spoken=spokenStep(text.cue,text.say),freeze=isFreezeStep(step),hardIntro=hard&&index===0,most=done.size>=play.steps.length/2,last=index===steps.length-1,running=phase==='watch'||phase==='do';
 const pace=slow?LOW_SLOW_PACE:1,duration=(phase==='watch'?lowWatchSeconds(step,spoken)+(hardIntro?HARD_INTRO_SECONDS:0):step.seconds)*pace*1000;
 const left=Math.max(0,Math.ceil((duration-elapsed)/1000));
 const pack=LOW_PACKS.find(p=>p.id===play.pack)!;
 const goTo=useCallback((next:number,run=steps)=>{setShown(n=>n+1);setIndex(next);setElapsed(0);setPhase(startsNow(run[next])?'do':'watch');},[steps]);
 // 이번 한 번 동안 해 본 동작이 있는지. 하나도 하지 않고 끝까지 넘기기만 한 것은 '한 번 했어요'로 세지 않는다.
 const tried=useRef(false);
 const finish=useCallback(()=>{holdNext();setPhase('done');setElapsed(0);setPaused(false);if(tried.current)setRound(n=>n+1);tried.current=false;setRecorded(false);submitted.current=false;if(from!==undefined)setSpent(Date.now()-from);},[from]);
 /** 단추로 옮겨 갈 때: '얼음!'으로 가면 얼음 소리가 바로 나므로 단추 소리는 내지 않는다(한 순간에 소리 하나). */
 const jump=(to:number,run=steps)=>{if(!isFreezeStep(run[to]))sfxTap();setPaused(false);goTo(to,run);};
 const start=()=>{const fresh=newSeed();unlockAudio();joined.current=null;tried.current=false;setSeed(fresh);setLater(round>0);jump(0,lowRun(play,fresh,round>0?1:0));};
 const resumeRun=()=>{
  if(!resume)return;
  const old=resume.seed??seed,past=startedAt===undefined?resume.round:round,run=lowRun(play,old,past>0?1:0);
  unlockAudio();joined.current=null;moved.current=resume.movedMs;tried.current=resume.done.length>0;setSeated(resume.seated);setSlow(resume.slow);setHard(resume.hard);setDone(d=>new Set([...d,...resume.done]));if(startedAt===undefined)setRound(resume.round);
  setResume(null);setSeed(old);setLater(past>0);jump(Math.min(resume.step,run.length-1),run);
 };
 useEffect(()=>{
  if(phase==='intro')return;
  if(phase==='done'||(index===0&&round===0))clearPlayResume(play.id);
  else savePlayResume(play.id,index,{done:[...done],round,hard,seated,slow,movedMs:Math.round(moved.current),...(play.mix||play.bear?{seed}:{})});
 },[play.id,play.mix,play.bear,phase,index,done,round,hard,seated,slow,seed]);
 // '끝내기'를 두 번 누르면 그 자리에 온 끝 화면의 단추까지 눌린다. 바로 뒤의 누름은 세지 않는다('다음 ▶'은 lessonNext가 같은 규칙으로 막는다).
 const again=(harder:boolean)=>{if(phase==='done'&&justMoved())return;stopVoice();setHard(harder);start();};
 /** 지금 동작을 반 넘게 했으면 '한 동작'으로 친다. */
 const mark=useCallback(()=>{if(phase==='do'&&elapsed>=duration/2){tried.current=true;setDone(d=>new Set(d).add(at));}},[phase,elapsed,duration,at]);
 // 따라 할 차례와 끝에는 그 신호가 바로 나므로 단추 소리를 겹치지 않는다.
 const next=()=>{stopVoice();setPaused(false);if(phase==='watch'){setElapsed(0);setPhase('do');return;}mark();if(last)finish();else jump(index+1);};

 useEffect(()=>{const hide=()=>{if(document.hidden){setPaused(true);stopVoice();}};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[stopVoice]);
 useEffect(()=>{
  if(!running||stopped)return;
  let before=performance.now();
  const timer=window.setInterval(()=>{const now=performance.now(),delta=now-before;before=now;if(document.hidden)return;if(phase==='do')moved.current+=delta;setElapsed(n=>Math.min(duration,n+delta));},100);
  return()=>window.clearInterval(timer);
 },[running,phase,stopped,duration]);
 useEffect(()=>{
  if(!running||stopped||elapsed<duration)return;
  if(phase==='watch'){
   const go=()=>{setElapsed(0);setPhase('do');};
   if(!voiceBusy()){go();return;}
   // 아직 설명을 읽는 중이면 다 듣고 시작한다(손뼉과 말이 겹치지 않게).
   const from=performance.now(),timer=window.setInterval(()=>{if(voiceBusy()&&performance.now()-from<WATCH_WAIT_MS)return;window.clearInterval(timer);go();},150);
   return()=>window.clearInterval(timer);
  }
  mark();
  if(last){finish();return;}
  // 다음 동작은 말이 알려 준다. 말이 없을 때만 짧은 소리로 바뀐 것을 알린다('얼음!'은 제 소리가 있다).
  if(!voiceOn&&!isFreezeStep(steps[index+1]))sfxPop();
  goTo(index+1);
 },[running,phase,stopped,elapsed,duration,last,index,mark,finish,goTo,voiceBusy,voiceOn,steps]);
 // 읽어 주기: 먼저 볼 때 무엇을 하는지 한 문장. shown은 '다시 보기'를 눌렀을 때 다시 읽게 한다.
 useEffect(()=>{if(phase==='watch'&&!stopped)say(hardIntro?`${hardLine(play.hard)} ${spoken}`:spoken,hardIntro?{long:true}:undefined);},[phase,index,shown,stopped,say,spoken,hardIntro,play.hard]);
 // 따라 할 차례: 첫 동작만 '같이 해요!'라고 말하고 그다음부터는 손뼉 한 번(쉬는 놀이는 부드러운 소리). '얼음!'은 딱 소리가 난 뒤 그 말을 읽는다.
 useEffect(()=>{
  if(phase!=='do'||stopped)return;
  if(freeze){sfxSurprise('freeze');say(spoken);return;}
  // 곰이 뒤척이거나 다시 잠들 때: 곧 다음 말이 나오니 큰 글씨만 짧게 읽는다(말이 없을 때의 소리는 넘어올 때 이미 났다).
  if(step.now){say(text.cue);return;}
  joined.current??=index;
  if(joined.current===index&&say(VOICE_LINES.together))return;
  if(play.calm)sfxPop();else sfxChange();
 },[phase,index,shown,stopped,say,freeze,spoken,play.calm,step.now,text.cue]);
 // 끝: 반 넘게 했을 때만 칭찬하고 손뼉을 친다. 쉬는 놀이는 조용히 말로만 마친다. 질문은 앞말이 끝난 뒤에 따로 읽는다.
 useEffect(()=>{
  if(phase!=='done')return;
  if(!play.calm&&most)sfxCheer();
  if(!say(most?VOICE_LINES.great:'여기까지 해요.')&&(play.calm||!most))sfxPop();
  const from=performance.now(),timer=window.setInterval(()=>{if(voiceBusy()&&performance.now()-from<QUESTION_WAIT_MS)return;window.clearInterval(timer);say(play.question,{after:true,long:true});},200);
  return()=>window.clearInterval(timer);
 },[phase,most,say,voiceBusy,play.calm,play.question]);
 // 화면이 바뀌면 제목으로 초점을 옮겨 낭독기도 지금 동작을 알 수 있게 한다.
 useEffect(()=>{if(phase!=='intro')stage.current?.focus({preventScroll:phase!=='done'});},[phase,index]);
 // 시작 단추를 누르려고 내려온 만큼 이름과 그림이 위쪽 막대 뒤로 숨었다. 동작이 바뀔 때마다 맨 위(막대 바로 아래)로 맞춘다.
 useEffect(()=>{if(phase==='watch'||phase==='do')window.scrollTo(0,0);},[phase,index]);

 const press=()=>{if(!justMoved())record(stamp);};
 const record=(confirmed=false)=>{if(submitted.current)return;submitted.current=true;setRecorded(true);saveLowRounds(play.id,startedAt,{rounds:Math.max(1,round),done:[...done],recorded:true,slow});sfxSuccess();enqueueAction({payload:lowPlayResult(play,{done:done.size,seated,movedMs:moved.current,confirmed})});};
 const figure=(s:LowStep,title:string,key?:string)=><KidFigure key={key} hold={isFreezeStep(s)} move={seated?SEATED_MOVES[s.say]??s.move:s.move} count={s.count} prop={play.prop} still={still} seated={seated} title={title}/>;
 // 끝까지 한 번 할 때마다 횟수와 빠르기를 적어 둔다(새로고침하거나 다시 열어도 이어서 세고, '오늘 수업' 화면도 같은 빠르기로 한 번 더 할지 정한다).
 useEffect(()=>{if(phase==='done'&&!recorded&&done.size>0)saveLowRounds(play.id,startedAt,{rounds:round,done:[...done],recorded:false,slow});},[phase,recorded,play.id,startedAt,round,done,slow]);
 const gear=lowPlayNeedsGear(play);
 // '오늘 수업' 막대에 알린다: 한 번을 마쳤거나 반 넘게 했으면 막대에서 바로 도장을 찍고 넘어갈 수 있다. 한 동작도 하지 않고 넘기기만 했으면 도장을 찍지 않는다.
 const canRecord=!recorded&&done.size>0&&(round>0||done.size>=play.steps.length/2);
 const live=useRef({record,paused});
 useEffect(()=>{live.current={record,paused};});
 const [bar]=useState(()=>({record:()=>live.current.record(),hold:()=>{if(live.current.paused)return false;setPaused(true);return true;},release:()=>setPaused(false)}));
 useReportLessonActivity(recorded?null:running?{gameId:play.id,phase:'playing',hold:bar.hold,release:bar.release,...(canRecord?{record:bar.record}:{})}:phase==='done'||canRecord?{gameId:play.id,phase:'result',ownsNext:phase==='done'&&!!onNext,...(canRecord?{record:bar.record}:{})}:null);

 // 섞는 놀이는 차례가 정해져 있지 않으니 동물을 먼저 모아 보이고 '얼음!'은 한 번만 보인다.
 const preview=play.mix?[...play.steps.filter(s=>!isFreezeStep(s)),play.steps.find(isFreezeStep)!]:play.steps;
 if(phase==='intro')return <section className="low-play" data-low-play={play.id} data-phase="intro" aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow"><span aria-hidden="true">{pack.emoji}</span> {pack.label} · 1~2학년</p><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-intro">
   <div className="low-intro-main">
    <h1 id="low-title" ref={stage} tabIndex={-1}><span aria-hidden="true">{play.emoji}</span> {play.name}</h1>
    {resume&&<PlayResumeCard label={`${resume.round>0?`${resume.round+1}번째 놀이 `:''}${resume.step+1}번째 동작`} stepNext onResume={resumeRun} onRestart={()=>{clearPlayResume(play.id);setResume(null);stage.current?.focus({preventScroll:true});}}/>}
    <ol className="low-rules" aria-label="놀이 방법">{play.rules.map((r,i)=><li key={r}><span aria-hidden="true">{i+1}</span>{r}</li>)}</ol>
    {gear&&<p className="low-note"><strong>준비물</strong> {play.equipment.join(' · ')}</p>}
    <button type="button" className={resume?'play-resume-start':'low-start'} onClick={start} data-low-start data-step-next={resume?undefined:''}><StartLabel sub="그림 보고 따라 하기"/></button>
    <div className="low-options" role="group" aria-label="놀이 방법 바꾸기">
     <button type="button" aria-pressed={seated} onClick={()=>setSeated(!seated)} data-low-seated><span aria-hidden="true">🪑</span> 앉아서 하기</button>
     <button type="button" aria-pressed={slow} onClick={()=>setSlow(!slow)} data-low-slow><span aria-hidden="true">🐢</span> 천천히 하기</button>
     <button type="button" onClick={()=>{unlockAudio();say(`${play.name}. ${play.rules.join(' ')}`,{priority:true,force:true,long:true});}}><span aria-hidden="true">🔈</span> 읽어 주기</button>
    </div>
    {seated&&<p className="low-note" role="note">{play.seated}</p>}
    <p className="low-note low-safe">{!seated&&<StartPicture id={play.id} line={false}/>}<span><strong>안전</strong> {play.safety[0]}</span></p>
   </div>
   <ul className="low-preview" aria-label={`이런 동작을 해요 · ${preview.length}가지`}>{preview.map((s,i)=><li key={i}><div>{figure(s,words(s).cue)}</div><span><span aria-hidden="true">{s.emoji}</span> {words(s).cue}</span></li>)}</ul>
  </div>
 </section>;

 if(phase==='done'){
  // 계획한 횟수가 남았고 한 번 더 할 시간이 되면(1분까지는 넘어가도 된다) '한 번 더'를 큰 단추로 권한다.
  const more=!!lesson&&round<lesson.rounds&&spent+lowPlaySeconds(play)*pace*1000<=(lesson.minutes+1)*60000;
  // 반도 안 하고 넘겼으면 다음으로 가려던 것이다: 수업 중에는 '다음 ▶'을 큰 단추로 둔다.
  const askAgain=more&&(most||!onNext);
  const harder=!seated,againLabel=harder&&!play.calm?'조금 어렵게 한 번 더':'한 번 더 하기';
  const againButton=(cls?:string)=><button type="button" className={cls} onClick={()=>again(harder)} data-low-again data-step-next={cls&&''}>{!cls&&<span aria-hidden="true">🔁 </span>}{againLabel}</button>;
  const recordButton=(cls?:string)=><button type="button" className={cls} onClick={press} data-low-record data-step-next={cls&&''}>다 했어요</button>;
  // 선생님 화면은 단추 두 개뿐이다. 수업 중에는 '다음 ▶'이 도장을 찍고 다음 단계로 간다.
  const twoButtons=()=>{
   const again2=(big:boolean)=><button type="button" className={big?'low-start':undefined} onClick={()=>again(harder)} data-low-again data-step-next={big?'':undefined}><span aria-hidden="true">🔁 </span>한 번 더</button>;
   const go=(big:boolean)=>onNext?<button type="button" className={big?'low-start':undefined} onClick={onNext} data-lesson-next="low" data-step-next={big?'':undefined}>다음 ▶</button>:<button type="button" className={big?'low-start':undefined} onClick={press} data-low-record data-step-next={big?'':undefined}>도장 찍기</button>;
   return <div className="low-pair">{askAgain?again2(true):go(true)}{askAgain?go(false):again2(false)}</div>;
  };
  return <section className="low-play" data-low-play={play.id} data-phase="done" aria-labelledby="low-title">
  <div className="low-done">
   <p className="low-done-star" aria-hidden="true">🌟</p>
   <h1 id="low-title" ref={stage} tabIndex={-1}>{most?'참 잘했어요!':'여기까지 해요'}</h1>
   <ul className="low-stickers" aria-label={`해 본 동작 ${done.size}개`}>{play.steps.map((s,i)=><li key={i} data-done={done.has(i)||undefined}><span aria-hidden="true">{s.emoji}</span><span className="sr-only">{words(s).cue} {done.has(i)?'해 봤어요':'다음에 해요'}</span></li>)}</ul>
   <p className="low-question"><span aria-hidden="true">💬</span> {play.question}</p>
   {lesson&&<p className="low-lesson" data-low-rounds>{lesson.rounds}번 가운데 <b>{round}번</b> 했어요 · {Math.max(1,Math.round(spent/60000))}분 지났어요 (계획 {lesson.minutes}분)</p>}
   {stamp?twoButtons():more?againButton('low-start'):recordButton('low-start')}
   {harder&&<p className="low-note"><strong>{play.calm?'한 번 더 한다면':'조금 어렵게'}</strong> {play.hard}</p>}
   {!stamp?<div className="low-options">{more?recordButton():againButton()}{onExit&&<button type="button" onClick={onExit}>기록하지 않고 나가기</button>}</div>
    :!onNext&&onExit&&<details className="low-more"><summary>더보기</summary><button type="button" onClick={onExit}>기록하지 않고 나가기</button></details>}
  </div>
 </section>;
 }

 // 얼음이 있는 놀이는 다음 그림을 보이지 않는다(점은 지난 것과 지금 것만). 섞는 놀이는 하는 동안 남은 시간도 보이지 않고, 지난 얼음만 센다.
 const mixed=!!(play.mix||play.bear),bear=step.bear&&BEAR[step.bear];
 const hideNext=steps.some(isFreezeStep),secret=mixed&&phase==='do',ices=steps.slice(0,index+1).filter(isFreezeStep).length;
 const dots=steps.map((_,i)=>i).filter(i=>!hideNext||i===index||i<index&&(!mixed||isFreezeStep(steps[i])));
 const ratio=Math.max(0,Math.min(1,1-elapsed/duration));
 const back=<button type="button" disabled={index===0} onClick={()=>{stopVoice();jump(index-1);menu.current?.removeAttribute('open');}}>← 이전</button>;
 const replay=<button type="button" onClick={()=>{stopVoice();jump(index);menu.current?.removeAttribute('open');if(stamp)stage.current?.focus({preventScroll:true});}}><span aria-hidden="true">🔁</span> 다시 보기</button>;
 return <section className="low-play" data-low-play={play.id} data-phase={phase} data-low-step={index} data-paused={stopped||undefined} aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow">{play.name}{round>0&&` · ${round+1}번째`}</p><ol className="low-dots" aria-label={hideNext?`${index+1}번째 동작`:`${steps.length}가지 가운데 ${index+1}번째`}>{dots.map(i=><li key={i} data-state={i<index?'past':i===index?'now':'next'}><span aria-hidden="true">{steps[i].emoji}</span></li>)}</ol><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-stage" data-bear={step.bear}>
   <div className="low-words">
    <p className="low-badge" role="status">{stopped?'잠깐 멈췄어요':phase==='watch'?'👀 먼저 봐요':bear?bear.badge:freeze?'🧊 그대로 멈춰요':'🙌 같이 해요'}</p>
    <span className="low-emoji" aria-hidden="true">{step.emoji}</span>
    {/* 음성을 끈 채 저절로 넘어갈 때도 낭독기가 새 동작을 읽게, 동작마다 새 제목으로 만든다(초점은 위에서 옮긴다). */}
    <h1 key={voiceOn?'step':index} id="low-title" ref={stage} tabIndex={-1}>{text.cue}</h1>
    <p className="low-say">{text.say}</p>
    {(seated||hard)&&<p className="low-way">{seated?<><span aria-hidden="true">🪑</span> {play.seated}</>:<><span aria-hidden="true">⭐</span> {play.hard}</>}</p>}
   </div>
   <div className="low-figure">{bear?<div className="low-bear" role="img" aria-label={bear.alt}><span>{bear.face}</span><span>{bear.mark}</span></div>:figure(step,`${text.cue} 동작 그림`,`${index}-${phase}-${shown}`)}</div>
   <div className="low-time" data-watch={phase==='watch'||undefined}>{secret?<span>{freeze?`${ices}번째 얼음이에요`:play.bear?'언제 깰지 몰라요':'언제 멈출지 몰라요'}</span>:<><i style={{width:`${(ratio*100).toFixed(1)}%`}}/><span>{phase==='watch'?left?`${left}초 뒤 시작`:'곧 시작해요':`${left}초`}</span></>}</div>
  </div>
  <div className="low-controls" data-short={stamp||undefined}>
   {/* 선생님 화면: 늘 쓰는 '멈춤'과 '다음 동작'만 두고, 가끔 쓰는 두 단추는 접어 둔다. */}
   {stamp?<details ref={menu} className="low-menu"><summary>더보기</summary><div>{back}{replay}</div></details>:<>{back}{replay}</>}
   <button type="button" className="low-pause" aria-pressed={paused} onClick={()=>{if(paused){unlockAudio();setShown(n=>n+1);}else stopVoice();setPaused(!paused);}} data-low-pause data-step-next={paused?'':undefined}>{paused?'▶ 이어서':'⏸ 멈춤'}</button>
   <button type="button" className="low-next" onClick={next} data-low-next data-step-next={paused?undefined:last&&phase==='do'?'confirm':''}>{phase==='watch'?'바로 하기 →':last?'끝내기 →':stamp?'다음 동작 →':'다음 →'}</button>
  </div>
 </section>;
}
