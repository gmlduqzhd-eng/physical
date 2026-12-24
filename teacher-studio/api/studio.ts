// Vercel이 이 저장소를 'Root Directory = teacher-studio'로 바로 만들 때 쓰는 함수 입구. 하는 일은 server/studioHandler.ts에만 있다.
// 메인 앱 배포는 저장소 맨 위의 api/만 보므로 이 파일을 쓰지 않는다.
export { default, maxDuration } from '../../server/studioHandler.js';
