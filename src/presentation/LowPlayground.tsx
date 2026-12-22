import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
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
import './LowPlayground.css';

const RETURN=`returnTo=${encodeURIComponent('/hub/low')}`;
const LOW_GAMES=AVAILABLE_GAMES.filter(g=>g.grades.includes(LOW_GRADE));
/** 예전부터 있던 1~2학년 전용 표현 놀이. */
const EXPRESSION=LOW_GAMES.filter(g=>isLowOnly(g)&&!isLowPlay(g.type));
/** 카드 준비물 말: 물건을 쓰는 놀이는 첫 준비물 이름만 짧게. */
const gear=(p:LowPlayDef)=>lowPlayNeedsGear(p)?p.equipment[0].replace(/\([^)]*\)/g,'').replace(/\s+/g,' ').trim():'준비물 없음';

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
 return <FlowShell back="/hub/low" backLabel="저학년 놀이터" className="low-ground">
  <section className="low-ground-head"><h1><span aria-hidden="true">🎨</span> 우리 반 도장판</h1><p>놀이를 하나 마칠 때마다 그림이 한 조각씩 나타나요. 다 함께 채워요.</p></section>
  <ClassSwitcher manage={false}/>
  <LowStampBoard big/>
  <p className="low-ground-more"><Link to="/hub/low">놀이 고르기 →</Link></p>
  {gallery.length>0&&<section className="low-ground-pack" aria-labelledby="stamp-gallery"><h2 id="stamp-gallery">다 채운 그림 <small>{gallery.length}장</small></h2>
   <ul className="stamp-gallery">{gallery.map(no=>{const board=STAMP_BOARDS[(no-1)%STAMP_BOARDS.length];return <li key={no}><StampPicture view={{...v,board,no,filled:STAMPS_PER_BOARD,fresh:[],complete:true}}/><p>{board.name}</p></li>;})}</ul></section>}
 </FlowShell>;
}

const PlayCard=({play:p,time=false}:{play:LowPlayDef;time?:boolean})=><Link to={`/play/${p.id}?${RETURN}`} {...(time?{'data-low-time-card':p.id}:{'data-low-card':p.id})}>
 <span className="low-ground-art"><span className="low-ground-emoji" aria-hidden="true">{p.emoji}</span><span className="low-ground-kid" aria-hidden="true"><KidFigure move={p.steps[0].move} prop={p.prop} pose title={p.steps[0].cue}/></span></span>
 <strong>{p.name}</strong><small>{lowPlayMinutes(p)}분 · {gear(p)}</small></Link>;

/** 때에 맞는 놀이: 지금 달의 묶음을 먼저 열고, 다른 때도 눌러 볼 수 있다. */
function TimePicks(){
 const [id,setId]=useState(()=>lowTimeFor(new Date()).id),time=LOW_TIMES.find(t=>t.id===id)!;
 return <section className="low-ground-pack low-ground-time" aria-labelledby="low-time" data-low-time={id}>
  <h2 id="low-time"><span aria-hidden="true">🗓️</span> 때에 맞는 놀이</h2>
  <div className="low-ground-times" role="group" aria-label="때 고르기">{LOW_TIMES.map(t=><button key={t.id} type="button" aria-pressed={t.id===id} onClick={()=>setId(t.id)} data-low-time-pick={t.id}><span aria-hidden="true">{t.emoji}</span> {t.label}</button>)}</div>
  <p role="status">{time.note}</p>
  <ul>{lowTimePlays(time).map(p=><li key={p.id}><PlayCard play={p} time/></li>)}</ul>
 </section>;
}

/** 저학년 놀이터(/hub/low): 1~2학년이 그림을 보고 고르는 큰 카드 모음. */
export function LowPlayground(){
 const {hash}=useLocation();
 useEffect(()=>{if(LOW_PACKS.some(p=>`#${p.id}`===hash))requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView({block:'start'}));},[hash]);
 return <FlowShell back="/hub" backLabel="활동 고르기" className="low-ground">
  <section className="low-ground-head"><h1><span aria-hidden="true">🐣</span> 저학년 놀이터</h1><p>1~2학년 놀이예요. 그림을 누르고, 화면의 어린이를 따라 해요.</p>
   <nav aria-label="놀이 묶음">{LOW_PACKS.map(p=><Link key={p.id} to={`#${p.id}`}><span aria-hidden="true">{p.emoji}</span> {p.label}</Link>)}</nav>
   <div className="low-ground-quick"><Link to={TODAY} data-low-today><span aria-hidden="true">📋</span> <span><strong>1~2학년 40분 수업</strong><small>짧은 놀이를 이어서 한 번에</small></span></Link><StampLink/><Link to="/hub/low/home" data-low-home><span aria-hidden="true">🏠</span> <span><strong>집에서 한 가지 카드</strong><small>골라서 인쇄해 나눠 줘요</small></span></Link></div></section>
  <TimePicks/>
  {LOW_PACKS.map(pack=>{const plays=LOW_PLAYS.filter(p=>p.pack===pack.id);return <section key={pack.id} id={pack.id} className="low-ground-pack" data-pack={pack.id} aria-labelledby={`low-${pack.id}`}>
   <h2 id={`low-${pack.id}`}><span aria-hidden="true">{pack.emoji}</span> {pack.label} <small>{plays.length}가지</small></h2><p>{pack.note}</p>
   <ul>{plays.map(p=><li key={p.id}><PlayCard play={p}/></li>)}</ul>
  </section>;})}
  <section className="low-ground-pack" aria-labelledby="low-expression"><h2 id="low-expression"><span aria-hidden="true">🎭</span> 몸으로 표현하기 <small>{EXPRESSION.length}가지</small></h2><p>천천히 단계를 따라가며 표현해요.</p>
   <ul>{EXPRESSION.map(g=><li key={g.type}><Link to={`/play/${g.type}?${RETURN}`} data-low-card={g.type}><span className="low-ground-art"><span className="low-ground-emoji" aria-hidden="true">{g.emoji}</span></span><strong>{g.name}</strong><small>{activityFit(g).minutes}분</small></Link></li>)}</ul></section>
  <p className="low-ground-more"><Link to={`/hub?grade=${encodeURIComponent(LOW_GRADE)}`}>1~2학년이 할 수 있는 활동 {LOW_GAMES.length}개 모두 보기 →</Link></p>
 </FlowShell>;
}
