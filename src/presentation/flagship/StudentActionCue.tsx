import {useEffect,useState} from 'react';
import {STUDENT_ACTIONS} from '../../domain/playRecipes';
import {FLAGSHIP_SAY,type FlagshipId} from '../../domain/flagship';
import {unlockAudio} from '../../application/soundEffects';
import {useTvVoice} from '../../application/useTvVoice';
import {setVoiceOn} from '../../application/voicePrefs';
/** 짧은 안내 읽기: 처음에는 꺼져 있다. 다른 놀이와 같은 안내기·목소리를 쓰고, 화면 글 대신 말로 하기 좋은 문장을 읽는다. */
export function StudentActionCue({game,disabled}:{game:FlagshipId;disabled:boolean}){
 const cue=STUDENT_ACTIONS[game],[voice,setVoice]=useState(false),{prefs,status,say,stop}=useTvVoice(),reads=voice&&prefs.on;
 useEffect(()=>{if(!reads||disabled||document.hidden)return;say(FLAGSHIP_SAY[game],{long:true,tone:'calm'});const hide=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',hide);return()=>{document.removeEventListener('visibilitychange',hide);stop();};},[reads,disabled,game,say,stop]);
 const toggle=()=>{unlockAudio();setVoice(!reads);if(!reads&&!prefs.on)setVoiceOn(true);};
 return <section className="student-action-cue" aria-label="한눈에 보는 지금 할 행동"><span aria-hidden="true">{cue.icon}</span><div><h3>{cue.title}</h3><p>{cue.text}</p></div><button disabled={disabled||status==='unsupported'} aria-pressed={reads} onClick={toggle}>{reads?'짧은 음성 끄기':'짧은 안내 읽기'}</button></section>;
}
