import {useEffect,useMemo,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {ExportMenu} from './components/ExportMenu';
import type {ExportTable} from '../application/documentExport';
import {readJsonStorage,removeStorage,writeStorage} from '../application/browserStorage';
import {sfxBeat,sfxChange,sfxCountdown,sfxGo,sfxPop,sfxStop,sfxTimerTick,unlockAudio} from '../application/soundEffects';
import {useRunningClock} from '../application/useRunningClock';
import {useWakeLock} from '../application/useWakeLock';
import {CLASS_TOOLS,TOOL_GROUPS,COUNTDOWN_PRESETS,withRo,formatCountdown,parseCountdownSaved,parseDrawSaved,parseGroupsSaved,parseRaceSaved,bumpScore,drawNumber,formatClock,homeAwayScore,ladderLabels,leagueMatchCount,leagueTable,makeLadder,matchKey,numberSubject,rollDice,roundRobin,splitGroups,traceLadder,type ClassToolId,type Ladder} from '../domain/classTools';
import './PlayExperiences.css';
import './SportsClassroom.css';
import './ClassTools.css';
import {PeQuizBingo} from './components/PeQuizBingo';
import {PapsHelper} from './components/PapsHelper';
import {ROPE_GROUPS,ROPE_MEMBERS,ROPE_MOTIONS,ROPE_ROLE_EMOJI,ROPE_TARGETS,completeTurn,finishedCount,isFinished,newRopeState,parseRopeState,remaining,roleOf,setGroupTarget,started,stopAt,turnLine,type RopeMotion,type RopeState} from '../domain/ropeRelay';
import {SWAP_GROUPS,SWAP_ROLE_TEXT,SWAP_SECONDS,everyoneChallenged,newSwapState,parseSwapState,roleOfGroup,swap,type SwapState} from '../domain/roleSwap';
import {BEAT_CARDS,BEAT_GROUPS,BEAT_REFLECTION,BEAT_TEMPOS,beatMs,cycleBeat,hasMove,newBeatState,parseBeatState,showAt,type BeatState} from '../domain/beatMoves';
import {OfflineReady} from './components/OfflineReady';
import {softDisabled} from './softDisabled';
import {SaveFailed} from './components/SaveFailed';
import {useStorageWatch} from '../application/storageSync';
import {LEAGUE_KEY,readLeague,undoLeagueStep,writeLeague,type LeagueState,type LeagueStep} from '../application/leagueStore';

// 번호 뽑기·모둠·레이스는 이 탭에만 적어 둔다(새로고침·자동 새로고침에도 이어지고, 탭을 닫으면 사라진다).
const SWAP_KEY='physical_tools_swap_v1',BEAT_KEY='physical_tools_beat_v1',ROPE_KEY='physical_tools_rope_v1',DRAW_KEY='physical_tools_draw_v1',GROUPS_KEY='physical_tools_groups_v1',RACE_KEY='physical_tools_race_v1',COUNTDOWN_KEY='physical_tools_countdown_v1';
const today=()=>new Date().toLocaleString('ko-KR');
/** 엽쌤의 달리기 뽑기 앱. 달리기 경주로 순서를 정할 때 쓴다. */
const RUNRUN_URL='https://gmlduqzhd123-lab.github.io/RunRun/';
const range=(from:number,to:number)=>Array.from({length:to-from+1},(_,i)=>from+i);
function NumberSelect({label,value,min,max,unit,onChange}:{label:string;value:number;min:number;max:number;unit:string;onChange:(n:number)=>void}){
 return <label className="tools-select">{label}<select aria-label={label} value={value} onChange={e=>onChange(Number(e.target.value))}>{range(min,max).map(n=><option key={n} value={n}>{n}{unit}</option>)}</select></label>;
}

/** 기록을 지우기 전에 묻는 띠. 확인을 누를 때만 onYes를 부른다. */
function Confirm({message,yes,onYes,onNo}:{message:string;yes:string;onYes:()=>void;onNo:()=>void}){
 return <div className="sports-confirm" role="alert"><p>{message}</p><button onClick={onNo}>그대로 두기</button><button className="primary" onClick={onYes}>{yes}</button></div>;
}

/** 새로고침 뒤 돌아왔을 때: 하던 것을 이어서 할지 새로 할지 고른다. */
function Resume({message,onKeep,onFresh}:{message:string;onKeep:()=>void;onFresh:()=>void}){
 return <div className="sports-confirm tools-resume" role="status"><p>{message}</p><button className="primary" onClick={onKeep}>이어서 하기</button><button onClick={onFresh}>새로 하기</button></div>;
}

/* ── 리그 대진표 ── */
function League(){
 const [state,setState]=useState<LeagueState>(readLeague),[confirm,setConfirm]=useState(false),[pendingTeams,setPendingTeams]=useState<number|null>(null);
 // 되돌리기: 이 화면을 연 뒤의 점수 변경을 최근 30개까지 기억한다. 기록 목록은 최근 5개만 보여 준다.
 const [history,setHistory]=useState<(LeagueStep&{label:string})[]>([]);
 const tableRef=useRef<HTMLTableElement>(null);
 const rounds=useMemo(()=>roundRobin(state.teams),[state.teams]),table=leagueTable(state.teams,rounds,state.scores);
 // 점수를 바꾸기 직전에 저장된 대진표를 다시 읽는다. 다른 탭에서 팀 수를 바꿨거나 기록을 지웠으면 되돌릴 목록도 비운다.
 const adopt=(next:LeagueState)=>{setState(next);if(next.teams!==state.teams||!Object.keys(next.scores).length)setHistory([]);};
 const save=(next:LeagueState)=>{setState(next);writeLeague(next);};
 useStorageWatch(LEAGUE_KEY,()=>adopt(readLeague()));
 const undo=()=>{const last=history.at(-1);if(!last)return;setHistory(h=>h.slice(0,-1));save(undoLeagueStep(readLeague(),last));};
 const played=rounds.flatMap(r=>r.matches).filter(m=>state.scores[matchKey(m)]).length;
 const bump=(m:{home:number;away:number},side:0|1,amount:number)=>{const cur=readLeague();if(cur.teams!==state.teams){adopt(cur);return;}const key=matchKey(m),team=side?m.away:m.home,before=cur.scores[key],after=bumpScore(m,before??null,side,amount),label=amount===0?`${m.home+1}팀 대 ${m.away+1}팀 0 : 0 기록`:`${team+1}팀 ${amount>0?'+':''}${amount}점 (${m.home+1}팀 대 ${m.away+1}팀)`;setHistory(h=>[...h.slice(-29),{match:m,side,amount,before,after,label}]);save({...cur,scores:{...cur.scores,[key]:after}});};
 const scoreOf=(m:{home:number;away:number})=>homeAwayScore(m,state.scores[matchKey(m)]??null);
 const changeTeams=(teams:number)=>{if(played)setPendingTeams(teams);else save({teams,scores:{}});};
 const name=(team:number)=>`${team+1}팀`;
 return <>
  <div className="tools-bar"><NumberSelect label="팀 수" value={state.teams} min={3} max={8} unit="팀" onChange={changeTeams}/>
   <p className="sports-muted" role="status">{leagueMatchCount(state.teams)}경기 가운데 {played}경기 기록</p><button {...softDisabled(!history.length,undo)} aria-label={history.length?`되돌리기: ${history.at(-1)!.label}`:'되돌릴 기록 없음'}>↶ 되돌리기</button><button className="ui-btn ui-btn--danger" onClick={()=>setConfirm(true)} disabled={!played}>기록 지우기</button><button onClick={()=>{const t=tableRef.current;if(!t)return;t.scrollIntoView({block:'start'});t.focus();}}>🏆 순위표 보기</button></div>
  {history.length>0&&<details className="tools-log"><summary>최근 점수 기록 ({history.length})</summary><ol reversed>{history.slice(-5).reverse().map((h,i)=><li key={history.length-i}>{h.label}</li>)}</ol></details>}
  {confirm&&<Confirm message="대진표의 경기 기록을 모두 지울까요?" yes="모두 지우기" onNo={()=>setConfirm(false)} onYes={()=>{save({teams:state.teams,scores:{}});setHistory([]);setConfirm(false);}}/>}
  {pendingTeams!==null&&<Confirm message={`팀 수를 ${pendingTeams}팀으로 바꾸면 기록한 ${played}경기가 모두 지워져요. 바꿀까요?`} yes="지우고 바꾸기" onNo={()=>setPendingTeams(null)} onYes={()=>{save({teams:pendingTeams,scores:{}});setHistory([]);setPendingTeams(null);}}/>}
  <SaveFailed keys={[LEAGUE_KEY]} what="경기 점수를"/>
  <div className="tools-rounds">{rounds.map(round=><section key={round.round} className="tools-round" aria-label={`${round.round}라운드`}><h3>{round.round}라운드{round.rest!==null&&<small> · {name(round.rest)} 쉼(심판·기록)</small>}</h3>
   {round.matches.map(m=>{const s=scoreOf(m);return <div key={matchKey(m)} className="tools-match" data-played={s?'yes':'no'}>
    {([0,1] as const).map(side=>{const team=side?m.away:m.home;return <div key={side} className="tools-side"><strong>{name(team)}</strong>
     <button aria-label={`${name(team)} 1점 줄이기`} {...softDisabled(!s||s[side]===0,()=>bump(m,side,-1))}>−</button><output aria-label={`${name(team)} 점수`}>{s?s[side]:'·'}</output><button className="primary" aria-label={`${name(team)} 1점 더하기`} onClick={()=>bump(m,side,1)}>+</button></div>;})}
    {!s&&<button className="tools-draw" onClick={()=>bump(m,0,0)}>0 : 0으로 기록</button>}
   </div>;})}</section>)}</div>
  <table className="sports-medals tools-table" ref={tableRef} tabIndex={-1}><caption>순위표 · 승 3점, 무 1점</caption><thead><tr><th scope="col">순위</th><th scope="col">팀</th><th scope="col">경기</th><th scope="col">승</th><th scope="col">무</th><th scope="col">패</th><th scope="col">득실</th><th scope="col">승점</th></tr></thead>
   <tbody>{table.map(r=><tr key={r.team}><td>{r.played?r.rank:'-'}</td><th scope="row">{name(r.team)}</th><td>{r.played}</td><td>{r.win}</td><td>{r.draw}</td><td>{r.loss}</td><td>{r.scored-r.conceded>0?'+':''}{r.scored-r.conceded}</td><td><strong>{r.points}</strong></td></tr>)}</tbody></table>
  <ExportMenu disabled={!played} table={():ExportTable=>({title:'리그 순위표',fileBase:'리그순위표',meta:[['팀 수',`${state.teams}팀`],['경기 기록',`${leagueMatchCount(state.teams)}경기 중 ${played}경기`],['저장한 때',today()],['순위 규칙','승 3점·무 1점 → 득실차 → 득점']],headers:['순위','팀','경기','승','무','패','득실','승점'],rows:table.map(r=>[r.played?r.rank:'-',name(r.team),r.played,r.win,r.draw,r.loss,`${r.scored-r.conceded>0?'+':''}${r.scored-r.conceded}`,r.points])})}/>
  <p className="sports-muted">기록은 이 기기에만 팀 번호로 저장돼요. 새로고침해도 이어져요. 승점이 같으면 득실차, 득점 순으로 가리고 모두 같으면 같은 순위예요.</p>
 </>;
}

/* ── 레이스 시계 ── */
function Race(){
 // 새로고침 전에 달리던 레이스는 흐른 시간까지 더해 그대로 이어 간다(실제 경주는 멈추지 않으니까).
 // 다만 달리는 채로 1시간 넘게 떠나 있었으면(다음 교시 등) 그때의 시간에서 멈춰 둔다.
 const [saved]=useState(()=>parseRaceSaved(readJsonStorage(RACE_KEY,'session'),Date.now()));
 const [lanes,setLanes]=useState(saved?.lanes??4),[running,setRunState]=useState(saved?.running??false),[times,setTimes]=useState<(number|null)[]>(()=>saved?.times??Array(8).fill(null)),[pendingLanes,setPendingLanes]=useState<number|null>(null),[announce,setAnnounce]=useState(''),[resumed,setResumed]=useState(!!saved);
 // 달리기 시작·멈춤(손으로 멈추거나 모두 도착하거나 처음으로)의 호루라기는 여기 한 곳에서만 낸다.
 const setRunning=(on:boolean)=>{if(on!==running){if(on)sfxGo();else sfxStop();}setRunState(on);};
 const clock=useRunningClock(running,saved?.ms??0),active=times.slice(0,lanes);
 const [resetTick,setResetTick]=useState(0),{reset:zero}=clock;
 useEffect(()=>{if(resetTick)zero();},[resetTick,zero]);
 // 달리기 시작·멈춤·도착·취소 때마다 적어 둔다. 달리는 중이면 '적은 때'부터 흐른 시간을 나중에 더한다.
 const {read}=clock,cleared=clock.ms===0;
 // 적은 때(savedAt): 달리는 중이면 지금 시각(흐른 시간을 나중에 더하므로)으로 적는다. 멈춘 기록은 되살릴 때 다시 적어도
 // 처음 적은 때를 그대로 두어, 새로고침만으로 하루 보관 기간이나 '오래전 레이스' 안내가 늘어나거나 사라지지 않게 한다.
 const stamp=useRef(saved?.savedAt??Date.now()),staleKept=useRef(!!saved?.stale),firstWrite=useRef(true);
 useEffect(()=>{const ms=read();const restoring=firstWrite.current;firstWrite.current=false;
  if(!restoring||running){stamp.current=Date.now();staleKept.current=false;}
  if(!running&&ms===0&&times.every(t=>t===null))removeStorage(RACE_KEY,'session');else writeStorage(RACE_KEY,JSON.stringify({lanes,times,ms,running,savedAt:stamp.current,...(staleKept.current?{stale:true}:{})}),'session');},[lanes,times,running,read,cleared,resetTick]);
 const order=active.map((time,lane)=>({time,lane})).filter((r):r is {time:number;lane:number}=>r.time!==null).sort((a,b)=>a.time-b.time);
 const rank=(lane:number)=>{const mine=active[lane];return mine===null?null:1+order.filter(r=>r.time<mine).length;};
 const finish=(lane:number)=>{const at=clock.read(),next=times.map((t,i)=>i===lane?at:t);setTimes(next);setAnnounce(`${lane+1}팀 도착 ${formatClock(at)}`);if(next.slice(0,lanes).every(t=>t!==null))setRunning(false);else sfxPop();};
 // 달리는 중에 '처음으로'를 누르면, 시계가 멈추며 쌓는 마지막 몇 ms까지 지워지도록 멈춘 다음(effect)에 0으로 돌린다.
 const reset=()=>{setRunning(false);setTimes(Array(8).fill(null));setAnnounce('');setResetTick(t=>t+1);};
 const stopRef=useRef<HTMLButtonElement>(null);
 const busy=running||clock.ms>0||active.some(t=>t!==null);
 const changeLanes=(n:number)=>{if(busy)setPendingLanes(n);else setLanes(n);};
 return <>
  <div className="tools-bar"><NumberSelect label="팀(레인) 수" value={lanes} min={2} max={8} unit="팀" onChange={changeLanes}/></div>
  {resumed&&<Resume message={saved?.stale?'오래전에 달리던 레이스라 시계를 멈춰 두었어요. 이어서 하려면 ‘이어서 출발’을 눌러요.':running?'달리던 레이스를 이어서 재고 있어요.':'하던 레이스 기록이 남아 있어요.'} onKeep={()=>setResumed(false)} onFresh={()=>{reset();setResumed(false);}}/>}
  {pendingLanes!==null&&<Confirm message={`팀 수를 바꾸면 시계와 도착 기록이 처음으로 돌아가요. ${pendingLanes}팀으로 바꿀까요?`} yes="처음으로 하고 바꾸기" onNo={()=>setPendingLanes(null)} onYes={()=>{reset();setLanes(pendingLanes);setPendingLanes(null);}}/>}
  <div className="sports-timer"><strong aria-live="off">{formatClock(clock.ms)}</strong><div className="flagship-row">
   {/* 달리는 중에는 출발 단추 대신 '달리는 중' 표시만 둔다(눌러도 되는 단추처럼 보이지 않게). */}
   {running?<span className="tools-race-state" role="status">🏃 달리는 중</span>
    :<button className="primary tools-go tools-start" disabled={clock.ms>0&&active.every(t=>t!==null)} onClick={()=>{unlockAudio();setRunning(true);stopRef.current?.focus({preventScroll:true});}}>{clock.ms?'▶ 이어서 출발':'🏁 출발!'}</button>}
   <button ref={stopRef} className="tools-go" {...softDisabled(!running,()=>setRunning(false))}>멈춤</button><button className="tools-go" {...softDisabled(running||!clock.ms,reset)}>처음으로</button></div></div>
  <div className="tools-lanes" data-many={lanes>4?'yes':'no'} data-busy={busy?'yes':'no'}>{range(0,lanes-1).map(lane=><div key={lane} className="tools-lane" data-done={active[lane]!==null?'yes':'no'}><strong>{lane+1}팀</strong>
   <output>{active[lane]===null?(running?'달리는 중':'대기'):`${formatClock(active[lane]!)} · ${rank(lane)}위`}</output>
   <button className="primary tools-arrive" {...softDisabled(!running||active[lane]!==null,()=>finish(lane))} aria-label={`${lane+1}팀 도착`}>도착!</button>
   <button className="tools-cancel" {...softDisabled(active[lane]===null,()=>{setTimes(times.map((t,i)=>i===lane?null:t));setAnnounce(`${lane+1}팀 도착 취소`);})} aria-label={`${lane+1}팀 도착 취소`}>취소</button></div>)}</div>
  <p className="sports-sr" role="status">{announce}</p>
  <ExportMenu disabled={!order.length} table={():ExportTable=>({title:'레이스 기록',fileBase:'레이스기록',meta:[['팀 수',`${lanes}팀`],['저장한 때',today()]],headers:['순위','팀','기록'],rows:range(0,lanes-1).map(lane=>({lane,r:rank(lane)})).sort((a,b)=>(a.r??99)-(b.r??99)).map(({lane,r})=>[r??'-',`${lane+1}팀`,active[lane]===null?'도착 전':formatClock(active[lane]!)])})}/>
  <p className="sports-muted">출발 신호와 함께 시계가 가요. 팀이 들어올 때마다 그 팀의 도착을 눌러요. 잘못 눌렀으면 취소하고 다시 눌러요.</p>
 </>;
}

/* ── 사다리타기 ── */
const COL_W=100,ROW_H=30,LADDER_ROWS=10;
function ladderPath(ladder:Ladder,start:number){
 const path=traceLadder(ladder,start),x=(c:number)=>COL_W/2+c*COL_W;
 let d=`M${x(start)} 0`;
 for(let i=1;i<path.length;i++){d+=` V${i*ROW_H}`;if(path[i]!==path[i-1])d+=` H${x(path[i])}`;}
 return {d:d+` V${(LADDER_ROWS+1)*ROW_H}`,end:path.at(-1)!};
}
function LadderTool(){
 const [columns,setColumns]=useState(4),[text,setText]=useState('술래, 심판, 기록'),[ladder,setLadder]=useState<Ladder>(()=>makeLadder(4,LADDER_ROWS));
 const [picked,setPicked]=useState<number[]>([]),[current,setCurrent]=useState<number|null>(null);
 const labels=ladderLabels(text,columns),width=columns*COL_W,height=(LADDER_ROWS+1)*ROW_H;
 const fresh=(n=columns)=>{setLadder(makeLadder(n,LADDER_ROWS));setPicked([]);setCurrent(null);};
 const pick=(start:number)=>{unlockAudio();sfxPop();setCurrent(start);if(!picked.includes(start))setPicked([...picked,start]);};
 const shown=picked.length>0,trace=current===null?null:ladderPath(ladder,current);
 return <>
  <div className="tools-bar"><NumberSelect label="줄 수" value={columns} min={2} max={8} unit="줄" onChange={n=>{setColumns(n);fresh(n);}}/>
   <label className="tools-text">아래 결과 (쉼표로 구분)<input value={text} maxLength={80} onChange={e=>setText(e.target.value)} placeholder="술래, 심판, 기록"/></label>
   <button onClick={()=>fresh()}>새 사다리</button><button {...softDisabled(picked.length===columns,()=>{setPicked(range(0,columns-1));setCurrent(null);})}>모두 열기</button></div>
  <div className="tools-ladder" style={{maxWidth:width}}>
   <div className="tools-ladder-row" style={{gridTemplateColumns:`repeat(${columns},1fr)`}}>{range(0,columns-1).map(c=><button key={c} className={current===c?'primary':undefined} aria-pressed={picked.includes(c)} onClick={()=>pick(c)}>{c+1}번</button>)}</div>
   <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={shown?'사다리. 번호를 누르면 길이 표시돼요.':'가로줄이 가려진 사다리. 번호를 누르면 가로줄이 나타나요.'}>
    {range(0,columns-1).map(c=><line key={c} x1={COL_W/2+c*COL_W} x2={COL_W/2+c*COL_W} y1={0} y2={height} className="tools-rail"/>)}
    {shown&&ladder.rungs.map((row,r)=>row.map((on,c)=>on&&<line key={`${r}-${c}`} x1={COL_W/2+c*COL_W} x2={COL_W/2+(c+1)*COL_W} y1={(r+1)*ROW_H} y2={(r+1)*ROW_H} className="tools-rail"/>))}
    {trace&&<path key={current} d={trace.d} className="tools-trace" pathLength={1}/>}
   </svg>
   <div className="tools-ladder-row" style={{gridTemplateColumns:`repeat(${columns},1fr)`}}>{labels.map((label,c)=><span key={c} data-hit={trace?.end===c?'yes':'no'}>{label}</span>)}</div>
  </div>
  {!shown&&<p className="sports-muted">가로줄은 첫 번호를 누르면 나타나요. 먼저 누가 몇 번을 탈지 정해요.</p>}
  {shown&&<ul className="tools-results" aria-label="사다리 결과" aria-live="polite">{[...picked].sort((a,b)=>a-b).map(c=><li key={c}><strong>{c+1}번</strong> → {labels[ladderPath(ladder,c).end]}</li>)}</ul>}
 </>;
}

/* ── 번호 뽑기 ── */
function Draw(){
 const [saved]=useState(()=>parseDrawSaved(readJsonStorage(DRAW_KEY,'session')));
 const [total,setTotal]=useState(saved?.total??25),[drawn,setDrawn]=useState<number[]>(saved?.drawn??[]),[pending,setPending]=useState<number|null>(null),[resumed,setResumed]=useState(!!saved?.drawn.length);
 useEffect(()=>{if(drawn.length)writeStorage(DRAW_KEY,JSON.stringify({total,drawn}),'session');else removeStorage(DRAW_KEY,'session');},[total,drawn]);
 const last=drawn.at(-1),left=total-drawn.length;
 return <>
  <div className="tools-bar"><NumberSelect label="우리 반 인원" value={total} min={2} max={40} unit="명" onChange={n=>{if(drawn.length)setPending(n);else setTotal(n);}}/><button {...softDisabled(!drawn.length,()=>setDrawn([]))}>처음부터 다시</button></div>
  {resumed&&<Resume message={`뽑던 순서가 남아 있어요. ${total}명 가운데 ${drawn.length}명을 뽑았어요.`} onKeep={()=>setResumed(false)} onFresh={()=>{setDrawn([]);setResumed(false);}}/>}
  {pending!==null&&<Confirm message={`인원을 바꾸면 뽑은 순서 ${drawn.length}개가 지워져요. ${pending}명으로 바꿀까요?`} yes="지우고 바꾸기" onNo={()=>setPending(null)} onYes={()=>{setTotal(pending);setDrawn([]);setPending(null);}}/>}
  <div className="tools-big" aria-live="polite"><strong key={last}>{last??'?'}</strong><span>{last?`${last}번 친구 차례예요`:'뽑기를 눌러요'}</span></div>
  <div className="flagship-row tools-center"><button className="primary tools-go" {...softDisabled(!left,()=>{unlockAudio();const n=drawNumber(total,drawn);if(n!==null){sfxPop();setDrawn([...drawn,n]);}})}>{left?`번호 뽑기 (${left}명 남음)`:'모두 뽑았어요'}</button></div>
  {drawn.length>0&&<p className="tools-drawn"><span className="sports-muted">뽑힌 순서</span> {drawn.join(' · ')}</p>}
  <ExportMenu disabled={!drawn.length} table={():ExportTable=>({title:'번호 뽑기 순서',fileBase:'뽑기순서',meta:[['우리 반 인원',`${total}명`],['뽑은 수',`${drawn.length}명`],['저장한 때',today()]],headers:['차례','번호'],rows:drawn.map((n,i)=>[i+1,`${n}번`])})}/>
  <p className="sports-muted">출석 번호만 써요. 한 번 뽑힌 번호는 다시 나오지 않아서 모두에게 차례가 돌아가요.</p>
  <p className="tools-sibling"><a href={RUNRUN_URL} target="_blank" rel="noopener noreferrer">🏃 달리기 경주로 순서 정하기 · 엽쌤 ‘달리기 뽑기’ 앱 ↗</a><span className="sports-muted"> 화면 속 캐릭터가 달려 먼저 도착한 순서로 정해요. 새 창으로 열려요.</span></p>
 </>;
}

/* ── 모둠 나누기 ── */
function Groups(){
 const [saved]=useState(()=>parseGroupsSaved(readJsonStorage(GROUPS_KEY,'session')));
 const [total,setTotal]=useState(saved?.total??24),[count,setCount]=useState(saved?.count??4),[groups,setGroups]=useState<number[][]>(saved?.groups??[]),[resumed,setResumed]=useState(!!saved?.groups.length);
 useEffect(()=>{if(groups.length)writeStorage(GROUPS_KEY,JSON.stringify({total,count,groups}),'session');else removeStorage(GROUPS_KEY,'session');},[total,count,groups]);
 return <>
  {resumed&&<Resume message={`나눈 모둠이 남아 있어요. ${total}명을 ${groups.length}모둠으로 나눴어요.`} onKeep={()=>setResumed(false)} onFresh={()=>{setGroups([]);setResumed(false);}}/>}
  <div className="tools-bar"><NumberSelect label="우리 반 인원" value={total} min={2} max={40} unit="명" onChange={n=>{setTotal(n);setGroups([]);}}/><NumberSelect label="모둠 수" value={count} min={2} max={10} unit="모둠" onChange={n=>{setCount(n);setGroups([]);}}/>
   <button className="primary" onClick={()=>{unlockAudio();sfxPop();setGroups(splitGroups(total,count));}}>{groups.length?'다시 섞기':'모둠 나누기'}</button></div>
  {groups.length?<div className="tools-groups" aria-live="polite">{groups.map((g,i)=><section key={i} className="tools-group"><h3>{i+1}모둠 <small>{g.length}명</small></h3><p>{g.join(' · ')}</p></section>)}</div>
   :<p className="sports-muted">출석 번호를 섞어 인원이 고르게 나뉘어요. 모둠끼리 인원 차이는 한 명을 넘지 않아요.</p>}
  <ExportMenu disabled={!groups.length} table={():ExportTable=>({title:'모둠 명단 (출석 번호)',fileBase:'모둠명단',meta:[['우리 반 인원',`${total}명`],['모둠 수',`${groups.length}모둠`],['저장한 때',today()]],headers:['모둠','인원','출석 번호'],rows:groups.map((g,i)=>[`${i+1}모둠`,`${g.length}명`,g.join(', ')])})}/>
 </>;
}

/* ── 카운트다운 ── */
function Countdown(){
 // 고른 시간·남은 시간·세는 중인지를 이 탭에 적어 두어, 새로고침해도 이어서 센다.
 const [saved]=useState(()=>parseCountdownSaved(readJsonStorage(COUNTDOWN_KEY,'session'),Date.now()));
 const [total,setTotal]=useState(saved?.total??60),[left,setLeft]=useState(saved?.left??60),[running,setRunning]=useState(saved?.running??false);
 const [pending,setPending]=useState<number|null>(null),[resumed,setResumed]=useState(!!saved);
 // 끝나는 시각으로 세어, 다른 탭을 보고 와도 남은 시간이 맞는다.
 const endAt=useRef(saved?.endAt??0),lastBeep=useRef(-1);
 const startRef=useRef<HTMLButtonElement>(null),pauseRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!running)return;
  const tick=()=>{const remain=Math.max(0,(endAt.current-Date.now())/1000),sec=Math.ceil(remain);setLeft(remain);
   if(remain<=0){focusNext.current='start-soft';setRunning(false);sfxStop();return;}
   if(sec<=5&&sec!==lastBeep.current){lastBeep.current=sec;sfxTimerTick(sec);}};
  const timer=setInterval(tick,100);document.addEventListener('visibilitychange',tick);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[running]);
 // 시작·멈춤·시간 바꾸기 때마다 적어 둔다(1초마다 쓰지 않는다: 세는 중에는 끝나는 시각만 있으면 된다).
 const fresh=!running&&left===total,done=!running&&left<=0;
 // 되살린 직후의 첫 기록은 처음 적은 때를 그대로 둔다(새로고침만으로 1시간 보관 기간이 늘어나지 않게).
 const stamp=useRef(saved?.savedAt??Date.now()),firstWrite=useRef(true);
 useEffect(()=>{const restoring=firstWrite.current;firstWrite.current=false;if(!restoring)stamp.current=Date.now();
  if(fresh)removeStorage(COUNTDOWN_KEY,'session');else writeStorage(COUNTDOWN_KEY,JSON.stringify({total,left,running,endAt:running?endAt.current:null,savedAt:stamp.current}),'session');
 // left는 세는 동안 0.1초마다 바뀌므로 멈췄을 때·끝났을 때만 반영한다.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[total,running,fresh,done]);
 // 초점: 시작하면 '멈춤'으로, 멈추거나 끝나면 '시작'으로 옮겨 키보드로도 이어서 누를 수 있게 한다.
 // 저절로 끝났을 때(start-soft)는 초점이 막 꺼진 '멈춤'이나 아무 데도 없을 때만 옮긴다(다른 곳을 보던 선생님을 방해하지 않게).
 const focusNext=useRef<'start'|'start-soft'|'pause'|null>(null);
 const focusStart=(soft=false)=>{const active=document.activeElement;if(soft&&active&&active!==document.body&&active!==pauseRef.current)return;startRef.current?.focus();};
 useEffect(()=>{const want=focusNext.current;focusNext.current=null;if(want==='pause')pauseRef.current?.focus();else if(want==='start')focusStart();else if(want==='start-soft')focusStart(true);},[running]);
 // 긴 호루라기는 '모두 멈춰요'다. 세던 시간을 멈추면(멈춤·처음으로·다른 시간) 어디서나 이 소리가 난다.
 const apply=(seconds:number)=>{if(running)sfxStop();setRunning(false);setTotal(seconds);setLeft(seconds);setPending(null);};
 // 세는 중이거나, 멈춰 둔 남은 시간이 있으면 다른 시간을 바로 바꾸지 않고 먼저 묻는다.
 const choose=(seconds:number)=>{if(seconds===total)return;if(running||(!fresh&&!done)){setPending(seconds);return;}apply(seconds);};
 const start=()=>{unlockAudio();sfxGo();const from=left>0?left:total;if(left<=0)setLeft(total);endAt.current=Date.now()+from*1000;lastBeep.current=-1;focusNext.current='pause';setResumed(false);setRunning(true);};
 const pause=()=>{sfxStop();setLeft(Math.max(0,(endAt.current-Date.now())/1000));focusNext.current='start';setRunning(false);};
 const label=(seconds:number)=>COUNTDOWN_PRESETS.find(p=>p.seconds===seconds)?.label??formatCountdown(seconds);
 return <>
  <div className="tools-bar"><div className="sports-filters tools-presets" role="group" aria-label="시간 고르기">{COUNTDOWN_PRESETS.map(p=><button key={p.seconds} aria-pressed={total===p.seconds} onClick={()=>choose(p.seconds)}>{total===p.seconds&&<span aria-hidden="true">✓ </span>}{p.label}</button>)}</div>
   <div className="flagship-row tools-countdown-controls"><button ref={startRef} className="primary tools-go" disabled={running} hidden={running} onClick={start}>{done?'▶ 다시 시작':fresh?'▶ 시작':'▶ 이어서'}</button>
    <button ref={pauseRef} className="tools-go" disabled={!running} onClick={pause}>멈춤</button><button className="tools-go" disabled={fresh} onClick={()=>{const wasRunning=running;focusNext.current='start';apply(total);if(!wasRunning)requestAnimationFrame(()=>focusStart());}}>처음으로</button></div></div>
  {resumed&&saved&&<Resume message={saved.running?`${label(total)} 카운트다운을 이어서 세고 있어요.`:saved.left<=0?'카운트다운이 끝나 있어요.':`멈춰 둔 ${label(total)} 카운트다운이 남아 있어요.`} onKeep={()=>setResumed(false)} onFresh={()=>{apply(total);setResumed(false);}}/>}
  {pending!==null&&<Confirm message={running?`지금 세는 시간을 멈추고 ${withRo(label(pending))} 바꿀까요?`:`멈춰 둔 남은 시간이 지워져요. ${withRo(label(pending))} 바꿀까요?`} yes={`${withRo(label(pending))} 바꾸기`} onNo={()=>setPending(null)} onYes={()=>apply(pending)}/>}
  <div className="tools-big tools-countdown" data-done={done?'yes':'no'} data-last={running&&left<=5?'yes':'no'}><strong role="timer" aria-live="off" aria-label={`남은 시간 ${formatCountdown(left)}`}>{formatCountdown(left)}</strong>
   <span role="status">{done?'끝! 모두 멈춰요':running?`${label(total)} · 시간이 가고 있어요`:fresh?`${label(total)} · 시작을 눌러요`:'멈췄어요'}</span></div>
  <p className="sports-muted">마지막 5초는 소리로 세고, 끝나면 호루라기가 울려요. 소리가 안 나면 기기 소리를 켜요. 새로고침해도 이어서 세요.</p>
 </>;
}

/* ── 주사위 ── */
const DICE_FACE=['⚀','⚁','⚂','⚃','⚄','⚅'];
function Dice(){
 const [count,setCount]=useState(1),[faces,setFaces]=useState<number[]>([]),[rolling,setRolling]=useState(false);
 useEffect(()=>{if(!rolling)return;const spin=setInterval(()=>setFaces(rollDice(count)),80),stop=setTimeout(()=>{setRolling(false);sfxPop();},700);return()=>{clearInterval(spin);clearTimeout(stop);};},[rolling,count]);
 const sum=faces.reduce((a,b)=>a+b,0);
 return <>
  <div className="tools-bar"><div className="sports-filters" role="group" aria-label="주사위 수">{[1,2].map(n=><button key={n} aria-pressed={count===n} onClick={()=>{setCount(n);setFaces([]);}}>{n}개</button>)}</div></div>
  <div className="tools-big tools-dice" data-rolling={rolling?'yes':'no'}><strong aria-hidden="true">{faces.length?faces.map(f=>DICE_FACE[f-1]).join(' '):DICE_FACE.slice(0,count).map(()=>'🎲').join(' ')}</strong>
   <span role="status">{rolling?'굴리는 중':faces.length?(count===1?`${numberSubject(sum)} 나왔어요`:`${faces.join(' + ')} = ${sum}`):'굴리기를 눌러요'}</span></div>
  <div className="flagship-row tools-center"><button className="primary tools-go" {...softDisabled(rolling,()=>{unlockAudio();setFaces(rollDice(count));setRolling(true);})}>주사위 굴리기</button></div>
 </>;
}


/* ── 모둠 이어 넘기 ── */
// TV 한 대에서 모둠별 목표·이어 온 횟수·다음 차례를 보여 준다. 선생님은 멈춤·교대 때만 누른다.
// 이 탭에만 적어 두어 새로고침해도 이어지고, '수업 마침'을 누르면 지운다.
function RopeRelay(){
 const [saved]=useState(()=>parseRopeState(readJsonStorage(ROPE_KEY,'session')));
 const [state,setState]=useState<RopeState>(()=>saved??newRopeState());
 const [resumed,setResumed]=useState(!!saved&&started(saved));
 const [stopping,setStopping]=useState<number|null>(null),[last,setLast]=useState<RopeState|null>(null),[pending,setPending]=useState<RopeState|null>(null),[announce,setAnnounce]=useState('');
 // 진행 중에는 TV 한 화면에 모든 모둠이 들어오게 제목·도구 탭·설정을 접는다(설정 열기로 다시 펼친다).
 const [settingsOpen,setSettingsOpen]=useState(()=>!(saved&&started(saved)));
 const focus=started(state)&&!settingsOpen;
 useEffect(()=>{document.body.classList.toggle('tools-focus-rope-relay',focus);return()=>document.body.classList.remove('tools-focus-rope-relay');},[focus]);
 useEffect(()=>{if(started(state))writeStorage(ROPE_KEY,JSON.stringify(state),'session');else removeStorage(ROPE_KEY,'session');},[state]);
 const act=(next:RopeState,message:string)=>{if(next===state)return;setLast(state);setState(next);setStopping(null);setAnnounce(message);setSettingsOpen(false);};
 // 설정(모둠 수·인원·목표·동작)을 바꾸면 처음부터. 이미 시작했으면 먼저 묻는다.
 const configure=(next:RopeState)=>{if(started(state))setPending(next);else{setState(next);setLast(null);}};
 const fresh=()=>{setState(newRopeState(state.groups,state.members,state.target,state.motion));setLast(null);setStopping(null);setSettingsOpen(true);setAnnounce('처음부터 다시 시작해요.');};
 const motion=ROPE_MOTIONS.find(m=>m.id===state.motion)!;
 const done=finishedCount(state);
 const print=()=>{document.body.classList.add('rope-printing');const off=()=>{document.body.classList.remove('rope-printing');window.removeEventListener('afterprint',off);};window.addEventListener('afterprint',off);window.print();window.setTimeout(off,1500);};
 return <>
  {focus?<div className="rope-focus-bar"><span>{motion.emoji} {motion.label} · 한 사람 목표 {state.target}회 · 멈춘 횟수부터 이어 해요</span><button type="button" className="tools-go" onClick={()=>setSettingsOpen(true)} data-rope-settings>⚙ 설정 열기</button></div>
  :<>{started(state)&&<div className="rope-focus-bar"><button type="button" className="primary tools-go" onClick={()=>setSettingsOpen(false)} data-rope-focus>▣ 모둠만 크게 보기</button></div>}
  <div className="tools-bar">
   <NumberSelect label="모둠 수" value={state.groups} min={ROPE_GROUPS.min} max={ROPE_GROUPS.max} unit="모둠" onChange={n=>configure(newRopeState(n,state.members,state.target,state.motion))}/>
   <NumberSelect label="모둠 인원" value={state.members} min={ROPE_MEMBERS.min} max={ROPE_MEMBERS.max} unit="명" onChange={n=>configure(newRopeState(state.groups,n,state.target,state.motion))}/>
   <label className="tools-select">한 사람 목표<select aria-label="한 사람 목표" value={state.target} onChange={e=>configure(newRopeState(state.groups,state.members,Number(e.target.value),state.motion))} data-rope-target>{ROPE_TARGETS.map(n=><option key={n} value={n}>{n}회</option>)}</select></label>
   <label className="tools-select">동작<select aria-label="동작" value={state.motion} onChange={e=>setState({...state,motion:e.target.value as RopeMotion})} data-rope-motion>{ROPE_MOTIONS.map(m=><option key={m.id} value={m.id}>{m.emoji} {m.label}</option>)}</select></label>
  </div></>}
  {resumed&&<Resume message="하던 모둠 이어 넘기가 남아 있어요." onKeep={()=>setResumed(false)} onFresh={()=>{fresh();setResumed(false);}}/>}
  {pending&&<Confirm message="설정을 바꾸면 모둠별 진행이 처음으로 돌아가요. 바꿀까요?" yes="처음으로 하고 바꾸기" onNo={()=>setPending(null)} onYes={()=>{setState(pending);setPending(null);setLast(null);setStopping(null);}}/>}
  {!focus&&<p className="rope-rule" data-rope-rule><b>{motion.emoji} {motion.label}</b> · {motion.hint} 걸리면 처음부터가 아니라 <b>멈춘 횟수부터 이어</b> 해요. 목표를 채우면 역할을 한 칸씩 바꿔요.</p>}
  <p className="rope-summary" role="status" data-rope-summary>완료한 모둠 {done} / {state.groups}{done===state.groups?' · 🎉 모든 모둠 성공!':''}</p>
  <div className="rope-grid" data-many={state.groups>4?'yes':'no'} data-focus={focus?'yes':undefined} style={{'--rope-cols':String(Math.min(state.groups,4))} as React.CSSProperties}>{state.teams.map((t,g)=>{const fin=isFinished(state,g);return <section key={g} className="rope-team" data-rope-team={g+1} data-done={fin?'yes':'no'} aria-label={`${g+1}모둠`}>
   <div className="rope-head"><strong>{g+1}모둠</strong><span>{turnLine(state,g)}</span></div>
   {fin?<p className="rope-left rope-done">🎉</p>:<p className="rope-left" aria-label={`남은 횟수 ${remaining(state,g)}회`}><output data-rope-left>{remaining(state,g)}</output><small>회 남음 · 목표 {t.target}회{t.done?` · ${t.done}회부터 이어서`:''}</small></p>}
   <ol className="rope-roles" aria-label="역할">{Array.from({length:state.members},(_,m)=>{const role=fin?null:roleOf(state.members,t.turn,m);return <li key={m} data-role={role??'done'} data-past={m<t.turn?'yes':undefined}><b>{m+1}</b>{role?<span>{ROPE_ROLE_EMOJI[role]} {role}</span>:<span>✅</span>}</li>;})}</ol>
   {!fin&&(stopping===g
    ?<div className="rope-stop" role="group" aria-label={`${g+1}모둠 멈춘 횟수`}><p>지금까지 넘은 횟수를 눌러요</p><div className="rope-stop-keys">{Array.from({length:t.target-t.done},(_,i)=>t.done+i).map(n=><button key={n} type="button" onClick={()=>act(stopAt(state,g,n),`${g+1}모둠 ${n}회에서 멈춤. 남은 ${t.target-n}회부터 이어 해요.`)} data-rope-count={n}>{n}</button>)}</div><button type="button" className="tools-cancel" onClick={()=>setStopping(null)}>닫기</button></div>
    :<div className="rope-actions">
     <button type="button" className="primary" onClick={()=>{sfxPop();act(completeTurn(state,g),t.turn+1>=state.members?`${g+1}모둠 모두 성공!`:`${g+1}모둠 교대. ${t.turn+2}번째 도전.`);}} data-rope-complete>✅ 목표 성공 · 교대</button>
     <button type="button" onClick={()=>setStopping(g)} data-rope-stop>⏸ 멈춤</button>
    </div>)}
   {!fin&&!focus&&<div className="rope-adjust"><button type="button" aria-label={`${g+1}모둠 목표 줄이기`} {...softDisabled(t.target<=1,()=>act(setGroupTarget(state,g,t.target-1),`${g+1}모둠 목표 ${t.target-1}회`))}>−</button><span>모둠 목표</span><button type="button" aria-label={`${g+1}모둠 목표 늘리기`} onClick={()=>act(setGroupTarget(state,g,t.target+1),`${g+1}모둠 목표 ${t.target+1}회`)}>+</button></div>}
  </section>;})}</div>
  <p className="sports-sr" role="status">{announce}</p>
  <div className="flagship-row">
   <button type="button" className="tools-go" {...softDisabled(!last,()=>{if(last){setState(last);setLast(null);setAnnounce('방금 누른 것을 되돌렸어요.');}})} data-rope-undo>↩ 되돌리기</button>
   <button type="button" className="tools-go" onClick={print} data-rope-print>🖨 종이 표시판 인쇄</button>
   <button type="button" className="tools-go" {...softDisabled(!started(state),fresh)} data-rope-reset>수업 마침 · 지우기</button>
  </div>
  <p className="sports-muted">모둠이 서로 세고, 멈추면 몇 회까지 했는지 말해요. 선생님은 그 횟수만 누르면 TV에 남은 횟수가 떠요. TV가 멈추면 인쇄한 종이 표시판으로 이어 가요. 학생 이름은 받지 않아요.</p>
  <section className="rope-print" aria-hidden="true">
   <h2>🪢 모둠 이어 넘기 표시판</h2>
   <p>{motion.label} · 한 사람 목표 {state.target}회 · 걸리면 멈춘 횟수부터 이어 하기 · 성공하면 역할 바꾸기(도전 → 세기 → 기록 → 연습)</p>
   {state.teams.map((t,g)=><table key={g}><caption>{g+1}모둠 (목표 {t.target}회)</caption><thead><tr><th>차례</th><th>멈춘 횟수 적기</th><th>성공</th></tr></thead><tbody>{Array.from({length:state.members},(_,m)=><tr key={m}><td>{m+1}번째</td><td></td><td>☐</td></tr>)}</tbody></table>)}
  </section>
 </>;
}

/* ── 역할 교대 ── */
// 신호(시간이 다 되거나 '교대'를 누를 때)마다 기다리던 모둠이 도전으로 돌아온다. 점수는 반 전체 교대 횟수만.
function RoleSwap(){
 const [saved]=useState(()=>parseSwapState(readJsonStorage(SWAP_KEY,'session')));
 const [state,setState]=useState<SwapState>(()=>saved??newSwapState());
 const [endsAt,setEndsAt]=useState<number|null>(null),[left,setLeft]=useState<number|null>(null),[auto,setAuto]=useState(true),[announce,setAnnounce]=useState('');
 const [resumed,setResumed]=useState(!!saved&&saved.swaps>0);
 // 시작하면 TV 한 화면에 모둠 카드가 다 보이게 제목·도구 탭·설정을 접는다.
 const [settingsOpen,setSettingsOpen]=useState(true);
 const focus=!settingsOpen;
 useEffect(()=>{document.body.classList.toggle('tools-focus-role-swap',focus);return()=>document.body.classList.remove('tools-focus-role-swap');},[focus]);
 useEffect(()=>{if(state.swaps>0)writeStorage(SWAP_KEY,JSON.stringify(state),'session');else removeStorage(SWAP_KEY,'session');},[state]);
 const doSwap=()=>{setState(s=>{const n=swap(s);setAnnounce(`교대! ${n.swaps}번째 교대예요.`);return n;});sfxChange();};
 const run=()=>{unlockAudio();sfxGo();setEndsAt(Date.now()+(left??state.seconds*1000));setLeft(null);setSettingsOpen(false);};
 const pause=()=>{if(endsAt){sfxStop();setLeft(Math.max(0,endsAt-Date.now()));setEndsAt(null);setAnnounce('일시정지. 모두 그 자리에 멈춰요.');}};
 const [, setTick]=useState(0),lastBeep=useRef(-1);
 // 0.2초마다 보되 초읽기는 1초에 한 번만 낸다(전에는 0.5초마다 불러 같은 초를 두 번 쳤다).
 useEffect(()=>{if(!endsAt)return;const t=window.setInterval(()=>{const rest=endsAt-Date.now();const sec=Math.ceil(rest/1000);setTick(x=>x+1);if(sec!==lastBeep.current){lastBeep.current=sec;if(sec<=3&&sec>0)sfxTimerTick(sec);}if(rest<=0){doSwap();if(auto)setEndsAt(Date.now()+state.seconds*1000);else{setEndsAt(null);setLeft(null);}}},200);return()=>window.clearInterval(t);},[endsAt,auto,state.seconds]);
 const remain=endsAt?Math.max(0,Math.ceil((endsAt-Date.now())/1000)):Math.ceil((left??state.seconds*1000)/1000);
 const configure=(next:SwapState)=>{if(endsAt)sfxStop();setState(next);setEndsAt(null);setLeft(null);};
 return <>
  {focus?<div className="rope-focus-bar"><span>{state.groups}모둠 · 한 번에 {state.active}모둠 도전 · {state.seconds}초마다 교대</span><button type="button" className="tools-go" onClick={()=>setSettingsOpen(true)} data-swap-settings>⚙ 설정 열기</button></div>
  :<div className="tools-bar">
   <NumberSelect label="모둠 수" value={state.groups} min={SWAP_GROUPS.min} max={SWAP_GROUPS.max} unit="모둠" onChange={n=>configure(newSwapState(n,Math.min(state.active,n-1),state.seconds))}/>
   <NumberSelect label="한 번에 도전" value={state.active} min={1} max={Math.max(1,state.groups-1)} unit="모둠" onChange={n=>configure(newSwapState(state.groups,n,state.seconds))}/>
   <label className="tools-select">도전 시간<select aria-label="도전 시간" value={state.seconds} onChange={e=>configure(newSwapState(state.groups,state.active,Number(e.target.value)))} data-swap-seconds>{SWAP_SECONDS.map(n=><option key={n} value={n}>{n<60?`${n}초`:`${n/60}분${n%60?' 30초':''}`}</option>)}</select></label>
   <label className="tools-check"><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)} data-swap-auto/> 시간이 되면 저절로 교대</label>
   {(state.swaps>0||endsAt)&&<button type="button" className="primary tools-go" onClick={()=>setSettingsOpen(false)} data-swap-focus>▣ 모둠만 크게 보기</button>}
  </div>}
  {resumed&&<Resume message="하던 역할 교대가 남아 있어요." onKeep={()=>setResumed(false)} onFresh={()=>{configure(newSwapState(state.groups,state.active,state.seconds));setResumed(false);}}/>}
  <div className="sports-timer"><strong aria-live="off" data-swap-left>{formatCountdown(remain)}</strong><div className="flagship-row">
   {endsAt?<button type="button" className="primary tools-go" onClick={pause} data-swap-pause>⏸ 일시정지</button>:<button type="button" className="primary tools-go" onClick={run} data-swap-run>{left!==null?'▶ 이어서':'▶ 시작'}</button>}
   <button type="button" className="tools-go" onClick={()=>{doSwap();setSettingsOpen(false);if(endsAt)setEndsAt(Date.now()+state.seconds*1000);else setLeft(null);}} data-swap-now>🔁 지금 교대</button>
  </div></div>
  <p className="rope-summary" role="status" data-swap-summary>반 전체 교대 {state.swaps}번 · 도전한 모둠 {state.challenged.length} / {state.groups}{everyoneChallenged(state)?' · ✅ 모든 모둠이 도전했어요':''}</p>
  <div className="swap-grid" data-focus={focus?'yes':undefined} style={{'--swap-cols':String(Math.min(state.groups,4))} as React.CSSProperties}>{Array.from({length:state.groups},(_,g)=>{const role=roleOfGroup(state,g);return <section key={g} className="swap-team" data-swap-team={g+1} data-role={role} aria-label={`${g+1}모둠 ${role}`}>
   <strong>{g+1}모둠</strong><p className="swap-role">{SWAP_ROLE_TEXT[role].emoji} {role}</p><small>{SWAP_ROLE_TEXT[role].hint}</small>{state.challenged.includes(g)&&<span className="swap-did">도전 ✓</span>}
  </section>;})}</div>
  <p className="sports-sr" role="status">{announce}</p>
  <div className="flagship-row"><button type="button" className="tools-go" {...softDisabled(state.swaps===0,()=>configure(newSwapState(state.groups,state.active,state.seconds)))} data-swap-reset>처음으로</button></div>
  {!focus&&<p className="sports-muted">도전 구역과 안전 구역을 미리 나눠 두세요. 학생은 이동할 때 화면 대신 신호 소리를 듣고, 혼잡하면 바로 일시정지해요. 점수는 반 전체 교대 횟수만 세요.</p>}
 </>;
}

/* ── 8박 동작 만들기 ── */
// 모둠이 4박 줄 두 개를 골라 8박으로 잇고, 박자에 맞춰 연습한 뒤 TV로 차례로 발표한다.
function BeatMaker(){
 const [state,setState]=useState<BeatState>(()=>parseBeatState(readJsonStorage(BEAT_KEY,'session'))??newBeatState());
 useEffect(()=>{writeStorage(BEAT_KEY,JSON.stringify(state),'session');},[state]);
 const [mode,setMode]=useState<{kind:'practice';group:number}|{kind:'show'}|null>(null),[tick,setTick]=useState(-1),[ended,setEnded]=useState(false);
 useEffect(()=>{if(!mode)return;setTick(-4);const t=window.setInterval(()=>setTick(x=>x+1),beatMs(state.bpm));return()=>window.clearInterval(t);},[mode,state.bpm]);
 const show=mode?.kind==='show'?showAt(state,tick):null;
 useEffect(()=>{if(!mode)return;if(tick<0){if(tick>-5)sfxCountdown();return;}
  if(mode.kind==='show'&&!show){setMode(null);setEnded(true);sfxStop();return;}
  const g=mode.kind==='practice'?mode.group:show!.group,b=mode.kind==='practice'?tick%8:show!.beat;
  if(state.teams[g].pattern[b]!=='rest')sfxBeat(b%4===0);
 },[tick]); // eslint-disable-line react-hooks/exhaustive-deps
 const stop=()=>{setMode(null);setTick(-1);};
 // TV 발표 중에는 제목·도구 탭·설정·설명을 접고 무대와 모둠 칸만 보인다.
 const focus=mode?.kind==='show';
 useEffect(()=>{document.body.classList.toggle('tools-focus-beat-moves',focus);return()=>document.body.classList.remove('tools-focus-beat-moves');},[focus]);
 const card=(id:string)=>BEAT_CARDS.find(c=>c.id===id)!;
 const playing=(g:number)=>mode?(mode.kind==='practice'?(mode.group===g&&tick>=0?tick%8:-1):(show?.group===g?show.beat:-1)):-1;
 return <>
  {!focus&&<><div className="tools-bar">
   <NumberSelect label="모둠 수" value={state.groups} min={BEAT_GROUPS.min} max={BEAT_GROUPS.max} unit="모둠" onChange={n=>{stop();setState(newBeatState(n,state.bpm));}}/>
   <label className="tools-select">빠르기<select aria-label="빠르기" value={state.bpm} onChange={e=>setState({...state,bpm:Number(e.target.value)})} data-beat-tempo>{BEAT_TEMPOS.map(t=><option key={t.bpm} value={t.bpm}>{t.label}</option>)}</select></label>
  </div>
  <p className="rope-rule">칸을 누를 때마다 👏 손뼉 → 🦶 발 디딤 → 🙌 팔 동작 → · 쉼으로 바뀌어요. 앞 4박과 뒤 4박을 모둠이 하나씩 정해 8박으로 이어요. 동작은 학교에서 정한 동작으로 바꿔도 돼요.</p></>}
  {mode?.kind==='show'&&show&&<div className="beat-stage" role="status" data-beat-stage><p>{show.group+1}모둠 발표 · {show.round+1}번째</p><strong>{card(state.teams[show.group].pattern[show.beat]).emoji}</strong><span>{show.beat+1} / 8</span></div>}
  {mode&&tick<0&&<p className="beat-count" role="status" data-beat-count>준비 {-tick}</p>}
  {ended&&<div className="rope-rule" data-beat-reflect><b>발표를 마쳤어요. 말로 돌아봐요.</b><ul>{BEAT_REFLECTION.map(q=><li key={q}>{q}</li>)}</ul></div>}
  <div className="beat-grid" data-focus={focus?'yes':undefined}>{state.teams.map((t,g)=><section key={g} className="beat-team" data-beat-team={g+1} aria-label={`${g+1}모둠 8박`}>
   <strong>{g+1}모둠</strong>
   <ol className="beat-row">{t.pattern.map((c,i)=><li key={i}><button type="button" data-now={playing(g)===i?'yes':undefined} data-half={i<4?'a':'b'} aria-label={`${i+1}박 ${card(c).label}`} onClick={()=>setState(cycleBeat(state,g,i))} data-beat-cell={i}>{card(c).emoji}<small>{i+1}</small></button></li>)}</ol>
   <button type="button" className="tools-go" disabled={!hasMove(t.pattern)||mode?.kind==='show'} onClick={()=>{unlockAudio();setEnded(false);setMode(mode?.kind==='practice'&&mode.group===g?null:{kind:'practice',group:g});}} data-beat-practice>{mode?.kind==='practice'&&mode.group===g?'⏹ 멈춤':'🔁 반복 연습'}</button>
  </section>)}</div>
  <div className="flagship-row">
   {mode?.kind==='show'?<button type="button" className="primary tools-go" onClick={()=>{sfxStop();stop();}}>⏹ 발표 멈춤</button>
    :<button type="button" className="primary tools-go" disabled={!state.teams.every(t=>hasMove(t.pattern))} onClick={()=>{unlockAudio();setEnded(false);setMode({kind:'show'});}} data-beat-show>📺 TV 발표 시작 (1모둠부터 두 번씩)</button>}
  </div>
  <p className="sports-muted">박자 소리에 맞춰 모둠이 함께 움직여요. 맞췄는지는 모둠이 서로 확인해요. 카메라와 마이크는 쓰지 않아요.</p>
 </>;
}

const TOOL_VIEW:Record<ClassToolId,()=>React.ReactElement>={'rope-relay':RopeRelay,'role-swap':RoleSwap,'beat-moves':BeatMaker,league:League,timer:Countdown,race:Race,ladder:LadderTool,draw:Draw,groups:Groups,dice:Dice,paps:PapsHelper,'quiz-bingo':PeQuizBingo};

/** 수업 도구 모음. 도구들을 늘 붙여 두고 보이는 것만 바꿔, 도구를 오가도 시계·뽑기 기록이 남는다. */
export function ClassTools(){
 const [params,setParams]=useSearchParams();
 const tool=CLASS_TOOLS.find(t=>t.id===params.get('tool'));
 useWakeLock(!!tool); // 도구를 연 동안 화면을 켜 둔다(고르는 목록에서는 끈다)
 return <FlowShell utilities back={tool?'/tools':undefined} backLabel={tool?'수업 도구':undefined}>
  {!tool&&<section className="play-experiences sports-classroom" aria-label="수업 도구">
   <p className="eyebrow">체육수업 대백과 · 수업 도구</p><h1>수업을 돕는 도구</h1><p>대진표, 시계, 뽑기를 교사 화면 한 대로 써요. 학생 이름은 넣지 않고 번호와 팀만 써요.</p>
   {/* 우리 반 기록으로 가는 길을 도구들 위에 둔다(예전에는 맨 아래 작은 링크라 찾기 어려웠다). */}
   <nav className="tools-records" aria-label="우리 반 기록과 인쇄물" data-tools-records>
    <Link to="/class-progress"><strong>👍 우리 반 반응</strong><span>반 관리 · 기록 보관</span></Link>
    <Link to="/class-progress?tab=term"><strong>📄 학기 정리</strong><span>한 장으로 인쇄·내보내기</span></Link>
    <Link to="/journey"><strong>🗺 우리 반 원정 지도</strong><span>선생님이 직접 도장 찍기</span></Link>
    <Link to="/week"><strong>📅 여러 차시 계획</strong><span>반응을 보고 한 번에 짜기</span></Link>
    <Link to="/print"><strong>🖨 인쇄물 모음</strong><span>표식·카드·기록 종이 뽑기</span></Link>
   </nav>
   {TOOL_GROUPS.map(g=><section key={g.id} className="tools-group" aria-labelledby={`tools-group-${g.id}`} data-tools-group={g.id}>
    <h2 id={`tools-group-${g.id}`}>{g.label} <small>{g.hint}</small></h2>
    <div className="sports-grid tools-grid">{g.tools.map(id=>{const t=CLASS_TOOLS.find(x=>x.id===id)!;return <Link key={t.id} className="sports-card tools-card" to={`/tools?tool=${t.id}`} data-tool={t.id}><span className="sports-icon" aria-hidden="true">{t.icon}</span><strong>{t.label}</strong><span className="tools-card-summary">{t.summary}</span></Link>;})}</div>
   </section>)}
   <OfflineReady compact/>
   <p className="sports-muted">종목별 점수판과 시상은 <Link to="/sports">종목 교실</Link>에 있어요. 도구를 오가거나 새로고침해도 번호 뽑기·모둠·레이스·대진표는 이어서 할 수 있어요.</p>
  </section>}
  <section className="play-experiences sports-lesson class-tools" hidden={!tool} aria-label={tool?.label??'수업 도구'} data-tool={tool?.id}>
   {tool&&<><p className="eyebrow">수업 도구</p><h1><span aria-hidden="true">{tool.icon}</span> {tool.label}</h1><p>{tool.summary}</p></>}
   <nav className="sports-stages tools-tabs" aria-label="다른 도구">{CLASS_TOOLS.map(t=><button key={t.id} aria-current={t.id===tool?.id?'page':undefined} onClick={()=>setParams({tool:t.id},{replace:true})}>{t.icon} {t.label}</button>)}</nav>
   {/* 휴대폰에서는 도구 탭 일곱 개 대신 고르기 상자 하나로 자리를 아낀다. */}
   <label className="tools-select tools-switch">다른 도구<select value={tool?.id??''} onChange={e=>setParams({tool:e.target.value},{replace:true})}>{CLASS_TOOLS.map(t=><option key={t.id} value={t.id}>{t.icon} {t.label}</option>)}</select></label>
   {CLASS_TOOLS.map(t=>{const View=TOOL_VIEW[t.id];return <section key={t.id} className="recipe-card sports-stage" hidden={t.id!==tool?.id} data-tool-panel={t.id}><View/></section>;})}
  </section>
 </FlowShell>;
}
