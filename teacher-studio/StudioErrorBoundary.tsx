import { Component, Fragment, type ReactNode } from 'react';
import '../src/presentation/TeacherAi.css';
import './studio.css';
import { recallStudio, type StudioSnapshot } from './studioMemory';
import { draftText } from './studioForm';

/** 초안을 글로 바꾸는 일까지 실패해도 오류 화면은 떠야 한다. */
function safeDraftText(snapshot: StudioSnapshot | null): string {
  if (!snapshot?.draft) return '';
  try { return draftText(snapshot.draft, snapshot.response, '아직 채택하지 않은 AI 초안이에요. 선생님이 검토하고 고쳐 주세요.'); } catch { return ''; }
}

/** 화면이 멈췄을 때 보이는 안내. 오류 원문은 보여 주지 않는다. */
export function StudioErrorScreen({ snapshot, onReopen, onRestart }: { snapshot: StudioSnapshot | null; onReopen: () => void; onRestart: () => void }) {
  const text = safeDraftText(snapshot);
  const hasDraft = !!snapshot?.draft;
  return <main className="teacher-ai studio-tools-scope">
    <section className="ai-form studio-stopped" aria-label="화면이 멈췄을 때">
      <div role="alert"><h1>화면이 잠깐 멈췄어요</h1>
      <p>{hasDraft ? '만든 초안은 아직 남아 있어요. ‘초안 다시 열기’를 누르고, 확인한 뒤 다시 채택해 주세요.' : snapshot?.chosen ? '고른 수업 조건은 아직 남아 있어요. ‘다시 열기’를 눌러 주세요.' : '‘다시 열기’를 눌러 주세요.'}</p></div>
      <div className="ai-actions">
        <button type="button" className="ai-primary" onClick={onReopen}>{hasDraft ? '초안 다시 열기' : '다시 열기'}</button>
        <button type="button" onClick={onRestart}>처음부터 다시 시작</button>
      </div>
      <p className="ai-meta">{hasDraft ? '또 멈추면 ‘처음부터 다시 시작’을 눌러 주세요. 그러면 초안이 지워지니 아래 글을 먼저 복사해 두세요.' : '또 멈추면 ‘처음부터 다시 시작’을 눌러 주세요.'}</p>
      {text && <details className="studio-edit"><summary>초안 글로 보기</summary><pre className="studio-draft-text">{text}</pre></details>}
    </section>
  </main>;
}

/**
 * 수업 준비실 화면이 그려지다 오류가 나도 하얀 빈 화면이 되지 않게 한다.
 * 다시 열면 Studio가 메모리에 남은 조건과 초안으로 새로 그려진다.
 */
export class StudioErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; round: number }> {
  state = { failed: false, round: 0 };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('[수업 준비실] 화면 오류', error); }
  render() {
    if (this.state.failed) return <StudioErrorScreen snapshot={recallStudio()} onReopen={() => this.setState(previous => ({ failed: false, round: previous.round + 1 }))} onRestart={() => location.reload()}/>;
    return <Fragment key={this.state.round}>{this.props.children}</Fragment>;
  }
}
