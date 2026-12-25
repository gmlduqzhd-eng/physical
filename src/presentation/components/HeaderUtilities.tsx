/* eslint-disable react-refresh/only-export-components -- 수업 준비실 묶음이 링크 주소를 한 번 알려 주는 설정 함수를 함께 둔다. */
import { Download, Ellipsis, Share2, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FxButton, ReadAllButton, TextScaleButton, ThemeButton, TvModeButton, VoiceGuideButton } from './DisplayButtons';
import { useDisplayPrefs } from '../../application/displayPrefs';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { HeaderPopover } from './HeaderPopover';
import { BackgroundMusicButton } from './BackgroundMusicButton';
import { useBackgroundMusic } from '../../application/BackgroundMusicContext';
import { ShareLinkInput, useLinkShare } from './LinkShareButton';
import { useAppInstall } from './AppInstallButton';
import { TeacherStatusChip } from './TeacherStatusChip';
import { showsMoreLinks } from '../../application/audience';
import { MORE_LINKS, isMoreAnchor } from '../../domain/moreLinks';
import './HeaderUtilities.css';

/**
 * 화면 확인·소리 확인과 '더보기'의 화면들은 학생 앱에만 있다. 수업 준비실처럼 그 화면이 없는 묶음은 시작할 때
 * 학생 앱 주소를 알려 주고, 그러면 머리글의 링크가 그 주소로 바로 간다(누르면 주소만 바뀌고 화면은 그대로인 일이 없게).
 */
let checkLinkBase: string | null = null;
export function setHeaderCheckLinkBase(origin: string | null) { checkLinkBase = origin ? origin.replace(/\/+$/, '') : null; }
function AppLink({ to, current = false, onGo, children }: { to: string; current?: boolean; onGo: () => void; children: string }) {
  const here = current ? 'page' : undefined;
  // 수업 준비실에서 지금 화면을 누르면 창만 닫는다(학생 앱의 입구로 나가 쓰던 것을 잃지 않게).
  return checkLinkBase ? <a href={checkLinkBase + to} aria-current={here} onClick={event => { if (current) event.preventDefault(); onGo(); }}>{children}</a> : <Link to={to} aria-current={here} onClick={onGo}>{children}</Link>;
}

/**
 * 머리말의 '화면·소리' 설정 하나: 글씨 크기, 교실 TV 모드, 밝기, 음성 안내, 효과음, 배경음악.
 * 이 기기에만 저장한다.
 */
export function HeaderSettings() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const music = useBackgroundMusic();
  const display = useDisplayPrefs();
  const displayOn = display.tvMode || display.textScale !== 'normal';
  // 켜 두었는데 브라우저가 음악을 막았으면(새로고침 직후 등) 누르는 순간 다시 내고, 설정도 함께 연다.
  const toggle = () => { if (music.blocked) music.resume(); setOpen(!open); };
  const label = music.blocked ? '화면·소리 설정 (음악 다시 켜기)' : '화면·소리 설정 (글씨 크기 · TV 모드 · 밝기 · 음성 · 효과음 · 음악)';
  return <div className="home-tools">
    <button ref={trigger} type="button" className="icon-toolbar-action settings-trigger" title={label} aria-label={label} data-display={displayOn ? 'on' : 'off'} data-music={music.blocked ? 'blocked' : music.enabled ? 'on' : 'off'} aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}><SlidersHorizontal aria-hidden="true"/><span>화면·소리</span></button>
    <HeaderPopover open={open} onClose={() => setOpen(false)} anchor={trigger} id={id} label="화면·소리 설정" className="header-settings-popover">
      <div className="header-settings-panel">
        <section aria-labelledby={`${id}-screen`}><h3 id={`${id}-screen`}>화면</h3><p>교실 뒤에서도 잘 보이게 맞춰요.</p><TextScaleButton/><TvModeButton/><ThemeButton/><AppLink to="/display-check" onGo={() => setOpen(false)}>뒤에서 보여요? 확인하기 →</AppLink></section>
        <section aria-labelledby={`${id}-sound`}><h3 id={`${id}-sound`}>소리</h3><VoiceGuideButton/><ReadAllButton/><FxButton/><BackgroundMusicButton/><AppLink to="/sound-check" onGo={() => setOpen(false)}>소리 미리 들어 보기 →</AppLink></section>
      </div>
    </HeaderPopover>
  </div>;
}

export interface HeaderMoreItem { icon: ReactNode; label: string; onSelect: () => void }
/**
 * '⋯ 더보기': 자주 쓰지 않는 화면 이름(moreLinks.ts), 링크 공유, 앱 설치. item은 그 화면에만 있는 항목 하나.
 * 화면 이름은 학생 화면과 경기 중 화면에는 넣지 않는다(showsMoreLinks).
 */
export function HeaderMoreMenu({ item, otherScreens = true }: { item?: HeaderMoreItem; otherScreens?: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const share = useLinkShare();
  const app = useAppInstall();
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const links = otherScreens && showsMoreLinks(pathname, search);
  const here = checkLinkBase ? '/teacher-ai' : pathname.replace(/\/+$/, '');
  // 활동 찾기의 예전 자리표(#library-title 등)로 들어오면 그 칸들이 옮겨 온 이 목록을 연다. 그 밖에는 저절로 열지 않는다.
  const fromAnchor = /^\/(hub|games)\/?$/.test(pathname) && isMoreAnchor(hash);
  useEffect(() => { if (fromAnchor) setOpen(true); }, [fromAnchor]);
  const close = () => {
    setOpen(false); share.reset();
    // 닫은 뒤 다른 화면에서 되돌아왔을 때 또 열리지 않게 자리표를 지운다.
    if (fromAnchor) navigate({ pathname, search }, { replace: true, state });
  };
  // 창을 닫은 뒤 초점이 '더보기' 단추로 돌아오게 먼저 옮겨 둔다.
  const closeToTrigger = () => { close(); trigger.current?.focus(); };
  const name = `더보기 (${item ? `${item.label} · ` : ''}${links ? '다른 화면 · ' : ''}링크 공유 · 앱 설치)`;
  return <div className="home-tools">
    <button ref={trigger} type="button" className="icon-toolbar-action more-trigger" title={name} aria-label={name} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => open ? close() : setOpen(true)}><Ellipsis aria-hidden="true"/><span>더보기</span></button>
    <HeaderPopover open={open} onClose={close} anchor={trigger} id={id} label="더보기" className="header-more-popover">
      <div className="header-more-panel">
        {item && <button type="button" className="header-more-item" onClick={() => { closeToTrigger(); item.onSelect(); }}>{item.icon}{item.label}</button>}
        {links && <nav aria-label="다른 화면"><ul className="header-more-links">{MORE_LINKS.map(link => <li key={link.to}><AppLink to={link.to} current={link.to === here} onGo={closeToTrigger}>{link.label}</AppLink></li>)}</ul></nav>}
        {/* 공유하는 동안에도 단추를 잠그지 않는다(잠그면 초점이 화면 밖으로 빠진다). 대신 두 번 눌러도 한 번만 보낸다. */}
        <button type="button" onClick={() => { if (!share.sharing) void share.shareLink(); }} aria-disabled={share.sharing || undefined}><Share2 aria-hidden="true"/>{share.sharing ? '공유 중' : '링크 공유'}</button>
        {share.shareStatus && <div className="header-share-feedback" role="status"><p>{share.shareStatus}</p>{share.manualCopy && <ShareLinkInput/>}</div>}
        <button type="button" onClick={() => { close(); void app.install(); }} disabled={app.busy || app.installed}><Download aria-hidden="true"/>{app.label}</button>
      </div>
    </HeaderPopover>
    {app.guide}
  </div>;
}

export function HeaderUtilities() {
  return <div className="header-utilities header-tools">
    <HeaderSettings/>
    <TeacherStatusChip/>
  </div>;
}
