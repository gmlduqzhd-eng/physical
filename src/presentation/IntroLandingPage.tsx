import { useRef } from "react";
import {SCREEN} from '../domain/glossary';
import './StudentUi.css';
import { ArrowRight, CircleHelp, QrCode } from "lucide-react";
import { Link } from "react-router-dom";
import { AVAILABLE_GAMES as GAMES } from "../domain/gamesData";
import {ForestBrand} from './components/ForestIdentity';
import "./IntroLandingPage.css";
import { HeaderToolbar } from "./components/HeaderToolbar";
import {
  AccessQrDialog,
  type AccessQrDialogHandle,
} from "./components/AccessQrDialog";

const domains = [
  { name: "운동", description: "체력·건강·기본 움직임" },
  { name: "스포츠", description: "기술·전략·협동 활동" },
  { name: "표현", description: "리듬·동작·창의적 표현" },
];

export function IntroLandingPage() {
  const accessQrDialog = useRef<AccessQrDialogHandle>(null);
  return (
    <div className="intro-landing sui-scope">
      <div className="shell">
        <header className="header">
          <Link className="brand" to="/" aria-label="땀방울 원정대 홈">
            <ForestBrand subtitle="함께 움직이는 체육 시간"/>
          </Link>
          <HeaderToolbar><button className="icon-toolbar-action" type="button" title="앱 주소 QR 크게 보기" aria-label="앱 주소 QR 크게 보기" aria-haspopup="dialog" aria-controls="access-qr-dialog" onClick={() => { void accessQrDialog.current?.open(); }}><QrCode aria-hidden="true"/><span>앱 주소 QR</span></button><Link className="icon-toolbar-action" to="/manual" title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link></HeaderToolbar>
        </header>
        <main className="hero">
          <section className="hero-copy">
            <div className="eyebrow">2022 개정 교육과정 연계</div>
            <h1>
              체육 수업에,
              <br />
              <span>움직임의 즐거움을</span>
            </h1>
            <p className="intro">
              2022 개정 교육과정 체육과 영역별·학년별
              <br />
              <strong>{GAMES.length}개 자료</strong>를 담고 있습니다.
              <br />
              체력 활동부터 스포츠와 표현까지,
              <br />
              수업에 맞는 활동을 간편하게 찾아보세요.
            </p>
            <div className="actions">
              <Link className="action primary" to="/start">
                수업 시작하기 <ArrowRight aria-hidden="true" />
              </Link>
              <Link className="action secondary" to="/lobby">
                {SCREEN.join}
              </Link>
            </div>
          </section>
          <aside className="library" aria-label="자료 구성">
            <div className="library-top">
              CURRICULUM LIBRARY
              <span className="dot" />
            </div>
            <div className="total">
              <strong>{GAMES.length}</strong>
              <span>개의 활동 자료</span>
            </div>
            <p className="library-description">
              학년과 영역에 맞춰 살펴보는 체육 콘텐츠
            </p>
            {domains.map((domain, index) => (
              <div className="domain" key={domain.name}>
                <div className="domain-left">
                  <span className="domain-index">0{index + 1}</span>
                  <div>
                    <h2>{domain.name}</h2>
                    <p>{domain.description}</p>
                  </div>
                </div>
                <div className="domain-count">
                  {GAMES.filter((game) => game.domain === domain.name).length}
                  <small>개</small>
                </div>
              </div>
            ))}
            <div className="grade-note">1–2학년군 · 3–4학년군 · 5–6학년군</div>
          </aside>
        </main>
        <footer className="footer">
          <span>움직임으로 배우는 체육 · 땀방울 원정대</span>
          <nav aria-label="도움말">
            <Link to="/admin">{SCREEN.admin} ↗</Link>
            <Link to="/manual">{SCREEN.manual}</Link>
          </nav>
          <p className="ys-credit">© 2026 엽쌤. All rights reserved. · <a href="https://gmlduqzhd123-lab.github.io/YScode/">엽쌤의 다른 앱 보기 →</a></p>
        </footer>
      </div>
      <AccessQrDialog dialogRef={accessQrDialog} />
    </div>
  );
}
