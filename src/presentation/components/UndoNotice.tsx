import {useEffect,useRef} from 'react';
import './UndoNotice.css';

/** 지운 뒤 '되돌리기'를 보여 주는 시간. 확인 문구('30초 안에는 되돌릴 수 있어요')와 같은 값이다. */
export const UNDO_SECONDS=30;

/**
 * 기록을 지운 직후 잠깐 '되돌리기'를 보여 준다. 시간이 지나거나 되돌리면 onClose로 닫힌다.
 * 지우기 확인을 한 번 더 받는 대신, 잘못 누른 것을 바로 되살릴 길을 둔다.
 */
export function UndoNotice({message,onUndo,onClose,seconds=UNDO_SECONDS}:{message:string;onUndo:()=>void;onClose:()=>void;seconds?:number}){
 const close=useRef(onClose);
 close.current=onClose;
 useEffect(()=>{const t=window.setTimeout(()=>close.current(),seconds*1000);return()=>window.clearTimeout(t);},[seconds]);
 return <p className="undo-notice" role="status" data-undo-notice>
  <span>{message}</span>
  <button type="button" onClick={()=>{onUndo();close.current();}} data-undo>↶ 되돌리기</button>
 </p>;
}
