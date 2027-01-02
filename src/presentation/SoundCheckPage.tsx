import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useFxPrefs} from '../application/fxPrefs';
import {useTvVoice} from '../application/useTvVoice';
import {sfxChange,sfxCheer,sfxCoin,sfxCountdown,sfxFail,sfxFanfare,sfxGather,sfxGo,sfxStop,sfxSuccess,sfxSurprise,sfxTimerTick,unlockAudio} from '../application/soundEffects';
import type {SpeechTone} from '../application/speechText';
import {FxButton,ReadAllButton,VoiceGuideButton} from './components/DisplayButtons';
import {TeacherVoiceRecorder} from './components/TeacherVoiceRecorder';
import {usePackFold} from '../application/usePackFold';
import {PackFold} from './components/PackFold';
import './SoundCheckPage.css';

/** 징·꽹과리 녹음을 받은 곳. 공공누리 제1유형이라 출처를 화면에 꼭 적어야 한다(docs/licenses/SOUNDS.md). */
const GUGAK_SOUNDS_URL='https://www.gugak.go.kr/digitaleum/front/monotone/list.do';

/** 소리를 모아 두는 갈래. 휴대폰에서는 첫 갈래만 펴 둔다. */
const KINDS=[{id:'signal',title:'수업 신호'},{id:'result',title:'점수와 결과'},{id:'surprise',title:'깜짝 이벤트'}] as const;
/** 소리 말뜻: 소리마다 뜻이 하나다. every가 있으면 수업에서처럼 1초마다 이어서 들려준다(남은 수를 넘긴다). */
const SOUNDS:ReadonlyArray<{id:string;kind:typeof KINDS[number]['id'];label:string;use:string;play:(left:number)=>void;every?:readonly number[]}>=[
 {id:'ready',kind:'signal',label:'준비',use:'나무 소리 똑, 똑, 똑. 시작하기 전 셋을 세요.',play:sfxCountdown,every:[3,2,1]},
 {id:'go',kind:'signal',label:'시작',use:'짧은 호루라기. 이 소리가 나면 움직여요.',play:sfxGo},
 {id:'stop',kind:'signal',label:'끝',use:'긴 호루라기. 잠깐 멈출 때도, 다 끝났을 때도 이 소리가 나면 멈춰요.',play:sfxStop},
 {id:'change',kind:'signal',label:'동작 바꾸기',use:'손뼉 한 번. 다음 동작이나 다음 차례로 넘어가요.',play:sfxChange},
 {id:'coin',kind:'result',label:'점수',use:'맑은 두 음. 점수를 얻었을 때 나요.',play:sfxCoin},
 {id:'success',kind:'result',label:'성공',use:'올라가는 네 음. 해냈을 때 나요.',play:sfxSuccess},
 {id:'fail',kind:'result',label:'아쉬워요',use:'낮고 부드러운 두 음. 다시 해 보면 돼요.',play:sfxFail},
 {id:'result',kind:'result',label:'결과 발표',use:'짧은 가락과 손뼉. 결과를 볼 때 나요.',play:()=>sfxFanfare()},
 {id:'cheer',kind:'result',label:'축하',use:'꽹과리 세 번과 여럿이 치는 손뼉. 다 함께 축하해요.',play:sfxCheer},
 {id:'gather',kind:'signal',label:'모이기',use:'징 소리. 활동이 모두 끝나 선생님 앞에 모여요.',play:sfxGather},
 {id:'golden',kind:'surprise',label:'황금 신호',use:'반짝이는 쇠 소리. 점수가 두 배예요.',play:()=>sfxSurprise('golden')},
 {id:'reverse',kind:'surprise',label:'거꾸로',use:'오르내리는 피리 소리. 거꾸로 해요.',play:()=>sfxSurprise('reverse')},
 {id:'freeze',kind:'surprise',label:'얼음',use:'딱 한 번 치는 소리. 그대로 멈춰요.',play:()=>sfxSurprise('freeze')},
 {id:'speed',kind:'surprise',label:'빨리빨리',use:'차르르 흔드는 소리. 신호가 빨라져요.',play:()=>sfxSurprise('speed')},
 {id:'last',kind:'signal',label:'마지막 초읽기',use:'나무 소리가 1초마다 나고, 마지막 셋은 더 크고 높아져요.',play:left=>sfxTimerTick(left),every:[5,4,3,2,1]},
];
const SAMPLES:ReadonlyArray<{tone:SpeechTone;label:string;text:string}>=[
 {tone:'calm',label:'차분하게',text:'이제 준비운동을 해 볼까요? 천천히 두 팔을 위로 올려요.'},
 {tone:'normal',label:'보통',text:'신호가 나오면 세 명씩 모여요. 옆 친구와 부딪히지 않게 주위를 봐요.'},
 {tone:'excited',label:'신나게',text:'마지막 승부예요! 조금만 더 힘내 봐요!'},
];

/** 소리 미리듣기: 소리마다 무슨 뜻인지 들어 보고, 음성 안내 말투를 듣고, 선생님 목소리를 녹음한다. */
export function SoundCheckPage(){
 const fold=usePackFold(),[recordFold]=useState(fold),voice=useTvVoice(),fx=useFxPrefs(),timers=useRef<ReturnType<typeof setTimeout>[]>([]);
 // 녹음 칸은 들어올 때의 모양을 지킨다: 창 크기가 바뀌어 다시 그리면 하던 녹음이 사라진다(recordFold).
 const blocked=voice.status==='unsupported'||voice.status==='no-korean';
 const quiet=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
 useEffect(()=>quiet,[]);
 // 활동 검색에서 '녹음'을 고르면(#teacher-voice-title) 한참 아래에 있는 녹음 칸으로 바로 내려간다.
 const {hash}=useLocation();
 useEffect(()=>{if(hash==='#teacher-voice-title')document.getElementById('teacher-voice-title')?.scrollIntoView({block:'start'});},[hash]);
 const play=({play:sound,every=[0]}:typeof SOUNDS[number])=>{
  quiet();voice.stop();unlockAudio();
  // 첫 소리는 누른 순간에 낸다(iOS는 손동작 안에서만 소리를 깨운다).
  sound(every[0]);timers.current=every.slice(1).map((left,i)=>setTimeout(()=>sound(left),(i+1)*1000));
 };
 return <main className="sound-check sky-page" id="main">
  <header className="sound-check-head">
   <h1 className="sky-head">소리 미리듣기</h1>
   <p>소리마다 뜻이 하나예요. 어느 놀이에서나 같은 소리는 같은 뜻이에요. 수업 전에 TV 스피커로 들어 보고, 소리 크기도 맞춰 두세요.</p>
  </header>
  <section aria-labelledby="sound-check-fx">
   <h2 id="sound-check-fx">효과음의 뜻</h2>
   <p className="sound-check-tip"><b>아이들과 약속해요: 짧으면 시작, 길면 끝.</b> 첫 시간에 호루라기 두 가지를 번갈아 들려주고, 듣기만 하고 움직이거나 멈춰 보게 해 주세요. 손뼉 소리까지 익히면 화면을 보지 않아도 따라올 수 있어요.</p>
   <div className="sound-check-switch"><FxButton/>{!fx.on&&<p role="status">효과음이 꺼져 있어 아래 단추를 눌러도 소리가 나지 않아요.</p>}</div>
   {KINDS.map(k=>{const list=SOUNDS.filter(s=>s.kind===k.id);return <PackFold key={k.id} level={3} className="sound-check-kind" titleId={`sound-check-${k.id}`} title={k.title} count={`${list.length}가지`} fold={fold} start={k.id==='signal'}><ul className="sound-check-list">
    {list.map(s=><li key={s.id} data-sound={s.id}>
     <div><b>{s.label}</b><span>{s.use}</span></div>
     <button type="button" className="ui-btn" aria-label={`들어 보기: ${s.label}`} onClick={()=>play(s)}><span aria-hidden="true">▶</span> 들어 보기</button>
    </li>)}
   </ul></PackFold>;})}
  </section>
  <PackFold className="sound-check-part" titleId="sound-check-voice" title="음성 안내" fold={fold}>
   <p className="sound-check-voice-name">목소리: {blocked?voice.recordings?'이 기기에서는 선생님이 녹음한 말만 나와요':'이 기기는 음성 안내가 안 돼요':voice.voiceName??'이 기기의 기본 목소리'}</p>
   <p className="sound-check-note">목소리는 이 기기와 브라우저에 들어 있는 것 가운데 골라요. 윈도우에서는 엣지에 더 자연스러운 한국어 목소리가 들어 있는 경우가 많아요. 딱딱하게 들리면 엣지 브라우저에서 들어 보세요.</p>
   <ul className="sound-check-list">
    {SAMPLES.map(s=><li key={s.tone}>
     <div><b>{s.label}</b><span>{s.text}</span></div>
     <button type="button" className="ui-btn" disabled={blocked||!voice.prefs.on} aria-label={`들어 보기: ${s.label}`} onClick={()=>{quiet();unlockAudio();voice.say(s.text,{tone:s.tone,force:true,long:true,priority:true});}}><span aria-hidden="true">▶</span> 들어 보기</button>
    </li>)}
   </ul>
   <div className="sound-check-switch"><VoiceGuideButton/><ReadAllButton/></div>
   <p className="sound-check-note">같은 신호가 되풀이되면 처음 한 번만 읽고, 그다음부터는 손뼉 소리로 알려요. 화면을 보기 어려운 학생이 있으면 ‘신호 모두 읽기’를 켜 주세요. 여기서 바꾸면 모든 활동에 함께 적용돼요. 말 빠르기와 크기는 놀이 화면의 음성 안내 설정에서 바꿔요.</p>
  </PackFold>
  <PackFold className="sound-check-part" titleId="teacher-voice-title" title="우리 선생님 목소리" fold={recordFold} start={hash==='#teacher-voice-title'}><TeacherVoiceRecorder/></PackFold>
  <PackFold className="sound-check-part" titleId="sound-check-credit" title="소리의 출처" fold={fold}>
   <p className="sound-check-note">징과 꽹과리 소리는 국립국악원이 공공누리 제1유형(출처표시)으로 개방한 ‘국악기 디지털 음원’을 짧게 자르고 크기를 맞춰 썼어요. 원래 소리는 <a href={GUGAK_SOUNDS_URL} target="_blank" rel="noopener noreferrer">국립국악원 누리집(www.gugak.go.kr, 새 창) ↗</a>에서 무료로 받을 수 있어요.</p>
   <p className="sound-check-note">다른 악기 소리와 손뼉, 호루라기 소리는 누구나 쓸 수 있게 공개된 녹음 모음(VCSL, CC0)으로 만들었어요. 바람·비·천둥·물방울 소리는 녹음이 아니라 앱이 직접 만들어 내요.</p>
  </PackFold>
  <p className="sound-check-links"><Link to="/manual">← 이용 안내로</Link> · <Link to="/hub">활동 찾기</Link></p>
 </main>;
}
