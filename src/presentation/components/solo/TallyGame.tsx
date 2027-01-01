import {useEffect,useState} from 'react';
import {TALLIES,bestLine} from '../../../domain/solo/records';
import {addBest} from '../../../domain/solo/book';
import {changeBook,readBook} from '../../../application/soloBookStore';
import {sfxPop,sfxSuccess,sfxTap} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import type {SoloEngineProps} from './engine';

/** 방법을 고르고 다섯 번 해 본 뒤 됐는지 누르는 놀이(양말 공 골인 등). 방법마다 내 최고 기록을 따로 둔다. */
export function TallyGame({game,still,say,finish}:SoloEngineProps){
 const t=TALLIES[game.id],[level,setLevel]=useState<string|null>(null),[log,setLog]=useState<boolean[]>([]);
 const chosen=t.levels.find(l=>l.id===level),{pickAsk}=t;
 useEffect(()=>{say(chosen?`${chosen.label}! 하나 해 보고, 어떻게 됐는지 눌러 줘.`:pickAsk,{after:true});},[chosen,pickAsk,say]);
 const best=readBook().best,key=`${game.id}:${level}`;
 const mark=(ok:boolean)=>{
  const next=[...log,ok],hit=next.filter(Boolean).length;setLog(next);if(ok)sfxSuccess();else sfxPop();
  if(next.length<t.tries)return;
  const before=best[key];changeBook(b=>addBest(b,key,hit,'high'));
  finish({headline:`${chosen!.label}에서 ${t.tries}번 가운데 ${hit}번 ${t.yes}!`,complete:true,note:hit>=4&&level!==t.levels.at(-1)!.id?t.tip:bestLine(hit,before,'high',n=>`${n}${t.unit}`),
   metrics:{[t.metric]:`${t.tries}번 중 ${hit}${t.unit}`,방법:chosen!.label}});
 };
 if(!chosen)return <div className="solo-run" data-solo-run={game.id} data-step="level">
  <SoloStage step="level" cue={t.pickAsk}><DropFigure still={still} move={game.demo[0]} title="시범을 보이는 물방울"/></SoloStage>
  <SoloAnswers items={t.levels.map(l=>({id:l.id,emoji:l.emoji,label:best[`${game.id}:${l.id}`]===undefined?l.label:`${l.label} · 내 기록 ${best[`${game.id}:${l.id}`]}${t.unit}`}))} onPick={id=>{sfxTap();setLevel(id);}}/>
 </div>;
 const last=log.at(-1);
 return <div className="solo-run" data-solo-run={game.id} data-step="try" data-round={log.length}>
  <SoloDots total={t.tries} now={log.length} marks={log.map(ok=>ok?'⭕':'✖️')}/>
  <SoloStage step={`try-${log.length}`} cue={`${log.length+1}번째!`}><DropFigure still={still} move={last===undefined?game.demo[0]:last?'cheer':game.demo[0]} title="응원하는 물방울"/></SoloStage>
  <SoloAnswers key={log.length} ask="어떻게 됐나요?" items={[{id:'yes',emoji:'⭕',label:t.yes},{id:'no',emoji:'✖️',label:t.no}]} onPick={id=>mark(id==='yes')}/>
 </div>;
}
