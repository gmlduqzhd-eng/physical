import {Link} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {TeacherQuickGuideBody} from './components/TeacherQuickGuide';
import {LESSON_HELPER_LINKS} from '../domain/lessonHelpers';
import {SCREEN} from '../domain/glossary';
import './EntryCards.css';
import './TodayLesson.css';
import './StudentUi.css';

/** '처음 쓰는 선생님' 1분 안내를 언제든 다시 보는 화면(이용 안내에서 연결). */
export function TeacherGuidePage(){
 return <FlowShell utilities className="today-page sui-scope" back="/manual">
  <section className="today-card" aria-labelledby="guide-title">
   <p className="eyebrow">처음 쓰는 선생님 · 1분 안내</p>
   <h1 id="guide-title" className="sky-head">TV에 띄우고, 화면을 따라 해요</h1>
   <div className="today-guide-body"><TeacherQuickGuideBody/></div>
   <div className="today-row"><Link className="primary today-primary today-linkbtn" to="/today">📋 {SCREEN.today}</Link><Link to="/print/signature-cards">규칙 카드·QR 안내 인쇄</Link><Link to="/sound-check">🔈 소리 미리듣기</Link><Link to="/display-check">👀 뒤에서 보여요?</Link></div>
  </section>
  <section className="today-card" aria-labelledby="guide-game-title" data-guide-game>
   <h2 id="guide-game-title">대표 게임은 이렇게 해요</h2>
   <div className="today-guide-body"><TeacherQuickGuideBody kind="game"/></div>
  </section>
  <section className="today-card entry-scope entry-moments" aria-labelledby="guide-moments-title" data-guide-moments>
   <h2 id="guide-moments-title">수업 내내 쓰지 않아도 돼요. 이 세 순간에 써 보세요</h2>
   <ol>
    <li data-moment="start"><b>🔔 시작 5분</b><span>TV가 준비운동 신호를 대신 외쳐요. 선생님은 돌아다니며 자세를 봐요.</span><Link to="/play/sig-surprise-freeze">깜짝 얼음 열기 →</Link></li>
    <li data-moment="swap"><b>🔄 모둠이 자주 바뀌는 경기</b><span>교대 순서·시간·점수는 앱이 세요. 기다리는 모둠도 할 일이 화면에 보여요.</span><Link to="/tools?tool=role-swap">역할 교대 열기 →</Link></li>
    <li data-moment="end"><b>📝 끝 30초</b><span>끝 화면에서 👍·👎만 눌러도 쌓여서, 학기말에 정리 한 장이 돼요.</span><Link to="/class-progress?tab=term&sample=1" data-guide-term-sample>학기 정리 예시 보기 →</Link></li>
   </ol>
  </section>
  <section className="today-card" aria-labelledby="guide-helpers-title" data-guide-helpers>
   <h2 id="guide-helpers-title">수업 중에 바로 쓰는 도구와 안내</h2>
   <ul className="today-guide-links">{LESSON_HELPER_LINKS.map(l=><li key={l.title}><Link to={l.to}>{l.icon} {l.title}</Link></li>)}</ul>
   <p className="today-plan-note">쓰는 법은 <Link to="/manual">{SCREEN.manual}</Link>에 차례대로 있어요.</p>
  </section>
 </FlowShell>;
}
