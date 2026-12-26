import {useCallback,useEffect,useMemo,useReducer,useRef,useState} from 'react';
import {createFunState,cueIntervalMs,frozen,isFinalCountdown,reduceGated,secondsLeft,comboFull,type FunCommand,type FunCommandGate,type FunHooks,type FunState,type FunTiming,type SurpriseAllowance} from '../../../domain/funLoop';
import {createFunCommandBus,keyToFunCommand,type ExternalFunCommand,type FunCommandBus} from '../../../application/funCommandBus';
import {STEP_HOLD_MS,holdStepKeys} from '../../../application/stepKeys';
import {isLessonConfirming} from '../todayLessonActivity';
import {isRemotePanelOpen} from './remotePanelState';
import {shouldIgnoreRemoteNext} from './remoteNextGuard';
import {holdBgm,sfxCheer,sfxCoin,sfxFanfare,sfxGo,sfxStop,sfxSuccess,sfxSurprise,sfxTimerTick} from '../../../application/soundEffects';

export interface FunEngineOptions {
 teams:number;timing:FunTiming;seed:number;
 /** true면 키보드 단축키를 받는다(진행 화면에서만). */ keyboard:boolean;
 /** 목표를 이루면 true(엔진이 2.5초 승리 연출 뒤 결과로 넘긴다). */ isComplete?:(s:FunState)=>boolean;
 sound?:boolean;
 /** 음성 안내가 마지막 초를 읽는지(읽으면 째깍은 작게). */ voiceCounts?:()=>boolean;
 /** 지금까지 이룬 큰일의 수(보스 물리치기·빙고 줄). 늘어나면 점수 소리 대신 박수를 낸다. */ milestone?:(s:FunState)=>number;
 /** 콤보 게이지를 보여 주는 놀이만 true: 게이지가 꽉 찬 순간을 소리로 알린다. */ comboSound?:boolean;
 /** 지금 신호의 이름. 신호가 바뀌는 순간에는 째깍을 내지 않는다(신호 말이나 손뼉과 겹치지 않게). */ cueName?:()=>string;
 /** 게임 화면 바깥(대표 게임 화면)이 가진 버스를 쓰면, 판이 바뀌어도 리모컨 연결이 이어진다. */
 bus?:FunCommandBus;
 /** 점수·이벤트 명령 문지기(게임 규칙). 버튼·키보드·리모컨 모두 같은 규칙을 지난다. */
 gate?:FunCommandGate;
 /** 이 게임에서 쓰는 깜짝 이벤트. */ surprises?:SurpriseAllowance;
 /** 본게임을 이만큼도 하지 않고 끝내면 연습만 한 판으로 본다(createFunState). */ minMainMs?:number;
 /** 점수판을 고를 수 있거나 없는 놀이만 정한다(createFunState). */ scoreboard?:FunState['scoreboard'];
 /** 답을 늦게 보여 주는 신호인지. */ lateAnswer?:FunHooks['lateAnswer'];
 /** 새로고침 이어 하기: 저장해 둔 상태에서 시작한다(restoreFunState로 검사한 값). */ initialState?:FunState;
 /** 지금 신호만 다른 길이로 보여 줄 때(초). 없으면 게임 기본 간격. */ cueSeconds?:FunHooks['cueSeconds'];
 /** 안내하는 말이 나오는 중인지. 그동안 다음 신호와 예약된 깜짝 이벤트가 잠깐 기다린다(말이 잘리거나 지난 신호를 뒤늦게 읽지 않게). */ speaking?:()=>boolean;
 /** 단계가 거의 끝나도 꼭 보여 줄 다음 신호인지. */ mustShow?:FunHooks['mustShow'];
 /** 이 신호를 시작하려면 남아 있어야 하는 시간(초). */ roomSeconds?:FunHooks['roomSeconds'];
 /** 얼음·말 기다리는 동안 단계 시계도 멈추는 놀이인지. */ wholeTurns?:boolean;
 /** 지금 신호에 맞지 않는 깜짝 이벤트는 미룬다. */ allowsEvent?:FunHooks['allowsEvent'];
}
/** Space나 발표용 리모컨(PageDown)을 한 번 누른 뒤 이 시간 안에 한 번 더 눌러야 본게임·마지막 승부를 넘긴다. */
export const SKIP_CONFIRM_MS=3000;
const isSkipPhase=(p:FunState['phase'])=>p==='play'||p==='climax';
/** 이 안의 버튼은 Space가 버튼 자체를 누른다. 그 밖(무대의 선생님 버튼 등)에서는 Space가 늘 '다음'이다. */
/** 음성 설정·리모컨 창·리모컨 막대(📱 휴대폰 리모컨·← 목록)·일시정지 덮개 */
const NATIVE_SPACE_ZONES='.tv-voice,.fun-remote-panel,.fun-dock,.fun-paused';
type Action={kind:'cmd';cmd:FunCommand}|{kind:'reset';state:FunState};
/** 소리를 가르는 데 필요한 것만 모은 값. */
export interface FunSoundCheck {voiceCounts:boolean;milestoneUp:boolean;completed:boolean;comboSound:boolean;cueChanged:boolean}
const FUN_FX={sfxCheer,sfxCoin,sfxFanfare,sfxGo,sfxStop,sfxSuccess,sfxSurprise,sfxTimerTick};
/**
 * 상태가 바뀔 때 내는 소리 하나를 고른다. 한 순간에 하나만: 단계 > 깜짝 이벤트 > 큰일 > 점수 > 째깍.
 * (결과만 '끝' 호루라기 뒤에 결과 발표 가락을 이어 낸다.)
 */
export function playFunSounds(p:FunState,state:FunState,c:FunSoundCheck,fx:typeof FUN_FX=FUN_FX){
 const {sfxCheer,sfxCoin,sfxFanfare,sfxGo,sfxStop,sfxSuccess,sfxSurprise,sfxTimerTick}=fx;
 if(p.phase!==state.phase){if(state.phase==='result'){sfxStop();sfxFanfare(1.3);}else if(state.phase!=='demo')sfxGo();return;}
 if(state.event&&state.event.seq!==p.event?.seq){sfxSurprise(state.event.kind);return;}
 if(c.completed||c.milestoneUp){sfxCheer();return;}
 if(c.comboSound&&(state.specials>p.specials||(comboFull(state)&&!comboFull(p)))){sfxSuccess();return;}
 // 점수를 빼는 정정에는 소리를 내지 않는다(틀린 팀을 드러내지 않게).
 if(state.scores.some((v,i)=>v>(p.scores[i]??0))){sfxCoin();return;}
 const left=secondsLeft(state);
 // 9~6초는 늘 작게. 10초와 5~1초는 음성이 수를 읽지 않을 때만 또렷하게.
 if(isFinalCountdown(state)&&left!==secondsLeft(p)&&!c.cueChanged)sfxTimerTick(left,c.voiceCounts||(left<10&&left>5));
}
/** 움직임 줄이기 설정이면 시범을 저절로 넘기지 않는다. */
export const prefersReducedMotion=()=>typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * 대표 게임 엔진 훅: 시간(tick), 명령 버스, 키보드, 소리, 승리 판정을 맡는다.
 * 화면은 state를 그리고 dispatch로 명령을 보낸다. 리모컨도 같은 버스로 들어온다.
 */
export function useFunEngine(opts:FunEngineOptions){
 const restored=useRef(opts.initialState);
 const initial=useMemo(()=>restored.current??createFunState({teams:opts.teams,timing:opts.timing,seed:opts.seed,holdDemo:prefersReducedMotion(),surprises:opts.surprises,minMainMs:opts.minMainMs,scoreboard:opts.scoreboard}),[opts.teams,opts.timing,opts.seed,opts.surprises,opts.minMainMs,opts.scoreboard]);
 const gateRef=useRef(opts.gate);gateRef.current=opts.gate;
 const hooksRef=useRef<FunHooks>({});hooksRef.current={lateAnswer:opts.lateAnswer,cueSeconds:opts.cueSeconds,allowsEvent:opts.allowsEvent,mustShow:opts.mustShow,roomSeconds:opts.roomSeconds,wholeTurns:opts.wholeTurns};
 // 문지기는 reducer 안에서 지난다: 같은 순간에 들어온 명령도 늘 최신 상태로 판정한다.
 const reducer=useCallback((s:FunState,a:Action)=>a.kind==='reset'?a.state:reduceGated(s,a.cmd,gateRef.current,hooksRef.current),[]);
 const [state,send]=useReducer(reducer,initial);
 const optsRef=useRef(opts);optsRef.current=opts;
 const bus=useMemo(()=>opts.bus??createFunCommandBus(),[opts.bus]);
 const stateRef=useRef(state);stateRef.current=state;
 const dispatch=useCallback((cmd:ExternalFunCommand)=>{
  const s=stateRef.current;
  // '일시정지'는 이미 멈춰 있으면 다시 시작으로 바꾼다(키보드 P·리모컨 한 버튼).
  if(cmd.type==='pause'&&s.paused){send({kind:'cmd',cmd:{type:'resume'}});return;}
  send({kind:'cmd',cmd});
 },[]);
 const reset=useCallback(()=>send({kind:'reset',state:createFunState({teams:opts.teams,timing:opts.timing,seed:opts.seed+1,scoreboard:opts.scoreboard})}),[opts.teams,opts.timing,opts.seed,opts.scoreboard]);

 // 명령 버스: TV 버튼·키보드·리모컨이 모두 여기로 들어온다.
 // '다음 활동으로 갈까요?' 확인 창이 떠 있는 동안에는 리모컨 명령을 받지 않는다(창 뒤에서 게임이 다시 움직이지 않게).
 // 휴대폰 '다음'은 단계가 바뀐 직후·바로 앞 '다음' 직후(REMOTE_NEXT_GUARD_MS)에 오면 버린다: 두 번 눌러 한 단계를 건너뛰지 않게.
 // 리모컨 '다음'은 TV 쪽 '한 번 더 누르면' 확인과 섞이지 않는다(리모컨은 휴대폰에서 따로 묻는다).
 const phaseChangedAt=useRef(-Infinity),lastRemoteNext=useRef(-Infinity),seenPhase=useRef(state.phase);
 if(seenPhase.current!==state.phase){seenPhase.current=state.phase;phaseChangedAt.current=performance.now();}
 useEffect(()=>bus.subscribe((cmd,source)=>{
  if(source==='remote'&&isLessonConfirming())return;
  if(source==='remote'&&cmd.type==='next'){
   const now=performance.now();
   if(shouldIgnoreRemoteNext(now,lastRemoteNext.current,phaseChangedAt.current))return;
   lastRemoteNext.current=now;
  }
  dispatch(cmd);
 }),[bus,dispatch]);

 // 시간: 250ms마다 실제 흐른 시간만큼 tick.
 useEffect(()=>{
  let last=performance.now();
  const id=window.setInterval(()=>{const now=performance.now();send({kind:'cmd',cmd:{type:'tick',ms:now-last,speaking:optsRef.current.speaking?.()??false}});last=now;},250);
  return ()=>window.clearInterval(id);
 },[]);

 // 화면을 벗어나면 멈춘다(돌아와서 선생님이 다시 시작).
 useEffect(()=>{
  const onHide=()=>{if(document.visibilityState==='hidden'&&!['demo','result'].includes(stateRef.current.phase))send({kind:'cmd',cmd:{type:'pause'}});};
  document.addEventListener('visibilitychange',onHide);return ()=>document.removeEventListener('visibilitychange',onHide);
 },[]);

 // 본게임·마지막 승부에서 Space(다음)를 한 번 누른 상태. 화면이 '한 번 더 누르면 넘어가요'를 보여 준다.
 const [skipArmed,setSkipArmed]=useState(false);
 const armed=useRef(false),armedAt=useRef(0),armTimer=useRef<number|undefined>(undefined);
 const disarm=useCallback(()=>{window.clearTimeout(armTimer.current);armed.current=false;setSkipArmed(false);},[]);
 const arm=useCallback(()=>{window.clearTimeout(armTimer.current);armed.current=true;armedAt.current=performance.now();setSkipArmed(true);armTimer.current=window.setTimeout(()=>{armed.current=false;setSkipArmed(false);},SKIP_CONFIRM_MS);},[]);

 // 키보드: Space·PageDown(발표용 리모컨) 다음(Enter는 버튼이 아닐 때만), P 일시정지, 1~4 팀 +1(Shift −1), A 모든 팀 +1, G 황금 신호, S 필살기
 useEffect(()=>{
  if(!opts.keyboard)return;
  const onKey=(e:KeyboardEvent)=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
   const target=e.target as HTMLElement|null;
   // 결과 화면에서는 단축키를 쓰지 않는다(기록 버튼 등을 키보드로 누를 수 있게).
   if(stateRef.current.phase==='result')return;
   // Enter는 초점이 있는 버튼을 누르게 둔다. Space는 늘 '다음'이다(마우스로 버튼을 누른 뒤에도 Space로 진행).
   if(e.key==='Enter'&&target?.closest('button,a,summary'))return;
   // 음성 설정·리모컨 창·일시정지 덮개의 버튼에 초점이 있으면 Space도 그 버튼을 누른다(게임을 넘기지 않는다).
   if(e.key===' '&&target?.closest(NATIVE_SPACE_ZONES)?.contains(target.closest('button,a,summary')))return;
   const cmd=keyToFunCommand({key:e.key,shiftKey:e.shiftKey,target});
   if(!cmd)return;
   // 휴대폰 리모컨 창이 큰 신호를 가리는 동안에는 일시정지(P)만 받는다(창을 닫고 진행한다).
   if(isRemotePanelOpen()&&cmd.type!=='pause')return;
   // 일시정지 덮개가 떠 있는 동안에는 덮개 뒤에서 단계가 넘어가지 않게 '다음'을 세지 않는다. 쓰지 않은 키로 남겨, StepKeys가 덮개의 '다시 시작'을 누른다.
   if(cmd.type==='next'&&stateRef.current.paused)return;
   e.preventDefault();
   // 리모컨은 한 번 눌러도 두 번 튀는 일이 잦다: 바로 뒤의 누름은 StepKeys가 세지 않는다(한 번 눌러 본게임까지 넘어가지 않게).
   if(e.key==='PageDown')holdStepKeys();
   // 본게임·마지막 승부에서 '다음'은 판을 일찍 끝내는 키다: 한 번 누르면 알리고, 3초 안에 한 번 더 눌러야 넘어간다(리모컨의 '넘어갈까요?'와 같은 뜻).
   if(cmd.type==='next'&&isSkipPhase(stateRef.current.phase)){
    if(!armed.current){arm();return;}
    disarm();
   }
   bus.dispatch(cmd,'key');
  };
  window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
 },[opts.keyboard,bus,arm,disarm]);
 // 단계가 바뀌면 '한 번 더' 대기를 푼다. 한 번 더 누르려던 사이에 판이 스스로 끝났으면, 그 누름이 결과 화면의 단추를 누르지 않게 남은 3초 동안(적어도 화면이 바뀐 뒤 잠깐은) 세지 않는다.
 useEffect(()=>{
  if(armed.current&&state.phase==='result'){const now=performance.now();holdStepKeys(now,Math.max(STEP_HOLD_MS,armedAt.current+SKIP_CONFIRM_MS-now));}
  disarm();
 },[state.phase,disarm]);
 useEffect(()=>disarm,[disarm]);

 // 목표 달성(보스 처치 등): 2.5초 승리 연출 뒤 결과로.
 const completeNow=!!opts.isComplete&&(state.phase==='play'||state.phase==='climax')&&opts.isComplete(state);

 // 소리(playFunSounds). 화면의 음성 안내는 이 훅 뒤에서 돌므로, 신호 소리가 늘 말보다 먼저 난다.
 const prev=useRef<{state:FunState;milestone:number;complete:boolean;cueName:string}|null>(null);
 useEffect(()=>{
  const o=optsRef.current,p=prev.current,now={state,milestone:o.milestone?.(state)??0,complete:completeNow,cueName:o.cueName?.()??''};
  prev.current=now;
  if(!p||o.sound===false)return;
  playFunSounds(p.state,state,{voiceCounts:o.voiceCounts?.()??false,milestoneUp:now.milestone>p.milestone,completed:now.complete&&!p.complete,comboSound:!!o.comboSound,cueChanged:now.cueName!==p.cueName});
 },[state,completeNow]);
 // 멈춘 동안과 '얼음' 동안에는 놀이 음악도 멈춘다.
 const quiet=state.paused||frozen(state);
 useEffect(()=>{holdBgm('fun-engine',quiet);return ()=>holdBgm('fun-engine',false);},[quiet]);
 useEffect(()=>{
  if(!completeNow)return;
  const id=window.setTimeout(()=>send({kind:'cmd',cmd:{type:'finish'}}),2500);
  return ()=>window.clearTimeout(id);
 },[completeNow]);

 return {state,dispatch:(cmd:ExternalFunCommand)=>bus.dispatch(cmd,'tv'),bus,reset,completeNow,skipArmed,
  secondsLeft:secondsLeft(state),cueMs:cueIntervalMs(state,state.cueLenSec??opts.cueSeconds?.(state)),finalCountdown:isFinalCountdown(state),comboFull:comboFull(state)};
}
