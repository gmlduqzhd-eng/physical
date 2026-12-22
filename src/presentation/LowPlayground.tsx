import {useEffect} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {KidFigure} from './components/low/KidFigure';
import {LOW_PACKS,LOW_PLAYS,lowPlayMinutes,type LowPlayDef} from '../domain/lowPlays';
import {LOW_GRADE} from '../domain/lowGradeReview';
import {isLowOnly} from '../domain/featuredGames';
import {AVAILABLE_GAMES} from '../domain/gamesData';
import {activityFit} from '../domain/activityFit';
import {isLowPlay} from '../domain/lowPlays';
import './LowPlayground.css';

const RETURN=`returnTo=${encodeURIComponent('/hub/low')}`;
const LOW_GAMES=AVAILABLE_GAMES.filter(g=>g.grades.includes(LOW_GRADE));
/** 예전부터 있던 1~2학년 전용 표현 놀이. */
const EXPRESSION=LOW_GAMES.filter(g=>isLowOnly(g)&&!isLowPlay(g.type));
/** 카드 준비물 말: 공 놀이는 첫 준비물 이름만 짧게. */
const gear=(p:LowPlayDef)=>p.pack==='ball'?p.equipment[0].replace(/\([^)]*\)/g,'').replace(/\s+/g,' ').trim():'준비물 없음';

/** 저학년 놀이터(/hub/low): 1~2학년이 그림을 보고 고르는 큰 카드 모음. */
export function LowPlayground(){
 const {hash}=useLocation();
 useEffect(()=>{if(LOW_PACKS.some(p=>`#${p.id}`===hash))requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView({block:'start'}));},[hash]);
 return <FlowShell back="/hub" backLabel="활동 고르기" className="low-ground">
  <section className="low-ground-head"><h1><span aria-hidden="true">🐣</span> 저학년 놀이터</h1><p>1~2학년 놀이예요. 그림을 누르고, 화면의 어린이를 따라 해요.</p>
   <nav aria-label="놀이 묶음">{LOW_PACKS.map(p=><Link key={p.id} to={`#${p.id}`}><span aria-hidden="true">{p.emoji}</span> {p.label}</Link>)}</nav></section>
  {LOW_PACKS.map(pack=>{const plays=LOW_PLAYS.filter(p=>p.pack===pack.id);return <section key={pack.id} id={pack.id} className="low-ground-pack" data-pack={pack.id} aria-labelledby={`low-${pack.id}`}>
   <h2 id={`low-${pack.id}`}><span aria-hidden="true">{pack.emoji}</span> {pack.label} <small>{plays.length}가지</small></h2><p>{pack.note}</p>
   <ul>{plays.map(p=><li key={p.id}><Link to={`/play/${p.id}?${RETURN}`} data-low-card={p.id}>
    <span className="low-ground-art"><span className="low-ground-emoji" aria-hidden="true">{p.emoji}</span><span className="low-ground-kid" aria-hidden="true"><KidFigure move={p.steps[0].move} prop={p.prop} pose title={p.steps[0].cue}/></span></span>
    <strong>{p.name}</strong><small>{lowPlayMinutes(p)}분 · {gear(p)}</small></Link></li>)}</ul>
  </section>;})}
  <section className="low-ground-pack" aria-labelledby="low-expression"><h2 id="low-expression"><span aria-hidden="true">🎭</span> 몸으로 표현하기 <small>{EXPRESSION.length}가지</small></h2><p>천천히 단계를 따라가며 표현해요.</p>
   <ul>{EXPRESSION.map(g=><li key={g.type}><Link to={`/play/${g.type}?${RETURN}`} data-low-card={g.type}><span className="low-ground-art"><span className="low-ground-emoji" aria-hidden="true">{g.emoji}</span></span><strong>{g.name}</strong><small>{activityFit(g).minutes}분</small></Link></li>)}</ul></section>
  <p className="low-ground-more"><Link to={`/hub?grade=${encodeURIComponent(LOW_GRADE)}`}>1~2학년이 할 수 있는 활동 {LOW_GAMES.length}개 모두 보기 →</Link></p>
 </FlowShell>;
}
