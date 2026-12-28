import {HomeAccountTabs} from './components/HomeAccountTabs';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleHelp, Play, QrCode, Search, UserRound } from 'lucide-react';
import {SprintBrand} from './components/ForestIdentity';
import { AccessQrDialog, type AccessQrDialogHandle } from './components/AccessQrDialog';
import { HeaderToolbar } from './components/HeaderToolbar';
import { IntroVideo } from './components/IntroVideo';
import { hasSavedActivities } from '../application/savedActivityKeys';
import { SCREEN } from '../domain/glossary';
import { HOME_DAYS, HOME_TOOLS, RECOMMENDED_COUNT, homeCardsOn } from '../domain/homeCards';
import { isMoreAnchor } from '../domain/moreLinks';
import { QUICK_SITUATIONS } from '../domain/quickSituations';
import { NEW_LESSON_PATH } from '../domain/todayGrades';
import './UnifiedHomePage.css';
import './HomeDoors.css';

/** 활동 이름이 모두 든 목록이 필요한 줄이라, 적어 둔 활동이 있을 때만 받는다. 받지 못하면(인터넷 끊김) 그 줄만 빠진다. */
const HomeMine = lazy(() => import('./components/HomeMine').catch(() => ({ default: () => null })));

/** 그림을 보이지 않는 화면(옆으로 눕힌 폰, HomeDoors.css와 같은 조건)에서는 그림 파일도 받지 않는다. */
const NO_PICTURE = '(max-height: 500px)';
const EMPTY_PICTURE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/** 입구 셋. 넓은 화면(교실 PC·TV)은 수업 시작을, 좁은 화면(폰)은 학생 들어가기를 맨 앞에 두고 채운다. */
const DOORS = {
  lesson: { to: NEW_LESSON_PATH, icon: Play, name: '수업 시작', line: '오늘 수업을 바로 열어요' },
  student: { to: '/lobby', icon: UserRound, name: SCREEN.join, line: '모둠 비밀번호로 들어가요' },
  hub: { to: '/hub', icon: Search, name: SCREEN.hub, line: '마음에 드는 활동을 골라요' },
} as const;
const WIDE = ['lesson', 'student', 'hub'] as const, NARROW = ['student', 'lesson', 'hub'] as const;

function HomeEntrance({ order, className }: { order: typeof WIDE | typeof NARROW; className: string }) {
  return <nav className={`${className} home-entrance`} aria-label="들어가는 곳">{order.map((id, at) => {
    const { to, icon: Icon, name, line } = DOORS[id];
    return <Link key={id} className={at ? 'home-door' : 'home-door home-door--main'} to={to} data-home-door={id}><Icon aria-hidden="true"/><span><strong>{name}</strong> <small>{line}</small></span></Link>;
  })}</nav>;
}

/**
 * 처음 화면(맑은 하늘 시안): 배너 → 입구 셋 → 오늘 해 볼 활동 → 앱이 맡는 일과 이런 날엔.
 * 입구 셋은 넓은 화면과 좁은 화면(900px 이하, 눕힌 폰은 높이 500px 이하)의 차례가 달라 따로 둔다. 보이지 않는 쪽은 display:none이라 화면 낭독기와 Tab에도 나오지 않는다.
 *
 * 새 기능을 만들어도 여기에는 칸이나 단추를 더하지 않는다(전에는 기능마다 한 줄씩 늘어 8개가 31개가 되었다). 활동은 활동 찾기에, 도구는 수업 도구에,
 * 그 밖의 화면은 머리글 '더보기'에, 설명은 이용 안내에 둔다. scripts/r176-first-screen.test.ts가 개수를 지킨다.
 */
export function UnifiedHomePage() {
  const qr = useRef<AccessQrDialogHandle>(null);
  const navigate = useNavigate();
  const [cards, setCards] = useState(() => homeCardsOn(new Date()));
  const [hasMine] = useState(hasSavedActivities);
  // 화면을 켜 둔 채 날이 바뀌었으면 돌아왔을 때 오늘 카드로 바꾼다(어제 카드가 '오늘 해 볼 활동'으로 보이지 않게).
  useEffect(() => {
    const sync = () => { if (document.visibilityState !== 'hidden') setCards(was => { const now = homeCardsOn(new Date()); return now[0] === was[0] ? was : now; }); };
    document.addEventListener('visibilitychange', sync); window.addEventListener('focus', sync);
    return () => { document.removeEventListener('visibilitychange', sync); window.removeEventListener('focus', sync); };
  }, []);
  // 예전 주소(/#library-title 등)로 들어오면 활동 찾기로 보낸다. 거기서 머리글 '더보기'가 열린다. 모르는 자리표는 그대로 둔다.
  useEffect(() => {
    const moveOld = () => { const { hash } = window.location; if (isMoreAnchor(hash)) navigate(`/hub${hash}`, { replace: true }); };
    moveOld();
    window.addEventListener('hashchange', moveOld);
    return () => window.removeEventListener('hashchange', moveOld);
  }, [navigate]);
  return <div className="unified-home ui-sky"><div className="shell">
    <header><Link className="brand" to="/" aria-label="땀방울 원정대 홈"><SprintBrand/></Link>
      <HeaderToolbar label="상단 메뉴"><button className="icon-toolbar-action" type="button" title="앱 주소 QR (학생이 찍으면 이 앱이 열려요)" aria-haspopup="dialog" aria-controls="access-qr-dialog" onClick={() => { void qr.current?.open(); }} data-home-qr><QrCode aria-hidden="true"/><span>앱 QR</span></button><Link className="icon-toolbar-action" to="/manual" title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link></HeaderToolbar>
    </header><HomeAccountTabs/>
    <main className="home-doors" aria-labelledby="home-title">
      <div className="home-sky"><span className="home-sky-art" aria-hidden="true"><picture><source media={NO_PICTURE} srcSet={EMPTY_PICTURE}/><img src="/images/home-hero-1600.webp" srcSet="/images/home-hero-900.webp 900w, /images/home-hero-1600.webp 1600w" sizes="(max-width: 900px) 100vw, 1240px" alt="" width={1600} height={900} fetchPriority="high" decoding="async"/></picture></span>
        <div className="home-sky-text"><span className="home-sky-tag">초등 체육 수업 도우미</span><h1 id="home-title"><span>오늘 체육,</span> <span><em>바로</em> 시작해요</span></h1><p><span>TV만 켜면 40분 수업이 준비돼요.</span></p><IntroVideo label="처음이라면? 소개 영상 (4분)"/></div></div>
      <HomeEntrance order={WIDE} className="home-wide"/><HomeEntrance order={NARROW} className="home-narrow"/>
      <section className="home-today" aria-labelledby="home-today-title">
        <div className="home-row"><h2 id="home-today-title">오늘 해 볼 활동</h2><Link className="home-more" to="/hub" data-home-all>추천 활동 {RECOMMENDED_COUNT}개 모두 보기 →</Link></div>
        <ul className="home-pictures">{cards.map(c => <li key={c.id}><Link className="home-picture" to={c.to ?? `/play/${c.id}`} data-home-card={c.id}><span className="home-picture-art" aria-hidden="true">{c.emoji}</span><span className="home-picture-text"><strong>{c.name}</strong> <span>{c.line}</span> <small>{c.grade && `${c.grade} · `}{`반\u00a0전체\u00a0·\u00a0${c.minutes}분`}{c.prep && ` · 준비물\u00a0${c.prep}`}</small></span></Link></li>)}</ul>
      </section>
      {hasMine && <Suspense fallback={<div className="home-mine" aria-hidden="true"/>}><HomeMine/></Suspense>}
      <div className="home-panels">
        <section className="home-panel" aria-labelledby="home-tools-title">
          <div className="home-row"><h2 id="home-tools-title"><span aria-hidden="true">🙌</span> 이런 일은 앱이 맡아요</h2><Link className="home-more" to="/tools" data-home-tools>{SCREEN.tools} →</Link></div>
          <ul className="home-tiles">{HOME_TOOLS.map(t => <li key={t.id}><Link className="home-tile" to={t.to} data-home-tool={t.id}><span aria-hidden="true">{t.icon}</span> {t.label}</Link></li>)}</ul>
        </section>
        <section className="home-panel home-panel--sky" aria-labelledby="home-days-title">
          <h2 id="home-days-title"><span aria-hidden="true">☔</span> 이런 날엔 이걸로</h2>
          <ul className="home-chips">{HOME_DAYS.map(d => <li key={d.id}><Link className="home-chip" to={`/hub?situation=${d.id}`} data-home-day={d.id}><span aria-hidden="true">{d.icon}</span> {QUICK_SITUATIONS.find(s => s.id === d.id)!.label}</Link></li>)}
            <li><Link className="home-chip" to="/hub/low" data-home-low><span aria-hidden="true">🐣</span> {SCREEN.low}</Link></li></ul>
        </section>
      </div>
    </main>
    <footer><p>작은 움직임이, 함께하는 즐거움으로.</p><nav aria-label="도움말"><Link to="/teacher/manage" data-home-login>선생님 로그인 · 내 수업</Link><Link to="/privacy">개인정보 안내</Link></nav><p className="ys-credit">© 2026 엽쌤. All rights reserved. · <a href="https://gmlduqzhd123-lab.github.io/YScode/">엽쌤의 다른 앱 보기 →</a></p></footer>
  </div><AccessQrDialog dialogRef={qr}/></div>;
}
