import {useActivityPause} from '../../../application/ActivityPauseContext';
import {StartRules} from '../StartRules';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {sfxPop,sfxSuccess,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {useBgmHold,useTvVoice} from '../../../application/useTvVoice';
import {useStepFocus} from '../../../application/useStepFocus';
import {useReportLessonActivity} from '../todayLessonActivity';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {StartPicture} from '../StartPicture';
import {isTeacherRun} from './common/teacherRun';
import {STRETCH_LEAD_SECONDS,STRETCH_POSES,STRETCH_SECONDS,breathStep,stretchFlipped,stretchResult,stretchRunSeconds,stretchSpeech,type StretchPoseId} from '../../../domain/stretchPoses';
import './common/MovementQuest.css';
import './StretchTimer.css';

interface Props {groupId:string;enqueueAction:(a:any)=>void;
 /** 오늘 수업 결과 카드의 '한 번 더'로 다시 연 판: 방금 고른 시간·자세로 바로 시작한다. */ again?:boolean;
 /** 수업방 학생 폰: 여러 대가 한꺼번에 읽지 않게 음성 안내를 쓰지 않는다. */ quiet?:boolean}

/** 그림 색. 사람은 예전 세 동작과 같은 색, 늘리는 팔다리는 빨강, 초록 화살표는 움직이는 쪽, 노란 점선은 당기는 느낌이 나는 곳. */
const C={skin:'#FDE047',face:'#713F12',body:'#38BDF8',leg:'#818CF8',far:'#6366F1',pull:'#F43F5E',go:'#34D399',feel:'#FBBF24',chair:'#B08968',wall:'#94A3B8'};
const Limb=({d,c,w=11}:{d:string;c:string;w?:number})=><path d={d} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none"/>;
const Hand=({x,y}:{x:number;y:number})=><circle cx={x} cy={y} r="5.5" fill={C.skin}/>;
/** turn: 옆을 보는 얼굴이면 눈과 입을 그쪽으로 조금 옮긴다. calm: 눈을 감은 얼굴. */
const Head=({x,y,turn=0,calm=false}:{x:number;y:number;turn?:number;calm?:boolean})=><>
 <circle cx={x} cy={y} r="16" fill={C.skin}/>
 {calm?<path d={`M ${x-9} ${y-2} q 3 3 6 0 M ${x+3} ${y-2} q 3 3 6 0`} stroke={C.face} strokeWidth="2.2" strokeLinecap="round" fill="none"/>
  :<><circle cx={x-6+turn} cy={y-2} r="2" fill={C.face}/><circle cx={x+6+turn} cy={y-2} r="2" fill={C.face}/></>}
 <path d={`M ${x-5+turn} ${y+4} q 5 5 10 0`} stroke={C.face} strokeWidth="2.5" strokeLinecap="round" fill="none"/>
</>;
/** 끝에 화살촉이 달린 초록 선. to는 화살촉 끝, back은 화살촉 두 날개의 끝. */
const Go=({d,to,back}:{d:string;to:[number,number];back:[number,number,number,number]})=><>
 <path d={d} stroke={C.go} strokeWidth="4" strokeLinecap="round" fill="none"/>
 <path d={`M ${back[0]} ${back[1]} L ${to[0]} ${to[1]} L ${back[2]} ${back[3]}`} stroke={C.go} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
</>;
const Feel=({d}:{d:string})=><path d={d} stroke={C.feel} strokeWidth="4" strokeLinecap="round" strokeDasharray="2 7" fill="none"/>;
const Floor=()=><path d="M 22 152 H 138" stroke={C.wall} strokeWidth="3" strokeLinecap="round"/>;
const Wall=()=><rect x="131" y="24" width="9" height="128" rx="3" fill={C.wall}/>;
const LegsFront=()=><><Limb d="M 80 105 L 62 146" c={C.leg} w={12}/><Limb d="M 80 105 L 98 146" c={C.leg} w={12}/></>;
const Torso=()=><Limb d="M 80 58 V 105" c={C.body} w={14}/>;
/** 앞에서 본 의자에 앉은 아랫몸. */
const SitFront=()=><><rect x="52" y="60" width="56" height="52" rx="9" fill="none" stroke={C.chair} strokeWidth="5"/><Limb d="M 48 112 H 112 M 52 114 V 150 M 108 114 V 150" c={C.chair} w={6}/>
 <Limb d="M 74 104 L 66 118 V 146" c={C.leg} w={12}/><Limb d="M 86 104 L 94 118 V 146" c={C.leg} w={12}/></>;
/** 옆에서 본 의자. */
const ChairSide=()=><Limb d="M 42 54 V 150 M 42 110 H 86 V 150" c={C.chair} w={6}/>;
const ArmsUp=()=><><Limb d="M 78 66 L 44 24" c={C.pull} w={10}/><Limb d="M 82 66 L 116 24" c={C.pull} w={10}/><Hand x={43} y={21}/><Hand x={117} y={21}/>
 <Go d="M 30 34 V 14" to={[30,12]} back={[24,20,36,20]}/><Go d="M 130 34 V 14" to={[130,12]} back={[124,20,136,20]}/></>;
/** 어깨 돌리기는 좌우가 같은 그림이라, 반대 방향일 때 화살표가 도는 쪽만 바꾼다. */
const ArmsShoulder=({back}:{back:boolean})=><><Limb d="M 80 64 L 47 74 L 66 58" c={C.pull} w={10}/><Limb d="M 80 64 L 113 74 L 94 58" c={C.pull} w={10}/><Hand x={66} y={58}/><Hand x={94} y={58}/>
 {back?<><Go d="M 36 60 A 15 15 0 1 0 40 84" to={[38,58]} back={[27,55,32,68]}/><Go d="M 124 60 A 15 15 0 1 1 120 84" to={[122,58]} back={[133,55,128,68]}/></>
  :<><Go d="M 36 60 A 15 15 0 1 0 40 84" to={[42,83]} back={[34,76,33,90]}/><Go d="M 124 60 A 15 15 0 1 1 120 84" to={[118,83]} back={[126,76,127,90]}/></>}</>;
const ArmsBelly=()=><><Limb d="M 80 64 L 54 80 L 72 92" c={C.body} w={10}/><Limb d="M 80 64 L 106 80 L 88 92" c={C.body} w={10}/><Hand x={73} y={92}/><Hand x={87} y={92}/>
 <circle cx="80" cy="90" r="23" fill="none" stroke={C.feel} strokeWidth="4" strokeLinecap="round" strokeDasharray="2 8"/>
 <Go d="M 106 40 q 8 -7 16 0 t 16 0" to={[140,38]} back={[133,31,132,44]}/></>;

type Draw=(back:boolean)=>ReactNode;
/** 동작마다 서서 하는 그림과 앉아서 하는 그림. 오른쪽을 보고 그리고, 반대쪽은 좌우를 뒤집어 보여 준다. */
const DRAW:Record<StretchPoseId,{stand:Draw;seat:Draw}>={
 reach_sky:{
  stand:()=><><Floor/><LegsFront/><Torso/><ArmsUp/><Head x={80} y={40}/></>,
  seat:()=><><Floor/><SitFront/><Torso/><ArmsUp/><Head x={80} y={40}/></>},
 side_stretch:{
  stand:()=><><Floor/><Limb d="M 74 105 L 56 146" c={C.leg} w={12}/><Limb d="M 74 105 L 94 146" c={C.leg} w={12}/><Limb d="M 90 62 Q 86 84 74 105" c={C.body} w={14}/><Limb d="M 90 68 L 110 82 L 86 98" c={C.body} w={9}/><Hand x={85} y={99}/>
   <Head x={98} y={44}/><Limb d="M 88 64 C 58 46, 78 10, 122 22" c={C.pull}/><Hand x={124} y={23}/><Feel d="M 68 58 Q 72 78 58 98"/><Go d="M 112 8 Q 132 8 144 24" to={[146,28]} back={[136,24,149,17]}/></>,
  seat:()=><><Floor/><SitFront/><Limb d="M 92 64 Q 90 86 80 104" c={C.body} w={14}/><Limb d="M 92 70 L 116 88 L 111 108" c={C.body} w={9}/><Hand x={111} y={109}/>
   <Head x={100} y={46}/><Limb d="M 90 66 C 60 48, 80 12, 124 24" c={C.pull}/><Hand x={126} y={25}/><Feel d="M 68 60 Q 74 78 64 96"/><Go d="M 114 9 Q 134 9 146 25" to={[148,29]} back={[138,25,151,18]}/></>},
 shoulder_roll:{
  stand:back=><><Floor/><LegsFront/><Torso/><Head x={80} y={38}/><ArmsShoulder back={back}/></>,
  seat:back=><><Floor/><SitFront/><Torso/><Head x={80} y={38}/><ArmsShoulder back={back}/></>},
 calf:{
  stand:()=><><Floor/><Wall/><Limb d="M 72 98 L 98 116 L 94 144 H 108" c={C.far}/><Limb d="M 72 98 L 32 144 H 46" c={C.pull} w={12}/><Limb d="M 72 98 L 92 62" c={C.body} w={14}/><Limb d="M 92 66 L 126 74" c={C.body} w={10}/><Limb d="M 92 64 L 126 58" c={C.body} w={10}/><Hand x={127} y={57}/><Hand x={127} y={75}/>
   <Head x={100} y={40} turn={4}/><Feel d="M 46 110 L 26 134"/><Go d="M 16 120 V 144" to={[16,147]} back={[9,139,23,139]}/></>,
  seat:()=><><Floor/><ChairSide/><Limb d="M 60 102 L 90 106 L 92 144 H 106" c={C.far}/><Limb d="M 60 102 L 94 110 L 128 142 L 138 124" c={C.pull} w={12}/><Limb d="M 60 102 V 62" c={C.body} w={14}/><Limb d="M 60 68 L 50 88 L 54 106" c={C.body} w={9}/><Hand x={54} y={107}/>
   <Head x={63} y={40} turn={4}/><Feel d="M 92 124 L 112 144"/><Go d="M 146 112 Q 138 98 124 100" to={[121,101]} back={[129,93,130,107]}/></>},
 thigh:{
  stand:()=><><Floor/><Wall/><Limb d="M 74 98 L 78 144 H 92" c={C.far}/><Limb d="M 74 98 L 74 128 L 40 116 L 34 102" c={C.pull}/><Limb d="M 74 98 V 60" c={C.body} w={14}/><Limb d="M 76 66 L 126 66" c={C.body} w={10}/><Hand x={127} y={66}/><Limb d="M 72 66 L 48 82 L 37 100" c={C.body} w={9}/><Hand x={36} y={102}/>
   <Head x={77} y={38} turn={4}/><Feel d="M 90 98 V 124"/><Go d="M 22 122 L 22 100" to={[22,97]} back={[15,105,29,105]}/></>,
  seat:()=><><Floor/><ChairSide/><Limb d="M 60 102 L 96 104 L 106 144 H 120" c={C.far}/><Limb d="M 60 102 L 92 114 L 60 138 L 68 146" c={C.pull}/><Limb d="M 60 102 V 62" c={C.body} w={14}/><Limb d="M 60 68 L 50 88 L 54 106" c={C.body} w={9}/><Hand x={54} y={107}/>
   <Head x={63} y={40} turn={4}/><Feel d="M 72 92 L 98 98"/><Go d="M 94 134 L 76 134" to={[73,134]} back={[81,127,81,141]}/></>},
 hamstring:{
  stand:()=><><Floor/><Limb d="M 54 94 L 68 118 L 50 144 H 64" c={C.far}/><Limb d="M 54 94 L 118 144 L 127 128" c={C.pull} w={12}/><Limb d="M 54 94 L 88 66" c={C.body} w={14}/><Limb d="M 86 70 L 82 94 L 68 112" c={C.body} w={9}/><Hand x={68} y={113}/>
   <Head x={102} y={52} turn={4}/><Feel d="M 82 128 L 102 143"/><Go d="M 92 26 Q 116 24 128 42" to={[130,46]} back={[120,41,134,35]}/></>,
  seat:()=><><Floor/><ChairSide/><Limb d="M 58 102 L 90 106 L 90 144 H 104" c={C.far}/><Limb d="M 58 102 L 96 112 L 130 142 L 139 126" c={C.pull} w={12}/><Limb d="M 58 102 L 80 68" c={C.body} w={14}/><Limb d="M 80 72 L 96 86 L 90 102" c={C.body} w={9}/><Hand x={90} y={103}/>
   <Head x={92} y={50} turn={4}/><Feel d="M 66 122 L 84 128"/><Go d="M 84 24 Q 108 22 120 40" to={[122,44]} back={[112,39,126,33]}/></>},
 ankle:{
  stand:()=><><Floor/><Wall/><Limb d="M 86 104 L 94 144 H 108" c={C.leg} w={12}/><Limb d="M 86 104 L 62 118 L 50 130 L 45 146" c={C.pull}/><Limb d="M 86 62 V 104" c={C.body} w={14}/><Limb d="M 86 68 L 126 68" c={C.body} w={10}/><Hand x={127} y={68}/><Limb d="M 86 68 L 62 82 L 78 98" c={C.body} w={9}/><Hand x={79} y={99}/>
   <Head x={86} y={42}/><Go d="M 58 144 A 20 14 0 1 1 68 126" to={[69,131]} back={[59,129,73,120]}/></>,
  seat:()=><><Floor/><ChairSide/><Limb d="M 60 102 L 90 106 L 88 144 H 102" c={C.far}/><Limb d="M 60 102 L 96 102 L 116 122 L 130 116" c={C.pull}/><Limb d="M 60 102 V 62" c={C.body} w={14}/><Limb d="M 60 68 L 50 88 L 54 106" c={C.body} w={9}/><Hand x={54} y={107}/>
   <Head x={63} y={40} turn={4}/><Go d="M 112 138 A 19 19 0 1 1 134 134" to={[131,138]} back={[134,126,142,137]}/></>},
 breath:{
  stand:()=><><Floor/><LegsFront/><Torso/><Head x={80} y={38} calm/><ArmsBelly/></>,
  seat:()=><><Floor/><SitFront/><Torso/><Head x={80} y={38} calm/><ArmsBelly/></>},
};
/** flipped: 반대쪽을 할 때 그림도 좌우를 뒤집는다. */
function PoseIllustration({id,name,seated,flipped=false,className=''}:{id:StretchPoseId;name:string;seated:boolean;flipped?:boolean;className?:string}){
 return <svg viewBox="0 0 160 160" className={`stretch-figure ${className}`} role="img" aria-label={`${name} · ${seated?'앉아서':'서서'} 하는 그림${flipped?' · 반대쪽':''}`} data-pose={id} data-seated={seated||undefined} data-flipped={flipped||undefined}>
  <circle cx="80" cy="82" r="72" className="stretch-figure-bg"/>
  <g transform={flipped&&id!=='shoulder_roll'?'translate(160 0) scale(-1 1)':undefined}>{DRAW[id][seated?'seat':'stand'](flipped)}</g>
 </svg>;
}

/** '한 번 더'가 이어받을, 이 화면에서 마지막으로 고른 시간과 자세. */
let chosen:{seconds:number;seated:boolean}={seconds:STRETCH_SECONDS[0],seated:false};

/**
 * 스트레칭 타이머: 한 번 시작하면 여덟 동작이 저절로 이어진다(다음 동작 그림 3초 → 안내 시간 → 다음).
 * 양쪽을 하는 동작은 반이 지나면 그림을 뒤집어 반대쪽을 알려 준다.
 * 선생님이 진행하면 끝에서 묻지 않고, 끝까지 안내한 동작만 한 것으로 적는다. 혼자 하기와 학생 폰은 했는지 스스로 고른다.
 */
export const StretchTimer=({groupId,enqueueAction,again=false,quiet=false}:Props)=>{
 const classroomPaused=useActivityPause(),[teacher]=useState(()=>!quiet&&isTeacherRun());
 const [seated,setSeated]=useState(again&&chosen.seated),[seconds,setSeconds]=useState(again?chosen.seconds:STRETCH_SECONDS[0]);
 const [phase,setPhase]=useState<'ready'|'lead'|'active'|'confirm'|'done'>(again?'lead':'ready'),[index,setIndex]=useState(0),[left,setLeft]=useState(STRETCH_LEAD_SECONDS),[paused,setPaused]=useState(false);
 // 끝까지 안내한 동작만 true. 건너뛴 동작은 한 것으로 세지 않는다.
 const [held,setHeld]=useState<boolean[]>([]);
 const sent=useRef(false),titleRef=useRef<HTMLHeadingElement>(null);
 const pose=STRETCH_POSES[index],running=phase==='lead'||phase==='active',last=index===STRETCH_POSES.length-1;
 const flipped=phase==='active'&&stretchFlipped(pose,left,seconds),how=seated?pose.seat:pose.stand;
 const stopped=paused&&running,doneCount=held.filter(Boolean).length;
 // 동작은 저절로 넘어가므로 초점은 시작할 때와 끝에 물을 때만 옮긴다(쉬기 단추에 둔 초점을 동작마다 빼앗지 않게).
 useStepFocus(titleRef,running?'run':phase);
 useBgmHold(stopped);
 const voice=useTvVoice({paused:stopped});
 /** 읽었으면 true. 음성 안내를 껐거나 못 하는 기기, 학생 폰에서는 false. */
 const say=(text:string)=>!quiet&&voice.say(text,{tone:'calm',long:true,priority:true});
 // 낭독기에는 동작과 쪽이 바뀔 때 한 번만 알린다. 음성 안내가 읽어 주면 겹쳐 알리지 않는다.
 const voiceOn=!quiet&&voice.prefs.on&&(voice.status==='ok'||voice.status==='unknown');
 const announce=!running?'':stopped?'멈췄어요.':voiceOn?'':flipped?pose.half:`${pose.name}. ${how}`;
 // '오늘 수업' 막대가 하는 중인지 알 수 있게 알린다. 확인 창이 떠 있는 동안에는 시간을 멈춘다.
 const pausedRef=useRef(paused);pausedRef.current=paused;
 // 동작을 반 넘게 했으면 넘어갈 때 한 데까지 기록한다. 그보다 적으면 기록되지 않는다고 막대가 먼저 알린다.
 const leaveRef=useRef(()=>{}),mostlyDone=teacher&&running&&doneCount*2>=STRETCH_POSES.length;
 useReportLessonActivity(teacher&&phase==='ready'?{gameId:'stretch',phase:'ready'}:running||phase==='confirm'?{gameId:'stretch',phase:running?'playing':'result',...(mostlyDone?{record:()=>leaveRef.current()}:{}),
  hold:()=>{if(pausedRef.current)return false;setPaused(true);return true;},release:()=>setPaused(false)}:null);
 useEffect(()=>{const hide=()=>{if(document.hidden)setPaused(true);};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[]);
 useEffect(()=>{if(!running||paused||classroomPaused)return;const timer=setInterval(()=>{if(!document.hidden)setLeft(t=>Math.max(0,t-1));},1000);return()=>clearInterval(timer);},[phase,index,running,paused,classroomPaused]);
 const nextPose=(done:boolean)=>{
  const list=[...held,done];setHeld(list);
  if(last){voice.stop();if(teacher)finish(true,list);else{setPhase('confirm');sfxPop();}return;}
  setIndex(index+1);setLeft(STRETCH_LEAD_SECONDS);setPhase('lead');
 };
 useEffect(()=>{
  if(left>0||!running)return;
  if(phase==='lead'){setLeft(seconds);setPhase('active');}else nextPose(true);
 },[phase,left]); // eslint-disable-line react-hooks/exhaustive-deps -- 남은 시간이 0이 된 순간에만 넘어간다
 // 스트레칭은 차분하게: 호루라기나 점수 소리를 쓰지 않는다. 다음 동작과 반대쪽은 차분한 말로, 읽지 못하면 부드러운 소리 하나로 알린다.
 useEffect(()=>{if(phase==='lead'&&!say(stretchSpeech(index,seated,seconds))&&index>0)sfxPop();},[phase,index]); // eslint-disable-line react-hooks/exhaustive-deps -- 동작이 바뀔 때 한 번만
 useEffect(()=>{if(flipped&&!say(pose.half??''))sfxPop();},[flipped]); // eslint-disable-line react-hooks/exhaustive-deps -- 반대쪽으로 바뀔 때 한 번만
 const start=()=>{unlockAudio();sfxTap();chosen={seconds,seated};setHeld([]);setIndex(0);setLeft(STRETCH_LEAD_SECONDS);setPaused(false);setPhase('lead');};
 const resume=()=>{unlockAudio();setPaused(false);};
 const pause=()=>{voice.stop();setPaused(true);};
 const finish=(joined:boolean,list=held)=>{
  if(sent.current)return;sent.current=true;
  const result=stretchResult(list,{joined,seconds,seated});
  setPhase('done');
  if(result.amount)sfxSuccess();else sfxPop();
  enqueueAction({id:crypto.randomUUID(),type:'INCREMENT_SCORE',payload:{id:groupId,...result},timestamp:Date.now()});
 };
 leaveRef.current=()=>{voice.stop();finish(true);};
 const minutes=(sec:number)=>Math.max(1,Math.round(stretchRunSeconds(sec)/60));
 return <section className="movement-quest stretch" aria-label="스트레칭 타이머" data-stretch={phase} data-stretch-index={index}>
  <p className="sr-only" role="status">{announce}</p>
  {phase==='ready'&&<>
   <header className="stretch-head"><div><h1 ref={titleRef} tabIndex={-1} data-play-title>스트레칭 타이머</h1></div>{!quiet&&<TvVoiceToggle voice={voice}/>}</header>
   {isTeacherRun()&&<StartPicture id="stretch" line={false}/>}
   <StartRules className="stretch-rules" rules={[seated?'의자에 앉아 화면을 봐요.':'제자리에 서서 화면을 봐요.','그림을 보고 천천히 따라 해요.',`${STRETCH_POSES.length}가지 동작이 저절로 이어져요. 약 ${minutes(seconds)}분이면 끝!`]}/>
   <button type="button" className="mq-primary stretch-start" onClick={start} data-step-next>▶ 시작</button>
   <p className="stretch-safe">🌿 반동을 주지 않고 천천히 해요. 편한 만큼만 하고, 아프면 바로 멈춰요.</p>
   <div className="stretch-options">
    <fieldset><legend>자세</legend>{([[false,'서서'],[true,'앉아서']] as const).map(([v,label])=><button key={label} type="button" aria-pressed={seated===v} onClick={()=>setSeated(v)}>{label}</button>)}</fieldset>
    <fieldset><legend>한 동작</legend>{STRETCH_SECONDS.map(n=><button key={n} type="button" aria-pressed={seconds===n} onClick={()=>setSeconds(n)}>{n}초</button>)}</fieldset>
   </div>
   <ol className="stretch-preview" aria-label="오늘 할 동작">{STRETCH_POSES.map((p,i)=><li key={p.id}><PoseIllustration id={p.id} name={p.name} seated={seated}/><b>{i+1}. {p.name}</b></li>)}</ol>
   <p className="stretch-legend">빨간 팔다리를 늘려요. 초록 화살표는 움직이는 쪽, 노란 점선은 당기는 느낌이 나는 곳이에요.</p>
  </>}
  {running&&<div className="stretch-stage" data-stopped={stopped||undefined}>
   <PoseIllustration id={pose.id} name={pose.name} seated={seated} flipped={flipped} className="stretch-figure-big"/>
   <div className="stretch-now">
    <p className="stretch-count">{index+1} / {STRETCH_POSES.length}{phase==='lead'&&<b> · {index===0?'곧 시작해요':last?'마지막 동작':'다음 동작'}</b>}</p>
    <h1 ref={titleRef} tabIndex={-1} data-play-title>{pose.name}</h1>
    <p className="stretch-how">{how}</p>
    <p className="stretch-side">{stopped?'멈췄어요. 준비되면 이어서 해요.':phase==='lead'?(pose.half?'그림을 보고 따라 할 준비를 해요.':'그림을 보고 준비해요.'):flipped?`🔄 ${pose.half}`:pose.id==='breath'?`🌬 ${breathStep(left,seconds)}`:pose.half?(pose.id==='shoulder_roll'?'한 방향으로 돌려요. 곧 방향을 바꿔요.':'한쪽 먼저 해요. 곧 반대쪽도 해요.'):'천천히 숨 쉬며 그대로 있어요.'}</p>
    <strong className="stretch-left" role="timer" aria-live="off">{phase==='lead'?left:`${left}초`}</strong>
    <div className="stretch-actions">
     {paused?<button type="button" className="mq-primary" onClick={resume} data-step-next>▶ 이어서 하기</button>:<button type="button" className="mq-primary" onClick={pause}>⏸ 잠깐 쉬기</button>}
     <button type="button" className="mq-secondary" onClick={()=>{voice.stop();nextPose(false);}} data-step-next="confirm">{last?'이 동작 건너뛰고 마치기':'이 동작 건너뛰기'}</button>
     {paused&&!last&&<button type="button" className="mq-secondary" onClick={()=>{const list=[...held,...Array.from({length:STRETCH_POSES.length-held.length},()=>false)];setHeld(list);setPaused(false);if(teacher)finish(true,list);else setPhase('confirm');}}>여기까지 하고 마치기</button>}
    </div>
    <p className="stretch-safe">천천히 해요. 아프면 바로 멈춰요.</p>
   </div>
  </div>}
  {teacher&&phase==='done'&&<p role="status">스트레칭 기록을 저장했어요.</p>}
  {(phase==='confirm'||(phase==='done'&&!teacher))&&<div className="stretch-ask">
   <h1 ref={titleRef} tabIndex={-1} data-play-title>스트레칭을 함께 했나요?</h1>
   <p>{doneCount===STRETCH_POSES.length?`${doneCount}가지 동작을 모두 안내했어요.`:doneCount?`${STRETCH_POSES.length}가지 중 ${doneCount}가지를 끝까지 안내했어요. 건너뛴 동작은 한 것으로 적지 않아요.`:'끝까지 안내한 동작이 없어요.'} 한 번만 고르면 기록돼요.</p>
   <div className="stretch-actions">
    {doneCount>0&&<button type="button" className="mq-primary" disabled={phase==='done'} onClick={()=>finish(true)} data-step-next>✅ 편한 만큼 했어요</button>}
    <button type="button" className={doneCount>0?'mq-secondary':'mq-primary'} disabled={phase==='done'} onClick={()=>finish(false)} data-step-next={doneCount>0?undefined:''}>쉬었어요 · 마치기</button>
   </div>
  </div>}
 </section>;
};
