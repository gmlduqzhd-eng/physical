import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../data/supabase';
import { sendWithin } from './sendWithin';

export interface RosterMember { group_id: string; student_number: number; nickname: string }

const readMembers = (data: unknown[]) => data.filter((member): member is RosterMember => {
  const item = member as Partial<RosterMember> | null;
  return !!item && typeof item.group_id === 'string' && Number.isInteger(item.student_number)
    && item.student_number! >= 1 && item.student_number! <= 99
    && typeof item.nickname === 'string' && item.nickname.trim().length >= 2 && item.nickname.length <= 12;
});

/** 첫 명단을 아직 못 받았을 때 두 화면(번호 풀기·입장 명단)이 함께 쓰는 글. */
export const ROSTER_LOADING = '명단을 불러오는 중이에요…';

/** 선생님만 보는 입장 명단(5초마다 다시 읽기)과 번호 풀기. active가 false면 읽지 않는다. */
export function useClassroomRoster(roomId: string, active = true) {
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [releasing, setReleasing] = useState(false);
  // 첫 답이 올 때까지 참. 이때 빈 명단을 '들어온 학생이 없어요'라고 하지 않는다.
  const [loading, setLoading] = useState(true);
  const roomRef = useRef(roomId), loaded = useRef(false);
  const refresh = useCallback(async () => {
    const { data, error: readError, status } = await supabase.rpc('get_classroom_roster', { room_uuid: roomId });
    if (roomRef.current !== roomId) return null;
    if (readError || !Array.isArray(data)) {
      // 잠깐 끊긴 것(로그인 열쇠를 새로 받는 동안의 401도)은 화면 아래 한 줄이 알려 준다. 받아 둔 명단이 있으면 그대로 두고 오류를 겹쳐 띄우지 않는다.
      if ((status !== 0 && status !== 401) || !loaded.current) setError('입장 명단을 갱신하지 못했습니다. 연결과 교사 권한을 확인해주세요.');
      return null;
    }
    const members = readMembers(data);
    loaded.current = true; setLoading(false); setRoster(members); setError('');
    return members;
  }, [roomId]);

  useEffect(() => {
    roomRef.current = roomId; loaded.current = false;
    setRoster([]); setLoading(true); setError(''); setDone('');
  }, [roomId]);
  useEffect(() => {
    if (!active) return;
    const load = () => { if (document.visibilityState !== 'hidden') void refresh(); };
    load();
    const timer = window.setInterval(load, 5000);
    document.addEventListener('visibilitychange', load);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, [active, refresh]);

  const release = async (number: number) => {
    if (releasing || !window.confirm(`${number}번을 풀어 줄까요?\n지금 ${number}번으로 들어온 기기는 수업에서 나가고, 학생이 ${number}번으로 다시 들어올 수 있어요.`)) return;
    setReleasing(true); setError(''); setDone('');
    try {
      const { data, error: releaseError } = await sendWithin(signal => supabase.rpc('release_classroom_number', { room_uuid: roomId, number_value: number }).abortSignal(signal));
      const left = await refresh();
      // 앞에서 답을 못 받았지만 이미 풀린 번호를 다시 누른 때는 명단에 없으므로 풀린 것으로 본다.
      if (releaseError || (!data && left?.some(member => member.student_number === number) !== false)) throw new Error('failed');
      setDone(`${number}번을 풀었어요. 학생이 ${number}번을 다시 누르면 들어올 수 있어요.`);
    } catch { setError(`${number}번을 풀지 못했어요. 연결을 확인하고 다시 눌러 주세요.`); }
    finally { setReleasing(false); }
  };
  return { roster, loading, error, done, releasing, release };
}
