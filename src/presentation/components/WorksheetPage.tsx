import type {SheetBlock,Worksheet} from '../../domain/worksheets';
import './WorksheetPage.css';

const Court=()=><svg viewBox="0 0 180 100" aria-hidden="true"><rect x="1" y="1" width="178" height="98"/>{[30,90,150].map(x=><path key={x} d={`M${x-14} 4v10h28V4`}/>)}<path strokeDasharray="3 3" d="M1 50h178"/><circle cx="90" cy="92" r="4"/></svg>;
const Yard=()=><svg viewBox="0 0 180 80" aria-hidden="true"><rect x="1" y="1" width="178" height="78"/><ellipse cx="90" cy="40" rx="62" ry="26" strokeDasharray="3 3"/></svg>;
function Block({block:b}:{block:SheetBlock}){
 if(b.kind==='lines')return <section><h3>{b.label}</h3>{Array.from({length:b.count},(_,i)=><div key={i} className="ws-line"/>)}</section>;
 if(b.kind==='pick')return <section><h3>{b.label}</h3><ul className="ws-pick">{b.options.map(o=><li key={o}>{o}</li>)}</ul></section>;
 if(b.kind==='table')return <section><h3>{b.label}</h3><table data-tall={b.tall||undefined}><thead><tr>{b.head.map((h,i)=><th key={i} scope="col">{h||<span className="sr-only">차례</span>}</th>)}</tr></thead><tbody>{b.rows.map(r=><tr key={r}><th scope="row">{r}</th>{b.head.slice(1).map(h=><td key={h}/>)}</tr>)}</tbody></table></section>;
 return <section><h3>{b.label}</h3>{b.art==='court'?<Court/>:b.art==='yard'?<Yard/>:b.art==='wide'?<div className="ws-box"/>:<div className="ws-boxes">{b.captions?.map(c=><figure key={c}><div className="ws-box"/><figcaption>{c}</figcaption></figure>)}</div>}</section>;
}
/** 활동지 한 장. 화면에서도 종이 너비로 보여 주고, 인쇄하면 A4 세로 한 장에 들어간다. */
export function WorksheetPage({sheet}:{sheet:Worksheet}){
 return <div className="print-scroll" role="region" aria-label={`${sheet.title} 미리 보기`} tabIndex={0}><div className="print-sheet" data-size="work" data-worksheet={sheet.id}>
  <h2><span aria-hidden="true">{sheet.icon}</span> {sheet.title}</h2><p className="ws-blank">____학년 ____반 ____번 <span>날짜 ____월 ____일</span></p>
  <p className="ws-how">{sheet.how}</p>
  {sheet.blocks.map(b=><Block key={b.label} block={b}/>)}
 </div></div>;
}
