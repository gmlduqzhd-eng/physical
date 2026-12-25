import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { HeaderMoreMenu, HeaderUtilities, type HeaderMoreItem } from './HeaderUtilities';
import { closeHeaderPopovers } from './HeaderPopover';
import { isStudentRoute } from '../../application/audience';
import './HeaderToolbar.css';

/**
 * 머리말 도구 줄: '화면·소리' 설정 → (선생님 로그인 표시) → 화면마다 다른 단추(뒤로 가기·이용 안내 등) → '⋯ 더보기'(다른 화면 이름·링크 공유·앱 설치).
 * studentMode: 학생 화면(입장·모둠 폰·수업방 놀이)에서는 페이지 단추만 둔다(1학년이 엉뚱한 곳을 누르지 않게).
 * 따로 적지 않으면 주소로 판단한다(isStudentRoute). 적으면 그 값이 이긴다.
 * more: 그 화면에만 있는 '더보기' 항목 하나(처음 화면의 '앱 주소 QR'). false면 '더보기'를 두지 않는다(활동 화면은 제 '더보기'가 있어 이름이 겹친다).
 * moreLinks: false면 '더보기'에 다른 화면 목록을 넣지 않는다(수업을 진행하는 동안 잘못 눌러 나가지 않게).
 */
export function HeaderToolbar({ children, className = '', label = '이용 설정', studentMode, more, moreLinks }: {
  children: ReactNode; className?: string; label?: string; studentMode?: boolean; more?: HeaderMoreItem | false; moreLinks?: boolean;
}) {
  const { pathname, search } = useLocation();
  if (studentMode ?? isStudentRoute(pathname, search)) return <nav className={`header-icon-scope icon-toolbar icon-toolbar-student ${className}`} aria-label={label}>{children}</nav>;
  return <nav className={`header-icon-scope icon-toolbar ${className}`} aria-label={label} onClickCapture={event => {
    if ((event.target as Element).closest('.music-trigger,.share-trigger,.app-install-trigger,.icon-toolbar-action')) closeHeaderPopovers(event.target);
  }}>
    <HeaderUtilities/>
    {children}
    {/* 더보기는 화면마다 다른 단추 뒤, 줄의 맨 끝에 둔다. */}
    {more !== false && <HeaderMoreMenu item={more} otherScreens={moreLinks}/>}
  </nav>;
}
