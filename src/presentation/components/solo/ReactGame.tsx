import {useEffect,useState} from 'react';
import {DIR_TEXT,dodgeSet,feintSet,keeperSet,type ReactSet} from '../../../domain/solo/battles';
import {sfxChange,sfxPop,sfxTap} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const SETS:Readonly<Record<string,()=>ReactSet>>={'solo-battle-feint':feintSet,'solo-battle-dodge':dodgeSet,'solo-battle-keeper':keeperSet};
/** 맞는 쪽 화살표는 조금 늦게 보인다: 먼저 스스로 보고 움직일 틈을 준다. */
const HINT_MS=650;
type Step='wait'|'ready'|'go'|'hint'|'ask';
/** 보고 재빨리 움직이는 놀이(속임수 대장·날아오는 공 피하기·골키퍼 한판). 손을 대지 않고 이어 가다가 끝에 한 번만 묻는다. */
export function ReactGame({game,paused,still,say,finish}:SoloEngineProps){
 const [set]=useState(()=>SETS[game.id]()),[i,setI]=useState(0),[step,setStep]=useState<Step>('wait');
 const cue=set.cues[i],ball=cue.go.lane;
 useEffect(()=>{if(step==='wait')say('준비… 시작!',{priority:true});else if(step==='ask')say(set.ask,{after:true});},[step,set.ask,say]);
 const ms=step==='wait'?1900:step==='ready'?cue.ready.ms:step==='go'?(ball?cue.go.ms:HINT_MS):1100;
 useAfter(step==='ask'?null:`${i}-${step}`,ms,()=>{
  if(step==='wait'){setStep('ready');sfxTap();}
  else if(step==='ready'){setStep('go');if(ball)sfxTap();else sfxChange();}
  else if(step==='go'){setStep('hint');if(ball)sfxPop();}
  else if(i+1<set.cues.length){setI(i+1);setStep('ready');}
  else setStep('ask');
 },paused);
 const answer=DIR_TEXT[cue.answer],live=step==='go'||step==='hint';
 return <div className="solo-run" data-solo-run={game.id} data-round={i} data-step={step}>
  <SoloDots total={set.cues.length} now={step==='ask'?set.cues.length:i}/>
  <SoloStage step={step==='ask'?'ask':'play'} cue={step==='wait'?'준비…':step==='ask'?'다 했어요!':step==='hint'?`${answer.arrow} ${answer.label}`:ball&&live?set.shout??'피해요!':step==='go'?'지금!':'잘 봐요…'}>
   <DropFigure still={still} hold={step==='ready'||live} move={step==='wait'?'march':step==='ask'?'cheer':live?cue.go.move:cue.ready.move} face={step==='ready'&&!ball?'wink':undefined} title="물방울"/>
   {ball&&live&&<span key={i} className="solo-ball" data-lane={ball} data-state={step} style={{animationDuration:`${cue.go.ms}ms`,animationPlayState:paused?'paused':undefined}} role="img" aria-label={ball==='down'?'공이 머리로 와요':ball==='center'?'공이 가운데로 와요':`공이 화면 ${ball==='left'?'왼쪽':'오른쪽'}으로 와요`}>{set.ball??'⚾'}</span>}
  </SoloStage>
  {step==='ask'&&<SoloAnswers wide ask={set.ask} items={set.options.map((o,n)=>({id:String(n),label:o.label}))} onPick={id=>{const o=set.options[Number(id)];finish({headline:o.headline,complete:true,metrics:{[set.metric]:o.label}});}}/>}
 </div>;
}
