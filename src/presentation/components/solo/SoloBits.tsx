import {useEffect,useRef,type ReactNode} from 'react';

/** 놀이가 벌어지는 자리: 위에 짧은 말 하나, 가운데 물방울. 말은 소리로도 나오므로 화면에는 한 줄만 둔다. */
export function SoloStage({cue,world,pics,children,note,step}:{cue:string;/** 배경. */world?:string;/** 장면 그림. */pics?:readonly string[];children?:ReactNode;note?:string;/** 바뀔 때마다 제목을 새로 그린다. */step?:string}){
 return <div className="solo-stage" data-world={world}>
  <h1 key={step} className="solo-cue" tabIndex={-1} role="status">{cue}</h1>
  {pics&&<p className="solo-pics" aria-hidden="true">{pics.map((e,i)=><span key={i}>{e}</span>)}</p>}
  <div className="solo-figure">{children}</div>
  {note&&<p className="solo-note">{note}</p>}
 </div>;
}
export interface SoloAnswer {id:string;label:string;emoji?:string;figure?:ReactNode}
/** 큰 대답 단추들. 나타나자마자 눌리는 것(앞 화면에서 이어진 두 번 누름)은 세지 않는다. */
export function SoloAnswers({ask,items,onPick,wide=false,quiet=false,picked}:{ask?:string;items:readonly SoloAnswer[];onPick:(id:string)=>void;/** 한 줄에 하나씩. */wide?:boolean;/** 묻는 말을 글로 또 적지 않는다(위의 큰 말과 같을 때). */quiet?:boolean;/** 이미 고른 것(다시 누를 수 없다). */picked?:readonly string[]}){
 const born=useRef(0);
 useEffect(()=>{born.current=performance.now();},[]);
 return <div className="solo-answers" data-wide={wide||undefined} data-count={items.length} role="group" aria-label={ask??'대답 고르기'}>
  {ask&&!quiet&&<p className="solo-ask">{ask}</p>}
  {items.map(a=><button key={a.id} type="button" data-answer={a.id} aria-pressed={picked?picked.includes(a.id):undefined} onClick={()=>{if(performance.now()-born.current>=350)onPick(a.id);}}>{a.figure?<span className="solo-answer-figure" aria-hidden="true">{a.figure}</span>:a.emoji&&<span className="solo-answer-emoji" aria-hidden="true">{a.emoji}</span>}<span>{a.label}</span></button>)}
 </div>;
}
/** 몇 번째인지 점으로. 숫자를 몰라도 얼마나 남았는지 보인다. */
export function SoloDots({total,now,marks}:{total:number;now:number;marks?:readonly (string|undefined)[]}){
 return <ol className="solo-dots" aria-label={`${total}번 가운데 ${Math.min(total,now+1)}번째`}>{Array.from({length:total},(_,i)=><li key={i} data-state={i<now?'past':i===now?'now':'next'}><span aria-hidden="true">{marks?.[i]??''}</span></li>)}</ol>;
}
/** 차례대로 놓은 칸들(동작 세 개, 네 칸 춤, 네 박자 곡). 아직 비었으면 물음표. */
export function SoloSlots({items,now,label}:{items:readonly ({figure:ReactNode;label:string}|null)[];/** 지금 하는 칸. */now?:number;label:string}){
 return <ol className="solo-slots" data-count={items.length} aria-label={label}>{items.map((x,i)=><li key={i} data-now={i===now||undefined} data-empty={!x||undefined}><span className="solo-slot-figure" aria-hidden="true">{x?x.figure:'?'}</span><span>{x?x.label:`${i+1}`}</span></li>)}</ol>;
}
