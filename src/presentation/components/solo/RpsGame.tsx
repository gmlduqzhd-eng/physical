import {useEffect,useState} from 'react';
import {HANDS,RPS_ROUNDS,duel,handOf,pick,type Duel,type Hand} from '../../../domain/solo/battles';
import {sfxPop,sfxSuccess,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const COUNT=['가위…','바위…','보!'] as const;
const REACT:Record<Duel,{cue:string;say:string;mark:string}>={
 win:{cue:'이겼다! 만세!',say:'네가 이겼어! 두 팔 들고 만세!',mark:'⭕'},
 lose:{cue:'졌다! 흐물흐물~',say:'내가 이겼다! 흐물흐물 녹아 봐.',mark:'💧'},
 draw:{cue:'비겼다! 콩콩!',say:'비겼네! 제자리에서 콩콩 두 번!',mark:'➖'},
};
/** 온몸 가위바위보: 물방울이 낼 것을 먼저 정해 두고 '보!'에 보여 준다. 학생은 자기가 낸 것을 누른다. */
export function RpsGame({game,paused,still,say,finish}:SoloEngineProps){
 const [round,setRound]=useState(0),[beat,setBeat]=useState(0),[me,setMe]=useState<Hand|null>(null),[log,setLog]=useState<Duel[]>([]);
 const [drops]=useState<Hand[]>(()=>Array.from({length:RPS_ROUNDS},()=>pick(HANDS,Math.random).id));
 const drop=drops[round],result=me&&duel(me,drop),shown=beat>=3;
 useEffect(()=>{if(beat===0)say('가위, 바위, 보!',{priority:true});},[round,beat,say]);
 useAfter(shown?null:`${round}-${beat}`,beat===0?800:650,()=>{sfxTimed(beat===2?'start':'tick');setBeat(beat+1);},paused);
 useAfter(result?`r${round}`:null,2900,()=>{
  if(round+1<RPS_ROUNDS){setMe(null);setBeat(0);setRound(round+1);return;}
  const won=log.filter(d=>d==='win').length,lost=log.filter(d=>d==='lose').length;
  finish({headline:won>lost?`${RPS_ROUNDS}판 가운데 ${won}판 이겼어요!`:won===lost?'물방울과 막상막하였어요!':'이번에는 물방울이 더 많이 이겼어요!',complete:true,
   metrics:{'이긴 판':`${won}판`,'진 판':`${lost}판`,'비긴 판':`${RPS_ROUNDS-won-lost}판`}});
 },paused);
 const choose=(id:string)=>{const mine=id as Hand,r=duel(mine,drop);setMe(mine);setLog([...log,r]);if(r==='win')sfxSuccess();else sfxPop();say(REACT[r].say,{after:true});};
 return <div className="solo-run" data-solo-run={game.id} data-round={round} data-step={result??(shown?'ask':'count')}>
  <SoloDots total={RPS_ROUNDS} now={round} marks={log.map(d=>REACT[d].mark)}/>
  <SoloStage step={`${round}-${beat}-${me}`} cue={result?REACT[result].cue:shown?`물방울은 ${handOf(drop).label}!`:COUNT[beat]}>
   <DropFigure still={still} hold={shown&&!result} move={result==='win'?'melt':result==='lose'?'cheer':result==='draw'?'hop':shown?handOf(drop).move:'march'} face={result==='win'?'oh':undefined} title={shown?`물방울이 ${handOf(drop).label}를 냈어요`:'물방울이 준비해요'}/>
   {shown&&!result&&<span className="solo-hand" aria-hidden="true">{handOf(drop).emoji}</span>}
  </SoloStage>
  {shown&&!result&&<SoloAnswers ask="나는 무엇을 냈나요?" items={HANDS.map(h=>({id:h.id,label:h.label,emoji:h.emoji}))} onPick={choose}/>}
 </div>;
}
