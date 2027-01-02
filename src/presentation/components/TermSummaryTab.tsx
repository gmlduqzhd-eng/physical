import {KeepTogether} from './KeepTogether';
import {useMemo} from 'react';
import {useSearchParams} from 'react-router-dom';
import {ExportMenu} from './ExportMenu';
import {useClassProgress} from '../../application/classProgressStore';
import {currentClassId} from '../../application/classRosterStore';
import {readJsonStorage} from '../../application/browserStorage';
import {classStorageKey} from '../../domain/classRoster';
import {parseJourney} from '../../domain/classJourney';
import {GAMES} from '../../domain/gamesData';
import {isSportRecord} from '../../domain/classProgress';
import {SPORT_RECORD_DOMAIN,sportRecordName} from '../../domain/classProgressSport';
import {TERM_HEADERS,TERM_NOTE,buildTermSummary,inTerm,sampleTermData,termMeta,termRows,termsIn} from '../../domain/termSummary';
import type {ExportTable} from '../../application/documentExport';
import {readSeries} from '../../application/sportSeriesStore';
import {seriesStatus,seriesStatusText} from '../../domain/sportSeries';
import {SCREEN} from '../../domain/glossary';

const BY_ID=new Map(GAMES.map(g=>[g.type,g]));
const nameOf=(id:string)=>{const g=BY_ID.get(id);return g?`${g.emoji??''} ${g.name}`.trim():sportRecordName(id)??id;};
const domainOf=(id:string)=>BY_ID.get(id)?.domain??(isSportRecord(id)?SPORT_RECORD_DOMAIN:undefined);

/**
 * 학기 정리 한 장: 이 반이 한 활동·영역별 판 수·반응이 좋았던 활동·원정 지도 도장.
 * 평가 문구를 대신 쓰지 않고 사실만 모은다(학생 개인 기록 없음). 인쇄하거나 파일로 받아 평가·안내 자료에 쓴다.
 */
export function TermSummaryTab({className:realName}:{className:string}){
 const progress=useClassProgress();
 // ?sample=1: 기록이 쌓이면 어떤 한 장이 되는지 고정된 예시로 보여 준다(저장·인쇄·내보내기 없음).
 const [params,setParams]=useSearchParams();
 const sample=params.get('sample')==='1';
 const stamps=useMemo(()=>parseJourney(readJsonStorage(classStorageKey('physical_class_journey_v1',currentClassId()))),[progress]); // eslint-disable-line react-hooks/exhaustive-deps -- 기록이 바뀔 때 도장도 다시 읽는다
 // 두 학기 기록이 섞여 있으면 학기를 고른다. 처음에는 가장 가까운 학기만 보여 준다.
 const terms=useMemo(()=>sample?[]:termsIn(progress,stamps),[progress,stamps,sample]),asked=params.get('term');
 const many=terms.length>1,term=many&&asked!=='all'?terms.find(t=>t.id===asked)??terms[0]:undefined,termId=term?.id;
 const summary=useMemo(()=>{
  const d=sample?sampleTermData():termId?inTerm(progress,stamps,termId):{progress,stamps};
  return buildTermSummary(d.progress,d.stamps,domainOf);
 },[progress,stamps,sample,termId]);
 const className=sample?'예시 반':realName;
 // 종목 연속 차시에서 마친 차시(반마다). 반을 바꾸면 이 화면이 다시 그려져 새로 읽는다.
 const series=sample?{'badminton-3':[1,2]}:readSeries(currentClassId()),seriesList=seriesStatus(series);
 const table=():ExportTable=>({title:`${className} 체육 수업 정리`,fileBase:term?`체육수업정리 ${term.label}`:'체육수업정리',meta:termMeta(summary,className,nameOf,seriesStatusText(series),term?.label),headers:TERM_HEADERS,rows:termRows(summary,nameOf,domainOf)});
 const empty=!summary.plays&&!summary.votes&&!summary.stamps&&!seriesList.length;
 return <section aria-labelledby="cp-term-title" data-tab="term">
  <h2 id="cp-term-title" className="cp-h2">{term?term.label:'학기'} 정리</h2>
  {sample
   ?<p className="cp-sample" role="note" data-term-sample>👀 <b>예시 화면이에요.</b> 실제 기록이 아니에요. 한 학기 동안 TV로 수업하고 끝에 👍·👎를 남기면 이런 한 장이 돼요. <button type="button" className="cp-share-btn" onClick={()=>setParams({tab:'term'},{replace:true})} data-term-sample-close>우리 반 기록 보기</button></p>
   :<p className="cp-hint">‘{className}’이 TV로 한 수업 기록을 한 장으로 모아요. 인쇄하거나 파일로 받아 평가·학부모 안내 자료에 써요. 학생 개인 기록은 없어요.</p>}
  {many&&<div className="cp-term-pick" data-term-pick><div className="cp-tabs" role="group" aria-label="학기 고르기">{[...terms,{id:'all',label:'모두'}].map(t=><button key={t.id} type="button" aria-pressed={t.id===(termId??'all')} onClick={()=>setParams({tab:'term',term:t.id},{replace:true})} data-term={t.id}>{t.label}</button>)}</div><p className="cp-hint">{TERM_NOTE}</p></div>}
  {empty?<div role="status" className="cp-empty"><p>아직 기록이 없어요. 게임을 마치면 판 수가 쌓이고, 끝 화면에서 👍/👎를 남기면 반응이 모여요. 종목 교실은 시상·돌아보기 단계에서 ‘이 수업 기록하기’를 눌러요.</p><button type="button" className="cp-share-btn" onClick={()=>setParams({tab:'term',sample:'1'},{replace:true})} data-term-sample-open>👀 기록이 쌓이면 어떻게 되는지 예시 보기</button></div>:<>
   <dl className="cp-term-facts">
    <div data-range><dt>기간</dt><dd>{summary.from?<><span>{summary.from}</span> <span>~ {summary.to}</span></>:'-'}</dd></div>
    <div><dt>수업한 날</dt><dd data-term-days>{summary.days}일</dd></div>
    <div><dt>한 판 수</dt><dd data-term-plays>{summary.plays}판</dd></div>
    <div><dt>{SCREEN.journey} 도장</dt><dd>{summary.stamps}개</dd></div>
   </dl>
   {summary.domains.length>0&&<p className="cp-term-line"><strong>영역별</strong> {summary.domains.map(d=>`${d.name} ${d.plays}판`).join(' · ')}</p>}
   {summary.loved.length>0&&<p className="cp-term-line"><strong>반응이 좋았던 활동</strong> {summary.loved.map(a=>nameOf(a.id)).join(', ')}</p>}
   {seriesList.length>0&&<p className="cp-term-line" data-term-series><strong>종목 연속 차시{term&&'(지금까지)'}</strong> {seriesList.map(x=>`${x.icon} ${x.name} ${x.done}/${x.total}차시`).join(' · ')}</p>}
   <div className="cp-table-wrap"><table className="cp-table cp-count-table"><thead><tr>{TERM_HEADERS.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{termRows(summary,nameOf,domainOf).map((r,i)=><tr key={summary.activities[i].id}>{r.map((c,j)=>j===0?<th key={j} scope="row"><KeepTogether>{String(c)}</KeepTogether></th>:<td key={j} data-label={TERM_HEADERS[j]}>{c}</td>)}</tr>)}</tbody></table></div>
   {!sample&&<div className="cp-share"><button type="button" className="cp-share-btn" onClick={()=>window.print()}>🖨 인쇄하기</button><ExportMenu table={table}/></div>}
  </>}
 </section>;
}
