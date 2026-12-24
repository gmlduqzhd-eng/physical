import {useCallback} from 'react';
import {setVoiceOn} from './voicePrefs';
import {useTvVoice} from './useTvVoice';
import type {SayOptions} from './speechAnnouncer';

/**
 * 원정·표현 활동 등에서 쓰는 음성 안내. 대표 게임과 같은 안내기 하나를 쓰므로 목소리·빠르기·크기가 어디서나 같다.
 * paused를 넘기면 이 화면이 멈춘 동안 말과 놀이 음악이 함께 멈춘다.
 * priority=false면 읽던 말이 끝난 뒤 이어 읽는다.
 */
export const useVoiceCoach=({paused=false}:{paused?:boolean}={})=>{
 const voice=useTvVoice({paused}),enabled=voice.prefs.on,{say,stop}=voice;
 const speak=useCallback((text:string,priority=false,opts:SayOptions={})=>say(text,{long:true,...(priority?{priority:true}:{after:true}),...opts}),[say]);
 const toggleEnabled=useCallback(()=>setVoiceOn(!enabled),[enabled]);
 return {enabled,toggleEnabled,speak,stop,busy:voice.busy,fresh:voice.fresh};
};
