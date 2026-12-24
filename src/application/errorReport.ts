import {errorId,screenOf,type ErrorKind} from '../domain/errorCounts';
import {isChunkLoadError} from '../components/chunkLoadError';
import {countActivityPlay} from './activityStats';
import {readStorage,writeStorage} from './browserStorage';

/**
 * 화면이 멈추면 '어느 화면에서 어떤 문제가 났는지'만 익명 횟수로 센다(번호 만들기는 domain/errorCounts).
 * 활동 판 수와 같은 곳에 같은 조건으로 보내므로, 개인정보 안내에서 끄면 이것도 멈춘다.
 * 여기서 난 문제는 모두 삼킨다. 세는 일이 수업을 막거나 또 다른 오류를 만들면 안 된다.
 */
export const SENT_KEY='physical_error_sent_v1';
export const LOAD_FAILED_KEY='physical_load_failed_v1';
/** 한 탭에서 보내는 횟수. 새로고침을 되풀이해도 이만큼만 센다. */
export const TAB_LIMIT=5;
const LOAD_RETRY_MS=5*60_000;

/** 이 화면을 연 뒤에 보낸 번호 · 이미 알린 오류 · 오류 화면이 뜬 화면. 새로고침하면 비워진다. */
const sent=new Set<string>(),seen=new WeakSet<object>(),stopped=new Set<string>();
const isObject=(value:unknown):value is object=>typeof value==='object'&&value!==null;

// 활동 이름표는 놀이 화면이 이미 받아 둔 묶음에 있다. 못 받거나 늦으면 활동 번호 없이(other) 센다.
const catalog=()=>import('../domain/homeCatalog');
const isKnownActivity=()=>Promise.race([
 catalog().then(m=>(id:string)=>!!m.homeGame(id)).catch(()=>()=>false),
 new Promise<()=>boolean>(resolve=>{setTimeout(()=>resolve(()=>false),2000);}),
]);
/** 놀이 화면이면 그 놀이 이름. 모르면 빈 값. */
export async function stoppedGameName(pathname:string):Promise<string>{
 try{const {activity}=screenOf(pathname);return activity?(await catalog()).homeGame(activity)?.name??'':'';}catch{return '';}
}

function count(id:string){
 // 인터넷이 끊겼으면 보낼 수 없다. 센 것으로 적어 두지도 않는다.
 if(sent.has(id)||navigator.onLine===false)return;
 const used=Number(readStorage(SENT_KEY,'session'))||0;
 if(used>=TAB_LIMIT)return;
 sent.add(id);writeStorage(SENT_KEY,String(used+1),'session');
 countActivityPlay(id);
}
function report(kind:ErrorKind,pathname:string){
 if(kind==='crash'&&screenOf(pathname).screen==='play')void isKnownActivity().then(isKnown=>count(errorId(kind,pathname,isKnown))).catch(()=>{});
 else count(errorId(kind,pathname,()=>false));
}

/** 화면 파일은 한 번 못 받아도 '다시 열기'나 새로고침이면 대개 열린다. 같은 화면에서 이어서 또 못 받았을 때만 true. */
function failedAgain(screen:string,now=Date.now()):boolean{
 const [last,at]=(readStorage(LOAD_FAILED_KEY,'session')??'').split(' ');
 writeStorage(LOAD_FAILED_KEY,`${screen} ${now}`,'session');
 return last===screen&&now-Number(at)<LOAD_RETRY_MS;
}

/** 오류 화면(ErrorBoundary들)이 뜰 때 부른다. 바깥 오류 화면이나 전체 오류 알림이 같은 오류를 또 알려도 한 번만 센다. */
export function reportStoppedScreen(error:unknown){
 try{
  if(isObject(error)){if(seen.has(error))return;seen.add(error);}
  const {pathname}=window.location,{screen}=screenOf(pathname);
  stopped.add(screen);
  if(!isChunkLoadError(error))report('crash',pathname);
  else if(navigator.onLine!==false&&failedAgain(screen))report('load',pathname);
 }catch{/* 세지 못해도 된다 */}
}

/** 취소·거절·시간 초과: 연결을 끊거나 권한을 거절하거나 소리를 멈추면 브라우저가 내는 것이라 앱 잘못이 아니다. */
const QUIET_NAMES=new Set(['AbortError','NotAllowedError','NotReadableError','NotSupportedError','OverconstrainedError','SecurityError','TimeoutError','NetworkError']);
/** 브라우저마다 다른 '연결 끊김·취소' 문장(이름이 TypeError라서 글로만 알 수 있다)과, 화면이 멀쩡해도 나는 알림. */
const QUIET_TEXT=/^(?:Script error|ResizeObserver loop|Failed to fetch|Load failed|NetworkError|network error|The network connection|The Internet connection|The request timed out|A server with the specified|cancell?ed|Fetch is aborted|The operation was aborted|The play\(\) request|Permission denied|Requested device not found|The object can not be found here)|dynamically imported module|Importing a module script|Unable to preload/i;
/**
 * 우리 앱에서 난 오류인지. 우리 스크립트(/assets/)가 적혀 있어야 하고, 확장 프로그램·다른 사이트·끊긴 연결·
 * 거절된 권한·멈춘 소리처럼 앱 잘못이 아닌 것은 뺀다.
 */
export function isOurError(error:unknown,where:{origin:string;message?:string;filename?:string}):boolean{
 const {name='',message='',stack=''}=error instanceof Error||isObject(error)&&'stack' in error?error as Error:{};
 const trace=`${where.filename??''}\n${stack}`;
 if(QUIET_NAMES.has(name)||QUIET_TEXT.test(message||(where.message??'').replace(/^Uncaught (?:\w+: )?/,'')))return false;
 return trace.includes(`${where.origin}/assets/`)&&!/-extension:\/\//.test(trace);
}
/** 잡히지 않은 오류. 화면은 떠 있을 수 있다. 같은 화면이 이미 멈췄으면 그 뒤에 따라 나는 오류는 세지 않는다. */
export function reportUncaught(kind:'error'|'promise',error:unknown,where:{message?:string;filename?:string}={}){
 try{
  const {pathname,origin}=window.location;
  if(!isOurError(error,{...where,origin}))return;
  // 같은 오류로 오류 화면이 곧 뜰 수 있으니 한 박자 뒤에 센다.
  setTimeout(()=>{try{if(!stopped.has(screenOf(pathname).screen))report(kind,pathname);}catch{/* 세지 못해도 된다 */}},0);
 }catch{/* 세지 못해도 된다 */}
}
