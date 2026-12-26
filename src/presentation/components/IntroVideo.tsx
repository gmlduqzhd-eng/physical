import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './IntroVideo.css';

/** 소개 영상 파일(public/media). 영상 안에 자막이 이미 들어 있다. */
const INTRO_VIDEO = { src: '/media/intro.mp4', poster: '/media/intro-poster.jpg' } as const;

/**
 * 소개 영상 버튼. 처음 화면의 배너와 이용 안내의 '처음 쓰는 선생님' 칸에 있다(label은 단추에 보일 글자).
 * 누르면 큰 창에서 재생하고, 닫으면 멈춘다. 영상은 누르기 전에는 받지 않는다(preload="none").
 */
export function IntroVideo({ label = '소개 영상 보기 (4분)' }: { label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const open = () => {
    // 썸네일은 창을 열 때 붙인다(보기 전에는 보이지 않으니 미리 받지 않는다).
    if (video.current && !video.current.poster) video.current.poster = INTRO_VIDEO.poster;
    dialog.current?.showModal();
    void video.current?.play().catch(() => { /* 자동 재생이 막히면 재생 버튼을 누르면 된다. */ });
  };
  // 창은 본문 밖(body)에 둔다. 본문 안에 두면 '글씨 크게'의 확대가 창에도 걸려 닫기 단추가 화면 밖으로 나간다.
  const inBody = (node: ReactNode) => typeof document === 'undefined' ? node : createPortal(node, document.body);
  return <>
    <button type="button" className="intro-video-link" onClick={open} aria-haspopup="dialog" aria-controls="intro-video-dialog" data-intro-video="link">▶ {label}</button>
    {inBody(<dialog id="intro-video-dialog" ref={dialog} className="intro-video-dialog" aria-label="땀방울 원정대 소개 영상"
      onClose={() => video.current?.pause()}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="intro-video-frame">
        <video ref={video} src={INTRO_VIDEO.src} controls playsInline preload="none" width={1920} height={1080}/>
        <button type="button" className="intro-video-close" aria-label="소개 영상 닫기" onClick={() => dialog.current?.close()}><X aria-hidden="true"/></button>
      </div>
    </dialog>)}
  </>;
}
