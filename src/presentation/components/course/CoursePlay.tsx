import {KeepTogether} from '../KeepTogether';
import {useCallback,useEffect,useRef,useState} from 'react';
import {StartRules} from '../StartRules';
import {COURSE_PACKS,courseMinutes,type CourseDef} from '../../../domain/courses/index';
import {courseResult,doneStages} from '../../../domain/courses/courseResult';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import {worksheetsFor} from '../../../domain/worksheets';
import {recordSheet} from '../../../domain/printCatalog';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
import {clearPlayResume,loadPlay,parseCourseResume,savePlayResume} from '../../../application/playResume';
import {sfxCheer,sfxGather,sfxSuccess,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {useStepFocus} from '../../../application/useStepFocus';
import {PlayResumeCard} from '../PlayResumeCard';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {SheetLink} from '../SheetLink';
import {StartLabel} from '../StartLabel';
import {LayoutDiagram} from '../LayoutDiagram';
import {holdNext,justMoved} from '../pressGuard';
import {useReportLessonActivity} from '../todayLessonActivity';
import {WatchTalk} from '../WatchTalk';
import './CoursePlay.css';

type Phase='intro'|'run'|'done';
type Way=''|'easy'|'hard'|'seated';
const WAYS:readonly (readonly [Exclude<Way,''>,string,string])[]=[['easy','🌱','쉽게'],['hard','⭐','어렵게'],['seated','🪑','앉아서']];
const isWay=(v:string):v is Way=>v===''||WAYS.some(([id])=>id===v);
const clock=(seconds:number)=>`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;

interface Props {course:CourseDef;/** 오늘 수업의 다음 단계로 간다. 수업 중일 때만 준다. */ onNext?:()=>void;onExit?:()=>void;
 enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}

/**
 * 단계별 활동 화면: 한 화면에 한 단계. 할 말 두세 줄과 남은 시간만 크게 보인다.
 * 시간이 다 되어도 저절로 넘어가지 않는다. 모둠이 마칠 때까지 기다렸다가 선생님이 '다음 단계'를 누른다.
 * 시계는 실제 시각으로 센다: 밖에서 화면을 껐다 켜도 지난 시간이 맞는다.
 */
export function CoursePlay({course,onNext,onExit,enqueueAction}:Props){
 const {stages}=course,pack=COURSE_PACKS.find(p=>p.id===course.pack)!;
 // 가장 긴 단계가 중심 놀이다. 규칙 바꾸기는 여기에서만 권한다.
 const main=stages.reduce((best,s,i)=>s.minutes>stages[best].minutes?i:best,0);
 const [phase,setPhase]=useState<Phase>('intro'),[index,setIndex]=useState(0),[way,setWay]=useState<Way>(''),[change,setChange]=useState(-1);
 const [paused,setPaused]=useState(false),[recorded,setRecorded]=useState(false);
 const [resume,setResume]=useState(()=>loadPlay(course.id,s=>parseCourseResume(s,stages.length)));
 // 단계마다 지난 시간(ms). since는 지금 세기 시작한 때이고, 멈춰 있으면 없다.
 const spent=useRef<number[]>(stages.map(()=>0)),since=useRef<number|null>(null),chimed=useRef(false),submitted=useRef(false);
 const [now,setNow]=useState(0);
 const title=useRef<HTMLHeadingElement>(null);
 const classroomPaused=useActivityPause(),stopped=paused||classroomPaused;
 const voice=useTvVoice({paused:stopped}),{say,stop:stopVoice}=voice;
 const stage=stages[index],last=index===stages.length-1,ticking=phase==='run'&&!stopped;
 const settle=useCallback(()=>{if(since.current!==null)spent.current[index]+=Date.now()-since.current;since.current=null;},[index]);
 const seconds=()=>spent.current.map(ms=>Math.round(ms/1000));
 const left=Math.ceil(stage.minutes*60-now/1000),over=left<=0;

 useEffect(()=>{
  if(!ticking)return;
  since.current=Date.now();
  const tick=()=>setNow(spent.current[index]+(since.current===null?0:Date.now()-since.current));
  tick();
  const timer=window.setInterval(tick,250);
  return()=>{window.clearInterval(timer);settle();};
 },[ticking,index,settle]);
 // 시간이 다 됐을 때 한 번만 알린다. 넘어가는 것은 선생님이 정한다.
 useEffect(()=>{if(!ticking||!over||chimed.current)return;chimed.current=true;sfxGather();say(last?'시간이 다 됐어요. 하던 것을 마무리해요.':'시간이 다 됐어요. 마치면 다음 단계로 가요.',{after:true});},[ticking,over,last,say]);
 // 단계가 바뀌면 할 말을 읽어 준다.
 const lines=stage.lines.join(' ');
 useEffect(()=>{if(phase==='run')say(`${stage.title}. ${lines}`,{long:true});},[phase,index,stage.title,lines,say]);
 useEffect(()=>{if(phase!=='intro')window.scrollTo(0,0);},[phase,index]);
 useStepFocus(title,`${phase}|${index}`);
 // 이어 하기: 단계가 바뀔 때와 30초마다 적어 둔다.
 const half=Math.floor(now/30000);
 useEffect(()=>{
  if(phase==='intro')return;
  if(phase==='done'){clearPlayResume(course.id);return;}
  savePlayResume(course.id,index,{seconds:spent.current.map((ms,i)=>Math.round((i===index?ms+(since.current===null?0:Date.now()-since.current):ms)/1000)),way});
 },[phase,index,half,way,stopped,course.id]);

 const open=(to:number)=>{chimed.current=spent.current[to]>=stages[to].minutes*60000;setNow(spent.current[to]);setPaused(false);setIndex(to);setPhase('run');};
 const start=()=>{unlockAudio();sfxTap();holdNext();spent.current=stages.map(()=>0);open(0);};
 const resumeRun=()=>{if(!resume)return;unlockAudio();sfxTap();holdNext();spent.current=resume.seconds.map(s=>s*1000);setWay(isWay(resume.way)?resume.way:'');setResume(null);open(resume.step);};
 const move=(to:number)=>{if(justMoved())return;stopVoice();settle();holdNext();if(to>=stages.length){setPhase('done');setPaused(false);sfxCheer();say(course.question,{after:true,long:true});return;}sfxTap();open(to);};
 const again=()=>{if(justMoved())return;stopVoice();submitted.current=false;setRecorded(false);setChange(c=>(c+1)%course.changes.length);start();};
 const record=(confirmed=false)=>{if(submitted.current)return;submitted.current=true;setRecorded(true);settle();sfxSuccess();enqueueAction({payload:courseResult(course,{seconds:seconds(),seated:way==='seated',confirmed})});};
 const live=useRef({record,paused});
 useEffect(()=>{live.current={record,paused};});
 const [bar]=useState(()=>({record:()=>live.current.record(),hold:()=>{if(live.current.paused)return false;setPaused(true);return true;},release:()=>setPaused(false)}));
 // 막대의 '다음 ▶'으로 떠날 때, 중심 놀이를 지났으면 한 것으로 기록한다.
 const past=phase==='done'||(phase==='run'&&index>main);
 useReportLessonActivity(recorded||phase==='intro'?null:phase==='run'?{gameId:course.id,phase:'playing',hold:bar.hold,release:bar.release,...(past?{record:bar.record}:{})}:{gameId:course.id,phase:'result',ownsNext:!!onNext,record:bar.record});

 const wayText=way?course[way]:'';
 const ways=<div className="course-ways" role="group" aria-label="우리 반에 맞게">{WAYS.map(([id,icon,label])=><button key={id} type="button" aria-pressed={way===id} onClick={()=>setWay(way===id?'':id)} data-course-way={id}><span aria-hidden="true">{icon}</span> {label}</button>)}</div>;
 const wayLine=wayText&&<p className="course-way" role="status"><span aria-hidden="true">{WAYS.find(([id])=>id===way)![1]}</span> {wayText}</p>;
 const papers=[...(course.prints??[]).map(id=>({id,title:recordSheet(id)?.title})),...worksheetsFor(course.id)],sheets=papers.length>0&&papers.map(p=><SheetLink key={p.id} id={p.id}>🖨️ {p.title}</SheetLink>);

 if(phase==='intro')return <section className="course-play" data-course-play={course.id} data-phase="intro" aria-labelledby="course-title">
  <header className="course-head"><p><span aria-hidden="true">{pack.emoji}</span> {pack.label} · {courseMinutes(course)}분쯤</p><TvVoiceToggle voice={voice} className="course-voice"/></header>
  <div className="course-intro">
   <div>
    <h1 id="course-title" ref={title} tabIndex={-1}><span aria-hidden="true">{course.emoji}</span> {course.name}</h1>
    {resume&&<PlayResumeCard label={`${resume.step+1}단계 ‘${stages[resume.step].title}’`} stepNext onResume={resumeRun} onRestart={()=>{clearPlayResume(course.id);setResume(null);title.current?.focus({preventScroll:true});}}/>}
    <StartRules className="course-rules" rules={course.rules}/>
    <button type="button" className={resume?'play-resume-start':'course-start'} onClick={start} data-course-start data-step-next={resume?undefined:''}><StartLabel sub="1단계부터 차례로"/></button>
    {ways}{wayLine}
    <p className="course-note"><strong>준비물</strong> <KeepTogether>{course.equipment.join(' / ')}</KeepTogether></p>
    <p className="course-note"><strong>안전</strong> <KeepTogether>{course.safety.join(' ')}</KeepTogether></p>
   </div>
   <div>
    <ol className="course-plan" aria-label="단계">{stages.map((s,i)=><li key={s.title} data-main={i===main||undefined}><b>{i+1}</b><span>{s.title}</span><small>{s.minutes}분</small></li>)}</ol>
    <LayoutDiagram activity={course.id}/>
    {sheets&&<p className="course-prints">{sheets}</p>}
    <details className="course-tip"><summary>선생님이 미리 볼 것</summary><p>{course.tip}</p><p>화면 없이 할 때: {course.noDevice}</p></details>
   </div>
  </div>
 </section>;

 if(phase==='done'){
  const count=doneStages(course,seconds());
  return <section className="course-play" data-course-play={course.id} data-phase="done" aria-labelledby="course-title"><div className="course-done">
   <p className="course-star" aria-hidden="true">{course.emoji}</p>
   <h1 id="course-title" ref={title} tabIndex={-1}>{count?'끝까지 잘 마쳤어요!':'여기까지 볼게요'}</h1>
   <p className="course-question"><span aria-hidden="true">💬</span> {course.question}</p>
   <div className="course-controls">{onNext?<><button type="button" onClick={again} data-course-again>🔁 한 번 더</button><button type="button" className="course-next" onClick={onNext} data-lesson-next="course" data-step-next>다음 ▶</button></>
    :<><button type="button" onClick={again} data-course-again>🔁 한 번 더</button><button type="button" className="course-next" onClick={()=>{if(!justMoved())record(true);}} data-course-record data-step-next>다 했어요</button></>}</div>
   <WatchTalk id={course.id}/>
   <p className="course-note"><strong>한 번 더 한다면</strong> {course.changes[(change+1)%course.changes.length]}</p>
   {!onNext&&onExit&&<button type="button" className="course-quiet" onClick={onExit}>기록하지 않고 나가기</button>}
  </div></section>;
 }

 return <section className="course-play" data-course-play={course.id} data-phase="run" data-course-stage={index} data-over={over||undefined} aria-labelledby="course-title">
  <header className="course-head"><p>{course.name}</p><ol className="course-dots" aria-label={`${stages.length}단계 가운데 ${index+1}단계`}>{stages.map((s,i)=><li key={s.title} data-state={i<index?'past':i===index?'now':'next'}><span aria-hidden="true">{i+1}</span></li>)}</ol><TvVoiceToggle voice={voice} className="course-voice"/></header>
  <div className="course-stage">
   <div className="course-words">
    <h1 id="course-title" key={index} ref={title} tabIndex={-1}>{index+1}. {stage.title}</h1>
    <ol>{stage.lines.map(l=><li key={l}><KeepTogether>{l}</KeepTogether></li>)}</ol>
    {wayLine}
    {index===main&&change>=0&&<p className="course-way" role="status" data-course-change={change}><span aria-hidden="true">🔀</span> 이번엔 {course.changes[change]}</p>}
   </div>
   <div className="course-clock" role="timer" aria-label={over?'시간이 다 됐어요':`남은 시간 ${clock(Math.max(0,left))}`}>
    <strong>{over?'마무리':clock(left)}</strong><span>{stopped?'잠깐 멈췄어요':over?`${clock(-left)} 더 하고 있어요`:`${stage.minutes}분 동안 해요`}</span>
    <i aria-hidden="true"><b style={{width:`${Math.max(0,Math.min(100,left/(stage.minutes*60)*100)).toFixed(1)}%`}}/></i>
   </div>
  </div>
  <div className="course-controls">
   <button type="button" disabled={index===0} onClick={()=>move(index-1)} data-course-back>← 이전 단계</button>
   <button type="button" aria-pressed={paused} onClick={()=>{if(!paused)stopVoice();setPaused(!paused);}} data-course-pause>{paused?'▶ 이어서':'⏸ 멈춤'}</button>
   {index===main&&<button type="button" onClick={()=>{sfxTap();setChange((change+1)%course.changes.length);}} data-course-change-next>🔀 규칙 하나 바꾸기</button>}
   <button type="button" className="course-next" onClick={()=>move(index+1)} data-course-next data-step-next={over?'':'confirm'}>{last?'마치기 →':'다음 단계 →'}</button>
  </div>
  <details className="course-tip"><summary>선생님이 볼 것 · 쉽게 · 어렵게</summary>{stage.watch&&<p><strong>지켜볼 것</strong> {stage.watch}</p>}{ways}<LayoutDiagram activity={course.id}/></details>
 </section>;
}
