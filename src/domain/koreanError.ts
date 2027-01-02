/**
 * 화면에 보일 오류 문장. 브라우저나 서버가 만든 영어 오류(예: Failed to fetch)는 그대로 보이지 않고 fallback을 쓴다.
 * 우리가 쓴 오류는 모두 한국어라 한글이 있는지로 가른다.
 */
export const koreanError=(cause:unknown,fallback:string):string=>cause instanceof Error&&/[가-힣]/.test(cause.message)?cause.message:fallback;
