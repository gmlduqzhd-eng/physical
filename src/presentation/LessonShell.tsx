import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CircleHelp, Home } from 'lucide-react';
import {ForestBrand} from './components/ForestIdentity';
import {SCREEN,screenNameFor} from '../domain/glossary';
import { HeaderToolbar } from './components/HeaderToolbar';
import { BackLabel } from './components/BackLabel';
import './SimpleFlow.css';
import './LessonShell.css';

export function LessonShell({ children, audience, className = '', back = '/', backLabel: givenBackLabel }: { children: ReactNode; audience: 'teacher' | 'student'; className?: string; back?: string; backLabel?: string }) {
  // 뒤로 가기 이름은 따로 적지 않으면 용어 사전의 화면 이름을 쓴다(같은 화면은 늘 같은 이름).
  const backLabel = givenBackLabel ?? (back === '/' ? '처음으로' : screenNameFor(back) ?? '처음으로');
  return <main className={`flow lesson-shell lesson-${audience} ${className}`}><div className="lesson-wrap">
    <header className="lesson-header"><Link className="lesson-brand" to="/" aria-label="땀방울 원정대 홈"><ForestBrand subtitle={audience === 'teacher' ? SCREEN.teacher : '학생 수업 참여'}/></Link><HeaderToolbar studentMode={audience === 'student'}><Link className="icon-toolbar-action" to={back} title={backLabel}>{back === '/' ? <Home aria-hidden="true"/> : <ArrowLeft aria-hidden="true"/>}<BackLabel name={backLabel}/></Link>{audience !== 'student' && <Link className="icon-toolbar-action" to="/manual" title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link>}</HeaderToolbar></header>
    {children}
    <footer className="lesson-footer">{audience === 'student' && <Link to="/manual/student">처음이라면? {SCREEN.studentManual}</Link>}<Link to="/privacy">{SCREEN.privacy}</Link></footer>
  </div></main>;
}
