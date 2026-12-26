import {isTextEntry,usesKeyItself} from './keyTargets';

/**
 * 스페이스와 발표용 리모컨(PageDown) 한 번으로 넘어가기: 어떤 누름을 받고 어느 단추를 누를지 정하는 판단만 모은다.
 * 화면은 으뜸 단추에 data-step-next만 단다. 누르는 일은 StepKeys가 앱에 하나만 두고 한다.
 *   data-step-next           누르면 바로 넘어간다
 *   data-step-next="confirm" 하는 도중에 끝내거나 건너뛰는 자리. '한 번 더 누르면 넘어가요'를 보고 다시 눌러야 넘어간다
 */
export const STEP_CONFIRM='confirm';
/** 한 번 더 누르기를 기다리는 시간. 대표 게임의 SKIP_CONFIRM_MS와 같다(게임 엔진 파일을 앱 첫 묶음에 넣지 않으려고 여기에 적고, 같은지는 검사가 본다). */
export const STEP_CONFIRM_MS=3000;
/** 누른 뒤 화면이 바뀌는 동안. 리모컨은 한 번 눌러도 두 번 튀는 일이 잦아, 그사이에 온 누름은 세지 않는다. */
export const STEP_HOLD_MS=700;

export interface StepKeyPress {key:string;shiftKey?:boolean;altKey?:boolean;ctrlKey?:boolean;metaKey?:boolean;isComposing?:boolean;repeat?:boolean;defaultPrevented?:boolean;target?:unknown}
type PressTarget={tagName?:string;type?:string;isContentEditable?:boolean;closest?:(selector:string)=>unknown}|null;
const NEXT_KEYS=new Set([' ','PageDown']);
/** 받는 키인지: 다음(스페이스·PageDown)과 막기만 하는 PageUp. 보조키와 함께 누르거나 글을 쓰는 칸, 그 키를 스스로 쓰는 칸에서는 받지 않는다. */
export function stepKeyOf(e:StepKeyPress):'next'|'back'|null{
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return null;
 const kind=NEXT_KEYS.has(e.key)?'next':e.key==='PageUp'?'back':null,el=(e.target??null) as PressTarget;
 return kind&&!isTextEntry(el)&&!usesKeyItself(el,e.key)?kind:null;
}
/** 스스로 Space를 쓰는 것들. PageDown은 여기에 초점이 남아 있어도 받는다(마우스로 단추를 누른 뒤에도 리모컨이 되게). */
const OWN_SPACE='button,a,summary,video,audio,[role="button"],[role="checkbox"],[role="switch"],[role="tab"],[role="radio"],[role="option"],[role="menuitem"]';
export const spacePressesTarget=(e:Pick<StepKeyPress,'key'|'target'>):boolean=>e.key===' '&&!!(e.target as PressTarget)?.closest?.(OWN_SPACE);

/** 화면에서 찾은 표시 단추 하나. place: seen 지금 누를 수 있다 / away 화면을 내려야(올려야) 보인다 / off 보이지만 지금은 꺼져 있다 / covered 다른 화면에 가려졌다. */
export interface StepButton<T=unknown> {el:T;/** 단추에 적힌 말. 같은 단추라도 말이 바뀌면 다른 단추로 본다 */ label:string;confirm:boolean;place:'seen'|'away'|'off'|'covered';/** 맨 위 창(확인 창·전체 화면 놀이) 안에 있는지 */ inDialog:boolean;/** '오늘 수업' 막대의 '다음 ▶'인지 */ bar:boolean}
/**
 * 어느 단추를 누를지. list는 문서 차례다.
 * 1) 창이 떠 있으면 그 창 안의 것만 본다. 2) 가려진 것은 누르지 않는다(맨 위에 뜬 것만). 3) 남은 것 가운데 문서에서 먼저 나온 것. 4) 수업 막대는 늘 마지막이다.
 * 활동의 단추가 화면 밖에 있거나 잠깐 꺼져 있으면 막대로 넘기지 않고 비워 둔다: 활동을 건너뛰지 않고, 키가 원래 하던 대로 화면을 내려 그 단추가 보이게 한다.
 */
export function pickStepButton<T>(list:readonly StepButton<T>[],dialogOpen:boolean):StepButton<T>|null{
 const pool=dialogOpen?list.filter(b=>b.inDialog):list,own=pool.filter(b=>!b.bar);
 return own.find(b=>b.place==='seen')??(own.some(b=>b.place!=='covered')?null:pool.find(b=>b.bar&&b.place==='seen')??null);
}
/** 누를 것이 없을 때, 화면을 내려야(올려야) 보이는 활동의 단추. */
export function awayStepButton<T>(list:readonly StepButton<T>[],dialogOpen:boolean):StepButton<T>|null{
 const own=list.filter(b=>!b.bar&&b.place!=='covered'&&(!dialogOpen||b.inDialog));
 return own.every(b=>b.place==='away')?own[0]??null:null;
}

// 누른 때는 StepKeys와 대표 게임 엔진이 함께 센다(시작 화면에서 누른 키가 튀어 연습 판까지 넘기지 않게).
let heldFrom=-Infinity,heldFor=0;
/** 지금부터 잠깐(ms) 다음 누름을 세지 않는다. */
export const holdStepKeys=(now=performance.now(),ms=STEP_HOLD_MS)=>{heldFrom=now;heldFor=ms;};
export const stepKeysHeld=(now=performance.now())=>now-heldFrom<heldFor;

let confirmed=false;
/** 두 번 눌러 확인을 마친 단추를 누르는 동안인지. 그 단추는 같은 것을 창으로 또 묻지 않아도 된다. */
export const stepConfirmed=()=>confirmed;

/** 화면이 해 주는 일. 판단(createStepKeys)은 화면 없이도 검사할 수 있게 여기서 나눈다. */
export interface StepScreen<T> {/** 휴대폰 리모컨 창이나 수업방이 멈춘 덮개가 떠 있어 받지 않을 때 */ blocked:()=>boolean;buttons:()=>{list:readonly StepButton<T>[];dialogOpen:boolean};press:(el:T)=>void;/** 화면 밖의 단추가 보이게 옮긴다. 키가 원래 하는 일(화면 내리기)로 보이게 할 수 있으면 아무것도 하지 않고 false */ reveal:(el:T)=>boolean;/** '한 번 더 누르면 넘어가요'를 보이거나 감춘다 */ ask:(on:boolean)=>void;now:()=>number}
type KeyDown=StepKeyPress&{preventDefault:()=>void;stopImmediatePropagation:()=>void};
export function createStepKeys<T>(screen:StepScreen<T>){
 let armed:{el:T;label:string;at:number}|null=null,down='';
 const same=(b:StepButton<T>,a:typeof armed)=>b.el===a?.el&&b.label===a.label;
 const disarm=()=>{if(armed){armed=null;screen.ask(false);}};
 return {
  /** 다른 처리기보다 먼저 듣는다: 방금 넘어갔으면 튄 누름이나 급히 이어 누른 것을 아무도 받지 않게 버린다. */
  first(e:KeyDown){
   if(!e.defaultPrevented&&stepKeyOf(e)==='next'&&stepKeysHeld(screen.now())){e.preventDefault();e.stopImmediatePropagation();}
  },
  /** 다른 처리기가 모두 들은 뒤에 듣는다: 대표 게임이 쓴 키(defaultPrevented)를 또 쓰지 않는다. */
  last(e:KeyDown){
   const kind=stepKeyOf(e);if(!kind)return;
   // 꾹 누르고 있는 것은 세지 않는다. 다만 넘어간 뒤에 화면이 주르륵 내려가지 않게 막는다.
   if(e.repeat){if(e.key===down)e.preventDefault();return;}
   down='';
   if(e.defaultPrevented||spacePressesTarget(e)||screen.blocked())return;
   const {list,dialogOpen}=screen.buttons(),button=pickStepButton(list,dialogOpen);
   const now=screen.now();
   if(!button){
    const away=kind==='next'?awayStepButton(list,dialogOpen):null;
    if(away&&screen.reveal(away.el)){e.preventDefault();down=e.key;holdStepKeys(now);}
    return;
   }
   e.preventDefault();down=e.key;
   if(kind==='back')return;
   const before=armed&&now-armed.at<STEP_CONFIRM_MS?armed:null;
   disarm();holdStepKeys(now);
   // 한 번 더 누르려던 사이에 화면이 바뀌었으면(활동이 스스로 끝났으면) 새 화면의 단추를 대신 누르지 않는다.
   if(before&&!same(button,before))return;
   if(button.confirm&&!before){armed={el:button.el,label:button.label,at:now};screen.ask(true);return;}
   confirmed=!!before;
   try{screen.press(button.el);}finally{confirmed=false;}
  },
  /** 묻는 동안 가끔 부른다: 3초가 지나거나 그 단추가 사라지면(말이 바뀌면) 물음을 거둔다. */
  settle(){
   if(!armed)return;
   const {list}=screen.buttons(),now=screen.now(),gone=!list.some(b=>same(b,armed)&&b.place==='seen');
   if(gone)holdStepKeys(now);
   if(gone||now-armed.at>=STEP_CONFIRM_MS)disarm();
  },
 };
}
