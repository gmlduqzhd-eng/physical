import {useEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {loadTodayRun,saveTodayRun,useTodayRun} from '../../application/todayLessonStore';
import {STAGE_LABEL,currentStage,isStageGame,lessonPace,lessonPath,mainGameLabel,markBegun,remainingMinutes,type TodayRun} from '../../domain/todayLesson';
import {LessonTimeFix} from './LessonTimeFix';
import {getLessonActivity,setLessonConfirming,useLessonActivity} from './todayLessonActivity';
import {JUST_MOVED_MS,holdNext,justMoved,useLessonNext} from './lessonNext';
import {useModalDialog} from '../../application/useModalDialog';
import {useNow} from '../../application/useNow';
import {STEP_CONFIRM,stepConfirmed} from '../../application/stepKeys';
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

/**
 * 앱 전체에 하나 둔다. '오늘 수업' 중 지금 단계의 활동 화면에 있으면 'n/4 · 단계 · 남은 시간'과 '다음 ▶' 하나만 띄운다.
 * 단계 이름을 누르면 오늘 수업 화면(시간 옮기기·비 오는 날·수업 끝내기)이 열린다.
 * 활동을 하는 중에 누르면 한 번 묻는다. 묻는 동안에는 활동 시간을 멈추고, 단축키를 받지 않고, 초점을 창 안에 둔다(Esc는 취소).
 * '했어요'와 '건너뛰기'를 고르게 하지 않는다: 무엇으로 남길지는 활동과 lessonNext가 정한다.
 * 다른 활동 화면이나 활동 목록(/hub)에 가 있으면 수업 중이라는 것과 돌아갈 길만 보여 준다.
 */
export function TodayLessonBar(){
 const {pathname}=useLocation();
 const navigate=useNavigate(),goNext=useLessonNext();
 const run=useTodayRun();
 const activity=useLessonActivity();
 const [asking,setAsking]=useState<string|null>(null);
 // 공·도구 본게임은 활동 화면 대신 수업 화면(/hub/screen/:활동)에서 한다.
 const playId=/^\/(?:play|hub\/screen)\/([^/?#]+)/.exec(pathname)?.[1];
 const stage=run?currentStage(run):undefined;
 // 본게임 단계에서 '다른 본게임으로 한 판 더'로 연 게임도 지금 단계로 본다.
 const onStage=!!playId&&!!run&&!!stage&&isStageGame(run,playId);
 const extra=onStage&&stage?.gameId!==playId;
 const mine=onStage&&activity&&activity.gameId===playId?activity:null;
 const phase=mine?.phase,ask=!!asking&&asking===`${playId}:${phase}`;
 // 확인 창을 열며 활동 시간을 멈췄는지(이미 멈춰 있던 판은 취소해도 그대로 둔다).
 const held=useRef(false);
 const nextRef=useRef<HTMLButtonElement>(null);
 const refocus=useRef(false);
 const release=()=>{if(held.current){held.current=false;getLessonActivity()?.release?.();}};
 const cancel=()=>{release();refocus.current=true;setAsking(null);};
 const dialogRef=useModalDialog(ask,cancel);
 // 처음 초점은 '취소'에 둔다: Space·Enter를 무심코 눌러도 활동이 끝나거나 다음 활동으로 넘어가지 않는다.
 const cancelRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(ask)cancelRef.current?.focus();},[ask]);
 // 답하지 않은 채 판이 끝났으면 그 물음은 끝난 것이다. 지우지 않으면 다음 판을 시작할 때 저절로 다시 뜬다.
 useEffect(()=>{if(asking&&!ask)setAsking(null);},[asking,ask]);
 // 확인 창이 떠 있는 동안 게임이 리모컨 명령을 받지 않게 알린다.
 useEffect(()=>{setLessonConfirming(ask);return ()=>setLessonConfirming(false);},[ask]);
 // 취소하면 초점을 '다음 ▶'으로 돌려준다(창이 사라지며 초점을 잃지 않게).
 useEffect(()=>{if(ask)return;held.current=false;if(refocus.current){refocus.current=false;nextRef.current?.focus();}},[ask]);
 // 이 단계의 활동이 시작하거나 끝난 때를 적어 둔다. 한 판이 길어도 '오늘 수업' 화면이 멈춘 수업으로 보지 않게(playedAt),
 // 시작도 하지 않고 넘어간 단계를 한 것으로 남기지 않게(begunAt: 화면을 열기만 한 ready는 적지 않는다).
 useEffect(()=>{
  const now=loadTodayRun();
  if(phase&&now&&now.finishedAt===undefined)saveTodayRun({...(phase==='ready'?now:markBegun(now,Date.now(),playId)),playedAt:Date.now()});
 },[phase,playId]);
 if(!run||!stage)return null;
 const portal=(node:ReactNode)=>typeof document==='undefined'?node:createPortal(node,document.body);
 const total=run.plan.stages.length;
 // 진행 표시: 단계마다 점 하나(지난 단계 ●, 지금 단계는 강조한 ●, 남은 단계 ○). 뜻은 막대의 이름(aria-label)이 읽어 준다.
 const dots=<span className="today-bar-dots" aria-hidden="true">{run.plan.stages.map((s,i)=><i key={i} data-state={i<run.index?'done':i===run.index?'now':'next'} title={`${i+1}단계 · ${STAGE_LABEL[s.kind]}`}>{i<=run.index?'●':'○'}</i>)}</span>;
 if(!onStage){
  // 다른 활동 화면이나 활동 목록에 가 있는 경우: 수업 중이라는 것과 돌아갈 길만 보여 준다. '다음 ▶'을 두 번 누른 것이 여기에 걸려 같은 화면이 두 번 열리지 않게 한다.
  const now=`오늘 수업 ${run.index+1}/${total} 진행 중 · 지금 단계는 ${stage.title}`;
  return portal(<div className="today-bar" data-mode="away" role="region" aria-label={now}>
   {dots}<span className="today-bar-info"><Link className="today-bar-label" to="/today" title={now} aria-label="오늘 수업 보기" data-lesson-home>📋<span className="today-bar-word"> 오늘 수업</span> {run.index+1}/{total} 진행 중<span className="today-bar-title"> · 지금 단계: {stage.title}</span></Link><LessonLeft run={run}/></span>
   <button type="button" className="today-bar-next" onClick={()=>{if(!justMoved())navigate(lessonPath(run));}}>수업으로 돌아가기</button>
  </div>);
 }
 // 끝 화면에서 아직 남기지 않은 결과가 있는데 활동이 스스로 남길 수 없으면(확인을 받아야 하는 기록), 하는 중일 때처럼 한 번 묻는다.
 const playing=phase==='playing',finish=mine?.finish,unsaved=phase==='result'&&!mine?.record&&!mine?.ownsNext;
 const next=()=>{
  // 방금 넘어왔거나 시간 단추를 막 눌렀으면 두 번 누름으로 본다(활동 중이면 묻는 창도 뜨지 않게).
  if(justMoved())return;
  // 스페이스나 리모컨으로 '한 번 더 누르면 넘어가요'까지 보고 누른 것이면 창으로 또 묻지 않는다. 한 데까지 기록할 수 없을 때만 묻는다.
  if(stepConfirmed()&&mine?.record){goNext();return;}
  if(!playing&&!unsaved){goNext();return;}
  held.current=!!mine?.hold?.();
  setAsking(`${playId}:${phase}`);
 };
 const title=extra&&playId?mainGameLabel(playId):stage.title;
 const label=`오늘 수업 ${run.index+1}/${total} · ${STAGE_LABEL[stage.kind]} · ${title}${extra?' (한 판 더)':''}`;
 // 하는 중에는 이름을 눌러도 나가지 않는다(판이 끊기지 않게). 그때는 '다음 ▶'이 먼저 묻는다.
 const name=<>📋<span className="today-bar-word"> 오늘 수업</span> {run.index+1}/{total} · {STAGE_LABEL[stage.kind]}<span className="today-bar-title"> · {title}{extra?' · 한 판 더':''}</span></>;
 const askText=unsaved?'아직 기록하지 않았어요. 그냥 넘어가면 기록되지 않아요.':finish?'아직 게임 중이에요. 그냥 넘어가면 기록되지 않아요.':mine?.record?'아직 활동 중이에요. 다음으로 넘어갈까요?':'아직 활동 중이에요. 그냥 넘어가면 기록되지 않아요.';
 // 활동을 마쳤을 때만 채운 단추로 보인다. 그 전에는 활동 화면의 '▶ 시작'이 가장 눈에 띄어야 한다.
 const quiet=phase!=='result'&&phase!=='recorded';
 const bar=<div className="today-bar" data-mode={playing?'playing':undefined} data-quiet={quiet||undefined} data-asking={ask||undefined} role="region" aria-label={label}>
  {dots}<span className="today-bar-info">{playing||ask?<span className="today-bar-label" title={label}>{name}</span>:<Link className="today-bar-label" to="/today" title={label} aria-label={`오늘 수업 보기 · ${run.index+1}/${total} ${STAGE_LABEL[stage.kind]}`} data-lesson-home>{name}</Link>}<LessonLeft run={run}/></span>
  {ask?<div ref={dialogRef} tabIndex={-1} className="today-bar-ask" role="alertdialog" aria-modal="true" aria-label="다음으로 넘어갈까요?" aria-describedby="today-bar-ask-text">
   <span id="today-bar-ask-text" className="today-bar-ask-text">{askText}</span>
   {finish&&<button type="button" className="today-bar-next" onClick={()=>{held.current=false;setAsking(null);finish();}}>결과 보기</button>}
   <button type="button" className={finish?'today-bar-skip':'today-bar-next'} onClick={()=>{held.current=false;setAsking(null);goNext();}} data-step-next data-lesson-next="sure">다음 ▶</button>
   <button ref={cancelRef} type="button" className="today-bar-skip" onClick={cancel}>취소</button>
  </div>:<>
   <LessonTimeFix run={run} playing={playing} result={phase==='result'} holdMs={JUST_MOVED_MS} onFix={holdNext}/>
   {!mine?.ownsNext&&<button ref={nextRef} type="button" className="today-bar-next" onClick={next} data-step-next={quiet?STEP_CONFIRM:''} data-lesson-next="bar">다음 ▶</button>}
  </>}
 </div>;
 return portal(bar);
}
