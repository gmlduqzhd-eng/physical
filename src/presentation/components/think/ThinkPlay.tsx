import {useCallback,useEffect,useRef,useState} from 'react';
import {THINK_MOVE_SECONDS,thinkMinutes,thinkPack,type ThinkPlayDef} from '../../../domain/think/index';
import {thinkDone,thinkResult} from '../../../domain/think/thinkResult';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import {worksheetsFor} from '../../../domain/worksheets';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
import {sfxCheer,sfxGather,sfxSuccess,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {useStepFocus} from '../../../application/useStepFocus';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {SheetLink} from '../SheetLink';
import {StartLabel} from '../StartLabel';
import {holdNext,justMoved} from '../pressGuard';
import {useReportLessonActivity} from '../todayLessonActivity';
import {BoardPicture,HazardPicture} from './ThinkPictures';
import '../course/CoursePlay.css';
import './ThinkPlay.css';

type Phase='intro'|'find'|'ask'|'why'|'done';
interface Props {play:ThinkPlayDef;/** 오늘 수업의 다음 단계로 간다. 수업 중일 때만 준다. */onNext?:()=>void;onExit?:()=>void;
 enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}

/**
 * 생각 놀이 화면: 장면을 보고 → 답 쪽으로 한 걸음 옮기고 → 까닭을 듣고 몸으로 해 본다.
 * 선생님은 많이 모인 답을 누르거나 '까닭 보기'를 누른다. 고른 답이 알맞지 않아도 틀렸다는 말이나 소리를 내지 않는다.
 */
export function ThinkPlay({play,onNext,onExit,enqueueAction}:Props){
 const {scenes}=play,pack=thinkPack(play);
 const [phase,setPhase]=useState<Phase>('intro'),[index,setIndex]=useState(0),[picked,setPicked]=useState<number|null>(null),[seated,setSeated]=useState(false);
 const [left,setLeft]=useState(THINK_MOVE_SECONDS),[recorded,setRecorded]=useState(false),[held,setHeld]=useState(false);
 const moved=useRef<number[]>(scenes.map(()=>0)),seconds=useRef(0),submitted=useRef(false),title=useRef<HTMLHeadingElement>(null);
 const classroomPaused=useActivityPause(),stopped=held||classroomPaused;
 const voice=useTvVoice({paused:stopped}),{say,stop:stopVoice}=voice;
 const scene=scenes[index],last=index===scenes.length-1,running=phase!=='intro'&&phase!=='done';

 // 1초에 한 번: 지난 시간과 '몸으로 해 봐요'의 남은 시간. 멈춰 있으면 세지 않는다.
 useEffect(()=>{
  if(!running||stopped)return;
  const timer=window.setInterval(()=>{seconds.current+=1;if(phase==='why'){moved.current[index]+=1;setLeft(n=>Math.max(0,n-1));}},1000);
  return()=>window.clearInterval(timer);
 },[running,stopped,phase,index]);
 useEffect(()=>{if(phase==='why'&&left===0)sfxGather();},[phase,left]);
 useEffect(()=>{
  if(phase==='find')say('그림에서 위험한 곳을 찾아 손으로 가리켜요.',{long:true});
  if(phase==='ask')say(`${scene.ask} ${scene.options.map((o,i)=>`${i+1}번, ${o.replace(/[“”🔧🙋]/gu,'')}`).join('. ')}.`,{long:true});
  if(phase==='why')say(`${scene.why} 이제 몸으로 해 봐요. ${scene.move}`,{long:true});
 },[phase,scene,say]);
 useEffect(()=>{if(phase!=='intro')window.scrollTo(0,0);},[phase,index]);
 useStepFocus(title,`${phase}|${index}`);

 const start=()=>{unlockAudio();sfxTap();holdNext();moved.current=scenes.map(()=>0);seconds.current=0;setIndex(0);setPicked(null);setPhase(play.picture?'find':'ask');};
 const ask=(i:number)=>{stopVoice();holdNext();sfxTap();setIndex(i);setPicked(null);setPhase('ask');};
 const reveal=(choice:number|null)=>{if(justMoved())return;stopVoice();holdNext();sfxTap();setPicked(choice);setLeft(THINK_MOVE_SECONDS);setPhase('why');};
 const next=()=>{if(justMoved())return;if(!last){ask(index+1);return;}stopVoice();holdNext();setPhase('done');sfxCheer();say(play.question,{after:true,long:true});};
 const again=()=>{if(justMoved())return;stopVoice();submitted.current=false;setRecorded(false);start();};
 const record=(confirmed=false)=>{if(submitted.current)return;submitted.current=true;setRecorded(true);sfxSuccess();enqueueAction({payload:thinkResult(play,{moved:moved.current,seconds:seconds.current,seated,confirmed})});};
 const live=useRef({record,held});
 useEffect(()=>{live.current={record,held};});
 const hold=useCallback(()=>{if(live.current.held)return false;setHeld(true);return true;},[]),release=useCallback(()=>setHeld(false),[]),recordLive=useCallback(()=>live.current.record(),[]);
 // 막대의 '다음 ▶'으로 떠날 때, 절반을 지났으면 한 것으로 기록한다.
 const past=running&&index>=Math.ceil(scenes.length/2);
 useReportLessonActivity(recorded||phase==='intro'?null:phase==='done'?{gameId:play.id,phase:'result',ownsNext:!!onNext,record:recordLive}:{gameId:play.id,phase:'playing',hold,release,...(past?{record:recordLive}:{})});

 const sheets=worksheetsFor(play.id);
 if(phase==='intro')return <section className="course-play think-play" data-think-play={play.id} data-phase="intro" aria-labelledby="think-title">
  <header className="course-head"><p><span aria-hidden="true">{pack.emoji}</span> {pack.label} · {thinkMinutes(play)}분쯤</p><TvVoiceToggle voice={voice} className="course-voice"/></header>
  <div className="course-intro">
   <div>
    <h1 id="think-title" ref={title} tabIndex={-1}><span aria-hidden="true">{play.emoji}</span> {play.name}</h1>
    <ol className="course-rules" aria-label="규칙">{play.rules.map((r,i)=><li key={r}><span aria-hidden="true">{i+1}</span>{r}</li>)}</ol>
    <p className="course-note"><strong>안전</strong> {play.safety.join(' ')}</p>
    <button type="button" className="course-start" onClick={start} data-think-start data-step-next><StartLabel sub={`장면 ${scenes.length}개를 차례로`}/></button>
    <div className="course-ways" role="group" aria-label="우리 반에 맞게"><button type="button" aria-pressed={seated} onClick={()=>setSeated(!seated)} data-think-seated><span aria-hidden="true">🪑</span> 앉아서</button></div>
    {seated&&<p className="course-way" role="status">{play.seated}</p>}
   </div>
   <div>
    {play.picture&&<HazardPicture place={play.picture}/>}
    {sheets.length>0&&<p className="course-prints">{sheets.map(w=><SheetLink key={w.id} id={w.id}>🖨️ {w.title}</SheetLink>)}</p>}
    <details className="course-tip" open={!play.picture}><summary>선생님이 미리 볼 것</summary><p>점수는 매기지 않아요. 많이 모인 답을 눌러도 되고, 고르지 않고 ‘까닭 보기’를 눌러도 돼요.</p><p>{play.tip}</p><p>화면 없이 할 때: {play.noDevice}</p></details>
   </div>
  </div>
 </section>;

 if(phase==='done')return <section className="course-play think-play" data-think-play={play.id} data-phase="done" aria-labelledby="think-title"><div className="course-done">
  <p className="course-star" aria-hidden="true">{play.emoji}</p>
  <h1 id="think-title" ref={title} tabIndex={-1}>{thinkDone(play,moved.current)?'생각하고 움직였어요!':'여기까지 볼게요'}</h1>
  <p className="course-question"><span aria-hidden="true">💬</span> {play.question}</p>
  <div className="course-controls"><button type="button" onClick={again} data-think-again>🔁 한 번 더</button>{onNext?<button type="button" className="course-next" onClick={onNext} data-lesson-next="think" data-step-next>다음 ▶</button>:<button type="button" className="course-next" onClick={()=>{if(!justMoved())record(true);}} data-think-record data-step-next>다 했어요</button>}</div>
  {!onNext&&onExit&&<button type="button" className="course-quiet" onClick={onExit}>기록하지 않고 나가기</button>}
 </div></section>;

 const head=<header className="course-head"><p>{play.name}</p><p aria-label={`장면 ${scenes.length}개 가운데 ${index+1}번째`}>{phase==='find'?'먼저 찾아보기':`${index+1} / ${scenes.length}`}</p><TvVoiceToggle voice={voice} className="course-voice"/></header>;
 if(phase==='find')return <section className="course-play think-play" data-think-play={play.id} data-phase="find" aria-labelledby="think-title">{head}
  <h1 id="think-title" ref={title} tabIndex={-1} className="think-ask">위험한 곳은 어디일까요? 손으로 가리켜요</h1><HazardPicture place={play.picture!}/>
  <div className="course-controls"><button type="button" className="course-next" onClick={()=>{if(!justMoved())ask(0);}} data-think-found data-step-next>하나씩 살펴보기 →</button></div></section>;

 const why=phase==='why',art=play.picture?<HazardPicture place={play.picture} spot={scene.spot}/>:scene.board?<BoardPicture board={scene.board} answer={why?scene.answer:undefined}/>:<p className="think-emoji" aria-hidden="true">{scene.emoji}</p>;
 return <section className="course-play think-play" data-think-play={play.id} data-phase={phase} data-think-scene={index} aria-labelledby="think-title">{head}
  <div className="think-scene" data-art={play.picture||scene.board?'':undefined}>
   {art}
   <div>
    <h1 id="think-title" ref={title} tabIndex={-1} className="think-ask">{scene.ask}</h1>
    {why?<div className="think-why"><p data-think-answer><strong>{scene.answer===undefined?'여러 답이 될 수 있어요.':`${scene.answer+1}번 · ${scene.options[scene.answer]}`}</strong></p><p>{scene.why}</p>
      <p className="think-move"><span><b>몸으로</b> {scene.move}</span><strong role="timer" aria-label={`남은 시간 ${left}초`}>{left}</strong></p></div>
     :<><ol className="think-options" data-count={scene.options.length}>{scene.options.map((o,i)=><li key={o}><button type="button" onClick={()=>reveal(i)} data-think-option={i}><b>{i+1}</b><span>{o}</span></button></li>)}</ol>
      <p className="think-how">{seated?'손가락으로 번호를 보여 줘요.':scene.options.length===2?'1번은 왼쪽, 2번은 오른쪽으로 한 걸음!':'1번은 왼쪽, 2번은 그대로, 3번은 오른쪽으로 한 걸음!'}</p></>}
   </div>
  </div>
  <div className="course-controls">{why?<><button type="button" onClick={()=>ask(index)} data-think-back>← 장면 다시 보기</button><button type="button" className="course-next" onClick={next} data-think-next data-step-next={left===0?'':'confirm'}>{last?'마치기 →':'다음 장면 →'}</button></>
   :<button type="button" className="course-next" onClick={()=>reveal(null)} data-think-reveal data-step-next>까닭 보기 →</button>}</div>
  {why&&picked!==null&&picked!==scene.answer&&scene.answer!==undefined&&<p className="think-how" role="status">{picked+1}번을 고른 까닭도 들어 봐요.</p>}
 </section>;
}
