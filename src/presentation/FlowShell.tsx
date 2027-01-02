import { useContext, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, CircleHelp, Home } from 'lucide-react';
import './SimpleFlow.css';
import { HeaderToolbar } from './components/HeaderToolbar';
import { BackLabel } from './components/BackLabel';
import {ForestBrand} from './components/ForestIdentity';
import {SCREEN,screenNameFor} from '../domain/glossary';
import {FlowSubnavContext} from './flowSubnav';
export function FlowShell({ children, back = '/', backLabel: givenBackLabel, className = '', studentMode, more, moreLinks }: { children: ReactNode; back?: string; backLabel?: string; utilities?: boolean; className?: string; studentMode?: boolean; /** false면 머리글의 '더보기'를 두지 않는다(HeaderToolbar). */ more?: false; /** false면 '더보기'에 다른 화면 목록을 넣지 않는다(수업을 진행하는 동안). */ moreLinks?: boolean }) {
  // 뒤로 가기 이름은 따로 적지 않으면 용어 사전의 화면 이름을 쓴다(같은 화면은 늘 같은 이름).
  // 뒤로 가기가 이미 이용 안내로 가면 물음표 단추는 두지 않는다(같은 이름 단추가 두 개 생긴다).
  const subnav = useContext(FlowSubnavContext);
  // 혼자 하기·내 기록에서 누르는 '이용 안내'는 학생용이다.
  const { pathname } = useLocation(), guide = /^\/(solo|records)(\/|$)/.test(pathname) ? '/manual/student' : '/manual';
  const backLabel = givenBackLabel ?? (back === '/' ? '처음으로' : screenNameFor(back) ?? '처음으로');
  return <main className={`flow activity-tools-scope ${className}`}><div className="flow-wrap"><header><Link className="activity-brand" to="/" style={{textDecoration:'none'}}><ForestBrand/></Link><HeaderToolbar studentMode={studentMode} more={more} moreLinks={moreLinks}><Link className="icon-toolbar-action" to={back} title={backLabel}>{back === '/' ? <Home aria-hidden="true"/> : <ArrowLeft aria-hidden="true"/>}<BackLabel name={backLabel}/></Link>{!studentMode && back !== '/manual' && pathname !== '/manual/student' && <Link className="icon-toolbar-action" to={guide} title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link>}</HeaderToolbar></header>{subnav}{children}<footer>{studentMode&&pathname!=='/manual/student'&&<><Link to="/manual/student">{SCREEN.studentManual}</Link> · </>}<Link to="/privacy">{SCREEN.privacy}</Link></footer></div></main>;
}
