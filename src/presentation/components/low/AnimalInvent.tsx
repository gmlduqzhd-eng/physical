import {useEffect,useMemo,useRef,useState} from 'react';
import {LOW_PACKS,type LowPlayDef} from '../../../domain/lowPlays';
import {ANIMAL_CARDS,ANIMAL_PARTS,PART_LABEL,animalName,inventAnimal,keepAnimal,lastAnimal,type AnimalCard} from '../../../domain/animalInvent';
import {lowPlayResult} from '../../../domain/lowPlayResult';
import type {GameResultDetails} from '../../../domain/gameResultDetails';
import {useClassRoster} from '../../../application/classRosterStore';
import {useClassAnimals,writeClassAnimals} from '../../../application/classAnimalStore';
import {loadLowRounds,saveLowRounds} from '../../../application/lowRounds';
import {useActivityPause} from '../../../application/ActivityPauseContext';
import {useTvVoice} from '../../../application/useTvVoice';
import {sfxCheer,sfxSuccess,sfxTap,unlockAudio} from '../../../application/soundEffects';
import {TvVoiceToggle} from '../TvVoiceToggle';
import {StartLabel} from '../StartLabel';
import {StartPicture} from '../StartPicture';
import {holdNext,justMoved} from '../pressGuard';
import {useReportLessonActivity} from '../todayLessonActivity';
import {KidFigure} from './KidFigure';
import type {LowLesson} from './LowPlay';
import './LowPlay.css';
import './AnimalInvent.css';

/** recall: 지난번 우리 반 동물처럼 걷기 → make: 새 카드 보고 모둠이 정하기 → show: 보여 주고 따라 걷기 → name: 이름 고르기. */
type Phase='intro'|'recall'|'make'|'show'|'name'|'done';
/** 그 장면을 마치면 '해 본 것'으로 치는 차례(play.steps의 번호). */
const STEPS_OF:Partial<Record<Phase,readonly number[]>>={make:[0,1,2],show:[3,4,5],name:[6]};
const newSeed=()=>Math.floor(Math.random()*2**32);
interface Props {play:LowPlayDef;lesson?:LowLesson;stamp?:boolean;onNext?:()=>void;onExit?:()=>void;enqueueAction:(action:{payload:{amount:number;details:GameResultDetails}})=>void}

function Cards({cards,still}:{cards:readonly AnimalCard[];still:boolean}){
 return <ul className="invent-cards" data-invent-cards={cards.map(c=>c.id).join(' ')}>{cards.map(c=><li key={c.part}>
  <b>{PART_LABEL[c.part]}</b>
  <div>{c.move?<KidFigure move={c.move} still={still} pose={still} title={`${c.label} 동작 그림`}/>:<span className="invent-face" aria-hidden="true">{c.emoji}</span>}</div>
  <strong>{c.label}</strong><span>{c.hint}</span>
 </li>)}</ul>;
}

/**
 * 1~2학년 '우리 반 동물 발명' 화면. 카드 세 장과 '이렇게 해 봐요' 한 줄만 보여 주고, 어떻게 걷는지는 모둠이 정한다.
 * 시간은 재지 않는다: 모둠이 정하고 보여 주는 빠르기는 반마다 달라 선생님이 큰 단추 하나로 넘긴다.
 * 이름은 후보 세 개 가운데 하나를 눌러 고른다(글자를 받지 않는다). 고른 동물은 반마다 남아 다음에 열면 먼저 나온다.
 */
export function AnimalInvent({play,lesson,stamp=false,onNext,onExit,enqueueAction}:Props){
 const cls=useClassRoster().current,have=useClassAnimals(cls);
 const [phase,setPhase]=useState<Phase>('intro'),[seed,setSeed]=useState(newSeed);
 // 이번 판에 다시 걸어 볼 '지난번 동물'과 새 동물은 시작할 때 정해 둔다(이름을 지어 목록이 바뀌어도 하던 판은 그대로다).
 const [base,setBase]=useState(have),last=useMemo(()=>lastAnimal(base),[base]),animal=useMemo(()=>inventAnimal(seed,base),[seed,base]);
 const startedAt=lesson?.startedAt,[before]=useState(()=>loadLowRounds(play.id,startedAt));
 const [done,setDone]=useState<ReadonlySet<number>>(()=>new Set(before.done)),[round,setRound]=useState(before.rounds),[recorded,setRecorded]=useState(before.recorded),[named,setNamed]=useState<string>();
 const stopped=useActivityPause(),voice=useTvVoice({paused:stopped}),{say,stop:stopVoice}=voice;
 const stage=useRef<HTMLHeadingElement>(null),began=useRef(0),moved=useRef(0),submitted=useRef(false);
 const still=typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const pack=LOW_PACKS.find(p=>p.id===play.pack)!,shownLast=lastAnimal(have);
 const running=phase!=='intro'&&phase!=='done';

 const go=(next:Phase)=>{holdNext();stopVoice();setPhase(next);window.scrollTo(0,0);};
 const start=()=>{unlockAudio();sfxTap();began.current=performance.now();submitted.current=false;setRecorded(false);setNamed(undefined);setBase(have);setSeed(newSeed());go(lastAnimal(have)?'recall':'make');};
 const mark=(p:Phase)=>setDone(d=>new Set([...d,...(STEPS_OF[p]??[])]));
 const finish=(all:ReadonlySet<number>)=>{moved.current+=performance.now()-began.current;setRound(n=>n+1);saveLowRounds(play.id,startedAt,{rounds:round+1,done:[...all],recorded:false});go('done');};
 const next=()=>{if(justMoved())return;sfxTap();if(phase==='recall')go('make');else if(phase==='make'){mark('make');go('show');}else if(phase==='show'){mark('show');go('name');}};
 const choose=(id:string)=>{
  if(justMoved())return;
  const all=new Set([...done,...STEPS_OF.name!]);
  writeClassAnimals(cls,keepAnimal(have,animal,id,Date.now()));
  setNamed(id);setDone(all);finish(all);
 };
 const record=(confirmed=false)=>{
  if(submitted.current)return;submitted.current=true;setRecorded(true);
  saveLowRounds(play.id,startedAt,{rounds:Math.max(1,round),done:[...done],recorded:true});sfxSuccess();
  enqueueAction({payload:lowPlayResult(play,{done:done.size,seated:false,movedMs:moved.current+(running?performance.now()-began.current:0),confirmed})});
 };
 const press=()=>{if(!justMoved())record(stamp);};

 const title=phase==='recall'?last!.name:phase==='make'?'새 동물이 나왔어요':phase==='show'?'보여 주고 따라 걸어요':'이름을 골라요';
 const line=phase==='recall'?`${last?.name}처럼 걸어 봐요.`:phase==='make'?'모둠끼리 걷는 법을 정해요.':phase==='show'?'모둠을 바꿔 가며 보여 줘요. 다 같이 따라 걸어요.':'손을 들어 하나만 골라요.';
 // 장면이 바뀌면 한 번 읽어 준다. 끝에는 지은 이름과 돌아보기 질문을 읽는다.
 useEffect(()=>{
  if(stopped||phase==='intro')return;
  if(phase==='done'){sfxCheer();say(named?`우리 반 동물 ${animalName(named)}. ${play.question}`:play.question,{long:true});return;}
  say(phase==='recall'?`지난번 우리 반 동물, ${line}`:`${title}. ${line}`,{long:true});
 // eslint-disable-next-line react-hooks/exhaustive-deps -- 장면이 바뀔 때만 읽는다(글은 장면이 정한다).
 },[phase,stopped]);
 useEffect(()=>{if(phase!=='intro')stage.current?.focus({preventScroll:true});},[phase]);

 const canRecord=!recorded&&done.size>0;
 const live=useRef(record);
 useEffect(()=>{live.current=record;});
 const [bar]=useState(()=>({record:()=>live.current()}));
 useReportLessonActivity(recorded?null:running?{gameId:play.id,phase:'playing',...(canRecord?{record:bar.record}:{})}:phase==='done'?{gameId:play.id,phase:'result',ownsNext:!!onNext,...(canRecord?{record:bar.record}:{})}:null);

 if(phase==='intro'){
  const sample=shownLast?.cards??ANIMAL_PARTS.map(p=>ANIMAL_CARDS[p][0]);
  return <section className="low-play" data-low-play={play.id} data-phase="intro" aria-labelledby="low-title">
   <header className="low-head"><p className="low-eyebrow"><span aria-hidden="true">{pack.emoji}</span> {pack.label} · 1~2학년</p><TvVoiceToggle voice={voice} className="low-voice"/></header>
   <div className="low-intro">
    <div className="low-intro-main">
     <h1 id="low-title" ref={stage} tabIndex={-1}><span aria-hidden="true">{play.emoji}</span> {play.name}</h1>
     <ol className="low-rules" aria-label="놀이 방법">{play.rules.map((r,i)=><li key={r}><span aria-hidden="true">{i+1}</span>{r}</li>)}</ol>
     <button type="button" className="low-start" onClick={start} data-low-start data-step-next=""><StartLabel sub="카드로 새 동물 만들기"/></button>
     <p className="low-note low-safe"><StartPicture id={play.id} line={false}/><span><strong>안전</strong> {play.safety[0]}</span></p>
    </div>
    <div className="invent-side" data-invent-last={shownLast?.name}>
     <p className="invent-side-title">{shownLast?<>지난번 우리 반 동물 <b>{shownLast.name}</b></>:'이런 카드가 나와요'}</p>
     <Cards cards={sample} still/>
    </div>
   </div>
  </section>;
 }

 if(phase==='done'){
  const again=(big:boolean)=><button type="button" className={big?'low-start':undefined} onClick={()=>{if(!justMoved())start();}} data-low-again data-step-next={big?'':undefined}><span aria-hidden="true">🔁 </span>동물 하나 더</button>;
  const stampGo=onNext?<button type="button" className="low-start" onClick={onNext} data-lesson-next="low" data-step-next="">다음 ▶</button>:<button type="button" className="low-start" onClick={press} data-low-record data-step-next="">도장 찍기</button>;
  return <section className="low-play" data-low-play={play.id} data-phase="done" aria-labelledby="low-title">
   <div className="low-done">
    <p className="low-done-star" aria-hidden="true">🌟</p>
    <h1 id="low-title" ref={stage} tabIndex={-1} data-invent-named={named}>{named?<>우리 반 동물 <b>{animalName(named)}</b></>:'여기까지 해요'}</h1>
    <ul className="low-stickers" aria-label={`해 본 것 ${done.size}개`}>{play.steps.map((s,i)=><li key={i} data-done={done.has(i)||undefined}><span aria-hidden="true">{s.emoji}</span><span className="sr-only">{s.cue} {done.has(i)?'해 봤어요':'다음에 해요'}</span></li>)}</ul>
    <p className="low-question"><span aria-hidden="true">💬</span> {play.question}</p>
    {named&&<p className="low-note" data-invent-kept>다음에 이 놀이를 열면 {animalName(named)}가 먼저 나와요.</p>}
    {stamp?<div className="low-pair">{stampGo}{again(false)}</div>:recorded?again(true):<button type="button" className="low-start" onClick={press} data-low-record data-step-next="">다 했어요</button>}
    {!stamp?<div className="low-options">{!recorded&&again(false)}{onExit&&<button type="button" onClick={onExit}>기록하지 않고 나가기</button>}</div>
     :!onNext&&onExit&&<details className="low-more"><summary>더보기</summary><button type="button" onClick={onExit}>기록하지 않고 나가기</button></details>}
   </div>
  </section>;
 }

 const cards=phase==='recall'?last!.cards:animal.cards;
 return <section className="low-play" data-low-play={play.id} data-phase={phase} data-paused={stopped||undefined} aria-labelledby="low-title">
  <header className="low-head"><p className="low-eyebrow">{play.name}{round>0&&` · ${round+1}번째`}</p><TvVoiceToggle voice={voice} className="low-voice"/></header>
  <div className="low-stage invent-stage">
   <div className="low-words">
    <p className="low-badge" role="status">{stopped?'잠깐 멈췄어요':phase==='recall'?'🐾 지난번 우리 반 동물':phase==='make'?'🤝 모둠이 정해요':phase==='show'?'👣 기다리지 않고 따라 해요':'🏷️ 우리 반 동물 이름'}</p>
    <h1 id="low-title" ref={stage} tabIndex={-1}>{title}</h1>
    <p className="low-say">{line}</p>
    {phase==='make'&&<p className="low-way">카드 글은 ‘이렇게 해 봐요’예요. 다르게 해도 돼요.</p>}
    {phase==='show'&&<p className="low-way">모둠마다 한쪽으로만 돌아요.</p>}
   </div>
   <Cards cards={cards} still={still}/>
  </div>
  {phase==='name'
   ?<div className="invent-names" role="group" aria-label="이름 후보 세 개">{animal.names.map(id=><button key={id} type="button" className="low-next" onClick={()=>choose(id)} data-invent-name={id}>{animalName(id)}</button>)}</div>
   :<div className="low-controls invent-controls"><button type="button" className="low-next" onClick={next} data-low-next data-step-next="">{phase==='recall'?'새 동물 만들기 →':phase==='make'?'다 정했어요 →':'이름 짓기 →'}</button></div>}
 </section>;
}
