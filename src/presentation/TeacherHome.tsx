import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Lock, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { LessonShell } from './LessonShell';
import { TeacherRoomGuide } from './components/TeacherRoomGuide';
import { readStorage } from '../application/browserStorage';

/** 이 기기에 선생님 로그인 흔적이 있는지(없으면 처음 온 선생님으로 보고 로그인 필요를 먼저 알린다). */
const hasTeacherLogin = () => !!(readStorage('physical_supabase_auth', 'session') || readStorage('physical_supabase_auth'));

export function TeacherHome() {
  const signedIn = hasTeacherLogin();
  return <LessonShell audience="teacher">
    <section className="lesson-intro"><p className="lesson-eyebrow">선생님을 위한 수업 공간</p><h1>오늘의 수업을,<br/>차근차근 준비해요</h1><p>활동을 고르고 모둠을 정하면,<br/>학생에게 보여 줄 참여 QR이 준비됩니다.</p></section>
    <TeacherRoomGuide />
    <div className="teacher-workspace"><section className="lesson-new"><div className="lesson-card-top"><span className="lesson-icon"><Plus aria-hidden="true"/></span><h2>새 수업 준비</h2></div><ol className="lesson-steps"><li><b>1</b>활동 선택</li><li><b>2</b>모둠·시간</li><li><b>3</b>QR로 참여</li></ol><Link className="lesson-action lesson-primary" to="/teacher/setup">수업 준비 시작 <ArrowRight aria-hidden="true"/></Link>
      {signedIn
        ?<Link className="lesson-action lesson-secondary" style={{marginTop:10}} to="/teacher/setup?reuse=1">지난 설정으로 빠르게 준비 <ArrowRight aria-hidden="true"/></Link>
        :<p className="lesson-login-note" data-login-note><Lock aria-hidden="true"/><span>학생 휴대폰을 연결하는 수업이라 <b>Google 로그인</b>이 필요해요. 로그인 없이 하려면 <Link to="/today">TV 한 대로 바로 수업</Link>해요.</span></p>}</section>
      <section className="lesson-resume"><span className="lesson-icon"><RotateCcw aria-hidden="true"/></span><h2>준비하던 수업 이어가기</h2><p>로그인한 뒤 이 기기에서 만든<br/>수업을 다시 열어요.</p><Link className="lesson-action lesson-secondary" to="/teacher/setup?resume=1">내 수업 찾기 <ArrowRight aria-hidden="true"/></Link></section></div>
    {/* 처음 온 선생님이 고를 길은 위 두 칸이면 충분하다. 나머지 준비 방법은 한 목록으로 모으고, 자주 안 쓰는 것은 접어 둔다. */}
    <p className="lesson-section-label">다른 준비 방법</p><nav className="lesson-aids" aria-label="다른 준비 방법"><Link to="/start-lesson?choose=1"><BookOpen aria-hidden="true"/><span>수업 방식 고르기<small>TV 한 대로 할지, 모둠마다 폰을 쓸지</small></span><ArrowRight aria-hidden="true"/></Link><Link to="/lessons"><BookOpen aria-hidden="true"/><span>공간·기기별 수업 꾸러미<small>체육관 모둠별 한 대, 교실 작은 동작, TV 한 대 입문</small></span><ArrowRight aria-hidden="true"/></Link><Link to="/hub"><BookOpen aria-hidden="true"/><span>활동 고르기<small>활동부터 고르고 싶을 때</small></span><ArrowRight aria-hidden="true"/></Link><Link to="/teacher-ai"><Sparkles aria-hidden="true"/><span>AI로 수업 준비<small>아이디어가 필요할 때</small></span><ArrowRight aria-hidden="true"/></Link></nav>
    <details className="lesson-more"><summary>더 많은 교사 도구</summary><nav className="quiet-links"><Link to="/sports">종목 교실 (종목을 쉽게 바꾼 경기·점수판)</Link><Link to="/tools">수업 도구 (대진표·레이스 시계·뽑기)</Link><Link to="/expeditions">대표 원정 3가지 살펴보기</Link>{[10,20,40].map(n=><Link key={n} to={"/teacher/setup?package="+n}>{n}분 수업 꾸러미</Link>)}<Link to="/device-check">수업 전 기기·연결 확인</Link><Link to="/teacher/manage">수업 정리·운영 관리</Link><Link to="/admin">교사 제어 패널(예전 화면)</Link><Link to="/kiosk">공용 패드 화면</Link><Link to="/board">TV 점수판 연결</Link><Link to="/manual">전체 사용 설명서</Link><Link to="/about">앱 소개·참여 QR</Link></nav></details>
  </LessonShell>;
}
