import {matchPath} from 'react-router-dom';

/**
 * 주소마다 화면을 켜 둘지 정한 표. App.tsx의 주소와 하나씩 짝이 맞아야 한다(새 주소를 빠뜨리면 scripts/r173-awake.test.ts가 실패한다).
 * on: 손대지 않고 켜 두는 수업 화면. 열려 있는 동안 켜 둔다.
 * lesson: 진행 중인 '오늘 수업'이 있을 때만 켜 둔다.
 * screen: 그 화면이 useWakeLock을 직접 불러, 필요한 때만 켜 둔다.
 * off: 고르고 읽고 적는 화면. 휴대폰이 평소처럼 꺼지게 둔다(배터리).
 */
export type AwakeRule='on'|'lesson'|'screen'|'off';
export const AWAKE_ROUTES:Readonly<Record<string,AwakeRule>>={
 // 시계·점수판·신호를 띄워 두고 몸을 움직이는 화면.
 '/hub/screen/:gameType':'on',      // 규칙·시간·점수(3~15분)
 '/sports/:sportId':'on',           // 종목 수업의 경기 시계와 점수
 '/together':'on',                  // TV 한 대로 함께 움직이기
 '/safety/crowd':'on',              // 안전 수업 한 차시: 화면을 보며 몸으로 익힌다
 // 수업방에 이어진 화면. 몇 분씩 손대지 않아도 시계·점수·도움 요청이 보여야 한다.
 '/board/:roomId':'on',             // TV 점수판
 '/teacher/room/:roomId':'on',      // 수업방 진행(남은 시간·도움 요청)
 '/remote':'on',                    // 선생님 리모컨(들어오면 바로 수업방이 골라진다)
 '/remote/:roomId':'on',
 '/kiosk':'on',                     // 체육관에 세워 두는 공용 패드
 '/today':'lesson',                 // 단계 시계·돌아보기 질문. 계획을 고를 때와 마친 뒤에는 켜 두지 않는다
 // 필요한 때를 그 화면이 가장 잘 안다.
 '/play/:gameType':'screen',        // 놀이 화면
 '/solo/play/:gameType':'screen',
 '/mobile/:roomId/:groupId':'screen', // 모둠 휴대폰
 '/tools':'screen',                 // 도구를 연 동안만(도구 고르는 목록에서는 끈다)
 '/solo/today':'screen',            // 학생 휴대폰이라 동작을 세는 동안만
 '/safety/pool':'screen',           // 'TV로 함께 확인'에서만(안내 적기·인쇄에서는 끈다)
 '/fun-remote':'screen',            // 방 코드로 이어져 있는 동안만
 '/hub/extras':'screen',            // 수업 재생기·쿨다운 같은 활동 창을 연 동안만
 '/admin':'screen',                 // 수업방 하나를 열어 진행하는 동안만
 // 처음 화면·안내·읽을거리.
 '/':'off','/start':'off','/start-lesson':'off','/about':'off','/guide':'off','/manual':'off','/privacy':'off','/more':'off',
 '/demo':'off',                     // 눌러서 넘기는 둘러보기
 '/sports/:sportId/deep':'off',     // 용어·기술 읽기와 퀴즈
 '/checks':'off',
 // 활동 찾기 목록.
 '/hub':'off','/games':'off','/solo':'off','/solo/more':'off','/solo/kind/:kind':'off','/solo/friends':'off','/hub/low':'off','/hub/courses':'off','/expeditions':'off','/lessons':'off','/sports':'off','/safety':'off',
 '/try':'off','/try/:kind':'off',   // 30초 체험: 계속 누르며 하므로 저절로 꺼질 틈이 없다
 '/lab/angle':'off',                // 각도 실험도 던질 때마다 누른다
 // 계획·기록·인쇄.
 '/week':'off','/week/term':'off','/class-progress':'off','/records':'off','/journey':'off','/hub/low/board':'off','/hub/low/home':'off','/print':'off','/print/signature-cards':'off',
 // 들어가기·로그인·관리: 적고 누르는 화면이라 잠깐 머문다.
 '/lobby':'off','/join':'off','/board':'off','/teacher':'off','/teacher/setup':'off','/teacher/manage':'off','/teacher/members':'off','/teacher-ai':'off','/teacher/google-callback':'off',
 // 다른 주소로 이어 주기만 하는 옛 주소와 없는 주소.
 '/sound-check':'off','/display-check':'off','/device-check':'off','/hub/tools':'off','/teacher/account-confirmed':'off','*':'off',
};
const PATHS=Object.keys(AWAKE_ROUTES).filter(path=>path!=='*');
/** 지금 주소의 규칙. 모르는 주소는 끈다. */
export const awakeRule=(pathname:string):AwakeRule=>AWAKE_ROUTES[PATHS.find(path=>matchPath(path,pathname))??'*'];
