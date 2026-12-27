/* eslint-disable react-refresh/only-export-components -- 모듈 파일은 화면 부품 묶음(SignatureModule)을 내보낸다. */
import {useEffect,useSyncExternalStore} from 'react';
import {currentLaw,HINT_AFTER,LAWS,SHOW_SECONDS,lawOf,lawScreen,lawStep,lawsSeen,newLawGame,roundLine,type LawAction,type LawGame,type LawScreen} from '../../../../../domain/signature/sig-secret-law';
import type {FunState} from '../../../../../domain/funLoop';
import type {SignatureCue} from '../../../../../domain/signatureGames';
import type {SignatureModule,SignatureModuleProps} from '../moduleTypes';
import './sig-secret-law.css';

/**
 * 판의 흐름(돌아서기 → 법칙 5초 → 맞히기 → 알려 주기)은 엔진 상태에 없어 판마다(seed) 따로 둔다.
 * 큰 신호 칸·판·말·결과가 모두 같은 값을 보도록 한곳에 두고, 바뀌면 알린다.
 */
const store=new Map<number,LawGame>(),listeners=new Set<()=>void>();
/** 이 탭에서 이미 나온 법칙. '한 판 더'에도 남아, 한 수업에서 같은 법칙이 다시 나오지 않게 한다. */
let seenLaws:string[]=[];
const subscribe=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};};
const gameOf=(seed:number):LawGame=>{
 let g=store.get(seed);
 // 법칙을 다 썼으면 처음부터 다시 쓴다.
 if(!g){g=newLawGame(seenLaws.length>=LAWS.length?[]:seenLaws);store.set(seed,g);}
 return g;
};
const act=(seed:number,action:LawAction)=>{
 const before=gameOf(seed),next=lawStep(seed,before,action);
 if(next===before)return;
 store.set(seed,next);
 for(const fn of listeners)fn();
};
const useLawGame=(seed:number)=>useSyncExternalStore(subscribe,()=>gameOf(seed),()=>gameOf(seed));
/** 일시정지 중에는 법칙을 그리지 않는다: 멈춘 화면을 탐정이 돌아보아도 법칙이 없다. 다시 시작하면 5초를 처음부터 센다. */
const screenOf=(state:FunState,g:LawGame):LawScreen=>{
 const s=lawScreen(state.seed,g);
 if(s.step!=='show'||!state.paused)return s;
 const {law:_law,lawLabel:_label,...rest}=s;void _law;void _label;
 return rest;
};

/** 연습 판에 보여 주는 놀이 차례. */
const STEPS_TEXT=['① 탐정 모둠은 TV를 등지고 서요','② 나머지는 비밀 법칙을 5초 봐요','③ 모두 법칙대로 움직여요','④ 탐정이 돌아서서 법칙을 맞혀요'] as const;

function LawPanel({state}:SignatureModuleProps){
 const seed=state.seed,game=useLawGame(seed),playing=state.phase==='play',showing=playing&&game.step==='show'&&!state.paused;
 // 보여 주는 5초가 지나면 스스로 가린다.
 useEffect(()=>{
  if(!showing)return;
  const timer=window.setTimeout(()=>act(seed,'hide'),SHOW_SECONDS*1000);
  return ()=>window.clearTimeout(timer);
 },[showing,seed,game.at]);
 if(state.phase==='tutorial')return <div className="sig-law" data-step="rules"><ol className="sig-law-steps" aria-label="놀이 차례">{STEPS_TEXT.map(t=><li key={t}>{t}</li>)}</ol></div>;
 if(!playing)return null;
 const s=screenOf(state,game),dots=game.step==='move'&&game.misses<HINT_AFTER;
 return <div className="sig-law" data-step={s.step}>
  {s.law&&<div className="sig-law-card" data-law={s.step}>
   <span className="sig-law-label">{s.lawLabel}</span>
   <strong>{s.law}</strong>
   {s.step==='show'&&<i className="sig-law-clock" aria-hidden="true" style={{animationDuration:`${SHOW_SECONDS}s`}}/>}
  </div>}
  {s.hint&&<p className="sig-law-hint" data-law-hint=""><b>힌트</b>{s.hint}</p>}
  {s.tries&&<p className="sig-law-tries">{dots&&<span aria-hidden="true">{Array.from({length:HINT_AFTER},(_,i)=>i<game.misses?'✕':'○').join(' ')}</span>}{s.tries}</p>}
  <div className="sig-law-buttons">
   {s.buttons.map(b=><button key={b.action} type="button" className={b.main?'fun-primary fun-big':'fun-secondary'} data-law-action={b.action} disabled={state.paused} onClick={()=>act(seed,b.action)}>{b.label}</button>)}
  </div>
  <p className="sig-law-count">{game.rounds.length?`지금까지 ${game.rounds.length}판 했어요`:'첫 판이에요'}</p>
 </div>;
}

/** 큰 신호 칸: 판의 지금 단계를 띄운다. 법칙 글은 여기에 싣지 않는다(판의 카드에만). */
function useLawSignal({state}:SignatureModuleProps):SignatureCue|null{
 const game=useLawGame(state.seed);
 if(state.phase!=='play')return null;
 const s=lawScreen(state.seed,game);
 return {text:s.text,sub:s.sub,icon:s.icon,tone:s.tone,say:s.say,sayKey:s.sayKey,listen:true,scorable:false};
}

/** 결과: 판마다 몇 번 만에 맞혔는지만 적는다. */
function LawResult({state}:SignatureModuleProps){
 const game=useLawGame(state.seed);
 // 시간이 다 되어 판 도중에 끝났으면(법칙을 본 뒤) 하던 판의 법칙도 알려 준다: 맞히던 탐정이 답을 모른 채 끝나지 않게.
 const open=game.step==='move'?currentLaw(state.seed,game):null;
 if(!game.rounds.length&&!open)return null;
 return <ol className="sig-law-result" aria-label="판마다 몇 번 만에 맞혔나">
  {game.rounds.map((r,i)=><li key={`${r.law}-${i}`}><b>{i+1}판</b><span>{lawOf(r.law).text}</span><em>{roundLine(r)}</em></li>)}
  {open&&<li data-law-open><b>{game.rounds.length+1}판</b><span>{open.text}</span><em>시간이 다 됐어요</em></li>}
 </ol>;
}
const STEPS=['turn','show','move','answer'];
const isGame=(v:unknown):v is LawGame=>{
 if(!v||typeof v!=='object')return false;
 const g=v as Partial<LawGame>,int=(x:unknown)=>Number.isInteger(x)&&(x as number)>=0;
 return int(g.at)&&int(g.misses)&&STEPS.includes(g.step as string)&&typeof g.redrawn==='boolean'
  &&Array.isArray(g.seen)&&g.seen.every(x=>typeof x==='string')&&g.seen.length<=LAWS.length
  &&Array.isArray(g.rounds)&&g.rounds.length<=200&&g.rounds.every(r=>!!r&&typeof r.law==='string'&&int(r.tries));
};
const secretLawModule:SignatureModule={Panel:LawPanel,Result:LawResult,hideFigure:true,wide:true,praise:false,useSignalCue:useLawSignal,
 // 판이 끝나면 이 판에서 나온 법칙을 적어 두고 기록을 지운다.
 dispose:seed=>{const g=store.get(seed);if(g)seenLaws=lawsSeen(seed,g);store.delete(seed);},
 snapshot:seed=>store.get(seed)??null,
 // 법칙이 떠 있던 때 새로고침했으면 돌아서기부터 다시 한다(되살린 화면에 법칙이 먼저 보이지 않게).
 restore:(seed,data)=>{if(isGame(data))store.set(seed,data.step==='show'?{...data,step:'turn'}:data);},
};
export default secretLawModule;
