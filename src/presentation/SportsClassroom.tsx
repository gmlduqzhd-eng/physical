import {ExportMenu} from './components/ExportMenu';
import type {ExportTable} from '../application/documentExport';
import {useEffect,useMemo,useRef,useState} from 'react';
import {SCREEN,placeLabels} from '../domain/glossary';
import {useRunningClock} from '../application/useRunningClock';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {isUnsaved,readJsonStorage,readStorage,writeStorage} from '../application/browserStorage';
import {useStorageWatch} from '../application/storageSync';
import {awardMedals,clearTally,medalKey,useTally} from '../application/medalStore';
import {sfxFanfare,sfxGo,sfxStop,sfxTimerTick,unlockAudio} from '../application/soundEffects';
import {LESSON_STAGES,MEDAL_LABEL,awardReady,blankResults,parseLessonProgress,resumeClock,startScores,SPORT_BY_ID,SPORT_FILTERS,SPORT_GROUPS,TEAM_COLORS,TEAM_NAMES,filterSports,formatResult,medalStandings,rankTeams,scoreChange,type MatchClock,type MedalTally,type SportEvent,type SportFilter,type SportGrade} from '../domain/sportsClassroom';
import {hasDeepDive} from '../domain/sportDeepDive';
import {OfflineReady} from './components/OfflineReady';
import {softDisabled} from './softDisabled';
import {SaveFailed,SaveFailedNote} from './components/SaveFailed';
import {ClassSwitcher} from './components/ClassSwitcher';
import {seriesFromQuery,seriesLessonPath,type SeriesLesson,type SportSeries} from '../domain/sportSeries';
import {currentClassId,useClassRoster} from '../application/classRosterStore';
import {SERIES_BASE,markSeries,readSeries} from '../application/sportSeriesStore';
import {newPlayId,progressSaveFailed,recordPlay,retryProgress,useClassProgress} from '../application/classProgressStore';
import {sportRecordId} from '../domain/classProgress';
import {openedSportPlay,recordedToday,sportRecordName} from '../domain/classProgressSport';
import {localDate} from '../domain/classJourney';
import {classStorageKey,currentClass} from '../domain/classRoster';
import './PlayExperiences.css';
import './SportsClassroom.css';

const MEDAL_ICON={gold:'🥇',silver:'🥈',bronze:'🥉'} as const;

function MedalTable({tally,onReset}:{tally:MedalTally;onReset?:()=>void}){
 const rows=medalStandings(tally),name=currentClass(useClassRoster()).name;
 if(!rows.length)return <p className="sports-muted">아직 시상한 메달이 없어요. 경기를 마치고 시상하면 여기에 모여요.</p>;
 return <><SaveFailed keys={[medalKey()]} what="메달을"/><table className="sports-medals"><caption>{name} 종합 메달 순위</caption><thead><tr><th scope="col">팀</th><th scope="col">🥇 금</th><th scope="col">🥈 은</th><th scope="col">🥉 동</th></tr></thead><tbody>{rows.map(r=><tr key={r.team}><th scope="row">{r.team}</th><td>{r.gold}</td><td>{r.silver}</td><td>{r.bronze}</td></tr>)}</tbody></table><ExportMenu table={():ExportTable=>({title:`${name} 종합 메달`,fileBase:'종합메달',meta:[['저장한 때',new Date().toLocaleString('ko-KR')]],headers:['팀','금','은','동'],rows:rows.map(r=>[r.team,r.gold,r.silver,r.bronze])})}/>{onReset&&<button onClick={onReset}>메달 기록 초기화</button>}</>;
}

/** 종목 고르기 */
export function SportsClassroom(){
 const [params,setParams]=useSearchParams();
 const filter=(SPORT_FILTERS.find(f=>f.id===params.get('filter'))?.id??'recommended') as SportFilter;
 const grade=(['1-2','3-4','5-6'].includes(params.get('grade')??'')?params.get('grade'):'all') as SportGrade|'all';
 const {tally,setTally}=useTally(),className=currentClass(useClassRoster()).name;
 const [confirmReset,setConfirmReset]=useState(false);
 const sports=filterSports(filter,grade);
 // 지금 주소를 고친다(활동 찾기와 같다). 그려진 값으로 고치면 빠르게 이어 고를 때 앞의 것이 사라진다.
 const set=(key:string,value:string,empty:string)=>{const next=new URLSearchParams(globalThis.location.search);if(value===empty)next.delete(key);else next.set(key,value);setParams(next,{replace:true});};
 return <FlowShell utilities><section className="play-experiences sports-classroom" aria-label="종목 교실">
  <h1>{SCREEN.sports}</h1>
  <p>오늘은 어떤 종목을 할까요? 아시안게임 28개 종목을 교실·강당에서 바로 하는 쉬운 변형 경기(리드업 게임)로 만나요. 종목을 고르면 준비운동부터 시상, 돌아보기까지 여섯 단계로 이어져요.</p>
  <div className="sports-filters" role="group" aria-label="종목 고르는 기준">{SPORT_FILTERS.map(f=><button key={f.id} aria-pressed={filter===f.id} onClick={()=>set('filter',f.id,'recommended')}>{f.label}</button>)}
   <label>학년군<select aria-label="학년군" value={grade} onChange={e=>set('grade',e.target.value,'all')}><option value="all">전체</option><option value="1-2">1~2학년</option><option value="3-4">3~4학년</option><option value="5-6">5~6학년</option></select></label></div>
  <p className="sports-muted" role="status">{sports.length}개 종목</p>
  <div className="sports-grid">{sports.map(e=><Link key={e.id} className="sports-card" to={`/sports/${e.id}`} data-sport={e.id}>
   <span className="sports-icon" aria-hidden="true">{e.icon}</span><strong>{e.name}</strong><span>{e.sub}</span>
   <small>{SPORT_GROUPS[e.group]} · {e.place.join('·')}{e.lowGear?' · 도구 간단':''}{e.quiet?' · 조용히':''}</small></Link>)}</div>
  {!sports.length&&<p role="status">조건에 맞는 종목이 없어요. 기준을 바꿔 보세요.</p>}
  <section className="recipe-card" aria-label="우리 반 메달"><h2>{className} 종합 메달</h2><ClassSwitcher manage={false}/><MedalTable tally={tally} onReset={()=>setConfirmReset(true)}/>
   {confirmReset&&<div className="sports-confirm" role="alert"><p>{className}의 메달 기록을 모두 지울까요? 되돌릴 수 없어요.</p><button onClick={()=>setConfirmReset(false)}>그대로 두기</button><button className="primary" onClick={()=>{clearTally();setTally({});setConfirmReset(false);}}>모두 지우기</button></div>}
   <p className="sports-muted">메달은 이 기기에만, 반마다 팀 이름으로 저장돼요. 학생 이름이나 개인 기록은 담지 않아요.</p></section>
 <OfflineReady compact/></section></FlowShell>;
}

type Results=(number|null)[];
interface MatchProps {event:SportEvent;teams:number;scores:Results;setScores:(next:Results)=>void;/** 이 경기에서 적어 둔 시계(새로고침·단계 이동 뒤 이어 가게) */ saved?:MatchClock|null;onClock?:(next:MatchClock)=>void}
/** 경기 시계. 출발·멈춤·되돌리기와 고른 시간·벌칙이 바뀔 때마다 적어 두어, 새로고침하거나 다른 단계를 보고 와도 이어 간다. limit: 이 시간(초)이 지났으면 멈춘 채로 연다. */
function useMatchClock(saved:MatchClock|null|undefined,onClock:MatchProps['onClock'],extra:Pick<MatchClock,'seconds'|'penalties'>,limit=Infinity){
 const [start]=useState(()=>{const s=resumeClock(saved,Date.now());return {...s,running:s.running&&s.ms<limit*1000};});
 const [running,setRunning]=useState(start.running),clock=useRunningClock(running,start.ms),{read}=clock;
 const write=useRef(onClock),first=useRef(true),cleared=clock.ms===0,more=JSON.stringify(extra);
 useEffect(()=>{write.current=onClock;});
 useEffect(()=>{if(first.current){first.current=false;return;}write.current?.({ms:read(),running,savedAt:Date.now(),...JSON.parse(more) as typeof extra});},[running,cleared,more,read]);
 return {running,setRunning,clock,stale:start.stale};
}
function ScoreMatch({event,teams,scores,setScores,saved,onClock}:MatchProps){
 const [seconds,setSeconds]=useState(saved?.seconds!==undefined&&event.timers.includes(saved.seconds)?saved.seconds:event.timers[0]);
 const {running,setRunning,clock}=useMatchClock(saved,onClock,{seconds},seconds),left=Math.max(0,seconds-Math.floor(clock.ms/1000)),ended=useRef(left===0),ticked=useRef(0);
 // 마지막 3초는 한 번씩만 세고(멈췄다 이어 해도 시작 호루라기와 겹치지 않게), 끝나면 긴 호루라기.
 useEffect(()=>{if(left>3)ticked.current=0;if(!running)return;if(left===0&&!ended.current){ended.current=true;setRunning(false);sfxStop();}if(left>0&&left<=3&&ticked.current!==left){ticked.current=left;sfxTimerTick(left);}},[left,running,setRunning]);
 const add=(team:number,amount:number)=>{const started=startScores(event,scores);setScores(started.map((s,i)=>i===team?Math.max(0,(s??0)+amount):s));};
 const unit=event.unit??'점';
 return <>
  <div className="sports-timer"><strong aria-live="off">{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>
   <div className="flagship-row">{event.timers.map(t=><button key={t} aria-pressed={seconds===t} disabled={running} onClick={()=>{setSeconds(t);clock.reset();ended.current=false;}}>{t}초</button>)}
    <button className="primary" onClick={()=>{unlockAudio();if(!running&&left===0){clock.reset();ended.current=false;}if(running)sfxStop();else{sfxGo();setScores(startScores(event,scores));}setRunning(!running);}}>{running?'멈춤':left===0?'다시 시작':'시작'}</button>
    <button disabled={running} onClick={()=>{clock.reset();ended.current=false;}}>시계 되돌리기</button></div></div>
  <div className="sports-teams">{Array.from({length:teams},(_,i)=><article key={i} className="sports-team" style={{borderColor:TEAM_COLORS[i]}}><h3 style={{color:TEAM_COLORS[i]}}>{TEAM_NAMES[i]}</h3>
   <strong className="sports-score" aria-live="polite" data-long={(scores[i]??0)>99||undefined}><span className="sports-sr">{TEAM_NAMES[i]} </span>{scores[i]??(event.lowerWins?'–':0)}<small>{unit}</small></strong>
   <div className="flagship-row">{(event.values??[1]).map(v=><button key={v} className="primary" onClick={()=>add(i,v)}>{event.btnLabel??'점수'} +{v}</button>)}<button onClick={()=>add(i,-1)} disabled={scores[i]===null} aria-label={`${TEAM_NAMES[i]} 1 줄이기`}>−1</button></div></article>)}</div>
  {event.lowerWins&&<p className="sports-muted">이 종목은 {unit} 수가 적은 팀이 이겨요. 모든 팀이 기록해야 시상할 수 있어요.</p>}
 </>;
}

function TimeMatch({event,teams,scores,setScores,saved,onClock}:MatchProps){
 const [penalties,setPenalties]=useState<number[]>(()=>Array.from({length:teams},(_,i)=>saved?.penalties?.[i]??0)),[announce,setAnnounce]=useState('');
 const {running,setRunning,clock,stale}=useMatchClock(saved,onClock,{penalties}),now=clock.ms/1000;
 const finish=(team:number)=>{const value=Math.round((clock.read()/1000+(penalties[team]??0))*10)/10,next=scores.map((s,i)=>i===team?value:s);setScores(next);setAnnounce(`${TEAM_NAMES[team]} 도착 ${formatResult(event,value)}`);if(next.slice(0,teams).every(v=>v!==null)){setRunning(false);sfxStop();}};
 const undo=(team:number)=>{setScores(scores.map((s,i)=>i===team?null:s));setAnnounce(`${TEAM_NAMES[team]} 도착 취소`);};
 return <>
  <div className="sports-timer"><strong aria-live="off">{formatResult(event,now)}</strong><div className="flagship-row">
   <button className="primary" {...softDisabled(running,()=>{unlockAudio();sfxGo();setRunning(true);})}>{clock.ms?'이어서 출발':'출발!'}</button><button {...softDisabled(!running,()=>{sfxStop();setRunning(false);})}>멈춤</button>
   <button disabled={running} onClick={()=>{clock.reset();setScores(scores.map(()=>null));setPenalties(Array(teams).fill(0));setAnnounce('');}}>레이스 처음으로</button></div></div>
  <div className="sports-teams">{Array.from({length:teams},(_,i)=><article key={i} className="sports-team" style={{borderColor:TEAM_COLORS[i]}}><h3 style={{color:TEAM_COLORS[i]}}>{TEAM_NAMES[i]}</h3>
   <strong className="sports-score">{scores[i]===null?(running?'달리는 중':'대기'):formatResult(event,scores[i]!)}</strong>
   <div className="flagship-row">{scores[i]===null?<button className="primary" disabled={!running} onClick={()=>finish(i)}>도착!</button>:<button onClick={()=>undo(i)} aria-label={`${TEAM_NAMES[i]} 도착 취소`}>도착 취소</button>}
    {event.penalty&&<button disabled={scores[i]!==null} onClick={()=>setPenalties(p=>p.map((v,j)=>j===i?v+event.penalty!:v))}>벌칙 +{event.penalty}초{penalties[i]?` (${penalties[i]}초)`:''}</button>}</div></article>)}</div>
  <p className="sports-sr" role="status">{announce}</p>
  {stale&&!running&&clock.ms>0&&<p className="sports-muted" data-clock-stale>오래전에 달리던 시계라 멈춰 두었어요. ‘이어서 출발’을 누르면 이어서 재요.</p>}
  <p className="sports-muted">먼저 들어온 팀이 이겨요. 벌칙 시간은 도착 기록에 더해져요. 도착을 잘못 눌렀으면 취소하고, 시계가 멈췄으면 이어서 출발해요.</p>
 </>;
}

/** 하던 종목 수업(이 탭에만, 반마다 따로). 다른 반 수업을 이어받지 않게 반마다 나누고, 날이 바뀌면 잇지 않는다. */
const LESSON_KEY='physical_sport_lesson_v1';
/** 이 탭에서 이미 기록한 수업(새로고침하거나 다시 들어와도 같은 수업을 두 번 세지 않게). */
const RECORDED_KEY='physical_sport_recorded_v1';
/** 이 수업 기록하기: 누를 때만 우리 반 기록에 한 판을 남긴다. 연 수업마다 반에 한 번이고, 두 번 눌러도 늘지 않는다. */
function SportRecord({event,lesson,day,play,onAgain}:{event:SportEvent;lesson:string;day:string;play:string;onAgain:()=>void}){
 const progress=useClassProgress(),roster=useClassRoster(),className=currentClass(roster).name;
 const done=progress.plays.some(p=>p.play===play),unsaved=done&&progressSaveFailed();
 const record=()=>{if(done)return;writeStorage(RECORDED_KEY,JSON.stringify({day,plays:{...recordedToday(readJsonStorage(RECORDED_KEY,'session'),day),[lesson]:play}}),'session');recordPlay(sportRecordId(event.id),Date.now(),play);};
 return <div className="sports-record" data-sport-record={done?'done':'ready'}>
  <button type="button" className={done?undefined:'primary'} {...softDisabled(done,record)}>{unsaved?'아직 저장하지 못했어요':done?'✅ 기록했어요':'📝 이 수업 기록하기'}</button>
  <p role="status">{unsaved?'':done?<>‘{className}’ 기록에 ‘{sportRecordName(sportRecordId(event.id))}’ 한 판을 남겼어요.</>:<>누르면 ‘{className}’ 기록에 한 판이 남아요. 한 수업에 한 번만 세요.</>}</p>
  {done&&<Link to="/class-progress?tab=term">학기 정리 보기</Link>}
  {done&&<button type="button" onClick={onAgain} data-sport-record-again>다음 시간에 또 했어요 · 새로 기록하기</button>}
  {unsaved&&<SaveFailedNote what="이 수업 기록을" retry={retryProgress}/>}
 </div>;
}
/** 종목 연속 차시의 이번 차시 띠: 할 것 3줄과 지켜볼 동작. 돌아보기 단계에서 '마쳤어요'를 누르면 반에 기록하고 다음 차시를 알려 준다. */
function SeriesBanner({series,lesson,last,mission}:{series:SportSeries;lesson:SeriesLesson;last:boolean;mission:boolean}){
 const classId=currentClassId();
 const [done,setDone]=useState(()=>(readSeries(classId)[series.id]??[]).includes(lesson.no)),seriesKey=classStorageKey(SERIES_BASE,classId);
 // 다시 저장되면 아래 알림이 사라지게 다시 그린다.
 useStorageWatch(seriesKey,()=>setDone((readSeries(classId)[series.id]??[]).includes(lesson.no)));
 // 띠는 주로 선생님이 보는 안내라 한 줄로 접어 둔다(TV에서 학생이 볼 단계 내용이 먼저). '오늘의 미션' 단계에서는 규칙을 함께 읽게 펼친다.
 const [picked,setPicked]=useState<boolean|null>(null);
 const open=picked??mission;
 const next=series.lessons.find(l=>l.no===lesson.no+1);
 const finish=()=>{markSeries(classId,series.id,lesson.no,true);setDone(true);};
 return <aside className="sports-series" aria-label={`${series.name} ${lesson.no}차시`} data-series-banner={lesson.no} data-open={open?'yes':'no'}>
  <button type="button" className="sports-series-head" aria-expanded={open} onClick={()=>setPicked(!open)} data-series-toggle><span><b>{series.icon} {series.name} · {lesson.no}차시</b> {lesson.title}</span><span aria-hidden="true">{open?'▴ 접기':'▾ 할 것 보기'}</span></button>
  {open&&<><ul>{lesson.rules.map(r=><li key={r}>{r}</li>)}</ul>
  <p>👀 지켜볼 동작 · {lesson.watch}</p></>}
  {last&&(done
   ?<p className="sports-series-done" role="status" data-series-finished>✅ {lesson.no}차시를 마쳤어요. {next?<Link to={seriesLessonPath(series,next.no)}>다음 차시: {next.no}차시 {next.title}&nbsp;→</Link>:'모든 차시를 마쳤어요!'} <Link to="/week">여러 차시 계획으로</Link></p>
   :<div className="flagship-row"><button type="button" className="primary" onClick={finish} data-series-finish>✅ {lesson.no}차시 마쳤어요</button><span className="sports-muted">{lesson.repeatIf}</span></div>)}
  {last&&done&&<SaveFailed keys={[seriesKey]} what="마친 차시를"/>}
 </aside>;
}
/** 종목 한 차시: 준비운동 → 미션 → 준비·안전 → 경기 → 시상 → 돌아보기. 진행 상태는 이 탭에 남아 새로고침해도 이어진다. */
export function SportLesson(){
 const {sportId}=useParams(),classId=useClassRoster().current,event=SPORT_BY_ID.get(sportId??'');
 if(!event)return <FlowShell utilities back="/sports"><section className="play-experiences"><h1>종목을 찾지 못했어요</h1><Link className="primary" to="/sports">{SCREEN.sports}로</Link></section></FlowShell>;
 return <SportLessonBody key={`${event.id}:${classId}`} event={event}/>;
}

function SportLessonBody({event}:{event:SportEvent}){
 // 종목 연속 차시에서 열었으면(?series=…&lesson=…) 그 차시의 규칙 수준으로 시작하고 차시 띠를 보여 준다.
 const [query]=useSearchParams();
 const series=useMemo(()=>seriesFromQuery(event.id,query.get('series'),query.get('lesson')),[event.id,query]);
 // 기록할 때 쓰는 이 수업의 판 번호. 같은 날 같은 수업(차시)이면 이어 쓰고, 다른 날 다시 열면 새 수업으로 센다.
 const lessonName=series?`${event.id}/${series.lesson.no}`:event.id,day=localDate();
 const opened=useMemo(()=>openedSportPlay(readJsonStorage(RECORDED_KEY,'session'),lessonName,day)??newPlayId(),[lessonName,day]);
 // 같은 날 같은 종목을 한 번 더 가르쳤으면 선생님이 눌러서 새 판을 연다.
 const [again,setAgain]=useState<{lesson:string;play:string}|null>(null);
 const play=again?.lesson===lessonName?again.play:opened,recordAgain=()=>setAgain({lesson:lessonName,play:newPlayId()});
 const [lessonKey]=useState(()=>classStorageKey(LESSON_KEY,currentClassId())),[saved]=useState(()=>parseLessonProgress(readJsonStorage(lessonKey,'session'),event.id,day));
 const {key:medals,tally,setTally}=useTally();
 const [stage,setStage]=useState(saved?.stage??0),[teams,setTeams]=useState(saved?.teams??2),[level,setLevel]=useState<'easy'|'basic'|'hard'>(series?.lesson.level??saved?.level??'basic');
 const [scores,setScores]=useState<Results>(saved?.scores??blankResults()),[awarded,setAwarded]=useState(()=>!!saved?.awarded||!!saved?.pendingTally&&saved.pendingTally===readStorage(medals)),[round,setRound]=useState(0);
 // 경기 시계도 수업과 함께 적는다. 경기 화면이 사라져도(다른 단계) 여기 남는다.
 const [clock,setClock]=useState<MatchClock|null>(saved?.clock??null);
 // 반을 나누지 않은 기기에서는 다음 반이 앞 반의 수업을 이어받을 수 있다. 하던 것을 그대로 열되, 새로 시작하는 단추를 함께 보여 준다.
 const [resumed,setResumed]=useState(!!saved&&(saved.stage>0||saved.awarded||!!saved.clock||saved.scores.some(v=>v!==null)));
 // 메달을 저장하지 못했으면 '시상함'도 적지 않는다. 새로고침으로 메달이 사라져도 다시 시상할 수 있게.
 // 대신 그때의 메달 수(pendingTally)를 적어, 메달이 남아 있거나 나중에 저장됐으면 같은 경기를 두 번 시상하지 않는다.
 const awardKept=awarded&&!isUnsaved(medals);
 useEffect(()=>{writeStorage(lessonKey,JSON.stringify({sport:event.id,day,...(clock?{clock}:{}),stage,teams,level,scores,awarded:awardKept,...(awarded&&!awardKept?{pendingTally:readStorage(medals)??undefined}:{})}),'session');},[lessonKey,medals,event.id,day,clock,stage,teams,level,scores,awarded,awardKept]);
 useEffect(()=>{window.scrollTo(0,0);},[stage]);
 const id=LESSON_STAGES[stage].id,played=scores.slice(0,teams),ranking=rankTeams(event,played.map((value,team)=>({team,value}))),ready=awardReady(played);
 // 되돌리기: 이번 경기에서 바꾼 점수를 최근 30번까지 기억한다(새로고침하면 점수는 이어지고 되돌리기 목록만 비워져요).
 const [undoStack,setUndoStack]=useState<Results[]>([]);
 // 점수가 그대로인 변경은 무시하고, 타이머 시작(빈 점수→0)은 되돌리기 목록에 넣지 않는다.
 const recordScores=(next:Results)=>{const kind=scoreChange(scores,next);if(kind==='same')return;if(kind==='change')setUndoStack(u=>[...u.slice(-29),scores]);setScores(next);setResumed(false);};
 const [confirmClear,setConfirmClear]=useState<null|{teams?:number}>(null);
 const hasRecord=scores.slice(0,teams).some(v=>v!==null);
 const undoScores=()=>{const last=undoStack.at(-1);if(!last)return;setUndoStack(u=>u.slice(0,-1));setScores(last);};
 const resetMatch=()=>{setClock(null);setScores(blankResults());setAwarded(false);setRound(r=>r+1);setUndoStack([]);};
 const go=(next:number)=>{setStage(next);setResumed(false);};
 /** 하던 수업을 두고 첫 단계부터 새로 한다. 이미 모은 메달과 수업 기록은 그대로다. */
 const startOver=()=>{resetMatch();go(0);recordAgain();};
 const award=()=>{if(awarded||!ready)return;setTally(awardMedals(ranking));setAwarded(true);sfxFanfare();};
 // 경기 단계는 시계·점수·+1 단추가 한 화면에 들어오도록 제목과 단계를 한 줄로 줄인다(CSS의 [data-stage=match]).
 const banner=series&&<SeriesBanner series={series.series} lesson={series.lesson} last={id==='reflect'} mission={id==='mission'}/>;
 return <FlowShell utilities back="/sports"><section className="play-experiences sports-lesson" aria-label={`${event.name} 수업`} data-sport={event.id} data-stage={id}>
  <p className="eyebrow">종목 교실 · {SPORT_GROUPS[event.group]}</p><h1 className={id==='match'?undefined:'sky-head sky-head-slim'}><span aria-hidden="true">{event.icon}</span> <span className="sports-name">{event.name}</span> <small>{event.sub}</small></h1>
  {hasDeepDive(event.id)&&id!=='match'&&<p><Link className="sports-deep-link" to={`/sports/${event.id}/deep`}>📖 {event.name} 깊이 보기 · 용어·기술·포지션·퀴즈&nbsp;→</Link></p>}
  {id!=='match'&&banner}
  <div className="sports-progress" aria-hidden="true"><span style={{width:`${((stage+1)/LESSON_STAGES.length)*100}%`}}/></div>
  <p className="sports-progress-label" aria-live="polite">{LESSON_STAGES.length}단계 중 {stage+1}단계 · {LESSON_STAGES[stage].label}</p>
  <ol className="sports-stages" aria-label="수업 단계">{LESSON_STAGES.map((s,i)=><li key={s.id}><button aria-current={i===stage?'step':undefined} onClick={()=>go(i)}>{i+1}. {s.label}</button></li>)}</ol>
  {id==='match'&&banner}
  {resumed&&<div className="sports-confirm sports-resume" role="status" data-sport-resume><p>하던 수업을 이어서 열었어요. 다른 반이면 ‘처음부터 새로’를 눌러요.</p><button className="primary" onClick={()=>setResumed(false)}>이어서 하기</button><button onClick={startOver}>처음부터 새로</button></div>}
  <section className="recipe-card sports-stage">
   {confirmClear&&<div className="sports-confirm" role="alert"><p>{confirmClear.teams?`팀 수를 ${confirmClear.teams}팀으로 바꾸면 이번 경기 기록이 처음으로 돌아가요. 바꿀까요?`:'이번 경기 기록과 되돌리기 목록을 모두 지울까요?'}</p><button onClick={()=>setConfirmClear(null)}>그대로 두기</button><button className="primary" onClick={()=>{if(confirmClear.teams)setTeams(confirmClear.teams);resetMatch();setConfirmClear(null);}}>{confirmClear.teams?'지우고 바꾸기':'모두 지우기'}</button></div>}
   {id==='warmup'&&<><h2>몸을 깨우는 준비운동</h2><p>다치지 않게, 천천히 따라 해요.</p><ul className="sports-picture-list">{event.warmup.map(([icon,text])=><li key={text}><span aria-hidden="true">{icon}</span>{text}</li>)}</ul><p className="sports-guide">{event.guide}</p></>}
   {id==='mission'&&<><h2>{event.missionTitle}</h2><p><strong>오늘의 배움</strong> · {event.goal}</p>
    <div className="sports-filters" role="group" aria-label="규칙 수준">{([['easy','쉽게'],['basic','기본 규칙'],['hard','더 어렵게']] as const).map(([v,label])=><button key={v} aria-pressed={level===v} onClick={()=>setLevel(v)}>{label}</button>)}</div>
    {level==='easy'&&<><ul className="sports-picture-list">{event.easy.map(([icon,text])=><li key={text}><span aria-hidden="true">{icon}</span>{text}</li>)}</ul><p className="sports-guide">{event.easyTip}</p></>}
    {level==='basic'&&<ol className="sports-rules">{event.rules.map(r=><li key={r}>{r}</li>)}</ol>}
    {level==='hard'&&<ul className="sports-rules">{event.hard.map(r=><li key={r}>{r}</li>)}</ul>}</>}
   {id==='ready'&&<><h2>준비물과 안전 약속</h2><h3>준비물</h3><ul className="sports-check">{event.gear.map(g=><li key={g}><label><input type="checkbox"/>{g}</label></li>)}</ul>
    <h3>안전 약속</h3><ul className="sports-rules">{event.safety.map(s=><li key={s}>{s}</li>)}</ul>
    <h3>역할 나누기</h3><ul className="sports-roles">{event.roles.map(([role,count])=><li key={role}><strong>{role}</strong> {count?`팀마다 ${count}명`:'나머지 모두'}</li>)}</ul>
    <p className="sports-muted">{placeLabels(event.place).join('·')}에서 해요. 권장 학년군: {event.grades.map(g=>g.replace('-','~')+'학년군').join(', ')} · 팀 수는 다음 ‘경기’ 단계에서 정해요.</p></>}
   {id==='match'&&<><div className="sports-match-head"><h2>{event.mode==='time'?'레이스':'경기'}</h2>
    <label className="sports-team-count">팀 수<select aria-label="팀 수" value={teams} onChange={e=>{const n=Number(e.target.value);if(hasRecord)setConfirmClear({teams:n});else{setTeams(n);resetMatch();}}}>{[2,3,4].map(n=><option key={n} value={n}>{n}팀</option>)}</select></label>{hasRecord&&<small>팀 수를 바꾸면 경기 기록이 처음으로 돌아가요</small>}
    <div className="flagship-row"><button {...softDisabled(!undoStack.length||awarded,undoScores)}>↶ 되돌리기</button><button disabled={!hasRecord} onClick={()=>setConfirmClear({})}>기록 처음으로</button></div></div>
    <div className="sports-match" data-teams={teams} data-mode={event.mode}>{event.mode==='time'?<TimeMatch key={`${teams}-${round}`} event={event} teams={teams} scores={scores} setScores={recordScores} saved={clock} onClock={setClock}/>:<ScoreMatch key={`${teams}-${round}`} event={event} teams={teams} scores={scores} setScores={recordScores} saved={clock} onClock={setClock}/>}</div>
    <p className="sports-muted">점수와 시계는 이 탭에 저장돼서 새로고침해도 이어져요. 잘못 누른 점수는 되돌리기로 하나씩 취소해요.</p></>}
   {id==='award'&&<><h2>시상식</h2>{ready?<ol className="sports-podium">{ranking.map(r=><li key={r.team} data-medal={r.medal??'none'}><span aria-hidden="true">{r.medal?MEDAL_ICON[r.medal]:'👏'}</span><strong style={{color:TEAM_COLORS[r.team]}}>{TEAM_NAMES[r.team]}</strong><span>{r.rank}위 · {formatResult(event,r.value)}{r.medal?` · ${MEDAL_LABEL[r.medal]}메달`:''}</span></li>)}</ol>
     :<p className="sports-guide" role="status">{event.mode==='time'?'모든 팀의 도착 기록이 있어야 시상할 수 있어요.':event.lowerWins?'모든 팀이 기록해야 시상할 수 있어요.':'경기를 시작해야 시상할 수 있어요.'} 경기 단계에서 기록을 남겨 주세요.</p>}
    <button className="primary" {...softDisabled(awarded||!ready,award)}>{awarded&&!awardKept?'시상했어요 · 아직 저장 전이에요':awarded?'우리 반 메달에 더했어요':'시상하고 우리 반 메달에 더하기'}</button>
    {ready&&<ExportMenu table={():ExportTable=>({title:`${event.name} 경기 결과`,fileBase:`${event.name}_경기결과`,meta:[['종목',`${event.name} · ${event.sub}`],['팀 수',`${teams}팀`],['저장한 때',new Date().toLocaleString('ko-KR')]],headers:['순위','팀','기록','메달'],rows:ranking.map(r=>[r.rank,TEAM_NAMES[r.team],formatResult(event,r.value),r.medal?MEDAL_LABEL[r.medal]:'-'])})}/>}
    <p className="sports-muted">모두가 끝까지 참여한 것에 박수를 보내요. 순위는 오늘 경기의 결과일 뿐이에요.</p>
    <SportRecord event={event} lesson={lessonName} day={day} play={play} onAgain={recordAgain}/>
    <MedalTable tally={tally}/></>}
   {id==='reflect'&&<><h2>돌아보기</h2><p className="sports-guide">{event.reflect}</p><p><strong>오늘의 배움</strong> · {event.goal}</p><p>짝이나 모둠과 30초씩 이야기해요. 화면에 적지 않아도 괜찮아요.</p><SportRecord event={event} lesson={lessonName} day={day} play={play} onAgain={recordAgain}/><div className="flagship-row"><Link to="/journey?suggest=sports">{SCREEN.journey}에 도장 찍기</Link><Link to="/sports">다른 종목 고르기</Link><Link to="/hub">{SCREEN.hub}</Link></div></>}
  </section>
  <nav className="sports-nav" aria-label="단계 이동"><button {...softDisabled(stage===0,()=>go(stage-1))}>← 이전 단계</button><button className="primary" {...softDisabled(stage===LESSON_STAGES.length-1,()=>go(stage+1))}>다음 단계&nbsp;→</button></nav>
 </section></FlowShell>;
}
