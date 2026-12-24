import {useCallback,useEffect,useRef,useState} from 'react';
import {MAP_GESTURES} from '../../domain/cooperativeMap';
import {STATION_NAMES,type ExpeditionSnapshot} from '../../domain/flagship';
import {sfxBeat,sfxPop,unlockAudio} from '../../application/soundEffects';
import {getFxPrefs} from '../../application/fxPrefs';
export function ExpeditionEnding({snapshot:s,practice,onRetry}:{snapshot:ExpeditionSnapshot;practice:boolean;onRetry:()=>void}){
 const [playing,setPlaying]=useState(false),[beat,setBeat]=useState(-1),[message,setMessage]=useState('');const timer=useRef<ReturnType<typeof setInterval>|null>(null);
 const stop=useCallback(()=>{if(timer.current)clearInterval(timer.current);timer.current=null;setPlaying(false);setBeat(-1);},[]);
 useEffect(()=>{const hide=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',hide);return()=>{document.removeEventListener('visibilitychange',hide);if(timer.current)clearInterval(timer.current);};},[stop]);
 // 우리 모둠의 박자는 북, 다른 모둠의 박자는 실로폰으로 불빛과 함께 들려준다.
 const play=()=>{stop();if(!s.groups.some(g=>g.loop.some(Boolean))){setMessage('아직 연결된 입력 박자가 없어요. 실제 박자를 기록한 뒤 들을 수 있어요.');return;}
  unlockAudio();const start=performance.now(),mine=Math.max(0,s.groups.findIndex(g=>g.id===s.groupId));let last=-1;setPlaying(true);setMessage(getFxPrefs().on?'북소리는 우리 모둠, 실로폰 소리는 다른 모둠이 누른 박자예요. 신체 동작 녹음은 아니에요.':'효과음이 꺼져 있어요. 아래 불빛과 기록으로 비교해요.');
  const tick=()=>{const now=Math.floor((performance.now()-start)/600);if(now>=8){stop();return;}if(now===last)return;last=now;setBeat(now);if(s.groups[mine]?.loop[now])sfxBeat(now===0);if(s.groups.some((g,i)=>i!==mine&&g.loop[now]))sfxPop();};
  tick();timer.current=setInterval(tick,40);};
 const me=s.groups.find(g=>g.id===s.groupId)??s.groups[0],history=s.mapRules?.history??me.mapHistory??[];
 return <section className="expedition-ending" aria-label="이번 원정의 끝장면"><p className="eyebrow">서로의 선택이 남긴 장면</p><h3>{s.game==='expedition-map'?'길과 몸짓으로 열린 기지':s.game==='expedition-loop'?'우리 반이 만든 박자':s.game==='expedition-ship'?'서로 맞추어 도착한 정거장':s.game==='expedition-rescue'?'바람을 지나 연결한 세 구조 목표':s.game==='expedition-shadow'?'같은 길·반전·역순으로 연결한 그림자':'세 문에 이어진 우리 모둠의 도움'}</h3>
  {s.game==='expedition-map'?history.length?<ol className="ending-path">{history.map((h,i)=><li key={i}><b>{STATION_NAMES[h.station]}</b><span>{MAP_GESTURES.find(g=>g.id===h.gesture)?.label}</span></li>)}</ol>:<p>세 문을 모두 열었어요. 예전 방식으로 한 원정은 길·몸짓 약속 기록을 보여 주지 않아요.</p>:s.game==='expedition-loop'?<><div className="flagship-beats">{Array.from({length:8},(_,i)=><span key={i} className={beat===i?'current':''}>{i+1}<small>{s.groups.filter(g=>g.loop[i]).length}모둠</small></span>)}</div><button onClick={()=>{if(playing)stop();else play();}}>{playing?'합주 멈추기':'이번 원정의 합주 다시 듣기'}</button></>:s.game==='expedition-ship'?<><div className="ending-docks" aria-label="도착한 세 정거장">{[1,2,3].map(n=><span key={n} data-docked={me.ship.checkpoint>=n}>{n}정거장 {me.ship.checkpoint>=n?'✓':''}</span>)}</div><p>가상 정거장 {me.ship.checkpoint}/3 · 경계 접촉 {me.ship.bumps}회. 다음에는 정거장 앞에서 두 방향을 더 일찍 줄여 봐요.</p></>:<p>친구의 어떤 신호가 다음 문에 도움이 됐는지 한 가지 나누어 봐요.</p>}
  <p role="status">{message}</p><p>이 장면은 게임 안의 선택·입력 기록이에요. 실제 움직임·운동 능력이나 모든 학생의 참여를 증명하지 않아요.</p>{practice&&<button className="flagship-primary" onClick={()=>{stop();onRetry();}}>{s.game==='expedition-map'?'다른 길·약속으로 한 번 더':'방법을 바꾸어 다시 연습'}</button>}
 </section>;
}
