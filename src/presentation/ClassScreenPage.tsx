import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {AVAILABLE_GAMES} from '../domain/gamesData';
import {mergedTargetId} from '../domain/homeCatalog';
import {LOW_GRADE,lowRules} from '../domain/lowGradeReview';
import {activityDetail} from './activityDetail';
import {FlowShell} from './FlowShell';
import {safeReturnPath} from '../application/teacherLoginPrefs';
import {readJsonStorage,writeStorage} from '../application/browserStorage';
import {CLOCK_KEY,NARROW_SCREEN,SCORE_KEY,SCREEN_MINUTES,asksForBoard,boardOpened,clockLeft,clockState,finishClock,newClock,parseScreenScores,pauseClock,reopenClock,resetClock,scoreOwner,screenOrder,splitHow,startClock,worthRecording,type ScreenClock} from '../domain/classScreen';
import {sfxCoin,sfxGo,sfxStop,sfxTimerTick,unlockAudio} from '../application/soundEffects';
import {useMediaQuery} from '../application/useMediaQuery';
import {useDoneActivities} from '../application/doneActivities';
import {newPlayId,readProgress,recordPlay} from '../application/classProgressStore';
import {LessonRound,LessonRoundIdea} from './components/LessonRound';
import {LessonMainMore} from './components/LessonMainMore';
import {JUST_MOVED_MS,holdNext,justMoved} from './components/lessonNext';
import {useReportLessonActivity} from './components/todayLessonActivity';
import {mainOf} from '../domain/todayMains';
import {QUEST_META,isQuestId} from '../domain/movementQuests';
import {currentStage,isStageGame} from '../domain/todayLesson';
import {useTodayRun} from '../application/todayLessonStore';
import {currentClassId} from '../application/classRosterStore';
import {localDate} from '../domain/classJourney';
import {printHref} from '../domain/printSets';
import {ActivityNoteView} from './components/ActivityNote';
import {softDisabled} from './softDisabled';
import {SaveFailed} from './components/SaveFailed';
import {LayoutDiagram} from './components/LayoutDiagram';
import {usesLayoutPicture} from '../domain/startPictures';
import {layoutFor} from '../domain/layoutDiagrams';
import './SportsClassroom.css';
import './ClassScreenPage.css';

/**
 * 수업 화면: 활동 하나를 띄워 규칙(번호 붙여 크게)과 시계를 한 화면에서 쓴다. 시작 전에 보이는 단추는 '▶ 시작'과 '더보기'뿐이다.
 * 점수판은 두 편이 점수를 겨루는 활동에만 처음부터 있고, 시간 고르기·인쇄 같은 나머지는 모두 '더보기'에 접어 둔다.
 * TV·노트북은 왼쪽에 규칙, 오른쪽에 시계. 운동장에서 쓰는 휴대폰은 시계와 시작부터 놓는다.
 */
const TEAMS=[{name:'청팀',color:'var(--sports-team-0)'},{name:'홍팀',color:'var(--sports-team-1)'}] as const;
const clock=(sec:number)=>{const s=Math.ceil(Math.max(0,sec));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
const STATUS={fresh:'',running:'시간이 가고 있어요',paused:'멈췄어요',over:'끝! 모두 멈춰요'} as const;

/** 시계·점수판·더보기. 시계가 가는 동안 이 조각만 다시 그린다. board: 점수판을 처음부터 보여 줄 활동이나 주소인지. children: '더보기'에 함께 접어 둘 것. */
function ScreenSide({id,board,perRound,children}:{id:string;board:boolean;/** 점수로 한 판을 겨루는 활동: 새 판은 0:0부터 센다. */perRound:boolean;children?:ReactNode}){
 const run=useTodayRun(),[confirm,setConfirm]=useState(false);
 // 수업 중이면 이 단계를 시작한 시각. 시계를 이 단계에 묶어 두어 새로고침하거나 다녀와도 이어진다. 수업이 아니면 예전처럼 늘 처음부터다.
 const [stage]=useState(()=>run&&currentStage(run)?.kind==='main'&&isStageGame(run,id)?run.stageStartedAt:0);
 const [c,setClock]=useState<ScreenClock>(()=>(stage?reopenClock(readJsonStorage(CLOCK_KEY,'session'),id,stage,Date.now()):undefined)??newClock(Date.now()));
 const [left,setLeft]=useState(()=>clockLeft(c,Date.now()));
 // 막대와 타이머가 나중에 부르는 함수도 늘 지금 시계를 보게 한다.
 const live=useRef(c),face=useRef<HTMLElement>(null),said=useRef<HTMLParagraphElement>(null),againAt=useRef(-JUST_MOVED_MS),turnedAt=useRef(-JUST_MOVED_MS);
 // 시작·멈춤을 두 번 누르면 그 자리에 온 '멈춤'·'이어서'·'한 판 끝'까지 눌린다. 바로 뒤의 누름은 세지 않는다.
 const turn=(go:()=>void)=>{const now=performance.now();if(now-turnedAt.current<JUST_MOVED_MS)return;turnedAt.current=now;go();};
 const put=(next:ScreenClock)=>{live.current=next;setClock(next);setLeft(clockLeft(next,Date.now()));if(stage)writeStorage(CLOCK_KEY,JSON.stringify({id,stage,...next}),'session');};
 const {total}=c,state=clockState(c),running=state==='running',fresh=state==='fresh',over=state==='over';
 // 나갈 때는 나간 때(leftAt)를 함께 적어, 다른 화면에 가 있던 동안을 이 화면을 띄워 둔 시간으로 세지 않는다.
 useEffect(()=>{if(!stage)return;const save=(left?:number)=>{writeStorage(CLOCK_KEY,JSON.stringify({id,stage,...live.current,...(left?{leftAt:left}:{})}),'session');};save();return()=>save(Date.now());},[id,stage]);
 /** 한 판이 끝났다. 수업 중이면 이 판 번호로 한 번만 기록한다. at: 정말 끝난 때(화면이 잠들었다 깨면 지금보다 앞이다). */
 const finish=(at:number)=>{const now=live.current;if(clockState(now)==='over')return;
  if(stage){recordPlay(id,Math.min(Date.now(),at),now.play);holdNext();}
  else holdNext();
  put(finishClock(now));};
 const ending=useRef(finish);ending.current=finish;
 useEffect(()=>{
  if(!running)return;
  let beep=-1;
  const tick=()=>{const remain=clockLeft(live.current,Date.now()),sec=Math.ceil(remain);setLeft(sec);
   if(remain<=0){ending.current(live.current.endAt??Date.now());sfxStop();return;}
   if(sec<=5&&sec!==beep){beep=sec;sfxTimerTick(sec);}};
  const timer=setInterval(tick,100);document.addEventListener('visibilitychange',tick);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[running]);
 // 긴 호루라기는 '모두 멈춰요'다. 세던 시간을 멈추면(멈춤·처음으로·다른 시간) 어디서나 이 소리가 난다.
 const choose=(minutes:number)=>{if(running)sfxStop();put(resetClock(live.current,minutes));};
 // '한 판 더'를 두 번 누르면 그 자리에 온 '▶ 시작'까지 눌린다. 바로 뒤의 누름은 세지 않는다.
 const start=()=>{const now=live.current,ended=clockState(now)==='over';if(performance.now()-againAt.current<JUST_MOVED_MS)return;
  // '한 판 끝'을 두 번 누르면 그 자리에 온 '다시 시작'까지 눌린다.
  if(ended&&justMoved())return;unlockAudio();sfxGo();if(ended)newRound();
  put(startClock(ended?resetClock(now):now,Date.now(),newPlayId()));};
 /** 시계를 멈춘다. 그사이 시간이 다 됐으면 멈춘 것이 아니라 끝난 것이다. 멈췄으면 true. */
 const stop=()=>{const now=live.current;if(now.endAt===undefined)return false;if(clockLeft(now,Date.now())<=0){finish(now.endAt);return false;}put(pauseClock(now,Date.now()));return true;};
 const pause=()=>{sfxStop();stop();};
 // '한 판 끝'을 두 번 누르면 그 자리에 온 '한 판 더'까지 눌려 끝났다는 소식이 사라진다. 바로 뒤의 누름은 세지 않는다('다음 ▶'과 같은 규칙).
 const again=()=>{if(justMoved())return;againAt.current=performance.now();newRound();choose(total/60);};
 // 누르던 단추가 사라졌으면 초점을 끝 소식이나 시계로 옮긴다: '▶ 시작'에 두면 Enter를 이어 누를 때 하지 않은 판이 시작된다.
 useEffect(()=>{if(document.activeElement&&document.activeElement!==document.body)return;
  if(over&&!(stage&&run))said.current?.focus({preventScroll:true});else if(!over&&againAt.current>0)face.current?.focus({preventScroll:true});},[over,stage,run]);
 // 수업 밖에서 점수판만 쓰면 반과 날짜에 묶는다. 다음 시간에 다른 반으로 바꾸고 열면 0부터 센다.
 // 띄워 둔 채 날이 바뀌거나 다른 탭에서 반을 바꿨으면, 화면으로 돌아왔을 때 0부터 센다. 그 전까지의 점수는 처음 주인 것으로만 적는다.
 const saved=()=>readJsonStorage(SCORE_KEY,'session'),whose=()=>scoreOwner(currentClassId(),localDate()),[owner,setOwner]=useState(whose);
 const [scores,setScores]=useState<[number,number]>(()=>parseScreenScores(saved(),id,stage,owner)),[opened,setOpened]=useState(()=>boardOpened(saved(),id,stage,owner));
 useEffect(()=>{if(stage)return;const again=()=>{const now=whose();if(document.visibilityState==='hidden'||now===owner)return;setOwner(now);setScores([0,0]);setOpened(false);setConfirm(false);};
  document.addEventListener('visibilitychange',again);window.addEventListener('focus',again);return()=>{document.removeEventListener('visibilitychange',again);window.removeEventListener('focus',again);};},[stage,owner]);
 const scored=scores.some(Boolean);
 // 판을 끝내지 않고 '다음 ▶'을 누르면 한 만큼 했을 때만 한 판으로 남긴다. 남긴 판은 시계도 비워, 돌아와도 다시 기록하지 않는다.
 const record=()=>{const now=live.current;if(!worthRecording(now,Date.now(),readProgress().plays.some(x=>x.id===id&&x.at>=stage),scored))return;recordPlay(id,Date.now(),now.play??newPlayId());put(resetClock(now));};
 // 확인 창이 떠 있는 동안에는 소리 없이 멈췄다가 그대로 이어 간다. 시계를 켜지 않아도 점수를 매기기 시작했으면 하는 중이다.
 useReportLessonActivity(stage?{gameId:id,phase:over?'recorded':fresh&&!scored?'ready':'playing',ownsNext:over,record,hold:stop,release:()=>{if(clockState(live.current)==='paused')put(startClock(live.current,Date.now(),newPlayId()));}}:null);

 const keep=(next:[number,number],open:boolean)=>{setScores(next);setOpened(open);writeStorage(SCORE_KEY,JSON.stringify({type:id,stage,owner,scores:next,open}),'session');};
 // 점수를 얻을 때만 소리가 난다. 잘못 눌러 빼거나 0으로 돌릴 때는 조용하다.
 const add=(team:0|1,amount:number)=>{if(amount>0){unlockAudio();sfxCoin();}const next:[number,number]=[...scores];next[team]=Math.min(999,Math.max(0,next[team]+amount));keep(next,opened);};
 const newRound=()=>{if(perRound&&scored)keep([0,0],opened);};
 const shown=board||opened;
 return <div className="class-screen-side">
  <section className="class-screen-box class-screen-timer" aria-label="시계" data-class-screen-timer={state}>
   {over&&stage&&run?<LessonRound gameId={id} onAgain={again}/>:<>
    <h2 className="sports-sr">시계</h2>
    <strong ref={face} tabIndex={-1} className="class-screen-clock" role="timer" aria-live="off" aria-label={`남은 시간 ${clock(left)}`} data-done={over?'yes':'no'} data-last={running&&left<=5?'yes':'no'}>{clock(left)}</strong>
    <p ref={said} tabIndex={-1} className={over?'class-screen-over':'sports-sr'} role="status">{STATUS[state]}</p>
    <div className="class-screen-run">{over?<button key="again" type="button" className="primary" onClick={start} data-step-next>▶ 다시 시작</button>:running?<button type="button" onClick={()=>turn(pause)}>멈춤</button>:<button type="button" className="primary" onClick={()=>turn(start)} data-step-next>{fresh?'▶ 시작':'▶ 이어서'}</button>}
     {state==='paused'&&<button type="button" className="class-screen-finish" onClick={()=>turn(()=>finish(Date.now()))} data-round-end>한 판 끝</button>}</div></>}
  </section>
  {shown&&<section className="class-screen-box class-screen-scores" aria-label="점수" data-class-screen-scores><h2 className="sports-sr">점수</h2><div className="class-screen-teams">{TEAMS.map((team,i)=><article key={team.name} className="class-screen-team" style={{borderColor:team.color}}>
   <h3 style={{color:team.color}}>{team.name}</h3>
   <strong className="class-screen-score" aria-live="polite"><span className="sports-sr">{team.name} </span>{scores[i]}</strong>
   <div className="class-screen-row"><button type="button" {...softDisabled(scores[i]===0,()=>add(i as 0|1,-1))} aria-label={`${team.name} 1점 빼기`}>−1</button><button type="button" onClick={()=>add(i as 0|1,1)} aria-label={`${team.name} 1점 더하기`} data-score-add>+1</button></div>
  </article>)}</div></section>}
  <details className="class-screen-more" data-class-more><summary>더보기</summary>
   <div className="class-screen-row class-screen-presets" role="group" aria-label="시간 고르기">{SCREEN_MINUTES.map(m=><button key={m} type="button" aria-pressed={total===m*60} onClick={()=>choose(m)}>{m}분</button>)}
    <button type="button" {...softDisabled(fresh,()=>choose(total/60))}>처음으로</button></div>
   {(shown||!board)&&<div className="class-screen-row">{!board&&<button type="button" onClick={()=>keep(scores,!opened)} data-board-toggle>{opened?'점수판 닫기':'🏁 점수판 열기'}</button>}
    {shown&&!confirm&&<button type="button" disabled={!scores[0]&&!scores[1]} onClick={()=>setConfirm(true)}>점수 0으로</button>}</div>}
   {shown&&confirm&&<div className="sports-confirm" role="alert"><p>두 팀 점수를 모두 0으로 할까요?</p><button type="button" onClick={()=>setConfirm(false)}>그대로 두기</button><button type="button" onClick={()=>{keep([0,0],opened);setConfirm(false);}}>0으로 하기</button></div>}
   {stage>0&&<LessonMainMore gameId={id}/>}
   {children}
  </details>
 </div>;
}

export function ClassScreenPage(){
 const {gameType=''}=useParams(),[params]=useSearchParams();
 const id=mergedTargetId(gameType)||gameType,game=AVAILABLE_GAMES.find(g=>g.type===id);
 // 수업 중에 넘어가는 단추는 '다음 ▶' 하나다. 여기는 화면 이름으로 부르는 돌아가기일 뿐이다.
 const back=safeReturnPath(params.get('returnTo'))??'/hub',fromToday=back.startsWith('/today'),backLabel=fromToday?undefined:'활동 목록으로';
 const {isDone,toggleDone,doneKey}=useDoneActivities();
 const [full,setFull]=useState(false),[low,setLow]=useState(()=>params.get('low')==='1');
 // 눈에 보이는 차례와 키보드·읽기 차례가 같도록, CSS로 자리만 바꾸지 않고 그리는 차례를 바꾼다.
 const run=useTodayRun(),narrow=useMediaQuery(NARROW_SCREEN);
 const canFull=typeof document!=='undefined'&&!!document.documentElement.requestFullscreen;
 useEffect(()=>{const on=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',on);return()=>document.removeEventListener('fullscreenchange',on);},[]);
 const toggleFull=()=>{if(document.fullscreenElement)void document.exitFullscreen?.().catch(()=>{});else void document.documentElement.requestFullscreen?.().catch(()=>{});};
 if(!game)return <FlowShell back={back} backLabel={backLabel}><div role="status" className="notice"><p>이 활동을 찾을 수 없어요.</p><Link to="/hub">활동 찾기로</Link></div></FlowShell>;
 const d=activityDetail(game),kid=game.grades.includes(LOW_GRADE)?lowRules(game.type):undefined,main=mainOf(game.type),rules=kid&&low?kid:main?.rules??d.rules,how=main?.how?splitHow(main.how):undefined;
 // 활동만의 안전 약속(풍선 조각·책상 간격)이 있으면 모두, 없으면 공통 문장 하나만 보여 준다.
 const safety=(isQuestId(game.type)?QUEST_META[game.type].safety:undefined)??d.safety.slice(0,1);
 // 수업 중에는 한 판이 끝날 때마다 바꿔 볼 것 하나를 알려 주므로, 목록은 따로 열었을 때만 보여 준다.
 const inLesson=!!run&&currentStage(run)?.kind==='main'&&isStageGame(run,game.type),rounds=inLesson?[]:main?.rounds??[];
 // 이 활동에 쓰는 번호·모양 표식이나 카드가 있으면 여기서 바로 인쇄하러 간다.
 const sheet=printHref(game.type);
 const more=<>
  {!!how?.later&&<p className="class-screen-later" data-class-how-later><strong>반 전체로 하기</strong> · {how.later}</p>}
  {rounds.length>0&&<div className="class-screen-rounds" data-class-rounds><h3>🔄 판마다 이렇게 바꿔요</h3><ul>{rounds.map((r,i)=><li key={r}><strong>{i+2}판</strong><span>{r}</span></li>)}</ul></div>}
  <div className="class-screen-row class-screen-actions">
   {kid&&<button type="button" aria-pressed={low} onClick={()=>setLow(!low)} data-low-toggle>🐣 1~2학년용 짧은 규칙</button>}
   {canFull&&<button type="button" onClick={toggleFull} aria-pressed={full}>{full?'전체 화면 끝내기':'⛶ 전체 화면'}</button>}
   <button type="button" onClick={()=>window.print()} data-print>🖨 규칙 인쇄</button>
   {sheet&&<Link className="secondary" to={sheet} data-print-set>🖨 인쇄용 표식·카드</Link>}
   <button type="button" aria-pressed={isDone(game.type)} onClick={()=>toggleDone(game.type)} data-done-toggle>{isDone(game.type)?'✅ 해 봤어요':'해 봤어요 표시'}</button>
   <Link className="secondary" to={`/play/${game.type}?${new URLSearchParams({returnTo:fromToday?back:`/hub/screen/${game.type}?${new URLSearchParams({returnTo:back})}`})}`}>앱으로 활동 열기</Link>
  </div><SaveFailed keys={[doneKey]} what="‘해 봤어요’ 표시를"/></>;
 const parts={
  rules:<section key="rules" className="class-screen-box class-screen-rules" aria-labelledby="class-screen-rules-title" data-class-screen-rules>
    <h2 id="class-screen-rules-title">📋 규칙{kid&&low?' · 1~2학년':''}</h2>
    <LessonRoundIdea gameId={game.type}/>
    <ol>{rules.map((r,i)=><li key={r}><span className="class-screen-num" aria-hidden="true">{i+1}</span><span>{r}</span></li>)}</ol>
    {/* 자리 그림: 책상 배치 그림이 이미 있는 활동은 그것을 쓴다(인쇄 고리는 여기 두지 않는다). */}
    {usesLayoutPicture(game.type)&&<LayoutDiagram spec={layoutFor(game.type)}/>}
    {!!main?.gear.length&&<p className="class-screen-safety" data-class-gear><strong>챙길 것</strong> · {main.gear.join(' / ')}</p>}
    {/* 화면에는 첫 말만 두고 나머지는 '더보기'에 둔다. 종이 한 장에는 모두 찍힌다. */}
    {how&&<p className="class-screen-safety" data-class-how><strong>반 전체로 하기</strong> · {how.first}{how.later&&<span className="class-screen-paper"> {how.later}</span>}</p>}
    {safety.length>0&&<p className="class-screen-safety" data-class-safety><strong>안전</strong> · {safety.join(' ')}</p>}
    <ActivityNoteView id={game.type} className="class-screen-note"/>
   </section>,
  side:<ScreenSide key={`side-${game.type}`} id={game.type} perRound={!!main?.scores} board={!!main?.scores||asksForBoard(game.type,params.get('score'),back)}>{more}</ScreenSide>,
 };
 return <FlowShell back={back} backLabel={backLabel} className="class-screen-page" more={false}>
  <section className="class-screen-head"><h1><span aria-hidden="true">{game.emoji}</span> {game.name}</h1></section>
  {/* 돌리거나 창을 줄여도 시계가 처음으로 돌아가지 않게 같은 부모 안에서 차례만 바꾼다. */}
  <div className="class-screen-grid">{screenOrder(narrow).map(part=>parts[part])}</div>
 </FlowShell>;
}
