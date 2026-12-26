import './PlayResumeCard.css';

/** 시작 화면의 이어 하기 칸. 모양과 말은 대표 게임의 이어 하기와 같다. label: '2번째 과제'처럼 어디부터인지. stepNext: 이 화면의 으뜸 단추가 '이어 하기'라 다음 키(data-step-next)로 누르게 한다. */
export function PlayResumeCard({label,note,stepNext,onResume,onRestart}:{label:string;note?:string;stepNext?:boolean;onResume:()=>void;onRestart:()=>void}){
 return <section className="play-resume" aria-label="이어 하기" data-play-resume>
  <p><b>하던 판이 남아 있어요</b>{note&&` · ${note}`}</p>
  <div className="play-resume-actions">
   <button type="button" className="play-resume-go" onClick={onResume} data-step-next={stepNext?'':undefined}><span aria-hidden="true">⏯ </span>{label}부터 이어 하기</button>
   <button type="button" className="play-resume-new" onClick={onRestart}>처음부터</button>
  </div>
 </section>;
}
