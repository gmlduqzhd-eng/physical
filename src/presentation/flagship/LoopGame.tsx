import {useEffect,useRef,useState} from 'react';
import {rhythmStars,rhythmTimingHint,starText} from '../../domain/expeditionGuidance';
import {rhythmScore,type ExpeditionSnapshot} from '../../domain/flagship';
import {expeditionRhythm,rulesOf,settingsOf} from '../../domain/expeditionWorkshop';
import {useReportDevice} from './deviceStatusContext';
import {sfxBeat,sfxPop,unlockAudio} from '../../application/soundEffects';
import {getFxPrefs} from '../../application/fxPrefs';
import type {ExpeditionAction} from './MapGame';
export function LoopGame({snapshot:s,send,disabled,pending=false}:{snapshot:ExpeditionSnapshot;send:ExpeditionAction;disabled:boolean;pending?:boolean}){
 const index=Math.max(0,s.groups.findIndex(g=>g.id===s.groupId)),pattern=expeditionRhythm(s,index),me=s.groups[index],rules=rulesOf(me,s);
 const [recordingCompleted,setRecordingCompleted]=useState(false),[interrupted,setInterrupted]=useState(false),[sound,setSound]=useState(false),[beat,setBeat]=useState(0),[recording,setRecording]=useState(false),[time,setTime]=useState(-2400),[taps,setTaps]=useState<number[]>([]),[confirmed,setConfirmed]=useState(false),[audioError,setAudioError]=useState('');
 useReportDevice('touch','manual');
 const offset=useRef(0),start=useRef(0),latest=useRef({s,index,sound,disabled,recording});latest.current={s,index,sound,disabled,recording};
 useEffect(()=>{offset.current=s.serverTime-Date.now();},[s.serverTime]);
 useEffect(()=>{let last=-1;const timer=setInterval(()=>{const c=latest.current;if(c.disabled||document.hidden){if(c.recording){setRecording(false);setRecordingCompleted(false);setInterrupted(true);}return;}
  const recordingTime=performance.now()-start.current,clock=c.recording?recordingTime:Date.now()+offset.current-c.s.startedAt;
  const step=((Math.floor(clock/600)%8)+8)%8;setBeat(step);
  if(c.recording){setTime(recordingTime);if(recordingTime>=4800){setRecording(false);setRecordingCompleted(true);}}
  // 기록할 때는 첫 박을 세게 치는 북, 평소에는 우리 모둠은 북·다른 모둠은 실로폰으로 들려준다.
  if(c.sound&&step!==last&&!(c.recording&&recordingTime>=4800)){if(c.recording||c.s.groups[c.index]?.loop[step])sfxBeat(step===0);if(!c.recording&&c.s.groups.some((g,i)=>i!==c.index&&g.loop[step]))sfxPop();}last=step;
 },40);return()=>clearInterval(timer);},[]);
 useEffect(()=>{const cancel=()=>{if(document.hidden&&latest.current.recording){setRecording(false);setRecordingCompleted(false);setInterrupted(true);setConfirmed(false);}};document.addEventListener('visibilitychange',cancel);return()=>document.removeEventListener('visibilitychange',cancel);},[]);
 useEffect(()=>{if(disabled){setRecording(false);setRecordingCompleted(false);setInterrupted(true);setConfirmed(false);}},[disabled]);
 const toggleSound=()=>{unlockAudio();setSound(!sound);setAudioError(!sound&&getFxPrefs().on===false?'효과음이 꺼져 있어요. 소리 없이도 불빛을 보고 박자를 기록할 수 있어요.':'');};
 const score=rhythmScore(taps,pattern,600,rules.tolerance),loop=Array.from({length:8},(_,i)=>taps.some(t=>Math.round(t/600)===i)?1:0);
 return <><p className="loop-fine">우리 모둠의 불이 켜진 박자에 발 디딤·손뼉·작은 팔 동작을 연결해요. 한 사람은 박자 버튼을 맡고 다음 시도에 교대해요.</p><div className="flagship-city is-compact" aria-label="모둠의 리듬 발전 도시">{s.groups.map((g,i)=><div key={g.id} className={g.done?'lit':''} style={{height:80+(i%3)*25}}><span>{g.name}</span><i>{g.loop.length?'♫':'·'}</i></div>)}</div>
 <div className="flagship-beats" aria-label="8박자 패턴">{pattern.map((v,i)=><span key={i} className={`${v?'on':''} ${beat===i?'current':''}`}>{i+1}{v?' ●':' ·'}</span>)}</div>
 <p className="loop-rule"><b>●</b>에서 동작({settingsOf(s).move})을 하고 버튼을 눌러요. <b>·</b>에서는 쉬어요. 8박자를 1초에 한 번쯤 빠르기로 해요.</p><button disabled={disabled} onClick={toggleSound}>리듬 소리 {sound?'끄기':'켜기'}</button>
 {interrupted&&<p role="status">기록 도중 멈췄어요. 아래 입력은 비교용이며 제출할 수 없어요. 4박 준비부터 다시 시작해요.</p>}{audioError&&<p role="status">{audioError}</p>}
 <button disabled={disabled||pending||recording} onClick={()=>{unlockAudio();if(document.hidden||latest.current.disabled)return;setTaps([]);setConfirmed(false);setRecordingCompleted(false);setInterrupted(false);setTime(-2400);start.current=performance.now()+2400;setRecording(true);}}>4박 준비 후 박자 기록</button><p role="status">{recording?(time<0?`준비 ${Math.ceil(-time/600)}`:`기록 중 ${Math.min(8,Math.floor(time/600)+1)} / 8`):taps.length?`맞힌 박자 ${score.hits}/${score.expected} · ${starText(rhythmStars(score.accuracy,rules.quality))}`:'모둠의 동작을 먼저 연습한 뒤 기록해요.'}</p>
 {recording&&<button onClick={()=>{setRecording(false);setRecordingCompleted(false);setInterrupted(true);setConfirmed(false);}}>기록 중단하고 다시 연습</button>}
 {!recording&&taps.length>0&&<div className="flagship-note"><p>{rhythmTimingHint(taps,pattern)}</p><div className="flagship-beats" aria-label="목표 박자와 직접 입력 비교">{pattern.map((v,i)=><span key={i}>{i+1}: {v?'●':'·'} / {loop[i]?'입력':'쉼'}</span>)}</div><details><summary>입력 시간 상세</summary><p>{taps.map(t=>Math.round(t)).join(' · ')} ms (첫 박자부터)</p></details></div>}
 <button className="flagship-tap" disabled={disabled||!recording||time<0} onClick={()=>{const t=performance.now()-start.current;if(t>=0&&t<4800)setTaps(old=>old.length<24?[...old,t]:old);}}>박자 입력 · 손뼉/동작 후 누르기</button>
 <label className="flagship-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>모둠이 몸으로 리듬을 표현했고 다음에는 역할을 바꿔요.</span></label><button disabled={disabled||pending||recording||!recordingCompleted||!confirmed||!taps.length} onClick={()=>void send('loop',{rhythmVersion:2,elapsedMs:4800,taps,loop,quality:score.accuracy,movementConfirmed:true})}>우리 리듬을 도시에 연결</button><p className="loop-fine">박자 입력의 시간만 계산해요. 신체 동작은 모둠·교사가 확인하며 음성이나 마이크 소리를 녹음하지 않아요. 별 ⭐⭐ 이상이면 다음 문이 열려요. 다시 연습해서 바꿀 수 있어요.</p><p className="flagship-progress">연결된 모둠 {s.groups.filter(g=>g.done).length} / {s.groups.length} · 우리 모둠 {me.quality}%</p></>;
}
