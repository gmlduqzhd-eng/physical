import {useEffect,useState} from 'react';
import {SLOW_ROUNDS,TEMPO,slowRounds} from '../../../domain/solo/rhythms';
import {shuffle} from '../../../domain/solo/riddles';
import type {DropMove} from '../../../domain/solo/types';
import {sfxNote,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import {useBeats} from './useBeats';
import type {SoloEngineProps} from './engine';

const ASK='가장 느릴 때, 내 몸은 어땠나요?';
const OPTIONS=[{label:'끝까지 천천히 움직였어요',headline:'느린 화면 속 주인공 같았어요!'},{label:'가끔 멈춰 섰어요',headline:'멈추지 않고 느린 건 어려운 기술이에요!'},{label:'나도 모르게 빨라졌어요',headline:'느리게가 빠르게보다 어렵지요!'}] as const;
const MOVES:readonly {move:DropMove;cue:string;say:string}[]=[
 {move:'swim',cue:'헤엄치기',say:'헤엄치듯 팔을 저어 봐.'},{move:'climb',cue:'밧줄 오르기',say:'밧줄을 잡고 오르듯 움직여 봐.'},{move:'waveArms',cue:'해초처럼 흔들기',say:'바닷속 해초처럼 흔들려 봐.'},{move:'march',cue:'우주에서 걷기',say:'우주에서 걷듯 제자리에서 걸어 봐.'},{move:'stretchTall',cue:'사과 따기',say:'높이 달린 사과를 따듯 팔을 뻗어 봐.'},
];
/** 느려지는 음악: 음악이 느려지면 몸도 느린 화면처럼, 음악이 끊기면 딱 멈춘다. */
export function SlowGame({game,paused,still,say,finish}:SoloEngineProps){
 const [rounds]=useState(()=>slowRounds()),[moves]=useState(()=>shuffle(MOVES,Math.random).slice(0,SLOW_ROUNDS)),[round,setRound]=useState(0),[part,setPart]=useState(0),[step,setStep]=useState<'hello'|'play'|'stop'|'ask'>('hello');
 const r=rounds[round],m=moves[round],tempo=TEMPO[r.tempos[part]];
 useEffect(()=>{if(step==='hello')say(round===0?`${m.say} 음악이 느려지면 너도 느린 화면처럼!`:m.say,{priority:true});else if(step==='ask')say(ASK,{after:true});},[step,round,m,say]);
 useAfter(step==='hello'||step==='stop'?`${round}-${step}`:null,step==='stop'?2600:round===0?6000:3400,()=>{
  if(step==='hello'){setPart(0);setStep('play');}
  else if(round+1<SLOW_ROUNDS){setRound(round+1);setStep('hello');}
  else setStep('ask');
 },paused);
 useBeats(step==='play'?`${round}-${part}`:null,{count:r.notes.length,ms:tempo.ms,paused,sound:(i,at)=>sfxNote(r.notes[i],at),onEnd:()=>{if(part+1<r.tempos.length)setPart(part+1);else{setStep('stop');sfxTimed('lap');}}});
 return <div className="solo-run" data-solo-run={game.id} data-round={round} data-step={step} data-tempo={step==='play'?r.tempos[part]:undefined}>
  <SoloDots total={SLOW_ROUNDS} now={step==='ask'?SLOW_ROUNDS:round}/>
  <SoloStage step={`${round}-${step}-${part}`} cue={step==='ask'?'다 했어요!':step==='stop'?'멈춰요!':step==='hello'?m.cue:tempo.cue}>
   <DropFigure key={step==='play'?`${round}-${part}`:step} still={still} hold={step==='stop'} move={step==='ask'?'cheer':m.move} pace={step==='play'?tempo.pace:1} title={`${m.cue}를 하는 물방울`}/>
  </SoloStage>
  {step==='ask'&&<SoloAnswers wide ask={ASK} items={OPTIONS.map((o,i)=>({id:String(i),label:o.label}))} onPick={id=>{const o=OPTIONS[Number(id)];finish({headline:o.headline,complete:true,metrics:{'가장 느릴 때':o.label}});}}/>}
 </div>;
}
