import {lineChunks} from '../../domain/lineChunks';

/**
 * 제목·활동 이름. 좁은 화면에서도 '할 때', '세 가지', '🥁 하나씩'처럼 붙어 있어야 할 말이 갈라지지 않는다.
 * 묶을 말이 있을 때만 span 하나로 감싼다(부모가 flex여도 글 조각이 따로 놓이지 않게).
 */
export function KeepTogether({children}:{children:string}){
 const chunks=lineChunks(children);
 return chunks.some(c=>c.keep)?<span>{chunks.map((c,i)=>c.keep?<span key={i} className="keep-together">{c.text}</span>:c.text)}</span>:<>{children}</>;
}
