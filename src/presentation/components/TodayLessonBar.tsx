import {useEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {useLocation,useNavigate} from 'react-router-dom';
import {loadTodayRun,saveTodayRun,useTodayRun} from '../../application/todayLessonStore';
import {STAGE_LABEL,advanceRun,currentStage,isStageGame,lessonPace,lessonPath,mainGameLabel,remainingMinutes,type TodayRun} from '../../domain/todayLesson';
import {isSignatureId} from '../../domain/signatureGames';
import {LessonTimeFix} from './LessonTimeFix';
import {TeacherQuickGuide} from './TeacherQuickGuide';
import {getLessonActivity,setLessonConfirming,useLessonActivity} from './todayLessonActivity';
import {useModalDialog} from '../../application/useModalDialog';
import {useNow} from '../../application/useNow';
import '../TodayLesson.css';
import './TodayLessonBar.css';

/**
 * 수업 끝까지 남은 시간. 본게임에 쓸 시간을 다 쓰면 색과 말로 알리기만 하고, 넘어가는 것은 선생님이 한다.
 * 15초마다 이 조각만 다시 그리므로 게임에는 영향이 없고, timer라서 숫자가 바뀔 때마다 읽어 주지 않는다.
 */
function LessonLeft({run}:{run:TodayRun}){
 const now=useNow(15000),left=remainingMinutes(run,now),pace=lessonPace(run,now);
 const name=pace==='over'?'수업 시간이 끝났어요':`${pace==='wrap'?'이제 정리할 시간이에요. ':''}수업 끝까지 ${left}분 남았어요`;
 return <span className="today-bar-left" role="timer" tabIndex={-1} aria-live="off" aria-label={name} data-pace={pace}>
  {pace==='over'?<b>수업 시간<span className="today-bar-word">이</span> 끝<span className="today-bar-word">났어요</span></b>:<span>⏳ {left}분 남음</span>}
  {pace==='wrap'&&<b>이제 정리할 시간<span className="today-bar-word">이에요</span></b>}
 </span>;
}

/** 다음 단계로 넘어온 직후 이 시간 안의 누름은 '두 번 누름'으로 본다. */
const JUST_MOVED_MS=900;

/**
 * 앱 전체에 하나 둔다. '오늘 수업' 중 지금 단계의 활동 화면에 있으면 단계 막대(n/4 · 단계 · 다음 단계 · 건너뛰기)를 띄운다.
 * 게임이 진행 중이면 '다음 단계'를 낮추고, 누르면 결과 발표로 갈지 그냥 넘어갈지 묻는다.
 * 묻는 동안에는 게임 시간을 멈추고, 게임 단축키를 받지 않고, 초점을 창 안에 둔다(Esc는 취소).
 * 다른 활동 화면이나 활동 목록(/hub)에 가 있으면 '오늘 수업 진행 중'과 돌아갈 길만 보여 준다.
 * 대표 게임 화면을 처음 열면 '처음 쓰는 선생님' 안내도 한 번 띄운다.
 */
export function TodayLessonBar(){
 const {pathname}=useLocation();
 const navigate=useNavigate();
 const run=useTodayRun();
 const activity=useLessonActivity();
 const [asking,setAsking]=useState<null|{status:'done'|'skipped';key:string}>(null);
 // 공·도구 본게임은 활동 화면 대신 수업 화면(/hub/screen/:활동)에서 한다.
 const playId=/^\/(?:play|hub\/screen)\/([^/?#]+)/.exec(pathname)?.[1];
 const stage=run?currentStage(run):undefined;
 // 본게임 단계에서 '다른 본게임으로 한 판 더'로 연 게임도 지금 단계로 본다.
 const onStage=!!playId&&!!run&&!!stage&&isStageGame(run,playId);
 const extra=onStage&&stage?.gameId!==playId;
 const mine=onStage&&activity&&activity.gameId===playId?activity:null;
 const ask=asking&&mine&&asking.key===`${playId}:${mine.phase}`?asking:null;
 // 확인 창을 열며 게임 시간을 멈췄는지(이미 멈춰 있던 판은 취소해도 그대로 둔다).
 const held=useRef(false);
 const nextRef=useRef<HTMLButtonElement>(null);
 const refocus=useRef(false),movedAt=useRef(-Infinity),fixedAt=useRef(-Infinity);
 const release=()=>{if(held.current){held.current=false;getLessonActivity()?.release?.();}};
 const cancel=()=>{release();refocus.current=true;setAsking(null);};
 const dialogRef=useModalDialog(!!ask,cancel);
 // 처음 초점은 '취소'에 둔다: Space·Enter를 무심코 눌러도 게임이 끝나거나 다음 활동으로 넘어가지 않는다.
 const cancelRef=useRef<HTMLButtonElement>(null);
 const asked=!!ask;
 useEffect(()=>{if(asked)cancelRef.current?.focus();},[asked]);
 // 확인 창이 떠 있는 동안 게임이 리모컨 명령을 받지 않게 알린다.
 useEffect(()=>{setLessonConfirming(asked);return ()=>setLessonConfirming(false);},[asked]);
 // 취소하면 초점을 '다음 단계' 버튼으로 돌려준다(창이 사라지며 초점을 잃지 않게).
 useEffect(()=>{if(ask)return;held.current=false;if(refocus.current){refocus.current=false;nextRef.current?.focus();}},[ask]);
 // 이 단계의 게임이 시작하거나 끝난 때를 적어 둔다. 한 판이 길어도 '오늘 수업' 화면이 멈춘 수업으로 보지 않게.
 const phase=mine?.phase;
 useEffect(()=>{const now=loadTodayRun();if(phase&&now&&now.finishedAt===undefined)saveTodayRun({...now,playedAt:Date.now()});},[phase,playId]);
 const guide=playId&&isSignatureId(playId)?<TeacherQuickGuide/>:null;
 if(!run||!stage)return guide;
 const portal=(node:ReactNode)=>typeof document==='undefined'?node:createPortal(node,document.body);
 const total=run.plan.stages.length;
 // 진행 표시: 단계마다 점 하나(지난 단계 ●, 지금 단계는 강조한 ●, 남은 단계 ○). 뜻은 막대의 이름(aria-label)이 읽어 준다.
 const dots=<span className="today-bar-dots" aria-hidden="true">{run.plan.stages.map((s,i)=><i key={i} data-state={i<run.index?'done':i===run.index?'now':'next'} title={`${i+1}단계 · ${STAGE_LABEL[s.kind]}`}>{i<=run.index?'●':'○'}</i>)}</span>;
 if(!onStage){
  // 다른 활동 화면이나 활동 목록에 가 있는 경우: 수업 중이라는 것과 돌아갈 길만 보여 준다.
  const now=`오늘 수업 ${run.index+1}/${total} 진행 중 · 지금 단계는 ${stage.title}`;
  return <>{guide}{portal(<div className="today-bar" data-mode="away" role="region" aria-label={now}>
   {dots}<span className="today-bar-info"><span className="today-bar-label" title={now}>📋<span className="today-bar-word"> 오늘 수업</span> {run.index+1}/{total} 진행 중<span className="today-bar-title"> · 지금 단계: {stage.title}</span></span><LessonLeft run={run}/></span>
   <button type="button" className="today-bar-next" onClick={()=>navigate(lessonPath(run))}>지금 단계로 돌아가기</button>
   <button type="button" className="today-bar-skip" onClick={()=>navigate('/today')}>오늘 수업 보기</button>
  </div>)}</>;
 }
 const playing=mine?.phase==='playing';
 const unrecorded=mine?.phase==='result';
 const go=(status:'done'|'skipped')=>{
  movedAt.current=performance.now();
  // 결과 없이 떠나면 이 판(이어 하기·리모컨 방)을 정리한다. 기록한 판은 이미 정리되어 있다.
  const a=getLessonActivity();if(a&&a.gameId===playId&&a.phase!=='recorded')a.cleanup?.();
  held.current=false;setAsking(null);
  const next=advanceRun(run,status,Date.now());saveTodayRun(next);
  navigate(lessonPath(next));
 };
 const recordAndGo=()=>{getLessonActivity()?.record?.();go('done');};
 // 진행 중이거나 결과를 아직 기록하지 않았으면 바로 넘어가지 않고 묻는다(묻는 동안 게임 시간은 멈춘다).
 const step=(status:'done'|'skipped')=>{
  // 시간 단추를 두 번 누른 것이면 단계를 넘기지 않는다.
  if(performance.now()-fixedAt.current<JUST_MOVED_MS)return;
  // 다 하고 기록만 남은 1~2학년 놀이는 묻지 않고 도장을 찍은 뒤 넘어간다.
  if(status==='done'&&unrecorded&&mine?.record){recordAndGo();return;}
  // 두 번 이어 누르면 다음 활동까지 열어 보지도 않고 지나간다. 방금 넘어왔고 아직 시작하지 않은 활동은 넘기지 않는다.
  if(!mine||!(playing||unrecorded)){if(performance.now()-movedAt.current<JUST_MOVED_MS)return;if(status==='done'&&mine?.phase==='ready'&&mine.record)recordAndGo();else go(status);return;}
  held.current=playing&&!!mine.hold?.();
  setAsking({status,key:`${playId}:${mine.phase}`});
 };
 const finish=mine?.finish;
 const title=extra&&playId?mainGameLabel(playId):stage.title;
 const label=`오늘 수업 ${run.index+1}/${total} · ${STAGE_LABEL[stage.kind]} · ${title}${extra?' (한 판 더)':''}`;
 // '했어요'는 원정 지도·기록에 한 것으로, '이번엔 건너뛰기'는 건너뛴 것으로 남는다. 이름에 그 차이를 적는다.
 // 활동을 시작했으면 길은 하나(다음 활동으로 · 묻기)만 둔다. 시작 전이거나 기록을 마쳤으면 '다음 단계'와 '건너뛰기'를 묻지 않고 바로 한다.
 const started=playing||unrecorded;
 const canStamp=playing&&!!mine?.record;
 const askText=canStamp?'해 본 만큼 기록하고 도장을 찍을까요?':!playing?'결과를 아직 기록하지 않았어요.':finish?'아직 게임 중이에요. 결과를 보고 갈까요?':'아직 활동 중이에요. 기록 없이 넘어갈까요?';
 // 결과를 기록한 뒤에는 화면 안 결과 카드가 주 버튼(다음 단계로·오늘 수업으로)을 가진다. 막대의 '다음 단계'는 보조 모양으로 낮춘다.
 const quiet=mine?.phase==='recorded';
 const bar=<div className="today-bar" data-mode={playing?'playing':undefined} data-quiet={quiet||undefined} data-asking={ask?true:undefined} role="region" aria-label={label}>
  {dots}<span className="today-bar-info"><span className="today-bar-label" title={label}>📋<span className="today-bar-word"> 오늘 수업</span> {run.index+1}/{total} · {STAGE_LABEL[stage.kind]}<span className="today-bar-title"> · {title}{extra?' · 한 판 더':''}</span></span><LessonLeft run={run}/></span>
  {ask?<div ref={dialogRef} tabIndex={-1} className="today-bar-ask" role="alertdialog" aria-modal="true" aria-label="다음 활동으로 갈까요?" aria-describedby="today-bar-ask-text">
   <span id="today-bar-ask-text" className="today-bar-ask-text">{askText}</span>
   {playing&&finish&&<button type="button" className="today-bar-next" onClick={()=>{held.current=false;setAsking(null);finish();}}>결과 발표 보기</button>}
   {canStamp&&<button type="button" className="today-bar-next" onClick={recordAndGo}>도장 찍고 넘어가기</button>}
   <button type="button" className="today-bar-skip" onClick={()=>go(ask.status)}>기록 없이 넘어가기</button>
   <button ref={cancelRef} type="button" className="today-bar-skip" onClick={cancel}>취소</button>
  </div>:<>
   <LessonTimeFix run={run} playing={playing} result={unrecorded} holdMs={JUST_MOVED_MS} onFix={()=>{fixedAt.current=performance.now();}}/>
   <button ref={nextRef} type="button" className="today-bar-next" onClick={()=>step('done')}>{playing?'이 활동 마치고 다음 활동':unrecorded&&!mine?.record?'다음 활동으로':'했어요 · 다음 단계 ▶'}</button>
   {!started&&<button type="button" className="today-bar-skip" onClick={()=>step('skipped')}><span className="today-bar-word">이번엔 </span>건너뛰기</button>}
  </>}
 </div>;
 return <>{guide}{portal(bar)}</>;
}
