import {useState} from 'react';
import {FlowShell} from './FlowShell';
import {KidFigure} from './components/low/KidFigure';
import {CARDS_PER_SHEET,HOME_CARDS,homeCardSheets,type HomeCard} from '../domain/lowHomeCards';
import './LowHomeCards.css';

const Card=({card}:{card:HomeCard})=><article className="home-card" data-home-card={card.id}>
 <p className="home-card-eyebrow">집에서 한 가지</p>
 <h2><span aria-hidden="true">{card.emoji}</span> {card.name}</h2>
 <div className="home-card-main"><div className="home-card-art" aria-hidden="true"><KidFigure move={card.move} pose title={card.name}/></div>
  <ol>{card.steps.map((s,i)=><li key={s}><span aria-hidden="true">{i+1}</span>{s}</li>)}</ol></div>
 <p><b>혼자일 때</b> {card.alone}</p>
 <p><b>안전</b> {card.safety}</p>
 <p className="home-card-done">해 봤어요 <span aria-hidden="true">☆ ☆ ☆</span></p>
</article>;

/** 집에서 한 가지(/hub/low/home): 카드를 골라 A4 한 장에 네 칸으로 인쇄한다. */
export function LowHomeCards(){
 const [picked,setPicked]=useState<readonly string[]>(()=>HOME_CARDS.slice(0,CARDS_PER_SHEET).map(c=>c.id));
 const [same,setSame]=useState(false);
 const sheets=homeCardSheets(picked,same);
 const toggle=(id:string)=>setPicked(list=>list.includes(id)?list.filter(x=>x!==id):[...list,id]);
 return <FlowShell back="/hub/low" backLabel="저학년 놀이터" className="home-cards">
  <section className="home-cards-tools">
   <h1 className="sky-head"><span aria-hidden="true">🏠</span> 집에서 한 가지</h1>
   <p>준비물 없이 5분이면 되는 카드예요. 카드를 고르고 인쇄해 나눠 주세요. 숙제가 아니라서 안 해도 괜찮아요.</p>
   <ul aria-label="카드 고르기">{HOME_CARDS.map(c=><li key={c.id}><button type="button" aria-pressed={picked.includes(c.id)} onClick={()=>toggle(c.id)} data-home-pick={c.id}><span aria-hidden="true">{picked.includes(c.id)?'✓':c.emoji}</span> {c.name}</button></li>)}</ul>
   <div className="home-cards-actions">
    <button type="button" className="home-cards-print" disabled={!sheets.length} onClick={()=>window.print()} data-home-print>🖨 {sheets.length?`A4 ${sheets.length}장 인쇄하기`:'카드를 골라 주세요'}</button>
    <label><input type="checkbox" checked={same} onChange={e=>setSame(e.target.checked)} data-home-same/> 한 장에 같은 카드 {CARDS_PER_SHEET}개 (반 전체에 나눠 줄 때)</label>
   </div>
  </section>
  {sheets.map((sheet,i)=><section key={i} className="home-sheet" aria-label={`인쇄 ${i+1}쪽`}>{sheet.map((c,j)=><Card key={j} card={c}/>)}</section>)}
 </FlowShell>;
}
