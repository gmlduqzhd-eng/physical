import {useEffect,useRef,useState} from 'react';
import {Link,useLocation,useNavigationType,useSearchParams} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {printSet,type PrintSet} from '../domain/printSets';
import {PRINT_GROUPS,recordSheet,type PrintItem,type RecordSheet} from '../domain/printCatalog';
import {WORKSHEET_NOTE,worksheet} from '../domain/worksheets';
import {safeReturnPath} from '../application/teacherLoginPrefs';
import {SCREEN,screenNameFor} from '../domain/glossary';
import {WorksheetPage} from './components/WorksheetPage';
import {readStorage,removeStorage,writeStorage} from '../application/browserStorage';
import {usePackFold} from '../application/usePackFold';
import {PackFold} from './components/PackFold';
import './PrintCards.css';

/** 인쇄물 목록의 한 줄: 이름(누르면 열림) · 쓰임새 · 뽑는 법 · 쓰는 활동. 표식·카드 묶음의 설명은 묶음 자료의 것을 그대로 쓴다. */
function Item({item}:{item:PrintItem}){
 const id=item.set??'',title=item.set?printSet(id)!.title.split(' · ')[0]:item.title,use=item.set?printSet(id)!.note:item.use;
 return <li data-print-item={item.id}>
  <Link className="print-open" to={item.to}><span aria-hidden="true">{item.icon}</span> {title}</Link>
  <p>{use}</p>{item.how&&<p className="print-muted">{item.how}</p>}
  {item.activities.length>0&&<p className="print-acts"><span className="print-muted">쓰는 활동</span>{item.activities.map(a=><Link key={a.id} to={`/play/${a.id}`}>{a.name}</Link>)}</p>}
 </li>;
}
/** 휴대폰에서 마지막에 고른 인쇄물의 갈래. 돌아오면 그 갈래를 펴 둔다(이 탭에서만). */
const LAST='physical_print_last';

function PrintHome(){
 const fold=usePackFold(),hash=useLocation().hash;
 const [last]=useState(()=>readStorage(LAST,'session'));
 // 브라우저의 뒤로 가기로 왔으면 주소의 갈래보다 보던 갈래가 먼저다. 이 화면에서 주소의 갈래가 바뀌면 그 갈래를 편다.
 const back=useNavigationType()==='POP',[came]=useState({back,hash}),seen=last?`print-${last}`:'';
 const first=came.back&&came.hash===hash&&seen||hash.slice(1)||seen;
 // 휴대폰에서 갈래를 가리키는 주소(#print-work)로 들어오거나 인쇄물을 보고 돌아오면 그 갈래를 펴고 그 자리로 간다. 넓은 화면은 모두 펴져 있다.
 // 돌아온 자리로는 한 번만 간다(기기를 돌릴 때는 움직이지 않는다).
 const placed=useRef('');
 useEffect(()=>{removeStorage(LAST,'session');if(!first||placed.current===first)return;placed.current=first;if(hash||fold)document.getElementById(first)?.scrollIntoView({block:'start'});},[first,hash,fold]);
 return <FlowShell utilities><section className="print-cards" aria-label={SCREEN.print}>
  <h1 className="sky-head">{SCREEN.print}</h1><p>이 앱에서 뽑을 수 있는 종이를 모두 모았어요. 수업 전날 한꺼번에 뽑아 두세요.</p>
  {!fold&&<nav className="print-toc" aria-label="인쇄물 갈래">{PRINT_GROUPS.map(g=><a key={g.id} href={`#print-${g.id}`}>{g.title}</a>)}</nav>}
  {PRINT_GROUPS.map(g=><PackFold key={g.id} className="print-group" id={`print-${g.id}`} titleId={`print-${g.id}-title`} title={g.title} count={`${g.items.length}가지`} fold={fold} start={first===`print-${g.id}`} data-print-group={g.id}>
   <p className="print-muted">{g.hint}</p>
   <ul className="print-list" onClick={()=>writeStorage(LAST,g.id,'session')}>{g.items.map(item=><Item key={item.id} item={item}/>)}</ul></PackFold>)}
 </section></FlowShell>;
}

/** 표식·카드 묶음(잘라 쓰는 A4). 넉 장짜리는 한 쪽을 꽉 채우게 크게 뽑는다. */
const CardSheet=({set}:{set:PrintSet})=><div className="print-sheet" data-size={set.size} data-rows={Math.ceil(set.cards.length/2)}>{set.cards.map((card,i)=><article key={i} className="print-card" style={card.color?{color:card.color,borderColor:card.color}:undefined}>
 <strong>{card.big}</strong>{card.label&&<span>{card.label}</span>}{card.text&&<p>{card.text}</p>}</article>)}</div>;

/** 손으로 적는 기록 종이. 화면에서는 옆으로 밀어 보고, 인쇄하면 A4 세로 한 장에 다 들어간다. */
function RecordTable({sheet}:{sheet:RecordSheet}){
 const tries=(n=1)=>Array.from({length:n},(_,i)=>i),twice=sheet.columns.some(c=>c.tries);
 return <div className="print-scroll" role="region" aria-label={`${sheet.title} 미리 보기`} tabIndex={0}><div className="print-sheet" data-size="table" data-tall={sheet.rows<15||undefined}>
  <h2>{sheet.title}</h2><p className="print-blank">____학년 ____반 <span>날짜 ____월 ____일</span></p>
  <table><colgroup><col style={{width:'11mm'}}/>{sheet.columns.map((c,i)=>tries(c.tries).map(t=><col key={`${i}-${t}`} style={{width:`${c.width/(c.tries??1)}mm`}}/>))}</colgroup>
   <thead><tr><th scope="col" rowSpan={twice?2:1}>번호</th>{sheet.columns.map((c,i)=><th key={i} scope={c.tries?'colgroup':'col'} colSpan={c.tries} rowSpan={twice&&!c.tries?2:1}>{c.label}{c.unit&&<small>({c.unit})</small>}</th>)}</tr>
    {twice&&<tr>{sheet.columns.flatMap((c,i)=>c.tries?tries(c.tries).map(t=><th key={`${i}-${t}`} scope="col">{t+1}차</th>):[])}</tr>}</thead>
   <tbody>{Array.from({length:sheet.rows},(_,r)=><tr key={r}><th scope="row">{r+1}</th>{sheet.columns.flatMap((c,i)=>tries(c.tries).map(t=><td key={`${i}-${t}`}/>))}</tr>)}</tbody></table>
  <p>{sheet.how}</p><p>{sheet.note}</p>
 </div></div>;
}

/** 인쇄물 목록(/print)과 인쇄할 묶음 하나(/print?set=…). */
export function PrintCards(){
 const [params]=useSearchParams(),id=params.get('set'),set=printSet(id),sheet=recordSheet(id),work=worksheet(id),shown=set??sheet??work,back=safeReturnPath(params.get('returnTo'))??'/print';
 if(!shown)return <PrintHome/>;
 return <FlowShell utilities back={back} backLabel={screenNameFor(back)??'하던 활동'} className="print-page"><section className="print-cards" aria-label={shown.title} data-set={shown.id}>
  <div className="print-head"><h1>{shown.title}</h1><p>{work?`${work.use} ${WORKSHEET_NOTE}`:(set??sheet)!.note}</p><button className="primary" onClick={()=>window.print()}>인쇄하기</button><p className="print-muted">{set?'A4 세로로 인쇄해 점선을 따라 잘라요. 바닥에 둘 때는 테이프로 붙여 미끄러지지 않게 해요.':work?'A4 세로 한 장이에요. 아래는 인쇄될 모습이에요.':`A4 세로 한 장에 1번부터 ${sheet!.rows}번까지 나와요. 아래는 인쇄될 모습이에요.`}</p></div>
  {set?<CardSheet set={set}/>:work?<WorksheetPage sheet={work}/>:<RecordTable sheet={sheet!}/>}
 </section></FlowShell>;
}
