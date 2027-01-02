import {useEffect,useMemo,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {SCREEN} from '../domain/glossary';
import {PhonePlayIcon} from './components/PhonePlayIcon';
import {SoloStampCard} from './components/SoloStampCard';
import {MoveFigureView} from './components/MoveFigure';
import {BREATH_SECONDS,SOLO_COOLDOWN,SOLO_WARMUP,courseMission,courseSeconds,levelHow,moveSpeech,type CourseMove} from '../domain/soloCourse';
import {SOLO_FEEL_TEXT,SOLO_LEVEL_TEXT,finishCourse,localDay,nextLevelLine,stampedOn,type SoloFeel,type SoloLevel} from '../domain/soloStamps';
import {useTvVoice} from '../application/useTvVoice';
import {sfxChange,sfxGo,sfxPop,sfxStop,sfxSuccess,unlockAudio} from '../application/soundEffects';
import {SaveFailed} from './components/SaveFailed';
import {useStorageWatch} from '../application/storageSync';
import {useWakeLock} from '../application/useWakeLock';
import {SOLO_LOG_KEY,clearSoloLog,readCourseProgress,readSoloLog,writeCourseProgress,writeSoloLog,type CourseStep} from '../application/soloStampsStore';
import './SoloToday.css';

const STEP_LIST:{id:CourseStep;label:string}[]=[
 {id:'warmup',label:`준비운동 ${courseSeconds(SOLO_WARMUP)/60}분`},
 {id:'mission',label:'오늘의 미션'},
 {id:'cooldown',label:`숨 고르기 ${SOLO_COOLDOWN.seconds}초`},
 {id:'feel',label:'어땠어요?'},
];

/**
 * 동작을 차례로 세어 주는 타이머. 시간이 끝나면 다음 동작으로 넘어가고, 언제든 다음 단계로 갈 수 있다.
 * 시작은 짧은 호루라기, 끝은 긴 호루라기이고, 동작이 바뀌면 어떻게 하는지를 읽어 준다(음성 안내를 끄면 손뼉 소리로 알린다).
 * 숨 고르기(breath)는 차분하게: 호루라기 없이 말로만 시작하고 끝낸다.
 */
function MoveTimer({moves,breath=false,onDone,next}:{moves:readonly CourseMove[];breath?:boolean;onDone:()=>void;next:string}){
 const [index,setIndex]=useState(0),[startAt,setStartAt]=useState<number|null>(null),[now,setNow]=useState(()=>Date.now()),[finished,setFinished]=useState(false);
 // 잠깐 멈춘 동안 이미 지난 초(이어 하면 그만큼 앞당겨 다시 센다).
 const [pausedAt,setPausedAt]=useState<number|null>(null);
 // 시작하면 동작 그림·남은 초·'잠깐 멈추기'가 한 화면에 들어오게 진행 칸을 화면 안으로 내린다(휴대폰에서 단추가 아래로 밀리지 않게).
 const timerRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(startAt!==null)timerRef.current?.scrollIntoView({block:'nearest'});},[startAt!==null,index]); // eslint-disable-line react-hooks/exhaustive-deps -- 시작·동작이 바뀔 때만
 const voice=useTvVoice();
 /** 읽지 못하면(음성 안내 끔 등) false. */
 const say=(text:string)=>voice.say(text,{priority:true,tone:'calm'});
 /** 움직이기 시작(이어 하기도 같다): 신호를 먼저 내고, 이어서 어떻게 하는지 읽는다. */
 const signalStart=(m:CourseMove)=>{if(!breath)sfxGo();if(!say(moveSpeech(m))&&breath)sfxPop();};
 useEffect(()=>{if(startAt===null)return;const t=window.setInterval(()=>setNow(Date.now()),250);return()=>window.clearInterval(t);},[startAt]);
 const move=moves[index];
 const elapsed=startAt===null?0:Math.max(0,Math.floor((now-startAt)/1000));
 const left=Math.max(0,move.seconds-elapsed);
 useEffect(()=>{
  if(startAt===null||left>0)return;
  if(index<moves.length-1){const t=Date.now();setIndex(index+1);setStartAt(t);setNow(t);if(!say(`이번에는 ${moveSpeech(moves[index+1])}`))sfxChange();}
  else{setStartAt(null);setFinished(true);if(!breath)sfxStop();if(!say(breath?'숨 고르기를 마쳤어요. 수고했어요!':'준비운동 끝! 이제 미션으로 가요.')&&breath)sfxPop();}
 },[left,startAt,index,moves]); // eslint-disable-line react-hooks/exhaustive-deps -- say는 매번 새로 만들어지지만 같은 안내기를 쓴다
 // 시작 단추(손동작) 안에서 소리를 깨우고 첫 동작을 읽는다.
 const start=()=>{unlockAudio();const t=Date.now();setFinished(false);setPausedAt(null);setIndex(0);setStartAt(t);setNow(t);signalStart(moves[0]);};
 // 멈추면 읽던 말도 바로 끊는다.
 const pause=()=>{voice.stop();setPausedAt(elapsed);setStartAt(null);};
 const resume=()=>{unlockAudio();const t=Date.now();setStartAt(t-(pausedAt??0)*1000);setNow(t);setPausedAt(null);signalStart(move);};
 const running=startAt!==null;
 useWakeLock(running); // 폰을 세워 두고 움직이는 동안만 켜 둔다(멈추면 배터리를 아낀다)
 const paused=!running&&pausedAt!==null;
 const breathText=Math.floor(elapsed/BREATH_SECONDS)%2===0?'들이쉬고…':'내쉬고…';
 return <div className="solo-timer" ref={timerRef} data-solo-timer={finished?'done':running?'running':paused?'paused':'ready'}>
  <p className="solo-timer-name">{move.name}{moves.length>1&&<span className="solo-timer-count"> {index+1}/{moves.length}</span>}</p>
  <p className="solo-timer-cue">{move.cue}</p>
  {/* 그림은 동작하는 동안(멈춤 포함)만. 시작 전에는 '▶ 시작'이 첫 화면 안에 있어야 한다. */}
  {move.figure&&(running||paused)&&<div className="solo-timer-figure"><MoveFigureView figure={move.figure} size={100}/></div>}
  <p className="solo-timer-clock" role="timer" aria-live="off">{finished?'끝!':running?(breath?`${breathText} ${left}초`:`${left}초`):paused?`${Math.max(0,move.seconds-(pausedAt??0))}초 · 멈춤`:`${move.seconds}초`}</p>
  {/* 진행 중 큰 단추는 '잠깐 멈추기'. 다음 단계로 넘어가는 단추는 작게 둬서, 다음인 줄 알고 눌러 동작을 건너뛰는 일이 없게 한다. */}
  <div className="solo-actions">
   {finished?<button type="button" className="primary solo-big" onClick={onDone} data-solo-next>잘했어요! {next} ▶</button>
    :running?<><button type="button" className="primary solo-big" onClick={pause} data-solo-pause>⏸ 잠깐 멈추기</button><button type="button" className="solo-ghost" onClick={onDone} data-solo-next>그만하고 {next} ▶</button></>
    :paused?<><button type="button" className="primary solo-big" onClick={resume} data-solo-resume>▶ 이어 하기</button><button type="button" className="solo-ghost" onClick={onDone} data-solo-next>그만하고 {next} ▶</button></>
    :<button type="button" className="primary solo-big" onClick={start} data-solo-start>▶ 시작</button>}
   {!running&&!paused&&!finished&&<button type="button" className="solo-ghost" onClick={onDone} data-solo-skip>건너뛰기</button>}
  </div>
 </div>;
}

/**
 * 오늘의 5분 코스(혼자 해 보기): 준비운동 → 오늘의 미션 → 숨 고르기 → 느낌 고르기 → 도장.
 * 학생 정보 없이 이 기기에만 남는다. 체육 시간 끝 QR(?from=)로 들어오면 그 수업의 활동을 이어 한다.
 */
export function SoloToday(){
 const [params]=useSearchParams();
 const from=params.get('from');
 const day=localDay();
 const mission=useMemo(()=>courseMission(day,from),[day,from]);
 const play=mission.play;
 const [log,setLog]=useState(readSoloLog);
 useStorageWatch(SOLO_LOG_KEY,()=>setLog(readSoloLog()));
 const [progress,setProgress]=useState(()=>readCourseProgress(day,play.id));
 const [result,setResult]=useState<{before:SoloLevel;after:SoloLevel;newStamp:boolean}|null>(null);
 const step=progress.step;
 const save=(patch:Partial<typeof progress>)=>{const next={...progress,...patch};setProgress(next);writeCourseProgress(next);};
 // 단계가 바뀌면 그 단계의 제목으로 초점을 옮긴다(누른 버튼이 사라져 초점이 맨 위로 빠지지 않게, 화면 읽기에도 새 단계가 읽힌다).
 const headRef=useRef<HTMLHeadingElement>(null),moved=useRef(false);
 useEffect(()=>{if(moved.current){moved.current=false;headRef.current?.focus();}},[step]);
 const go=(s:CourseStep)=>{moved.current=true;save({step:s});};
 // 미션을 열면 끝 화면의 '활동 목록으로'가 이 코스로 돌아온다(같은 수업 활동 번호를 그대로 가지고).
 const back=from?`/solo/today?${new URLSearchParams({from})}`:'/solo/today';
 const missionHref=`/solo/play/${play.id}?${new URLSearchParams({returnTo:back})}`;
 const feel=(f:SoloFeel)=>{
  const newStamp=!stampedOn(log,day);
  const next=finishCourse(log,day,f);
  setLog(next);writeSoloLog(next);
  // 오늘 도장을 새로 찍었을 때만 축하한다.
  if(newStamp){unlockAudio();sfxSuccess();}
  setResult({before:log.level,after:next.level,newStamp});
  go('done');
 };
 const restart=()=>{setResult(null);moved.current=true;save({step:'warmup',opened:false});};
 const clear=()=>{if(window.confirm('이 기기의 도장 지도를 모두 지울까요?')){clearSoloLog();setLog(readSoloLog());}};
 const currentIndex=STEP_LIST.findIndex(s=>s.id===step);
 return <FlowShell utilities back="/solo" className="solo-today-page">
  <section className="solo-today" aria-labelledby="solo-today-title" data-solo-step={step} data-solo-mission={play.id}>
   <p className="eyebrow">{SCREEN.solo} · {day.slice(5).replace('-','월 ')}일</p>
   <h1 id="solo-today-title">오늘의 5분 코스</h1>
   <p className="solo-lead">화면이 알려 주는 대로 순서대로 누르기만 하면 돼요.</p>
   {mission.from&&<p className="solo-from" data-solo-from={mission.from}>📺 {mission.from==='same'?'오늘 체육 시간에 한 활동이에요. 한 번 더 해 봐요.':'오늘 체육 시간 활동과 같은 영역의 혼자 놀이예요.'}</p>}
   {step!=='done'&&<ol className="solo-steps" aria-label="코스 순서">{STEP_LIST.map((s,i)=><li key={s.id} aria-current={s.id===step?'step':undefined} className={i<currentIndex?'is-done':''}><span aria-hidden={i<currentIndex||undefined}>{i<currentIndex?'✓':i+1}</span>{i<currentIndex&&<span className="solo-sr">{i+1}</span>}<span className="solo-step-label">. {s.label}</span></li>)}</ol>}

   {step==='warmup'&&<section className="solo-card" aria-label="준비운동">
    <h2 ref={headRef} tabIndex={-1}>🔥 준비운동</h2>
    <p className="solo-safe">주변을 비우고 해요. 아프거나 어지러우면 바로 멈춰요.</p>
    <MoveTimer moves={SOLO_WARMUP} onDone={()=>go('mission')} next="미션으로"/>
   </section>}

   {step==='mission'&&<section className="solo-card" aria-label="오늘의 미션" data-solo-level={log.level}>
    <h2 ref={headRef} tabIndex={-1}><span className="solo-mission-icon" aria-hidden="true"><PhonePlayIcon gameType={play.id} size={40}/></span> {play.name}</h2>
    <p className="solo-goal">{play.goal}</p>
    <ol className="solo-rules">{play.rule3.map(r=><li key={r}>{r}</li>)}</ol>
    <p className="solo-how" data-solo-how><b>오늘의 방법 · {SOLO_LEVEL_TEXT[log.level]}</b> {levelHow(play,log.level)}</p>
    <div className="solo-actions">
     {progress.opened
      ?<><button type="button" className="primary solo-big" onClick={()=>go('cooldown')} data-solo-mission-done>✅ 미션 했어요 · 숨 고르기 ▶</button><Link className="solo-ghost" to={missionHref} data-solo-mission-open>미션 다시 열기</Link></>
      :<><Link className="solo-big" to={missionHref} onClick={()=>save({opened:true})} data-solo-mission-open>▶ 미션 시작</Link><button type="button" className="solo-ghost" onClick={()=>go('cooldown')} data-solo-skip>오늘은 미션 없이 넘어가기</button></>}
    </div>
   </section>}

   {step==='cooldown'&&<section className="solo-card" aria-label="숨 고르기">
    <h2 ref={headRef} tabIndex={-1}>🌙 숨 고르기</h2>
    <MoveTimer moves={[SOLO_COOLDOWN]} breath onDone={()=>go('feel')} next="마치기"/>
   </section>}

   {step==='feel'&&<section className="solo-card" aria-label="어땠어요?">
    <h2 ref={headRef} tabIndex={-1}>오늘 미션, 어땠어요?</h2>
    <p className="solo-lead">고른 느낌으로 다음 미션의 방법을 맞춰 줘요.</p>
    <div className="solo-feels" role="group" aria-label="느낌 고르기">{(Object.keys(SOLO_FEEL_TEXT) as SoloFeel[]).map(f=><button key={f} type="button" onClick={()=>feel(f)} data-solo-feel={f}><span aria-hidden="true">{SOLO_FEEL_TEXT[f].emoji}</span> {SOLO_FEEL_TEXT[f].label}</button>)}</div>
   </section>}

   {step==='done'&&<section className="solo-card solo-done" aria-label="코스 끝" role="status">
    <h2 ref={headRef} tabIndex={-1}>{result?.newStamp===false||(!result&&stampedOn(log,day))?'🙌 오늘 코스를 한 번 더 했어요':'🎉 오늘 도장 쾅!'}</h2>
    {result&&<p className="solo-next" data-solo-next-level={result.after}>{nextLevelLine(result.before,result.after)}</p>}
    <SoloStampCard log={log}/>
    <div className="solo-actions">
     <Link className="solo-big" to="/solo" data-solo-more>다른 활동 더 하기</Link>
     <button type="button" className="solo-ghost" onClick={restart} data-solo-restart>코스 처음부터 다시</button>
    </div>
   </section>}

   {step!=='done'&&<SoloStampCard log={log} compact/>}
   <SaveFailed keys={[SOLO_LOG_KEY]} what="도장을">이 창을 닫으면 오늘 도장이 사라질 수 있어요.</SaveFailed>
   <div className="solo-privacy"><p>도장은 이름 없이 이 기기에만 남아요. 학교에서 여럿이 쓰는 기기라면 다 한 뒤 도장을 지워요.</p><button type="button" className="solo-ghost" onClick={clear} data-solo-clear>도장 지우기</button></div>
  </section>
 </FlowShell>;
}
