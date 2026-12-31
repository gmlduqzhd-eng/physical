export async function teacherStatus() {
  const res = await fetch('/api/teacher?action=status', { credentials: 'same-origin', cache: 'no-store' });
  if (!res.ok) throw new Error('선생님 확인을 하지 못했어요. 인터넷을 확인하고 다시 열어 주세요.');
  return res.json() as Promise<{ authenticated: boolean; configured: boolean; aiReady: boolean; localSetup: boolean; localCodeSet?: boolean }>;
}
