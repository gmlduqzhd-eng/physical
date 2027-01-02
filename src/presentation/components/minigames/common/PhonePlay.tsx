import {KeepTogether} from '../../KeepTogether';
import {ActivityCueControls} from './ActivityCueControls';
import {validPhoneFill} from '../../../../domain/fourthGameRules';
import {StartLabel} from '../../StartLabel';
import {useActivityPause} from '../../../../application/ActivityPauseContext';
import {useEffect,useMemo,useRef,useState} from 'react';
import {phonePlayerRange,phoneRecordValid,phoneSafety,phoneSequence,phoneSetup,phoneTarget,type PhonePlay as Play,type PhoneRecord} from '../../../../domain/phonePlayCatalog';
import type {GameResultDetails} from '../../../../domain/gameResultDetails';
import {fxAudible,sfxChange,sfxCountdown,sfxGo,sfxStop,unlockAudio} from '../../../../application/soundEffects';
import './PhonePlay.css';
import {ActivityProgress} from './ActivityProgress';
import {phoneTeamMotion,phoneRoles,phoneRoundCues,phoneStrategies,phoneNextHint,type PhoneStrategy} from '../../../../domain/phonePlayProgression';
import {phoneFillOptions,phoneMemoryTask,phoneRoundCheck,phoneObservation,phoneScenario,phoneBundle,seatedPlay,withSeatedRound} from '../../../../domain/phoneTaskRules';
import {PhonePlayIcon} from '../../PhonePlayIcon';
import {PhonePlayClass} from './PhonePlayClass';
import {CLASS_DEFAULT_SECONDS,CLASS_TASK_SECONDS,classMovementSeconds,classRunMinutes,deviceMemorySignals,deviceRuleLine} from '../../../../domain/phoneClassMode';
import {codeTable,deviceSecretRound} from '../../../../domain/phonePlaySecret';
import {moveHint} from '../../../../domain/moveFigures';
import {MoveFigures} from '../../MoveFigure';
import {EvolutionLadder,MoveOrder,MovementBingoBoard,PhoneRuleCard} from './PhonePlayClass';
import {useReportLessonActivity} from '../../todayLessonActivity';
import {clearPlayResume,loadPlay,savePlayResume} from '../../../../application/playResume';
import {parsePhoneResume,type PhoneClassResume} from '../../../../application/playResumePhone';
import {canSpeak,useStepFocus} from '../../../../application/useStepFocus';
import {useTvVoice} from '../../../../application/useTvVoice';
import {VOICE_LINES} from '../../../../application/voiceLines';
import {setVoiceOn} from '../../../../application/voicePrefs';
import {phoneCueMoment} from '../../../../domain/phonePlaySpeech';
import {PlayResumeCard} from '../../PlayResumeCard';
import {ActivityNoteView} from '../../ActivityNote';
import {isTeacherRun} from './teacherRun';
import {adaptClassicPlay,CLASSIC_LADDER,fitGroupCues,isClassicPlay,ladderTop} from '../../../../domain/phonePlayClassicsMode';
// '한 번 더'를 이 파일과 한 묶음으로 둔다(lazyActivities 참고).
export {PhonePlayAgain} from '../PhonePlayAgain';
type Phase='intro'|'plan'|'countdown'|'active'|'record'|'done';
interface Props {play:Play;solo:boolean;groupId:string;onExit:()=>void;/** 돌아가기 버튼 글(오늘의 5분 코스에서 왔으면 '코스로 돌아가기'). */exitLabel?:string;/** 첫 화면(규칙 세 줄)을 건너뛰고 과제 준비부터(코스 미션 카드가 규칙을 이미 보여 줬다). */skipIntro?:boolean;enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}
export function PhonePlay({play,solo,onExit,exitLabel='활동 목록으로',skipIntro=false,enqueueAction}:Props){
 const classroomPaused=useActivityPause();
 // 선생님 화면은 시작 화면을 따로 두지 않는다: 반 전체 진행의 규칙 화면이 첫 화면이고, 나머지 준비·설정은 그 화면의 '더보기'에 있다.
 const [teacher]=useState(()=>!solo&&!skipIntro&&isTeacherRun()),[opened,setOpened]=useState(0);
 const [pace,setPace]=useState(1),[compact,setCompact]=useState(false);
 const range=phonePlayerRange(play);
 const [phase,setPhase]=useState<Phase>(skipIntro?'plan':'intro'),[round,setRound]=useState(0),[practice,setPractice]=useState(true),[rehearsed,setRehearsed]=useState(false);
 const [players,setPlayers]=useState(solo?1:range.min),[seated,setSeated]=useState(false),[level,setLevel]=useState('기본 방법'),[voice,setVoice]=useState(false),[sound,setSound]=useState(true);
 // 숫자 모둠 만들기는 쉬운 방법·함께하는 인원에 맞춰 과제 제목·자리별 동작·신호가 같은 모둠 크기를 말한다.
 const p=useMemo(()=>withSeatedRound(seatedPlay(adaptClassicPlay(play,level==='쉬운 방법',players),seated),round),[play,level,players,round,seated]);
 // 앉은 방법 한 문장이 신호를 대신하는지. 앉은 동작을 따로 정해 둔 놀이(seatedWay)는 앉아서도 과제를 그대로 한다.
 const sitting=seated&&!p.seatedWay;
 const [elapsed,setElapsed]=useState(0),[paused,setPaused]=useState(false),[moved,setMoved]=useState(false),[checked,setChecked]=useState(false);
 // 고를 것은 기본값을 미리 골라 두어, 시작 버튼을 한 번만 눌러도 바로 시작된다(바꾸고 싶으면 다른 것을 누르면 된다).
 const [participants,setParticipants]=useState<number[]>([]),[count,setCount]=useState(''),[answer,setAnswer]=useState<string[]>([]),[choice,setChoice]=useState('core'),[feeling,setFeeling]=useState('');
 const [records,setRecords]=useState<PhoneRecord[]>([]);
 const [strategy,setStrategy]=useState<PhoneStrategy>('core'),[created,setCreated]=useState<string[]>(()=>play.kind==='create'?play.cues.slice(0,2):[]),[before,setBefore]=useState(''),[after,setAfter]=useState(''),[quick,setQuick]=useState(false),[nextHint,setNextHint]=useState('');
 const [comparison,setComparison]=useState(''),[fill,setFill]=useState(''),[rawCount,setRawCount]=useState(''),[carry,setCarry]=useState(0),[goals,setGoals]=useState<string[]>([]),[individual,setIndividual]=useState<string[]>([]);
 const [bingo,setBingo]=useState<boolean[]>(()=>Array(9).fill(false));
 const submitted=useRef(false),transition=useRef(false);
 const [classRun,setClassRun]=useState<boolean|PhoneClassResume>(false),[taskSeconds,setTaskSeconds]=useState<number>(CLASS_DEFAULT_SECONDS);
 // 새로고침 이어 하기: 이 탭에 확인한 과제 기록(반 전체 진행이면 하던 과제)이 남아 있으면 첫 화면에서 고를 수 있다.
 const loadResume=()=>loadPlay(play.id,s=>parsePhoneResume(s,play,solo));
 const [resume,setResume]=useState(loadResume);
 useEffect(()=>{
  // 반 전체 진행은 그 화면이 적는다. 첫 과제를 시작하기 전에는 남은 판을 그대로 둔다.
  if(classRun||phase==='intro'||(phase==='plan'&&!records.length))return;
  if(phase==='done'||!records.length)clearPlayResume(play.id);
  else savePlayResume(play.id,records.length,{mode:'device',players,seated,level,pace,compact,sound,voice,records,bingo});
 },[play.id,classRun,phase,records,players,seated,level,pace,compact,sound,voice,bingo]);
 const resumeRun=()=>{
  if(!resume)return;
  unlockAudio();setSeated(resume.seated);setLevel(resume.level);setPace(resume.pace);setSound(resume.sound);setResume(null);
  if(resume.mode==='class'){setTaskSeconds(resume.taskSeconds);setClassRun(resume);return;}
  // 앞 과제에서 이어지는 값(남은 동작·동작 문장·느낌·목표)은 마지막 기록에서 다시 만든다.
  const last=resume.records.at(-1)!;
  setPlayers(resume.players);setCompact(resume.compact);setVoice(resume.voice);setRecords(resume.records);setBingo(resume.bingo);setRound(resume.records.length);setNextHint(phoneNextHint(p,last.outcome,last.round));
  if(p.id==='phone-play-009')setCarry(last.remainder??0);
  if(p.kind==='create'&&last.created)setCreated([...last.created].reverse());
  if(p.kind==='observe')setBefore(last.after||last.before||'');
  setGoals([...resume.records].reverse().find(r=>r.goals)?.goals?.map(String)??[]);setPhase('plan');
 };
 const run=phase==='countdown'||phase==='active';
 // 말은 모든 화면이 함께 쓰는 안내기로 읽는다(목소리·빠르기·크기가 같다). 이 화면에서는 켠 사람만 듣는다(처음에는 꺼짐).
 // 반 전체 진행은 그 화면이 멈춤을 알리고, 기록 화면에서는 마무리 말이 막히지 않게 멈춤을 알리지 않는다.
 const tv=useTvVoice({paused:!classRun&&run&&paused}),{say,stop:stopVoice,fresh}=tv;
 const canRead=tv.status==='ok'||tv.status==='unknown',speaking=voice&&tv.prefs.on&&canRead;
 // '오늘 수업' 막대가 활동 중인지 알 수 있게 알린다(활동 중에 다음 단계로 가려 하면 한 번 묻는다). 반 전체 진행은 그 화면이 알린다.
 // 시작 전(첫 화면·방법 고르기)과 연습 뒤 확인 화면에서는 묻지 않는다(마친 과제가 있으면 '아직 기록 전'이라고 알린다). 기록 화면은 '아직 기록 전'으로 알리고, 확인 창이 떠 있는 동안에는 시간을 멈춘다.
 const pausedRef=useRef(paused);pausedRef.current=paused;
 const leaveRef=useRef(()=>{});
 useReportLessonActivity(classRun||phase==='intro'||((phase==='plan'||(phase==='record'&&practice))&&!records.length)?null:{gameId:play.id,phase:phase==='done'?'recorded':phase==='record'||phase==='plan'?'result':'playing',
  hold:()=>{if(pausedRef.current)return false;setPaused(true);stopVoice();return true;},
  release:()=>setPaused(false),
  // 과제를 하나라도 확인했으면, 넘어갈 때 한 데까지 남긴다(확인 칸을 채우고 아직 누르지 않은 과제도). 하나도 없으면 막대가 먼저 묻는다.
  ...(records.length||(phase==='record'&&moved&&participants.length)?{record:()=>leaveRef.current()}:{})});
 const memory=phoneMemoryTask(p,round,level==='쉬운 방법',level==='추가 도전',fill),observation=phoneObservation(p),roundCheck=phoneRoundCheck(p,round);
 // 숫자 모둠 만들기는 함께하는 인원보다 큰 모둠 신호를 내지 않는다.
 const sequence=fitGroupCues(p,p.kind==='memory'?(p.id==='phone-play-033'?memory.expected:memory.base):phoneSequence(p,round,level==='쉬운 방법',level==='추가 도전'),players);
 // 기억 놀이는 반 전체 진행과 같은 신호를 쓴다(기본·쉬운 방법은 동작을 크게 보여 주고, 추가 도전만 '1번째 동작!'처럼 가린다).
 const memorySignals=p.kind==='memory'&&p.id!=='phone-play-003'&&!sitting&&strategy!=='seated'?deviceMemorySignals(p,round,level):null;
 // 답이 보이면 놀이가 되지 않는 과제(몸짓 전달·신체 암호): 폰은 첫 친구(보내는 친구)만 보고, 하는 동안에는 순서를 가린다.
 const secret=solo?null:deviceSecretRound(p,round,level,players,seated),hidden=!!secret,[peek,setPeek]=useState(false);
 const secretMoves=(secret?.order??[]).map(move=>({move,meaning:p.meanings?.[move]}));
 // 쉬운 방법은 첫 과제에서 암호를 두 개만 익힌다. 다음 과제에 나올 나머지 뜻도 미리 알려 준다.
 const newCodes=p.secret?.kind==='code'&&round===0?codeTable(p).filter(m=>!sequence.includes(m.move)):[];
 useEffect(()=>{setPeek(false);},[phase,round,paused,level,players,seated]);
 // 휴대폰에서는 펼친 순서가 단추 아래 화면 밖에 그려지므로, 누르자마자 보이게 끌어온다.
 const lookRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(peek&&phase==='plan')lookRef.current?.scrollIntoView({block:'center'});},[peek,phase]);
 const activeCues=secret?secret.cues:memorySignals?memorySignals.cues:fitGroupCues(p,phoneRoundCues(p,round,level,created,strategy),players);
 const duration=phase==='countdown'?4000:practice?8000:p.kind==='estimate'?60000:Math.max(p.seconds*1000,(secret?secret.order.length:activeCues.length)*6000*pace);
 const cueIndex=Math.floor(elapsed/(6000*pace)),cue=activeCues[cueIndex%activeCues.length];
 const leader=secret?secret.seat:(round+cueIndex)%players+1;
 // 2026-11에 더한 놀이(101~106)는 모둠 놀이여도 과제 신호를 차례로 보여 준다.
 const displayCue=sitting?p.seated:p.kind==='team'&&!isClassicPlay(p.id)?(p.id==='phone-play-008'?phoneRoles(p,players,round).map(r=>`${r.seat}번 ${r.role}`).join(' · '):phoneTeamMotion(p,round)):cue;
 // 큰 신호: 기억 놀이는 지금 할 동작(또는 가린 차례), 006 빠진 동작·003 메아리는 놀이 규칙대로.
 const bigCue=secret?cue:sitting?p.seated:memorySignals?memorySignals.cues[cueIndex%memorySignals.cues.length]:p.kind==='memory'?'새 신호: '+sequence[cueIndex%sequence.length]+' · 앞 신호의 동작을 해요':p.kind==='estimate'?'걸음으로 시간을 가늠해요':displayCue;
 const ruleLine=secret?secret.rules[0]:memorySignals?memorySignals.rules[cueIndex%memorySignals.rules.length]:deviceRuleLine(p,round,activeCues,cueIndex,level);
 const hint=moveHint(bigCue);
 const options=phoneStrategies(p,round);
 const roles=phoneRoles(p,players,round,created,sitting);
 // 관찰 놀이의 '활동 전 느낌'은 고르지 않아도 시작할 수 있다. 빈 박자는 고르지 않으면 첫 동작을 쓴다.
 const decisionReady=(p.kind!=='decision'||!!choice)&&(p.kind!=='create'||created.length>=2)&&(p.id!=='phone-play-033'||fill===''||validPhoneFill(fill,phoneFillOptions(round)))&&(p.id!=='phone-play-061'||Array.from({length:players},(_,i)=>goals[i]).every(v=>v!==undefined&&/^\d{1,2}$/.test(v)));
 // 시작 버튼이 꺼져 있으면 그 까닭을 바로 옆에 알려 준다.
 const blockReason=decisionReady?'':p.kind==='decision'&&!choice?'먼저 아래에서 방법을 하나 골라요.':p.kind==='create'&&created.length<2?`동작을 두 개 이상 골라요. (지금 ${created.length}개)`:p.id==='phone-play-061'?'자리마다 목표 숫자(0~99)를 적어요.':'고를 것을 다시 확인해요.';
 const accurate=p.kind==='memory'?JSON.stringify(answer)===JSON.stringify(memory.expected):p.kind==='estimate'?Math.abs(elapsed-phoneTarget(round)*1000)<=3500:true;
 const validCount=count===''||/^\d{1,2}$/.test(count);const countsReady=p.id!=='phone-play-061'||Array.from({length:players},(_,i)=>individual[i]).every(v=>v!==undefined&&/^\d{1,2}$/.test(v));
 // '앞뒤를 비교했어요'는 활동 전·뒤를 모두 골랐을 때만 기록할 수 있다.
 const compareReady=p.kind!=='observe'||(!!comparison&&(comparison!=='compared'||(!!before&&!!after)));
 const completeReady=compareReady&&countsReady&&moved&&checked&&participants.length===players&&accurate&&(p.kind!=='count'||(/^\d{1,2}$/.test(count)&&Number(count)>0));
 useEffect(()=>{window.scrollTo(0,0);},[phase,round]);
 // 혼자 할 때는 '나 혼자 실제로 움직였다'를 미리 확인해 둔다(체크 칸 없이 세 버튼 중 하나만 누르면 된다).
 const soloRecord=solo&&players===1&&phase==='record'&&!practice;
 useEffect(()=>{if(soloRecord){setQuick(true);setMoved(true);setChecked(true);setParticipants([1]);}},[soloRecord,round]);
 useEffect(()=>{
  const hide=()=>{if(document.hidden){setPaused(true);stopVoice();}};
  document.addEventListener('visibilitychange',hide);
  return()=>document.removeEventListener('visibilitychange',hide);
 },[stopVoice]);
 useEffect(()=>{
  if(!['active','countdown'].includes(phase)||paused||classroomPaused)return;
  let last=performance.now();
  const timer=window.setInterval(()=>{const now=performance.now();const delta=now-last;last=now;if(!document.hidden)setElapsed(n=>Math.min(duration,n+delta));},100);
  return()=>window.clearInterval(timer);
 },[phase,paused,duration,classroomPaused]);
 useEffect(()=>{
  if(paused||classroomPaused||elapsed<duration)return;
  if(phase==='countdown'){setElapsed(0);setPhase('active');}
  else if(phase==='active'){
   stopVoice();if(sound)sfxStop();
   // 호루라기를 낼 수 없으면 말로 끝을 알린다.
   if(speaking&&!(sound&&fxAudible()))say(VOICE_LINES.stop,{priority:true});
   setPhase('record');
  }
 },[phase,elapsed,duration,paused,classroomPaused,sound,speaking,say,stopVoice]);
 // 소리: 시작 전 3·2·1에 똑·똑·똑 → 시작 호루라기 → 신호가 바뀌면 손뼉(읽어 주기를 켰으면 말) → 시간이 다 되면 긴 호루라기.
 const countLeft=phase==='countdown'?Math.max(1,Math.ceil((duration-elapsed)/1000)):0,knock=useRef(0);
 useEffect(()=>{
  if(phase!=='countdown'){knock.current=0;return;}
  if(paused||classroomPaused||countLeft>3||countLeft===knock.current)return;
  knock.current=countLeft;if(sound)sfxCountdown();
 },[phase,paused,classroomPaused,countLeft,sound]);
 // 시간 어림 놀이는 읽지 않고, 기억 놀이는 순서를 보여 주는 신호가 있을 때(또는 앉아서 할 때)만 읽는다.
 const readable=p.kind!=='estimate'&&(p.kind!=='memory'||sitting||!!memorySignals||!!secret),readAll=tv.prefs.talk==='all';
 const heard=useRef(new Set<string>()),turn=useRef<{index:number;cue:string;running:boolean}|null>(null);
 // 시간이 다 된 순간에 새 신호 차례가 겹치면, 끝 호루라기만 내고 그 신호는 읽지 않는다.
 const over=elapsed>=duration;
 useEffect(()=>{
  if(phase!=='active'){turn.current=null;return;}
  if(over)return;
  const last=turn.current;
  if(paused||classroomPaused||document.hidden){if(last)last.running=false;return;}
  if(last?.running&&last.index===cueIndex)return;
  const started=!last?.running,resumed=!!last&&started;
  turn.current={index:cueIndex,cue:bigCue,running:true};
  // 시작과 이어 하기는 짧은 호루라기로 알린다. 손뼉은 '동작 바꾸기'라서 시작에는 쓰지 않는다.
  if(started&&sound)sfxGo();
  const moment=phoneCueMoment({play:p,cue:bigCue,seated:sitting,previous:last?.cue,started,resumed,voiceOn:speaking&&readable,sound:sound&&fxAudible(),all:readAll,heard:text=>heard.current.has(text)});
  if(moment.say){if(say(moment.say,moment.cue?{cue:true}:{}))heard.current.add(moment.say);}
  else if(moment.clap)sfxChange();
 },[phase,paused,classroomPaused,over,cueIndex,bigCue,p,sitting,speaking,readable,sound,readAll,say]);
 const title=useRef<HTMLHeadingElement>(null);
 useStepFocus(title,classRun?'class':`${run?'run':phase}|${round}|${!!resume}`);
 // 낭독기에는 신호가 바뀔 때 한 번만 알린다. 앱이 신호를 읽어 주는 동안에는 겹쳐 알리지 않는다.
 const announce=phase!=='active'||paused||(speaking&&readable&&canSpeak())?'':bigCue;
 const resetRecord=()=>{setMoved(false);setChecked(false);setParticipants([]);setAnswer([]);setCount('');setQuick(false);setAfter('');setComparison('');setIndividual([]);setRawCount('');};
 const practised=useRef(false);
 const start=(isPractice:boolean)=>{
  if(transition.current||!decisionReady)return;transition.current=true;
  // 연습 때 읽은 신호는 진짜 과제에서 처음부터 다시 읽는다.
  if(practised.current){fresh();heard.current.clear();}practised.current=isPractice;
  unlockAudio();resetRecord();setPractice(isPractice);setElapsed(0);setPaused(false);setPhase('countdown');queueMicrotask(()=>{transition.current=false;});
 };
 /** 마친 과제를 기록으로 보낸다. 세 과제를 다 했을 때와, 그만하고 '오늘 수업'의 다음 단계로 넘어갈 때 쓴다. */
 const submit=(next:PhoneRecord[])=>{
  if(submitted.current)return;
  submitted.current=true;setRecords(next);setPhase('done');
  const amount=next.reduce((total,r)=>total+(r.outcome==='complete'?100:r.outcome==='partial'?50:0),0);
  const metrics:Record<string,string>={'놀이 분류':p.category,'참여 방식':solo&&range.min>1?'혼자 규칙 연습':`${players}명 · 스마트폰 1대`,'수행 확인':players>1?'함께한 사람이 직접 확인 · 자동 측정 아님':'본인이 직접 확인 · 자동 측정 아님','참여 동작':`${seated?'앉은 동작':p.kind==='decision'?'과제별 선택 동작':'기본 움직임'} · ${level}`,'과제별 선택':next.map(r=>`${r.round+1}차 ${r.strategy==='seated'?'앉은 동작':r.strategy==='small'?'작고 여유 있게':'기본 방법'}${r.created?.length?' · '+r.created.join(' → '):''}${r.before?' · 전 '+r.before+' / 후 '+(r.after||'선택 없음'):''}${r.comparison?' · 비교 '+({compared:'비교함',uncertain:'차이 모름',skip:'느낌 응답 생략'})[r.comparison]:''}`).join(' / ')};
  next.forEach(r=>{metrics[`${r.round+1}차 과제`]=`${p.rounds[r.round]} · ${r.outcome==='complete'?'목표 확인':r.outcome==='partial'?'도전 기록':r.outcome==='rest'?'휴식':'관찰 참여'}${p.kind==='count'?` · 완성 ${r.count}묶음`:''}${p.kind==='memory'?` · 기억 순서 ${r.answer.join(' → ')}`:''}${p.kind==='estimate'?` · 추정 ${(r.elapsedMs/1000).toFixed(1)}초 / 목표 ${phoneTarget(r.round)}초`:''}${r.goals?' · 목표 '+r.goals.join('/')+' / 실제 '+r.individual!.join('/')+' / 합계 '+r.count:''}${r.remainder!==undefined?' · 다음 묶음으로 남김 '+r.remainder+'회':''} · 참여 ${r.participants.length?r.participants.join(',')+'번':'휴식·관찰'}`;});
  enqueueAction({payload:{amount,details:{completion:next.length>2&&next.every(r=>r.outcome==='complete')?'complete':'partial',participation:next.some(r=>r.outcome==='complete'||r.outcome==='partial')?'performed':next.some(r=>r.outcome==='observe')?'observed':'rested',metrics,criteria:next.map(r=>p.rounds[r.round]),totalTime:Math.round(next.reduce((n,r)=>n+r.elapsedMs,0)/1000),selfReflection:feeling||undefined}}});
 };
 /** 지금 과제의 확인을 기록 하나로 만든다. 아직 확인하지 않았거나 맞지 않으면 undefined. */
 const taken=(outcome:PhoneRecord['outcome']):PhoneRecord|undefined=>{
  const quiet=outcome==='rest'||outcome==='observe';
  if(transition.current||submitted.current||(!quiet&&(practice||phase!=='record'||!moved||!participants.length))||(outcome==='complete'&&!completeReady))return;
  const record:PhoneRecord={round,outcome,elapsedMs:Math.round(elapsed),count:quiet?0:Number(count)||0,answer:quiet?[]:answer,participants:quiet?[]:participants,easy:level==='쉬운 방법',challenge:level==='추가 도전',strategy,created:[...created],before,after,fill,...(comparison?{comparison:comparison as PhoneRecord['comparison']}:{ }),...(p.id==='phone-play-009'?{remainder:quiet?carry:phoneBundle(Number(rawCount),carry).remainder}:{}),...(p.id==='phone-play-061'&&!quiet?{goals:Array.from({length:players},(_,i)=>Number(goals[i])||0),individual:Array.from({length:players},(_,i)=>Number(individual[i])||0)}:{})};
  return phoneRecordValid(p,record,players)?record:undefined;
 };
 const save=(outcome:PhoneRecord['outcome'])=>{
  const record=taken(outcome);
  if(!record)return;
  transition.current=true;
  const next=[...records,record];
  if(round<2){setNextHint(phoneNextHint(p,outcome,round));setRecords(next);setRound(n=>n+1);setFill('');setChoice('core');if(p.id==='phone-play-009')setCarry(record.remainder??0);if(p.kind==='decision')setStrategy('core');if(p.kind==='create')setCreated(old=>[...old].reverse());if(p.kind==='observe'){setBefore(after||before);setAfter('');}setPhase('plan');resetRecord();setElapsed(0);}
  else submit(next);
  queueMicrotask(()=>{transition.current=false;});
 };
 leaveRef.current=()=>{const last=phase==='record'?taken(completeReady?'complete':'partial'):undefined,all=last?[...records,last]:records;if(all.length)submit(all);};
 // 선생님 화면에서 기기 1대 진행을 그만두면 규칙 화면으로 돌아온다. 하던 과제는 '이어 하기'로 남고, 고른 설정은 그대로 둔다.
 const backToRules=()=>{
  stopVoice();resetRecord();setRound(0);setRecords([]);setPractice(true);setRehearsed(false);setElapsed(0);setPaused(false);setNextHint('');setChoice('core');setStrategy('core');setCreated(play.kind==='create'?play.cues.slice(0,2):[]);
  setBefore('');setFill('');setCarry(0);setGoals([]);setBingo(Array(9).fill(false));practised.current=false;setPhase('intro');setResume(loadResume());
 };
 // 반 전체 진행에서 정해야 할 역할(여우·술래·지휘자·번호 등). 앉아서 할 때는 역할 정하기를 건너뛴다.
 const classSetup=seated?undefined:adaptClassicPlay(play,level==='쉬운 방법',Infinity).setup;
 // 과제 준비 화면의 고를 것(상황 판단·동작 문장·빈 박자·목표·관찰 전 느낌).
 const hasPlanChoices=p.kind==='decision'||p.kind==='create'||p.kind==='observe'||p.id==='phone-play-033'||p.id==='phone-play-061'||p.id==='phone-play-009';
 const planChoices=<>
   {p.kind==='decision'&&<><p className="pp-notice">가상 상황 카드 · {phoneScenario(p,round)} · 실제 교실과 다르면 교사가 참여 방법을 조정해요.</p><fieldset><legend>‘{p.rounds[round]}’ · 어떤 방법으로 할까요?</legend>{options.map(option=><button key={option.id} aria-pressed={choice===option.id} onClick={()=>{setChoice(option.id);setStrategy(option.id);}}><strong>{option.label}</strong><p>{option.guide}</p></button>)}<p>상황에 맞는 방법을 직접 고르고 몸으로 비교해요. 선택 결과가 활동 중 안내에 반영돼요.</p>{p.options&&p.secret?.kind!=='guess'&&<details><summary>원래 상황의 안전 계획 살펴보기</summary><p>{p.options[0]} · {p.check}</p></details>}</fieldset></>}
   {p.kind==='create'&&<fieldset><legend>우리 동작 문장 만들기 · 두 개 이상 순서대로 선택</legend><p>{created.join(' → ')||'선택한 동작이 활동 중 순서대로 나타나요.'}</p>{p.cues.map(c=><button key={c} disabled={created.includes(c)} onClick={()=>setCreated(old=>[...old,c])}>{c}</button>)}<button onClick={()=>setCreated([])}>동작 문장 다시 만들기</button><p>다음 과제에서는 앞서 만든 문장을 거꾸로 받아 바꾸어 볼 수 있어요.</p></fieldset>}
   {p.id==='phone-play-033'&&<label>네 번째 빈 박자에 넣을 동작<select value={fill} onChange={e=>setFill(e.target.value)}><option value="">{phoneFillOptions(round)[0]} (기본)</option>{phoneFillOptions(round).map(c=><option key={c}>{c}</option>)}</select></label>}{p.id==='phone-play-061'&&<fieldset><legend>자리별 스스로 고른 목표 (0~99묶음 · 운동 처방 아님)</legend>{Array.from({length:players},(_,i)=><label key={i}>{i+1}번 목표<input type="number" min="0" max="99" value={goals[i]??''} onChange={e=>setGoals(old=>Array.from({length:players},(_,j)=>j===i?e.target.value:old[j]??''))}/></label>)}</fieldset>}{p.id==='phone-play-009'&&<p>앞 묶음에서 남은 동작: {carry}회. 두 동작이 모여야 한 묶음이에요.</p>}{p.kind==='observe'&&<label>{observation.label} · 활동 전 (고르지 않아도 돼요)<select value={before} onChange={e=>setBefore(e.target.value)}><option value="">고르지 않음</option><option value="응답 생략 · 관찰 방법 익히기">느낌 응답 없이 관찰 방법만 익혀요</option>{observation.options.map(v=><option key={v}>{v}</option>)}</select></label>}
  </>;
 // 준비와 설정. 학생 폰과 혼자 하기는 첫 화면의 '준비·설정 더 보기'에, 선생님 화면은 규칙 화면의 '더보기'에 같은 것을 넣는다.
 const resumeCard=resume&&<PlayResumeCard label={resume.mode==='class'?resume.round>2?'기록 화면':`${resume.round+1}번째 과제`:`${resume.records.length+1}번째 과제`} note={resume.mode==='class'?'반 전체 진행':`과제 ${resume.records.length}개는 기록했어요`} stepNext onResume={resumeRun} onRestart={()=>{clearPlayResume(play.id);setResume(null);}}/>;
 const badges=<div className="pp-badges"><span>약 {solo?p.minutes:classRunMinutes(taskSeconds)}분</span><span>{p.intensity} 강도</span><span>{p.players} · {range.min===range.max?range.min:`${range.min}~${range.max}`}명</span><span>{p.space}</span></div>;
 const spaceNote=!solo&&p.space!=='제자리'&&<p className="pc-space-note" role="note">{p.space==='두 걸음'?'교실이라면 책상을 밀어 저마다 두 걸음 통로를 만든 뒤 시작해요. 어렵다면 “앉아서 참여하기”를 켜요.':'강당이나 넓은 교실에서 해요. 교실이 좁으면 “앉아서 참여하기”를 켜요.'}</p>;
 const timePick=!solo&&<label>반 전체 · 과제마다 움직이는 시간<select aria-label="과제마다 움직이는 시간" value={taskSeconds} onChange={e=>setTaskSeconds(Number(e.target.value))}>{CLASS_TASK_SECONDS.map(n=><option key={n} value={n}>{n}초 · 모두 {Math.round(classMovementSeconds(n)/6)/10}분 움직임</option>)}</select></label>;
 const prepText=<><h2>이렇게 준비해요</h2><p>{phoneSetup(p)}</p><ol>{p.rules.map(rule=><li key={rule}>{rule}</li>)}</ol><p><strong>완료 기준</strong> · {p.check}</p></>;
 const peoplePick=!solo&&range.max>1&&<label>함께할 인원<select aria-label="함께할 인원" value={players} onChange={e=>setPlayers(Number(e.target.value))}>{Array.from({length:range.max-range.min+1},(_,i)=>range.min+i).map(n=><option key={n} value={n}>{n}명</option>)}</select></label>;
 const seatPick=<><label><input type="checkbox" checked={seated} onChange={e=>setSeated(e.target.checked)}/>앉아서 참여하기</label><p>{seated?p.seated:'서로 닿지 않는 간격에서 움직여요.'}</p></>;
 const levelPick=<><label>도전 방법<select aria-label="도전 방법" value={level} onChange={e=>setLevel(e.target.value)}><option>쉬운 방법</option><option>기본 방법</option><option>추가 도전</option></select></label><p>{level==='쉬운 방법'?p.easy:level==='추가 도전'?p.hard:p.rules[1]}</p></>;
 const soundPick=<label><input type="checkbox" checked={sound} onChange={e=>setSound(e.target.checked)}/>시작·전환 소리</label>,readPick=<label><input type="checkbox" checked={speaking} disabled={!canRead} onChange={e=>{setVoice(e.target.checked);if(e.target.checked&&!tv.prefs.on)setVoiceOn(true);}}/>신호 읽어 주기 (선택)</label>;
 const cuePick=<ActivityCueControls pace={pace} compact={compact} onPace={setPace} onCompact={setCompact} paceDisabled={false}/>;
 const safety=<><h3>안전과 역할</h3><ul>{phoneSafety.map(s=><li key={s}>{s}</li>)}</ul><p>모둠에서는 1번부터 돌아가며 이끌고, 나머지 친구도 자기 공간에서 따라 해요. 탈락이나 오래 기다리기는 없어요.</p>
    <p>화면 점수는 직접 확인한 참여 기록이에요. 기기가 동작이나 체력을 판정하지 않아요.</p></>;
 if(teacher&&phase==='intro')return <PhonePlayClass key={`${opened}|${!!classRun}`} play={play} taskSeconds={taskSeconds} seated={seated} level={level} sound={sound} pace={pace} enqueueAction={enqueueAction} resume={typeof classRun==='object'?classRun:undefined} teacher
  onLeave={()=>{setClassRun(false);setOpened(n=>n+1);setResume(loadResume());}}
  first={{card:resumeCard,note:<>{spaceNote}<ActivityNoteView id={play.id} className="pc-note"/></>,exitLabel:exitLabel==='활동 목록으로'?exitLabel:'그만두기',onExit,more:<>
   {badges}{timePick}{seatPick}{levelPick}{soundPick}<ActivityCueControls pace={pace} onPace={setPace}/>
   <button type="button" onClick={()=>{setClassRun(false);setPhase('plan');}}>짝·모둠이 기기 1대로 하기</button>{peoplePick}
   {prepText}{safety}
  </>}}/>;
 if(classRun)return <PhonePlayClass play={play} taskSeconds={taskSeconds} seated={seated} level={level} sound={sound} pace={pace} onLeave={()=>{setClassRun(false);setResume(loadResume());}} enqueueAction={enqueueAction} resume={classRun===true?undefined:classRun} rolesReady/>;
 return <section className="phone-play" data-solo={solo||undefined} data-phone-play={p.id} data-phase={phase} data-focus={phase==='countdown'||phase==='active'||undefined} data-active-ms={Math.floor(elapsed)} aria-label={p.name}>
  <header><p className="pp-eyebrow">준비물 없는 신체 놀이 · {p.category}</p><div className="pp-title"><PhonePlayIcon gameType={p.id} size={40}/><h1 ref={phase==='intro'||phase==='done'?title:undefined} tabIndex={-1} data-play-title><KeepTogether>{p.name}</KeepTogether></h1></div>{phase!=='intro'&&<p>{`${round+1} / 3 과제 · ${practice&&phase!=='plan'?'연습':solo&&range.min>1?'혼자 규칙 연습':p.players}`}</p>}</header>
  {phase!=='intro'&&<ActivityProgress steps={p.rounds} current={round} results={records.map(r=>r.outcome)}/>}
  <p className="sr-only" role="status">{announce}</p>
  {(phase==='intro'||(skipIntro&&phase==='plan'&&!records.length))&&resumeCard}
  {phase==='intro'&&<>
   {/* 처음 본 사람도 5초 안에 알 수 있게: 3줄 규칙과 시작 버튼을 맨 위에 둔다. 나머지 준비·설정은 접어 둔다. */}
   <PhoneRuleCard rule3={p.rule3}/>
   <div className="pp-start">
    {/* 역할을 정해야 하는 놀이는 시작 버튼 바로 위에서 먼저 정하게 한다. 그러면 시작 버튼 한 번으로 바로 진행된다. */}
    {!solo&&classSetup&&<p className="pp-setup-first" role="note"><strong>시작하기 전에 정해요</strong> {classSetup}</p>}
    {!solo&&<button data-step-next className={resume?undefined:'pp-primary'} onClick={()=>{unlockAudio();setClassRun(true);}}>{classSetup?<StartLabel sub="역할 정했어요 · 반 전체"/>:<StartLabel sub="반 전체"/>}</button>}
    <button data-step-next={solo?'':undefined} className={solo&&!resume?'pp-primary':''} onClick={()=>setPhase('plan')}>{solo?'놀이 방법 익히기':'짝·모둠이 기기 1대로 하기'}</button>
    {!solo&&<p className="pp-start-note">반 전체: 이 화면을 TV에 띄우면 학생은 기기 없이 참여해요 · 기기 1대: 과제마다 직접 기록해요</p>}
   </div>
   {badges}
   {spaceNote}
   <details className="pp-panel pp-more"><summary>준비·설정 더 보기 · 인원, 시간, 앉아서, 소리</summary>
    {timePick}
    {prepText}
    {peoplePick}
    {solo&&range.min>1&&<p className="pp-notice">혼자 규칙을 연습해요. 친구와 한 활동으로 기록되지 않아요. 함께 하려면 활동 목록에서 ‘활동 열기’를 선택해요.</p>}
    {seatPick}
    {levelPick}
    {soundPick}{readPick}
    {cuePick}
    {safety}
   </details>
  </>}
  {phase==='plan'&&<>
   <h2 ref={title} tabIndex={-1} data-play-title>{p.rounds[round]}</h2>{!hidden&&<>{!solo&&nextHint&&<p className="pp-notice">앞 과제에서 이어가기 · {nextHint}</p>}</>}{/* 혼자일 때는 규칙을 첫 화면(또는 코스 미션 카드)에서 이미 읽었다: 방법을 바꿨을 때만 다시 보여 준다. */}{/* 순서를 가리는 과제도 규칙·이어가기 안내를 줄여, 첫 친구가 누를 '순서 보기'가 첫 화면에 오게 한다. */}{!compact&&!((solo||hidden)&&!seated&&level==='기본 방법')&&<p>{seated?p.seated:level==='쉬운 방법'?p.easy:level==='추가 도전'?p.hard:p.rules.join(' ')}</p>}
   {secret?<section className="pp-panel" data-secret-plan={secret.kind}><h3>이번 {secret.who}: {secret.seat}번</h3>
    <p className="pp-secret-ready">{secret.ready.map(line=><strong key={line}>{line}</strong>)}</p>
    <button type="button" aria-expanded={peek} onClick={()=>setPeek(!peek)}>{peek?'순서 가리기':`${secret.who}만 순서 보기`}</button>
    {peek&&<div ref={lookRef}><MoveOrder moves={secretMoves} label="기억할 순서"/><p>외웠으면 바로 시작해요. 시작하면 순서는 저절로 가려져요.</p></div>}
    <p>함께할 {players}명 모두 실제로 움직여요. 과제마다 {secret.who}가 다음 번호로 바뀌어요.</p>{nextHint&&<p>앞 과제에서 이어가기 · {nextHint}</p>}</section>
   :<section className="pp-panel"><h3>{p.kind==='memory'?'기억할 동작 순서':'이번에 할 동작'}</h3><ol className="pp-move-list" data-move-list>{sequence.map((c,i)=><li key={i}><span className="pp-move-no" aria-hidden="true">{i+1}.</span><MoveFigures text={c} size={36}/><span>{c}{p.meanings?.[c]&&` = ${p.meanings[c]}`}</span></li>)}</ol>{newCodes.length>0&&<p>다음 과제에는 ‘{newCodes.map(m=>`${m.move} = ${m.meaning}`).join(', ')}’도 나와요.</p>}{(!solo||p.kind==='memory')&&<p>{p.kind==='memory'?memory.rule:roundCheck}</p>}{p.kind==='estimate'&&<strong>목표: {phoneTarget(round)}초 · 먼저 멈춘 뒤 버튼을 눌러요.</strong>}{players>1&&<p>함께할 {players}명 모두 실제로 움직여요. 먼저 이끄는 사람은 {round%players+1}번이며, {(6*pace).toFixed(1)}초마다 이끄는 사람이 다음 번호로 바뀌어요. 마지막 번호 다음에는 1번으로 돌아와요.</p>}</section>}
   {players>1&&!hidden&&<section className="pp-panel"><h3>이번 과제의 자리별 동작·신호</h3><div className="activity-role-cards">{roles.map(r=><p key={r.seat}><strong>{r.seat}번 자리</strong>{r.role}</p>)}</div><p>실명 대신 이 놀이 안의 자리 번호예요. 과제가 바뀌면 담당도 바뀌며 모두 몸으로 참여해요.</p></section>}
   {!solo&&planChoices}
   {!solo&&<p>기기는 활동 구역 밖에 놓고 시작해요.{!rehearsed&&' 처음이면 8초 연습(점수 없음)을 먼저 해도 돼요.'}</p>}
   {blockReason&&<p className="pp-notice" role="note">시작하려면 · {blockReason}</p>}
   <button data-step-next className="pp-primary" disabled={!decisionReady} onClick={()=>start(false)}>폰 내려놓고 활동 시작</button>
   {!rehearsed&&<button disabled={!decisionReady} onClick={()=>start(true)}>짧게 연습하기</button>}
   {/* 혼자일 때: 시작 버튼을 먼저 두고, 이어가기 안내와 고를 것(기본값이 이미 골라져 있다)은 그 아래에 둔다. */}
   {solo&&nextHint&&<p className="pp-notice">앞 과제에서 이어가기 · {nextHint}</p>}
   {solo&&hasPlanChoices&&<details className="pp-panel pp-solo-choose" data-solo-choose><summary>내 방법으로 바꾸기 · 고르지 않아도 돼요</summary>{planChoices}</details>}
   {!solo&&cuePick}{teacher&&!records.length&&readPick}
  </>}
  {(phase==='countdown'||phase==='active')&&<>
   <div className="pp-signal">
    <p role="heading" aria-level={2} ref={title} tabIndex={-1} data-play-title>{paused?'잠깐 쉬고 있어요':phase==='countdown'?'기기를 내려놓고 주변을 확인해요':p.rounds[round]}</p>
    {phase==='active'&&!paused&&!sitting&&<MoveFigures text={bigCue} size={compact?96:132} className="pp-move-figure"/>}
    {phase==='active'&&!paused&&secret&&!peek&&!secret.table.length&&<span className="pc-sign" aria-hidden="true">{secret.sign}</span>}
    <strong data-secret-cue={hidden&&phase==='active'||undefined}>{paused?'일시정지':phase==='countdown'?countLeft:bigCue}</strong>
    <p>{phase==='active'&&p.kind!=='estimate'?`${Math.ceil((duration-elapsed)/1000)}초 남음`:phase==='active'?'시간 표시는 가렸어요.':'4초 뒤 시작해요.'}</p>
   {phase==='active'&&!sitting&&hint&&hint!==ruleLine&&<p className="pp-move-hint" data-move-hint>몸으로: {hint}</p>}
   {phase==='active'&&!sitting&&<p className="pp-rule-line">{ruleLine}</p>}
   {phase==='active'&&!paused&&secret&&peek&&<MoveOrder moves={secretMoves} label="처음 순서"/>}
   {phase==='active'&&!paused&&secret&&!peek&&secret.table.length>0&&<MoveOrder moves={secret.table} label="암호 표" table/>}
   </div>{phase==='active'&&p.id==='phone-play-105'&&!seated&&<MovementBingoBoard row={round} done={bingo} onToggle={i=>setBingo(b=>b.map((v,j)=>j===i?!v:v))}/>}{phase==='active'&&p.id==='phone-play-104'&&!seated&&<EvolutionLadder top={ladderTop(round,level==='쉬운 방법')} now={CLASSIC_LADDER.findIndex(step=>bigCue.startsWith(step.name+':'))} nowText="지금 자세"/>}{!compact&&<p>{sitting?p.seated:p.goal}</p>}
   {phase==='active'&&players>1&&<p data-phone-leader={leader}>{secret?secret.turn:`지금 이끄는 사람: ${leader}번 · 다른 친구도 자기 공간에서 함께 움직여요.`}</p>}
   {phase==='active'&&p.kind==='estimate'&&!practice&&<button data-step-next className="pp-primary" disabled={paused||elapsed<1000} onClick={()=>{setPhase('record');stopVoice();}}>멈췄어요 · 시간 확인</button>}
   {phase==='active'&&secret&&<button type="button" aria-expanded={peek&&!paused} disabled={paused} onClick={()=>setPeek(!peek)}>{peek&&!paused?'정답 가리기':'정답 보기'}</button>}
   <button data-step-next={paused?'':undefined} onClick={()=>{if(paused)unlockAudio();setPaused(v=>!v);stopVoice();}}>{paused?'이어서 하기':'잠깐 쉬기'}</button>
  </>}
  {phase==='record'&&(practice?<section className="pp-panel"><h2 ref={title} tabIndex={-1} data-play-title>연습을 마쳤어요</h2><p>동작과 공간을 확인했나요? 연습은 기록과 점수에 포함되지 않아요.</p><button data-step-next className="pp-primary" onClick={()=>{setRehearsed(true);setPractice(false);setElapsed(0);setPhase('plan');}}>연습 마치고 현재 과제로</button></section>:<>
   <div ref={title} tabIndex={-1} data-play-title>{soloRecord?<h2>이번 과제, 어땠어요?</h2>:<><h2>몸으로 해 본 뒤 확인해요</h2><p>{roundCheck}</p></>}</div>
   {!soloRecord&&<><label className="pp-notice"><input type="checkbox" checked={quick} onChange={e=>{setQuick(e.target.checked);setMoved(e.target.checked);setChecked(e.target.checked);setParticipants(e.target.checked?Array.from({length:players},(_,i)=>i+1):[]);}}/>{players===1?'실제 동작과 이번 목표를 직접 확인했어요.':`참여한 ${players}명 모두의 동작·역할과 이번 목표를 함께 확인했어요.`}</label><p>일부만 참여했으면 아래 세부 기록을 골라요.</p><details><summary>일부 참여·세부 기록 직접 확인</summary>
   <label><input type="checkbox" checked={moved} onChange={e=>{setQuick(false);setMoved(e.target.checked);}}/>실제로 몸을 움직였어요</label>
   <fieldset><legend>실제로 참여한 사람</legend>{Array.from({length:players},(_,i)=>i+1).map(n=><label key={n}><input type="checkbox" checked={participants.includes(n)} onChange={e=>{setQuick(false);setParticipants(list=>e.target.checked?[...list,n].sort((a,b)=>a-b):list.filter(v=>v!==n));}}/>{players===1?'나':`${n}번 친구`}</label>)}</fieldset>
   </details></>}
   {p.id==='phone-play-009'?<label>이번 실제 동작 수 (0~99회)<input type="number" min="0" max="99" value={rawCount} onChange={e=>{setRawCount(e.target.value);setCount(String(phoneBundle(Number(e.target.value),carry).count));}}/><p>앞서 남긴 {carry}회와 합쳐 {phoneBundle(Number(rawCount),carry).count}묶음 · 남는 {phoneBundle(Number(rawCount),carry).remainder}회는 다음 과제로 이어져요.</p></label>:p.id==='phone-play-061'?<fieldset><legend>자리별 실제 완성 묶음</legend>{Array.from({length:players},(_,i)=><label key={i}>{i+1}번 실제<input type="number" min="0" max="99" value={individual[i]??''} onChange={e=>{const values=Array.from({length:players},(_,j)=>j===i?e.target.value:individual[j]??'');setIndividual(values);setCount(String(values.reduce((n,v)=>n+(Number(v)||0),0)));}}/></label>)}<p>모둠 합계: {count||0}묶음 · 목표 합계: {goals.reduce((n,v)=>n+(Number(v)||0),0)}묶음. 목표와 다른 결과도 정직하게 기록해요.</p></fieldset>:p.kind==='count'&&<label>완성한 묶음 수 (0~99)<input type="number" inputMode="numeric" min="0" max="99" value={count} onChange={e=>setCount(e.target.value)}/>{!validCount&&<span role="alert"> 0부터 99까지만 적을 수 있어요.</span>}</label>}
   {p.kind==='memory'&&<fieldset><legend>{secret?.prompt??memory.prompt}</legend><p aria-live="polite">{answer.length?answer.join(' → '):'동작 순서대로 선택해요.'}</p>{[...p.cues,...(p.id==='phone-play-033'?phoneFillOptions(round):[])].map(c=><button key={c} disabled={answer.length>=memory.expected.length} onClick={()=>setAnswer(a=>[...a,c])}>{c}</button>)}<button onClick={()=>setAnswer([])}>순서 지우기</button>{answer.length===memory.expected.length&&!accurate&&<p role="alert">{secret?'처음 순서와 달라요. 도전한 만큼 기록해도 좋아요.':'기억 순서를 다시 확인하거나 도전 기록으로 남겨요.'}</p>}
    {/* 가리고 했던 순서는 여기서 보여 준다: 받은 순서를 다 고르면 저절로, 고르지 않아도 단추로. */}
    {secret&&answer.length<memory.expected.length&&<button type="button" aria-expanded={peek} onClick={()=>setPeek(!peek)}>{peek?'처음 순서 가리기':'처음 순서 보기'}</button>}
    {secret&&(peek||answer.length===memory.expected.length)&&<><p>처음 순서와 같은지 비교해요.</p><MoveOrder moves={secretMoves} label="처음 순서"/></>}</fieldset>}
   {p.kind==='estimate'&&<p>실행 시간: {(elapsed/1000).toFixed(1)}초 · 목표: {phoneTarget(round)}초 · 오차: {(Math.abs(elapsed-phoneTarget(round)*1000)/1000).toFixed(1)}초{!accurate?' · 다시 해 보거나 도전 기록으로 남겨요.':''}</p>}
   {!quick&&<label><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>{roundCheck}</label>}
   {p.kind==='observe'&&<><label>{observation.label} · 활동 뒤<select value={after} onChange={e=>setAfter(e.target.value)}><option value="">선택하지 않음</option>{observation.options.map(v=><option key={v}>{v}</option>)}</select><p>앞: {before||'고르지 않음'} · 뒤: {after||'고르지 않음'} · 좋고 나쁨의 순위를 매기지 않아요.</p></label><label>비교 과정 확인 (느낌 응답은 선택)<select value={comparison} onChange={e=>setComparison(e.target.value)}><option value="">과정을 골라요</option><option value="compared" disabled={!before||!after}>앞뒤를 비교했어요{!before||!after?' (활동 전·뒤를 모두 골라야 해요)':''}</option><option value="uncertain">살펴봤지만 차이를 모르겠어요</option><option value="skip">느낌 응답은 생략하고 관찰 방법을 익혔어요</option></select></label></>}
   {round===2&&!soloRecord&&<label>오늘의 느낌 (선택)<select value={feeling} onChange={e=>setFeeling(e.target.value)}><option value="">선택하지 않음</option><option>새로운 방법을 해 봤어요</option><option>친구와 맞추는 게 즐거웠어요</option><option>다음에는 더 천천히 해 보고 싶어요</option></select></label>}
   {soloRecord?<div className="pp-solo-choices" role="group" aria-label="이번 과제 어땠어요?">
    {/* 혼자일 때는 세 가지만: 해냈어요(목표가 안 맞으면 '도전했어요'로 기록) · 한 번 더 · 쉬기. */}
    <button data-step-next className="pp-primary" data-solo-record="done" disabled={!completeReady&&(!validCount||!countsReady)} onClick={()=>save(completeReady?'complete':'partial')}>{completeReady?'✅ 해냈어요':'✅ 도전했어요'}</button>
    <button data-solo-record="again" onClick={()=>{setElapsed(0);resetRecord();if(p.id==='phone-play-105')setBingo(b=>b.map((v,i)=>Math.floor(i/3)===round?false:v));setPhase('plan');}}>🔁 한 번 더</button>
    <button data-solo-record="rest" onClick={()=>save('rest')}>😮‍💨 이번엔 쉴래요</button>
   </div>:<>
   <button data-step-next className="pp-primary" disabled={!completeReady} onClick={()=>save('complete')}>{round===2?'목표 확인 · 놀이 마치기':'목표 확인 · 다음 과제로'}</button>
   <button disabled={!moved||!participants.length||!validCount||!countsReady} onClick={()=>save('partial')}>{round===2?'도전한 만큼 기록 · 마치기':'도전한 만큼 기록 · 다음 과제로'}</button>
   <button onClick={()=>{setElapsed(0);resetRecord();if(p.id==='phone-play-105')setBingo(b=>b.map((v,i)=>Math.floor(i/3)===round?false:v));setPhase('plan');}}>같은 과제 다시 해보기</button><p>목표 확인 100점, 도전 기록 50점 · 기기가 판정하지 않는 참여 기록이에요.</p></>}
  </>)}
  {phase==='done'&&<p role="status">세 과제의 참여 기록을 저장했어요.</p>}
  {/* 혼자일 때는 관찰 참여가 없고, 기록 화면에는 위 세 버튼에 '쉬기'가 이미 있다. */}
  {['plan','active','countdown','record'].includes(phase)&&!(solo&&phase==='record'&&!practice)&&<div className="pp-panel"><button onClick={()=>save('rest')}>이번 과제 쉬기 · 0점 기록</button>{!solo&&<button onClick={()=>save('observe')}>이번 과제 관찰 참여 · 0점 기록</button>}</div>}{phase!=='done'&&<button className="pp-exit" onClick={teacher?backToRules:onExit}>{teacher?'그만두기':exitLabel}</button>}
 </section>;
}
