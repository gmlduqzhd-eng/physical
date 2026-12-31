import { useRef } from 'react';
import { ArrowRight, CircleHelp, QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AVAILABLE_GAMES as GAMES } from '../domain/gamesData';
import { SCREEN } from '../domain/glossary';
import { RECOMMENDED_COUNT } from '../domain/homeCards';
import { AccessQrDialog, type AccessQrDialogHandle } from './components/AccessQrDialog';
import { ForestBrand } from './components/ForestIdentity';
import { HeaderToolbar } from './components/HeaderToolbar';
import { IntroVideo } from './components/IntroVideo';
import './SimpleFlow.css';
import './IntroLandingPage.css';

const domains = [
  { name: '운동', emoji: '🏃', description: '체력 · 건강 · 기본 움직임' },
  { name: '스포츠', emoji: '⚽', description: '기술 · 전략 · 협동 활동' },
  { name: '표현', emoji: '🎭', description: '리듬 · 동작 · 창의적 표현' },
];

/** 앱 소개. 머리글·띠·카드는 다른 화면과 같은 모양을 쓰고, 활동 수는 처음 화면과 같은 '추천 활동' 수를 먼저 말한다. */
export function IntroLandingPage() {
  const accessQrDialog = useRef<AccessQrDialogHandle>(null);
  return <main className="flow activity-tools-scope about-page"><div className="flow-wrap">
    <header><Link className="activity-brand" to="/" style={{ textDecoration: 'none' }}><ForestBrand/></Link>
      <HeaderToolbar><button className="icon-toolbar-action" type="button" title="앱 주소 QR 크게 보기" aria-label="앱 주소 QR 크게 보기" aria-haspopup="dialog" aria-controls="access-qr-dialog" onClick={() => { void accessQrDialog.current?.open(); }}><QrCode aria-hidden="true"/><span>앱 주소 QR</span></button><Link className="icon-toolbar-action" to="/manual" title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link></HeaderToolbar>
    </header>
    <section className="about-hero" aria-labelledby="about-title">
      <p className="about-kicker">2022 개정 교육과정 연계</p>
      <h1 id="about-title">체육 수업에,<br/><span>움직임의 즐거움을</span></h1>
      <p className="about-lead">학년과 장소를 고르면 오늘 할 활동과 규칙이 바로 나와요. 앱은 TV에 띄워 두고, 아이들은 몸으로 놀아요.</p>
      <div className="about-actions">
        <Link className="ui-btn ui-btn--primary ui-btn--lg" to="/today">수업 시작하기 <ArrowRight aria-hidden="true"/></Link>
        <Link className="ui-btn ui-btn--secondary ui-btn--lg" to="/lobby">{SCREEN.join}</Link>
        <IntroVideo/>
      </div>
    </section>
    <section className="about-games" aria-labelledby="about-games-title">
      <h2 id="about-games-title">추천 활동 {RECOMMENDED_COUNT}개</h2>
      <p>수업에서 바로 쓰기 좋은 것만 먼저 보여 줘요. 보관함까지 더하면 모두 {GAMES.length}개예요.</p>
      <ul>{domains.map(domain => <li key={domain.name}><span className="about-emoji" aria-hidden="true">{domain.emoji}</span><div><h3>{domain.name}</h3><p>{domain.description}</p></div><p className="about-count">모두 <strong>{GAMES.filter(game => game.domain === domain.name).length}</strong>개</p></li>)}</ul>
      <p><Link className="ui-btn ui-btn--secondary" to="/hub">{SCREEN.hub}</Link></p>
    </section>
    <footer><Link to="/admin">{SCREEN.admin}</Link> · <Link to="/privacy">개인정보·공용 기기 관리</Link><p className="ys-credit">© 2026 엽쌤. All rights reserved. · <a href="https://gmlduqzhd123-lab.github.io/YScode/">엽쌤의 다른 앱 보기 →</a></p></footer>
  </div><AccessQrDialog dialogRef={accessQrDialog}/></main>;
}
