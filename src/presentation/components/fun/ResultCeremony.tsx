import {useEffect,useRef,useState,type ReactNode} from 'react';
import {TEAM_COLORS,TEAM_NAMES,type ResultSummary} from '../../../domain/funLoop';
import {TeamShape} from './FunParts';

const MEDAL=['🥇','🥈','🥉','🏅'];
/**
 * 결과 발표: 우승 팀, 배운 개념, 가장 잘한 동작, 돌아보기 질문, 다음 도전.
 * 손들기(ask)가 있는 놀이는 그 물음이 가장 큰 제목이고, 점수를 준 판(scored)만 우승 팀과 점수를 함께 보인다.
 * 선생님 화면(teacher)은 기록이 저절로 남아 묻지 않고, 단추는 '한 판 더'와 나가는 것 하나뿐이다. 배운 것·다음 도전은 '더보기'로 접어 둔다.
 * 혼자 하기와 학생 폰은 버튼 하나로 확인해 남긴다(참여를 미리 체크해 두지 않는다).
 */
export function ResultCeremony({summary,ask,scored=true,teams,scoreLabel,mvpMove,mvpLabel='가장 잘한 동작',endedBy,extra,afterRecord,onRecord,onReplay,onExit,recorded,exitLabel='활동 목록으로',again='한 판 더',until='본게임까지',teacher}:{
 summary:ResultSummary;/** 판 끝에 묻는 손들기. */ ask?:string;/** 점수를 말해도 되는 판인지. */ scored?:boolean;teams:number;scoreLabel:string;mvpMove?:string;mvpLabel?:string;endedBy:'time'|'goal'|'teacher'|null;extra?:ReactNode;
 /** 선생님 반응(👍/👎)·활동 발자국 칸. 결과 화면이 열리면 바로 보인다(기록 전에도 반응을 남길 수 있다). */ afterRecord?:ReactNode;
 onRecord:(participation:'performed'|'rested')=>void;onReplay:()=>void;onExit:()=>void;recorded:boolean;
 /** 나가는 버튼 이름. '오늘 수업'에서 열었으면 '오늘 수업으로'. */ exitLabel?:string;
 /** 다시 하는 단추 이름. 준비운동은 '한 번 더'. */ again?:string;
 /** 연습만 했을 때 어디까지 해 보라고 할지. 준비운동은 '끝까지'. */ until?:string;
 /** 선생님 화면. next: 오늘 수업 중이면 다음 단계로 가는 길(없으면 나가는 버튼을 둔다). enough: 이만하면 '다음 ▶'을 채운다. more: '더보기' 안에 함께 둘 것. line: 단추 위 한 줄(준비운동을 몇 분 했고 더 할지). */
 /** other: 같은 본게임을 두 판 한 뒤 권하는 다른 본게임. 있으면(그리고 넘어갈 때가 아니면) 그것이 큰 단추다. */
 teacher?:{next?:()=>void;enough?:boolean;more?:ReactNode;line?:string;other?:{label:string;go:()=>void}};
}){
 const [askRest,setAskRest]=useState(false);
 // 결과 화면이 열리면 제목으로 초점을 옮긴다(키보드·화면 낭독기가 결과부터 읽게).
 const titleRef=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{titleRef.current?.focus({preventScroll:true});},[]);
 const learned=<li><b>배운 것</b>{summary.conceptLine}</li>,best=mvpMove&&!summary.practiceOnly&&<li><b>{mvpLabel}</b>{mvpMove}</li>,talk=<li><b>이야기 나누기</b>{summary.question}</li>,challenge=<li><b>다음 도전</b>{summary.nextChallenge}</li>;
 const goNext=!!teacher?.next&&!!teacher.enough,other=goNext||summary.practiceOnly?undefined:teacher?.other;
 return <section className="fun-result" aria-labelledby="fun-result-title" data-practice={summary.practiceOnly||undefined} data-hands={!!teacher&&!!ask&&!scored||undefined}>
  <div className="fun-result-main">
  {(!ask||scored)&&<p className="fun-eyebrow">결과 발표</p>}
  <h2 id="fun-result-title" ref={titleRef} tabIndex={-1} data-ask={!!ask||undefined}>{ask??summary.headline}</h2>
  {ask&&scored&&<p className="fun-result-winner">{summary.headline}</p>}
  {summary.practiceOnly&&!teacher&&<p className="fun-note">{scored&&'연습 판 점수는 결과에 넣지 않아요. '}‘{again}’로 {until} 해 보세요.</p>}
  {scored&&teams>1&&!summary.practiceOnly&&<ol className="fun-podium">{summary.ranking.map(r=><li key={r.team} style={{'--team':TEAM_COLORS[r.team]} as React.CSSProperties} data-rank={r.rank}>
   <span aria-hidden="true">{summary.tie&&r.rank===1&&r.score===0?'🤝':MEDAL[r.rank-1]??'🏅'}</span><b><TeamShape team={r.team}/>{TEAM_NAMES[r.team]}</b><span>{scoreLabel==='점수'?`${r.score}점`:`${scoreLabel} ${r.score}`}</span>
  </li>)}</ol>}
  {extra}
  {/* 이야기 나누기(혼자 하기는 배운 것·다음 도전도)는 결과(왼쪽) 칸에 함께 둔다 — 넓은 화면에서 왼쪽이 비고 오른쪽에 몰리지 않게. 오른쪽 칸은 반응·기록·다음 버튼만. */}
  <ul className="fun-takeaways">{teacher?talk:<>{learned}{best}{talk}{challenge}</>}</ul>
  </div>
  <div className="fun-result-side">
  {endedBy==='teacher'&&!summary.practiceOnly&&<p className="fun-note">선생님이 중간에 끝냈어요. 기록은 ‘일부 완료’로 남아요.</p>}
  {/* 연습만 한 판은 기록하지 않으므로 반응 칸도 두지 않는다(기록 없는 판의 반응이 쌓이지 않게). */}
  {!summary.practiceOnly&&afterRecord}
  <div className="fun-result-actions">
   {summary.practiceOnly?<p className="fun-note" role="status">연습 판은 기록하지 않아요. {until} 하면 기록할 수 있어요.</p>:teacher?null:!recorded?<>
    <button type="button" className="fun-primary" onClick={()=>onRecord('performed')}>✅ 모두 참여했어요 · 기록하기</button>
    {!askRest?<button type="button" className="fun-secondary" onClick={()=>setAskRest(true)}>쉬면서 지켜본 친구가 많았어요</button>
     :<button type="button" className="fun-secondary" onClick={()=>onRecord('rested')}>‘쉬면서 함께함’으로 기록하기</button>}
   </>:<p className="fun-note" role="status">기록했어요. 위 칸에서 오늘 놀이 반응(👍/👎)을 남길 수 있어요.<span className="fun-note-next"> {again} 하거나 {exitLabel==='활동 목록으로'?'목록으로 돌아가요':'오늘 수업으로 돌아가요'}.</span></p>}
   {teacher?.line&&<p className="fun-note" role="status" data-stage-line>{teacher.line}</p>}
   {/* 주 버튼은 하나만: 기록 전에는 '기록하기', 연습만 한 판은 '한 판 더', 기록한 뒤에는 나가는 버튼. */}
   {other&&<button type="button" className="fun-primary" onClick={other.go} data-lesson-other="" data-step-next="">{other.label}</button>}
   <button type="button" className={teacher?goNext||other?'fun-secondary':'fun-primary':summary.practiceOnly?'fun-primary':'fun-secondary'} onClick={onReplay} data-step-next={(teacher?!goNext&&!other:summary.practiceOnly)?'':undefined}>🔁 {again}</button>
   {teacher?.next?<button type="button" className={goNext?'fun-primary':'fun-secondary'} onClick={teacher.next} data-lesson-next="game" data-step-next={goNext?'':undefined}>다음 ▶</button>
    :<button type="button" className={recorded&&!summary.practiceOnly&&!teacher?'fun-primary':'fun-secondary'} onClick={onExit}>{exitLabel}</button>}
  </div>
  {teacher&&<details className="fun-more fun-result-more"><summary>더보기</summary><ul className="fun-takeaways">{learned}{best}{challenge}</ul>{teacher.more}</details>}
  </div>
 </section>;
}
