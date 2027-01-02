import {KeepTogether} from '../../KeepTogether';
import {achievementLabel} from '../../../../domain/curriculumCode';
import {StartRules} from '../../StartRules';
import {STANDARD_CHECK_NOTE,standardText} from '../../../../data/curriculumStandards';
import {withParticle} from '../../../../domain/koreanParticle';
import {ActivityCueControls} from './ActivityCueControls';
import {useActivityPause} from '../../../../application/ActivityPauseContext';
import { useGameTimeouts } from './useGameTimeouts';
import { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronRight, ChevronLeft, Star, Trophy, RotateCcw, Info, Sparkles, Award } from 'lucide-react';
import { YouTubeExpressionPlayer } from './YouTubeExpressionPlayer';
import type { ExpressionGameData } from '../expression/expressionGamesData';
import { sfxChange, sfxCountdown, sfxGo, sfxStop, unlockAudio } from '../../../../application/soundEffects';
import { VOICE_LINES } from '../../../../application/voiceLines';
import { useVoiceCoach } from '../../../../application/useVoiceCoach';
import { useBgmHold } from '../../../../application/useTvVoice';
import { ActivityMoveFigure } from '../../MoveFigure';
import { ExpressionSoundPlayer } from '../expression/ExpressionSoundPlayer';
import {expressionAssessment,type GameResultDetails} from '../../../../domain/gameResultDetails';
import { useModalDialog } from '../../../../application/useModalDialog';
import './ExpressionActivity.css';
import {clearPlayResume,loadPlay,parseExpressionResume,savePlayResume} from '../../../../application/playResume';
import {canSpeak,useStepFocus} from '../../../../application/useStepFocus';
import {PlayResumeCard} from '../../PlayResumeCard';
import {ActivityProgress} from './ActivityProgress';
import {ExpressionPoseCards,JoinOrderChart} from '../expression/ExpressionPoseCards';
import {stepCue} from '../expression/expressionKidText';
import {expressionSay} from '../expression/expressionSay';
import {useReportLessonActivity} from '../../todayLessonActivity';
import {LESSON_EXPRESSIONS,isTeacherRun} from './teacherRun';
/** 이보다 짧게 머문 단계는 참여 확인을 꺼 둔다('다음'만 눌러 넘긴 단계가 '참여·완료'로 기록되지 않게). */
export const MIN_STEP_SECONDS=5;

interface ExpressionActivityLayoutProps {
  game: ExpressionGameData;
  onComplete: (score: number, meta?: GameResultDetails) => void;
  onExit?: () => void;
  prepared?: boolean;
}

export const ExpressionActivityLayout = ({
  game,
  onComplete,
  onExit,
  prepared=false,
}: ExpressionActivityLayoutProps) => {
  const classroomPaused=useActivityPause();
  // 선생님이 진행하는 화면은 준비 화면에서 이미 보여 준 규칙을 3초를 세는 동안 또 보여 주지 않는다.
  // 오늘 수업의 준비·정리운동으로 쓰는 놀이(날씨 탐험대·씨앗의 성장)는 끝에서 별점을 묻지 않고 바로 기록한다.
  const [teacher]=useState(isTeacherRun),autoRecord=teacher&&LESSON_EXPRESSIONS.includes(game.id);
  // 짧은 동작 카드가 기본이다. 자세한 설명은 펼쳐서 본다.
  const [pace,setPace]=useState(1),[compact,setCompact]=useState(true);
  const scheduleTimeout = useGameTimeouts();
  // 단계: 'countdown' -> 'active' -> 'rubric' -> 'result'. 3-2-1과 시작 호루라기는 어떻게 열어도 여기서 한 번만 낸다(활동 페이지는 따로 세지 않는다).
  const [phase, setPhase] = useState<'countdown' | 'active' | 'rubric' | 'result'>('countdown');
  const [countdown, setCountdown] = useState<number>(3);
  // 새로고침 이어 하기: 이 탭에 하던 단계가 남아 있으면 카운트다운 전에 이어 할지 묻는다.
  const [resume,setResume]=useState(()=>loadPlay(game.id,s=>parseExpressionResume(s,game.steps.length)));
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(game.steps[0]?.durationSeconds || 30);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(true);
  const [showAchievementModal, setShowAchievementModal] = useState<boolean>(false);
  const official = standardText(game.achievement.code);
  const achievementDialog = useModalDialog(showAchievementModal, () => setShowAchievementModal(false));

  // 평가 점수 상태 (각 평가 기준별 1~5점)
  const [ratings, setRatings] = useState<number[]>(()=>expressionAssessment(game.steps,game.rubric,game.steps.map((_,i)=>i)).map(()=>0));
  const [selfReflection, setSelfReflection] = useState<string>('');
  const [totalElapsedTime, setTotalElapsedTime] = useState<number>(0);
  const [smallMovement,setSmallMovement]=useState(false);
  // 참여 확인은 활동이 끝난 뒤 한 번만 한다. 실제로 머문 단계만 미리 켜 두고(MIN_STEP_SECONDS 이상),
  // '다음'으로 몇 초 만에 넘긴 단계는 꺼 둔다. 교사가 실제로 했다면 켜면 된다.
  const allSteps=()=>game.steps.map((_,i)=>i);
  const stepSecondsRef=useRef<number[]>([]);
  const [skippedQuickly,setSkippedQuickly]=useState(0);
  /** MIN_STEP_SECONDS 넘게 머문 단계. */
  const spentSteps=useCallback(()=>game.steps.map((_,i)=>i).filter(i=>(stepSecondsRef.current[i]??0)>=MIN_STEP_SECONDS),[game.steps]);
  const enterRubric=useCallback(()=>{
   const done=spentSteps();
   setPerformed(done);setSkippedQuickly(game.steps.length-done.length);
   setRatings(expressionAssessment(game.steps,game.rubric,done).map(()=>0));
   setPhase('rubric');
  },[game.steps,game.rubric,spentSteps]);
  const [performed,setPerformed]=useState<number[]>(allSteps);
  const [groupRound,setGroupRound]=useState(1);
  const assessment=expressionAssessment(game.steps,game.rubric,performed);
  const markPerformed=(i:number,checked:boolean)=>{const next=checked?[...new Set([...performed,i])]:performed.filter(v=>v!==i);setPerformed(next);setRatings(expressionAssessment(game.steps,game.rubric,next).map(()=>0));};
  const [videoPlaying,setVideoPlaying]=useState(false);
  const [followVideo,setFollowVideo]=useState(!!game.videoInfo);
  // K-POP 따라 추기는 영상이 핵심이라 처음부터 켜 둔다. 다른 활동은 그림 카드·박자 소리로 시작하고 원하면 켠다.
  const [useVideo,setUseVideo]=useState(!!game.videoInfo&&game.id==='kpop_easy_challenge');
  const completedRef = useRef(false);
  const playbackChange=useCallback((playing:boolean)=>setVideoPlaying(playing),[]);
  useEffect(()=>{const hide=()=>{if(document.hidden)setIsTimerRunning(false);};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[]);

  // 카운트다운 3초: 1초에 한 번 나무 소리. 멈췄다가 이어 해도 같은 수를 두 번 두드리지 않는다.
  const knocked=useRef(0);
  useEffect(() => {
    if (phase !== 'countdown'||resume||!isTimerRunning||classroomPaused) return;
    if (countdown > 0) {
      if(knocked.current!==countdown){knocked.current=countdown;sfxCountdown();}
      const timer = scheduleTimeout(() => setCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      knocked.current=0;// 다시 할 때 셋부터 다시 두드린다
      setPhase('active');
      setTimeLeft(Math.ceil((game.steps[currentStepIdx]?.durationSeconds||30)*pace));
      setIsTimerRunning(true);
    }
  }, [phase, countdown, game.steps, scheduleTimeout,isTimerRunning,classroomPaused,pace,resume,currentStepIdx]);

  // 활동 타이머
  useEffect(() => {
    // With a video in use (or a per-group repeat) the last step waits for the teacher, so nothing is cut off when the step timers end.
    const videoHold=(!!game.videoInfo&&useVideo||!!game.repeatPerGroup)&&currentStepIdx===game.steps.length-1;
    if (phase !== 'active' || !isTimerRunning || classroomPaused|| (followVideo&&useVideo&&!videoPlaying) || (videoHold&&timeLeft<=0)) return;
    const timer = scheduleTimeout(() => {
      setTotalElapsedTime(t => t + 1);
      stepSecondsRef.current[currentStepIdx]=(stepSecondsRef.current[currentStepIdx]??0)+1;
      if (timeLeft > 1) {
        setTimeLeft(timeLeft - 1);
      } else if (currentStepIdx < game.steps.length - 1) {
        const nextIdx = currentStepIdx + 1;
        setCurrentStepIdx(nextIdx);
        setTimeLeft(Math.ceil((game.steps[nextIdx]?.durationSeconds||30)*pace));
      } else if (videoHold) {
        setTimeLeft(0);
      } else {
        enterRubric();
        setTimeLeft(0);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [phase, isTimerRunning, currentStepIdx, game.steps, timeLeft, scheduleTimeout,followVideo,videoPlaying,useVideo,classroomPaused,pace,game.videoInfo,game.repeatPerGroup,enterRubric]);

  // 두 번째 단계(다음 모둠)부터 적어 두고, 처음으로 돌아오거나 기록을 마치면 지운다. 별점과 적은 글은 남기지 않는다.
  useEffect(()=>{
    if(phase==='countdown')return;
    if(phase==='result'||(phase==='active'&&currentStepIdx===0&&groupRound===1))clearPlayResume(game.id);
    else savePlayResume(game.id,phase==='rubric'?game.steps.length:currentStepIdx,{seconds:game.steps.map((_,i)=>stepSecondsRef.current[i]??0),total:totalElapsedTime,group:groupRound,small:smallMovement,pace,video:useVideo});
  },[game.id,game.steps,phase,currentStepIdx,groupRound,totalElapsedTime,smallMovement,pace,useVideo]);
  const resumeRun=()=>{
    if(!resume)return;
    unlockAudio();
    stepSecondsRef.current=resume.seconds;setTotalElapsedTime(resume.total);setGroupRound(resume.group);setSmallMovement(resume.small);setPace(resume.pace);setUseVideo(!!game.videoInfo&&resume.video);
    setCurrentStepIdx(Math.min(resume.step,game.steps.length-1));setResume(null);
    if(resume.step===game.steps.length)enterRubric();
  };

  const handleNextStep = useCallback(() => {
    if (currentStepIdx < game.steps.length - 1) {
      const nextIdx = currentStepIdx + 1;
      setCurrentStepIdx(nextIdx);
      setTimeLeft(Math.ceil(game.steps[nextIdx].durationSeconds*pace));
    } else {
      enterRubric();
    }
  }, [currentStepIdx, game.steps,pace,enterRubric]);

  const handlePrevStep = () => {
    if (currentStepIdx > 0) {
      const prevIdx = currentStepIdx - 1;
      setCurrentStepIdx(prevIdx);
      setTimeLeft(Math.ceil(game.steps[prevIdx].durationSeconds*pace));
    }
  };

  // 돌아보기(별점) 제출 및 완료
  const ratingsReady=performed.length===0||(ratings.length===assessment.length&&ratings.every(rating=>rating>=1));
  /** 저절로 남기는 기록: 5초 넘게 한 단계만 적는다. */
  const completeAuto=(done:number[])=>onComplete(Math.round(done.length/game.steps.length*100),{
    completion:done.length===game.steps.length?'complete':'partial',participation:done.length?'performed':'observed',criteria:expressionAssessment(game.steps,game.rubric,done).map(item=>item.criterion),totalTime:totalElapsedTime,
    metrics:{'진행 확인':game.steps.map((_,i)=>`${i+1}단계 ${done.includes(i)?'진행함':'넘김'}`).join(' / '),'기록 기준':`${MIN_STEP_SECONDS}초 넘게 한 단계만 적었어요. 자동 운동 능력 평가가 아니에요.`,'참여 방법':smallMovement?'앉아서 또는 작은 동작':'기본 표현'},
  });
  const handleFinishRubric = () => {
    if (completedRef.current || !(ratingsReady||autoRecord)) return;
    completedRef.current = true;
    // 기록 소리는 결과를 받는 화면이 한 번 낸다(여기서 또 내면 두 번 겹친다).
    setPhase('result');
    if(autoRecord){completeAuto(performed);return;}
    const avgScore = (ratings.length?Math.round((ratings.reduce((a, b) => a + b, 0) / (ratings.length * 5)) * 100):0);
    onComplete(performed.length?avgScore:0, {
      completion:performed.length===game.steps.length?'complete':'partial',participation:performed.length?'performed':'observed',
      ...(performed.length?{ratings}:{}),
      criteria: assessment.map(item => item.criterion),
      selfReflection,
      totalTime: totalElapsedTime,
      metrics:{'진행 확인':game.steps.map((_,i)=>`${i+1}단계 ${performed.includes(i)?'참여 확인':'쉬었음'}`).join(' / '),...(game.repeatPerGroup?{'감상한 모둠 수':`${groupRound}모둠`}:{}),'기록 기준':'별점은 자기·짝의 감상이며 자동 운동 능력 평가가 아니에요.','참여 방법':smallMovement?'앉아서 또는 작은 동작':'기본 표현'},
    });
  };

  const currentStep = game.steps[currentStepIdx] || game.steps[0];

  const lastStep=currentStepIdx===game.steps.length-1;
  const nextGroup=()=>{setGroupRound(r=>r+1);setCurrentStepIdx(0);setTimeLeft(Math.ceil((game.steps[0]?.durationSeconds||30)*pace));setIsTimerRunning(true);};
  const bigCue=smallMovement?`${currentStep.title} · 자리에서 작은 팔·손 동작으로`:stepCue(currentStep);
  const showPoses=!!game.poses&&!(game.id==='kpop_easy_challenge'&&useVideo);
  // 읽는 말은 화면 글과 따로 둔다. 작은 동작을 고르면 그 동작을 어떻게 하는지 말해 준다.
  const sayLine=expressionSay(game.id,currentStepIdx,currentStep,smallMovement);
  // '오늘 수업' 막대가 '다음 ▶'을 누를지 묻는 동안에는 활동 시간을 멈춘다. 3초를 세는 동안과 끝난 뒤는 활동 페이지가 알린다.
  const runningRef=useRef(isTimerRunning);runningRef.current=isTimerRunning;
  // 단계를 반 넘게 마쳤으면 넘어갈 때 한 데까지 기록한다. 그보다 적으면 기록되지 않는다고 막대가 먼저 알린다.
  const leaveRef=useRef(()=>{}),mostlyDone=autoRecord&&phase==='active'&&currentStepIdx*2>=game.steps.length;
  leaveRef.current=()=>{const done=spentSteps();if(completedRef.current||done.length*2<game.steps.length)return;completedRef.current=true;clearPlayResume(game.id);completeAuto(done);};
  useReportLessonActivity(phase==='active'||(phase==='rubric'&&!autoRecord)?{gameId:game.id,phase:'playing',...(mostlyDone?{record:()=>leaveRef.current()}:{}),hold:()=>{if(!runningRef.current)return false;setIsTimerRunning(false);return true;},release:()=>setIsTimerRunning(true)}:null);
  // 하는 중에 멈추면 말과 놀이 음악이 함께 멈춘다. 돌아보기로 넘어가면 풀어서 마무리 말이 막히지 않게 한다. 3-2-1을 세는 동안에도 음악은 쉰다.
  const {speak,stop:stopVoice,enabled:voiceOn,busy}=useVoiceCoach({paused:phase==='active'&&!isTimerRunning});
  useBgmHold(phase==='countdown');
  const withVideo=!!game.videoInfo&&useVideo;
  const title=useRef<HTMLHeadingElement>(null);
  useStepFocus(title,`${phase}|${currentStepIdx}|${groupRound}|${!!resume}`,true);
  // 한 순간에 소리 하나: 시작은 호루라기 뒤 첫 동작, 단계가 바뀌면 새 동작만 읽는다. 말이 꺼져 있거나 영상과 함께 하면(음악과 겹치지 않게) 손뼉으로 알린다.
  const moment=useRef('');
  useEffect(()=>{
   if(phase==='rubric'){if(moment.current){moment.current='';sfxStop();if(!autoRecord)speak(VOICE_LINES.done,true);}return;}
   if(phase!=='active')return;
   if(!isTimerRunning||classroomPaused||withVideo)stopVoice();
   if(!isTimerRunning||classroomPaused)return;
   const key=`${groupRound}|${currentStepIdx}`,first=!moment.current,changed=moment.current!==key;moment.current=key;
   if(first)sfxGo();
   if(!(!withVideo&&speak(sayLine,true))&&changed&&!first)sfxChange();
  },[phase,currentStepIdx,groupRound,isTimerRunning,classroomPaused,withVideo,sayLine,speak,stopVoice,autoRecord]);
  // 끝 호루라기를 낸 뒤 바로 기록한다. 마무리 말('수고했어요!')은 기록을 받는 화면이 한 번 한다.
  const finishRef=useRef(handleFinishRubric);finishRef.current=handleFinishRubric;
  useEffect(()=>{if(autoRecord&&phase==='rubric')finishRef.current();},[autoRecord,phase]);
  useEffect(()=>()=>stopVoice(),[stopVoice]);
  const stepTotal=Math.max(1,Math.ceil((currentStep.durationSeconds||30)*pace));
  const rules=game.rules3&&<StartRules className="expression-rules3" rules={game.rules3}/>;

  return (
    <div className="expression-activity w-full max-w-4xl mx-auto space-y-4" data-phase={phase}>
      {/* 성취기준 세부 모달 */}
      {showAchievementModal && (
        <div
          ref={achievementDialog}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="성취기준 안내"
          className="expression-achievement-modal fixed inset-0 z-[10020] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setShowAchievementModal(false)}
        >
          <div
            className="bg-slate-900 border border-purple-500/50 rounded-3xl max-w-md w-full p-6 shadow-2xl relative"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 mb-3">
              <span className="px-3 py-1 bg-purple-500/20 text-purple-300 font-mono font-black text-sm rounded-lg border border-purple-500/30">
                {achievementLabel(game.achievement.code)}
              </span>
              {official&&<span className="text-sm font-bold text-slate-400">2022 개정 초등 체육과 표현 영역</span>}
            </div>
            {/* 고시 문장과 앱이 쓴 설명을 섞지 않는다: 번호 옆에는 고시 문장만, 앱 설명은 '이 활동에서는' 아래에. */}
            {official&&<><p data-official-standard className="text-sm text-slate-300 bg-slate-800/80 p-4 rounded-2xl border border-slate-700 leading-relaxed">&ldquo;{official}&rdquo;</p>
            <p className="mt-2 mb-4 text-sm text-slate-400">{STANDARD_CHECK_NOTE}</p>
            <p className="text-sm font-bold text-slate-400">이 활동에서는</p></>}
            <h3 className="text-xl font-black text-white mb-2">{game.achievement.title}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{game.achievement.desc}</p>
            <button
              onClick={() => setShowAchievementModal(false)}
              className="mt-5 w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl font-bold text-sm text-white shadow-lg active:scale-95 transition-all"
            >
              확인
            </button>
          </div>
        </div>
      )}


      {phase === 'countdown' && resume && (
        <div className="expression-countdown bg-slate-900/90 border border-purple-500/40 rounded-3xl p-8 shadow-2xl flex flex-col items-center justify-center text-center space-y-4">
          <h2 ref={title} tabIndex={-1} data-play-title className="text-2xl font-black text-white"><span aria-hidden="true">{game.emoji}</span> {game.name}</h2>
          <PlayResumeCard label={resume.step===game.steps.length?'돌아보기':`${resume.group>1?`${resume.group}번째 모둠 `:''}${resume.step+1}번째 단계`} stepNext onResume={resumeRun} onRestart={()=>{unlockAudio();clearPlayResume(game.id);setResume(null);}}/>
          {!(teacher&&prepared)&&rules}
        </div>
      )}
      {/* 1. 3초 카운트다운 단계: 규칙 3줄과 첫 단계를 보여 준 뒤 시간이 흐른다. */}
      {phase === 'countdown' && !resume && (
        <div className="expression-countdown bg-slate-900/90 border border-purple-500/40 rounded-3xl p-8 shadow-2xl flex flex-col items-center justify-center text-center space-y-4 animate-in zoom-in-95 duration-200">
          <h2 ref={title} tabIndex={-1} data-play-title className="text-2xl font-black text-white"><span aria-hidden="true">{game.emoji}</span> {game.name}</h2>
          {!(teacher&&prepared)&&rules}
          <div className="expression-countdown-number text-8xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-purple-200 to-indigo-400" aria-hidden="true">
            {countdown}
          </div>
          <p className="text-base text-slate-200 font-bold">{currentStepIdx?'이어 할 동작':'첫 동작'}: {currentStep.title}</p>
          {isTimerRunning
            ?<button type="button" className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm" onClick={()=>{unlockAudio();setCountdown(0);}} data-expression-skip data-step-next>준비 완료 (건너뛰기)</button>
            :<><p role="status">안내가 멈췄어요. 주변을 확인한 뒤 ‘계속 진행’을 눌러요.</p><button data-step-next onClick={()=>setIsTimerRunning(true)}>계속 진행</button></>}
        </div>
      )}

      {/* 2. 본 활동 단계: 지금 할 동작을 맨 위에 크게 보여 준다. */}
      {phase === 'active' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <section className="expression-now bg-slate-900/90 border border-purple-500/30 rounded-3xl p-5 shadow-2xl" aria-label="지금 할 동작">
            <div className="expression-now-head">
              <span className="expression-selected px-3 py-1 rounded-xl font-black text-sm">{game.repeatPerGroup?`${groupRound}번째 모둠 · `:''}단계 {currentStep.stepNum} / {game.steps.length}</span>
              <h3 ref={title} tabIndex={-1} data-play-title className="font-black text-lg sm:text-xl text-white">{currentStep.title}</h3>
              <span className="expression-now-timer" aria-label={`남은 시간 ${timeLeft}초`}>⏱️ {timeLeft}초</span>
              <button type="button" onClick={() => setIsTimerRunning(p => !p)} className="expression-now-pause" data-step-next={isTimerRunning?undefined:''}>{isTimerRunning ? '일시정지' : '계속 진행'}</button>
            </div>
            <span className="expression-time-bar" aria-hidden="true"><i style={{width:`${Math.max(0,Math.min(100,timeLeft/stepTotal*100))}%`}}/></span>
            <div className={showPoses||game.joinChart?'expression-now-body has-visual':'expression-now-body'}>
              {!showPoses&&!game.joinChart&&!smallMovement&&<ActivityMoveFigure text={bigCue} size={120} className="expression-move-figure"/>}
              <p className="expression-cue" aria-live={voiceOn&&!withVideo&&canSpeak()?'off':'polite'}><KeepTogether>{bigCue}</KeepTogether></p>
              {showPoses&&<ExpressionPoseCards set={game.poses!} step={currentStepIdx}/>}
              {game.joinChart&&<JoinOrderChart step={currentStepIdx}/>}
            </div>
            {!isTimerRunning&&<p role="status" className="expression-now-paused">안내가 멈췄어요. 주변을 확인한 뒤 ‘계속 진행’을 눌러요.</p>}
            {compact
              ? <details className="expression-now-detail"><summary>자세한 동작 설명</summary><p>{smallMovement?`‘${currentStep.title}’의 모양·방향·빠르기를 자기 자리에서 작은 팔·손 동작으로 표현해요. 앉아서도 같은 표현 목표를 선택해요.`:currentStep.guide}</p><p><Sparkles className="inline w-4 h-4" aria-hidden="true"/> {smallMovement?'앉거나 작은 팔·손 동작을 골라도 같은 표현 목표예요. 불편하면 멈추고 쉬어요.':currentStep.actionTip}</p></details>
              : <div className="expression-now-detail"><p>{smallMovement?`‘${currentStep.title}’의 모양·방향·빠르기를 자기 자리에서 작은 팔·손 동작으로 표현해요.`:currentStep.guide}</p><p><Sparkles className="inline w-4 h-4" aria-hidden="true"/> <strong>도움말:</strong> {smallMovement?'불편하면 멈추고 쉬어요.':currentStep.actionTip}</p></div>}

            {/* 단계 이동 제어 바 */}
            <div className="expression-step-controls flex items-center justify-between flex-wrap gap-2 pt-3">
              <button
                type="button"
                disabled={currentStepIdx === 0}
                onClick={handlePrevStep}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-1 ${
                  currentStepIdx === 0
                    ? 'bg-slate-950 text-slate-700 cursor-not-allowed'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <ChevronLeft className="w-4 h-4" /> 이전 단계
              </button>
              {game.repeatPerGroup&&lastStep&&<button type="button" onClick={nextGroup} className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-black">다음 모둠 보여 주기 · {groupRound}모둠 끝</button>}
              <button
                type="button"
                onClick={handleNextStep}
                data-step-next="confirm"
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-black shadow-md flex items-center gap-1 active:scale-95 transition-all"
              >
                <span>{lastStep ? (game.repeatPerGroup?'모든 모둠 끝 · 돌아보기':autoRecord?'마치기':'활동 마치고 돌아보기') : '다음 단계'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* 유튜브 영상 연계 플레이어 (영상 정보가 있는 게임) */}
          {game.videoInfo && useVideo && (
            <YouTubeExpressionPlayer
              initialVideoId={game.videoInfo.videoId}
              videoTitle={game.videoInfo.title}
              defaultBpm={game.videoInfo.defaultBpm || 100}
              paused={!isTimerRunning||classroomPaused}
              onPlaybackChange={playbackChange}
              allowChange={!new URLSearchParams(window.location.search).get('room')}
            />
          )}
          {game.videoInfo&&useVideo&&followVideo&&!videoPlaying&&<p role="status" className="activity-brief">영상 재생을 기다려요. 영상이 막히면 아래 ‘설정’에서 영상을 끄고 {game.poses?'그림 카드와 ':''}박자 소리로 진행해요.</p>}
          {game.sound&&!(game.videoInfo&&useVideo)&&<ExpressionSoundPlayer sound={game.sound} step={currentStepIdx} running={isTimerRunning&&!classroomPaused} busy={busy}/>}
          <ActivityProgress steps={game.steps.map(step=>step.title)} current={currentStepIdx} results={game.steps.slice(0,currentStepIdx).map(()=>'complete')}/>
        </div>
      )}

      {/* 설정 서랍: 진행에 꼭 필요하지 않은 것은 여기에 모은다. */}
      {(phase==='countdown'||phase==='active')&&<details className="expression-settings">
        <summary>설정 · 활동 정보, 앉아서 하기{game.videoInfo?', 영상':''}, 신호 속도</summary>
        {rules&&phase==='active'&&rules}
        <label className="activity-brief"><input type="checkbox" checked={smallMovement} onChange={e=>setSmallMovement(e.target.checked)}/>앉아서 또는 작은 팔·손 동작으로 표현하기</label>
        {game.videoInfo&&<div className="activity-brief"><p>영상은 YouTube 외부 플레이어로 연결돼요. 영상 없이 {game.poses?'그림 카드와 ':''}박자 소리로도 할 수 있어요.</p><button onClick={()=>{setUseVideo(v=>!v);setVideoPlaying(false);}}>{useVideo?'영상 끄고 '+(game.poses?'그림 카드로':'글 안내로'):'영상 켜기 · YouTube 연결'}</button><label><input type="checkbox" checked={followVideo} onChange={e=>setFollowVideo(e.target.checked)}/>영상의 재생·멈춤에 활동 시간을 맞추기</label></div>}
        <ActivityCueControls pace={pace} compact={compact} onPace={value=>{setTimeLeft(t=>Math.ceil(t*value/pace));setPace(value);}} onCompact={setCompact} paceDisabled={isTimerRunning}/>
        <p className="activity-brief">기기는 놓고 개인 공간에서 표현해요. 이동·접촉·점프를 해야만 참여한 것으로 기록되는 활동은 아니에요.</p>
      <div className="bg-slate-900/90 border border-purple-500/30 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-2xl shadow-lg shrink-0">
            {game.emoji}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black text-white truncate"><KeepTogether>{game.name}</KeepTogether></h2>
              <button
                type="button"
                onClick={() => setShowAchievementModal(true)}
                className="min-h-[44px] px-3 py-1 rounded-lg bg-purple-950/80 hover:bg-purple-900 border border-purple-700/60 text-[14px] font-mono font-bold text-purple-300 flex items-center gap-1 transition-colors"
                title="성취기준 상세 보기"
              >
                <Info className="w-2.5 h-2.5" />
                <span>{achievementLabel(game.achievement.code)}</span>
              </button>
              <span className={`text-[14px] px-2 py-0.5 rounded-md font-bold border ${
                game.playMode === '협동'
                  ? 'bg-amber-950/80 text-yellow-200 border-amber-800/60'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}>
                {game.playMode === '협동' ? '🤝 협동 활동' : '👤 개인 활동'}
              </span>
            </div>
            <p className="text-sm text-slate-400 truncate mt-0.5">{game.desc}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[14px] bg-slate-950/60 px-3 py-1 rounded-xl border border-slate-800">
          <span className="text-slate-400">지원:</span>
          {game.devices.includes('스마트폰') && <span title="스마트폰">📱</span>}
          {game.devices.includes('태블릿 PC') && <span title="태블릿 PC">📟</span>}
          {game.devices.includes('데스크톱 PC') && <span title="데스크톱 PC">🖥️</span>}
        </div>
      </div>

      </details>}

      {/* 4. 자기·짝 돌아보기(별점) 단계 */}
      {phase === 'rubric' && !autoRecord && (
        <div className="expression-rubric bg-slate-900/90 border border-purple-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 animate-in fade-in duration-200">
          <div className="text-center pb-4 border-b border-slate-800 space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-950 text-purple-300 text-sm font-bold border border-purple-800 mb-2">
              <Award className="w-3.5 h-3.5" /> 별점으로 돌아보기
            </div>
            <h3 ref={title} tabIndex={-1} data-play-title className="text-xl font-black text-white">표현 활동 돌아보기</h3>
            <p className="text-sm text-slate-300">
              오늘 표현한 느낌을 돌아보고 별점을 골라요.
            </p>
          </div>

          <fieldset className="activity-brief"><legend>참여한 단계 · 쉰 단계만 끄세요</legend>{skippedQuickly>0&&<p className="text-sm text-amber-200">몇 초 만에 넘긴 {skippedQuickly}개 단계는 '쉬었음'으로 꺼 두었어요. 실제로 했다면 켜 주세요.</p>}{game.steps.map((step,i)=><label key={i}><input type="checkbox" checked={performed.includes(i)} onChange={e=>markPerformed(i,e.target.checked)}/>{step.title} · {performed.includes(i)?'참여했어요':'쉬었음'}</label>)}</fieldset>
          {/* 별점 기준 목록 */}
          <div className="space-y-4">
            {performed.length>0&&assessment.map((item, idx) => (
              <div key={idx} className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h4 className="font-black text-sm text-purple-300">{item.criterion}</h4>
                    <p className="text-sm text-slate-400">{item.desc}</p>
                  </div>
                  <div className="expression-stars flex gap-1">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        aria-label={`${item.criterion} ${star}점`}
                        aria-pressed={ratings[idx] === star}
                        type="button"
                        onClick={() => {
                          const next = [...ratings];
                          next[idx] = star;
                          setRatings(next);
                        }}
                        className="w-11 h-11 shrink-0 inline-flex items-center justify-center hover:scale-110 transition-transform"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= ratings[idx]
                              ? 'text-yellow-300 fill-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 성찰 한마디 */}
          <div className="space-y-2">
            <label className="block text-sm font-bold text-slate-300">
              ✍️ 느낀 점 한 줄 (쓰지 않아도 돼요)
            </label>
            <input
              type="text"
              maxLength={500}
              value={selfReflection}
              onChange={e => setSelfReflection(e.target.value)}
              placeholder="예: 비를 작게 표현하니 재미있었어요!"
              className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-2xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
            />
          </div>

          <p role="status" className="text-sm text-purple-300">{performed.length?'별점을 모두 고르면 결과를 볼 수 있어요. 별점은 자기·짝의 감상이에요.':'모든 단계를 쉬었다면 별점 없이 쉬었음으로 기록해요.'}</p>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleFinishRubric}
              data-step-next
              disabled={!ratingsReady}
              className="game-stage-primary px-8 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-lg active:scale-95 transition-all flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trophy className="w-4 h-4" />
              <span>{performed.length?'돌아보기 마치고 결과 보기':'쉬었음으로 기록하기'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. 최종 결과 리포트 단계 */}
      {phase === 'result' && (
        <div className="bg-slate-900/90 border border-emerald-500/40 rounded-3xl p-8 shadow-2xl text-center space-y-6 animate-in zoom-in-95 duration-200">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 mx-auto flex items-center justify-center text-4xl shadow-xl">
            🏆
          </div>

          <div>
            <h3 className="text-2xl font-black text-white">표현 활동을 마쳤어요</h3>
            <p className="text-sm text-slate-400 mt-1">
              {withParticle(game.name,'을를')} 참여한 단계를 확인하고 감상을 남겼습니다.
            </p>
          </div>

          {/* 점수 및 기록 카드 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto text-center">
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
              <div className="text-sm text-slate-400 font-bold">직접 감상</div>
              <div className="text-2xl font-black text-yellow-300 mt-1">
                {(ratings.length?Math.round((ratings.reduce((a, b) => a + b, 0) / (ratings.length * 5)) * 100):0)}점
              </div>
            </div>
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
              <div className="text-sm text-slate-400 font-bold">활동 시간</div>
              <div className="text-2xl font-black text-cyan-400 mt-1">
                {totalElapsedTime}초
              </div>
            </div>
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
              <div className="text-sm text-slate-400 font-bold">성취기준</div>
              <div className="text-sm font-mono font-bold text-purple-400 mt-2">
                {achievementLabel(game.achievement.code)}
              </div>
            </div>
          </div>

          {/* 한 줄 성찰 출력 */}
          {selfReflection.trim()&&<div className="bg-purple-950/30 p-4 rounded-2xl border border-purple-500/20 max-w-lg mx-auto text-left">
            <div className="text-[14px] font-bold text-purple-300 mb-1">느낀 점:</div>
            <p className="text-sm text-slate-200 italic">&ldquo;{selfReflection}&rdquo;</p>
          </div>}

          {/* 재도전 및 나가기 */}
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                completedRef.current = false;
                setTotalElapsedTime(0);
                stepSecondsRef.current=[];setSkippedQuickly(0);
                setRatings(expressionAssessment(game.steps,game.rubric,allSteps()).map(()=>0));setPerformed(allSteps());setGroupRound(1);
                setSelfReflection('');
                setIsTimerRunning(true);
                setPhase('countdown');
                setCountdown(3);
                setCurrentStepIdx(0);
                setTimeLeft(Math.ceil((game.steps[0]?.durationSeconds||30)*pace));
              }}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm transition-colors flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 다시 하기
            </button>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="game-stage-primary px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-sm shadow-md transition-colors"
              >
                홈 화면으로 이동
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
