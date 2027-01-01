import {useEffect,useState} from 'react';
import {BODY_SOUNDS,bodySound,type BodySound} from '../../../domain/solo/rhythms';
import {sfxTap,sfxTimed,type TimedSignal} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloSlots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import {useBeats} from './useBeats';
import type {SoloEngineProps} from './engine';

const BEATS=4,SIGNAL:Readonly<Record<BodySound,TimedSignal>>={belly:'belly',knee:'knee',clap:'beat',stomp:'step'};
type Step='pick'|'ready'|'play'|'fast'|'swap'|'solo';
const NEXT_MS:Partial<Record<Step,number>>={ready:2600,swap:4200};
/** 내 몸 악기: 네 칸에 몸 소리를 골라 넣고 함께 친다. 두 마디를 만들면 이어 붙여 혼자 친다. */
export function BodyGame({game,paused,still,say,finish}:SoloEngineProps){
 const [bars,setBars]=useState<BodySound[][]>([[],[]]),[bar,setBar]=useState(0),[step,setStep]=useState<Step>('pick');
 const alone=step==='solo',song=alone?[...bars[0],...bars[1]]:bars[bar],ms=step==='fast'?560:alone?620:720;
 useEffect(()=>{
  if(step==='pick')say(bar===0?'몸에서 나는 소리 네 개를 골라 줘!':'이번에는 다른 소리로 네 개 더!',{after:true});
  else if(step==='ready')say('나랑 같이 치자!',{after:true});
  else if(step==='swap')say('두 마디를 이어 붙일게. 이제 너 혼자 연주해 봐!',{after:true});
 },[step,bar,say]);
 useAfter(NEXT_MS[step]?`${bar}-${step}`:null,NEXT_MS[step]??0,()=>setStep(step==='ready'?'play':'solo'),paused);
 const playing=step==='play'||step==='fast'||alone;
 // 혼자 칠 때 앞의 한 번은 소리를 함께 내고, 뒤의 한 번은 박자만 알려 준다.
 const beat=useBeats(playing?`${bar}-${step}`:null,{count:song.length?song.length*2:BEATS*2,ms,paused,
  sound:(i,at)=>alone&&i>=song.length?sfxTimed('tick',at):sfxTimed(SIGNAL[song[i%song.length]],at),
  onEnd:()=>{
   if(step==='play')setStep('fast');
   else if(step==='fast'){if(bar===0){setBar(1);setStep('pick');}else setStep('swap');}
   else{const words=bars.map(b=>b.map(x=>bodySound(x).word).join(' '));finish({headline:'내 몸으로 만든 곡이 완성됐어요!',note:`🎼 ${words.join(' / ')}`,complete:true,metrics:{'내 곡':words.join(' / ')}});}
  }});
 const add=(id:string)=>{
  if(bars[bar].length>=BEATS)return;
  const s=id as BodySound,next=bars.map((b,i)=>i===bar?[...b,s]:b);if(!sfxTimed(SIGNAL[s]))sfxTap();setBars(next);
  if(next[bar].length===BEATS)setStep('ready');
 };
 const at=beat>=0?beat%song.length:-1,now=at>=0?bodySound(song[at]):null,quietNow=alone&&beat>=song.length;
 const slots=(step==='swap'||alone?[...bars[0],...bars[1]]:Array.from({length:BEATS},(_,i)=>bars[bar][i]??null)).map(s=>s?{figure:<DropFigure move={bodySound(s).move} hold/>,label:bodySound(s).word}:null);
 return <div className="solo-run" data-solo-run={game.id} data-round={bar} data-step={step}>
  <SoloDots total={3} now={alone||step==='swap'?2:bar}/>
  <SoloStage step={`${bar}-${step}-${quietNow}`} cue={step==='pick'?`소리 네 개 고르기 · ${bars[bar].length}/${BEATS}`:step==='ready'?'같이 칠 준비!':step==='swap'?'두 마디를 이어요':quietNow?'🫵 너 혼자!':step==='fast'?'조금 빠르게!':'같이 쳐요'}>
   {step!=='pick'&&<DropFigure still={still} hold={playing} move={quietNow?'look':now?now.move:'freeze'} title={now&&!quietNow?`${now.label}`:'연주하는 물방울'}/>}
  </SoloStage>
  <SoloSlots items={slots} now={at>=0?at:undefined} label="내 곡"/>
  {step==='pick'&&<SoloAnswers key={`p${bar}`} ask="몸 소리 고르기" quiet items={BODY_SOUNDS.map(b=>({id:b.id,label:b.label,figure:<DropFigure move={b.move} hold/>}))} onPick={add}/>}
 </div>;
}
