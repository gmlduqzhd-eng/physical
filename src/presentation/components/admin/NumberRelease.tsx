import { useState } from 'react';
import type { RoomGroup } from '../../../domain/types';
import { ROSTER_LOADING, useClassroomRoster } from '../../../application/useClassroomRoster';
import './NumberRelease.css';

/**
 * 창을 닫았거나 기기를 바꾼 학생의 번호를 선생님이 바로 풀어 준다.
 * 번호와 별명은 펼쳤을 때만 읽고 보여 준다(큰 화면에 띄운 채여도 저절로 보이지 않게).
 */
export function NumberRelease({ roomId, groups }: { roomId: string; groups: RoomGroup[] }) {
  const [open, setOpen] = useState(false);
  const { roster, loading, error, done, releasing, release } = useClassroomRoster(roomId, open);
  const groupName = (id: string) => groups.find(group => group.id === id)?.group_name ?? '';
  const members = [...roster].sort((a, b) => a.student_number - b.student_number);
  return <details className="guided-release" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>번호가 막힌 학생 풀어 주기</summary>
    {open && <>
      <p className="muted">번호가 이미 있다고 나와 못 들어오는 학생이 있으면 그 번호를 풀어 주세요.</p>
      <p role="status" className="guided-release-done">{done}</p>
      {error && <p role="alert" className="error">{error}</p>}
      {members.length ? <ul>{members.map(member => <li key={member.student_number}>
        <span><strong>{member.student_number}번</strong>{member.nickname !== `${member.student_number}번` && ` ${member.nickname}`} <small>{groupName(member.group_id)}</small></span>
        <button type="button" disabled={releasing} aria-label={`${member.student_number}번 풀어 주기`} onClick={() => void release(member.student_number)}>풀어 주기</button>
      </li>)}</ul> : !error && <p>{loading ? ROSTER_LOADING : '아직 들어온 학생이 없어요.'}</p>}
    </>}
  </details>;
}
