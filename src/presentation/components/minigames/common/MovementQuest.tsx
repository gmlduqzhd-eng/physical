import {KeepTogether} from '../../KeepTogether';
import {LayoutDiagram} from '../../LayoutDiagram';
import {StartRules} from '../../StartRules';
import {layoutFor} from '../../../../domain/layoutDiagrams';
import {StartLabel} from '../../StartLabel';
import {ActivityCueControls} from './ActivityCueControls';
import {useActivityPause} from '../../../../application/ActivityPauseContext';
import {mergedMovementMeta,makeMergedMovementRound} from '../../../../domain/mergedMovementVariants';
import { useEffect, useRef, useState } from 'react';
import { makeQuestRound, questAccurate, questCue, questDuration, questResult, QUEST_META, safeRoute } from '../../../../domain/movementQuests';
import type { QuestId, QuestRecord, QuestSettings } from '../../../../domain/movementQuests';
import type { GameResultDetails } from '../../../../domain/gameResultDetails';
import { sfxBeat, sfxChange, sfxCountdown, sfxGo, sfxPop, sfxStop, unlockAudio } from '../../../../application/soundEffects';
import { useBgmHold, useTvVoice } from '../../../../application/useTvVoice';
import { setVoiceOn } from '../../../../application/voicePrefs';
import { VOICE_LINES } from '../../../../application/voiceLines';
import { PREVIEW_LINE } from '../../../../domain/expeditionSpeech';
import { CALM_QUESTS, questSay } from '../../../../domain/expeditionQuestSpeech';
import {clearPlayResume,loadPlay,savePlayResume} from '../../../../application/playResume';
import {parseQuestResume} from '../../../../application/playResumeQuest';
import {canSpeak,useStepFocus} from '../../../../application/useStepFocus';
import {PlayResumeCard} from '../../PlayResumeCard';
import './MovementQuest.css';
import {ActivityDemo} from './ActivityDemo';
import {ActivityMoveFigure} from '../../MoveFigure';
import {ActivityProgress} from './ActivityProgress';
import './GameWordCue.css';
import {memoryTile,questCueView,splitQuestCue} from '../../../../domain/questCueView';
import {questMapView,type QuestMapView} from '../../../../domain/questMap';

export interface MovementQuestProps {
  gameId: QuestId; variantId?:string; groupId?: string; solo?: boolean;
  enqueueAction?: (action: { id: string; type: string; payload: { id: string; amount: number; details: GameResultDetails }; timestamp: number }) => void;
  onExit?: () => void;
}
type Phase = 'intro' | 'plan' | 'preview' | 'countdown' | 'active' | 'record' | 'done';

/** 하는 중 바닥 지도: 지금 칸·막힌 칸(×)·지나온 칸을 색과 말로 함께 보여 준다. 읽기 도구에는 신호가 바뀔 때만 바뀌는 한 문장으로 알린다. */
function LiveMap({map}:{map:QuestMapView}){
  return <div className="mq-live-map" role="img" aria-label={map.label} data-rows={map.rows}><div className="mq-live-cells" aria-hidden="true">{map.cells.map(c=><div key={c.n} data-state={c.state}><b>{c.state==='blocked'?'×':c.n}</b><small>{c.word}</small></div>)}</div></div>;
}

export function MovementQuest({ gameId,variantId, groupId = 'standalone-player', solo = false, enqueueAction, onExit }: MovementQuestProps) {
  const classroomPaused=useActivityPause();
  const [pace,setPace]=useState(1),[compact,setCompact]=useState(false);
  const meta = (variantId&&mergedMovementMeta(variantId))||QUEST_META[gameId];
  const [settings, setSettings] = useState<QuestSettings>({ seated: false, gentle: true, practice: solo || !meta.team, players: Math.min(meta.startPlayers??Math.max(3,meta.minPlayers??0),meta.maxPlayers??4), seed: Math.floor(Math.random()*1000) });
  const [reflection,setReflection]=useState('');
  const [answer, setAnswer] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState(0);
  // 새로고침 이어 하기: 이 탭에 확인한 작전 기록이 남아 있으면 시작 화면에서 고를 수 있다.
  const resumeId=variantId??gameId;
  const [resume,setResume]=useState(()=>loadPlay(resumeId,s=>parseQuestResume(s,{solo,team:!!meta.team,minPlayers:meta.minPlayers,maxPlayers:meta.maxPlayers??4,build:(r,q,c)=>variantId?makeMergedMovementRound(variantId,r,q,c):makeQuestRound(gameId,r,q,c)})));
  // 첫 방법을 미리 골라 둔다. 판단 미션(정답을 고르는 미션)은 학생이 직접 고르게 비워 둔다.
  const defaultChoice=(r:number,s:QuestSettings=settings)=>{const p=variantId?makeMergedMovementRound(variantId,r,s):makeQuestRound(gameId,r,s);return p.decision?'':p.choices.find(c=>!c.path||safeRoute(c.path,p.blocked!))?.id??'';};
  const [choice, setChoice] = useState(()=>defaultChoice(0));
  const [activeMs, setActiveMs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(true);
  const [voice, setVoice] = useState(false);
  // 읽어 주기는 이 화면에서 켤 때만(처음에는 꺼짐). 목소리·빠르기·크기는 다른 놀이와 같은 안내기를 쓴다.
  // 하는 중에 멈추면 말과 놀이 음악이 함께 멈춘다. 다른 탭에 다녀와 paused만 남은 화면(고르기·기록)까지 막지는 않는다.
  const running = phase === 'preview' || phase === 'countdown' || phase === 'active';
  const { prefs: voicePrefs, say, stop: stopVoice } = useTvVoice({ paused: paused && running });
  // 준비 셋을 세는 동안은 놀이 음악도 쉰다(시작 호루라기가 또렷하게).
  useBgmHold(phase === 'countdown');
  const reads = voice && voicePrefs.on && gameId !== 'dribble-rhythm';
  const [rehearsal, setRehearsal] = useState(true);
  const [retries, setRetries] = useState(0);
  const [records, setRecords] = useState<QuestRecord[]>([]);
  const [error, setError] = useState('');
  const saved = useRef(false);
  const transition = useRef(false);
  const basePlan = variantId?makeMergedMovementRound(variantId,round,settings,choice):makeQuestRound(gameId, round, settings, choice);
  const plan={...basePlan,cueMs:Math.ceil(basePlan.cueMs*pace)};
  const duration = phase === 'countdown' ? 3000 : phase === 'preview' ? settings.gentle ? 7000 : 5000 : rehearsal ? plan.cueMs * Math.min(4, plan.cues.length) : questDuration(plan);
  // 시간이 다 된 순간은 마지막 신호로 본다: 하지 않을 다음 신호가 끝 호루라기와 겹쳐 나지 않게.
  const cueMs = Math.min(activeMs, duration - 1);
  const cue = questCue(plan, cueMs);
  const cueParts = splitQuestCue(cue), cueMain = cueParts.main;
  const cueIndex = Math.floor(cueMs / plan.cueMs);
  const selected = plan.choices.find(c => c.id === choice);
  const validChoice = !!selected && (!plan.decision || choice===plan.decision.answer) && (!selected.path || safeRoute(selected.path, plan.blocked!));
  const introRules = gameId === 'pass-gate-rescue' && settings.practice ? [
    '삼각형으로 표식 세 개를 놓고 한 표식에서 시작해요.',
    '다음 표식으로 공을 굴리고, 걸어가서 공을 주워 와요.',
    '빈 표식으로 옮겨 다시 시작해요. 실제 모둠 활동과는 다른 연습이에요.',
  ] : meta.rules;

  useEffect(() => { window.scrollTo(0, 0); }, [phase, round]);
  // 확인한 작전이 생기면 적어 두고, 새로 시작했거나 다 마쳤으면 지운다.
  useEffect(() => {
    if (phase === 'done' || (!records.length && phase !== 'intro' && phase !== 'plan')) clearPlayResume(resumeId);
    else if (records.length) savePlayResume(resumeId, records.length, { settings, records, pace, compact, sound, voice });
  }, [resumeId, phase, records, settings, pace, compact, sound, voice]);
  const resumeRun = () => {
    if (!resume) return;
    unlockAudio(); setSettings(resume.settings); setRecords(resume.records); setPace(resume.pace); setCompact(resume.compact); setSound(resume.sound); setVoice(resume.voice);
    setRound(resume.records.length); setChoice(defaultChoice(resume.records.length, resume.settings)); setResume(null); setPhase('plan');
  };

  useEffect(() => {
    const hide = () => { if (document.hidden) { setPaused(true); stopVoice(); } };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); stopVoice(); };
  }, [stopVoice]);

  useEffect(() => {
    if (!['active', 'countdown', 'preview'].includes(phase) || paused||classroomPaused) return;
    let last = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      if (!document.hidden) setActiveMs(previous => Math.min(duration, previous + delta));
    }, 50);
    return () => window.clearInterval(interval);
  }, [phase, paused, duration,classroomPaused]);

  useEffect(() => {
    if (paused || classroomPaused||activeMs < duration) return;
    if (phase === 'preview') { setActiveMs(0); setPhase('countdown'); }
    else if (phase === 'countdown') { setActiveMs(0); setPhase('active'); }
    else if (phase === 'active') { stopVoice(); setPhase('record'); }
  }, [phase, activeMs, duration, paused,classroomPaused,stopVoice]);

  // 준비 3·2·1: 1초에 한 번 나무 소리.
  const count = phase === 'countdown' ? Math.max(1, Math.ceil((3000 - activeMs) / 1000)) : 0;
  const knocked = useRef(0);
  useEffect(() => {
    if (!count) { knocked.current = 0; return; }
    if (!sound || paused || classroomPaused || knocked.current === count) return;
    knocked.current = count; sfxCountdown();
  }, [count, sound, paused, classroomPaused]);
  // 쉬는 미션(숨·맥박·자세)은 호루라기와 손뼉 대신 부드러운 소리 하나만 쓰고, 말로 알릴 때는 소리를 내지 않는다.
  // 한 순간에 소리 하나: 시작 호루라기 → 신호가 바뀌면 말 한 줄(읽지 않으면 손뼉) → 끝 호루라기. 멈췄다가 이어 하면 지금 할 동작만 다시 읽는다.
  const moment = useRef(''), line = useRef(''), held = useRef(false);
  const cueSay = questSay(variantId ? '' : gameId, cueMain, { seated: settings.seated, first: cueIndex === 0 }), calm = CALM_QUESTS.has(gameId);
  const hidesTime = !!plan.timing && !rehearsal;
  useEffect(() => {
    if (paused || classroomPaused) { held.current = true; stopVoice(); return; }
    const back = held.current; held.current = false;
    const began = moment.current.startsWith('cue');
    if (phase === 'preview') { if (moment.current !== 'preview' && reads) say(PREVIEW_LINE, { tone: 'calm' }); moment.current = 'preview'; return; }
    if (phase === 'record') {
      if (began) {
        if (sound && !calm) sfxStop();
        if (!(reads && !rehearsal && say(VOICE_LINES.done, { priority: true, ...(calm ? { tone: 'calm' as const } : {}) })) && calm && sound) sfxPop();
      }
      moment.current = ''; return;
    }
    if (phase !== 'active') { moment.current = ''; return; }
    const key = `cue${cueIndex}`, fresh = moment.current !== key, first = fresh && !began;
    moment.current = key;
    if (!fresh && !back) return;
    if (first && sound && !calm) sfxGo();
    // 박자 미션은 박자 소리가 곧 신호다. 첫 박자는 시작 호루라기가 대신한다.
    if (gameId === 'dribble-rhythm') { if (!first && fresh && sound) sfxBeat(cueIndex % 8 === 0); return; }
    // 시간을 느껴 보는 미션은 일정한 소리가 시간을 알려 주므로 시작한 뒤에는 조용히 둔다.
    if (hidesTime && !first) return;
    const same = !first && !back && cueSay === line.current && voicePrefs.talk !== 'all';
    line.current = cueSay;
    if (!(reads && !same && say(cueSay, { long: true, ...(calm ? { tone: 'calm' as const } : {}) })) && fresh && sound) { if (calm) sfxPop(); else if (!first) sfxChange(); }
  }, [phase, paused, classroomPaused, sound, reads, rehearsal, gameId, cueSay, cueIndex, calm, hidesTime, say, stopVoice, voicePrefs.talk]);
  const toggleVoice = (on: boolean) => { unlockAudio(); setVoice(on); if (!on) stopVoice(); else if (!voicePrefs.on) setVoiceOn(true); };

  const start = (practice: boolean) => {
    if (!validChoice || transition.current) return;
    transition.current = true;
    unlockAudio(); setError(''); setAnswer([]); setReflection(''); setRehearsal(practice); setActiveMs(0); setPaused(false); setPhase(plan.preview ? 'preview' : 'countdown');
    // The synchronous guard prevents a second start before React commits.
    queueMicrotask(() => { transition.current = false; });
  };
  const record = (outcome: 'complete' | 'partial') => {
    if (saved.current || transition.current || rehearsal || phase !== 'record' || activeMs < (plan.timing ? 1000 : questDuration(plan))) return;
    if(outcome==='complete'&&!questAccurate(plan,{answer,activeMs})){setError('기록한 순서나 예상 시간을 확인해요. 다시 도전하거나 연습 기록으로 남길 수 있어요.');return;}
    transition.current = true;
    const next = [...records, { round, choice, outcome, activeMs, retries, ...(plan.question ? {answer} : {}), ...(reflection?{reflection}:{}) }];
    if (round === 2) {
      const result = questResult(gameId, settings, next,variantId?(r,s,c)=>makeMergedMovementRound(variantId,r,s,c):undefined);
      if (!result) { setError('기록을 확인한 뒤 다시 시도해 주세요.'); transition.current = false; return; }
      saved.current = true; setRecords(next); setPhase('done');
      enqueueAction?.({ id: crypto.randomUUID(), type: 'INCREMENT_SCORE', payload: { id: groupId, ...result }, timestamp: Date.now() });
    } else {
      setRecords(next); setRound(round + 1); setChoice(defaultChoice(round + 1)); setRetries(0); setActiveMs(0); setPhase('plan');
    }
    queueMicrotask(() => { transition.current = false; });
  };
  const changeChoice = (next: string) => {
    setChoice(next); setError(plan.decision&&next!==plan.decision.answer?plan.decision.explanation:'');
    const path = plan.choices.find(c => c.id === next)?.path;
    if (path && !safeRoute(path, plan.blocked!)) setError(`${plan.blocked! + 1}번은 막혔어요. 다른 길을 골라 보세요.`);
  };
  const retry = () => { setRetries(retries + 1); setActiveMs(0); setPhase('plan'); };

  const focus=running;
  const title=useRef<HTMLHeadingElement>(null);
  useStepFocus(title,`${focus?'run':phase}|${round}|${!!resume}`);
  // 앱이 신호를 소리로 읽는 동안에는 낭독기가 같은 말을 겹쳐 읽지 않게 한다.
  const spoken=reads&&phase==='active'&&canSpeak();
  // 첫 작전이 판단 작전이 아니고 방법이 이미 골라져 있으면, 고르는 화면 없이 바로 시작할 수 있다.
  const directStart=round===0&&records.length===0&&!plan.decision&&validChoice;
  const view=questCueView(gameId,cue);
  // 번호로 가는 미션은 지도를 하는 내내(카운트다운·일시정지에도) 보여 준다. 긴 신호에서는 번호를 따로 가장 크게 쓴다.
  const map=focus&&phase!=='preview'?questMapView(gameId,round,plan,phase==='active'?cueIndex:-1,!!variantId):null;
  const bigSpot=map?.spot&&cueMain!==map.spot?map.spot:'';
  return <section className="movement-quest" data-quest={gameId} data-movement-variant={variantId} data-phase={phase} data-focus={focus||undefined} data-active-ms={Math.floor(activeMs)} aria-label={meta.name}>
    {!focus&&<header className="mq-heading"><span aria-hidden="true">{meta.emoji}</span><div><p>몸으로 하는 미션</p><h1 ref={phase==='intro'?title:undefined} tabIndex={-1} data-play-title><KeepTogether>{meta.name}</KeepTogether></h1></div></header>}
    {!focus&&phase!=='intro'&&phase!=='done'&&<ActivityProgress steps={[0,1,2].map(n=>(variantId?makeMergedMovementRound(variantId,n,settings):makeQuestRound(gameId,n,settings)).title)} current={round} results={records.map(r=>r.outcome)}/>}
    {phase === 'intro' && <>
      {resume&&<PlayResumeCard label={`${resume.records.length+1}번째 작전`} note={`작전 ${resume.records.length}개는 기록했어요`} onResume={resumeRun} onRestart={()=>{clearPlayResume(resumeId);setResume(null);}}/>}
      <StartRules className="mq-rules-three" rules={introRules}/>
      {/* 첫 작전에 고를 것이 없으면(방법이 미리 골라져 있어요) 시작 버튼 한 번으로 바로 첫 작전을 시작한다. 판단 작전만 고르는 화면을 거친다. */}
      {/* 바로 시작하더라도 신호가 번호(칸·자리)로 나오는 작전은, 그 번호를 시작 화면에서 먼저 보여 준다(막힌 칸 지도·출발 순서). */}
      <div className="mq-start-area" data-with-brief={directStart&&(plan.blocked!==undefined||!!plan.roles?.length)||undefined}>
      {directStart&&(plan.blocked!==undefined||!!plan.roles?.length)&&<div className="mq-start-brief" data-start-brief>
        {plan.blocked!==undefined&&<><h2>첫 작전 지도 · {plan.blocked+1}번은 막혔어요</h2><div className="mq-map mq-map-mini" aria-label="3 곱하기 3 바닥 표식 지도">{Array.from({ length: 9 }, (_, n) => <div key={n} className={n === plan.blocked ? 'is-blocked' : selected?.path?.includes(n) ? 'is-path' : ''}><b>{n + 1}</b><small>{n === plan.blocked ? '막힘' : n === 6 ? '출발' : n === 2 ? '도착' : ''}</small></div>)}</div></>}
        {!!plan.roles?.length&&<><h2>첫 작전 출발 순서</h2><p>{plan.roles.join(' → ')}</p></>}
      </div>}
      {directStart
        ?<div className="mq-start-row"><button className={resume?'mq-secondary':'mq-primary'} onClick={() => start(false)}><StartLabel sub="바로 첫 작전"/></button>
          <button className="mq-secondary" onClick={() => { unlockAudio(); setPhase('plan'); }}>작전 고르고 시작</button></div>
        :<button className={resume?'mq-secondary':'mq-primary'} onClick={() => { unlockAudio(); setPhase('plan'); }}><StartLabel sub="작전 고르기"/></button>}
      </div>
      <ActivityCueControls pace={pace} compact={compact} onPace={setPace} onCompact={setCompact}/>
      <div className="mq-panel"><h2>이렇게 준비해요</h2><p>{meta.description}</p><p>{meta.setup}</p><LayoutDiagram activity={variantId&&layoutFor(variantId)?variantId:gameId}/>{meta.safety?meta.safety.map((line,i)=><p key={line} data-quest-safety>{i===0&&<><strong>안전</strong> · </>}{line}</p>):<p>내 자리를 넓게 잡고, 기기는 내려놓아요. 이동은 걷기로 해요.</p>}
        <details className="mq-setup-options"><summary>참여 방법 바꾸기 · 앉아서·속도{meta.team?'·인원':''} (기본값 그대로 시작해도 돼요)</summary>
        <label><input type="checkbox" checked={settings.seated} onChange={e => { const next={ ...settings, seated: e.target.checked };setSettings(next);setChoice(defaultChoice(round,next)); }}/>{meta.easyLabel??'앉아서 팔 동작으로 참여하기'}</label>
        <label>진행 속도<select value={settings.gentle ? 'gentle' : 'standard'} onChange={e => setSettings({ ...settings, gentle: e.target.value === 'gentle' })}><option value="gentle">천천히 익히기</option><option value="standard">기본 속도 도전</option></select></label>
        {settings.seated && <p>{meta.alternative} 점수 기준은 같아요.</p>}
        {meta.team && <>
          {solo ? <p>혼자 해보기: 도구와 역할의 규칙을 연습해요. 실제 모둠 참여 기록으로 표시하지 않아요.</p> : <label>참여 방식<select value={settings.practice ? 'practice' : 'team'} onChange={e => { const next={ ...settings, practice: e.target.value === 'practice' };setSettings(next);setChoice(defaultChoice(round,next)); }}><option value="team">친구들과 함께</option><option value="practice">혼자 규칙 연습</option></select></label>}
          {!settings.practice && <label>함께할 인원<select value={settings.players} onChange={e => { const next={ ...settings, players: Number(e.target.value) };setSettings(next);setChoice(defaultChoice(round,next)); }}>{Array.from({length:(meta.maxPlayers??4)-(meta.minPlayers??2)+1},(_,i)=>i+(meta.minPlayers??2)).map(n => <option key={n} value={n}>{n}명{gameId==='pass-gate-rescue'?` · 표식 ${n+1}개`:''}</option>)}</select></label>}
        </>}
        </details>
      </div>
      {meta.sources&&<details className="mq-panel"><summary>확인한 공식 안내</summary>{meta.sources.map(source=><p key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></p>)}</details>}
    </>}
    {phase === 'plan' && <>
      {records.length>0&&<p className="activity-brief">앞 작전: {records.at(-1)!.outcome==='complete'?'참여를 직접 확인했어요. 다음 선택을 비교해요.':'도전한 부분을 남겼어요. 이번에는 쉬운 방법이나 다른 작전을 골라도 돼요.'}</p>}
      <p className="mq-kicker">작전 {round + 1} · {plan.title}</p><h2 ref={title} tabIndex={-1} data-play-title>{compact?plan.title:plan.goal}</h2>{!compact&&<p>{plan.hint}</p>}
      {/* 고를 필요가 없는 작전은 시작 버튼을 맨 위에 둔다(첫 방법이 미리 골라져 있어요). */}
      {!plan.decision&&<div className="mq-start-row"><button className="mq-primary" disabled={!validChoice} onClick={() => start(false)}>작전 시작 · 기기 내려놓기</button>
      <button className="mq-secondary" disabled={!validChoice} onClick={() => start(true)}>짧게 연습하기 (점수 없음 · 고르고 싶을 때만)</button></div>}
      <fieldset className="mq-choices"><legend>{plan.decision?'어떻게 할까요? 골라 보세요':'어떤 방법으로 할까요? (첫 방법이 골라져 있어요)'}</legend>{plan.choices.map(c => {const blockedPath=!!c.path&&!safeRoute(c.path,plan.blocked!);return <button key={c.id} type="button" aria-pressed={choice === c.id} disabled={blockedPath} aria-label={blockedPath?`${c.label} · 막힌 길이라 고를 수 없어요`:undefined} onClick={() => changeChoice(c.id)}><strong>{c.label}{blockedPath?' · 막힌 길 ×':''}</strong><span>{c.detail}</span></button>;})}</fieldset>
      {!compact&&<ActivityDemo open={round===0&&!records.length} autoplay={round===0&&!records.length} steps={plan.cues} equipment={meta.equipment} roles={plan.roles} board={plan.blocked!==undefined?{size:3,blocked:[plan.blocked],path:selected?.path,start:6,destination:2}:undefined}/>}
      {plan.blocked !== undefined && <div className="mq-map" aria-label="3 곱하기 3 바닥 표식 지도">{Array.from({ length: 9 }, (_, n) => <div key={n} className={n === plan.blocked ? 'is-blocked' : selected?.path?.includes(n) ? 'is-path' : ''}><b>{n + 1}</b><small>{n === plan.blocked ? '막힌 길' : n === 6 ? '출발 기지' : n === 2 ? '목적지' : '표식'}</small></div>)}</div>}
      {plan.stimulus&&<div className="mq-panel"><p>이번 규칙: {plan.stimulus.rule}</p><strong className="game-word-cue" data-game-color="movement-word" style={{color:plan.stimulus.color,fontSize:48}}>{plan.stimulus.text}</strong></div>}
      {plan.roles && <div className="mq-panel"><h3>이번 출발 순서</h3><p>{plan.roles.join(' → ')}</p></div>}
      {selected&&<details className="activity-brief mq-chosen"><summary>고른 작전이 바꾼 것 · {selected.label}</summary><p>{selected.label} · {selected.detail}</p><p>몸으로 연결할 순서: {plan.cues.join(' → ')}</p>{plan.roles&&<div className="activity-role-cards">{plan.roles.map((role,i)=><p key={i}><strong>{i+1}번 자리</strong>{role}</p>)}</div>}<p>경로·도구·편한 대안을 먼저 확인하고, 기록은 활동 뒤 직접 남겨요.</p></details>}
      {error && <p role="alert" className="mq-error">{error}</p>}{plan.decision&&choice===plan.decision.answer&&<p className="mq-panel">{plan.decision.explanation}</p>}
      {!validChoice&&plan.decision&&<p className="mq-hint-start">위에서 하나를 고르면 시작할 수 있어요.</p>}
      {plan.decision&&<div className="mq-start-row"><button className="mq-primary" disabled={!validChoice} onClick={() => start(false)}>작전 시작 · 기기 내려놓기</button>
      <button className="mq-secondary" disabled={!validChoice} onClick={() => start(true)}>짧게 연습하기 (점수 없음 · 고르고 싶을 때만)</button></div>}
      <ActivityCueControls pace={pace} compact={compact} onPace={setPace} onCompact={setCompact}/>
    </>}
    {focus && <>
      <div className="mq-signal mq-focus-signal" data-with-map={!!map||undefined} data-cue-tone={phase==='active'&&!paused?view.tone:undefined} style={phase==='active'&&!paused&&view.color?{background:view.color}:undefined}>
        {/* 읽기 도구로 알리는 것은 신호뿐이다. 1초마다 바뀌는 남은 시간과 지도는 이 칸 밖에 둔다. */}
        <div className="mq-focus-main" role="status" aria-live={gameId === 'dribble-rhythm'||spoken ? 'off' : 'polite'} aria-atomic="false">
        <p role="heading" aria-level={1} ref={title} tabIndex={-1} data-play-title className="mq-focus-title">{rehearsal ? '짧게 연습 · 점수 없음' : `작전 ${round + 1}/3 · ${plan.title}`}</p>
        {phase==='preview'&&!paused?<><p>이 순서를 기억해요!</p><div className="mq-preview-tiles" aria-label={`기억할 순서: ${plan.preview?.join(' → ')}`}>{plan.preview?.map((symbol,i)=>{const tile=memoryTile(symbol);return <span key={i}><b aria-hidden="true">{tile.icon}</b><small>{i+1}. {tile.name}</small></span>;})}</div></>
        :phase==='countdown'&&!paused?<><p>기기를 내려놓고 준비해요</p><strong className="mq-focus-count" aria-hidden="true">{Math.max(1, Math.ceil((3000 - activeMs) / 1000))}</strong></>
        :paused?<><p>잠깐 쉬고 있어요</p><strong className="mq-focus-cue">일시정지</strong></>
        :<>
          {gameId==='breath-pacer-478'&&<span className="mq-breath-circle" aria-hidden="true" data-breath={/들이/.test(cue)?'in':/내쉬/.test(cue)?'out':'loop'}/>}
          <div className="mq-focus-lead">{!map&&(view.icon||view.badge)&&<p className="mq-focus-icon" aria-hidden="true">{view.icon}{view.badge&&<b>{view.badge}</b>}</p>}{bigSpot&&<b className="mq-focus-spot" aria-hidden="true">{bigSpot}</b>}{(!settings.seated||meta.easyLabel)&&<ActivityMoveFigure text={cueParts.main} size={110} className="mq-move-figure"/>}</div>
          <strong className="mq-focus-cue" data-cue-length={cueMain.length>18?'long':cueMain.length>10||bigSpot?'mid':cueMain.length<=4?'short':undefined}>{cueMain}</strong>
          {cueParts.notes.length>0&&<p className="mq-focus-notes" data-cue-notes>{cueParts.notes.map(note=><span key={note}>{note}</span>)}</p>}</>}
        {plan.stimulus&&phase==='active'&&<p className="mq-focus-stimulus">{plan.stimulus.rule}: <strong className="game-word-cue" data-game-color="movement-word" style={{color:plan.stimulus.color}}>{plan.stimulus.text}</strong></p>}
        </div>
        {map&&<LiveMap map={map}/>}
        <span className="mq-time-row">{phase==='active'&&!(plan.timing&&!rehearsal)&&<span className="mq-time-bar" aria-hidden="true"><i style={{width:`${Math.max(0,Math.min(100,100-activeMs/duration*100))}%`}}/></span>}
        <span className="mq-focus-time">{phase === 'active' ? plan.timing && !rehearsal ? '시간 표시는 가려져 있어요' : `${Math.max(0, Math.ceil((duration - activeMs) / 1000))}초 남음` : '주변을 확인해요'}</span></span>
      </div>
      {phase === 'active' && gameId === 'dribble-rhythm' && <div className="mq-beats" aria-label={`현재 ${cueIndex % 8 + 1}박`}>{Array.from({ length: 8 }, (_, n) => <span key={n} className={cueIndex % 8 === n ? 'is-current' : ''}>{n + 1}</span>)}</div>}
      {phase==='active'&&plan.timing&&!rehearsal&&<button className="mq-primary" disabled={paused||activeMs<1000} onClick={()=>{stopVoice();setPhase('record');}}>목표 시간이 된 것 같아요</button>}
      <div className="mq-focus-actions"><button className="mq-secondary" onClick={() => { unlockAudio(); setPaused(!paused); }}>{paused ? '계속하기' : '일시정지'}</button>
      <button className="mq-secondary" onClick={() => { stopVoice(); setPhase('plan'); setActiveMs(0); setPaused(false); }}>작전 다시 고르기</button></div>
      <p className="mq-away">{plan.timing?'활동을 마칠 때 위 버튼을 한 번 눌러요.':'활동 중에는 화면을 누르지 않아도 돼요.'}</p>
    </>}
    {phase === 'record' && (rehearsal ? <>
      <h2 ref={title} tabIndex={-1} data-play-title>어떤 동작인지 익혔나요?</h2><p>기록이나 점수 없이 연습했어요. 이제 작전을 시작해요.</p>
      <button className="mq-primary" onClick={() => { setPhase('plan'); setActiveMs(0); }}>연습 마치고 작전으로</button>
      <button className="mq-secondary" onClick={() => start(true)}>연습 한 번 더</button>
    </> : <>
      <h2 ref={title} tabIndex={-1} data-play-title>직접 해 본 결과는 어땠나요?</h2><p className="mq-confirmation">{plan.confirmation}</p>
      {plan.reflection&&<fieldset className="mq-choices"><legend>{plan.reflection.prompt}</legend>{plan.reflection.options.map(option=><button key={option} aria-pressed={reflection===option} onClick={()=>setReflection(option)}>{option}</button>)}</fieldset>}
      {plan.question&&<fieldset className="mq-choices"><legend>{plan.question.prompt}</legend><p>{answer.join(' → ')||'아직 고르지 않았어요'}</p>{plan.question.options.map(option=><button key={option} disabled={answer.length>=plan.question!.answer.length} onClick={()=>setAnswer([...answer,option])}>{option}</button>)}<button onClick={()=>setAnswer([])}>답 다시 고르기</button>{answer.length===plan.question.answer.length&&<p>{questAccurate(plan,{answer,activeMs})?'기록한 답이 안내 규칙과 같아요.':'답이 달라요. 다시 도전하거나 연습으로 남겨요.'}</p>}</fieldset>}
      {plan.timing&&<p>목표 {plan.timing.targetSeconds}초 · 직접 종료한 시간 {Math.round(activeMs/100)/10}초 · 차이 {Math.round(Math.abs(activeMs/1000-plan.timing.targetSeconds)*10)/10}초. {questAccurate(plan,{activeMs})?'정한 시간 범위 안에 들어왔어요.':'시간 차이를 보고 다음 시도를 조절해요.'}</p>}
      <p>직접 확인한 결과를 골라요. 기다린 시간이나 버튼만으로 성공을 판단하지 않아요.</p>
      <button className="mq-primary" onClick={() => record('complete')}>달성했어요 · {round === 2 ? '원정 마치기' : '다음 작전'}</button>
      <button className="mq-secondary" onClick={retry}>아직이에요 · 작전 바꾸어 재도전</button>
      <button className="mq-secondary" onClick={() => record('partial')}>연습 기록으로 {round === 2 ? '마치기' : '다음으로'} · 이번 작전 0점</button>
      {error && <p role="alert">{error}</p>}
    </>)}
    {phase === 'done' && <div className="mq-panel"><h2 ref={title} tabIndex={-1} data-play-title>세 작전을 마쳤어요!</h2><p>다음에는 경로나 동작을 바꾸어 다시 도전해 보세요.</p><p>기록은 직접 확인한 결과이며 운동량 측정값이 아니에요.</p>{onExit && <button className="mq-primary" onClick={onExit}>활동 목록으로</button>}</div>}
    {phase !== 'done' && !focus && <div className="mq-options"><label><input type="checkbox" checked={sound} onChange={e => { unlockAudio(); setSound(e.target.checked); }}/>신호음</label>{gameId !== 'dribble-rhythm' && <label><input type="checkbox" checked={reads} onChange={e => toggleVoice(e.target.checked)}/>동작 읽어 주기</label>}</div>}
    {!focus&&<p className="mq-footnote">아프면 멈추고 쉬어요. 기록은 직접 확인해서 남겨요.</p>}
  </section>;
}
