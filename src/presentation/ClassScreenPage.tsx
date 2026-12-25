import {useEffect,useRef,useState} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {AVAILABLE_GAMES} from '../domain/gamesData';
import {mergedTargetId} from '../domain/homeCatalog';
import {LOW_GRADE,lowRules} from '../domain/lowGradeReview';
import {activityDetail} from './activityDetail';
import {FlowShell} from './FlowShell';
import {safeReturnPath} from '../application/teacherLoginPrefs';
import {readJsonStorage,writeStorage} from '../application/browserStorage';
import {NARROW_SCREEN,SCREEN_MINUTES,parseScreenScores,screenOrder} from '../domain/classScreen';
import {sfxCoin,sfxGo,sfxStop,sfxTimerTick,unlockAudio} from '../application/soundEffects';
import {useMediaQuery} from '../application/useMediaQuery';
import {useDoneActivities} from '../application/doneActivities';
import {LessonRound} from './components/LessonRound';
import {mainOf} from '../domain/todayMains';
import {QUEST_META,isQuestId} from '../domain/movementQuests';
import {currentStage,isStageGame} from '../domain/todayLesson';
import {useTodayRun} from '../application/todayLessonStore';
import {printHref} from '../domain/printSets';
import {ActivityNoteView} from './components/ActivityNote';
import {softDisabled} from './softDisabled';
import {SaveFailed} from './components/SaveFailed';
import './SportsClassroom.css';
import './ClassScreenPage.css';

/**
 * 수업 화면: 활동 하나를 띄워 규칙(번호 붙여 크게)·시간 재기·두 팀 점수판을 한 화면에서 쓴다.
 * TV·노트북은 왼쪽에 규칙, 오른쪽에 시간·점수. 운동장에서 쓰는 휴대폰은 시간·점수 → 기록하기 → 규칙 → 다른 단추 차례로 놓는다.
 */
const SCORE_KEY='physical_class_screen_v1';
const TEAMS=[{name:'청팀',color:'var(--sports-team-0)'},{name:'홍팀',color:'var(--sports-team-1)'}] as const;
const clock=(sec:number)=>{const s=Math.ceil(Math.max(0,sec));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};

function ScreenTimer(){
 const [total,setTotal]=useState(180),[left,setLeft]=useState(180),[running,setRunning]=useState(false);
 const endAt=useRef(0),lastBeep=useRef(-1);
 useEffect(()=>{
  if(!running)return;
  const tick=()=>{const remain=Math.max(0,(endAt.current-Date.now())/1000),sec=Math.ceil(remain);setLeft(remain);
   if(remain<=0){setRunning(false);sfxStop();return;}
   if(sec<=5&&sec!==lastBeep.current){lastBeep.current=sec;sfxTimerTick(sec);}};
  const timer=setInterval(tick,100);document.addEventListener('visibilitychange',tick);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[running]);
 const done=!running&&left<=0,fresh=!running&&left===total;
 // 긴 호루라기는 '모두 멈춰요'다. 세던 시간을 멈추면(멈춤·처음으로·다른 시간) 어디서나 이 소리가 난다.
 const choose=(minutes:number)=>{if(running)sfxStop();setRunning(false);setTotal(minutes*60);setLeft(minutes*60);};
 const start=()=>{unlockAudio();sfxGo();const from=left>0?left:total;if(left<=0)setLeft(total);endAt.current=Date.now()+from*1000;lastBeep.current=-1;setRunning(true);};
 const pause=()=>{sfxStop();setLeft(Math.max(0,(endAt.current-Date.now())/1000));setRunning(false);};
 return <section className="class-screen-box class-screen-timer" aria-labelledby="class-screen-timer-title" data-class-screen-timer>
  <div className="class-screen-box-head"><h2 id="class-screen-timer-title">⏱ 시간</h2>
   <div className="class-screen-presets" role="group" aria-label="시간 고르기">{SCREEN_MINUTES.map(m=><button key={m} type="button" aria-pressed={total===m*60} onClick={()=>choose(m)}>{m}분</button>)}</div></div>
  <strong className="class-screen-clock" role="timer" aria-live="off" aria-label={`남은 시간 ${clock(left)}`} data-done={done?'yes':'no'} data-last={running&&left<=5?'yes':'no'}>{clock(left)}</strong>
  <div className="class-screen-row class-screen-run"><p className="class-screen-status" role="status">{done?'끝! 모두 멈춰요':running?'시간이 가고 있어요':fresh?'시작을 눌러요':'멈췄어요'}</p>
   {running?<button type="button" onClick={pause}>멈춤</button>:<button type="button" className="primary" onClick={start}>{done?'▶ 다시 시작':fresh?'▶ 시작':'▶ 이어서'}</button>}
   <button type="button" {...softDisabled(fresh,()=>choose(total/60))}>처음으로</button></div>
 </section>;
}

function ScreenScores({type}:{type:string}){
 const [scores,setScores]=useState<[number,number]>(()=>parseScreenScores(readJsonStorage(SCORE_KEY,'session'),type));
 const [confirm,setConfirm]=useState(false);
 const save=(next:[number,number])=>{setScores(next);writeStorage(SCORE_KEY,JSON.stringify({type,scores:next}),'session');};
 // 점수를 얻을 때만 소리가 난다. 잘못 눌러 빼거나 0으로 돌릴 때는 조용하다.
 const add=(team:0|1,amount:number)=>{if(amount>0){unlockAudio();sfxCoin();}const next:[number,number]=[...scores];next[team]=Math.min(999,Math.max(0,next[team]+amount));save(next);};
 return <section className="class-screen-box class-screen-scores" aria-labelledby="class-screen-score-title" data-class-screen-scores>
  <div className="class-screen-box-head"><h2 id="class-screen-score-title">🏁 점수</h2>{!confirm&&<button type="button" className="class-screen-reset" disabled={!scores[0]&&!scores[1]} onClick={()=>setConfirm(true)}>점수 0으로</button>}</div>
  {confirm&&<div className="sports-confirm" role="alert"><p>두 팀 점수를 모두 0으로 할까요?</p><button type="button" onClick={()=>setConfirm(false)}>그대로 두기</button><button type="button" className="primary" onClick={()=>{save([0,0]);setConfirm(false);}}>0으로 하기</button></div>}
  <div className="class-screen-teams">{TEAMS.map((team,i)=><article key={team.name} className="class-screen-team" style={{borderColor:team.color}}>
   <h3 style={{color:team.color}}>{team.name}</h3>
   <strong className="class-screen-score" aria-live="polite"><span className="sports-sr">{team.name} </span>{scores[i]}</strong>
   <div className="class-screen-row"><button type="button" {...softDisabled(scores[i]===0,()=>add(i as 0|1,-1))} aria-label={`${team.name} 1점 빼기`}>−1</button><button type="button" className="primary" onClick={()=>add(i as 0|1,1)} aria-label={`${team.name} 1점 더하기`}>+1</button></div>
  </article>)}</div>
 </section>;
}

export function ClassScreenPage(){
 const {gameType=''}=useParams(),[params]=useSearchParams();
 const id=mergedTargetId(gameType)||gameType,game=AVAILABLE_GAMES.find(g=>g.type===id);
 const back=safeReturnPath(params.get('returnTo'))??'/hub',fromToday=back.startsWith('/today'),backLabel=fromToday?'오늘 수업으로':'활동 목록으로';
 const {isDone,toggleDone,doneKey}=useDoneActivities();
 const [full,setFull]=useState(false),[low,setLow]=useState(()=>params.get('low')==='1');
 // 눈에 보이는 차례와 키보드·읽기 차례가 같도록, CSS로 자리만 바꾸지 않고 그리는 차례를 바꾼다.
 const run=useTodayRun(),narrow=useMediaQuery(NARROW_SCREEN),rulesTitle=useRef<HTMLHeadingElement>(null);
 const canFull=typeof document!=='undefined'&&!!document.documentElement.requestFullscreen;
 useEffect(()=>{const on=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',on);return()=>document.removeEventListener('fullscreenchange',on);},[]);
 const toggleFull=()=>{if(document.fullscreenElement)void document.exitFullscreen?.().catch(()=>{});else void document.documentElement.requestFullscreen?.().catch(()=>{});};
 if(!game)return <FlowShell back={back} backLabel={backLabel}><div role="status" className="notice"><p>이 활동을 찾을 수 없어요.</p><Link to="/hub">활동 고르기로</Link></div></FlowShell>;
 const d=activityDetail(game),kid=game.grades.includes(LOW_GRADE)?lowRules(game.type):undefined,main=mainOf(game.type),rules=kid&&low?kid:main?.rules??d.rules,how=main?.how;
 // 활동만의 안전 약속(풍선 조각·책상 간격)이 있으면 모두, 없으면 공통 문장 하나만 보여 준다.
 const safety=(isQuestId(game.type)?QUEST_META[game.type].safety:undefined)??d.safety.slice(0,1);
 // 수업 중에는 '한 판 끝' 줄이 이번 판에 바꿔 볼 것 하나를 알려 주므로, 목록은 따로 열었을 때만 보여 준다.
 const inLesson=!!run&&currentStage(run)?.kind==='main'&&isStageGame(run,game.type),rounds=inLesson?[]:main?.rounds??[];
 const showRules=()=>{const title=rulesTitle.current;title?.focus({preventScroll:true});title?.closest('section')?.scrollIntoView({block:'start'});};
 // 이 활동에 쓰는 번호·모양 표식이나 카드가 있으면 여기서 바로 인쇄하러 간다.
 const sheet=printHref(game.type);
 const actions=<div key="actions" className="class-screen-more"><div className="class-screen-row class-screen-actions">
   {canFull&&<button type="button" onClick={toggleFull} aria-pressed={full}>{full?'전체 화면 끝내기':'⛶ 전체 화면'}</button>}
   <button type="button" onClick={()=>window.print()} data-print>🖨 규칙 인쇄</button>
   {sheet&&<Link className="secondary" to={sheet} data-print-set>🖨 인쇄용 표식·카드</Link>}
   <button type="button" aria-pressed={isDone(game.type)} onClick={()=>toggleDone(game.type)} data-done-toggle>{isDone(game.type)?'✅ 해 봤어요':'해 봤어요 표시'}</button>
   <Link className="secondary" to={`/play/${game.type}?${new URLSearchParams({returnTo:fromToday?back:`/hub/screen/${game.type}?${new URLSearchParams({returnTo:back})}`})}`}>앱으로 활동 열기</Link>
  </div><SaveFailed keys={[doneKey]} what="‘해 봤어요’ 표시를"/></div>;
 const parts={
  actions,
  round:<LessonRound key={game.type} gameId={game.type}/>,
  rules:<section key="rules" className="class-screen-box class-screen-rules" aria-labelledby="class-screen-rules-title" data-class-screen-rules>
    <h2 id="class-screen-rules-title" ref={rulesTitle} tabIndex={-1}>📋 규칙{kid&&low?' · 1~2학년':''}</h2>
    {kid&&<button type="button" className="class-screen-low" aria-pressed={low} onClick={()=>setLow(!low)} data-low-toggle>🐣 1~2학년용 짧은 규칙</button>}
    <ol>{rules.map((r,i)=><li key={r}><span className="class-screen-num" aria-hidden="true">{i+1}</span><span>{r}</span></li>)}</ol>
    {!!main?.gear.length&&<p className="class-screen-safety" data-class-gear><strong>챙길 것</strong> · {main.gear.join(' / ')}</p>}
    {how&&<p className="class-screen-safety" data-class-how><strong>반 전체로 하기</strong> · {how}</p>}
    {safety.map((line,i)=><p key={line} className="class-screen-safety" data-class-safety>{i===0&&<><strong>안전</strong> · </>}{line}</p>)}
    {rounds.length>0&&<div className="class-screen-rounds" data-class-rounds><h3>🔄 판마다 이렇게 바꿔요</h3><ul>{rounds.map((r,i)=><li key={r}><strong>{i+2}판</strong><span>{r}</span></li>)}</ul></div>}
    <ActivityNoteView id={game.type} className="class-screen-note"/>
   </section>,
  side:<div key={`side-${game.type}`} className="class-screen-side"><ScreenTimer/><ScreenScores type={game.type}/></div>,
 };
 return <FlowShell back={back} backLabel={backLabel} className="class-screen-page">
  <section className="class-screen-head"><h1><span aria-hidden="true">{game.emoji}</span> {game.name}</h1>
   {narrow?<button type="button" className="class-screen-jump" onClick={showRules} data-rules-jump>📋 규칙 보기</button>:actions}</section>
  {/* 돌리거나 창을 줄여도 시계·기록이 처음으로 돌아가지 않게 같은 부모 안에서 차례만 바꾼다. */}
  <div className="class-screen-grid">{screenOrder(narrow).map(part=>parts[part])}</div>
 </FlowShell>;
}
