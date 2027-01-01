import {useEffect,useState} from 'react';
import {codeLocks} from '../../../domain/solo/riddles';
import {sfxPop,sfxSuccess,sfxTap} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const NUMBER=['영','일','이','삼','사','오','육','칠','팔','구'] as const;
/** 몸 비밀번호: 동작과 숫자를 외우고(learn), 동작으로 나온 비밀번호를 보고(show), 숫자로 바꿔 누른다(enter). */
export function CodeGame({game,paused,still,say,finish}:SoloEngineProps){
 const [locks]=useState(()=>codeLocks()),[l,setL]=useState(0),[step,setStep]=useState<'learn'|'show'|'enter'|'open'|'wrong'>('learn'),[at,setAt]=useState(0),[typed,setTyped]=useState(''),[tries,setTries]=useState<number[]>([0,0,0]);
 const lock=locks[l],sums=lock.slots.some(s=>s.length>1);
 // 보여 줄 동작을 한 줄로 편다: 어느 칸의 몇 번째 동작인지.
 const shown=lock.slots.flatMap((slot,s)=>slot.map((key,k)=>({key,s,k}))),now=shown[at],learn=lock.keys[at];
 const line=step==='learn'?`${learn.label}는 ${NUMBER[learn.digit]}!`:step==='show'?(at===0?(sums?'두 동작을 이어서 하면 숫자를 더해! 잘 봐.':'비밀번호야. 잘 봐!'):''):step==='enter'?'숫자를 눌러 줘!':step==='open'?'찰칵! 금고가 열렸어!':'앗, 아니야. 다시 외워 보자.';
 useEffect(()=>{if(line)say(line,{after:step!=='learn'||at===0});},[line,step,at,l,tries,say]);
 useAfter(step==='enter'?null:`${l}-${tries[l]}-${step}-${at}`,step==='learn'?3000:step==='show'?(at===0?(sums?5200:3800):2400):2600,()=>{
  if(step==='learn'){if(at+1<lock.keys.length)setAt(at+1);else{setStep('show');setAt(0);}}
  else if(step==='show'){if(at+1<shown.length)setAt(at+1);else{setStep('enter');setTyped('');}}
  else if(step==='wrong'){setStep('learn');setAt(0);}
  else if(l+1<locks.length){setL(l+1);setStep('learn');setAt(0);}
  else{const once=tries.filter(n=>n===0).length;finish({headline:'금고 세 개를 모두 열었어요!',complete:true,metrics:{'한 번에 연 금고':`${locks.length}개 중 ${once}개`}});}
 },paused);
 const press=(d:number)=>{
  sfxTap();const next=typed+d;setTyped(next);if(next.length<lock.answer.length)return;
  if(next===lock.answer){sfxSuccess();setStep('open');}else{sfxPop();setTries(tries.map((n,i)=>i===l?n+1:n));setStep('wrong');}
 };
 return <div className="solo-run" data-solo-run={game.id} data-round={l} data-step={step} data-typed={typed}>
  <SoloDots total={locks.length} now={step==='open'?l+1:l} marks={locks.map((_,i)=>i<l||(i===l&&step==='open')?'🔓':'🔒')}/>
  <SoloStage step={`${l}-${step}-${at}`} cue={step==='learn'?`${learn.label} = ${learn.digit}`:step==='show'?(now.k?'더하기!':sums&&lock.slots[now.s].length>1?`${now.s+1}번째 숫자 (더하기)`:`${now.s+1}번째 숫자`):step==='enter'?'비밀번호를 눌러요':step==='open'?'🔓 찰칵! 열렸어요':'앗, 다시 외워요'}>
   {step==='enter'?<p className="solo-typed" aria-label={`누른 숫자 ${typed||'없음'}`}>{lock.slots.map((_,i)=><span key={i}>{typed[i]??''}</span>)}</p>
    :<DropFigure key={`${l}-${step}-${at}`} still={still} move={step==='learn'?learn.move:step==='show'?now.key.move:step==='open'?'cheer':'neckTilt'} face={step==='wrong'?'oh':undefined} title={step==='learn'?`${learn.label} 동작, 숫자 ${learn.digit}`:step==='show'?`${now.key.label} 동작`:'물방울'}/>}
  </SoloStage>
  {step==='enter'&&<div className="solo-pad" role="group" aria-label="숫자판">{[1,2,3,4,5,6,7,8,9].map(d=><button key={d} type="button" onClick={()=>press(d)} data-digit={d}>{d}</button>)}<button type="button" className="solo-pad-again" onClick={()=>{setStep('show');setAt(0);}} data-code-again>👀 다시 보기</button></div>}
 </div>;
}
