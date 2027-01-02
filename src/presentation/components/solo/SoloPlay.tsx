import {KeepTogether} from '../KeepTogether';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {SOLO_KIND_BY_ID} from '../../../domain/solo/index';
import type {SoloGame,SoloOutcome} from '../../../domain/solo/types';
import {addPlay} from '../../../domain/solo/book';
import {growStage} from '../../../domain/solo/growth';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import {localDay} from '../../../domain/soloStamps';
import {changeBook,readBook} from '../../../application/soloBookStore';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
import {useWakeLock} from '../../../application/useWakeLock';
import {useStepFocus} from '../../../application/useStepFocus';
import {sfxFanfare,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {StartLabel} from '../StartLabel';
import {holdNext,justMoved} from '../pressGuard';
import {useReportLessonActivity} from '../todayLessonActivity';
import {DropFigure} from './DropFigure';
import {SOLO_ENGINES} from './soloEngines';
import './SoloPlay.css';

/** 이보다 빨리 끝났으면 몸을 움직였다고 적지 않는다. */
const MOVED_SECONDS=12;
const REDUCED='(prefers-reduced-motion: reduce)';

interface Props {game:SoloGame;/** 혼자 해보기에서 열었다: '다른 놀이'로 첫 화면에 돌아간다. */solo:boolean;/** 수업방 학생 폰: 저절로 보내지 않고 '다 했어요'를 눌러야 기록한다. */pupil?:boolean;
 onNext?:()=>void;onExit?:()=>void;/** 한 번 더: 다음 판도 기록되게 한다. */onAgain?:()=>void;
 enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}

/**
 * 혼자 하는 놀이의 바깥 틀: 시작(물방울의 시범과 말) → 놀이 → 결과와 새 물방울 친구.
 * 결과는 학생이 고른 답과 누른 시간으로만 말한다. 몸을 얼마나 움직였는지는 적지 않는다.
 */
export function SoloPlay({game,solo,pupil=false,onNext,onExit,onAgain,enqueueAction}:Props){
 const Engine=SOLO_ENGINES[game.id],kind=SOLO_KIND_BY_ID.get(game.kind)!;
 const [phase,setPhase]=useState<'intro'|'run'|'done'>('intro'),[round,setRound]=useState(0),[held,setHeld]=useState(false),[demo,setDemo]=useState(0);
 const [outcome,setOutcome]=useState<SoloOutcome|null>(null),[met,setMet]=useState(0),[grew,setGrew]=useState<string|null>(null),[recorded,setRecorded]=useState(false);
 const title=useRef<HTMLHeadingElement>(null),moved=useRef(0),since=useRef<number|null>(null),sent=useRef(false);
 const classroomPaused=useActivityPause(),paused=held||classroomPaused;
 const voice=useTvVoice({paused:phase==='run'&&paused}),{say,stop}=voice;
 const [still]=useState(()=>typeof window!=='undefined'&&!!window.matchMedia?.(REDUCED).matches);
 useWakeLock(phase==='run');
 useStepFocus(title,`${phase}|${round}`,true);
 const ticking=phase==='run'&&!paused;
 useEffect(()=>{
  if(!ticking)return;
  since.current=Date.now();
  return()=>{if(since.current!==null)moved.current+=Date.now()-since.current;since.current=null;};
 },[ticking]);
 // 화면을 가리면 저절로 멈춘다. 돌아와서 '이어서'를 누른다.
 useEffect(()=>{
  if(phase!=='run')return;
  const hide=()=>{if(document.hidden)setHeld(true);};
  document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);
 },[phase]);
 useEffect(()=>{if(phase==='intro')say(game.intro,{long:true});},[phase,game.intro,say]);
 const demos=game.demo.length;
 useEffect(()=>{if(phase!=='intro'||demos<2)return;const t=window.setInterval(()=>setDemo(d=>(d+1)%demos),2200);return()=>window.clearInterval(t);},[phase,demos]);
 useEffect(()=>{if(phase!=='intro')window.scrollTo(0,0);},[phase]);

 const start=()=>{if(phase==='done'&&justMoved())return;unlockAudio();stop();sfxTap();holdNext();moved.current=0;setOutcome(null);setHeld(false);setRound(r=>r+1);if(sent.current){sent.current=false;setRecorded(false);onAgain?.();}setPhase('run');};
 const record=useCallback((result:SoloOutcome)=>{
  if(sent.current)return;sent.current=true;setRecorded(true);
  const seconds=Math.round(moved.current/1000),performed=seconds>=MOVED_SECONDS;
  enqueueAction({payload:{amount:performed?100:0,details:{completion:result.complete?'complete':'partial',participation:performed?'performed':'observed',totalTime:seconds,metrics:result.metrics}}});
 },[enqueueAction]);
 const finish=useCallback((result:SoloOutcome)=>{
  if(since.current!==null){moved.current+=Date.now()-since.current;since.current=null;}
  holdNext();
  const before=growStage(readBook().days.length),book=changeBook(b=>addPlay(b,game.id,localDay())),now=growStage(book.days.length);
  setMet(book.cards[game.id]??1);setGrew(now===before?null:now.name);setOutcome(result);setPhase('done');
  sfxFanfare();say(result.say??result.headline,{after:true,long:true});
  if(!pupil)record(result);
 },[game.id,pupil,record,say]);
 const live=useRef({held});useEffect(()=>{live.current={held};});
 const [bar]=useState(()=>({hold:()=>{if(live.current.held)return false;setHeld(true);return true;},release:()=>setHeld(false)}));
 useReportLessonActivity(phase==='run'?{gameId:game.id,phase:'playing',hold:bar.hold,release:bar.release}:phase==='done'&&!recorded?{gameId:game.id,phase:'result',ownsNext:!!onNext}:null);

 if(phase==='intro')return <section className="solo-play" data-solo-play={game.id} data-phase="intro" aria-labelledby="solo-title">
  <header className="solo-head"><p><span aria-hidden="true">{kind.emoji}</span> {kind.label}</p><TvVoiceToggle voice={voice} className="solo-voice"/></header>
  <div className="solo-intro">
   <div className="solo-hello"><DropFigure still={still} move={game.demo[demo]} look={game.friend} title={`${game.name} 시범을 보이는 물방울`}/></div>
   <div className="solo-start-side">
    <h1 id="solo-title" ref={title} tabIndex={-1}><KeepTogether>{game.name}</KeepTogether></h1>
    <p className="solo-aim"><KeepTogether>{game.goal}</KeepTogether></p>
    {game.gear&&<p className="solo-gear"><span aria-hidden="true">{game.gear.emoji}</span> 준비물 · {game.gear.label}</p>}
    <button type="button" className="solo-go" onClick={start} data-solo-begin data-step-next><StartLabel/></button>
    <button type="button" className="solo-quiet" onClick={()=>{unlockAudio();say(game.intro,{long:true,force:true,priority:true});}} data-solo-hear>🔊 설명 다시 듣기</button>
    <details className="solo-more"><summary>놀이 방법 · 안전</summary><ol>{game.rules.map(r=><li key={r}>{r}</li>)}</ol><p><strong>안전</strong> {game.safety.join(' ')}</p><p><strong>앉아서</strong> {game.seated}</p><p><strong>쉽게</strong> {game.easy}</p><p><strong>어렵게</strong> {game.hard}</p></details>
   </div>
  </div>
 </section>;

 if(phase==='done'&&outcome)return <section className="solo-play" data-solo-play={game.id} data-phase="done" aria-labelledby="solo-title"><div className="solo-end">
  <h1 id="solo-title" ref={title} tabIndex={-1}>{outcome.headline}</h1>
  {outcome.note&&<p className="solo-result-note">{outcome.note}</p>}
  <div className="solo-friend" data-new={met===1||undefined} data-solo-friend={game.id}>
   <div className="solo-friend-figure"><DropFigure still={still} move={game.friend.move} look={game.friend}/></div>
   <div><p className="solo-friend-tag">{met===1?'✨ 새 친구를 만났어요!':`${met}번째 만났어요`}</p><p className="solo-friend-name">{game.friend.name}</p><p>{game.friend.line}</p></div>
  </div>
  {grew&&<p className="solo-grew" data-solo-grew>💧 내 물방울이 ‘{grew}’로 자랐어요!</p>}
  <div className="solo-controls">
   <button type="button" onClick={start} data-solo-again>🔁 한 번 더</button>
   {onNext?<button type="button" className="solo-main" onClick={onNext} data-lesson-next="solo" data-step-next>다음 ▶</button>
    :pupil?<button type="button" className="solo-main" onClick={()=>{if(!justMoved())record(outcome);}} data-solo-record data-step-next>다 했어요</button>
    :<button type="button" className="solo-main" onClick={onExit} data-solo-other data-step-next>{solo?'🃏 다른 놀이':'다 했어요'}</button>}
  </div>
  {solo&&<Link className="solo-book-link" to="/solo/friends" data-solo-book-link>📖 도감에서 친구들 보기</Link>}
  <p className="solo-question"><span aria-hidden="true">💬</span> {game.question}</p>
 </div></section>;

 return <section className="solo-play" data-solo-play={game.id} data-phase="run" data-paused={paused||undefined} aria-label={game.name}>
  <header className="solo-head" data-run><button type="button" className="solo-hold" aria-pressed={held} onClick={()=>{if(!held)stop();setHeld(!held);}} data-solo-hold>{held?'▶ 이어서':'⏸ 멈춤'}</button><TvVoiceToggle voice={voice} className="solo-voice"/></header>
  {held&&<div className="solo-held" role="status"><p>잠깐 멈췄어요</p><button type="button" className="solo-go" onClick={()=>setHeld(false)}>▶ 이어서 하기</button></div>}
  <div inert={held}><Engine key={round} game={game} paused={paused} still={still} say={say} finish={finish}/></div>
 </section>;
}
