declare const __STUDIO_BUILT_ON__: string | undefined;
/** 이 화면을 만든 날(한국 날짜). 메인 앱과 따로 배포하므로 오래된 화면인지 눈으로 알 수 있게 보여 준다. 값은 vite.config.ts가 넣는다. */
export const STUDIO_BUILT_ON = typeof __STUDIO_BUILT_ON__ === 'string' ? __STUDIO_BUILT_ON__ : '';
