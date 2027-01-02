import {KeepTogether} from '../../KeepTogether';
import {MoveFigures} from '../../MoveFigure';
import {StartRules} from '../../StartRules';
import {moveHint} from '../../../../domain/moveFigures';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {useActivityPause} from '../../../../application/ActivityPauseContext';
import {fxAudible,sfxChange,sfxCountdown,sfxGo,sfxStop,unlockAudio} from '../../../../application/soundEffects';
import {useWakeLock} from '../../../../application/useWakeLock';
import {VOICE_LINES} from '../../../../application/voiceLines';
import {useFitSignal} from './useFitSignal';
import {useTvVoice} from '../../../../application/useTvVoice';
import {clearPlayResume,savePlayResume} from '../../../../application/playResume';
import type {PhoneClassResume} from '../../../../application/playResumePhone';
import {useStepFocus} from '../../../../application/useStepFocus';
import {TvVoiceToggle} from '../../TvVoiceToggle';
import {TvModeButton} from '../../DisplayButtons';
import {StartLabel} from '../../StartLabel';
import {StartPicture} from '../../StartPicture';
import {startPicture} from '../../../../domain/startPictures';
import {speechBlocked} from './teacherRun';
import {useTheme} from '../../../../application/ThemeContext';
import type {GameResultDetails} from '../../../../domain/gameResultDetails';
import type {PhonePlay as Play} from '../../../../domain/phonePlayCatalog';
import {classCueIntervalMs,classCueMs,classOutcomeResult,classPhaseMs,classRoundView,classRunOutcome,type ClassOutcome} from '../../../../domain/phoneClassMode';
import {useReportLessonActivity} from '../../todayLessonActivity';
import {classBriefChangesRule,classBriefMs,QUICK_BRIEF_MS} from '../../../../domain/phonePlayBriefs';
import {SPEECH_RATE} from '../../../../application/speechAnnouncer';
import {phoneBriefSpeech,phoneCueMoment,phoneCueSpeech,phoneRuleSpeech,phoneSeatedSpeech,phoneSetupSpeech} from '../../../../domain/phonePlaySpeech';
import {seatedPlay,withSeatedRound} from '../../../../domain/phoneTaskRules';
import {RELAY_COMPARE,RELAY_COMPARE_RULE,relayLineUp,relayPhaseMs,type SecretMove} from '../../../../domain/phonePlaySecret';
import {adaptClassicPlay,BINGO_BOARD,BINGO_ROWS_TO_WIN,bingoRows,CLASSIC_CLASS_BRIEF,CLASSIC_LADDER,groupSizeOf,ladderTop} from '../../../../domain/phonePlayClassicsMode';

/** look·compare는 몸짓 전달에만 있다: 첫 친구만 순서를 보는 단계와, 다 전한 뒤 처음 순서와 비교하는 단계. */
type Phase='rules'|'countdown'|'brief'|'look'|'active'|'compare'|'record'|'done';
export {QUICK_BRIEF_MS};
/** 규칙·과제 안내를 아직 읽는 중이면 다음 단계를 이만큼까지만 더 기다린다(끝 알림이 안 오는 기기에서 멈춰 서지 않게). */
export const VOICE_HOLD_MS=8000;
interface Props {play:Play;taskSeconds:number;seated:boolean;level:string;sound:boolean;pace:number;onLeave:()=>void;enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void;
 /** 시작 화면에서 역할 정하기를 이미 안내했으면 true: 규칙 카드에서 '준비됐어요'를 기다리지 않고 저절로 넘어간다. */ rolesReady?:boolean;/** 새로고침하기 전에 하던 과제부터 이어 한다. */ resume?:PhoneClassResume;
 /** 선생님이 이 화면 하나로 진행한다(학생 폰이 아니다). 규칙 화면은 '▶ 시작'을 누를 때까지 기다리고, 끝까지 하면 묻지 않고 기록한다. */ teacher?:boolean;
 /** 놀이를 열면 처음 보는 화면으로 쓸 때 규칙과 함께 둘 것. */ first?:ClassFirst}
/** card: 이어 하기 칸, note: 지난번 선생님 메모, more: 접어 둔 '더보기'에 넣을 것. */
export interface ClassFirst {card:ReactNode;note:ReactNode;more:ReactNode;exitLabel:string;onExit:()=>void}

/** 무엇을 · 어떻게 · 언제 끝나는지 세 줄: 다른 활동의 시작 화면과 같은 모양이다. */
export function PhoneRuleCard({rule3,className=''}:{rule3:readonly string[];className?:string}){
 return <StartRules className={`pp-rule-card ${className}`} rules={rule3}/>;
}

/** 움직임 빙고판: 다 한 칸을 눌러 지우고, 과제마다 한 줄씩 지워 세 줄을 다 지우면 빙고. */
export function MovementBingoBoard({row,done,onToggle}:{row:number;done:readonly boolean[];onToggle:(index:number)=>void}){
 const rows=bingoRows(done),left=BINGO_ROWS_TO_WIN-rows;
 return <div className="pc-bingo" data-rows={rows}>
  <div className="pc-bingo-grid" role="group" aria-label="움직임 빙고판 · 다 한 칸을 눌러 지워요">{BINGO_BOARD.flat().map((move,i)=><button key={i} type="button" aria-pressed={done[i]} data-row={Math.floor(i/3)} data-now={Math.floor(i/3)===row||undefined} onClick={()=>onToggle(i)}>{done[i]?'✔ ':''}{move}</button>)}</div>
  {rows>0&&(left>0?<p className="pc-bingo-progress" role="status">✔ {rows}줄 지웠어요 · {left}줄 더 지우면 빙고!</p>:<p className="pc-bingo-win" role="status">🎉 빙고! 세 줄을 다 지웠어요</p>)}
 </div>;
}

/** 숫자 모둠: 큰 숫자와 사람 그림으로 몇 명이 모일지 바로 보이게 한다. */
function GroupNumber({cue}:{cue:string}){
 const n=groupSizeOf(cue);if(!n)return null;
 return <div className="pc-number" aria-hidden="true"><strong>{n}</strong><span>{'🧍'.repeat(n)}</span></div>;
}

/**
 * 진화 산책: 자세는 가위바위보로 바뀌므로 사다리를 고정해 보여 준다. 단계마다 자세 그림을 붙인다.
 * 표시하는 단계(now): 반 전체는 이번 과제에서 올라갈 곳, 기기 1대는 지금 신호의 자세. 앉아서 할 때는 서서 걷는 그림을 빼요.
 */
export function EvolutionLadder({top,now=top,nowText='이번 목표',figures=true}:{top:number;now?:number;nowText?:string;figures?:boolean}){
 return <ol className="pc-ladder" aria-label="진화 단계" data-steps={top+1}>{CLASSIC_LADDER.slice(0,top+1).map((step,i)=><li key={step.name} data-now={i===now||undefined} aria-current={i===now?'step':undefined}>{figures&&<MoveFigures text={`${step.name}: ${step.pose}`} size={120} className="pc-ladder-figure"/>}<b>{i+1}. {step.name}</b><span>{step.pose}</span>{i===now&&<em>★ {nowText}</em>}</li>)}</ol>;
}

/** 동작을 번호·그림·이름으로 크게 늘어놓는다: 몸짓 전달의 처음 순서(번호 있음)와 신체 암호의 표(번호 없이 뜻을 붙임). */
export function MoveOrder({moves,label,table=false}:{moves:readonly SecretMove[];label:string;table?:boolean}){
 const items=moves.map((m,i)=><li key={i}>{!table&&<b>{i+1}</b>}<MoveFigures text={m.move} size={160}/><span>{m.move}</span>{m.meaning&&<em>= {m.meaning}</em>}</li>);
 return table?<ul className="pc-order pc-code-table" aria-label={label} data-count={moves.length}>{items}</ul>:<ol className="pc-order" aria-label={label} data-count={moves.length}>{items}</ol>;
}

/** 선생님 화면 머리글의 '화면·소리': 진행하며 잘 쓰지 않는 TV 모드·음성·밝기를 한 칸에 접어 둔다. 바깥을 누르면 접힌다. */
function ScreenTools({children}:{children:ReactNode}){
 const box=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  const away=(e:PointerEvent)=>{if(box.current?.open&&!box.current.contains(e.target as Node))box.current.open=false;};
  document.addEventListener('pointerdown',away);return ()=>document.removeEventListener('pointerdown',away);
 },[]);
 return <details ref={box} className="pc-tools"><summary>화면·소리</summary><div className="pc-tools-panel">{children}</div></details>;
}

/**
 * Whole-class mode: one teacher screen (TV or projector), children without devices.
 * The rule card comes first (it waits for the teacher when roles must be chosen), then all three tasks run in a row;
 * one tap at the end records how the class took part.
 * 선생님 화면(teacher)에서는 이 규칙 화면이 놀이의 첫 화면이다: '▶ 시작' 하나로 시작하고, 끝까지 하면 저절로 기록한다.
 */
export function PhonePlayClass({play,taskSeconds,seated,level,sound,pace,onLeave,enqueueAction,rolesReady=false,resume,teacher=false,first}:Props){
 const classroomPaused=useActivityPause();
 // 반 전체 진행 화면에는 머리글 도구 막대가 없어, 음성 단추 옆에 밝기 바꾸기 단추를 작게 둔다.
 const {isDark,toggleTheme}=useTheme();
 useWakeLock();
 // 숫자 모둠 만들기는 쉬운 방법이면 과제 제목도 쉬운 신호(둘 모둠)에 맞춘다.
 const basePlay=seatedPlay(adaptClassicPlay(play,level==='쉬운 방법',Infinity),seated);
 // 앉은 방법 한 문장이 신호를 대신하는지. 앉은 동작을 따로 정해 둔 놀이(seatedWay)는 앉아서도 과제를 그대로 한다.
 const sitting=seated&&!basePlay.seatedWay;
 // 역할·번호를 정해야 하는 놀이는 교사가 '준비됐어요'를 누를 때까지 규칙 카드에서 기다린다.
 // 시작 화면에서 이미 역할을 정하고 들어왔으면(rolesReady) 기다리지 않는다.
 const waitForTeacher=!!basePlay.setup&&!seated&&!rolesReady;
 const [phase,setPhase]=useState<Phase>('rules'),[round,setRound]=useState(Math.min(2,resume?.round??0)),[elapsed,setElapsed]=useState(0),[paused,setPaused]=useState(false),p=withSeatedRound(basePlay,round);
 const [leaving,setLeaving]=useState(false);
 // 화면을 덮는 창: 열리면 초점을 창에 두고(‘그만두기’ 단추에 두면 실수로 눌린다), Esc는 ‘그만두기’와 같다.
 const dialogRef=useRef<HTMLElement>(null);
 useEffect(()=>{dialogRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{
  if(phase==='done')return;
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented){
   e.preventDefault();
   // 펼친 '더보기'·'화면·소리'가 있으면 그것만 접는다(접으려다 놀이에서 나가지 않게).
   const open=dialogRef.current?.querySelector<HTMLDetailsElement>('details[open]');
   if(open){open.open=false;open.querySelector('summary')?.focus();}else setLeaving(true);
  }};
  document.addEventListener('keydown',key);return ()=>document.removeEventListener('keydown',key);
 },[phase]);
 // '오늘 수업' 막대가 활동 중인지 알 수 있게 알린다(활동 중에 다음 단계로 가려 하면 한 번 묻는다).
 // 규칙 화면(시작 전)에는 알리지 않아 묻지 않고, 기록 화면은 '아직 기록 전'으로 알린다. 확인 창이 떠 있는 동안에는 시간을 멈춘다.
 const pausedRef=useRef(paused);pausedRef.current=paused;
 const stopVoiceRef=useRef<()=>void>(()=>{});
 // 세 과제 가운데 두 과제를 마쳤으면 넘어갈 때 한 데까지 기록한다. 그보다 적으면 기록되지 않는다고 막대가 먼저 알린다.
 const leaveRef=useRef(()=>{}),mostlyDone=teacher&&phase!=='rules'&&phase!=='done'&&(round===2||(round===1&&phase==='compare'));
 useReportLessonActivity(phase==='rules'?null:{gameId:play.id,phase:phase==='done'?'recorded':phase==='record'?'result':'playing',...(mostlyDone?{record:()=>leaveRef.current()}:{}),
  hold:()=>{if(pausedRef.current)return false;setPaused(true);stopVoiceRef.current();return true;},
  release:()=>setPaused(false)});
 // 선생님 화면은 규칙 화면에서도 '열었지만 시작 전'이라고 알린다(시작하지 않고 넘어가면 한 것으로 남지 않는다).
 useReportLessonActivity(teacher&&phase==='rules'?{gameId:play.id,phase:'ready'}:null);
 const [bingo,setBingo]=useState<boolean[]>(()=>resume?.bingo??Array(9).fill(false));
 const moved=useRef(resume?.movedMs??0),submitted=useRef(false);
 // 무작위 신호(숫자·구석·여우)는 진행마다 새 순서로 나오되, 화면이 다시 그려져도 바뀌지 않게 한 번 정한 씨앗을 쓴다.
 const [seed]=useState(()=>resume?.seed??Math.floor(Math.random()*1e9));
 // 이어 하기는 규칙 카드를 건너뛰고 그 과제의 준비 신호부터(세 과제를 다 했으면 기록 화면부터) 시작한다.
 useLayoutEffect(()=>{if(resume)setPhase(resume.round>2?'record':'countdown');},[resume]);
 useEffect(()=>{
  if(phase==='rules')return;
  if(phase==='done'||(round===0&&phase!=='record'))clearPlayResume(play.id);
  else savePlayResume(play.id,phase==='record'?3:round,{mode:'class',seated,level,pace,sound,taskSeconds,seed,movedMs:Math.round(moved.current),bingo});
 },[play.id,phase,round,seated,level,pace,sound,taskSeconds,seed,bingo]);
 const baseCueMs=classCueMs(p.id,round)*pace,view=classRoundView(play,round,level,seated,seed,baseCueMs/1000,taskSeconds);
 // 기억 놀이는 순서의 모든 신호가 과제 시간 안에 나와야 하므로, 느린 속도여도 간격을 과제 시간에 맞춘다.
 const cueMs=classCueIntervalMs(baseCueMs,taskSeconds,view.cues.length,view.memory),cueIndex=Math.floor(elapsed/cueMs);
 const waiting=phase==='rules'&&(waitForTeacher||teacher);
 // 첫 과제만 안내를 길게 보여 주고, 2·3번 과제는 짧은 신호(2초) 뒤 바로 시작한다('바로 시작'을 과제마다 누르지 않게).
 // 순서를 외우거나 좋은 방법을 읽어야 하는 과제, 역할·규칙이 바뀌는 과제(CLASS_RULE_CHANGE_ROUNDS)는 안내 시간을 그대로 둔다.
 const quickBrief=phase==='brief'&&round>0&&!view.memory&&!view.plan&&!classBriefChangesRule(play.id,round)&&!view.secret;
 // 답이 보이면 놀이가 되지 않는 과제: 큰 글씨와 말에는 답이 없고, 순서는 첫 친구가 볼 때·비교할 때·'정답 보기'를 눌렀을 때만 그린다.
 const hiding=view.secret&&view.secret.kind!=='guess'?view.secret:null,relay=hiding?.kind==='relay'?hiding:null,passing=!!relay;
 const [peek,setPeek]=useState(false);
 const cue=view.cues[cueIndex%view.cues.length];
 const step=view.steps.length?view.steps[cueIndex%view.steps.length]:-1,ruleLine=view.rules[cueIndex%Math.max(1,view.rules.length)]??p.rule3[1];
 const together=p.players!=='혼자';
 // 시작하기 전에 정할 것. 앉아서 할 때는 서거나 흩어지라고 하지 않는다. 전하기·보내기 차례가 있는 놀이는 규칙 카드에서부터 보여 준다.
 const hasTurns=p.secret?.kind==='relay'||p.secret?.kind==='code';
 const groupLine=!together?'자리를 넓게 잡고 화면을 봐요':p.players==='짝'?`${seated?'짝끼리':'짝과 떨어져 서고,'} 1번·2번을 정해요`:`${seated?'모둠끼리':'모둠과 떨어져 서고,'} 한 사람씩 번호를 정해요`;
 // 선생님 화면에서 자리 그림을 정해 둔 놀이는 그 한 줄이 서는 자리 안내다(앉아서 할 때는 그림과 맞지 않아 쓰지 않는다).
 const spot=teacher&&!seated?startPicture(p.id):undefined;
 const lineUp=spot?.line??(relay?relayLineUp(seated):seated?groupLine:CLASSIC_CLASS_BRIEF[p.id]??groupLine);
 // 그만두기를 누른 뒤에는(leaving) 멈춤만 풀고 새 소리·말은 내지 않는다.
 const stopped=(paused&&!leaving)||classroomPaused,quiet=stopped||leaving;
 // 선생님 화면: 역할이나 번호를 정해야 하면 그 한 줄을 '▶ 시작' 바로 위에 둔다. 거기서 읽은 말은 3초를 세는 동안 되풀이하지 않는다.
 const decide=!teacher?'':p.setup&&!seated?`먼저 정해요 · ${p.setup}`:together||spot?lineUp:'';
 // 멈추거나 단계가 바뀌면 '정답 보기'를 닫는다(열어 둔 채 다음 과제로 넘어가지 않게).
 useEffect(()=>{setPeek(false);},[stopped,phase,round]);
 // 순서를 보다가 멈췄으면(아직 덜 돌아섰을 때 등) 이어서 할 때 처음부터 다시 보여 준다.
 useEffect(()=>{if(stopped&&phase==='look')setElapsed(0);},[stopped,phase]);
 // 놀이 101~106의 준비 안내는 3초 카운트다운에만 두면 금방 사라지므로, 진행하는 동안 작은 글씨로 계속 보여 준다.
 const setupHint=seated?undefined:CLASSIC_CLASS_BRIEF[p.id];
 // 음성 안내는 대표 게임과 같은 TV 음성 설정(🔊 단추)을 따른다. 멈춤 중에는 읽지 않는다.
 const voice=useTvVoice({paused:stopped});
 const {say,stop:stopVoice,busy}=voice;
 stopVoiceRef.current=stopVoice;
 // 멈춘 채 그만두면 안내기가 '멈춤'으로 남아 다음 화면이 말을 못 한다. 멈춤을 풀고(위 useTvVoice) 나서 나간다.
 const gone=useRef(false),leave=phase==='rules'&&first?first.onExit:onLeave;
 useEffect(()=>{if(leaving&&!gone.current){gone.current=true;leave();}},[leaving,leave]);
 // 읽는 말은 화면 글과 따로 만든다(phonePlaySpeech): '첫 번째! …'처럼 말하고, 좋은 방법과 앉은 방법은 첫 과제에서 한 번만 읽는다.
 const briefLine=phoneBriefSpeech(p,round,{seated:sitting,order:view.memory?view.reveal:[],plan:!!view.plan,secret:hiding?.say});
 const readAll=voice.prefs.talk==='all',seatedLine=phoneSeatedSpeech(p);
 const ruleLineSpoken=`${phoneRuleSpeech(p,{all:readAll,seated})}${waitForTeacher&&p.setup?` ${phoneSetupSpeech(p.setup)}`:''}`;
 // 음성을 켰으면 안내 문장을 다 읽을 때까지 과제를 시작하지 않는다(첫 신호가 읽던 안내를 끊지 않게).
 const voiceOn=voice.prefs.on&&(voice.status==='ok'||voice.status==='unknown');
 const relayMs=relay?relayPhaseMs(phase,round,taskSeconds,relay.order.length,pace):null;
 const baseMs=relayMs??(quickBrief?QUICK_BRIEF_MS:classPhaseMs(phase,taskSeconds,view.memory||!!view.plan||!!view.secret));
 const duration=phase==='brief'?classBriefMs(baseMs,briefLine,voiceOn?{on:true,rate:SPEECH_RATE[voice.prefs.rate]}:null):baseMs;
 // 규칙·과제 안내(긴 문장)는 차분하게, 신호는 보통으로 읽는다.
 const explain=useCallback((text:string)=>say(text,{long:true,tone:'calm',after:true}),[say]);

 // 기록 화면에는 '이어서 하기'가 없으므로 다른 탭에 다녀와도 멈춤으로 두지 않는다(마무리 말이 막히지 않게).
 useEffect(()=>{const hide=()=>{if(document.hidden){if(phase!=='record'&&phase!=='done')setPaused(true);stopVoice();}};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[stopVoice,phase]);
 // 이 진행에서 이미 읽은 말. 앉은 방법은 과제 안내에서 읽으므로 신호 때 다시 읽지 않는다.
 const heard=useRef(new Set<string>()),turn=useRef<{index:number;cue:string;running:boolean}|null>(null);
 // 안내를 아직 읽는 중이면 끝나기 바로 앞에서 기다린다. 기다린 시간은 단계가 바뀌면 다시 센다.
 const elapsedRef=useRef(elapsed),held=useRef(0);elapsedRef.current=elapsed;
 useEffect(()=>{held.current=0;},[phase,round]);
 useEffect(()=>{
  if(phase==='record'||phase==='done'||quiet||waiting)return;
  let last=performance.now();
  const timer=window.setInterval(()=>{const now=performance.now(),delta=now-last;last=now;if(document.hidden)return;if(phase==='active'||phase==='compare')moved.current+=delta;
   const reading=voiceOn&&(phase==='rules'||phase==='brief'||phase==='compare')&&held.current<VOICE_HOLD_MS&&busy();
   if(reading&&elapsedRef.current+delta>=duration){held.current+=delta;setElapsed(n=>n>=duration?n:duration-1);}
   else setElapsed(n=>Math.min(duration,n+delta));},100);
  return()=>window.clearInterval(timer);
 },[phase,quiet,duration,waiting,voiceOn,busy]);
 // 마지막 과제까지 마쳤다: 선생님 화면은 묻지 않고 바로 기록하고, 학생 폰은 어떻게 참여했는지 고르게 한다(아래에서 채운다).
 const finishRun=useRef<()=>void>(()=>{});
 // Phase changes: rules → countdown → (brief → active) × 3 → record. 몸짓 전달은 (brief → look → active → compare) × 3.
 useEffect(()=>{
  // 기록 화면은 시간이 없는 단계다(길이 0). 여기서 돌아가지 않으면 방금 시작한 마무리 말을 아래에서 끊는다.
  if(phase==='record'||phase==='done'||quiet||waiting||elapsed<duration)return;
  // 아직 읽는 중에 넘어왔으면('바로 시작'을 눌렀거나 8초를 다 기다림) 말을 끊는다. 앉은 방법을 읽다 끊었으면 시작할 때 다시 읽는다.
  if(phase!=='active'&&busy()){if(phase==='brief')heard.current.delete(seatedLine);stopVoice();}
  if(phase==='rules'){setElapsed(0);setPhase('countdown');}
  else if(phase==='countdown'){setElapsed(0);setPhase('brief');}
  else if(phase==='brief'){setElapsed(0);setPhase(passing?'look':'active');}
  else if(phase==='look'){setElapsed(0);setPhase('active');}
  else if(phase==='compare'){setElapsed(0);if(round<2){setRound(round+1);setPhase('brief');}else finishRun.current();}
  else if(phase==='active'){
   stopVoice();if(sound)sfxStop();setElapsed(0);
   // 끝 호루라기가 나지 않으면(효과음 끔) 말로 멈추게 한 뒤 다음 과제를 안내한다.
   if(passing){if(voiceOn&&!(sound&&fxAudible()))say(VOICE_LINES.stop,{priority:true});setPhase('compare');}
   else if(round<2){if(voiceOn&&!(sound&&fxAudible()))say(VOICE_LINES.stop,{priority:true});setRound(round+1);setPhase('brief');}else finishRun.current();
  }
 },[phase,elapsed,duration,quiet,waiting,round,sound,voiceOn,say,stopVoice,busy,seatedLine,passing]);
 // 소리와 말: 규칙 한 문장 → 준비 똑·똑·똑 → '첫 번째! …' → 시작 호루라기와 신호 → 끝 호루라기. 한순간에는 소리를 하나만 낸다.
 // 이어 할 판이 있으면 '이어서'를 고르기 전에는 읽지 않는다. 브라우저가 아직 말을 막으면 처음 누른 때 읽는다('▶ 시작'을 눌렀으면 바로 센다).
 const choosing=!!first?.card;
 useEffect(()=>{
  if(phase!=='rules'||resume||quiet||choosing)return;
  if(!teacher||!speechBlocked()){explain(ruleLineSpoken);return;}
  const go=(e:MouseEvent)=>{if(!(e.target as Element|null)?.closest?.('.pc-go,.pc-leave'))explain(ruleLineSpoken);};
  document.addEventListener('click',go,{once:true});return ()=>document.removeEventListener('click',go);
 },[phase,quiet,explain,ruleLineSpoken,resume,teacher,choosing]);
 const left=Math.max(0,Math.ceil((duration-elapsed)/1000)),knock=useRef(0);
 useEffect(()=>{
  if(phase!=='countdown'){knock.current=0;return;}
  if(quiet||left<1||left===knock.current)return;
  // 규칙을 읽던 중에 넘어왔으면 말을 끊고 센다(숫자 소리와 말이 겹치지 않게). 숫자는 읽지 않는다.
  if(!knock.current&&busy())stopVoice();
  knock.current=left;if(sound)sfxCountdown();
 },[phase,quiet,left,sound,busy,stopVoice]);
 useEffect(()=>{if(phase==='brief'&&!quiet&&explain(briefLine)&&sitting&&round===0)heard.current.add(seatedLine);},[phase,quiet,explain,briefLine,sitting,round,seatedLine]);
 useEffect(()=>{if(phase==='compare'&&!quiet)explain(`${RELAY_COMPARE}.`);},[phase,quiet,explain]);
 // 과제 시간이 다 된 순간에 새 신호 차례가 겹치면, 끝 호루라기만 내고 그 신호는 읽지 않는다.
 const over=elapsed>=duration;
 useEffect(()=>{
  if(phase!=='active'){turn.current=null;return;}
  if(over)return;
  const last=turn.current;
  if(quiet||document.hidden){if(last)last.running=false;return;}
  const started=!last?.running;
  if(!started&&last?.index===cueIndex)return;
  turn.current={index:cueIndex,cue,running:true};
  if(started&&sound)sfxGo();
  const moment=phoneCueMoment({play:p,cue,seated:sitting,previous:last?.cue,started,resumed:started&&!!last,voiceOn,sound:sound&&fxAudible(),all:readAll,heard:text=>heard.current.has(text)});
  if(moment.say){if(say(moment.say,moment.cue?{cue:true}:{}))heard.current.add(moment.say);}
  else if(moment.clap)sfxChange();
 },[phase,quiet,over,cueIndex,cue,sound,say,p,sitting,voiceOn,readAll]);

 const record=(outcome:ClassOutcome)=>{
  // '수고했어요!'는 기록을 받는 화면(GamePlayPage)이 말한다. 여기서는 읽던 말만 멈춰, 마무리 말이 한 번만 들린다.
  if(submitted.current||(phase!=='record'&&!teacher))return;submitted.current=true;setPhase('done');stopVoice();
  enqueueAction({payload:classOutcomeResult(p,outcome,{taskSeconds,seated,level,movedMs:moved.current,auto:phase!=='record'})});
 };
 finishRun.current=()=>{if(teacher)record(classRunOutcome(moved.current));else{setPhase('record');say(VOICE_LINES.look);}};
 leaveRef.current=()=>{if(classRunOutcome(moved.current)==='all'){clearPlayResume(play.id);record('some');}};
 const title=useRef<HTMLHeadingElement>(null);
 useStepFocus(title,`${phase}|${round}`);
 const big=stopped?'멈춤':phase==='countdown'?String(left):phase==='brief'?view.brief:phase==='compare'?RELAY_COMPARE:cue;
 const running=['brief','active'].includes(phase);
 // 낭독기에는 과제와 신호가 바뀔 때 한 번만 알린다. TV 음성이 읽어 주면 겹쳐 알리지 않는다.
 const announce=stopped||voiceOn?'':phase==='brief'?briefLine:phase==='active'?phoneCueSpeech(p,cue):phase==='compare'?RELAY_COMPARE:'';
 const classHint=moveHint(cue);
 useFitSignal(dialogRef,`${phase}|${round}|${big}|${stopped}|${seated}|${bingoRows(bingo)}|${peek}`);
 // 앞 과제에서 내려 읽던 자리가 남아 새 신호가 가려지지 않게, 단계·과제가 바뀌면 맨 위부터 보여 준다.
 useEffect(()=>{const root=dialogRef.current;root?.scrollTo(0,0);root?.querySelector('.pc-signal')?.scrollTo(0,0);},[phase,round]);
 // 판·사다리·큰 숫자처럼 그림이 함께 나오는 놀이는 큰 글씨를 줄여 한 화면에 다 들어가게 한다.
 const board=['phone-play-101','phone-play-104','phone-play-105'].includes(p.id);
 // 남은 시간은 머리글의 같은 자리에 늘 보인다(신호 칸이 길어져도 가려지지 않게).
 const timer=phase==='rules'?(waiting?'':`${left}초 뒤 시작`):phase==='countdown'?'':phase==='brief'?(quickBrief?'곧 다음 과제':`${left}초 뒤 ${relay?'보여요':'시작'}`):phase==='look'?`${left}초 동안 봐요`:phase==='compare'?`${left}초 뒤 ${round<2?'다음 과제':'마무리'}`:phase==='active'?`${left}초 남음`:'';
 // 기억 놀이: 안내·카운트다운에는 진짜 순서를, 하는 동안에는 가린 순서(006은 ?)를 보여 준다.
 const shownSequence=phase==='active'?view.sequence:view.reveal;
 // 남은 시간 막대: 과제를 하는 동안(그리고 긴 안내 동안) 줄어든다. 글을 못 읽어도 남은 시간을 알 수 있다.
 const barShown=['look','active','compare'].includes(phase)||(phase==='brief'&&!quickBrief);
 const barRatio=duration>0?Math.max(0,Math.min(1,1-elapsed/duration)):0;
 const barState=phase==='active'?(left<=10?'urgent':left<=20?'soon':'ok'):'brief';
 // 진행 단추의 글. 몸짓 전달은 단계마다 선생님이 무엇을 보고 누르는지 적는다.
 const nextLabel=relay&&phase==='brief'?`${seated?'다 감았어요':'다 돌았어요'} · 보여 주기`:relay&&phase==='look'?'외웠어요 · 시작':relay&&phase==='active'?'다 전했어요 · 비교하기'
  :phase==='rules'||phase==='brief'?'바로 시작':round<2?'다음 과제로':teacher?'마치기':'마치고 기록하기';
 // 답을 가리는 과제의 큰 칸. 동작 이름은 look·compare와 '정답 보기'에서만, 암호 표는 세 동작을 늘 똑같이 그린다.
 const secretOrder=(relay?.order??[]).map(move=>({move})),codeTable=!!hiding?.table.length;
 const secretStage=!hiding||phase==='countdown'?null:<>
  <p className="pc-task">{stopped?'잠깐 멈췄어요':phase==='brief'?`${round+1}번 과제`:phase==='look'?`${round+1}번 과제 · 첫 친구만 봐요`:phase==='compare'?`${round+1}번 과제 · 처음 순서예요`:`${round+1}번 과제 · ${p.rounds[round]}`}</p>
  {/* 멈추면 순서를 감춘다(멈춤 단추로 답이 보이지 않게). 비교할 때는 이미 보여 준 순서라, 멈추고 이야기할 수 있게 그대로 둔다. */}
  {stopped&&phase!=='compare'?<strong className="pc-cue" data-length="short">{big}</strong>
  :phase==='brief'?<>
   {!codeTable&&<span className="pc-sign" aria-hidden="true">{relay?'🙈':hiding.sign}</span>}
   <strong className="pc-cue" data-lines>{hiding.ready.map(line=><span key={line}>{line}</span>)}</strong>
   <p className="pc-rule">{hiding.readyRule}</p>
  </>:phase==='active'?<>
   {!peek&&!codeTable&&<span className="pc-sign" aria-hidden="true">{hiding.sign}</span>}
   <strong className="pc-cue" data-length={cue.length>20?'medium':'short'}>{cue}</strong>
   <p className="pc-rule">{ruleLine}</p>
   {peek&&relay&&<MoveOrder moves={secretOrder} label="처음 순서"/>}
  </>:<>
   <MoveOrder moves={secretOrder} label={phase==='look'?'기억할 순서':'처음 순서'}/>
   <strong className="pc-cue" data-length="medium">{phase==='look'?'이 순서를 기억해요':RELAY_COMPARE}</strong>
   {phase==='compare'&&<p className="pc-rule">{RELAY_COMPARE_RULE}</p>}
  </>}
  {!stopped&&codeTable&&<MoveOrder moves={hiding.table} label="암호 표" table/>}
 </>;
 const tools=<><TvModeButton className="pc-tv"/><TvVoiceToggle voice={voice} className="pc-voice"/><button type="button" className="pc-theme" aria-label={isDark?'라이트 모드로 전환':'다크 모드로 전환'} title={isDark?'라이트 모드로 전환':'다크 모드로 전환'} onClick={toggleTheme}><span aria-hidden="true">{isDark?'☀️':'🌙'}</span><span className="pc-theme-text" aria-hidden="true">{isDark?'밝게':'어둡게'}</span></button></>;
 // 이 놀이를 열어 처음 보는 규칙 화면. 여기서 나가면 놀이 밖(활동 목록·오늘 수업)으로 간다.
 const atFirst=phase==='rules'&&first;
 return <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" className="phone-play phone-class" data-phone-class={p.id} data-phase={phase} data-round={round} data-board={board||undefined} data-teacher={teacher||undefined} aria-label={`${p.name} 반 전체 진행`}>
  <header className="pc-head">{!teacher&&<p className="pp-eyebrow">반 전체 진행 · 교사 화면 1대</p>}{phase!=='done'&&!atFirst&&<button type="button" className="pc-leave" aria-label="닫기 · 반 전체 진행 그만두기" onClick={()=>setLeaving(true)}><span aria-hidden="true">←</span> 그만두기</button>}{atFirst&&<button type="button" className="pc-leave" data-back onClick={()=>setLeaving(true)}><span aria-hidden="true">←</span> {first.exitLabel}</button>}<h1 ref={phase==='record'?undefined:title} tabIndex={-1} data-play-title><KeepTogether>{p.name}</KeepTogether></h1>{teacher?<ScreenTools>{tools}</ScreenTools>:tools}{timer&&<p className="pc-timer" aria-hidden={phase==='rules'||phase==='countdown'||undefined}>⏱ {timer}</p>}{/* 숫자가 여러 가지로 보이면 헷갈려서(카운트다운·번호·단계), '과제 1/3' 글자로만 보여 준다(아래 큰 글씨의 '1번 과제'와 같은 낱말). */}{!atFirst&&<p className="pc-step-count" aria-label="과제 진행">{phase==='rules'?`과제 ${p.rounds.length}개`:`과제 ${Math.min(round+1,p.rounds.length)}/${p.rounds.length}`}</p>}
   {barShown&&<div className="pc-timebar" data-state={barState} data-stopped={stopped||undefined} role="progressbar" aria-label="남은 시간" aria-valuemin={0} aria-valuemax={Math.round(duration/1000)} aria-valuenow={left} aria-valuetext={`${left}초 남음`}><i style={{width:`${(barRatio*100).toFixed(1)}%`}}/></div>}
  </header>
  <p className="sr-only" role="status">{announce}</p>
  {atFirst&&first.card}
  {phase==='rules'&&<div className="pp-signal pc-signal pc-rules" role="status" aria-live="polite">
   <p className={stopped?'pc-task':'sr-only'}>{stopped?'잠깐 멈췄어요':'이렇게 놀아요'}</p>
   <PhoneRuleCard rule3={p.rule3} className="pc-rule-card"/>
   {teacher?null:waitForTeacher?<p className="pc-setup" role="note">먼저 정해요 · {p.setup}</p>:p.setup&&!seated?<p className="pc-setup" role="note">정한 역할 그대로 · {p.setup}</p>:hasTurns?<p className="pc-setup" role="note">{lineUp}</p>:<p className="pc-left">잠시 뒤 시작해요</p>}
  </div>}
  {atFirst&&first.note}
  {phase==='rules'&&decide&&<p className="pc-setup pc-decide" role="note">{spot&&<StartPicture id={p.id} line={false}/>}{decide}</p>}
  {['countdown','brief','active'].includes(phase)&&<div className="pp-signal pc-signal" data-memory-brief={phase==='brief'&&view.memory||undefined} data-secret={secretStage?'':undefined}>{secretStage??<>
   {!(phase==='countdown'&&decide&&!stopped)&&<p className="pc-task">{stopped?'잠깐 멈췄어요':phase==='countdown'?lineUp:phase==='brief'?`${round+1}번 과제`:`${round+1}번 과제 · ${p.rounds[round]}`}</p>}
   {phase==='active'&&!stopped&&p.id==='phone-play-101'&&<GroupNumber cue={cue}/>}
   {phase==='countdown'&&!stopped
    ?<div className="pc-countdown" data-countdown={left}><span className="pc-countdown-ring" style={{'--pc-count-ratio':String(duration>0?Math.max(0,Math.min(1,1-elapsed/duration)):0)} as CSSProperties}><b>{left}</b></span><span className="pc-countdown-label">초 뒤 시작</span></div>
    :<>{!stopped&&!sitting&&!board&&(phase==='active'||(phase==='brief'&&view.memory))&&<MoveFigures text={big} size={180} className="pc-move-figure"/>}<strong className="pc-cue" data-length={big.length>44?'long':big.length>20?'medium':'short'}>{big}</strong></>}
   {phase==='active'&&!stopped&&!sitting&&classHint&&classHint!==ruleLine&&<p className="pc-move-hint" data-move-hint>몸으로: {classHint}</p>}
   {running&&!stopped&&<p className="pc-rule">{phase==='brief'&&view.memory?'이 순서를 기억해요':ruleLine}</p>}
   {(running||phase==='countdown')&&shownSequence.length>0&&<ol className="pc-sequence" aria-label={phase==='active'?'기억할 순서':'먼저 이 순서를 기억해요'}>{shownSequence.map((c,i)=><li key={i} data-now={phase==='active'&&i===step||undefined}>{c}</li>)}</ol>}
   {phase==='brief'&&view.plan&&<p className="pc-plan">👍 좋은 방법 · {view.plan}</p>}
   {running&&p.id==='phone-play-104'&&<EvolutionLadder top={ladderTop(round,level==='쉬운 방법')} figures={!seated}/>}
   {running&&p.id==='phone-play-105'&&<MovementBingoBoard row={round} done={bingo} onToggle={i=>setBingo(b=>b.map((v,j)=>j===i?!v:v))}/>}
   {setupHint&&phase!=='countdown'&&<p className="pc-hint">준비 · {setupHint}</p>}
   {phase==='brief'&&view.memory&&(p.id==='phone-play-006'||level==='추가 도전')&&<p className="pc-left">{p.id==='phone-play-006'?'시작하면 한 동작이 ?로 숨어요':'시작하면 순서가 가려져요'}</p>}
  </>}</div>}
  {(phase==='look'||phase==='compare')&&<div className="pp-signal pc-signal" data-secret="">{secretStage}</div>}
  {phase!=='record'&&phase!=='done'&&<div className="pc-controls" data-three={(relay&&phase==='active')||undefined}>
   {teacher&&phase==='rules'?<button data-step-next className={choosing?'pc-go':'pp-primary pc-go'} onClick={()=>{unlockAudio();stopVoice();setElapsed(0);setPhase('countdown');}}><StartLabel/></button>:waiting?<button data-step-next className="pp-primary" onClick={()=>{unlockAudio();setElapsed(0);setPaused(false);setPhase('countdown');}}>준비됐어요 · 시작</button>:<button className={paused?'pp-primary':'pc-pause'} aria-pressed={paused} data-step-next={paused?'':undefined} onClick={()=>{if(paused)unlockAudio();setPaused(!paused);stopVoice();}}>{teacher&&!paused&&<span aria-hidden="true">⏸ </span>}{paused?'이어서 하기':'잠깐 멈추기'}</button>}
   {relay&&phase==='active'&&<button type="button" className="pc-pause" aria-expanded={peek&&!stopped} onClick={()=>setPeek(!peek)} disabled={stopped}>{peek&&!stopped?'정답 가리기':'정답 보기'}</button>}
   {/* 순서를 보여 주는 두 단계는 막 바뀌었을 때 잠깐 눌리지 않게 한다(두 번 눌러 순서를 건너뛰지 않게). */}
   {phase!=='countdown'&&!waiting&&!quickBrief&&<button className={paused||teacher?'pc-pause':'pp-primary'} onClick={()=>{setElapsed(duration);}} data-step-next={phase==='active'?'confirm':''} disabled={stopped||((phase==='look'||phase==='compare')&&elapsed<800)}>{nextLabel}</button>}
  </div>}
  {atFirst&&<details className="pc-more" onToggle={e=>{if(e.currentTarget.open)e.currentTarget.scrollIntoView({block:'start'});}}><summary>더보기</summary><div className="pc-more-body">{first.more}</div></details>}
  {phase==='record'&&<div className="pp-panel pc-record"><h2 ref={title} tabIndex={-1} data-play-title>우리 반은 어떻게 참여했나요?</h2><p>한 번만 고르면 기록돼요. 기기가 동작이나 체력을 판정하지 않아요.</p>
   <button data-step-next className="pp-primary" onClick={()=>record('all')}>모두 함께 했어요</button>
   <button onClick={()=>record('some')}>일부만 했어요</button>
   <button onClick={()=>record('rest')}>쉬거나 지켜봤어요</button>
  </div>}
  {phase==='done'&&<p role="status">반 전체 참여 기록을 저장했어요.</p>}
 </section>;
}
