import {WatchTalk} from './components/WatchTalk';
import {useEffect,useMemo,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {currentClassId,useClassRoster} from '../application/classRosterStore';
import {FlowShell} from './FlowShell';
import {SCREEN} from '../domain/glossary';
import {ClassFeedbackSlot,LessonVote,ProgressSaveFailed} from './components/ClassFeedbackSlot';
import {JUST_MOVED_MS,holdNext,recordLeftPlay,useLessonNext} from './components/lessonNext';
import {TeacherQuickGuide} from './components/TeacherQuickGuide';
import {closedTodayRun,loadTodayRun,saveTodayRun,useStoredTodayRun} from '../application/todayLessonStore';
import {restartTodayRun} from '../application/todayLessonRestart';
import {forgetDroppedRun,rememberDroppedRun,restoreDroppedRun,useDroppedRun} from '../application/todayLessonUndo';
import {loadLowRounds} from '../application/lowRounds';
import {readProgress,useClassProgress} from '../application/classProgressStore';
import {useNow} from '../application/useNow';
import {screenChanged} from '../application/doublePress';
import {LOW_SLOW_PACE} from '../domain/lowPlays';
import {DESK_LAYOUTS} from '../domain/layoutDiagrams';
import {sportForToday} from '../domain/todaySport';
import {lessonPlayId,type ClassProgress} from '../domain/classProgress';
import {lessonMapLine} from '../domain/lessonMapMoment';
import {loadTodayMainStep,loadTodaySettings,loadTodayShuffle,saveTodaySettings,saveTodayShuffle} from '../application/todayLessonPrefs';
import {
 STAGE_LABEL,TODAY_GRADES,TODAY_MINUTES,TODAY_SPACES,TODAY_TEAMS,
 addExtraMain,autoGear,parseTodaySettings,courseTime,stepStatus,localDayKey,todaySeed,bindStagePlays,buildTodayPlan,formatSeconds,isStaleRun,mainCandidates,mainPath,otherMains,recordsSince,runSeconds,stageEmoji,stageMinute,endClockText,lessonOver,lessonPace,lessonPath,lastLessonPlayAt,lowAgain,mainEnough,oneMainOnly,restartLesson,restartText,stageSpent,paceNote,pacedStage,pacedStages,shiftLessonEnd,stageUsed,END_SHIFT_STEP,stageOutcomes,stagePlanText,stageTitle,mainGameLabel,startRun,stagePath,withRecordedExtras,rainCandidates,rainTargets,isShortLesson,isShortRun,isLowStage,lowRoundText,lowStageRounds,planDesks,planGear,lowRainTargets,swapLowToSpace,remainingMinutes,swapToSpace,CLASSROOM_SPACE,parsePlannedLesson,plannedLessonPath,PLANNED_KEYS,MAIN_KIND,historyBefore,mainOf,otherKindStep,stageRounds,swapMainKind,todayPlan,endRun,isPacedStage,keepRun,lastStagePlayAt,leftOverReason,pacedRounds,sameLocalDay,stageRepeat,
 type LeftOverReason,type MainKind,type PlannedLesson,type StageOutcome,type TodayPlan,type TodayRun,type TodaySettings,type TodayStage,
} from '../domain/todayLesson';
import {ClassSwitcher} from './components/ClassSwitcher';
import {ActivitiesOffline} from './components/ActivitiesOffline';
import {OfflineReady} from './components/OfflineReady';
import {UNDO_SECONDS,UndoNotice} from './components/UndoNotice';
import {FollowUpQr} from './components/FollowUpQr';
import {LayoutDiagram} from './components/LayoutDiagram';
import {LowStampBoard} from './components/low/LowStampBoard';
import {LowExtraPlay} from './components/low/LowExtraPlay';
import {TwistPicker} from './components/TwistPicker';
import {useClassTwist} from '../application/classTwistStore';
import {pickedMain,startTwist} from '../domain/classTwist';
import './TodayLesson.css';

/**
 * '오늘 수업' 40분 묶음 화면. 설정은 모두 기본값이 있어 ▶ 한 번이면 시작한다.
 * 단계마다 기존 활동 화면을 그대로 열고, 활동에서 나오면 이 화면으로 돌아와 다음 단계를 보여 준다.
 */
export function TodayLesson(){
 const run=useStoredTodayRun();
 const [params,setParams]=useSearchParams(),cls=useClassRoster().current;
 // '1분 안내 다시 보기'를 누를 때마다 안내 창을 새로 띄운다(주소의 ?guide=1로도 열린다).
 const [guideAgain,setGuideAgain]=useState(0);
 const openGuide=()=>setGuideAgain(n=>n+1);
 const forceGuide=params.get('guide')==='1'||guideAgain>0;
 // 다른 날 남은 수업: 끝난 수업이면 조용히 치우고, 하던 수업이면 이어 할지 묻는다(기본은 새로 짜기).
 const stale=!!run&&isStaleRun(run,Date.now());
 // 여러 차시 계획에서 온 주소인데 다른 수업이 남아 있으면: 끝난 수업은 덮고, 하던 수업이면 어느 것을 할지 묻는다.
 // 이 화면에서 반을 바꿔 반응을 남기는 것은 다른 수업이 아니므로, 들어올 때 고른 반으로 견준다.
 const [openedFor]=useState(currentClassId);
 const planned=parsePlannedLesson(params),other=!!planned&&!!run&&run.planKey!==planKeyOf(planned,openedFor);
 // 처음 화면의 '수업 시작'이나 학년을 적어 둔 주소(?grade=)로 왔으면 새 수업을 하러 온 것이다. 마친 수업의 끝 화면 대신 새 계획을 보여 주고,
 // 다른 학년의 하던 수업이 남아 있으면 어느 것을 할지 묻는다(둘째 반에서 학년을 눌렀는데 앞 반 화면이 나오지 않게).
 // 새 계획을 한 번 본 수업(aside)이나 다른 반의 수업도 그렇다: 다른 화면에 다녀왔다고 앞 반의 끝 화면이 나오고 그 반응이 지금 반에 저장되지 않게.
 // 끝 화면을 건너뛰는 것은 이 화면을 열 때 이미 마쳐 있던 수업뿐이다(이 화면에서 방금 마친 수업의 끝 화면은 늘 보여 준다).
 const [doneBefore]=useState(()=>run?.finishedAt===undefined?undefined:run.startedAt);
 const asked=planned?undefined:gradeInAddress(params),fresh=!planned&&run?.finishedAt!==undefined&&run.startedAt===doneBefore&&(!!asked||params.get('new')==='1'||!!run.aside||(run.cls!==undefined&&run.cls!==openedFor&&run.cls!==cls));
 const otherGrade=!!asked&&!!run&&run.plan.settings.grade!==asked;
 // 앞 시간에 하던 수업이 남았는지는 이 화면을 열 때와 다시 돌아왔을 때만 본다(수업을 띄워 둔 채로 있는데 물음이 끼어들지 않게).
 // 돌아올 때마다 다시 그려, 그사이 날짜가 바뀌었으면 위의 stale도 다시 보게 한다.
 const [left,setLeft]=useState(findLeftOver),[,setLookedAt]=useState(0);
 // 탭이 닫히거나 브라우저가 꺼져 이 탭에는 없는 오늘 수업. 저절로 이어 가지 않고 이어 할지 묻는다.
 const [closed,setClosed]=useState(()=>closedTodayRun()),lost=run?null:closed;
 // 묻는 사이 다른 탭에서 마쳤거나 더 나아갔을 수 있다. 누를 때 다시 읽어 그 수업이 아직 있을 때만 이어 하고, 없으면 지금 있는 것으로 다시 묻는다.
 const latest=()=>{const now=closedTodayRun();if(now&&lost&&recordsSince(now)===recordsSince(lost))return now;setClosed(now);return null;};
 // 처음 화면의 '수업 시작'을 눌렀는데 하던 수업이 이어서 나오면 언제 시작한 몇 학년 수업인지 맨 위에 적는다(앞 반 수업을 우리 반 수업인 줄 알고 이어 하지 않게). 물어본 뒤에 이어 하기를 골랐으면 이미 알고 있으므로 적지 않는다.
 // '지금부터 다시 세기'를 눌러도 남아 있게 recordsSince로 견준다(줄이 사라지며 아래 단추가 손가락 밑으로 올라오지 않게).
 const [resumed]=useState(()=>!planned&&!stale&&!left&&params.get('new')==='1'&&run&&run.finishedAt===undefined?recordsSince(run):undefined);
 useEffect(()=>{
  const again=()=>{if(document.visibilityState!=='hidden'){setLeft(findLeftOver());setClosed(c=>c&&closedTodayRun());setLookedAt(Date.now());}};
  document.addEventListener('visibilitychange',again);window.addEventListener('focus',again);
  return ()=>{document.removeEventListener('visibilitychange',again);window.removeEventListener('focus',again);};
 },[]);
 // 하던 수업을 묻지 않고 바로 이어 보여 줄 때는 새 수업 주소를 비운다. 그대로 두면 이 수업을 마친 뒤 새로고침하거나 뒤로 왔을 때 끝 화면 대신 새 계획이 나온다.
 useEffect(()=>{if(run&&run.finishedAt===undefined&&!stale&&!left&&!otherGrade&&!planned&&NEW_LESSON_KEYS.some(k=>params.has(k)))setParams(without(NEW_LESSON_KEYS),{replace:true});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 이 화면을 열 때 한 번만 본다. 시작하거나 이어 하기를 누른 뒤에 하면 활동으로 넘어가는 주소를 덮어쓴다.
 },[]);
 // '방금 마친 수업 다시 보기'는 그 수업을 한 반을 고르고 있을 때만 보인다(다른 반의 반응으로 저장되지 않게).
 const kind=lost?'closed':!run||(run.finishedAt!==undefined&&(stale||other||fresh))?'setup':stale?'stale':(left||otherGrade)&&run.finishedAt===undefined?'left':other?'planned':run.finishedAt!==undefined?'summary':'stage';
 // 주소는 그대로인데 화면이 바뀌었다: 두 번 누른 둘째 누름이 새 화면의 단추를 누르지 않게 한다.
 useEffect(()=>{screenChanged();},[kind]);
 const view=lost?<LeftOverPrompt run={lost} reason={leftReason(lost)??(asked&&lost.plan.settings.grade!==asked?'grade':'closed')} latest={latest} onDone={()=>setClosed(null)}/>
  :!run||kind==='setup'?<TodaySetup openGuide={openGuide} onBack={()=>setLeft(findLeftOver())} finished={!!run&&!stale&&fresh&&(run.cls===undefined||run.cls===cls)}/>
  :kind==='stale'?<StalePrompt run={run}/>
  :kind==='left'?<LeftOverPrompt run={run} reason={left??'grade'} onDone={()=>setLeft(null)}/>
  :kind==='planned'&&planned?<PlannedPrompt run={run} planned={planned}/>
  :kind==='summary'?<TodaySummary run={run}/>:<TodayStageView run={run} resumed={resumed===recordsSince(run)}/>;
 return <FlowShell utilities className="today-page">
  {forceGuide&&<TeacherQuickGuide key={guideAgain}/>}
  {view}
 </FlowShell>;
}

/** 새 수업을 짜러 온 주소의 꼬리표: 처음 화면의 '수업 시작'('new')과 학년을 적어 둔 주소('grade', 전에 처음 화면의 학년 단추가 열던 주소라 즐겨찾기에 남아 있을 수 있다). */
const NEW_LESSON_KEYS=['grade','new'] as const;
const without=(keys:readonly string[])=>(p:URLSearchParams)=>{const q=new URLSearchParams(p);for(const k of keys)q.delete(k);return q;};
/** 주소에 적힌 학년. 없는 학년이면 없는 것으로 본다(잘못 적힌 주소가 기억해 둔 학년을 바꾸지 않게). */
const gradeInAddress=(params:URLSearchParams)=>TODAY_GRADES.find(g=>g.id===params.get('grade'))?.id;
/** 새 수업을 짜러 온 주소인지: 계획표의 한 차시이거나 처음 화면에서 왔거나. */
const cameToPlan=(params:URLSearchParams)=>!!parsePlannedLesson(params)||NEW_LESSON_KEYS.some(k=>params.has(k));
const focusTitle=(titleId:string)=>{window.requestAnimationFrame(()=>document.getElementById(titleId)?.focus());};
/** 같은 주소에서 화면만 바뀔 때: 맨 위로 올리고 새 제목으로 초점을 옮긴다(휴대폰에서 새 화면이 중간부터 보이지 않게). */
const showFromTop=(titleId:string)=>{window.scrollTo(0,0);focusTitle(titleId);};

/** 하던 수업을 치우고 새로 짜러 간다. 잘못 눌렀을 때 되돌릴 수 있게 잠깐 기억해 둔다. */
function dropRun(run:TodayRun){rememberDroppedRun(run);saveTodayRun(null,run);}
/** 방금 치운 수업 되돌리기. 새 수업을 시작했거나 반을 바꿨거나 시간이 지났으면 보이지 않는다. */
function DroppedRunNotice({onBack}:{onBack:()=>void}){
 const dropped=useDroppedRun(),cls=useClassRoster().current;
 const gone=!!dropped&&(dropped.cls!==cls||Date.now()-dropped.at>=UNDO_SECONDS*1000);
 useEffect(()=>{if(gone)forgetDroppedRun();},[gone]);
 return dropped&&!gone?<DroppedRunUndo key={dropped.at} at={dropped.at} onBack={onBack}/>:null;
}
function DroppedRunUndo({at,onBack}:{at:number;onBack:()=>void}){
 // 다른 화면에 다녀와도 처음 누른 때부터 센 시간만 남긴다.
 const [seconds]=useState(()=>Math.max(1,Math.ceil((at+UNDO_SECONDS*1000-Date.now())/1000)));
 // '새로 짜기'는 화면 맨 아래에 있어서, 맨 위의 되돌리기가 보이게 올린다.
 useEffect(()=>{window.scrollTo(0,0);},[]);
 const undo=()=>{if(!restoreDroppedRun())return;onBack();window.requestAnimationFrame(()=>document.getElementById('today-stage-title')?.focus());};
 return <div className="today-undo" data-today-undo><UndoNotice seconds={seconds} message={`하던 수업을 치웠어요. 잘못 눌렀으면 ${UNDO_SECONDS}초 안에 되돌릴 수 있어요.`} onUndo={undo} onClose={forgetDroppedRun}/></div>;
}

/** 오늘 안에 남은 앞 수업인지: 다른 반을 골랐거나, 계획한 시간이 지난 뒤 한참 아무 일도 없었을 때. */
function findLeftOver():LeftOverReason|null{
 const run=loadTodayRun();
 return run&&leftReason(run);
}
const leftReason=(run:TodayRun)=>leftOverReason(run,{now:Date.now(),cls:currentClassId(),lastPlayAt:lastStagePlayAt(run,readProgress().plays)});
/** 그 수업을 시작한 시각. '지금부터 다시 세기'를 눌렀어도 같은 날이면 처음 시작한 때로 적는다. */
const startedText=(run:TodayRun)=>{const since=recordsSince(run);return new Date(sameLocalDay(since,run.startedAt)?since:run.startedAt).toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'});};
/**
 * 종이 울려 마치지 못한 앞 수업이 남아 있을 때: 새 수업을 권하고, 하던 수업이면 이어 할 수 있게 둔다.
 * closed: 수업 시간 안에 화면이 닫혔다 다시 열린 것이라 이어 하기를 먼저 권한다.
 */
function LeftOverPrompt({run,reason,latest,onDone}:{run:TodayRun;reason:LeftOverReason|'grade'|'closed';/** 이어 하기 직전에 다시 읽은 그 수업. 사라졌으면 null. */latest?:()=>TodayRun|null;onDone:()=>void}){
 const navigate=useNavigate(),[params]=useSearchParams();
 const roster=useClassRoster(),nameOf=(id:string|undefined)=>roster.classes.length>1?roster.classes.find(c=>c.id===id)?.name:undefined;
 const name=nameOf(run.cls),now=reason==='class'?nameOf(roster.current):undefined;
 const from=startedText(run),closed=reason==='closed';
 const restart=()=>{dropRun(run);onDone();};
 const resume=()=>{
  const at=Date.now(),now=latest?latest():run;if(!now)return;
  saveTodayRun(keepRun(now,{now:at,cls:currentClassId(),lastPlayAt:lastStagePlayAt(now,readProgress().plays)}));
  onDone();
  // 계획표의 다른 차시나 다른 학년 주소로 들어왔으면 주소를 비운다(이어 하기를 골랐는데 또 묻지 않게).
  if(cameToPlan(params))navigate('/today',{replace:true});
 };
 return <section className="today-card" aria-labelledby="today-left-title" data-left-over={reason}>
  <p className="eyebrow">오늘 수업</p>
  <h1 id="today-left-title">{closed?'하던 수업이 있어요':'앞 수업이 남아 있어요'}</h1>
  <p className="today-lead">{name?`${name} · `:''}{from}에 시작한 {reason==='grade'?`${TODAY_GRADES.find(g=>g.id===run.plan.settings.grade)?.label} `:''}수업이에요.{closed?' 하던 데서 이어 할 수 있어요.':''} 새 수업을 시작해도 남긴 기록은 그대로 있어요.{now?` 이어 하면 이제부터의 기록은 ${now}에 쌓여요.`:''}</p>
  <button type="button" className="primary today-primary today-big" onClick={closed?resume:restart} autoFocus>{closed?'이어 하기':'✨ 새 수업 시작'}</button>
  <div className="today-row"><button type="button" className="today-secondary" onClick={closed?restart:resume}>{closed?'✨ 새 수업 시작':'이어 하기'}</button></div>
  <StageList plan={run.plan} run={run}/>
 </section>;
}

function StalePrompt({run}:{run:TodayRun}){
 const navigate=useNavigate(),[params]=useSearchParams();
 const day=new Date(run.startedAt).toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'short'});
 const resume=()=>{
  // 지금 고른 반의 수업으로 이어 한다. 그대로 두면 활동을 마치고 돌아왔을 때 앞 수업이 남았다고 또 묻는다.
  const next=keepRun(run,{now:Date.now(),cls:currentClassId()}),p=lessonPath(next);saveTodayRun(next);
  // 돌아보기만 남았으면 여기 그대로 있는다. 계획표의 다른 차시나 다른 학년 주소로 들어왔으면 주소를 비워, 이어 하기를 고른 뒤(뒤로 와도) 또 묻지 않게 한다.
  if(cameToPlan(params))navigate('/today',{replace:true});
  if(p!=='/today')navigate(p);
 };
 return <section className="today-card" aria-labelledby="today-stale-title">
  <p className="eyebrow">오늘 수업</p>
  <h1 id="today-stale-title">{day}에 하던 수업이 남아 있어요</h1>
  <p className="today-lead">오늘은 새 수업을 짜는 것을 권해요. 하던 수업을 이어 하면 {run.index+1}단계({STAGE_LABEL[run.plan.stages[run.index]?.kind??'reflect']})부터 다시 해요.</p>
  <button type="button" className="primary today-primary today-big" onClick={()=>dropRun(run)} autoFocus>✨ 오늘 수업 새로 짜기</button>
  <div className="today-row"><button type="button" className="today-secondary" onClick={resume}>{day} 수업 이어 하기</button></div>
  <StageList plan={run.plan} run={run}/>
 </section>;
}

/** 수업을 하던 중에 계획표의 다른 차시를 열었을 때: 하던 수업을 몰래 지우지 않고 고르게 한다. */
function PlannedPrompt({run,planned}:{run:TodayRun;planned:PlannedLesson}){
 const navigate=useNavigate();
 return <section className="today-card" aria-labelledby="today-planned-title" data-planned-prompt>
  <p className="eyebrow">📅 여러 차시 계획 {planned.no}차시</p>
  <h1 id="today-planned-title">하던 수업이 남아 있어요</h1>
  <p className="today-lead">이어 하면 {run.index+1}단계({STAGE_LABEL[run.plan.stages[run.index]?.kind??'reflect']})부터 해요. {planned.no}차시를 열면 하던 수업은 여기서 끝나요. 남긴 기록은 그대로 있어요.</p>
  <button type="button" className="primary today-primary today-big" onClick={()=>navigate('/today',{replace:true})}>하던 수업 이어 하기</button>
  <div className="today-row"><button type="button" className="today-secondary" onClick={()=>dropRun(run)} data-planned-open>계획한 {planned.no}차시 열기</button></div>
  <StageList plan={run.plan} run={run} paced={pacedStages(run,Date.now())}/>
 </section>;
}

/** 어느 반의 어느 차시인지. 반이 달라도 차시의 씨앗 번호는 같을 수 있어서 주소와 반을 함께 견준다. */
const planKeyOf=(planned:PlannedLesson,cls:string)=>`${cls}|${plannedLessonPath(planned)}`;
const OUTCOME_TEXT:Record<StageOutcome,string>={played:'했어요',passed:'기록 없이 넘겼어요',skipped:'건너뛰었어요'};
/** outcomes: 끝 화면에서만 넘긴다(활동을 실제로 했는지, 열지 않고 넘겼는지). */
/** shown(gameId): '한 판 더' 게임 가운데 실제로 한 것만 단계 이름에 넣는다(없으면 모두). */
/** paced: 진행 중인 수업에서 남은 시간에 맞춘 단계들. 계획과 달라진 단계에는 까닭을 함께 적는다. */
function StageList({plan,run,outcomes,shown,paced}:{plan:TodayPlan;run?:TodayRun;outcomes?:StageOutcome[];shown?:(gameId:string)=>boolean;paced?:TodayStage[]}){
 return <ol className="today-stages" aria-label="오늘 수업 순서">
  {plan.stages.map((s,i)=>{
   const result=run?.results[i],outcome=outcomes?.[i],fit=paced?.[i]??s,note=run&&!result?paceNote(run,s.minutes,fit.minutes):'';
   // 끝 화면에서는 실제 결과(했어요/넘겼어요/건너뛰었어요)가 표시를 정한다: 기록한 뒤 '건너뛰기'로 나간 활동도 ✓.
   const state=outcome?(outcome==='played'?'done':outcome):result?result.status:run&&i===run.index&&run.finishedAt===undefined?'now':'next';
   return <li key={i} data-state={state}>
    <span className="today-stage-no" aria-hidden="true">{state==='passed'?'→':state==='done'?'✓':state==='skipped'?'–':i+1}</span>
    <span className="today-stage-text"><span className="today-stage-kind"><b>{STAGE_LABEL[s.kind]}</b> ·</span> <span className="today-stage-name">{run?stageEmoji(run,i,shown):s.emoji} {run?stageTitle(run,i,shown):s.title}</span>{outcome&&<small className="today-stage-outcome"> · {OUTCOME_TEXT[outcome]}</small>}</span>
    <span className="today-stage-min">{!outcome&&s.kind==='main'&&<MainKindTag id={s.gameId}/>}{result?<>{formatSeconds(result.seconds)}<small> · 계획 {s.minutes}분</small></>:<>{fit.minutes>0&&stagePlanText(fit)}{note&&<small className="today-stage-pace">{fit.minutes>0?` (${note})`:note}</small>}</>}</span>
    {/* 시작하기 전에는 본게임 줄에 챙길 것을 함께 적어, 첫 화면에서 준비물까지 보이게 한다. */}
    {!run&&s.kind==='main'&&<div className="today-stage-gear"><MainGear id={s.gameId}/></div>}
    {!outcome&&<span className="sr-only">{state==='now'?'지금 단계':state==='done'?'마침':state==='skipped'?'건너뜀':'다음 단계'}</span>}
   </li>;
  })}
 </ol>;
}

/** 본게임이 화면 게임인지 공·도구 활동인지 한눈에 보이는 표시. */
/** 공·도구 활동이나 단계별 활동처럼 챙길 것이 있는 본게임인지. */
const needsGear=(id:string|undefined)=>{const kind=mainOf(id)?.kind;return !!kind&&kind!=='screen';};
const kindText=(kind:MainKind)=>`${MAIN_KIND[kind].icon} ${MAIN_KIND[kind].label}`;
function MainKindTag({id}:{id:string|undefined}){
 const main=mainOf(id);
 return main?<span className="today-kind" data-main-kind={main.kind}>{kindText(main.kind)}</span>:null;
}
/** 본게임 아래에 두는 종목 수업 링크 하나. 하던 수업은 그대로 남고, 위쪽 막대로 돌아온다. */
function SportLink({settings,day,history}:{settings:TodaySettings;day:string;history:readonly string[]}){
 const sport=sportForToday(settings.grade,settings.space,day,history);
 return sport?<p className="today-sport">🏅 이 학년·장소에 맞는 종목 수업 <Link to={`/sports/${sport.id}`} data-sport-link={sport.id}>{sport.name} 보기&nbsp;→</Link></p>:null;
}

function TodaySetup({openGuide,onBack,finished}:{openGuide:()=>void;onBack:()=>void;finished:boolean}){
 const navigate=useNavigate();
 // 마지막으로 고른 학년·공간·시간·팀 수를 기억한다(1~2학년 선생님이 매번 바꾸지 않게).
 // 주소에 본게임만 있으면(?main=활동) 그 본게임을 골라 둔다.
 const [params,setParams]=useSearchParams();
 const [own,setOwn]=useState<TodaySettings>(()=>{const saved=loadTodaySettings(),grade=gradeInAddress(params);if(grade)return autoGear(parseTodaySettings({...saved,grade}));const main=params.get('main');return main&&mainCandidates(saved.grade,saved.space,saved.noGear).some(g=>g.id===main)?{...saved,mainId:main}:saved;});
 // 여러 차시 계획에서 온 주소면 그 차시를 계획표와 똑같이 보여 준다(주소에 다 담겨 새로고침해도 그대로).
 const planned=useMemo(()=>parsePlannedLesson(params),[params]);
 const settings=planned?.settings??own;
 // 같은 날·같은 설정이면 계획이 늘 같다. '다른 활동으로'를 눌러야만 바뀐다(그 횟수도 오늘 동안 기억한다).
 const [day,setDay]=useState(()=>localDayKey(Date.now()));
 const [shuffle,setShuffle]=useState(()=>loadTodayShuffle(Date.now()));
 // '화면 게임 ↔ 공·도구 활동' 바꾸기로 넘긴 칸 수(준비·정리운동은 그대로 두고 본게임만 바꾼다).
 // 다른 학년을 적은 주소로 왔으면 이 화면에서 학년을 바꾼 것과 같이 처음부터 센다.
 const [step,setStep]=useState(()=>{const grade=gradeInAddress(params);return grade&&grade!==loadTodaySettings().grade?0:loadTodayMainStep(Date.now());});
 // 공·도구 활동으로 바꾸기 전의 칸 수. 바로 되돌리면 처음 보던 본게임이 다시 나오게 한다.
 const [gearBefore,setGearBefore]=useState<{step:number;settings:TodaySettings}>();
 // 오늘보다 앞서 한 활동만 본다. 오늘 한 판을 기록해도 오늘 계획은 그대로다.
 const progress=useClassProgress(),history=useMemo(()=>historyBefore(progress.plays,day),[progress,day]);
 // 화면을 자정 넘겨 열어 두었다가 돌아오면 오늘 날짜로 다시 맞춘다(어제 계획이 '오늘 계획'으로 보이지 않게).
 useEffect(()=>{
  const sync=()=>{
   if(document.visibilityState==='hidden')return;
   const now=Date.now(),today=localDayKey(now);
   setDay(prev=>{if(prev===today)return prev;setShuffle(loadTodayShuffle(now));setStep(loadTodayMainStep(now));return today;});
  };
  document.addEventListener('visibilitychange',sync);window.addEventListener('focus',sync);
  return ()=>{document.removeEventListener('visibilitychange',sync);window.removeEventListener('focus',sync);};
 },[]);
 const seed=planned?.seed??todaySeed(day,settings,shuffle);
 // 지난 시간에 우리 반이 고른 판 규칙이 있으면 그 놀이를 본게임으로 잡는다. 계획한 차시이거나, 오늘 본게임을 직접 고르거나 다른 활동으로 바꿨으면 그쪽이 먼저다.
 const ourPick=useClassTwist(useClassRoster().current),ourMain=planned||shuffle||step?undefined:pickedMain(ourPick,settings)?.id;
 const plan=useMemo(()=>ourMain?{...buildTodayPlan({...settings,mainId:ourMain},seed,{history,shuffle}),settings}:planned?buildTodayPlan(settings,seed):todayPlan(day,settings,shuffle,step,history),[planned,settings,seed,day,shuffle,step,history,ourMain]);
 const mains=mainCandidates(settings.grade,settings.space,settings.noGear),main=mainOf(plan.stages.find(s=>s.kind==='main')?.gameId),ourTwist=planned?undefined:startTwist(ourPick,settings,main?.id);
 const auto:TodaySettings={...settings,mainId:undefined,gearAuto:undefined};
 // 계획표의 주소에는 '준비물을 아직 고르지 않은 기기'라는 표시가 없다. 저장한 설정에서 이어받아, 차시를 열어 장소만 바꿔도 고른 것으로 굳지 않게 한다.
 const mine=():TodaySettings=>planned&&loadTodaySettings().gearAuto?{...settings,gearAuto:true}:settings;
 // 학년·공간을 바꿔 고른 본게임이 맞지 않게 되면 '알아서 골라 주세요'로 돌린다.
 // 계획한 차시를 보다가 바꾸면 그 설정에서 이어서 오늘 수업으로 돌아온다(주소와 '여러 차시 계획' 표시를 함께 지운다).
 const change=(n:TodaySettings)=>{
  saveTodaySettings(n);setOwn(n);
  if(planned)leavePlan();
  // 학년을 적은 주소로 들어왔으면 주소의 학년도 함께 바꾼다(새로고침하거나 뒤로 와도 방금 고른 학년이게).
  else if(params.has('grade')&&params.get('grade')!==n.grade)setParams(p=>{const q=new URLSearchParams(p);q.set('grade',n.grade);return q;},{replace:true});
 };
 // 주소에 적힌 학년은 다음에도 기억한다.
 useEffect(()=>{if(!planned&&gradeInAddress(params)){if(own.grade!==loadTodaySettings().grade)saveTodayShuffle(Date.now(),shuffle);saveTodaySettings(own);}
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 들어올 때 한 번만 저장한다. 그 뒤에 바꾸는 것은 change가 저장한다.
 },[]);
 const leavePlan=()=>setParams(without([...PLANNED_KEYS,...NEW_LESSON_KEYS,'guide']),{replace:true});
 // 마친 수업을 두고 새 계획을 보기 시작했다고 적어 둔다. 다른 화면에 다녀와도 앞 수업의 끝 화면으로 튕기지 않는다.
 useEffect(()=>{const done=loadTodayRun();if(done?.finishedAt!==undefined&&!done.aside)saveTodayRun({...done,aside:true});},[]);
 const set=<K extends keyof TodaySettings>(k:K,v:TodaySettings[K])=>{
  // 공·도구 본게임을 직접 고른 것도 준비물을 쓰기로 고른 것이다.
  const n=autoGear({...mine(),[k]:v,...(k==='mainId'&&needsGear(v as string|undefined)?{gearAuto:undefined,noGear:undefined}:{})});if(n.mainId&&!mainCandidates(n.grade,n.space,n.noGear).some(g=>g.id===n.mainId))n.mainId=undefined;
  // 계획표가 알아서 고른 본게임은 장소가 바뀌어 준비물 기본값이 달라지면 다시 고른다(교실의 화면 게임이 운동장까지 따라가지 않게).
  if(planned&&k!=='mainId'&&n.gearAuto&&!n.noGear!==!settings.noGear)n.mainId=undefined;
  setGearBefore(undefined);
  // 학년·장소·준비물 조건이 달라지면 바꿔 둔 갈래도 처음부터(운동장은 다시 공·도구 활동부터).
  if(step&&(k==='grade'||k==='space'||k==='noGear')){saveTodayShuffle(Date.now(),shuffle);setStep(0);}
  change(n);};
 const reshuffle=()=>{
  // 날짜가 바뀐 채 누르면 어제 횟수를 오늘로 넘기지 않고 오늘 것부터 다시 센다.
  const now=Date.now(),today=localDayKey(now);
  const next=(today===day?shuffle:loadTodayShuffle(now))+1;
  if(today!==day){setDay(today);setStep(0);}
  saveTodayShuffle(now,next,today===day?step:0);setShuffle(next);setGearBefore(undefined);
  if(planned)change(mine());
 };
 const low=isShortLesson(settings);
 // 모둠 폰 쪽에서 돌아왔을 때 보던 계획이 그대로 나오게, 지금 주소를 꼬리표까지 넘긴다.
 const query=params.toString(),from=query?`/today?${query}`:'/today';
 // 다시 보기를 누르면 '새 계획을 이미 봤다'는 표시를 지워 끝 화면이 나오게 한다.
 const showFinished=()=>{const done=loadTodayRun();if(done)saveTodayRun({...done,aside:undefined});showFromTop('today-summary-title');};
 /**
  * 준비물 단추 하나: 공·도구 본게임이면 준비물 없는 게임만 나오게 하고(이 기기에 기억한다), 아니면 공·도구 본게임으로 바꾼다.
  * 직접 고른 본게임이나 계획한 차시였으면 거기서 벗어난다. 1~2학년은 짧은 놀이에 준비물을 쓸지만 정한다(직접 고른 본게임이 있으면 공·도구 본게임이 없으므로 단추도 없다).
  */
 const withGear={...auto,noGear:undefined},gearMain=mainOf(todayPlan(day,withGear,shuffle,step,history).stages.find(s=>s.kind==='main')?.gameId);
 const gearStep=low||!gearMain?undefined:gearMain.kind!=='screen'?step:otherKindStep(day,withGear,shuffle,step,history,gearMain.id);
 const useNoGear=low?!settings.noGear:needsGear(main?.id);
 const canSwitchGear=useNoGear||low||gearStep!==undefined;
 const switchGear=()=>{
  const move=(n:number)=>{if(n!==step){saveTodayShuffle(Date.now(),shuffle,n);setStep(n);}};
  // 공·도구 활동으로 바꿨다가 바로 되돌리면 바꾸기 전의 설정과 순서를 그대로 돌려준다.
  if(useNoGear){move(gearBefore?.step??step);setGearBefore(undefined);change(gearBefore?.settings??{...auto,noGear:true});return;}
  setGearBefore({step,settings});move(gearStep??step);
  change(withGear);
 };
 // 하던 수업을 방금 치웠으면 곧바로 이어 누른 것이 새 수업을 시작해 되돌리기를 없애지 않게 잠깐 틈을 둔다.
 const [shownAt]=useState(()=>performance.now()),dropped=useDroppedRun();
 const start=()=>{
  if(dropped&&performance.now()-shownAt<JUST_MOVED_MS)return;
  const r={...startRun(plan,Date.now()),cls:currentClassId(),...(planned?{planKey:planKeyOf(planned,currentClassId())}:{})};saveTodayRun(r);
  forgetDroppedRun();
  // 활동에서 뒤로 왔을 때 새 계획이 아니라 하던 수업이 보이게 주소를 비워 둔다.
  if(cameToPlan(params)||params.has('guide'))leavePlan();
  const first=r.plan.stages[0];const path=first&&stagePath(first,settings.teams);
  if(path)navigate(path);
 };
 return <section className="today-card" aria-labelledby="today-title">
  <DroppedRunNotice onBack={onBack}/>
  {planned&&<p className="eyebrow today-planned" data-planned-lesson={planned.no}>📅 여러 차시 계획 {planned.no}차시</p>}
  {main&&ourTwist&&<p className="today-twist-note" data-our-twist={ourTwist.id}>지난 시간에 우리 반이 고른 규칙으로 시작해요: {main.emoji} {main.name} · {ourTwist.name}</p>}
  <h1 id="today-title" className="sky-head sky-head-slim" tabIndex={-1}>오늘 수업 {settings.minutes}분</h1>
  <ClassSwitcher manage={false}/>
  {/* 학년과 장소는 시작 버튼 바로 위 한 줄에서 고른다(첫 화면 안에서 확인하고 누르게). */}
  <div className="today-quick" role="group" aria-label="학년과 장소">
   <div className="today-choice" role="group" aria-label="학년">{TODAY_GRADES.map(g=><button key={g.id} type="button" aria-pressed={settings.grade===g.id} onClick={()=>set('grade',g.id)}>{g.label}</button>)}</div>
   <div className="today-choice" role="group" aria-label="어디서">{TODAY_SPACES.map(s=><button key={s} type="button" aria-pressed={settings.space===s} onClick={()=>set('space',s)}>{s}</button>)}</div>
  </div>
  <button type="button" className="primary today-primary today-big" onClick={start}>▶ 수업 시작</button>
  <div className="today-row today-plan-row"><button type="button" className="today-secondary" onClick={reshuffle}>🔀 다른 활동으로</button><Link className="today-secondary today-linkbtn" to="/teacher/setup" state={{from}} data-today-room>📱 모둠 폰으로 하기</Link>{planned&&<span className="today-plan-note">계획표와 똑같은 수업이에요</span>}</div>
  <StageList plan={plan}/>
  {low&&<LowGear plan={plan}/>}
  <ActivitiesOffline/>
  {/* 시작하는 데 꼭 필요하지 않은 것은 모두 여기 접어 둔다. 고르면 위의 계획이 바로 바뀐다. */}
  <details className="today-settings" data-today-change>
   <summary>바꾸기 <small>준비물 · 시간 · 팀 수 · 본게임</small></summary>
   {canSwitchGear&&<div className="today-row"><button type="button" className="today-secondary" onClick={switchGear} data-gear-switch={useNoGear?'none':'gear'}>{low?useNoGear?'🙌 준비물 없는 놀이만 하기':'🎒 준비물 쓰는 놀이도 하기':useNoGear?'🙌 준비물 없는 게임으로 바꾸기':`${kindText('tool')}으로 바꾸기`}</button></div>}
   <fieldset><legend>몇 분</legend><div className="today-choice">{TODAY_MINUTES.map(m=><button key={m} type="button" aria-pressed={settings.minutes===m} onClick={()=>set('minutes',m)}>{m}분</button>)}</div></fieldset>
   <fieldset><legend>팀 수 (화면 게임)</legend><div className="today-choice">{TODAY_TEAMS.map(n=><button key={n} type="button" aria-pressed={settings.teams===n} onClick={()=>set('teams',n)}>{n}팀</button>)}</div></fieldset>
   <label className="today-select">본게임 직접 고르기
    <select value={settings.mainId??''} onChange={e=>set('mainId',e.target.value||undefined)}>
     <option value="">{settings.grade==='1~2학년'?'짧은 놀이 이어 하기':'알아서 골라 주세요'}</option>
     {(['screen','tool','course'] as const).map(kind=>{const list=mains.filter(g=>g.kind===kind);return list.length>0&&<optgroup key={kind} label={MAIN_KIND[kind].label}>{list.map(g=><option key={g.id} value={g.id}>{g.emoji} {g.name}</option>)}</optgroup>;})}
    </select>
   </label>
   {main&&<section className="today-gear today-main" aria-labelledby="today-main-title" data-today-main={main.id}>
    <h2 id="today-main-title">오늘 본게임 <MainKindTag id={main.id}/></h2>
    <p className="today-main-name"><span aria-hidden="true">{main.emoji}</span> {main.name}</p>
    <p>{main.oneLine}</p>
    {main.how&&<p><b>반 전체로 하기</b> · {main.how}</p>}
    <SportLink settings={settings} day={day} history={history}/>
   </section>}
   {low&&<p className="today-lead" data-low-lesson>🐣 놀이 한 번은 2~3분이에요. 한 놀이는 두 번까지 하고, 두 번째는 조금 어렵게 해요. 마칠 때마다 우리 반 도장판이 채워져요.</p>}
   <nav className="today-shortcuts" aria-label="함께 쓰는 화면" data-today-shortcuts>
    {settings.grade==='1~2학년'&&<Link to="/hub/low" data-low-ground-link><span aria-hidden="true">🐣</span> 저학년 놀이터에서 고르기</Link>}
    <Link to="/week" data-week-link><span aria-hidden="true">📅</span> 여러 차시 한 번에 짜기</Link>
    <Link to="/tools?tool=rope-relay" data-rope-link><span aria-hidden="true">🪢</span> 모둠 이어 넘기</Link>
    <Link to="/print/signature-cards"><span aria-hidden="true">🖨</span> 규칙 카드·QR 안내 인쇄</Link>
   </nav>
   <OfflineReady compact/>
   <p className="today-more today-help"><span>도움말</span> <button type="button" className="today-link today-guide-again" onClick={openGuide}>❓ 1분 안내 다시 보기</button> <Link to="/manual">{SCREEN.manual}</Link></p>
  </details>
  {finished&&<p className="today-more today-last"><Link to="/today" replace onClick={showFinished} data-last-lesson>방금 마친 수업 다시 보기</Link></p>}
 </section>;
}

/** 1~2학년 수업에서 오늘 챙길 것과, 교실이면 책상을 어떻게 둘지 그림 한 장을 한자리에 모아 보여 준다. 시작한 뒤에는 나오지 않는다. 준비물 없이 짜는 단추는 '바꾸기'에 있다. */
function LowGear({plan}:{plan:TodayPlan}){
 const list=planGear(plan),desks=planDesks(plan);
 return <section className="today-gear" aria-labelledby="today-gear-title" data-low-gear>
  <h2 id="today-gear-title"><span aria-hidden="true">🎒</span> 오늘 챙길 것</h2>
  {list.length?<ul>{list.map(g=><li key={g.title}><b><span aria-hidden="true">{g.emoji}</span> {g.title}</b> {g.items.join(' · ')}</li>)}</ul>:<p>따로 챙길 것이 없어요. TV만 켜면 돼요.</p>}
  {desks&&<LayoutDiagram spec={DESK_LAYOUTS[desks]}/>}
 </section>;
}

/** 본게임에 챙길 것 한 줄. 화면 게임은 큰 화면만 있으면 된다. */
function MainGear({id}:{id:string|undefined}){
 const main=mainOf(id);
 return main?<p data-main-gear><b>챙길 것</b> · {main.gear.length?main.gear.join(' / '):'따로 없어요. TV나 전자칠판만 켜면 돼요.'}</p>:null;
}

/** 이 수업 동안 그 게임을 실제로 했는지: 기록한 판이 있거나 반응을 남긴 판이 있으면 한 것으로 본다. */
const didInLesson=(progress:ClassProgress,run:TodayRun,until:number)=>(gameId:string)=>!!lessonPlayId(progress,gameId,recordsSince(run),until);

/** resumed: 처음 화면의 '수업 시작'으로 와서 하던 수업이 이어서 나온 것. */
function TodayStageView({run:stored,resumed}:{run:TodayRun;resumed:boolean}){
 const navigate=useNavigate(),goNext=useLessonNext(),[params]=useSearchParams();
 const progress=useClassProgress();
 const now=useNow(15000);
 // 활동 목록에서 직접 연 다른 본게임도 본게임 시간 안에 기록했으면 '한 판 더'로 센다(판 수와 끝 화면이 같은 판을 세게).
 const run=withRecordedExtras(stored,progress.plays);
 useEffect(()=>{if(run!==stored)saveTodayRun(run);},[run,stored]);
 // 시간은 남은 수업 시간에 맞춘 것이다: 늦었으면 본게임이 줄고, 이르면 는다. 결과 카드와 막대도 같은 값을 쓴다.
 const stage=pacedStage(run);
 if(!stage)return null; // parseRun이 걸러 주지만, 혹시 모를 깨진 값에서도 화면이 멈추지 않게
 const total=run.plan.stages.length,teams=run.plan.settings.teams,path=stagePath(stage,teams);
 // 되돌리기나 '이어 하기' 뒤에는 새 수업 주소가 남아 있을 수 있다. 여기서 마칠 때 비워, 새로고침해도 끝 화면이 그대로 나오게 한다.
 const leaveAddress=()=>{if(NEW_LESSON_KEYS.some(k=>params.has(k)))navigate('/today',{replace:true});};
 const quit=()=>{recordLeftPlay(run);dropRun(run);focusTitle('today-title');}; // 맨 위로 올리는 것은 되돌리기 알림이 한다.
 // 종이 울리면 지금 단계에서 바로 끝 화면으로 간다. 지금 단계를 한 것으로 남길지는 '다음 ▶'과 같은 규칙이다.
 const end=()=>{recordLeftPlay(run);saveTodayRun(endRun(run,Date.now(),stepStatus(run,readProgress().plays)));leaveAddress();window.scrollTo(0,0);};
 // 이 단계에서 기록한 판 수(본게임은 다른 본게임으로 한 판도 함께 센다)와 지난 시간으로, 한 판 더 할지 넘어갈지를 알려 준다.
 const others=otherMains(run);
 const recorded=stageRounds(run,progress.plays);
 const stepTime=stage.kind==='main'?courseTime(stage.gameId):undefined,tool=stage.kind==='main'&&mainOf(stage.gameId)?.kind==='tool';
 // 본게임을 아직 하지 않았을 때: 준비물이 없거나 화면을 못 쓰면 다른 갈래로 바로 바꾼다. 지난 기록은 수업을 시작한 날을 기준으로 본다.
 const today=localDayKey(run.startedAt),history=historyBefore(progress.plays,today),swapped=stage.kind==='main'&&recorded===0?swapMainKind(run,history):undefined;
 // 그림 놀이는 여러 번 하고 한 번만 기록할 수 있어, 화면에서 센 횟수가 더 많으면 그 수를 쓴다.
 const low=stage.gameId?loadLowRounds(stage.gameId,run.stageStartedAt):undefined,rounds=Math.max(recorded,low?.rounds??0);
 const minute=stageMinute(run,now),over=stageUsed(run,now),ended=lessonOver(run,now),stages=pacedStages(run,now),note=paceNote(run,run.plan.stages[run.index].minutes,stage.minutes);
 const unit=stage.kind==='main'?'판':'번';
 const again=stage.kind==='main'?'한 판 더':'한 번 더';
 // 준비·정리운동은 결과 카드와 같은 규칙으로 정한다(두 화면이 다른 것을 권하지 않게).
 const paced=isPacedStage(stage),times=pacedRounds(stage),repeat=stageRepeat(run,progress.plays,Math.max(now,lastStagePlayAt(run,progress.plays)));
 // 본게임과 짧은 놀이는 시간을 다 쓰면 기록한 판이 없어도 넘어가기를 권한다(뒤 단계의 시간이 없어지지 않게). 본게임은 결과 화면과, 그림 놀이는 놀이의 끝 화면과 같은 규칙이다.
 const mainPart=stage.kind==='main'||stage.kind==='play';
 const enough=stage.kind==='main'?mainEnough(run,rounds,now):mainPart&&over||rounds>0&&!lowAgain(stage,rounds,stageSpent(run,now),low?.slow?LOW_SLOW_PACE:1);
 // 수업 전에 미리 눌러 두고 기다렸으면 지금부터 다시 셀 수 있게 한다. 끝나는 시각이 바뀌므로 저절로 고치지 않고 선생님이 누른다.
 const lastPlayAt=lastLessonPlayAt(run,progress.plays),restart=restartLesson(run,{now,rounds,lastPlayAt}),restartNow=()=>{holdNext();screenChanged();restartTodayRun({rounds,lastPlayAt});focusTitle('today-stage-title');};
 const nextFirst=paced?!!repeat&&!repeat.again:enough;
 // 비가 와서 바꾼 본게임처럼 아직 한 번도 하지 않은 활동에는 '한 판 더'라고 하지 않는다.
 const own=stage.kind!=='main'||progress.plays.some(x=>x.id===stage.gameId&&x.at>=run.stageStartedAt);
 // 다음 키(스페이스·리모컨)는 채운 단추를 누른다. 수업을 끝내거나 시간을 다시 세는 것은 두 번 눌러야 한다.
 const stepNext=(cls:string,value='')=>cls.startsWith('primary')?value:undefined;
 const openButton=(cls:string)=>path&&<button type="button" className={cls} onClick={()=>navigate(path)} data-step-next={stepNext(cls)}>{rounds>0&&own?`🔁 ${again} · ${stage.title}`:`▶ ${stage.title} 열기`}</button>;
 const lead=ended?restart?'시작을 누르고 계획한 시간이 지났어요. 수업을 이제 시작하면 지금부터 다시 세어요.':'수업 시간이 끝났어요. 여기서 마쳐도 지금까지 한 것은 그대로 남아요.'
  :stage.minutes<=0?`${STAGE_LABEL[stage.kind]} 할 시간이 없어요. 다음 단계로 넘어가요.`
  :mainPart&&over?`계획한 시간을 다 썼어요. ${lessonPace(run,now)==='wrap'?'이제 정리할 시간이에요':'다음 단계로 넘어가요'}.`
  :rounds>0?over?'계획한 시간을 다 썼어요. 다음 단계로 넘어가요.'
   :nextFirst?'이만하면 충분해요. 다음 단계로 가요.'
   :stage.kind==='main'?`시간이 남았어요. ${again} 하거나 다른 본게임으로 바꿔 봐요.`
   :repeat?`시간이 남았어요. ${again} ${repeat.fits?'하면 딱 맞아요':'해요'}.`:`시간이 남으면 ${again} 해요. 충분하면 다음 단계로 가요.`
  :stage.kind==='main'&&enough?'본게임 시간이 거의 끝났어요. 다음 단계로 가요.'
  :`${stage.note} ${stage.kind==='main'?stepTime?`단계마다 할 말과 시간이 화면에 나와요. 끝까지 하면 약 ${stepTime}분이에요.${stepTime>stage.minutes?' 시간이 모자라면 단계를 일찍 넘겨요.':''}`:oneMainOnly(stage.minutes)?`남은 시간에 맞춰 약 ${stage.minutes}분 동안 한 판만 해요.`:tool?`시간을 3분이나 5분에 맞추고 한 판씩, 약 ${stage.minutes}분 동안 여러 판을 해요.`:`게임 한 판은 3~4분쯤이에요. 설명하고 점수를 나누는 시간까지 더해 약 ${stage.minutes}분 동안 여러 판을 해요.`
   :isLowStage(stage)?`${lowRoundText(stage)} · 모두 약 ${stage.minutes}분이에요.${lowStageRounds(stage)>1?' 끝나면 한 번 더 할지 물어봐요.':''}`
   :over?'한 번은 약 3분이에요. 시간이 많이 지났으니 한 번만 해요.':times>1?`한 번은 약 3분이에요. 약 ${stage.minutes}분 동안 ${times}번 해요.`:'한 번은 약 3분이에요. 한 번이면 충분해요.'}`;
 const nextButton=(cls:string)=><button type="button" className={cls} onClick={goNext} data-lesson-next="today" data-step-next={stepNext(cls)}>다음 ▶</button>;
 const endButton=(cls:string)=><button type="button" className={cls} onClick={end} data-end-here data-step-next={stepNext(cls,'confirm')}>수업 끝내기</button>;
 return <section className="today-card" aria-labelledby="today-stage-title">
  <p className="eyebrow">오늘 수업 · {run.index+1}/{total} · {STAGE_LABEL[stage.kind]}</p>
  <h1 id="today-stage-title" tabIndex={-1} aria-describedby={resumed?'today-resumed':undefined}><span aria-hidden="true">{stage.emoji}</span> {stage.kind==='reflect'?'돌아보기':stage.title}</h1>
  {/* 제목으로 초점이 가므로 제목 다음에 둔다. 화면 낭독기가 제목과 함께 읽고, Tab을 누르면 '새로 짜기'가 먼저 나온다. */}
  {resumed&&<p className="today-resumed" data-resumed><span id="today-resumed">{startedText(run)}에 시작한 {TODAY_GRADES.find(g=>g.id===run.plan.settings.grade)?.label} 수업을 이어서 하고 있어요.</span> <button type="button" className="today-secondary" onClick={quit}>새로 짜기</button></p>}
  {stage.kind==='reflect'
   ?<><p className="today-question">{stage.note}</p><LessonEnd run={run} now={now}/><p className="today-lead">{ended?'수업 시간이 끝났어요. 한 명만 짧게 말하고 마쳐요.':`손을 들어 두세 명이 말해 봐요. 약 ${stage.minutes}분이면 충분해요.`}</p>
     <button type="button" className="primary today-primary today-big" onClick={goNext} data-step-next="confirm" data-lesson-finish>수업 끝내기</button>
     {/* 도장판은 커서 단추 아래에 둔다(끝내기 단추가 첫 화면 밖으로 밀리지 않게). */}
     {isShortRun(run)&&<><LowExtraPlay run={run}/><LowStampBoard since={recordsSince(run)}/></>}<TwistPicker run={run}/>
     {!isShortRun(run)&&<WatchTalk id={run.plan.stages.find(s=>s.kind==='main')?.gameId}/>}</>
   :<><div className="today-times"><p className="today-clock" role="status">⏱ {stage.minutes>0?<>지금 {minute}분째 · 계획 {stage.minutes}분{note&&` (${note})`}</>:`지금 ${minute}분째`}{rounds>0?` · ${rounds}${unit} 했어요`:''}</p><LessonEnd run={run} now={now}/></div>
     <p className="today-lead" data-today-lead>{lead}</p>
     {restart&&!ended&&<div className="today-restart"><button type="button" className="today-secondary" onClick={restartNow} data-restart>{restartText(restart)}</button><p>수업 전에 시작을 미리 눌러 두었나요? 지금부터 다시 세고, 끝나는 시각도 바뀌어요.</p></div>}
     {stage.kind==='main'&&rounds===0&&!enough&&!ended&&<MainGear id={stage.gameId}/>}
     {ended
      ?<>{restart?<button type="button" className="primary today-primary today-big" onClick={restartNow} data-restart data-step-next="confirm">{restartText(restart)}</button>:endButton('primary today-primary today-big')}
        <div className="today-row">{nextButton('today-secondary')}{openButton('today-secondary')}{restart&&endButton('today-ghost')}</div></>
      :<>{nextFirst?nextButton('primary today-primary today-big'):openButton('primary today-primary today-big')}
        <div className="today-row">{nextFirst?openButton('today-secondary'):nextButton('today-secondary')}{endButton('today-ghost')}</div></>}</>}
  <StageList plan={run.plan} run={run} paced={stages} shown={didInLesson(progress,run,Infinity)}/>
  <details className="today-settings" data-stage-change>
   <summary>바꾸기 <small>{(isShortRun(run)?lowRainTargets(run):rainTargets(run)).length>0&&'비 · '}끝나는 시각</small></summary>
   <LessonEndShift run={run} now={now}/>
   {swapped&&!ended&&!nextFirst&&<div className="today-row"><button type="button" className="today-secondary" onClick={()=>{recordLeftPlay(run);saveTodayRun(swapped);}} data-main-switch>{kindText(tool?'screen':'tool')}으로 바꾸기</button></div>}
   {stage.kind==='main'&&rounds>0&&!enough&&others.length>0&&<div className="today-others"><p>다른 본게임으로 한 판 더</p><div className="today-choice">{others.map(g=><button key={g.id} type="button" onClick={()=>{recordLeftPlay(run);saveTodayRun(addExtraMain(run,g.id));navigate(mainPath(g.id,teams));}}>{g.emoji} {g.name}</button>)}</div></div>}
   {isShortRun(run)?<LowRainSwap run={run}/>:<RainSwap run={run} now={now}/>}
   {stage.kind==='main'&&<SportLink settings={run.plan.settings} day={today} history={history}/>}
   <p className="today-more"><button type="button" className="today-link" onClick={quit}>오늘 수업 그만하고 새로 짜기</button></p>
  </details>
 </section>;
}

/** 수업이 끝나는 시각과 남은 시간. 시각은 옮겼을 때만 바뀌므로 그때만 읽어 준다. 남은 시간은 화면에만 새로 적는다. */
function LessonEnd({run,now}:{run:TodayRun;now:number}){
 const left=remainingMinutes(run,now);
 return <p className="today-end" data-lesson-end><b aria-live="polite">{endClockText(run,now)}</b>{left>0&&<span> · ⏳ {left}분 남음</span>}</p>;
}
/** 시작 단추를 누른 때부터 세므로 학교 종과 다르면 5분씩 옮긴다(이미 끝났으면 한 번에 지금보다 뒤로). */
function LessonEndShift({run,now}:{run:TodayRun;now:number}){
 const shift=(by:number,text:string,name:string)=>{
  const next=shiftLessonEnd(run,by,now);
  return <button type="button" onClick={()=>saveTodayRun(shiftLessonEnd(run,by,Date.now()))} disabled={next===run} aria-label={name} data-end-shift={by}>{text}</button>;
 };
 return <div className="today-end-shift" role="group" aria-label="수업 끝나는 시각"><p>수업 끝나는 시각</p><div className="today-choice">{shift(-END_SHIFT_STEP,`−${END_SHIFT_STEP}분`,`−${END_SHIFT_STEP}분, 더 일찍 끝나요`)}{shift(END_SHIFT_STEP,`+${END_SHIFT_STEP}분`,`+${END_SHIFT_STEP}분, 더 늦게 끝나요`)}</div></div>;
}

/** 비 오는 날(1~2학년 짧은 놀이 수업): 아직 안 한 놀이 가운데 그곳에서 못 하는 것만 바꾼다. */
function LowRainSwap({run}:{run:TodayRun}){
 const targets=lowRainTargets(run);
 if(!targets.length)return null;
 // 지금 단계의 놀이를 이미 했으면 그대로 두고, 남은 놀이만 바꾼다.
 const swap=(space:typeof targets[number])=>{recordLeftPlay(run);const now=run.plan.stages[run.index],did=readProgress().plays.some(p=>p.id===now?.gameId&&p.at>=run.stageStartedAt);saveTodayRun(swapLowToSpace(run,space,did));};
 return <div className="today-rain" data-low-rain><div className="today-row">{targets.map(t=><button key={t} type="button" className="today-secondary" onClick={()=>swap(t)} data-low-rain-space={t}>☔ {t===CLASSROOM_SPACE?'교실로':'체육관·강당으로'} 바꾸기</button>)}</div></div>;
}

/**
 * 비 오는 날: 진행 중인 수업에서 본게임만 그곳에서 할 수 있는 게임으로 바꾼다(마친 단계·돌아보기는 그대로).
 * 좁은 교실을 생각해 앉아서 하는 방법을 함께 보여 준다.
 */
function RainSwap({run,now}:{run:TodayRun;now:number}){
 const [open,setOpen]=useState(false);
 const targets=rainTargets(run);
 const [space,setSpace]=useState(targets[0]);
 const pick=targets.includes(space)?space:targets[0];
 if(!targets.length||!pick)return null;
 const list=rainCandidates(run,pick);
 return <div className="today-rain" data-rain-swap>
  {!open?<button type="button" className="today-secondary" onClick={()=>setOpen(true)} data-rain-open>☔ 비가 와서 {targets.length>1?'실내로':'교실로'} 바꾸기</button>
   :<>{targets.length>1&&<div className="today-choice" role="group" aria-label="어디로 옮기나요">{targets.map(t=><button key={t} type="button" aria-pressed={t===pick} onClick={()=>setSpace(t)} data-rain-space={t}>{t===CLASSROOM_SPACE?'🏫 교실로':'🏟 체육관·강당으로'}</button>)}</div>}
    <p className="today-rain-lead">{lessonOver(run,now)?'수업 시간이 끝났어요':<>남은 시간 약 {remainingMinutes(run,now)}분</>} · {pick}에서 할 본게임을 골라요. 이미 한 단계와 돌아보기는 그대로예요.</p>
    {list.length?<ul className="today-rain-list">{list.map(g=><li key={g.id}><button type="button" onClick={()=>{recordLeftPlay(run);saveTodayRun(swapToSpace(run,g.id,pick));setOpen(false);}} data-rain-pick={g.id}><b>{g.emoji} {g.name}</b><span>{g.kind!=='screen'?'챙긴 준비물로 그대로 해요.':g.oneLine}</span>{pick===CLASSROOM_SPACE&&<small>🪑 좁은 교실: {g.seatedNote}</small>}</button></li>)}</ul>
     :<p className="today-hint">이 학년에 맞는 {pick}용 본게임이 없어요. 다른 곳을 골라 보세요.</p>}
    <button type="button" className="today-ghost" onClick={()=>setOpen(false)}>그대로 하기</button></>}
 </div>;
}

/**
 * 끝 화면: 반응 한 번, '새 수업 짜기', '처음으로'만 둔다. 단계별 결과·오늘의 질문·활동마다 반응·이어 하기 QR은 '더보기'에 접는다.
 * 반응은 수업 중에 그 활동에 남긴 판(기록한 판, 없으면 반응만 누른 판)에 붙인다. 다시 눌러도 같은 판의 반응을 바꿀 뿐이다.
 * 그런 판이 없으면 이 수업·이 단계로 정해지는 판 id를 써서 새로고침해도 같은 칸으로 이어진다.
 */
function TodaySummary({run:stored}:{run:TodayRun}){
 const progress=useClassProgress();
 // 수업 중 활동 목록에서 직접 연 대표 게임도 본게임 시간 안에 기록했으면 본게임으로 센다(단계 화면의 판 수와 같게).
 const run=withRecordedExtras(stored,progress.plays);
 const finished=run.finishedAt??Date.now();
 const since=recordsSince(run);
 // 단계마다 반응을 붙일 판을 한 번 정해 수업에 적어 둔다. 그 뒤에는 다시 누르거나 새로고침해도 같은 판의 반응만 바뀐다.
 const bound=bindStagePlays(run,gameId=>lessonPlayId(progress,gameId,since,finished));
 useEffect(()=>{if(bound!==stored)saveTodayRun(bound);},[bound,stored]);
 const recorded=(gameId:string)=>progress.plays.some(x=>x.id===gameId&&x.at>=since&&x.at<=finished);
 const outcomes=stageOutcomes(run,recorded);
 // '한 판 더' 링크를 눌렀다가 바로 나온 게임처럼 실제로 하지 않은 게임은 단계 이름과 반응 칸에서 뺀다.
 const did=didInLesson(progress,run,finished);
 const count=(o:StageOutcome)=>outcomes.filter(x=>x===o).length;
 const mapLine=lessonMapLine(progress,since,finished);
 const short=isShortRun(run);
 const parts=[`${count('played')}단계를 했어요`,count('passed')?`${count('passed')}단계는 기록 없이 넘겼어요`:'',count('skipped')?`${count('skipped')}단계는 건너뛰었어요`:''].filter(Boolean);
 // 이 수업에서 한 활동들. 건너뛴 단계는 그 활동에 이미 남긴 반응이 있을 때만 넣는다. 계획한 본게임 대신 다른 본게임만 했으면 한 것만 넣는다.
 const extras=(run.extraMains??[]).flatMap((gameId,k)=>did(gameId)?[{key:`x-${gameId}`,kind:'main' as const,gameId,playId:bound.extraPlays?.[k]??'',name:mainGameLabel(gameId),again:true}]:[]);
 // 계획한 본게임 대신 다른 본게임을 시작만 하고 넘어갔으면 그 게임을 적는다(시작도 안 한 게임에 반응이 붙지 않게).
 const begun=(i:number)=>outcomes[i]==='passed'?run.results[i]?.game:undefined;
 const played=run.plan.stages.flatMap((s,i)=>[
  ...(s.gameId&&(did(s.gameId)||outcomes[i]!=='skipped'&&!(s.kind==='main'&&extras.length))?[{key:`${i}-${s.gameId}`,kind:s.kind,gameId:begun(i)??s.gameId,playId:bound.stagePlays?.[i]??'',name:begun(i)?mainGameLabel(begun(i)!):`${s.emoji} ${s.title}`,again:false}]:[]),
  ...(s.kind==='main'?extras:[])]);
 // 수업에 남기는 반응 한 번은 본게임(1~2학년은 짧은 놀이)에 붙인다. 준비·정리운동만 했으면 거기에 붙인다.
 const core=played.filter(x=>x.kind==='main'||x.kind==='play'),targets=core.length?core:played;
 return <section className="today-card" aria-labelledby="today-summary-title">
  <p className="eyebrow">오늘 수업 끝 · {formatSeconds(runSeconds(run))} · 계획 {run.plan.settings.minutes}분</p>
  <h1 id="today-summary-title" tabIndex={-1}>🎉 오늘 수업을 마쳤어요</h1>
  <div className={short?'today-end-low':'today-end'}>
  {short?<LowStampBoard since={since}/>:mapLine&&<p className="today-map-line" data-map-line>🗺️ {mapLine} <Link to="/class-progress?tab=map">활동 발자국 보기</Link></p>}
  <div className="today-end">
  <ProgressSaveFailed/>
  {targets.length>0&&<LessonVote targets={targets}/>}
  <button type="button" className="primary today-primary today-big" onClick={()=>{saveTodayRun(null);showFromTop('today-title');}}>새 수업 짜기</button>
  <div className="today-row"><Link className="today-secondary" to="/">처음으로</Link></div>
  </div></div>
  <details className="today-settings" data-summary-more>
   <summary>더보기</summary>
   <p className="today-lead">{run.plan.stages.length}단계 중 {parts.join(' · ')}.</p>
   {run.rainFrom&&<p className="today-rain-done" data-rain-done>☔ 비가 와서 {run.plan.settings.space} 수업으로 바꿨어요{!run.plan.stages.some(s=>s.gameId===run.rainFrom)&&<> (원래 본게임: {mainGameLabel(run.rainFrom)})</>}</p>}
   <StageList plan={run.plan} run={run} outcomes={outcomes} shown={did}/>
   <div className="today-reflection"><p className="today-reflection-label">오늘의 질문</p><p className="today-question">{run.plan.reflection}</p></div>
   {played.length>0&&<><h2 className="today-sub">활동마다 따로 남기기</h2>
    {played.map(x=><div key={x.key} className="today-feedback"><p><b>{STAGE_LABEL[x.kind]}</b> · {x.name}{x.again&&<small> (한 판 더)</small>}</p><ClassFeedbackSlot gameId={x.gameId} playId={x.playId} tone="light" showMap={false}/></div>)}</>}
   <FollowUpQr stageIds={run.plan.stages.map((s,i)=>outcomes[i]==='skipped'&&!(s.gameId&&did(s.gameId))?undefined:s.gameId)}/>
   {short&&<p className="today-map-line">🏠 집에서도 이어 하고 싶으면 <Link to="/hub/low/home" data-low-home-link>한 가지 카드 인쇄하기</Link></p>}
  </details>
 </section>;
}
