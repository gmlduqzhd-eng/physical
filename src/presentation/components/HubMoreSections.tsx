import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ENCYCLOPEDIA } from '../../domain/encyclopedia';
import { SCREEN } from '../../domain/glossary';
import { homeWeeklyTheme } from '../../domain/homeCatalog';
import { FeaturedExperiences } from './FeaturedExperiences';
import '../EntryCards.css';

/** 위의 활동 목록만 바뀌는 칸을 누르면 그 목록으로 데려간다(같은 화면이라 저절로 올라가지 않아, 누른 표가 나지 않는다). */
const toList = () => requestAnimationFrame(() => requestAnimationFrame(() => {
  const title = document.getElementById('hub-list-title');
  title?.scrollIntoView({ block: 'center' });
  title?.focus({ preventScroll: true });
}));

/**
 * 더 찾기: 예전에 처음 화면의 '더 보기'에 있던 입구(수업 도구·체육수업 대백과·혼자 하기·원리 체험)를
 * 활동 찾기 아래에 모은다. 처음 화면에는 질문 하나와 그 답만 남긴다.
 * 예전 주소의 자리표(#library-title, #encyclopedia-title, #featured-play-title)는 여기로 내려온다.
 */
export function HubMoreSections() {
  // 휴대폰에서는 제목 줄만 보이게 접어 둔다(활동 목록이 먼저). 자리표(#…)로 들어오면 펼친다. 넓은 화면은 늘 펼쳐 있다(CSS).
  const [open, setOpen] = useState(() => typeof window !== 'undefined' && window.location.hash.length > 1);
  useEffect(() => {
    const reveal = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      const target = id ? document.getElementById(id) : null;
      // 활동 목록이 다 그려진 뒤 내려가야 자리가 맞는다.
      if (target?.closest('[data-hub-more]')) setOpen(true);
      if (target?.closest('[data-hub-more]')) requestAnimationFrame(() => requestAnimationFrame(() => target.scrollIntoView({ block: 'start' })));
    };
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, []);
  const [weekly] = useState(() => homeWeeklyTheme(new Date()));
  return <section className="hub-more entry-scope" aria-labelledby="library-title" data-hub-more data-open={open ? 'yes' : 'no'}>
    <h2 id="library-title">더 찾기</h2>
    <button type="button" className="hub-more-toggle" aria-expanded={open} onClick={() => setOpen(!open)} data-hub-more-toggle>{open ? '접기' : '저학년 놀이터 · 이번 주 테마 · 체육수업 대백과 펼치기'}</button>
    <div><h3 id="hub-tools-title">도구와 다른 방법</h3>
      <nav className="hub-more-grid" aria-labelledby="hub-tools-title">
        <Link to="/tools" data-hub-more-link="tools"><span aria-hidden="true">🧰</span><strong>{SCREEN.tools}</strong><small>타이머 · 모둠 나누기 · 번호 뽑기 · 대진표</small></Link>
        <Link to={`/hub?theme=${weekly.theme.id}&view=all`} onClick={toList} data-hub-more-link="theme"><span aria-hidden="true">{weekly.theme.emoji}</span><strong>이번 주 테마 · {weekly.theme.label}</strong><small>어울리는 활동 {weekly.total}개를 모아 봐요</small></Link>
        <Link to="/hub/low" data-hub-more-link="low"><span aria-hidden="true">🐣</span><strong>저학년 놀이터</strong><small>1~2학년이 그림만 보고 따라 해요</small></Link>
        <Link to="/hub?collection=phone" onClick={toList} data-hub-more-link="phone"><span aria-hidden="true">🙌</span><strong>준비물 없는 놀이</strong><small>TV에 띄워 반 전체가 함께</small></Link>
        <Link to="/expeditions" data-hub-more-link="expeditions"><span aria-hidden="true">🧭</span><strong>대표 원정</strong><small>비밀지도 · 바디루프 · 학급 보스</small></Link>
        <Link to="/solo" data-hub-more-link="solo"><span aria-hidden="true">🙂</span><strong>혼자 해보기</strong><small>수업 비밀번호 없이 바로 체험해요</small></Link>
        <Link to="/together" data-hub-more-link="together"><span aria-hidden="true">🖥️</span><strong>공용 화면 한 대로 시작</strong><small>로그인 없이 함께 보는 화면 수업</small></Link>
        <Link to="/hub/extras" data-hub-more-link="extras"><span aria-hidden="true">⭐</span><strong>기록 · 즐겨찾기</strong><small>내 기록과 즐겨찾기한 활동</small></Link>
      </nav>
    </div>
    <div><h3 id="encyclopedia-title">체육수업 대백과</h3>
      <nav className="hub-more-grid" aria-labelledby="encyclopedia-title">{ENCYCLOPEDIA.map(entry => <Link key={entry.id} to={entry.to} data-encyclopedia={entry.id}><span aria-hidden="true">{entry.icon}</span><strong>{entry.title}</strong><small>{entry.summary}</small></Link>)}</nav>
    </div>
    <FeaturedExperiences />
  </section>;
}
