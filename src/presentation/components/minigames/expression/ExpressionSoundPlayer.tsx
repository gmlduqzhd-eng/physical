import {useEffect,useRef,useState} from 'react';
import {msUntilSignalEnds,sfxBeat,sfxSoundColor,unlockAudio} from '../../../../application/soundEffects';
import type {ExpressionSound} from './expressionClarity';

const TONE_LABEL={drop:'물방울',drum:'북',wind:'바람',rain:'비',thunder:'천둥',sun:'햇살'} as const;
/** 할 일을 읽는 동안 박자를 미루는 가장 긴 시간과, 바뀜 신호 뒤에 두는 짧은 틈. */
const READ_WAIT_MS=8000,START_GAP_MS=400;
/**
 * 표현 활동에 앱이 직접 내는 소리. 음원이나 영상 없이도 박자·신호에 맞춰 할 수 있게 한다.
 * beat: 단계마다 정한 빠르기의 박자 · freeze: 박자가 멈추면 얼음 · tones: 단계마다 다른 소리 색깔.
 * 단계가 바뀌는 신호(말 또는 손뼉)는 활동 화면이 한 번 내고, 박자는 그 말을 다 읽은 뒤에 시작한다.
 */
export function ExpressionSoundPlayer({sound,step,running,busy}:{sound:ExpressionSound;step:number;running:boolean;/** 할 일을 읽는 중이면 true. */busy?:()=>boolean}){
 const [on,setOn]=useState(true),[pulse,setPulse]=useState(0),[frozen,setFrozen]=useState(false),[hidden,setHidden]=useState(()=>typeof document!=='undefined'&&document.hidden);
 // 다른 탭이나 화면을 보는 동안에는 소리를 내지 않는다.
 useEffect(()=>{const sync=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',sync);return()=>document.removeEventListener('visibilitychange',sync);},[]);
 const playing=on&&running&&!hidden;
 // 정해진 단계의 5초 얼음은 그 단계에서 한 번만 한다. 멈췄다 다시 시작하거나 탭을 다녀와도 되풀이하지 않는다.
 const held=useRef<{step:number;until:number}|null>(null);
 useEffect(()=>{
  if(!playing){setFrozen(false);return;}
  let beat=0,timer:ReturnType<typeof setTimeout>;
  const limit=performance.now()+READ_WAIT_MS;
  // 말·호루라기와 박자가 겹치지 않게 기다렸다가 시작한다(말이 안 끝나는 기기에서도 8초를 넘기지 않는다).
  const afterReading=(begin:()=>void)=>{const wait=()=>{if((busy?.()||msUntilSignalEnds()>0)&&performance.now()<limit)timer=setTimeout(wait,100);else begin();};timer=setTimeout(wait,START_GAP_MS);};
  if(sound.kind==='tones'){
   const kind=sound.tones[Math.min(step,sound.tones.length-1)];
   const play=()=>{sfxSoundColor(kind);setPulse(p=>p+1);timer=setTimeout(play,kind==='thunder'||kind==='sun'?3200:kind==='drum'?1400:1800);};
   afterReading(play);return()=>clearTimeout(timer);
  }
  const bpm=sound.kind==='beat'?sound.bpm[Math.min(step,sound.bpm.length-1)]:sound.bpm,gap=60000/bpm;
  // 얼음 놀이: 6~10초 박자를 낸 뒤 3초 쉬고, 다시 이어 간다.
  const start=performance.now();
  if(sound.kind==='freeze'&&sound.holdStep===step&&held.current?.step!==step)held.current={step,until:start+5000};
  // 얼음 중에 멈췄다 다시 시작하면 남은 시간만 이어 간다.
  const hold=sound.kind==='freeze'&&held.current?.step===step&&held.current.until>start;
  let until=Infinity,silentUntil=hold?held.current!.until:0;
  if(hold)setFrozen(true);
  const tick=()=>{
   const now=performance.now();
   if(sound.kind==='freeze'){
    if(now>=until&&!silentUntil){silentUntil=now+3000;setFrozen(true);}
    if(silentUntil&&now>=silentUntil){silentUntil=0;until=now+6000+Math.random()*4000;setFrozen(false);}
   }
   if(!silentUntil){sfxBeat(beat%4===0);setPulse(p=>p+1);beat++;}
   timer=setTimeout(tick,gap);
  };
  // 바로 얼음으로 시작하는 단계는 조용한 채로 시작하므로 기다리지 않는다.
  if(hold)tick();else afterReading(()=>{if(sound.kind==='freeze')until=performance.now()+6000+Math.random()*4000;tick();});
  return()=>{clearTimeout(timer);setFrozen(false);};
 },[playing,sound,step,busy]);
 const label=sound.kind==='tones'?`${TONE_LABEL[sound.tones[Math.min(step,sound.tones.length-1)]]} 소리`:sound.kind==='beat'?`박자 ${sound.bpm[Math.min(step,sound.bpm.length-1)]}`:frozen?'멈춤! 얼음':`박자 ${sound.bpm} · 소리가 멈추면 얼음`;
 return <div className="expression-sound" data-frozen={frozen?'yes':'no'}>
  <span className="expression-sound-dot" key={pulse} aria-hidden="true"/>
  <strong>{label}</strong>
  {sound.kind==='freeze'&&<span className="expression-sound-sr" role="status">{frozen?'멈춤! 얼음':''}</span>}
  {sound.kind==='freeze'&&frozen&&<div className="expression-freeze-overlay" data-testid="freeze-overlay" aria-hidden="true">얼음!</div>}
  <button type="button" aria-pressed={on} onClick={()=>{unlockAudio();setOn(!on);}}>{on?'소리 끄기':'소리 켜기'}</button>
  <small>앱이 내는 {sound.kind==='tones'?'소리':'박자 소리'}예요. 단계가 바뀌면 신호가 나와요.</small>
 </div>;
}
