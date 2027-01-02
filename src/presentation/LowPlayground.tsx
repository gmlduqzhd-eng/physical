import {useEffect,useRef,useState} from 'react';
import {Link,useLocation,useNavigationType} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {KidFigure} from './components/low/KidFigure';
import {LOW_PACKS,LOW_PLAYS,lowPlayMinutes,lowPlayNeedsGear,type LowPlayDef} from '../domain/lowPlays';
import {LOW_GRADE} from '../domain/lowGradeReview';
import {isLowOnly} from '../domain/featuredGames';
import {AVAILABLE_GAMES} from '../domain/gamesData';
import {activityFit} from '../domain/activityFit';
import {isLowPlay} from '../domain/lowPlays';
import {LowStampBoard,StampPicture} from './components/low/LowStampBoard';
import {ClassSwitcher} from './components/ClassSwitcher';
import {STAMPS_PER_BOARD,STAMP_BOARDS,stampView} from '../domain/lowStamps';
import {LOW_TIMES,lowTimeFor,lowTimePlays} from '../domain/lowTimes';
import {useClassProgress} from '../application/classProgressStore';
import {drawUndone,useDoneActivities} from '../application/doneActivities';
import {playableWith} from '../domain/ownedGear';
import {loadLowGround,returnedCard,saveLowGround,type CardPlace} from '../application/lowGroundSession';
import {SCREEN} from '../domain/glossary';
import './LowPlayground.css';

const RETURN=`returnTo=${encodeURIComponent('/hub/low')}`;
const LOW_GAMES=AVAILABLE_GAMES.filter(g=>g.grades.includes(LOW_GRADE));
/** 예전부터 있던 1~2학년 전용 표현 놀이. */
const EXPRESSION=LOW_GAMES.filter(g=>isLowOnly(g)&&!isLowPlay(g.type));
/** 카드 준비물 말: 물건을 쓰는 놀이는 첫 준비물 이름만 짧게. */
const gear=(p:LowPlayDef)=>lowPlayNeedsGear(p)?p.equipment[0].replace(/\([^)]*\)/g,'').replace(/\s+/g,' ').trim():'준비물 없음';

/** 놀이터의 카드 한 장(1~2학년 놀이와 표현 놀이를 같은 모양으로 다룬다). */
interface GroundCard {id:string;name:string;emoji:string;minutes:number;needsGear:boolean;gear:string;play?:LowPlayDef}
const playCard=(p:LowPlayDef):GroundCard=>({id:p.id,name:p.name,emoji:p.emoji,minutes:lowPlayMinutes(p),needsGear:lowPlayNeedsGear(p),gear:gear(p),play:p});
const NO_GEAR=new Set<string>();
const EXPRESSION_CARDS=EXPRESSION.map((g):GroundCard=>{const needsGear=!playableWith(g,NO_GEAR);return {id:g.type,name:g.name,emoji:g.emoji,minutes:activityFit(g).minutes,needsGear,gear:needsGear?g.equipment![0].split('·')[0].trim():'준비물 없음'};});
/** 고르는 묶음: 때에 맞는 놀이(처음 열려 있다) · 놀이 묶음 여덟 · 몸으로 표현하기. */
interface Group {id:string;emoji:string;label:string;note:string;cards:readonly GroundCard[]}
const NOW='now';
const GROUPS:readonly Group[]=[...LOW_PACKS.map(p=>({id:p.id,emoji:p.emoji,label:p.label,note:p.note,cards:LOW_PLAYS.filter(play=>play.pack===p.id).map(playCard)})),
 {id:'expression',emoji:'🎭',label:'몸으로 표현하기',note:'천천히 단계를 따라가며 표현해요.',cards:EXPRESSION_CARDS}];
const ALL_CARDS=GROUPS.flatMap(g=>g.cards);

const TODAY=`/today?grade=${encodeURIComponent(LOW_GRADE)}`;
function StampLink(){
 const v=stampView(useClassProgress());
 return <Link to="/hub/low/board" data-low-stamps><span aria-hidden="true">🎨</span> <span><strong>우리 반 도장판 {v.filled}/{STAMPS_PER_BOARD}</strong><small>{v.board.name} 그림을 함께 채워요</small></span></Link>;
}
/** 우리 반 도장판(/hub/low/board): TV에 크게 띄우는 화면. */
export function LowStampPage(){
 const progress=useClassProgress(),v=stampView(progress);
 // 앞서 완성한 그림은 작은 그림으로 모아 둔다(지금 보이는 완성 그림은 빼고).
 const gallery=Array.from({length:v.complete?v.finished-1:v.finished},(_,i)=>i+1);
 return <FlowShell back="/hub/low" backLabel="저학년 놀이터" className="low-ground low-board">
  <section className="low-ground-head"><h1><span aria-hidden="true">🎨</span> 우리 반 도장판</h1><p>놀이를 하나 마칠 때마다 그림이 한 조각씩 나타나요. 다 함께 채워요.</p></section>
  <ClassSwitcher manage={false}/>
  <LowStampBoard big/>
  <p className="low-ground-more"><Link to="/hub/low">놀이 고르기&nbsp;→</Link></p>
  {gallery.length>0&&<section className="low-ground-pack" aria-labelledby="stamp-gallery"><h2 id="stamp-gallery">다 채운 그림 <small>{gallery.length}장</small></h2>
   <ul className="stamp-gallery">{gallery.map(no=>{const board=STAMP_BOARDS[(no-1)%STAMP_BOARDS.length];return <li key={no}><StampPicture view={{...v,board,no,filled:STAMPS_PER_BOARD,fresh:[],complete:true}}/><p>{board.name}</p></li>;})}</ul></section>}
 </FlowShell>;
}

/** 카드를 가리키는 표시(자리마다 이름이 다르다. 같은 놀이가 '때에 맞는 놀이'와 묶음에 함께 나온다). */
const CARD_MARK={pack:'data-low-card',time:'data-low-time-card',pick:'data-low-pick-card'} as const;
const markOf=(from:CardPlace)=>CARD_MARK[from.startsWith('time:')?'time':from as 'pack'|'pick'];
const findCard=(id:string,from:CardPlace)=>document.querySelector<HTMLElement>(`[${markOf(from)}="${id}"]`);

function PlayCard({card:c,from,done}:{card:GroundCard;from:CardPlace;done:boolean}){
 const {key}=useLocation();
 return <Link to={`/play/${c.id}?${RETURN}`} onClick={()=>saveLowGround({opened:{id:c.id,from,key}})} data-done={done||undefined} {...{[markOf(from)]:c.id}}>
  <span className="low-ground-art"><span className="low-ground-emoji" aria-hidden="true">{c.emoji}</span>{c.play&&<span className="low-ground-kid" aria-hidden="true"><KidFigure move={c.play.steps[0].move} prop={c.play.prop} pose title={c.play.steps[0].cue}/></span>}</span>
  <strong>{c.name}</strong>{done&&<span className="low-ground-done" data-low-done><span aria-hidden="true">✓</span> 해 봤어요</span>}<small>{c.minutes}분 · {c.gear}</small></Link>;
}

/** 위쪽 단추 두 개로 고른 대로 거르고 줄 세운 카드 목록. */
interface CardListProps {cards:readonly GroundCard[];from:CardPlace;noGear:boolean;undoneFirst:boolean;isDone:(id:string)=>boolean;onAll:()=>void}
function CardList({cards,from,noGear,undoneFirst,isDone,onAll}:CardListProps){
 const fit=cards.filter(c=>!noGear||!c.needsGear),shown=undoneFirst?[...fit].sort((a,b)=>Number(isDone(a.id))-Number(isDone(b.id))):fit;
 // 단추를 누르면 그 자리에 카드가 나온다. 누른 단추가 사라지므로 첫 카드로 초점을 옮긴다.
 const openAll=()=>{onAll();requestAnimationFrame(()=>findCard(cards[0].id,from)?.focus({preventScroll:true}));};
 if(!shown.length)return <div className="low-ground-none" data-low-none><p>여기 놀이는 모두 준비물이 있어야 해요.</p><button type="button" onClick={openAll}>준비물 있는 놀이도 보기</button></div>;
 return <ul>{shown.map(c=><li key={c.id}><PlayCard card={c} from={from} done={isDone(c.id)}/></li>)}</ul>;
}
type ListRules=Omit<CardListProps,'cards'|'from'>;

/** 때에 맞는 놀이: 지금 달의 묶음을 먼저 열고, 다른 때도 눌러 볼 수 있다. first: 놀이에서 돌아왔을 때 보던 때. */
function TimePicks({first,rules}:{first?:string;rules:ListRules}){
 const [id,setId]=useState(()=>LOW_TIMES.find(t=>t.id===first)?.id??lowTimeFor(new Date()).id),time=LOW_TIMES.find(t=>t.id===id)!;
 return <section className="low-ground-pack low-ground-time" aria-labelledby="low-time" data-low-time={id}>
  <h2 id="low-time"><span aria-hidden="true">🗓️</span> 때에 맞는 놀이</h2>
  <div className="low-ground-times" role="group" aria-label="때 고르기">{LOW_TIMES.map(t=><button key={t.id} type="button" aria-pressed={t.id===id} onClick={()=>setId(t.id)} data-low-time-pick={t.id}><span aria-hidden="true">{t.emoji}</span> {t.label}</button>)}</div>
  <p role="status">{time.note}</p>
  <CardList cards={lowTimePlays(time).map(playCard)} from={`time:${id}`} {...rules}/>
 </section>;
}

/** 저학년 놀이터(/hub/low): 1~2학년이 그림을 보고 고르는 큰 카드 모음. */
export function LowPlayground(){
 const location=useLocation(),{hash,key}=location,pop=useNavigationType()==='POP';
 const [saved]=useState(loadLowGround),[back]=useState(()=>({card:returnedCard(saved.opened,location,pop),key}));
 const [noGear,setNoGear]=useState(saved.noGear),[undoneFirst,setUndoneFirst]=useState(saved.undoneFirst);
 // 뽑은 놀이는 다음에 또 뽑지 않게 기억하고, 상자는 그 놀이를 하고 돌아왔을 때만 다시 보여 준다.
 const [picked,setPicked]=useState(saved.picked),[pickOpen,setPickOpen]=useState(back.card?.from==='pick');
 const pickRef=useRef<HTMLElement>(null),openRef=useRef<HTMLDivElement>(null);
 const {isDone}=useDoneActivities();
 // 한 번에 한 묶음만 보인다. 고른 묶음은 주소 끝(#ball)에 두어, 다른 화면의 바로 가기와 뒤로 가기가 그 묶음으로 온다.
 // 주소에 없으면 놀이에서 돌아온 카드가 있는 묶음, 그것도 없으면 '때에 맞는 놀이'다.
 const known=(id?:string)=>id===NOW||GROUPS.some(g=>g.id===id);
 const cardGroup=back.card&&!back.card.from.startsWith('time:')&&back.card.from!=='pick'?GROUPS.find(g=>g.cards.some(c=>c.id===back.card!.id))?.id:undefined;
 const open=known(hash.slice(1))?hash.slice(1):cardGroup??NOW,group=GROUPS.find(g=>g.id===open);
 // 고른 놀이가 화면 아래쪽에 가려 있으면(휴대폰) 그 자리로 옮긴다.
 const showOpen=()=>requestAnimationFrame(()=>{const el=openRef.current;if(el&&el.getBoundingClientRect().top>innerHeight*.6)el.scrollIntoView({block:'start'});});
 useEffect(()=>{
  // 놀이에서 돌아왔으면 그때 연 카드로 간다.
  const card=back.key===key?back.card:null;
  if(card&&ALL_CARDS.some(c=>c.id===card.id))requestAnimationFrame(()=>{const el=findCard(card.id,card.from)??findCard(card.id,'pack');el?.scrollIntoView({block:'center'});el?.focus({preventScroll:true});});
 },[key,back]);
 const pool=ALL_CARDS.filter(c=>!noGear||!c.needsGear),left=pool.filter(c=>!isDone(c.id)).length;
 const pickedCard=pickOpen?pool.find(c=>c.id===picked):undefined;
 const showGear=(on:boolean)=>{setNoGear(on);saveLowGround({noGear:on});};
 const toggleUndone=()=>{setUndoneFirst(!undoneFirst);saveLowGround({undoneFirst:!undoneFirst});};
 const drawOne=()=>{
  const others=pool.filter(c=>c.id!==picked),next=drawUndone(others.length?others:pool,c=>isDone(c.id));
  if(!next)return;
  setPicked(next.id);setPickOpen(true);saveLowGround({picked:next.id});
  requestAnimationFrame(()=>pickRef.current?.scrollIntoView({block:'nearest'}));
 };
 const note=[noGear&&`준비물 없는 놀이 ${pool.length}가지예요.`,
  undoneFirst&&(left===pool.length?'아직 해 본 놀이가 없어요. 놀이를 마치면 도장이 찍혀요.':left?`안 해 본 놀이 ${left}가지를 앞에 두었어요.`:'모두 해 봤어요! 좋았던 놀이를 또 해 봐요.')].filter(Boolean).join(' ');
 const rules:ListRules={noGear,undoneFirst,isDone,onAll:()=>showGear(false)};
 const count=(cards:readonly GroundCard[])=>cards.filter(c=>!noGear||!c.needsGear).length;
 return <FlowShell back="/hub" backLabel="활동 찾기" className="low-ground">
  <section className="low-ground-head"><h1><span aria-hidden="true">🐣</span> 저학년 놀이터</h1><p>1~2학년 놀이예요. 그림을 누르고, 화면의 어린이를 따라 해요.</p>
   <div className="low-ground-choose" role="group" aria-label="놀이 쉽게 고르기">
    <button type="button" aria-pressed={noGear} onClick={()=>showGear(!noGear)} data-low-ground-nogear><span aria-hidden="true">{noGear?'✅':'🙌'}</span><span>준비물 없이</span></button>
    <button type="button" aria-pressed={undoneFirst} onClick={toggleUndone} data-low-ground-undone><span aria-hidden="true">{undoneFirst?'✅':'🌱'}</span><span>안 해 본 놀이 먼저</span></button>
    <button type="button" onClick={drawOne} data-low-ground-draw><span aria-hidden="true">🎲</span><span>하나 뽑아 주기</span></button>
   </div>
   <p className="low-ground-note" role="status" data-low-ground-note>{note}</p>
   <p className="low-ground-note" role="status">{pickedCard&&<><span aria-hidden="true">🎲</span> 오늘은 ‘{pickedCard.name}’ 어때요?</>}</p>
   <section ref={pickRef} className="low-ground-pick" data-low-picked={pickedCard?.id} aria-label="뽑은 놀이" hidden={!pickedCard}>{pickedCard&&<PlayCard card={pickedCard} from="pick" done={isDone(pickedCard.id)}/>}</section>
   <nav className="low-ground-tabs" aria-label="놀이 묶음 고르기">{[{id:NOW,emoji:'🗓️',label:'때에 맞는 놀이'},...GROUPS].map(g=><Link key={g.id} to={`#${g.id}`} replace aria-current={g.id===open?'true':undefined} onClick={showOpen} data-low-group={g.id}><span aria-hidden="true">{g.emoji}</span><span>{g.label}</span></Link>)}</nav>
  </section>
  <div ref={openRef} className="low-ground-open">
  {group?<section key={group.id} id={group.id} className="low-ground-pack" data-pack={group.id} aria-labelledby={`low-${group.id}`}>
   <h2 id={`low-${group.id}`}><span aria-hidden="true">{group.emoji}</span> {group.label} <small>{count(group.cards)}가지</small></h2><p>{group.note}</p>
   <CardList cards={group.cards} from="pack" {...rules}/>
  </section>:<TimePicks first={back.card?.from.startsWith('time:')?back.card.from.slice(5):undefined} rules={rules}/>}
  </div>
  <div className="low-ground-quick"><Link to={TODAY} data-low-today><span aria-hidden="true">📋</span> <span><strong>1~2학년 {SCREEN.today}</strong><small>짧은 놀이를 이어서 한 번에</small></span></Link><StampLink/><Link to="/hub/low/home" data-low-home><span aria-hidden="true">🏠</span> <span><strong>집에서 한 가지 카드</strong><small>골라서 인쇄해 나눠 줘요</small></span></Link></div>
  <p className="low-ground-more"><Link to={`/hub?grade=${encodeURIComponent(LOW_GRADE)}`}>1~2학년이 할 수 있는 활동 {LOW_GAMES.length}개 모두 보기&nbsp;→</Link></p>
 </FlowShell>;
}
