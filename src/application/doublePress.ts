/**
 * 화면이 바뀌는 사이에 같은 자리를 두 번 누른 둘째 누름을 버린다.
 * 큰 단추를 두 번 누르는 습관이 있으면, 첫 누름으로 화면이 바뀐 뒤 둘째 누름이 그 자리에 새로 온 단추를 누른다
 * (처음 화면의 '수업 시작'을 두 번 눌렀는데 '새 수업 시작'까지 눌려 하던 수업이 사라지는 일).
 * 다른 자리를 누른 것, 화면이 그대로일 때 이어 누른 것, 키보드로 누른 것은 버리지 않는다.
 */
export const DOUBLE_PRESS_MS=500;
/** 손가락으로 두 번 누르면 조금 어긋난다. 이보다 멀면 다른 것을 누른 것이다(px). */
const SAME_SPOT_PX=40;
type Press=Pick<MouseEvent,'detail'|'clientX'|'clientY'>;
let last:{at:number;x:number;y:number}|null=null,changedAt=-Infinity;

/** 주소가 바뀌었거나, 같은 주소에서 화면이 통째로 바뀌었다고 알린다. */
export const screenChanged=(now=performance.now())=>{changedAt=now;};
/** 이 누름이 화면이 바뀌기 전에 시작한 두 번 누르기의 둘째인지. 버린 누름은 세지 않아, 첫 누름에서 0.5초가 지나면 다시 눌린다. */
export function isStrayPress(e:Press,now=performance.now()):boolean{
 // detail이 0이면 키보드나 화면 낭독기로 누른 것이다(자리가 없다).
 if(e.detail===0)return false;
 if(last&&now-last.at<DOUBLE_PRESS_MS&&changedAt>=last.at&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<SAME_SPOT_PX)return true;
 last={at:now,x:e.clientX,y:e.clientY};
 return false;
}
/** 앱에 한 번만 건다. 화면의 단추보다 먼저 받아서 버릴 누름을 멈춘다. */
export function watchDoublePress():()=>void{
 const stop=(e:MouseEvent)=>{if(isStrayPress(e)){e.preventDefault();e.stopImmediatePropagation();}};
 document.addEventListener('click',stop,true);
 return ()=>document.removeEventListener('click',stop,true);
}
