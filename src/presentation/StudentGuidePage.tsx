import type {ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {GuideSwitch} from './components/GuideSwitch';
import {SCREEN} from '../domain/glossary';
import {PRIMARY_EXPERIENCES} from '../domain/primaryExperiences';
import './components/TeacherQuickGuide.css';
import './Manual.css';

interface Step {icon:string;title:string;text:ReactNode}
/** 학생이 들어오는 길은 둘뿐이다: 혼자 하거나, 선생님이 연 수업에 들어가거나. 화면에 실제로 있는 단추 이름만 부른다. */
const WAYS:readonly {id:'alone'|'class';title:string;to:string;go:string;steps:readonly Step[]}[]=[
 {id:'alone',title:'🙂 혼자 할 때',to:'/solo',go:`${SCREEN.solo} 열기`,steps:[
  {icon:'🃏',title:'카드를 뽑아요',text:'카드 한 장을 눌러요. 아래 그림에서 놀이 종류를 골라도 돼요.'},
  {icon:'▶',title:'시작을 눌러요',text:<><b>‘▶ 시작’</b>을 누르고, 물방울을 보며 몸으로 따라 해요.</>},
  {icon:'📖',title:'친구를 모아요',text:<>놀이를 마치면 <b>{SCREEN.soloFriends}</b>에 물방울 친구가 모여요.</>},
 ]},
 {id:'class',title:'👫 선생님과 함께할 때',to:'/lobby',go:`${SCREEN.join} 열기`,steps:[
  {icon:'🔢',title:'비밀번호를 적어요',text:'선생님이 알려 준 숫자 4개를 적어요. 수업 QR을 찍으면 적지 않아도 돼요.'},
  {icon:'☝️',title:'내 번호를 눌러요',text:<>이름은 적지 않아요. 번호를 누르고 <b>‘들어가기’</b>를 눌러요.</>},
  {icon:'👂',title:'설명을 듣고 시작해요',text:'선생님 말을 먼저 들어요. 활동을 마치면 우리 모둠에 바로 보여요.'},
 ]},
];

/** 학생용 이용 안내. 예전의 예시 수업(학생 쪽)과 30초 체험 고르기 화면을 여기로 합쳤다. */
export function StudentGuidePage(){
 return <FlowShell utilities className="manual-page student-guide"><div className="manual-content">
  <section className="manual-intro"><h1>{SCREEN.studentManual}</h1><p className="muted">혼자 할 때와 선생님과 함께할 때, 세 가지씩만 알면 돼요.</p></section>
  <GuideSwitch now="student"/>
  {WAYS.map(way=><section key={way.id} className="manual-first" aria-labelledby={`student-guide-${way.id}`} data-student-way={way.id}>
   <h2 id={`student-guide-${way.id}`}>{way.title}</h2>
   <ol className="tqg-steps">{way.steps.map((s,i)=><li key={s.title} className="tqg-step"><span className="tqg-art student-guide-icon" aria-hidden="true">{s.icon}</span><div className="tqg-head"><p className="tqg-step-no">{i+1}단계</p><h3>{s.title}</h3></div><p className="tqg-text">{s.text}</p></li>)}</ol>
   <div className="manual-first-links"><Link className="primary" to={way.to}>{way.go}</Link></div>
  </section>)}
  <section className="manual-first" aria-labelledby="student-guide-safe">
   <h2 id="student-guide-safe">🛟 꼭 지켜요</h2>
   <ul className="student-guide-safe"><li>팔을 벌려 친구나 물건에 닿지 않는지 먼저 봐요.</li><li>휴대폰이나 태블릿은 내려놓고 움직여요.</li><li>아프거나 어지러우면 바로 멈추고 어른에게 말해요.</li></ul>
  </section>
  <section className="manual-first" aria-labelledby="student-guide-try">
   <h2 id="student-guide-try">👆 30초만 눌러 보기</h2>
   <p>함께하는 큰 놀이가 어떤 것인지 미리 눌러 봐요. 기록은 남지 않아요.</p>
   <div className="manual-first-links">{PRIMARY_EXPERIENCES.map(g=><Link key={g.id} to={`/try/${g.id}`} state={{student:true}} data-student-try={g.id}>{g.title}</Link>)}</div>
  </section>
 </div></FlowShell>;
}
