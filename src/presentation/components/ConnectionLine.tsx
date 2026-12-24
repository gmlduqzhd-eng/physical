import './ConnectionLine.css';

export const RECONNECTING_LINE = '연결을 다시 잡는 중이에요. 마지막 화면을 보여 주고 있어요.';

/**
 * 연결이 끊겨도 화면은 그대로 두고 맨 아래에 얇은 한 줄만 보여 준다.
 * 알림 자리(role=status)는 늘 두고 글만 넣고 뺀다. 그래야 화면 읽기 프로그램이 끊길 때 한 번만 읽는다.
 */
export function ConnectionLine({ show, student = false }: { show: boolean; student?: boolean }) {
  return <div className={`connection-line${student ? ' is-student' : ''}`} role="status" data-connection-line={show ? 'on' : 'off'}>{show && <p>{RECONNECTING_LINE}</p>}</div>;
}
