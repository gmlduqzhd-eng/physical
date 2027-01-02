import {KeepTogether} from '../../KeepTogether';
import {LayoutDiagram} from '../../LayoutDiagram';
import {StartRules} from '../../StartRules';
import {ActivityCueControls} from '../common/ActivityCueControls';
import {StartLabel} from '../../StartLabel';
import {useActivityPause} from '../../../../application/ActivityPauseContext';
import {ActivityProgress} from '../common/ActivityProgress';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {ExpeditionSpec} from '../../../../domain/expeditionGames';
import {SOLO_ROLE,createExpeditionRound,expeditionRuleCard,checkExpeditionAnswer,expeditionScore,expeditionBingo,validateExpeditionRecord,type ExpeditionRecord,type ExpeditionRound} from '../../../../domain/expeditionRules';
import {isRevampedExpedition,expeditionRehearsal} from '../../../../domain/expeditionRevamps';
import type {GameResultDetails} from '../../../../domain/gameResultDetails';
import {useVoiceCoach} from '../../../../application/useVoiceCoach';
import {useBgmHold} from '../../../../application/useTvVoice';
import {VOICE_LINES} from '../../../../application/voiceLines';
import {sfxBeat,sfxChange,sfxCountdown,sfxGo,sfxStop} from '../../../../application/soundEffects';
import {PRACTICE_DONE_LINE,PREVIEW_LINE,expeditionSay} from '../../../../domain/expeditionSpeech';
import {clearPlayResume,loadPlay,savePlayResume} from '../../../../application/playResume';
import {buildExpedition,draftExpedition,parseExpeditionResume,type ExpeditionDraft} from '../../../../application/playResumeExpedition';
import {canSpeak,useStepFocus} from '../../../../application/useStepFocus';
import {PlayResumeCard} from '../../PlayResumeCard';
import {ExpeditionDemo} from './ExpeditionDemo';
import {ActivityMoveFigure} from '../../MoveFigure';
import './ExpeditionActivity.css';
import '../common/GameWordCue.css';
import {stickyTopBottom} from '../../../stickyTop';

interface Props { game:ExpeditionSpec;groupId:string;solo:boolean;enqueueAction:(action:{payload:{id:string;amount:number;details:GameResultDetails}})=>void; }
type Phase='ready'|'tutorial'|'countdown'|'preview'|'active'|'record';
const fourPlayers=new Set(['T01','T02','T07','T21','T22','T24','T33','T35','T36','T38','T40','T42','T44']);
/** 안내를 읽는 동안 시작을 미루는 가장 긴 시간. */
const HOLD_MAX_MS=8000;
const expeditionMinimumPlayers=(game:ExpeditionSpec)=>game.spec[0]==='T'?(fourPlayers.has(game.spec)?4:2):game.players;

export function ExpeditionActivity({game,groupId,solo,enqueueAction}:Props){
  const classroomPaused=useActivityPause();
  const [pace,setPace]=useState(1),[compact,setCompact]=useState(false);
  const revamped=isRevampedExpedition(game.id);
  const [resumeAvailable,setResumeAvailable]=useState(false),[resetRequested,setResetRequested]=useState(false);
  const [gentle,setGentle]=useState(false),[alternative,setAlternative]=useState(false),[practicing,setPracticing]=useState(false);
  const [practicePlan,setPracticePlan]=useState<ExpeditionRound>();
  const [detailOpen,setDetailOpen]=useState(false),[seed,setSeed]=useState(()=>Math.floor(Math.random()*1e9));
  const [phase,setPhase]=useState<Phase>('ready');
  const [classroomPlayers,setPlayers]=useState(game.players);
  const players=solo?game.players:classroomPlayers;
  // drafts: 라운드마다의 씨앗. 새로고침해도 같은 길·순서·문제로 이어 할 수 있게 함께 적어 둔다.
  const [plans,setPlans]=useState<ExpeditionRound[]>([]),[drafts,setDrafts]=useState<ExpeditionDraft[]>([]);
  // 새로고침 이어 하기: 이 탭에 확인한 라운드 기록이 남아 있으면 준비 화면에서 고를 수 있다.
  const [saved,setSaved]=useState(()=>loadPlay(game.id,s=>parseExpeditionResume(s,game,solo?{min:game.players,max:game.players}:{min:expeditionMinimumPlayers(game),max:game.spec[0]==='T'?4:game.players})));
  const [round,setRound]=useState(0),[step,setStep]=useState(0);
  // E6: draft the rounds once per start so the ready-screen demo shows the route that is really played.
  // A memory round keeps its own demo so the secret order is not revealed in advance.
  const drafted=useMemo(()=>Array.from({length:game.rounds},(_,i)=>draftExpedition(game,i,players,seed)),[game,players,seed]);
  const demo=useMemo(()=>{const real=drafted[Math.min(round,drafted.length-1)];return real.secret?createExpeditionRound(game,round,players):real;},[drafted,round,game,players]);
  const [seconds,setSeconds]=useState(0),[beat,setBeat]=useState(0),[paused,setPaused]=useState(false),[sound,setSound]=useState(true);
  const [records,setRecords]=useState<ExpeditionRecord[]>([]);
  const [participants,setParticipants]=useState<number[]>([]),[checks,setChecks]=useState<string[]>([]),[counts,setCounts]=useState<string[]>([]),[answer,setAnswer]=useState<string[]>([]);
  const [source,setSource]=useState<'self-report'|'peer-report'>('self-report');
  const [revealed,setRevealed]=useState(false),[error,setError]=useState(''),[arrivals,setArrivals]=useState<(number|null)[]>([]);
  const rules=useMemo(()=>expeditionRuleCard(game.desc),[game.desc]);
  const saving=useRef(false);
  const remaining=useRef(0),elapsed=useRef(0),last=useRef(0),completed=useRef(false);
  const {speak,stop,enabled,busy}=useVoiceCoach();
  // 말은 아래에서 스스로 멈춘다. 여기서는 놀이 음악만 멈춘다(멈춘 채 '쉬어요'로 마쳐도 마무리 말은 나와야 한다).
  useBgmHold(phase==='countdown'||(paused&&(phase==='active'||phase==='preview')));
  // 소리를 낸 순간(연습·라운드·단계)과 마지막으로 읽은 말: 멈췄다가 이어 하면 호루라기 없이 할 일만 다시 읽고, 같은 말은 되풀이하지 않는다.
  const moment=useRef(''),line=useRef(''),silent=useRef(false);
  // 안내를 다 읽을 때까지 시계를 붙잡아 두는 끝 시각(0이면 붙잡지 않음), 마지막으로 소리 낸 박자와 초읽기.
  const hold=useRef(0),beatAt=useRef(-1),knocked=useRef(0);
  const sectionRef=useRef<HTMLElement>(null);
  // 하는 중에는 지금 할 지시가 화면 맨 위에 오게 하고, 그 밖의 단계는 처음부터 읽게 맨 위로 올린다.
  useEffect(()=>{
    const now=['active','countdown','preview'].includes(phase)?sectionRef.current?.querySelector('.expedition-now'):null;
    if(now&&typeof now.scrollIntoView==='function'){now.scrollIntoView({block:'start'});window.scrollBy(0,-(stickyTopBottom()+8));}else window.scrollTo(0,0);
  },[phase,round]);
  const plan=(practicing?practicePlan:plans[round])!,current=plan?.steps[step];
  // 진행 중(멈추지 않았을 때)에는 신호와 시간만 남긴다. 역할·방법 바꾸기·쉬기/지켜보기 기록은 '일시정지'를 누르면 보인다.
  const focusPlay=['active','countdown','preview'].includes(phase)&&!paused;
  const resetRecord=useCallback((next:ExpeditionRound,count:number)=>{setParticipants([]);setChecks([]);setCounts(next.targets.map(()=>''));setAnswer(next.allocation?next.allocation.labels.map(()=>''):[]);setArrivals(Array(count).fill(null));setRevealed(false);setError('');setDetailOpen(false);},[]);
  const beginRound=useCallback((index:number,all:ExpeditionRound[],count=players)=>{
    elapsed.current=0;hold.current=0;beatAt.current=-1;knocked.current=0;moment.current='';remaining.current=all[index].secret?Math.max(5,all[index].secret!.length*2):3;setSeconds(remaining.current);setRound(index);setStep(0);setBeat(0);setPaused(false);resetRecord(all[index],count);setPhase(all[index].secret?'preview':'countdown');
  },[resetRecord,players]);
  const buildFrom=(from:number)=>{
    const next=Array.from({length:game.rounds},(_,i)=>i<from?drafts[i]:{seed,gentle:revamped&&gentle,pace}),all=next.map((d,i)=>i<from?plans[i]:buildExpedition(game,i,players,d));
    setSeed(n=>n+1);setDrafts(next);setPlans(all);return all;
  };
  const start=()=>{setSaved(null);setResumeAvailable(false);setResetRequested(false);completed.current=false;const all=buildFrom(0);setRecords([]);if(revamped&&gentle){setPracticePlan(expeditionRehearsal(all[0]));setPracticing(true);setPhase('tutorial');}else{setPracticing(false);beginRound(0,all);}};
  const stopActivity=()=>{if(phase!=='active'||paused)return;elapsed.current+=Math.max(0,performance.now()-last.current);last.current=performance.now();stop();setPhase('record');};

  useEffect(()=>{
    if(!['countdown','preview','active'].includes(phase)||paused||classroomPaused||!plan)return;
    last.current=performance.now();
    const timer=setInterval(()=>{
      const now=performance.now(),delta=Math.max(0,now-last.current);last.current=now;
      // 박자 놀이·시간 재기는 할 일을 다 들은 뒤에 시작한다. 말이 안 끝나는 기기에서도 HOLD_MAX_MS를 넘기지 않는다.
      if(hold.current){if(now<hold.current&&busy())return;hold.current=0;}
      remaining.current=Math.max(0,Math.round((remaining.current-delta/1000)*1000)/1000);
      const left=Math.ceil(remaining.current);setSeconds(left);
      if(phase!=='active'&&left>0&&left<=3&&knocked.current!==left){knocked.current=left;if(sound)sfxCountdown();}
      if(phase==='active'){
        elapsed.current+=delta;
        const duration=current.seconds,count=Math.floor((duration-remaining.current)/(duration/((current.bars??1)*8)));
        setBeat(count%8);
        // 첫 박자는 시작 호루라기가 대신한다(한 순간에 소리 하나).
        if(current.beats&&remaining.current>0&&beatAt.current!==count){beatAt.current=count;if(sound&&(step>0||count>0))sfxBeat(count%8===0);}
      }
      if(remaining.current>0)return;
      if(phase==='preview'||phase==='countdown'){
        remaining.current=plan.steps[0].seconds;setStep(0);setSeconds(Math.ceil(remaining.current));beatAt.current=-1;setPhase('active');
      }else if(step+1<plan.steps.length){
        remaining.current=plan.steps[step+1].seconds;setSeconds(Math.ceil(remaining.current));setStep(step+1);setBeat(0);beatAt.current=-1;
      }else{stop();setPhase('record');}
    },phase==='active'&&current?.beats?40:100);// 박자 소리가 들쭉날쭉하지 않게
    return()=>clearInterval(timer);
  },[phase,paused,plan,current,step,game.bpm,stop,revamped,gentle,classroomPaused,busy,sound]);
  useEffect(()=>{
    const onVisibility=()=>{if(document.hidden&&phase!=='ready'&&phase!=='record'){setPaused(true);stop();}};
    document.addEventListener('visibilitychange',onVisibility);return()=>document.removeEventListener('visibilitychange',onVisibility);
  },[phase,stop]);
  // 한 순간에 소리 하나: 시작 호루라기 → 할 일 한 줄, 단계가 바뀌면 새 할 일만(말이 꺼져 있으면 손뼉), 끝 호루라기 → 마무리 한마디.
  useEffect(()=>{
    if(paused||classroomPaused||!sound){silent.current=true;if(paused||classroomPaused)return;}
    const key=`${practicing}|${round}|${phase}|${step}`,again=moment.current===key,back=silent.current&&sound;moment.current=key;
    if(!sound||!plan)return;
    silent.current=false;
    if(again&&!back)return;
    // 박자에 맞추거나 시간을 재는 활동은 시작한 뒤에 말이 겹치지 않게 준비 신호 앞에서 미리 읽는다.
    const early=!!plan.steps[0].beats||!!plan.timing,holding=()=>{hold.current=performance.now()+HOLD_MAX_MS;};
    if(phase==='countdown'||phase==='preview'){
      // 멈춤에 끊긴 안내는 이어 할 때 처음부터 다시 읽는다(hold가 남아 있으면 다 듣지 못한 것이다).
      if(again){
        if(phase==='preview')speak(PREVIEW_LINE,true);
        else if(hold.current&&speak(early?expeditionSay(game.spec,plan.steps[0],alternative):VOICE_LINES.practice,true,early?undefined:{tone:'calm'}))holding();
        return;
      }
      const practice=practicing&&speak(VOICE_LINES.practice,true,{tone:'calm'});
      if(phase==='preview')speak(PREVIEW_LINE,!practice);
      else if((early&&speak(expeditionSay(game.spec,plan.steps[0],alternative),!practice))||practice)holding();
    }else if(phase==='active'&&current){
      const say=expeditionSay(game.spec,current,alternative),first=step===0;
      if(first&&!again)sfxGo();
      if(current.beats||plan.timing){if(!first&&!again){if(speak(say,true))holding();else{sfxChange();beatAt.current=0;}}}// 손뼉이 새 단계의 첫 박자를 대신한다
      else if((first||again||say!==line.current)&&speak(say,true)){/* 읽었으면 다른 소리는 내지 않는다 */}
      else if(!first&&!again)sfxChange();
      line.current=say;
    }else if(phase==='record'&&!again){sfxStop();speak(practicing?PRACTICE_DONE_LINE:VOICE_LINES.done,true);}
  },[phase,current,step,plan,round,practicing,paused,sound,speak,alternative,game.spec,classroomPaused]);
  useEffect(()=>()=>stop(),[stop]);
  // 확인한 라운드가 생기면 적어 두고, 새로 시작했으면 지운다. 끝까지 기록하면 save가 지운다.
  useEffect(()=>{
    if(completed.current||(!records.length&&phase!=='ready'))clearPlayResume(game.id);
    else if(records.length)savePlayResume(game.id,records.length,{drafts,records,players,alternative,gentle,pace,compact,sound,source});
  },[game.id,phase,records,drafts,players,alternative,gentle,pace,compact,sound,source]);
  const resumeSaved=()=>{
    if(!saved)return;
    completed.current=false;setPlayers(saved.players);setAlternative(saved.alternative);setGentle(saved.gentle);setPace(saved.pace);setCompact(saved.compact);setSound(saved.sound);setSource(saved.source);
    setDrafts(saved.drafts);setPlans(saved.plans);setRecords(saved.records);setPracticing(false);setSaved(null);beginRound(saved.records.length,saved.plans,saved.players);
  };
  const running=['active','countdown','preview'].includes(phase),title=useRef<HTMLHeadingElement>(null);
  useStepFocus(title,`${running?'run':phase}|${round}|${practicing}|${!!saved}`);
  // 낭독기에는 신호가 바뀔 때 한 번만 알린다(남은 시간·박자는 넣지 않는다). 앱 음성이 읽는 신호는 겹쳐 알리지 않는다.
  const speaking=sound&&enabled&&canSpeak(),revealNow=phase==='active'&&!!current?.reveal&&current.seconds-seconds>=current.reveal.after;
  const how=alternative?`쉬운 동작: ${game.alternative}`:current?.hint??current?.instruction,lead=plan?.wordCue?`이번 규칙은 ${plan.wordCue.rule}. ${plan.wordCue.text}`:current?.title;
  const announce=paused||!plan?'':phase==='preview'?`이 순서를 기억해요. ${plan.secret?.join(', ')}`:phase!=='active'||!current?'':revealNow?current.reveal!.text:speaking?'':how?.startsWith(lead??'')?how:`${lead}. ${how}`;

  const toggleNumber=(n:number)=>setParticipants(previous=>previous.includes(n)?previous.filter(x=>x!==n):[...previous,n]);
  const save=(allConfirmed:boolean|'rest'|'observe'|'partial'=false)=>{
    const quiet=allConfirmed==='rest'||allConfirmed==='observe',full=allConfirmed===true;
    if(completed.current||saving.current||!plan||practicing)return;
    if(!quiet&&allConfirmed!=='partial'&&plan.secret&&!revealed){setError('기억해서 수행한 순서를 먼저 기록하고 정답을 확인해 주세요.');return;}
    const record:ExpeditionRecord={round:round+1,kind:plan.kind,source,participants:quiet?[]:full?Array.from({length:players},(_,i)=>i+1):[...participants].sort((a,b)=>a-b),counts:quiet?plan.targets.map(()=>0):full?plan.targets.map(t=>t.goal):counts.map(v=>v.trim()===''?NaN:Number(v)),checks:quiet?[]:full?[...plan.checks]:checks,answer:quiet?[]:[...answer],correct:!quiet&&checkExpeditionAnswer(game,plan,answer,players),outcome:quiet?allConfirmed as 'rest'|'observe':allConfirmed==='partial'?'partial':(full||participants.length===players&&plan.checks.every(c=>checks.includes(c)))&&(!plan.question||checkExpeditionAnswer(game,plan,answer,players))?'complete':'partial',alternative,gentle,elapsedMs:Math.round(elapsed.current),...(plan.timing==='arrival'?{arrivals:arrivals.map(t=>t??-1)}:{})};
    const problem=validateExpeditionRecord(plan,record,players);if(problem){setDetailOpen(true);setError(allConfirmed==='partial'?`아래 세부 기록을 먼저 입력해 주세요. ${problem}`:problem);return;}
    if(!quiet&&plan.timing==='arrival'&&arrivals.some(t=>t===null)){setError('도착하지 않은 번호가 있어요. 다음 라운드에서 다시 시도할 수 있도록 미도착을 직접 확인해 주세요.');return;}
    saving.current=true;const next=[...records.filter(r=>r.round!==record.round),record];setRecords(next);setError('');queueMicrotask(()=>{saving.current=false;});
    if(round+1<plans.length){beginRound(round+1,plans);return;}
    completed.current=true;stop();clearPlayResume(game.id);
    const time=Math.round(next.reduce((sum,r)=>sum+r.elapsedMs,0)/1000);
    const times=next.map(r=>Math.round(r.elapsedMs/100)/10);
    enqueueAction({payload:{id:groupId,amount:expeditionScore(next,plans),details:{completion:next.every(r=>r.outcome==='complete')?'complete':'partial',participation:next.some(r=>r.outcome==='complete'||r.outcome==='partial')?'performed':next.some(r=>r.outcome==='observe')?'observed':'rested',totalTime:time,metrics:{'기록 방식':source==='peer-report'?'짝과 함께 확인해 직접 입력':'스스로 확인해 직접 입력','참여 방식':solo?'혼자 진행을 체험한 기록 · 실제 모둠 참여 미확인':`설정 인원 ${players}명 · 실제 참여 번호는 라운드별 기록 확인`,'라운드':`${next.length}/${plans.length} 기록 · ${next.filter(r=>r.outcome==='rest').length}회 휴식 · ${next.filter(r=>r.outcome==='observe').length}회 관찰`,'라운드별 선택':next.map(r=>`${r.round}차 ${r.alternative?'대체 동작':'기본 동작'} · ${r.gentle?'여유 안내':'기본 안내'}`).join(' / '),...(revamped?{'진행 선택':`${gentle?'여유 있게':'기본 속도'} · ${alternative?'대체 동작':'기본 동작'} · 사전 안내 확인 (연습 선택)`}:{}),...(plan.bingoCells?{'직접 확인한 빙고':`${expeditionBingo(next,plans).lines}줄`}:{}),'점수 기준':'직접 입력한 성공과 화면 문제 비교 · 실제 신체 활동량 미측정',...(game.spec==='S30'?{'왕복 기록':times.map((t,i)=>`${i+1}차 ${t}초`).join(' / '),'기록 간 차이':`${Math.round((Math.max(...times)-Math.min(...times))*10)/10}초 · 속도나 거리 미측정`}:{})},activity:{gameId:game.id,specId:game.spec,soloPreview:solo,rounds:next}}}});
  };
  const addAnswer=(value:string)=>{
    if(revealed)return;
    const count=plan.kind==='unique'?players:plan.kind==='choice'?1:plan.question!.answer.length;
    if(answer.length>=count)return;
    if(plan.kind==='unique'&&answer.includes(value)){setError('이번 라운드에서 이미 사용한 받기 표식이에요. 다른 표식을 골라 주세요.');return;}
    setError('');setAnswer([...answer,value]);
  };
  const arrival=(index:number)=>{
    if(paused||arrivals[index]!==null)return;
    const next=[...arrivals];next[index]=Math.round(elapsed.current+Math.max(0,performance.now()-last.current));setArrivals(next);
    if(next.every(t=>t!==null))stopActivity();
  };

  return <section ref={sectionRef} className="expedition-activity" aria-label={game.name} data-expedition={game.spec} data-phase={phase} data-revamped={revamped} data-practice={practicing}>
    <p className="sr-only" role="status">{announce}</p>
    <div className="expedition-heading"><h1 ref={phase==='record'||phase==='tutorial'?undefined:title} tabIndex={-1} data-play-title aria-label={running?`${game.name} · ${practicing?'점수 없는 연습':`${round+1}라운드`}`:undefined}>🧭&nbsp;<KeepTogether>{game.name}</KeepTogether></h1><small>{phase==='ready'?'준비':`${round+1}/${game.rounds} 라운드`}</small></div>
    {phase==='record'&&<ActivityProgress steps={plans.map(p=>p.title)} current={round} results={records.map((r,i)=>r.outcome==='rest'?'rest':r.outcome==='observe'?'observe':r.outcome==='partial'?'partial':r.correct&&r.counts.every((n,j)=>n>=(plans[i]?.targets[j]?.goal??0))&&plans[i]?.checks.every(c=>r.checks.includes(c))?'complete':'partial')}/>}
    {phase==='ready'?<>
      {saved&&!resumeAvailable&&<PlayResumeCard label={`${saved.records.length+1}번째 라운드`} note={`라운드 ${saved.records.length}개는 기록했어요`} onResume={resumeSaved} onRestart={()=>{clearPlayResume(game.id);setSaved(null);}}/>}
      <StartRules className="expedition-rules" rules={[rules.what,`성공: ${rules.success}`,'라운드가 끝나면 한 일을 기록해요.']}/>
      {resumeAvailable?<section className="activity-brief"><p>{records.length}개 기록을 그대로 두고, 지금 라운드부터 참여 방법을 바꿀 수 있어요.</p><button className="expedition-primary" onClick={()=>{const updated=buildFrom(round);setResumeAvailable(false);beginRound(round,updated);}}>기록 유지 · 지금 라운드 이어 하기</button><label><input type="checkbox" checked={resetRequested} onChange={e=>setResetRequested(e.target.checked)}/>기록을 지우고 처음부터 새 원정을 시작할게요.</label><button disabled={!resetRequested} onClick={start}>기존 진행 지우고 새 원정</button></section>:<button className={saved?'play-resume-start':'expedition-primary'} onClick={start}><StartLabel sub="원정"/></button>}
      <p className="expedition-note expedition-gear"><strong>준비물</strong> <KeepTogether>{game.equipment.join(' · ')}</KeepTogether></p>
      {!compact&&<ExpeditionDemo steps={demo.steps.map(s=>s.title)} roles={demo.roles}/>}
      {!solo&&<label>참여 인원<select disabled={resumeAvailable} aria-label="참여 인원" value={players} onChange={e=>setPlayers(Number(e.target.value))}>{Array.from({length:(game.spec[0]==='T'?4:game.players)-expeditionMinimumPlayers(game)+1},(_,i)=>i+expeditionMinimumPlayers(game)).map(n=><option key={n} value={n}>{n}명</option>)}</select></label>}
      {solo&&players>1&&<p className="expedition-note">혼자 해보기에서는 여러 역할의 진행을 미리 겪어 봐요. 번호 확인은 실제로 모둠 친구가 참여했다는 자동 확인이 아니에요.</p>}
      {revamped&&<fieldset><legend>우리에게 맞는 방법</legend><button aria-pressed={gentle} onClick={()=>setGentle(!gentle)}>여유 있게 · 먼저 연습 {gentle?'켜짐':'꺼짐'}</button><button aria-pressed={alternative} onClick={()=>setAlternative(!alternative)}>쉬운 동작 {alternative?'켜짐':'꺼짐'}</button><p>{alternative?game.alternative:gentle?'신호를 천천히 주고, 시작 전에 8초 연습을 해요.':'원래 규칙과 역할로 바로 시작해요.'}</p></fieldset>}
      <details><summary>준비물·안전·쉬운 동작</summary><p>{game.equipment.join(' · ')} · {game.space}</p><p>{game.safety}</p><p>{game.alternative}</p><p>기기는 통로 밖에 세워 두고 몸으로 놀이해요. 라운드가 끝나면 한 일을 직접 기록해요.</p></details>
      <details className="activity-brief"><summary>공간 배치 그림</summary><div className="activity-role-cards">{game.equipment.map((tool,i)=><p key={i}><strong>준비 {i+1}</strong>{tool}</p>)}</div><p>활동 장소: {game.space}</p><LayoutDiagram activity={game.id}/><p>선생님이 출발·활동·돌아올 자리를 정해요. 기기는 다니는 길 밖에 둬요.</p></details>
      <ActivityCueControls pace={pace} compact={compact} onPace={setPace} onCompact={setCompact} paceDisabled={false}/>
    </>:phase==='tutorial'?<div className="expedition-signal">
      <h2 ref={title} tabIndex={-1} data-play-title>먼저 8초만 연습해요</h2><ol><li>기기를 세워 두고 준비물을 놓아요.</li><li>{plans[0].steps[0].instruction}</li><li>신호가 끝나면 돌아와 직접 기록해요. 실수해도 다시 참여해요.</li></ol>
      <p>이번 목표: {plans[0].targets.map(t=>`${t.label} ${t.goal}`).join(' · ')||'표시된 시간과 역할을 비교하기'}</p><p>{game.safety}</p>
      <button className="expedition-primary" onClick={()=>beginRound(0,[practicePlan!])}>점수 없는 연습 시작</button><button onClick={()=>{setPracticing(false);beginRound(0,plans);}}>연습 없이 첫 라운드로</button>
    </div>:<>
      {phase==='preview'&&<div className="expedition-signal expedition-now"><h3 className="expedition-now-label">이 순서를 기억해요 · {seconds}초 뒤 가려져요</h3><ol className="expedition-pattern">{plan.secret!.map((item,i)=><li key={i}>{i+1}. {item}</li>)}</ol><p>기기는 두고 실제 표식으로 걸어가요.</p></div>}
      {phase==='countdown'&&<div className="expedition-signal expedition-now"><h3><KeepTogether>{plan.steps[0]?.title??plan.title}</KeepTogether></h3><p>주변을 보고 준비해요</p><strong className="expedition-timer">{seconds}</strong></div>}
      {phase==='active'&&<>
        {plan.wordCue&&<div className="expedition-signal expedition-now expedition-word"><p className="expedition-word-rule">이번 규칙: <b>{plan.wordCue.rule}</b></p><strong className="game-word-cue" data-game-color="expedition-word" style={{color:plan.wordCue.color}}>{plan.wordCue.text}</strong></div>}
        <div className="expedition-signal expedition-now">
          {!paused&&!plan.wordCue&&!alternative&&<ActivityMoveFigure text={current.beats?current.beats[beat]:current.title} size={compact?84:110} className="expedition-move-figure"/>}
          {current.beats?<strong className="expedition-beat expedition-big">{current.beats[beat]}{alternative&&' (쉬운 동작: 양팔 번갈아)'}</strong>:plan.wordCue?null:<h3 className="expedition-big"><KeepTogether>{current.title}</KeepTogether></h3>}
          {revealNow&&<strong className="expedition-big expedition-reveal">{current.reveal!.text}</strong>}
          <p>{current.hint??current.instruction}</p>{alternative&&<small>쉬운 동작: {game.alternative}</small>}
          {current.beats&&<div className="expedition-beats" aria-hidden="true">{Array.from({length:8},(_,i)=><span key={i} className={i===beat?'selected':''}>{i+1}</span>)}</div>}
          {plan.roles.some(role=>!role.endsWith(SOLO_ROLE))&&<ul className="expedition-now-roles" aria-label="지금 맡은 역할">{plan.roles.map(role=><li key={role}>{role}</li>)}</ul>}
          <p className="expedition-now-meta"><span>{step+1}/{plan.steps.length}</span>{plan.timing==='estimate'?<span>시간은 가려져 있어요. 느낌으로 해 봐요.</span>:<span className="expedition-timer">{plan.timing?Math.floor(elapsed.current/1000):seconds}<small>초</small></span>}</p>
        </div>
        {plan.timing==='arrival'?<div className="expedition-participants">{arrivals.map((t,i)=><button key={i} disabled={paused||t!==null} onClick={()=>arrival(i)}>관찰자: {i+1}번 {t===null?'도착 확인':`${Math.round(t/100)/10}초 도착`}</button>)}</div>:plan.timing&&<button className="expedition-primary expedition-arrive" disabled={paused} onClick={stopActivity}>{plan.timing==='estimate'?'지금 끝내기':'도착!'}</button>}
        {plan.board&&<div className="expedition-board" role="img" aria-label="실제 바닥 코스를 위한 안내 지도">{Array.from({length:16},(_,i)=><span key={i} data-blocked={plan.board!.blocked.includes(i)}>{i===plan.board!.start?'출발':i===plan.board!.destination?'도착':plan.board!.blocked.includes(i)?'금지 ×':`${Math.floor(i/4)+1}-${i%4+1}`}</span>)}</div>}
        {plan.bingoCells&&<div><p>직접 확인한 빙고: {expeditionBingo(records,plans).lines}줄</p><div className="expedition-bingo">{Array.from({length:9},(_,i)=><span key={i} data-active={plan.bingoCells!.includes(i)}>{i+1} {expeditionBingo(records,plans).cells.includes(i)?'✓':''}</span>)}</div></div>}
      </>}
      {phase!=='active'&&phase!=='countdown'&&phase!=='preview'&&<div className="expedition-round-title"><h2>{plan.title}</h2></div>}
      {!focusPlay&&<details className="expedition-roles"><summary>이번 라운드 역할 · {plan.roles.length}명</summary><ul>{plan.roles.map(role=><li key={role}>{role}</li>)}</ul><p>번호는 이 게임에서 역할을 나누려고 붙인 번호예요. {source==='peer-report'?'짝과 함께 확인해 기록해요.':'직접 확인해 기록해요.'} 센서나 카메라는 쓰지 않아요.</p></details>}
      {records.length>0&&phase!=='active'&&<p className="activity-brief">앞 라운드에서 확인한 횟수: {records.at(-1)!.counts.join(' · ')||'화면 문제·역할 확인'} · 어려우면 쉬운 동작을 골라도 돼요.</p>}
      {phase!=='record'&&<div className="expedition-controls"><button aria-pressed={paused} onClick={()=>{setPaused(!paused);stop();}}>{paused?'계속하기':'일시정지'}</button><button aria-pressed={!sound} onClick={()=>{setSound(!sound);stop();}}>{sound?'소리 끄기':'소리 켜기'}</button>{!focusPlay&&<button onClick={()=>{stop();setPaused(false);setResumeAvailable(!practicing);setPhase('ready');}}>하는 방법 바꾸기</button>}</div>}
      {focusPlay&&!practicing&&<p className="expedition-pause-hint">쉬기·지켜보기 기록과 방법 바꾸기는 ‘일시정지’를 누르면 나와요.</p>}
      {paused&&<p role="status" className="expedition-note">잠시 멈췄어요. 주변을 확인한 뒤 계속하기를 눌러 주세요.</p>}
      {phase==='record'&&practicing&&<div className="expedition-record"><h3 ref={title} tabIndex={-1} data-play-title>연습을 마쳤어요</h3><p>내 공간과 도구가 준비됐나요? 어려우면 준비 화면에서 대체 동작을 골라도 돼요. 연습은 기록과 점수에 넣지 않아요.</p><button onClick={()=>{setPracticing(false);setPhase('ready');}}>준비 다시 하기</button><button className="expedition-primary" onClick={()=>{setPracticing(false);beginRound(0,plans);}}>첫 작전 시작</button></div>}
      {phase==='record'&&!practicing&&<div className="expedition-record">
        <h3 ref={title} tabIndex={-1} data-play-title>라운드가 끝났어요. 한 일을 확인해요.</h3><p>시간이 끝난 것과 동작을 해낸 것은 달라요. 실제로 본 것만 기록해요. 못 한 부분은 다음 라운드에서 다시 해요.</p>
        {plan.secret&&revealed&&<div className="expedition-note"><strong>공개한 정답: {plan.secret.join(' → ')}</strong><p>{checkExpeditionAnswer(game,plan,answer,players)?'기록한 순서가 같아요.':'기록한 순서와 달라요. 다음 라운드에서 다시 시도해요.'}</p></div>}
        {plan.question&&<fieldset><legend>{plan.question.prompt}</legend><p aria-live="polite">기록: {answer.join(' → ')||'아직 입력하지 않았어요.'}</p><div className="expedition-choices">{plan.question.options.map(option=><button key={option} disabled={revealed||(plan.kind==='unique'&&answer.includes(option))} onClick={()=>addAnswer(option)}>{option}</button>)}</div><button disabled={revealed} onClick={()=>setAnswer([])}>기록 지우기</button></fieldset>}
        {plan.secret&&!revealed&&<button className="expedition-primary" disabled={answer.length!==plan.question!.answer.length} onClick={()=>setRevealed(true)}>정답 확인</button>}
        {plan.allocation&&<fieldset><legend>직접 확인한 섬별 인원</legend>{plan.allocation.labels.map((label,i)=><label key={label}>{label}<input aria-label={label+' 인원'} type="number" min={0} max={players} value={answer[i]||''} onChange={e=>setAnswer(previous=>previous.map((v,j)=>i===j?e.target.value:v))}/></label>)}</fieldset>}
        {plan.timing&&<p>앱에 기록한 시간: {Math.round(elapsed.current/100)/10}초{plan.timing==='estimate'&&` · 목표 ${plan.targetSeconds}초 · 차이 ${Math.round(Math.abs(elapsed.current/1000-plan.targetSeconds!)*10)/10}초`}. 실제 거리·속도·운동량은 측정하지 않았어요.</p>}
        {plan.timing==='arrival'&&arrivals.some(t=>t===null)&&<button onClick={()=>setArrivals(previous=>previous.map(t=>t===null?-1:t))}>미도착 번호를 확인하고 다음에 다시 시도</button>}
        {revamped&&<div className="expedition-note"><strong>직접 확인할 목표</strong><ul>{plan.targets.map(t=><li key={t.label}>{t.label}: {t.goal}회</li>)}{plan.checks.map(c=><li key={c}>{c}</li>)}</ul><p>{solo?'혼자 겪어 본 모든 역할과':'모두의 참여와'} 위 목표를 모두 확인했다면 한 번에 기록할 수 있어요. 일부만 성공했으면 세부 기록을 입력해요. 화면 문제 답과 도착 기록은 별도로 확인해요.</p><button className="expedition-primary" onClick={()=>save(true)}>모든 목표와 역할을 직접 확인했어요</button></div>}
        <details open={!revamped||detailOpen} onToggle={e=>setDetailOpen(e.currentTarget.open)}><summary>자세히 적기 · 조금만 해냈어도 적어요</summary>
        {plan.targets.map((target,i)=><label key={target.label}>{target.label} (0~{target.goal})<input aria-label={target.label} type="number" inputMode="numeric" min={0} max={target.goal} value={counts[i]||''} onChange={e=>setCounts(previous=>previous.map((v,j)=>i===j?e.target.value:v))}/></label>)}
        <fieldset><legend>{solo&&players>1?'체험에서 진행한 역할 번호':'실제로 참여한 번호'}</legend><div className="expedition-participants">{Array.from({length:players},(_,i)=>i+1).map(n=><button key={n} aria-pressed={participants.includes(n)} onClick={()=>toggleNumber(n)}>{n}번 {participants.includes(n)?'확인 ✓':'확인 전'}</button>)}</div></fieldset>
        {plan.checks.map(check=><label className="expedition-check" key={check}><input type="checkbox" checked={checks.includes(check)} onChange={e=>setChecks(previous=>e.target.checked?[...previous,check]:previous.filter(c=>c!==check))}/>{check}</label>)}
        <label>누가 확인했나요?<select aria-label="기록 확인 방식" value={source} onChange={e=>setSource(e.target.value as typeof source)}><option value="self-report">스스로 확인해 입력</option><option value="peer-report">짝과 함께 확인해 입력</option></select></label>
        <button className="expedition-primary" onClick={()=>save()}>{round+1<plans.length?'기록하고 다음 라운드':'기록하고 원정 마치기'}</button></details>
        <button onClick={()=>save('partial')}>입력한 만큼만 기록 · 일부 성공</button><p className="expedition-note">직접 확인해 입력한 기록이에요. 선생님 인증이나 자동 측정은 아니에요.</p>
        {error&&<p role="alert" className="expedition-error">{error}</p>}
        <button onClick={()=>beginRound(round,plans)}>이번 라운드 다시 하기</button>
      </div>}
    </>}{plan&&!practicing&&!focusPlay&&phase!=='ready'&&phase!=='tutorial'&&<div className="activity-brief"><button onClick={()=>save('rest')}>이번 판은 쉬어요 · 점수 없음</button><button onClick={()=>save('observe')}>이번 판은 지켜봐요 · 점수 없음</button><p>쉬거나 지켜본 판은 점수 없이 다음 판으로 넘어가요.</p></div>}
  </section>;
}
