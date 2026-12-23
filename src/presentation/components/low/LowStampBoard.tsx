import {STAMPS_PER_BOARD,stampLine,stampView,type StampView} from '../../../domain/lowStamps';
import {progressSaveFailed,retryProgress,useClassProgress} from '../../../application/classProgressStore';
import {SaveFailedNote} from '../SaveFailed';
import './LowStampBoard.css';

/** 그림 한 장: 찍힌 조각은 색으로, 남은 조각은 흐린 그림자로 보인다. 새 조각은 톡 튀어나온다. */
export function StampPicture({view}:{view:StampView}){
 const fresh=new Set(view.fresh);
 return <ol className="stamp-picture" data-board={view.board.id} data-complete={view.complete||undefined} aria-label={`${view.board.name} 그림 ${STAMPS_PER_BOARD}조각 가운데 ${view.filled}조각`}>
  {view.board.pieces.map((p,i)=><li key={p.name} data-on={i<view.filled||undefined} data-fresh={fresh.has(i)||undefined} data-size={p.size} style={{left:`${p.x}%`,top:`${p.y}%`}}>
   <span aria-hidden="true">{p.emoji}</span><span className="sr-only">{p.name} {i<view.filled?'나타났어요':'아직이에요'}</span></li>)}
 </ol>;
}

/** 우리 반 도장판. since: 이때부터 모은 도장을 새 도장으로 보여 준다(놀이 끝·수업 끝). */
export function LowStampBoard({since,big=false}:{since?:number;big?:boolean}){
 const view=stampView(useClassProgress(),since);
 return <section className="stamp-board" data-stamp-board={view.filled} data-big={big||undefined} aria-label="우리 반 도장판">
  <p className="stamp-board-title" role={view.fresh.length?'status':undefined}>{view.fresh.length?`도장 ${view.fresh.length}개를 모았어요!`:`${view.board.name} 그림`} <strong>{view.filled}/{STAMPS_PER_BOARD}</strong></p>
  <StampPicture view={view}/>
  <p className="stamp-board-line">{stampLine(view)}</p>
  {/* 큰 도장판 화면에만. 놀이 끝·수업 끝 화면에서는 반응 칸이 같은 알림을 보여 준다. */}
  {big&&progressSaveFailed()&&<SaveFailedNote what="도장을" retry={retryProgress}/>}
 </section>;
}
