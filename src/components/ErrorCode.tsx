import { useEffect, useState } from 'react';
import { stoppedGameName } from '../application/errorReport';
import { ERROR_KINDS, problemCode } from '../domain/errorCounts';

/**
 * 오류 화면 아래의 '문제 번호' 한 줄. 선생님이 읽어 주거나 사진으로 남기면 어느 화면이 언제 멈췄는지 알 수 있다.
 * 방 번호·이름·오류 글은 적지 않는다.
 */
export function ErrorCode({ kind }: { kind: 'crash' | 'load' | 'offline' }) {
  const [stopped] = useState(() => ({ pathname: window.location.pathname, at: new Date() }));
  const [gameName, setGameName] = useState('');
  useEffect(() => {
    let live = true;
    void stoppedGameName(stopped.pathname).then(name => { if (live) setGameName(name); });
    return () => { live = false; };
  }, [stopped]);
  const problem = kind === 'offline' ? '인터넷 끊김' : ERROR_KINDS[kind];
  return <p className="app-error-code" data-error-code>
    <strong>문제 번호</strong> <span>{problemCode(stopped.pathname, problem, stopped.at, gameName)}</span>
    <small>또 멈추면 이 줄을 사진으로 찍어 두세요. 어느 화면이 언제 멈췄는지 알 수 있어요.</small>
  </p>;
}
