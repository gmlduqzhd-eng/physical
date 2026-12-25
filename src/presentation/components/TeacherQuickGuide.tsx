import {useCallback,useEffect,useState,useSyncExternalStore,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Link,useLocation} from 'react-router-dom';
import {guideSeen,markGuideSeen} from '../../application/todayLessonStore';
import {useModalDialog} from '../../application/useModalDialog';
import {playErrorActive,subscribePlayError} from '../../application/playErrorSignal';
import './TeacherQuickGuide.css';

/**
 * '처음 쓰는 선생님' 1분 안내. 처음 한 번은 저절로 뜨고, 이용 안내에서 다시 볼 수 있다. 그림은 그림 파일 없이 SVG로 그린다.
 * lesson: 어느 학년·장소의 '오늘 수업'에도 맞는 말만 적는다(휴대폰 리모컨과 +1은 대표 게임에만 있어 단계로 적지 않는다).
 * game: 대표 게임 화면에서 뜨는 안내. 여기서는 리모컨과 +1이 실제로 있으므로 함께 알려 준다.
 */
export type GuideKind='lesson'|'game';
type Step={title:string;text:ReactNode;art:'tv'|'flow'|'bar'|'buttons'|'phone'};
const GUIDES:Record<GuideKind,{steps:readonly Step[];more:string}>={
 lesson:{steps:[
  {title:'TV에 띄워요',text:'교실 TV나 프로젝터에 이 화면을 크게 띄워요. 학생들은 화면을 보고 몸으로 움직여요. TV가 없는 운동장에서는 휴대폰이나 태블릿으로 열어도 돼요.',art:'tv'},
  {title:'▶ 오늘 수업 시작을 눌러요',text:<>준비운동부터 활동이 차례로 열려요. 활동마다 규칙을 함께 보고, <b>‘시작’</b>을 누르고, 끝나면 기록해요.</>,art:'flow'},
  {title:'맨 위 막대로 넘어가요',text:<>활동을 마치면 맨 위 ‘오늘 수업’ 막대에서 <b>‘했어요 · 다음 단계 ▶’</b>를 눌러요. 안 할 활동은 <b>‘건너뛰기’</b>를 눌러요.</>,art:'bar'},
 ],more:'📱 대표 게임을 시작하면 ‘휴대폰 리모컨’ 버튼도 보여요. 선생님 휴대폰으로 넘기고 싶을 때만 써요.'},
 game:{steps:[
  {title:'TV에 띄우고 ▶ 시작을 눌러요',text:'교실 TV나 프로젝터에 이 화면을 크게 띄워요. 규칙을 함께 보고 시작하면 시범이 먼저 나와요.',art:'tv'},
  {title:'연습 판, 본게임, 점수',text:<>시범을 본 뒤 <b>‘연습 판 시작’</b>, 연습한 뒤 <b>‘본게임 시작’</b>을 눌러요(키보드는 Space). 팀 이름 옆에 <b>+1</b>이 보이면 눌러서 점수를 줘요.</>,art:'buttons'},
  {title:'휴대폰으로도 넘길 수 있어요',text:<>시작한 뒤 <b>📱 휴대폰 리모컨</b>을 누르고 휴대폰 카메라로 QR을 찍어요. 휴대폰과 TV의 확인 번호가 같으면 <b>‘허용’</b>을 눌러요. 안 써도 괜찮아요.</>,art:'phone'},
 ],more:'📋 ‘오늘 수업’ 중이면 맨 위 막대는 다음 활동으로 넘어갈 때만 눌러요.'},
};

/** 그림에 쓰는 색. 어두운 안내 상자 위에 그리므로 밝기 모드와 상관없이 같은 색을 쓴다. */
const C={gold:'#f59e0b',night:'#0f172a',card:'#1e293b',paper:'#f8fafc',line:'#cbd5e1',stand:'#475569',sky:'#38bdf8',blue:'#2563eb',ink:'#1c1917',cream:'#fde68a',dim:'#94a3b8',white:'#fff'} as const;
function Art({kind}:{kind:Step['art']}){
 if(kind==='tv')return <svg viewBox="0 0 120 80" aria-hidden="true" className="tqg-art"><rect x="8" y="6" width="104" height="58" rx="6" fill={C.card} stroke={C.gold} strokeWidth="3"/><rect x="16" y="13" width="88" height="44" rx="3" fill={C.night}/><text x="60" y="41" textAnchor="middle" fontSize="16" fill={C.cream} fontWeight="700">팔 벌려!</text><rect x="50" y="64" width="20" height="6" fill={C.stand}/><rect x="38" y="70" width="44" height="4" rx="2" fill={C.stand}/></svg>;
 if(kind==='phone')return <svg viewBox="0 0 120 80" aria-hidden="true" className="tqg-art"><rect x="42" y="4" width="36" height="72" rx="7" fill={C.card} stroke={C.sky} strokeWidth="3"/><rect x="50" y="16" width="20" height="20" fill={C.paper}/><rect x="52" y="18" width="6" height="6" fill={C.night}/><rect x="62" y="18" width="6" height="6" fill={C.night}/><rect x="52" y="28" width="6" height="6" fill={C.night}/><rect x="62" y="28" width="3" height="3" fill={C.night}/><rect x="48" y="44" width="24" height="9" rx="3" fill={C.gold}/><text x="60" y="51" textAnchor="middle" fontSize="6" fill={C.ink} fontWeight="700">허용</text><text x="60" y="66" textAnchor="middle" fontSize="7" fill={C.line}>7DF 6UR</text></svg>;
 // 규칙 → 시작 → 기록: 활동 화면마다 버튼 이름은 조금씩 달라도 이 차례는 같다.
 if(kind==='flow')return <svg viewBox="0 0 120 80" aria-hidden="true" className="tqg-art"><rect x="22" y="2" width="76" height="21" rx="6" fill={C.card} stroke={C.line} strokeWidth="2"/><text x="60" y="18" textAnchor="middle" fontSize="14" fill={C.paper} fontWeight="700">규칙</text><rect x="22" y="29" width="76" height="22" rx="11" fill={C.gold}/><text x="60" y="45" textAnchor="middle" fontSize="14" fill={C.ink} fontWeight="700">▶ 시작</text><rect x="22" y="57" width="76" height="21" rx="6" fill={C.card} stroke={C.line} strokeWidth="2"/><text x="60" y="73" textAnchor="middle" fontSize="14" fill={C.paper} fontWeight="700">기록</text></svg>;
 // 화면 맨 위의 '오늘 수업' 막대와, 그 안의 다음 단계 버튼.
 if(kind==='bar')return <svg viewBox="0 0 120 80" aria-hidden="true" className="tqg-art"><rect x="4" y="4" width="112" height="72" rx="6" fill={C.paper} stroke={C.line} strokeWidth="2"/><path d="M5 10a5 5 0 0 1 5-5h100a5 5 0 0 1 5 5v24H5z" fill={C.night}/><rect x="5" y="33" width="110" height="3" fill={C.gold}/><circle cx="14" cy="19" r="4" fill={C.gold}/><circle cx="25" cy="19" r="3.5" fill="none" stroke={C.dim} strokeWidth="1.5"/><rect x="34" y="9" width="76" height="20" rx="10" fill={C.paper}/><text x="72" y="23.5" textAnchor="middle" fontSize="12" fill={C.ink} fontWeight="700">다음 단계 ▶</text><path d="M72 42l10 12h-6v14h-8V54h-6z" fill={C.gold} stroke={C.ink} strokeWidth="1"/></svg>;
 return <svg viewBox="0 0 120 80" aria-hidden="true" className="tqg-art"><rect x="6" y="6" width="108" height="30" rx="8" fill={C.gold}/><text x="60" y="26" textAnchor="middle" fontSize="14" fill={C.ink} fontWeight="700">▶ 본게임 시작</text><rect x="6" y="44" width="64" height="30" rx="8" fill={C.card} stroke={C.line} strokeWidth="2"/><text x="38" y="64" textAnchor="middle" fontSize="14" fill={C.paper} fontWeight="700">청팀 3</text><rect x="78" y="44" width="36" height="30" rx="8" fill={C.blue}/><text x="96" y="64" textAnchor="middle" fontSize="14" fill={C.white} fontWeight="700">+1</text></svg>;
}

/** 안내 내용(페이지와 창에서 같이 쓴다). */
export function TeacherQuickGuideBody({compact=false,kind='lesson'}:{compact?:boolean;kind?:GuideKind}){
 const {steps,more}=GUIDES[kind];
 return <>
  <ol className="tqg-steps" data-compact={compact||undefined} data-guide={kind}>
   {steps.map((s,i)=><li key={s.title} className="tqg-step"><Art kind={s.art}/><div className="tqg-head"><p className="tqg-step-no">{i+1}단계</p><h3>{s.title}</h3></div><p className="tqg-text">{s.text}</p></li>)}
  </ol>
  <p className="tqg-more">{more}</p>
 </>;
}

/**
 * 처음 한 번 저절로 뜨는 안내 창. force면 이미 봤어도 띄운다.
 * 공용 useModalDialog로 초점을 창 안에 가두고, 뒤 화면 스크롤을 막고, 닫으면 원래 초점으로 돌려놓는다.
 */
export function TeacherQuickGuide({force=false,onClose}:{force?:boolean;onClose?:()=>void}){
 // 대표 게임 화면(/play/…)에서 뜰 때는 그 화면에 있는 버튼을, 그 밖에는 '오늘 수업' 진행을 알려 준다.
 const kind:GuideKind=useLocation().pathname.startsWith('/play/')?'game':'lesson';
 const [wanted,setOpen]=useState(()=>force||!guideSeen());
 // 놀이가 오류 화면으로 바뀌었으면 처음 안내는 띄우지 않는다(본 것으로 치지 않으니, 다음에 놀이가 열리면 뜬다).
 const playError=useSyncExternalStore(subscribePlayError,playErrorActive,()=>false);
 const open=wanted&&(force||!playError);
 const close=useCallback(()=>{markGuideSeen();setOpen(false);onClose?.();},[onClose]);
 const dialogRef=useModalDialog(open,close);
 // Esc는 창만 닫고 게임 단축키 쪽으로 새지 않게 capture 단계에서 멈춘다.
 useEffect(()=>{
  if(!open)return;
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();}};
  window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);
 },[open,close]);
 if(!open)return null;
 const node=<div className="tqg-backdrop" role="presentation" onClick={e=>{if(e.target===e.currentTarget)close();}}>
  <section ref={dialogRef as React.RefObject<HTMLElement>} tabIndex={-1} className="tqg-dialog" role="dialog" aria-modal="true" aria-labelledby="tqg-title">
   <p className="tqg-eyebrow">처음 쓰는 선생님 · 1분 안내</p>
   <h2 id="tqg-title">{kind==='game'?'세 가지만 알면 바로 게임할 수 있어요':'세 가지만 알면 바로 수업할 수 있어요'}</h2>
   <TeacherQuickGuideBody compact kind={kind}/>
   <div className="tqg-actions">
    <button type="button" className="tqg-primary" onClick={close}>알겠어요 · 시작하기</button>
    <Link to="/print/signature-cards" onClick={close}>🖨 규칙 카드·QR 안내 인쇄</Link>
   </div>
  </section>
 </div>;
 return typeof document==='undefined'?node:createPortal(node,document.body);
}
