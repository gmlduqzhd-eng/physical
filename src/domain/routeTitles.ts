import {CLASS_TOOLS} from './classTools';
import {SCREEN} from './glossary';

/** 주소마다 브라우저 탭·기록에 보일 이름. 놀이 화면(/play/…)은 놀이 이름을 따로 받아 넣는다. */
export const SITE_NAME='땀방울 원정대';
const TITLES:readonly (readonly [RegExp,string])[]=[
 [/^\/(start)?$/,'초등 체육 수업'],
 [/^\/hub\/(tools|extras)/,SCREEN.extras],
 [/^\/hub\/screen\//,'수업 화면'],
 [/^\/hub\/low\/home/,'집에서 한 가지 카드'],
 [/^\/hub\/low\/board/,'우리 반 도장판'],
 [/^\/hub\/low/,SCREEN.low],
 [/^\/hub\/courses/,SCREEN.courses],
 [/^\/checks/,SCREEN.checks],
 [/^\/(hub|games)/,SCREEN.hub],
 [/^\/solo$/,SCREEN.solo],
 [/^\/solo\/more/,SCREEN.soloMore],
 [/^\/solo\/kind/,'혼자 하는 놀이 종류'],
 [/^\/solo\/friends/,SCREEN.soloFriends],
 [/^\/solo\/today/,'오늘의 5분 코스'],
 [/^\/today/,SCREEN.today],
 [/^\/week\/term/,SCREEN.term],
 [/^\/week/,SCREEN.week],
 [/^\/tools/,SCREEN.tools],
 [/^\/sports/,SCREEN.sports],
 [/^\/class-progress/,SCREEN.records],
 [/^\/sound-check/,'소리 미리듣기'],
 [/^\/display-check/,'뒤에서 보여요? 화면 확인'],
 [/^\/manual\/student/,SCREEN.studentManual],
 [/^\/manual/,SCREEN.manual],
 [/^\/print\/signature-cards/,'대표 게임 규칙 카드 인쇄'],
 [/^\/print/,SCREEN.print],
 [/^\/fun-remote/,SCREEN.funRemote],
 [/^\/(lobby|join)/,SCREEN.join],
 [/^\/teacher-ai/,SCREEN.teacherAi],
 [/^\/teacher/,SCREEN.teacher],
 [/^\/safety\/pool/,'수영장 가기 전'],
 [/^\/safety/,SCREEN.safety],
 [/^\/expeditions/,SCREEN.expeditions],
 [/^\/lessons/,SCREEN.lessons],
 [/^\/records/,SCREEN.myRecords],
 [/^\/privacy/,SCREEN.privacy],
 [/^\/try/,'놀이 체험'],
 [/^\/together/,SCREEN.together],
 [/^\/journey/,SCREEN.journey],
 [/^\/more/,SCREEN.more],
 [/^\/lab\/angle/,SCREEN.angle],
 [/^\/device-check/,'기기 확인'],
 [/^\/board/,SCREEN.board],
 [/^\/remote/,SCREEN.remote],
 [/^\/mobile/,SCREEN.mobile],
 [/^\/kiosk/,SCREEN.kiosk],
 [/^\/admin/,SCREEN.admin],
];
/** 종목 화면(/sports/축구 아이디)이면 그 아이디. 깊이 보기(/deep)도 같은 종목이다. */
export const sportIdOf=(pathname:string)=>pathname.match(/^\/sports\/([^/]+)/)?.[1]??null;
export const playIdOf=(pathname:string)=>pathname.match(/^\/(?:solo\/)?play\/([^/]+)/)?.[1]??null;
/** gameName: 놀이 화면이면 그 놀이 이름, 종목 화면이면 그 종목 이름. 목록에 없는 놀이 주소면 null을 넘겨 '찾을 수 없는 놀이'로 보인다(undefined면 아직 모름). */
/** search: 주소의 ?뒤(예: '?tool=race'). 수업 도구는 고른 도구 이름을 앞에 붙인다(레이스 시계 · 수업 도구). */
export function routeTitle(pathname:string,gameName?:string|null,search=''){
 const tool=/^\/tools\/?$/.test(pathname)?CLASS_TOOLS.find(t=>t.id===new URLSearchParams(search).get('tool'))?.label:undefined;
 const page=playIdOf(pathname)?(gameName||(gameName===null?'찾을 수 없는 놀이':'놀이')):sportIdOf(pathname)&&gameName?`${gameName} · ${SCREEN.sports}`:tool?`${tool} · ${SCREEN.tools}`:TITLES.find(([pattern])=>pattern.test(pathname))?.[1]??'';
 return page?`${page} · ${SITE_NAME}`:SITE_NAME;
}
