import type { Ref } from 'react';
import { participationCuesSchema, participationLink } from '../src/domain/participationCues';
import type { AiResponse, TeacherOutput } from '../src/domain/teacherAi';
import { activityName, setupLink, type StudioForm } from './studioForm';
import { APP_ORIGIN } from './studioHandoff';

interface Props {
  form: StudioForm;
  draft: TeacherOutput | null;
  response: AiResponse | null;
  reviewed: boolean;
  adopted: boolean;
  busy: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  onEdit: (patch: Partial<TeacherOutput>) => void;
  onReviewed: (checked: boolean) => void;
  onAdopt: () => void;
  onDownload: () => void;
  onDiscard: () => void;
  onNext: (task: 'difficulty' | 'plan', activityId: string) => void;
  onMessage: (message: string) => void;
}

/** 초안을 검토하고 채택하는 칸. 학생 앱으로 여는 주소를 만들 수 없으면 그 단추만 빼고, 초안은 그대로 보여 준다. */
export function StudioResult({ form, draft, response, reviewed, adopted, busy, headingRef, onEdit, onReviewed, onAdopt, onDownload, onDiscard, onNext, onMessage }: Props) {
  const cues = form.task === 'participation' && draft ? participationCuesSchema.safeParse({ activityId: form.activityId, mission: draft.sections[0]?.content, roles: draft.sections[1]?.content, waiting: draft.sections[2]?.content }) : null;
  const studentLink = adopted && cues?.success ? participationLink(APP_ORIGIN, cues.data) : null;
  const chosenLink = adopted ? setupLink(form, form.activityId) : null;
  const linkFor = (activityId: string) => adopted ? setupLink(form, activityId) : null;
  const hasSetupLink = !!chosenLink || !!draft?.recommendations.some(r => linkFor(r.activityId));
  return <section className="ai-result" aria-label="결과와 교사 검토" aria-live="polite">
    <h2 ref={headingRef} tabIndex={-1} className="studio-result-heading">검토하고 직접 고쳐 쓰세요</h2>
    {!draft && <p>원문 근거 검증을 통과한 실제 AI 결과가 여기에 표시됩니다.</p>}
    {draft && <>
      <p className="ai-notice">AI 제안입니다. 7·8번의 첫 요약은 입력 항목 확인이며 AI 생성 부분과 구분합니다. 원문 인용·구조·시간 합계를 검사하지만 교육적 타당성과 모든 사실을 보장하지 않습니다. 교사가 현장 안전을 판단하세요.</p>
      <h3>{draft.title}</h3>
      <div className="studio-recommendations">{draft.recommendations.map((r, index) => {
        const link = linkFor(r.activityId);
        return <article key={r.activityId}>
          <h3>{activityName(r.activityId)}</h3>
          <p className="studio-draft-text">{r.reason}</p>
          <details className="studio-edit"><summary>추천 이유 수정하기</summary><label>추천 이유 수정<textarea value={r.reason} onChange={e => onEdit({ recommendations: draft.recommendations.map((item, i) => i === index ? { ...item, reason: e.target.value } : item) })}/></label></details>
          <Quotes citations={r.citations}/>
          {link && <a className="studio-open" href={link} target="_blank" rel="noreferrer" referrerPolicy="no-referrer">이 채택 활동으로 수업방 준비 →</a>}
          <div className="ai-actions"><button disabled={busy} onClick={() => onNext('difficulty', r.activityId)}>이 활동 난이도 조절</button><button disabled={busy} onClick={() => onNext('plan', r.activityId)}>이 활동 지도안</button></div>
        </article>;
      })}</div>
      {draft.sections.map((s, index) => <article key={s.heading}>
        <h3>{s.heading}{s.minutes !== null && ` · ${s.minutes}분`}</h3>
        <p className="studio-draft-text">{s.content}</p>
        <details className="studio-edit"><summary>{s.heading} 수정하기</summary><label>{s.heading} 초안 수정<textarea maxLength={form.task === 'participation' ? 100 : undefined} value={s.content} onChange={e => onEdit({ sections: draft.sections.map((item, i) => i === index ? { ...item, content: e.target.value } : item) })}/></label></details>
        <Quotes citations={s.citations}/>
      </article>)}
      <article>
        <h3>원문 안전 항목</h3>
        {draft.safety.length ? <ul>{draft.safety.map((s, i) => <li key={i}>{s.quote}</li>)}</ul> : <p>이 초안에는 안전 원문이 포함되지 않았습니다. 활동 원자료와 현장을 교사가 확인하세요.</p>}
        <h3>교사 확인</h3>
        <ul>{draft.teacherChecks.map((check, i) => <li key={i}><p>{check}</p><details className="studio-edit"><summary>교사 확인 항목 수정하기</summary><label>교사 확인 항목 {i + 1}<textarea maxLength={500} value={check} onChange={e => onEdit({ teacherChecks: draft.teacherChecks.map((item, index) => index === i ? e.target.value : item) })}/></label></details></li>)}</ul>
      </article>
      <p className="ai-meta">{response?.model} · {response?.generatedAt} · 자료 {response?.sourceVersion}</p>
      <label className="ai-check"><input type="checkbox" checked={reviewed} onChange={e => onReviewed(e.target.checked)}/>근거·시간·참여 조건·현장 안전을 확인하고 수정했습니다.</label>
      <div className="ai-actions"><button className="ai-primary" disabled={!reviewed || (form.task === 'participation' && !cues?.success)} onClick={onAdopt}>교사 검토본으로 채택</button><button disabled={!adopted} onClick={onDownload}>채택본 내려받기</button><button onClick={onDiscard}>결과 폐기</button></div>
      {chosenLink && <a className="studio-open" href={chosenLink} target="_blank" rel="noreferrer" referrerPolicy="no-referrer">채택 활동으로 수업방 준비 →</a>}
      {hasSetupLink && <p>수업방 준비 링크에는 활동 ID·학년군·목표·장소·기기·시간만 포함됩니다. AI 초안·모둠 인원·학생 정보·교사 인증은 보내지 않으며 수업방은 자동 생성되지 않습니다. 학생 앱에서 Google 로그인이 필요하면 선택한 공개 조건만 최대 10분 임시 보관한 뒤 삭제합니다.</p>}
      {adopted && <p role="status">이 화면의 검토본으로 채택했습니다. 학생 앱이나 수업방에는 자동 게시하지 않습니다.</p>}
      {form.task === 'participation' && !cues?.success && <p role="alert" className="ai-error">학생용 안내는 각 항목을 100자 이내의 한 문장으로 작성해 주세요.</p>}
      {studentLink && <div className="ai-actions"><a className="studio-open" href={studentLink} target="_blank" rel="noreferrer">학생 활동 화면 열기</a><button type="button" onClick={() => void navigator.clipboard.writeText(studentLink).then(() => onMessage('검토한 학생 활동 링크를 복사했습니다.')).catch(() => onMessage('복사하지 못했습니다. 학생 활동 화면 열기를 사용하세요.'))}>학생 활동 링크 복사</button><p>교사가 확인한 세 문구만 링크에 들어갑니다. 학생 기록은 포함하지 않습니다.</p></div>}
    </>}
  </section>;
}

function Quotes({ citations }: { citations: TeacherOutput['sections'][number]['citations'] }) {
  return <details className="ai-quotes"><summary>활동 원문 근거</summary>{citations.map((c, i) => <blockquote key={i}><p>{c.quote}</p><small>{c.activityId} · {c.field}</small></blockquote>)}</details>;
}
