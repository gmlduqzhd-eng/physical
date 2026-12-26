/**
 * 키를 스스로 쓰는 칸 가려내기. 대표 게임 단축키(funCommandBus)와 '스페이스·리모컨으로 넘어가기'(stepKeys)가 같은 규칙을 쓴다.
 * 앱 첫 묶음에도 들어가므로 게임 파일을 부르지 않는다.
 */
// 글자를 써 넣는 입력칸만 단축키를 막는다(라디오·체크박스·슬라이더에 초점이 있어도 단축키는 그대로 동작).
const NON_TEXT_INPUT=/^(radio|checkbox|range|button|submit|reset|color|file|image)$/i;
export function isTextEntry(el:{tagName?:string;isContentEditable?:boolean;type?:string}|null):boolean{
 if(!el)return false;
 if(el.isContentEditable)return true;
 const tag=el.tagName??'';
 if(tag==='TEXTAREA'||tag==='SELECT')return true;
 return tag==='INPUT'&&!NON_TEXT_INPUT.test(el.type??'text');
}

/** 라디오·체크박스·슬라이더·고르기 칸: Space·Enter·화살표는 그 칸의 원래 동작(고르기)에 쓴다. */
const NATIVE_KEY_INPUT=/^(radio|checkbox|range)$/i;
const NATIVE_KEYS=new Set([' ','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
/** 슬라이더는 PageUp·PageDown으로도 값을 바꾼다. 라디오·체크박스에서는 발표용 리모컨(PageDown)을 그대로 받는다. */
const RANGE_KEYS=new Set(['PageUp','PageDown']);
export function usesKeyItself(el:{tagName?:string;type?:string}|null,key:string):boolean{
 return !!el&&el.tagName==='INPUT'&&NATIVE_KEY_INPUT.test(el.type??'')&&(NATIVE_KEYS.has(key)||(el.type?.toLowerCase()==='range'&&RANGE_KEYS.has(key)));
}
