import {useLayoutEffect,useState,type MouseEvent,type ReactNode} from 'react';
import {flushSync} from 'react-dom';
import './PackFold.css';

/** 녹음하는 동안에는 닫지 않는다(멈추기 단추가 숨는다). */
const keepOpen=(e:MouseEvent<HTMLElement>)=>{if(e.currentTarget.parentElement?.querySelector('[data-busy=rec],[data-busy=ask]'))e.preventDefault();};

/**
 * 갈래 하나. 휴대폰에서는 제목만 보이게 접어 두고(다 펴면 열 화면이 넘었다), 넓은 화면에서는 늘 펴 둔다.
 * start는 처음부터 펴 둘 갈래. 주소가 이 갈래를 가리키면 나중에 바뀌어도 편다. 종이로 뽑을 때는 모두 편다.
 */
export function PackFold({id,titleId,title,count,fold,start=false,level=2,className='',children,...rest}:{id?:string;titleId:string;title:ReactNode;count?:string;fold:boolean;start?:boolean;level?:2|3;className?:string;children:ReactNode}&{[data:`data-${string}`]:string|undefined}){
 const [open,setOpen]=useState(start),[was,setWas]=useState(start);
 if(start!==was){setWas(start);if(start)setOpen(true);}
 // 그려진 순간부터 인쇄할 수 있으니 듣는 것도 그때부터다(useEffect는 바쁜 기기에서 늦게 붙는다).
 useLayoutEffect(()=>{if(!fold)return;
  // 브라우저는 이 이벤트가 끝나자마자 종이를 짠다. 나중에 그리면 첫 장이 접힌 채로 나온다.
  const all=()=>flushSync(()=>setOpen(true));window.addEventListener('beforeprint',all);return()=>window.removeEventListener('beforeprint',all);},[fold]);
 const H=level===2?'h2':'h3',head=<H id={titleId}>{title}</H>;
 if(!fold)return <section id={id} className={className||undefined} aria-labelledby={titleId} {...rest}>{head}{children}</section>;
 return <details id={id} className={`${className} pack-fold`.trim()} data-pack-fold={id??titleId} open={open} onToggle={e=>setOpen(e.currentTarget.open)} {...rest}><summary onClick={keepOpen}>{head}{count&&<small>{count}</small>}</summary>{children}</details>;
}
