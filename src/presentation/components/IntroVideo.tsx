import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './IntroVideo.css';

/**
 * 소개 영상 파일(public/media). 영상 안에 자막이 이미 들어 있다.
 * 배포에는 가로 1280으로 줄인 intro-720.mp4(약 2MB)를 쓴다. 가로 1920 원본 intro.mp4는 저장소에만 두고 배포에서 뺀다(.vercelignore).
 */
const INTRO_VIDEO = { src: '/media/intro-720.mp4', poster: '/media/intro-poster.jpg' } as const;
/**
 * 이 값 하나로 처음 화면의 배너와 이용 안내 두 곳의 단추가 함께 켜지고 꺼진다(round 180에 내렸다가 round 189에 다시 켰다).
 * 영상은 round 191의 화면으로 찍었다(1분 안쪽, 자막과 음악만). 다시 만들 때는 video/README.md를 따르고, 길이가 달라지면 단추 글의 '1분'도 고친다.
 * 배너에 단추 한 줄이 생겨, TV 모드에 '더 크게'까지 켠 낮은 화면에서는 그만큼 입구가 밀린다. mobile-layout-smoke로 입구가 첫 화면에 들어오는지 본다.
 */
const INTRO_VIDEO_READY: boolean = true;

/** 소개 영상 단추의 자리. 처음 화면의 배너와 이용 안내의 '처음 쓰는 선생님' 칸에 있다. */
export function IntroVideo({ label }: { label?: string }) {
  return INTRO_VIDEO_READY ? <IntroVideoButton label={label}/> : null;
}

/**
 * 소개 영상 버튼(label은 단추에 보일 글자).
 * 누르면 큰 창에서 재생하고, 닫으면 멈춘다. 영상은 누르기 전에는 받지 않는다(preload="none").
 */
export function IntroVideoButton({ label = '소개 영상 보기 (1분)' }: { label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const open = () => {
    // 썸네일은 창을 열 때 붙인다(보기 전에는 보이지 않으니 미리 받지 않는다).
    if (video.current && !video.current.poster) video.current.poster = INTRO_VIDEO.poster;
    dialog.current?.showModal();
    void video.current?.play().catch(() => { /* 자동 재생이 막히면 재생 버튼을 누르면 된다. */ });
  };
  // 브라우저의 close 신호는 조금 늦게 온다(느린 기기에서는 창이 닫힌 뒤에도 소리가 이어진다). 먼저 멈추고 닫는다. Esc로 닫을 때는 onClose가 멈춘다.
  const close = () => { video.current?.pause(); dialog.current?.close(); };
  // 창은 본문 밖(body)에 둔다. 본문 안에 두면 '글씨 크게'의 확대가 창에도 걸려 닫기 단추가 화면 밖으로 나간다.
  const inBody = (node: ReactNode) => typeof document === 'undefined' ? node : createPortal(node, document.body);
  return <>
    <button type="button" className="intro-video-link" onClick={open} aria-haspopup="dialog" aria-controls="intro-video-dialog" data-intro-video="link">▶ {label}</button>
    {inBody(<dialog id="intro-video-dialog" ref={dialog} className="intro-video-dialog" aria-label="땀방울 원정대 소개 영상"
      onClose={() => video.current?.pause()}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="intro-video-frame">
        <video ref={video} src={INTRO_VIDEO.src} controls playsInline preload="none" width={1920} height={1080}/>
        <button type="button" className="intro-video-close" aria-label="소개 영상 닫기" onClick={close}><X aria-hidden="true"/></button>
      </div>
    </dialog>)}
  </>;
}
