import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {readJsonStorage,removeStorage,writeStorage} from '../../application/browserStorage';
import {setFxPrefs,useFxPrefs} from '../../application/fxPrefs';
import {sfxStop,sfxTimed,unlockAudio} from '../../application/soundEffects';
import {useTvVoice} from '../../application/useTvVoice';
import {VOICE_LINES} from '../../application/voiceLines';
import {formatCountdown} from '../../domain/classTools';
import {homeGame} from '../../domain/homeCatalog';
import {CURL_COUNTS,CURL_MS,DEFAULT_SETUP,LEAD_RESUME,LEAD_START,PAPS_COOLDOWN,PAPS_NOTES,PAPS_STATIONS,PAPS_STEP,PAPS_TRAINING,PAPS_WARMUP,SHUTTLE_CARE,SHUTTLE_DISTANCES,SHUTTLE_LEVELS,SHUTTLE_RULES,SHUTTLE_TOPS,STEP_BEATS,STEP_COUNT,STEP_HEIGHT_CM,STEP_MINUTES,STEP_PER_MINUTE,aboutMinutes,doneAt,levelAfter,parsePapsSaved,shuttleResultText,signalRun,timeline,totalReps,viewAt,type PapsMode,type PapsSetup,type PapsStation,type RunView,type ShuttleDistance,type SignalStep,type Timeline} from '../../domain/papsHelper';
import {TvVoiceToggle} from './TvVoiceToggle';
import './PapsHelper.css';

/** 이 탭에만 적는 신호의 자리(몇 회째까지 냈는지). 학생 기록이 아니다. */
const PAPS_KEY='physical_tools_paps_v1';
/** 가려진 사이 두 시계가 이만큼 넘게 벌어지면 기기가 잠들었던 것으로 본다(ms). */
const SLEEP_GAP_MS=1000;
const MODES:readonly {id:PapsMode|'order';icon:string;label:string}[]=[
 {id:'shuttle',icon:'🏃',label:'왕복오래달리기'},{id:'curl',icon:'💪',label:'윗몸말아올리기'},{id:'step',icon:'👣',label:'스텝검사'},{id:'order',icon:'📋',label:'측정 순서'},
];
const UNIT:Record<PapsMode,string>={shuttle:'회',curl:'번',step:'번'};
const END_LINE:Record<PapsMode,string>={shuttle:'끝! 이제 천천히 걸어요.',curl:'끝! 잠깐 쉬어요.',step:'끝! 앉아서 맥박을 재요.'};
const END_TEXT:Record<PapsMode,string>={shuttle:'천천히 걸으며 숨을 골라요.',curl:'누운 채로 잠깐 쉬어요.',step:PAPS_NOTES.pulse+'.'};
/** 이 회를 어느 선에서 시작하는지: 홀수 회는 출발선에서 건너편으로 간다. */
const outward=(done:number)=>done%2===0;

/** 실제 활동으로 가는 링크. 지금 쓸 수 없는 활동이면 아무것도 그리지 않는다. */
function GameLink({id}:{id:string}){const g=homeGame(id);return g?<Link to={`/play/${g.type}`} data-paps-game={g.type}><span aria-hidden="true">{g.emoji}</span> {g.name}</Link>:null;}

type Phase='setup'|'run'|'paused'|'stopped'|'done';
interface Run {t:Timeline;startedAt:number;due:(elapsed:number)=>SignalStep;sounds:{at:number;cancel:()=>void}[];done:number}

/** 팝스 도우미: 연습용 신호(왕복오래달리기·윗몸말아올리기·스텝검사)와 측정 순서. 학생 기록은 받지 않는다. */
export function PapsHelper(){
 const [params,setParams]=useSearchParams(),active=params.get('tool')==='paps';
 const [saved]=useState(()=>parsePapsSaved(readJsonStorage(PAPS_KEY,'session'),Date.now()));
 const [tab,setTab]=useState<PapsMode|'order'>(saved?.setup.mode??'shuttle'),[options,setOptions]=useState<PapsSetup>(saved?.setup??DEFAULT_SETUP),[distance,setDistance]=useState<ShuttleDistance|null>(saved?.distance??null);
 const mode=tab==='order'?options.mode:tab,setup:PapsSetup={...options,mode};
 // 새로고침하고 돌아오면 저절로 이어 가지 않고, 하던 회에서 멈춘 채로 보여 준다.
 const [phase,setPhase]=useState<Phase>(saved?'paused':'setup'),[done,setDone]=useState(saved?.done??0),[view,setView]=useState<RunView|null>(null);
 const [notice,setNotice]=useState(saved?'화면을 새로 열어 멈춰 두었어요.':'');
 const voice=useTvVoice(),{say,stop:hush}=voice,fx=useFxPrefs();
 const run=useRef<Run|null>(null);

 /** 걸어 둔 소리를 모두 거두고 신호를 끝낸다. */
 const halt=useCallback(()=>{const r=run.current;run.current=null;r?.sounds.forEach(s=>s.cancel());},[]);
 const tick=useCallback(()=>{
  const r=run.current;if(!r)return;
  const now=performance.now(),elapsed=now-r.startedAt,{play,brokenAt}=r.due(elapsed);
  if(brokenAt!==null){halt();sfxStop();setDone(brokenAt);setNotice('화면이 가려져 신호를 내지 못했어요. 그래서 멈춰 두었어요.');setPhase('paused');return;}
  r.sounds=r.sounds.filter(s=>s.at>now-SLEEP_GAP_MS*2);
  for(const s of play){const cancel=sfxTimed(s.kind,s.inMs);if(cancel)r.sounds.push({at:now+s.inMs,cancel});}
  const v=viewAt(r.t,elapsed),{setup:s,from}=r.t;setView(v);
  if(v.phase==='end'){run.current=null;setDone(v.done);setPhase('done');say(END_LINE[s.mode],{priority:true,noEarcon:true});return;}
  if(v.done!==r.done){r.done=v.done;
   // 신호가 먼저 나고 말은 그 뒤에 나온다. 말은 1초 남짓이라 다음 신호(가장 빨라도 5초 뒤)를 가리지 않는다.
   if(s.mode==='shuttle'&&v.done>from&&levelAfter(v.done).level>levelAfter(v.done-1).level)say('빨라져요!',{priority:true,noEarcon:true});}
 },[halt,say]);
 const begin=(from:number,lead:number)=>{
  halt();unlockAudio();
  const t=timeline(setup,from,lead);
  run.current={t,startedAt:performance.now(),due:signalRun(t),sounds:[],done:from};
  setDone(from);setNotice('');setPhase('run');tick();
  say(VOICE_LINES.ready,{priority:true,noEarcon:true});
 };
 const breakOff=useCallback((next:'paused'|'stopped')=>{
  const r=run.current;if(!r)return;
  const at=viewAt(r.t,performance.now()-r.startedAt).done;
  halt();hush();sfxStop();setDone(at);setNotice('');setPhase(next);
 },[halt,hush]);
 const reset=()=>{halt();hush();setDone(0);setView(null);setNotice('');setPhase('setup');};

 useEffect(()=>{
  if(phase!=='run')return;
  // 휴대폰과 맥은 기기가 잠든 동안 performance.now()가 멈춘다. 가려진 사이 벽시계만 간 만큼을 흐른 시간에 더한다.
  let hidden=document.visibilityState==='hidden'?{tick:performance.now(),wall:Date.now()}:null;
  const seen=()=>{
   if(document.visibilityState==='hidden'){hidden={tick:performance.now(),wall:Date.now()};return;}
   const gap=hidden?Date.now()-hidden.wall-(performance.now()-hidden.tick):0;hidden=null;
   const r=run.current;if(r&&gap>SLEEP_GAP_MS)r.startedAt-=gap;
   tick();
  };
  const timer=setInterval(tick,100);document.addEventListener('visibilitychange',seen);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',seen);};
 },[phase,tick]);
 // 다른 도구로 옮겨 가면 멈춘다(보이지 않는 화면이 신호를 내지 않게). 화면을 아주 떠나면 걸어 둔 소리도 거둔다.
 useEffect(()=>{if(!active)breakOff('paused');},[active,breakOff]);
 useEffect(()=>halt,[halt]);

 const focus=phase!=='setup';
 useEffect(()=>{document.body.classList.toggle('tools-focus-paps',focus);return()=>document.body.classList.remove('tools-focus-paps');},[focus]);
 // 새로고침 때 이어 갈 자리만 적는다. 되살린 직후에는 처음 적은 때를 그대로 두어 1시간 보관이 늘어나지 않게 한다.
 const at=phase==='run'?view?.done??done:done,stamp=useRef(saved?.savedAt??0),firstWrite=useRef(true),keep=phase==='run'||phase==='paused';
 const place=JSON.stringify({setup,distance,done:at});
 useEffect(()=>{const restoring=firstWrite.current&&!!saved;firstWrite.current=false;if(!restoring)stamp.current=Date.now();
  if(keep)writeStorage(PAPS_KEY,JSON.stringify({...JSON.parse(place),savedAt:stamp.current}),'session');else removeStorage(PAPS_KEY,'session');},[keep,place,saved]);
 // 아래쪽 단추를 누르고 들어와도 큰 숫자가 바로 보이게 맨 위로 올린다.
 useEffect(()=>{if(focus)window.scrollTo?.(0,0);},[focus]);
 // 키보드로 이어서 누를 수 있게, 바뀐 화면의 첫 단추로 초점을 옮긴다.
 const mainRef=useRef<HTMLButtonElement>(null),firstPhase=useRef(true);
 useEffect(()=>{if(firstPhase.current){firstPhase.current=false;return;}mainRef.current?.focus({preventScroll:true});},[phase]);

 const change=(next:Partial<PapsSetup>)=>setOptions({...options,...next});
 const quiet=!fx.on&&<p className="paps-quiet" role="status" data-paps-quiet>효과음이 꺼져 있어 신호 소리가 안 나요. <button type="button" onClick={()=>{setFxPrefs({on:true});unlockAudio();}}>🔊 효과음 켜기</button></p>;
 if(focus)return <Stage {...{setup,phase,done,view,notice,distance,mainRef}} quiet={quiet} voice={<TvVoiceToggle voice={voice}/>} onPause={()=>breakOff('paused')} onStop={()=>breakOff('stopped')} onResume={()=>begin(done,LEAD_RESUME)} onReset={reset}/>;
 const start=(label:string)=><div className="paps-start"><button ref={mainRef} type="button" className="primary tools-go" onClick={()=>begin(0,LEAD_START)} data-paps-start>▶ {label}</button><TvVoiceToggle voice={voice}/></div>;
 const pick=<T extends string|number>(label:string,now:T|null,items:readonly {value:T;text:string;sub?:string}[],set:(v:T)=>void)=><div className="paps-pick"><b>{label}</b><div role="group" aria-label={label}>{items.map(o=><button key={o.value} type="button" aria-pressed={now===o.value} onClick={()=>set(o.value)}><span>{now===o.value&&<span aria-hidden="true">✓ </span>}{o.text}</span>{o.sub&&<small>{o.sub}</small>}</button>)}</div></div>;
 return <div className="paps" data-paps-tab={tab}>
  <div className="paps-tabs" role="group" aria-label="무엇을 할까요">{MODES.map(m=><button key={m.id} type="button" aria-pressed={tab===m.id} onClick={()=>setTab(m.id)} data-paps-mode={m.id}><span aria-hidden="true">{m.icon}</span> {m.label}</button>)}</div>
  {tab!=='order'&&quiet}
  {tab==='shuttle'&&<>
   <div className="paps-picks">{pick('어디까지 할까요',options.top,SHUTTLE_TOPS.map(top=>({value:top as number,text:`${top}단계까지`,sub:`${SHUTTLE_LEVELS[top-1].last}회 · 약 ${aboutMinutes(doneAt({...setup,top},SHUTTLE_LEVELS[top-1].last))}분`})),top=>change({top}))}
    {pick('두 선 사이 거리',distance,SHUTTLE_DISTANCES.map(d=>({value:d,text:`${d}m`})),setDistance)}</div>
   {start('연습용 신호 시작')}
   <p className="sports-muted">{PAPS_NOTES.distance}</p>
   <p className="paps-note" data-paps-practice>{PAPS_NOTES.practice}</p>
   <p className="paps-flow">몸풀기 <GameLink id={PAPS_WARMUP}/> <span aria-hidden="true">→</span> 연습 신호 <span aria-hidden="true">→</span> 정리 <GameLink id={PAPS_COOLDOWN}/></p>
   <h3>세는 법</h3><ul className="paps-list">{SHUTTLE_RULES.map(r=><li key={r}>{r}</li>)}</ul>
   <h3>안전하게</h3><ul className="paps-list">{SHUTTLE_CARE.map(r=><li key={r}>{r}</li>)}<li>처음 하거나 숨이 많이 차는 반은 3단계까지만 해요.</li></ul>
  </>}
  {tab==='curl'&&<>
   <div className="paps-picks">{pick('몇 번까지 할까요',options.count,CURL_COUNTS.map(n=>({value:n as number,text:`${n}번`,sub:n*CURL_MS<60_000?`${n*CURL_MS/1000}초`:`${n*CURL_MS/60_000}분`})),count=>change({count}))}</div>
   {start(`${CURL_MS/1000}초 신호 시작`)}
   <ul className="paps-list"><li>신호 한 번에 한 번씩 해요. 화면에 지금 몇 번째인지 크게 나와요.</li><li>한 명이 하는 동안 짝이 횟수를 세어 줘요.</li><li>목이나 허리가 아프면 바로 멈추고 선생님께 알려요.</li></ul>
   <p className="paps-note">{PAPS_NOTES.practice}</p>
  </>}
  {tab==='step'&&<>
   <div className="paps-picks">{pick('소리',options.four?'four':'one',[{value:'four',text:'발마다 네 박자'},{value:'one',text:'한 번에 한 소리'}],v=>change({four:v==='four'}))}</div>
   {start(`${STEP_MINUTES}분 박자 시작`)}
   <ul className="paps-list"><li>초등 5~6학년은 높이 {STEP_HEIGHT_CM}cm 발판에서 해요. 1분에 {STEP_PER_MINUTE}번씩 {STEP_MINUTES}분 오르내려요.</li><li>한 번은 {STEP_BEATS.join(' → ')}예요.</li><li>끝나면 {PAPS_NOTES.pulse}.</li><li>{PAPS_NOTES.stop}</li></ul>
   <p className="paps-note">{PAPS_NOTES.practice}</p>
  </>}
  {tab==='order'&&<Order open={setTab} rotate={()=>setParams({tool:'role-swap'})}/>}
  <p className="sports-muted" data-paps-privacy>{PAPS_NOTES.privacy}</p>
 </div>;
}

/** 신호가 나는 동안(과 멈춘 동안)의 큰 화면. */
function Stage({setup,phase,done,view,notice,distance,mainRef,quiet,voice,onPause,onStop,onResume,onReset}:{setup:PapsSetup;phase:Phase;done:number;view:RunView|null;notice:string;distance:ShuttleDistance|null;mainRef:React.RefObject<HTMLButtonElement|null>;quiet:React.ReactNode;voice:React.ReactNode;onPause:()=>void;onStop:()=>void;onResume:()=>void;onReset:()=>void}){
 const {mode}=setup,unit=UNIT[mode],goal=totalReps(setup),running=phase==='run'&&!!view,lead=running&&view.phase==='lead';
 // 하는 동안 큰 숫자는 지금 하는 회(마친 횟수 + 1)이고, 그만한 뒤에는 마친 횟수다. 그만한 화면의 숫자를 그대로 적어도 한 회가 더해지지 않는다.
 const stopped=phase==='stopped',now=running?view.done:done,number=Math.min(goal,now+1),level=levelAfter(stopped?Math.max(0,now-1):Math.min(now,goal-1)),out=outward(now);
 const faster=mode==='shuttle'&&running&&!lead&&level.level>1&&now===level.last-level.laps&&view.since<2500;
 const [full,setFull]=useState(false),canFull=typeof document!=='undefined'&&!!document.documentElement.requestFullscreen;
 useEffect(()=>{const on=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',on);return()=>document.removeEventListener('fullscreenchange',on);},[]);
 const toggleFull=()=>{if(document.fullscreenElement)void document.exitFullscreen?.().catch(()=>{});else void document.documentElement.requestFullscreen?.().catch(()=>{});};
 const name=MODES.find(m=>m.id===mode)!,line=out?'출발선':'건너편 선';
 const status=phase==='paused'?`${notice?'':'멈췄어요. '}${mode==='shuttle'?`${number}회는 ${line}에서 다시 시작해요.`:`${number}${unit}째부터 다시 해요.`}`
  :stopped?now?`${now}${unit}까지 하고 끝냈어요. ${END_TEXT[mode]}`:`한 ${unit}도 마치지 않고 끝냈어요.`
  :phase==='done'?`${mode==='step'?`${STEP_MINUTES}분을`:`${goal}${unit}까지`} 모두 했어요. ${END_TEXT[mode]}`
  :lead?'곧 시작해요':faster?'빨라져요!':mode==='shuttle'?(out?'건너편으로 →':'← 출발선으로'):mode==='curl'?'신호 한 번에 한 번':setup.four?'':'한 번에 한 소리';
 const big=phase==='done'?'끝!':lead?String(view.count):mode==='step'?formatCountdown((running?view.total:doneAt(setup,goal)-doneAt(setup,now))/1000):String(stopped?now:number);
 return <div className="paps paps-stage" data-paps-stage={phase} data-kind={mode} data-lead={lead||undefined} data-flash={running&&!lead&&view.since<450?'yes':undefined} data-faster={faster||undefined}>
  <div className="paps-bar"><p><span aria-hidden="true">{name.icon}</span> {name.label} 연습용 신호{mode==='shuttle'&&distance?` · ${distance}m`:''}</p><div>{voice}{canFull&&<button type="button" onClick={toggleFull} aria-label={full?'전체 화면 끝내기':'전체 화면'}><span aria-hidden="true">⛶</span> <span className="paps-full">{full?'전체 화면 끝내기':'전체 화면'}</span></button>}</div></div>
  {quiet}
  {notice&&<p className="paps-note" role="status" data-paps-notice>{notice}</p>}
  <div className="paps-face"><p className="paps-top">{mode==='shuttle'?<><b data-paps-level>{level.level}단계</b> <span>{setup.top}단계까지</span></>:mode==='curl'?<span>{goal}번까지</span>:<>{phase!=='done'&&<b data-paps-steps>{stopped?`${now}번까지`:`${number}번째`} </b>}<span>{STEP_COUNT}번까지</span></>}</p>
  <p className="paps-big" role="timer" aria-live="off" data-paps-big>{big}{phase!=='done'&&!lead&&mode!=='step'&&<span>{unit}</span>}</p>
  <p className="paps-status" data-paps-status>{status}</p>
  {mode==='shuttle'&&<p className="paps-result" data-paps-result>{shuttleResultText(now,stopped||phase==='done')}</p>}
  {/* 화면 읽기에는 회마다 바뀌는 방향 말고 시작·빨라짐·멈춤·끝만 알린다. */}
  <p className="sports-sr" role="status">{running&&!lead&&!faster?'':status}</p>
  </div>
  {phase==='run'&&mode==='shuttle'&&<div className="paps-track" aria-hidden="true"><span data-on={out?undefined:'yes'}>출발선</span><i style={{'--paps-x':String(lead?(out?0:1):out?view!.progress:1-(view?.progress??0))} as React.CSSProperties} data-back={out?undefined:'yes'}><b>🏃</b></i><span data-on={out||undefined}>건너편</span></div>}
  {phase==='run'&&mode==='step'&&setup.four&&<ol className="paps-beats" aria-hidden="true">{STEP_BEATS.map((b,i)=><li key={b} data-on={!lead&&view?.beat===i||undefined}>{b}</li>)}</ol>}
  {phase==='run'&&mode!=='shuttle'&&<div className="paps-meter" aria-hidden="true"><span style={{transform:`scaleX(${lead?0:view?.progress??0})`}}/></div>}
  <div className="paps-actions">
   {phase==='run'?<><button ref={mainRef} type="button" className="primary tools-go" onClick={onPause} data-paps-pause>⏸ 일시정지</button><button type="button" className="tools-go" onClick={onStop} data-paps-stop>⏹ 그만하기</button></>
    :phase==='paused'?<><button ref={mainRef} type="button" className="primary tools-go" onClick={onResume} data-paps-resume>▶ {number}{unit}째부터 이어서</button><button type="button" className="tools-go" onClick={onReset} data-paps-reset>처음으로</button></>
    :stopped?<><button ref={mainRef} type="button" className="tools-go" onClick={onResume} data-paps-undo>↩ 되돌리기 · {number}{unit}째부터</button><button type="button" className="primary tools-go" onClick={onReset} data-paps-reset>처음으로</button></>
    :<button ref={mainRef} type="button" className="primary tools-go" onClick={onReset} data-paps-reset>처음으로</button>}
  </div>
  {phase!=='run'&&<p className="paps-flow">정리 <GameLink id={PAPS_COOLDOWN}/></p>}
  <p className="sports-muted">{PAPS_NOTES.stop} {PAPS_NOTES.practice}</p>
 </div>;
}

/** 측정 순서 카드: 다섯 자리와 재는 법, 모둠 돌리기, 기록지, 평소에 할 활동. */
function Order({open,rotate}:{open:(mode:PapsMode)=>void;rotate:()=>void}){
 const card=(s:PapsStation,n?:number)=><li key={s.id} data-paps-station={s.id}><span className="paps-num" aria-hidden="true">{n??'또는'}</span><div><strong><span aria-hidden="true">{s.icon}</span> {s.name}</strong> <em>{s.factor}</em><p>{s.how}</p></div>{s.signal&&<button type="button" onClick={()=>open(s.signal!)}>신호 열기</button>}</li>;
 return <>
  <h2>측정 순서</h2>
  <p>우리 학교에서 재는 종목만 골라 써요. 힘이 많이 드는 왕복오래달리기는 맨 끝에 두면 좋아요.</p>
  <ol className="paps-stations">{PAPS_STATIONS.map((s,i)=>card(s,i+1))}{card(PAPS_STEP)}</ol>
  <div className="paps-links"><button type="button" onClick={rotate} data-paps-rotate>🔄 모둠 돌리기(역할 교대)</button><Link to="/print?set=paps-record" data-paps-print>🖨 종이 기록지 인쇄</Link></div>
  <p className="sports-muted">재는 법은 올해 학교 안내를 먼저 따라요. 적은 종이는 선생님이 챙겨요.</p>
  <h3>평소에 이렇게 길러요</h3>
  <dl className="paps-training">{PAPS_TRAINING.map(t=><div key={t.factor}><dt>{t.factor}</dt><dd>{t.games.map(id=><GameLink key={id} id={id}/>)}</dd></div>)}</dl>
 </>;
}
