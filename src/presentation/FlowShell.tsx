import { useContext, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CircleHelp, Home } from 'lucide-react';
import './SimpleFlow.css';
import { HeaderToolbar } from './components/HeaderToolbar';
import { BackLabel } from './components/BackLabel';
import {ForestBrand} from './components/ForestIdentity';
import {screenNameFor} from '../domain/glossary';
import {FlowSubnavContext} from './flowSubnav';
export function FlowShell({ children, back = '/', backLabel: givenBackLabel, className = '', studentMode, more, moreLinks }: { children: ReactNode; back?: string; backLabel?: string; utilities?: boolean; className?: string; studentMode?: boolean; /** false면 머리글의 '더보기'를 두지 않는다(HeaderToolbar). */ more?: false; /** false면 '더보기'에 다른 화면 목록을 넣지 않는다(수업을 진행하는 동안). */ moreLinks?: boolean }) {
  // 뒤로 가기 이름은 따로 적지 않으면 용어 사전의 화면 이름을 쓴다(같은 화면은 늘 같은 이름).
  // 뒤로 가기가 이미 이용 안내로 가면 물음표 단추는 두지 않는다(같은 이름 단추가 두 개 생긴다).
  const subnav = useContext(FlowSubnavContext);
  const backLabel = givenBackLabel ?? (back === '/' ? '처음으로' : screenNameFor(back) ?? '처음으로');
  return <main className={`flow activity-tools-scope ${className}`}><div className="flow-wrap"><header><Link className="activity-brand" to="/" style={{textDecoration:'none'}}><ForestBrand/></Link><HeaderToolbar studentMode={studentMode} more={more} moreLinks={moreLinks}><Link className="icon-toolbar-action" to={back} title={backLabel}>{back === '/' ? <Home aria-hidden="true"/> : <ArrowLeft aria-hidden="true"/>}<BackLabel name={backLabel}/></Link>{!studentMode && back !== '/manual' && <Link className="icon-toolbar-action" to="/manual" title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link>}</HeaderToolbar></header>{subnav}{children}<footer><Link to="/demo">예시로 사용법 둘러보기</Link> · <Link to="/privacy">개인정보·공용 기기 관리</Link></footer></div></main>;
}
