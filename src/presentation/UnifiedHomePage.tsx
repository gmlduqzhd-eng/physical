import {HomeAccountTabs} from './components/HomeAccountTabs';
import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleHelp, QrCode } from 'lucide-react';
import {ForestBrand} from './components/ForestIdentity';
import { AccessQrDialog, type AccessQrDialogHandle } from './components/AccessQrDialog';
import { HeaderToolbar } from './components/HeaderToolbar';
import { SCREEN } from '../domain/glossary';
import { NEW_LESSON_PATH, TODAY_GRADES, gradeLessonPath } from '../domain/todayGrades';
import './UnifiedHomePage.css';
import './HomeDoors.css';

/** 예전 처음 화면의 '더 보기' 자리표. 이제 그 칸들은 활동 찾기 아래 '더 찾기'에 있다. */
const MOVED_ANCHORS = new Set(['library-title', 'encyclopedia-title', 'featured-play-title']);

/** 그림을 보이지 않는 화면(HomeDoors.css와 같은 조건)에서는 그림 파일도 받지 않는다. 폰에서 약 26KB를 아낀다. */
const NO_PICTURE = '(max-width: 599.98px), (max-width: 900px) and (max-height: 899.98px), (max-height: 500px)';
const EMPTY_PICTURE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/**
 * 처음 화면: 질문 하나와 그 답만 둔다.
 * - 넓은 화면(교실 PC·TV): '몇 학년 체육이에요?' → 학년을 누르면 그 학년의 오늘 수업이 바로 열린다.
 * - 좁은 화면(폰·세로 태블릿은 900px 이하, 눕힌 폰은 높이 500px 이하): '누구예요?' → 학생이 학년 단추를 잘못 누르지 않게 학생·선생님부터 고른다.
 *
 * 새 기능을 만들어도 여기에는 단추나 줄을 더하지 않는다. 활동은 활동 찾기에, 도구는 수업 도구에, 설명은 이용 안내에 둔다
 * (전에는 기능마다 한 줄씩 늘어 한 달 만에 8개가 31개가 되었다. scripts/r176-first-screen.test.ts가 개수를 지킨다).
 */
export function UnifiedHomePage() {
  const qr = useRef<AccessQrDialogHandle>(null);
  const navigate = useNavigate();
  // 예전 주소(/#library-title 등)로 들어오면 옮겨 간 자리(활동 찾기 아래)로 보낸다. 모르는 자리표는 그대로 둔다.
  useEffect(() => {
    const moveOld = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      if (MOVED_ANCHORS.has(id)) navigate(`/hub#${id}`, { replace: true });
    };
    moveOld();
    window.addEventListener('hashchange', moveOld);
    return () => window.removeEventListener('hashchange', moveOld);
  }, [navigate]);
  return <div className="unified-home"><div className="shell">
    <header><Link className="brand" to="/" aria-label="땀방울 원정대 홈"><ForestBrand/></Link>
      <HeaderToolbar label="상단 메뉴" more={{ icon: <QrCode aria-hidden="true"/>, label: '앱 주소 QR', onSelect: () => { void qr.current?.open(); } }}><Link className="icon-toolbar-action" to="/manual" title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link></HeaderToolbar>
    </header><HomeAccountTabs/>
    <main className="home-doors" aria-labelledby="home-title">
      <div className="home-sky"><span className="home-sky-art" aria-hidden="true"><picture><source media={NO_PICTURE} srcSet={EMPTY_PICTURE}/><img src="/images/home-hero-1600.webp" srcSet="/images/home-hero-900.webp 900w, /images/home-hero-1600.webp 1600w" sizes="(max-width: 900px) 100vw, 1240px" alt="" width={1600} height={900} fetchPriority="high" decoding="async"/></picture></span>
        <h1 id="home-title"><span className="home-wide">몇 학년 체육이에요?</span><span className="home-narrow">누구예요?</span></h1></div>
      {/* 넓은 화면과 좁은 화면은 묻는 것이 달라 단추를 따로 둔다. 보이지 않는 쪽은 display:none이라 화면 낭독기와 Tab에도 나오지 않는다. */}
      <nav className="home-wide home-grades" aria-label="오늘 수업 학년">{TODAY_GRADES.map(g => <Link key={g.id} className="home-door home-door--main" to={gradeLessonPath(g.id)} data-home-grade={g.id}>{g.label}</Link>)}</nav>
      <nav className="home-narrow home-who" aria-label="들어가는 사람"><Link className="home-door home-door--main" to="/lobby" data-home-student="narrow">학생이에요</Link><Link className="home-door home-door--big" to={NEW_LESSON_PATH} data-home-teacher>선생님이에요</Link></nav>
      <nav className="home-side" aria-label="다른 곳으로"><Link className="home-door home-wide" to="/lobby" data-home-student="wide">학생 들어가기</Link><Link className="home-door" to="/hub" data-home-hub>{SCREEN.hub}</Link><Link className="home-door" to="/tools?tool=timer" data-home-tools>{SCREEN.tools}</Link></nav>
    </main>
    <footer><p>작은 움직임이, 함께하는 즐거움으로.</p><nav aria-label="도움말"><Link to="/privacy">개인정보 안내</Link></nav><p className="ys-credit">© 2026 엽쌤. All rights reserved. · <a href="https://gmlduqzhd123-lab.github.io/YScode/">엽쌤의 다른 앱 보기 →</a></p></footer>
  </div><AccessQrDialog dialogRef={qr}/></div>;
}
