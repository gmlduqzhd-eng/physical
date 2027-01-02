import {KeepTogether} from './components/KeepTogether';
import {useState} from 'react';
import {Link,Navigate,useLocation,useParams} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {SCREEN} from '../domain/glossary';
import {SOLO_KINDS,SOLO_KIND_BY_ID,SOLO_PLAYS,drawThree,soloPlayPath,soloPlaysIn,type SoloGame,type SoloKindId} from '../domain/solo/index';
import {friendCount,type SoloBook} from '../domain/solo/book';
import {daysToNext,growStage} from '../domain/solo/growth';
import {inventionHow,paceOf,readMade,type Made} from '../domain/solo/making';
import {SOLO_BOOK_KEY,clearBook,readBook} from '../application/soloBookStore';
import {useStorageWatch} from '../application/storageSync';
import {sfxPop,sfxTap,unlockAudio} from '../application/soundEffects';
import {DropFigure} from './components/solo/DropFigure';
import {mixMove} from './components/solo/dropPoses';
import {SaveFailed} from './components/SaveFailed';
import './SoloHome.css';

const gearLabel=(p:SoloGame)=>p.gear?`${p.gear.emoji} ${p.gear.label}`:'🙌 빈손으로';

/** 오늘의 뽑기: 뒤집힌 카드 세 장 가운데 하나를 누르면 놀이가 나오고, 바로 시작한다. */
function SoloDraw(){
 const [cards,setCards]=useState(()=>drawThree(readBook().cards)),[open,setOpen]=useState<number|null>(null);
 const chosen=open===null?undefined:cards[open];
 return <section className="solo-draw" aria-labelledby="solo-draw-title" data-solo-draw>
  <h2 id="solo-draw-title">오늘의 뽑기</h2>
  <ul>{cards.map((c,i)=><li key={c.id}>{open===i?<div className="solo-flip" data-open><DropFigure look={c.friend} move={c.friend.move} hold/><strong>{c.name}</strong><small>{gearLabel(c)}</small></div>
   :<button type="button" className="solo-flip" disabled={open!==null} onClick={()=>{unlockAudio();sfxPop();setOpen(i);}} aria-label={`${i+1}번째 카드 뒤집기`} data-solo-card={i}><span aria-hidden="true">?</span></button>}</li>)}</ul>
  <div className="solo-draw-foot" aria-live="polite">{chosen?<><Link className="solo-draw-go" to={soloPlayPath(chosen.id)} data-solo-draw-go={chosen.id}>▶ {chosen.name} 시작</Link><button type="button" onClick={()=>{sfxTap();setCards(drawThree(readBook().cards,Math.random,cards.map(c=>c.id)));setOpen(null);}} data-solo-redraw>🔀 다시 뽑기</button></>
   :<p>카드 한 장을 눌러요!</p>}</div>
 </section>;
}
/**
 * 혼자 해보기 첫 화면(/solo): 오늘의 뽑기 하나와 놀이 종류 그림 여섯 개뿐이다.
 * 전부터 있던 활동과 이름으로 찾기는 '더 많은 놀이'(/solo/more)에 있다. 조건이 붙은 예전 주소도 그리로 이어 준다.
 */
export function SoloHome(){
 const {search}=useLocation();
 if(search)return <Navigate replace to={`/solo/more${search}`}/>;
 return <FlowShell utilities className="solo-home">
  <h1>{SCREEN.solo}</h1>
  <SoloDraw/>
  <nav className="solo-kinds" aria-label="놀이 종류"><ul>{SOLO_KINDS.map(k=><li key={k.id}><Link to={`/solo/kind/${k.id}`} data-solo-kind={k.id}><span aria-hidden="true">{k.emoji}</span><strong>{k.label}</strong></Link></li>)}</ul></nav>
  <p className="solo-to-more"><Link to="/solo/more" data-solo-more-link>{SCREEN.soloMore}&nbsp;→</Link></p>
 </FlowShell>;
}
/** 물방울 키우기: 혼자 놀이를 한 날마다 조금씩 자란다. 쉬어도 그대로 있다. */
function GrowingDrop({book}:{book:SoloBook}){
 const days=book.days.length,stage=growStage(days),next=daysToNext(days);
 return <section className="solo-grow" aria-labelledby="solo-grow-title" data-solo-grow={days}>
  <div className="solo-grow-figure"><div style={{height:`${stage.size*100}%`}}><DropFigure look={stage.look} move={stage.move} title={stage.name}/></div></div>
  <div><h2 id="solo-grow-title">{stage.name}</h2><p>“{stage.line}”</p><p>{days===0?'혼자 놀이를 하면 내 물방울이 자라요.':next===null?`${days}일 함께 놀았어요. 다 자랐어요!`:`${days}일 함께 놀았어요. ${next}일 더 놀면 모습이 바뀌어요.`}</p></div>
 </section>;
}
/** 내가 만든 동작과 춤. 이 기기에만 남는다. */
function MadeList({book}:{book:SoloBook}){
 const made=book.made.map(readMade).filter((m):m is Made=>m!==null);
 return !made.length?null:<section className="solo-made" aria-labelledby="solo-made-title" data-solo-made={made.length}>
  <h2 id="solo-made-title">내가 만든 동작과 춤</h2>
  <ul>{made.map(m=><li key={m.code} data-made={m.kind}>{m.kind==='move'
   ?<><span className="solo-play-figure"><DropFigure motion={mixMove(m.invention.posture,m.invention.motion)} pace={paceOf(m.invention.speed)}/></span><strong>{m.name}</strong><small>{inventionHow(m.invention)}</small></>
   :<><span className="solo-made-dance">{m.cards.map((c,i)=><span key={i}><DropFigure move={c.move} hold/></span>)}</span><strong>네 칸 춤</strong><small>{m.name}</small></>}</li>)}</ul>
 </section>;
}
/** 놀이 한 종류(/solo/kind/…): 그림 카드만. 누르면 바로 놀이로 간다. */
export function SoloKindPage(){
 const {kind}=useParams<{kind:string}>(),found=SOLO_KIND_BY_ID.get(kind??''),[book]=useState(readBook);
 if(!found)return <Navigate replace to="/solo"/>;
 const id=found.id as SoloKindId,path=`/solo/kind/${id}`;
 return <FlowShell utilities back="/solo" className="solo-home">
  <h1><span aria-hidden="true">{found.emoji}</span> {found.label}</h1><p className="solo-hint">{found.hint}</p>
  {id==='make'&&<GrowingDrop book={book}/>}
  <ul className="solo-plays">
   {id==='make'&&<li><Link to="/solo/friends" data-solo-friends-link><span className="solo-play-figure"><DropFigure look={{color:'rose',face:'smile',hat:'📖'}} move="star" hold/></span><strong>{SCREEN.soloFriends}</strong><small>친구 {SOLO_PLAYS.length}명 중 {friendCount(book)}명을 만났어요</small></Link></li>}
   {soloPlaysIn(id).map(p=><li key={p.id}><Link to={soloPlayPath(p.id,path)} data-solo-open={p.id}><span className="solo-play-figure"><DropFigure look={p.friend} move={p.friend.move} hold/></span><strong><KeepTogether>{p.name}</KeepTogether></strong><small>{gearLabel(p)}{book.cards[p.id]?' · ✓ 해 봤어요':''}</small></Link></li>)}
  </ul>
  {id==='make'&&<MadeList book={book}/>}
 </FlowShell>;
}
/** 움직임 도감(/solo/friends): 마친 놀이의 물방울 친구가 모인다. 아직 못 만난 친구는 그림자로 보이고, 누르면 그 놀이로 간다. */
export function SoloFriends(){
 const [book,setBook]=useState(readBook);
 useStorageWatch(SOLO_BOOK_KEY,()=>setBook(readBook()));
 const met=friendCount(book);
 return <FlowShell utilities back="/solo" className="solo-home">
  <h1><span aria-hidden="true">📖</span> {SCREEN.soloFriends}</h1>
  <p className="solo-hint" data-solo-met={met}>{met===SOLO_PLAYS.length?'물방울 친구를 모두 만났어요!':`물방울 친구 ${SOLO_PLAYS.length}명 가운데 ${met}명을 만났어요. 그림자를 누르면 그 친구의 놀이가 열려요.`}</p>
  <ul className="solo-plays solo-book">{SOLO_PLAYS.map(p=>{const n=book.cards[p.id]??0;return <li key={p.id}><Link to={soloPlayPath(p.id,'/solo/friends')} data-solo-friend-card={p.id} data-met={n>0||undefined}>
   <span className="solo-play-figure"><DropFigure look={n?p.friend:{...p.friend,hat:undefined,item:undefined}} move={p.friend.move} hold/></span>
   <strong>{n?p.friend.name:'???'}</strong><small>{n?`${n}번 만났어요`:p.name}</small></Link></li>;})}</ul>
  <SaveFailed keys={[SOLO_BOOK_KEY]} what="도감을">이 창을 닫으면 만난 친구가 사라질 수 있어요.</SaveFailed>
  {met>0&&<p className="solo-to-more"><button type="button" onClick={()=>{if(window.confirm('이 기기에서 만난 친구와 내 최고 기록을 모두 지울까요?')){clearBook();setBook(readBook());}}} data-solo-book-clear>도감과 기록 모두 지우기</button></p>}
 </FlowShell>;
}
