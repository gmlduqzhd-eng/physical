import {SCREEN} from './glossary';

/**
 * 화면이 멈췄을 때 '어느 화면에서 어떤 문제가 몇 번'만 세는 번호(err-종류-화면).
 * 주소·방 번호·이름·오류 글은 넣지 않는다. 여기 적힌 낱말과 아는 활동 번호로만 만들고, 모르는 것은 모두 other다.
 */
export const ERROR_KINDS={crash:'화면 멈춤',load:'화면 파일 못 받음',error:'화면 속 오류',promise:'기다리던 일 오류'} as const;
export type ErrorKind=keyof typeof ERROR_KINDS;

/** 번호에 쓰는 화면 이름과 보여 줄 이름, 그 화면의 주소(src/App.tsx와 같다). 새 주소를 만들면 여기에도 적는다. */
export const ERROR_SCREENS:readonly (readonly [id:string,name:string,routes:readonly string[]])[]=[
 ['home',SCREEN.home,['/','/start']],
 ['today',SCREEN.today,['/today','/start-lesson']],
 ['week',SCREEN.week,['/week','/week/term']],
 ['hub',SCREEN.hub,['/hub','/games']],
 ['hub-extras',SCREEN.extras,['/hub/extras','/hub/tools']],
 ['low',SCREEN.low,['/hub/low','/hub/low/board','/hub/low/home']],
 ['courses',SCREEN.courses,['/hub/courses']],
 ['class-screen','수업 화면',['/hub/screen/:gameType']],
 ['solo',SCREEN.solo,['/solo','/solo/more','/solo/kind/:kind','/solo/friends','/solo/today']],
 ['play','놀이 화면',['/play/:gameType','/solo/play/:gameType']],
 ['records',SCREEN.myRecords,['/records']],
 ['lessons',SCREEN.lessons,['/lessons']],
 ['sports',SCREEN.sports,['/sports','/sports/:sportId','/sports/:sportId/deep']],
 ['tools',SCREEN.tools,['/tools']],
 ['class-progress',SCREEN.records,['/class-progress']],
 ['journey',SCREEN.journey,['/journey']],
 ['safety',SCREEN.safety,['/safety','/safety/crowd','/safety/pool']],
 ['checks',SCREEN.checks,['/checks','/sound-check','/display-check','/device-check']],
 ['print',SCREEN.print,['/print','/print/signature-cards']],
 ['together',SCREEN.together,['/together']],
 ['try','놀이 체험',['/try','/try/:kind']],
 ['expeditions',SCREEN.expeditions,['/expeditions']],
 ['fun-remote',SCREEN.funRemote,['/fun-remote']],
 ['teacher',SCREEN.teacher,['/teacher','/teacher/setup','/teacher/google-callback','/teacher/account-confirmed']],
 ['manage','수업·회원 관리',['/teacher/manage','/teacher/members']],
 ['room','모둠 수업 진행',['/teacher/room/:roomId']],
 ['teacher-ai',SCREEN.teacherAi,['/teacher-ai']],
 ['join',SCREEN.join,['/lobby','/join']],
 ['board',SCREEN.board,['/board','/board/:roomId']],
 ['mobile',SCREEN.mobile,['/mobile/:roomId/:groupId']],
 ['remote',SCREEN.remote,['/remote','/remote/:roomId']],
 ['kiosk',SCREEN.kiosk,['/kiosk']],
 ['admin',SCREEN.admin,['/admin']],
 ['info','안내 화면',['/manual','/manual/student','/guide','/about','/demo','/more','/privacy','/lab/angle']],
];
export const OTHER='other';
const NAMES=new Map(ERROR_SCREENS.map(([id,name])=>[id,name]));
const screenName=(id:string)=>NAMES.get(id)??'다른 화면';

/**
 * 서버는 하루에 번호를 500가지까지만 세고, 그 자리를 활동 판 수(활동마다 하나)와 나눠 쓴다.
 * 그래서 문제 번호는 모두 합쳐도 이 수를 넘지 않게 한다(scripts/r174-errors.test.ts가 실제 가짓수를 센다).
 */
export const MAX_ERROR_IDS=164;

const matches=(route:string,path:readonly string[])=>{const parts=route.split('/').filter(Boolean);return parts.length===path.length&&parts.every((part,i)=>part.startsWith(':')||part===path[i]);};
/**
 * 주소가 어느 화면인지. 놀이 화면이면 주소에 적힌 활동 번호도 함께 돌려준다(아직 아는 번호인지는 모른다).
 * 오류 화면이 그려질 때도 쓰므로, 옛 브라우저에 없는 기능(at, hasOwn 등)은 쓰지 않는다.
 */
export function screenOf(pathname:string):{screen:string;activity?:string}{
 const raw=pathname.split('/').filter(Boolean),path=raw.map(part=>part.toLowerCase());
 const screen=ERROR_SCREENS.find(([,,routes])=>routes.some(route=>matches(route,path)))?.[0]??OTHER;
 return screen==='play'?{screen,activity:raw[raw.length-1]}:{screen};
}

/** 같은 진행 화면을 쓰는 놀이는 한 번호로 모은다(화면이 멈추는 까닭은 대개 진행 화면에 있다). 이름은 관리자에게 보인다. */
const FAMILIES:Readonly<Record<string,string>>={'phone-play':'신체 놀이',exp:'원정 놀이',low:SCREEN.low,course:SCREEN.courses,think:'생각 놀이',solo:SCREEN.solo,desk:'책상 놀이',safety:SCREEN.safety};
/** 놀이마다 화면이 다른 대표 게임·원정은 제 번호를 그대로 쓰고, 그 밖의 예전 놀이는 번호 첫 글자를 일곱 자씩 묶는다(set-a = a~g, 예전 방식의 old-글자와 섞이지 않게 앞말이 다르다). */
export function activityKey(id:string):string{
 const family=/^(?:phone-play|exp|low|course|desk|safety|solo|think)(?=-)/.exec(id)?.[0];if(family)return family;
 return /^(?:sig|expedition)-/.test(id)?id:`set-${String.fromCharCode(97+Math.floor((id.charCodeAt(0)-97)/7)*7)}`;
}
/** 활동 번호는 놀이가 멈춘 때(crash)에만 붙인다. isKnown이 모르는 번호는 other다. */
export function errorId(kind:ErrorKind,pathname:string,isKnown:(activity:string)=>boolean):string{
 const {screen,activity}=screenOf(pathname);
 if(screen!=='play'||kind!=='crash')return `err-${kind}-${screen}`;
 return `err-crash-play-${activity&&isKnown(activity)?activityKey(activity):OTHER}`;
}

/** 활동 판 수가 아니라 문제 번호인지. 활동 판 수를 다루는 곳은 이것을 빼고 센다. */
export const isErrorId=(id:string)=>id.startsWith('err-');
export interface StoppedScreen {screen:string;/** 여러 놀이를 묶어 센 번호일 때 그 놀이 이름들 */ among:readonly string[];problem:string}
/** 관리자에게 보일 이름. 모르는 번호(누가 지어 보낸 것 등)는 글자를 그대로 보여 주지 않고 '다른 화면'으로 적는다. */
export function describeErrorId(id:string,games:readonly {type:string;name:string}[]):StoppedScreen{
 const [,kind,rest]=/^err-([a-z]+)-(.+)$/.exec(id)??[];
 const problem=Object.keys(ERROR_KINDS).includes(kind)?ERROR_KINDS[kind as ErrorKind]:'알 수 없는 문제';
 if(!rest?.startsWith('play-'))return {screen:screenName(rest??''),among:[],problem};
 const names=games.filter(game=>activityKey(game.type)===rest.slice(5)).map(game=>game.name);
 return names.length===1?{screen:names[0],among:[],problem}:{screen:names.length?`${FAMILIES[rest.slice(5)]??'놀이'} ${names.length}개 중 하나`:FAMILIES[/^(?:phone-play|exp|low|desk|safety|solo)(?=-)/.exec(rest.slice(5))?.[0]??'']??screenName('play'),among:names,problem};
}

/** 오류 화면에 적는 문제 번호: 화면 이름 · 때 · 무슨 문제. 선생님이 읽어 주거나 사진으로 남기는 줄이다. */
export function problemCode(pathname:string,problem:string,at:Date,gameName?:string):string{
 const time=`${at.getMonth()+1}월 ${at.getDate()}일 ${at.getHours()}:${String(at.getMinutes()).padStart(2,'0')}`;
 return `${gameName||screenName(screenOf(pathname).screen)} · ${time} · ${problem}`;
}
