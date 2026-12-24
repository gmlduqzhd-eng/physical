/** 시간 안에 답이 오지 않았다는 오류. 서버에 닿았는지는 알 수 없다. */
export class NoAnswerError extends Error {}

/**
 * 수업 명령 하나를 정해진 시간 안에 한 번만 보낸다. 시간이 지나면 요청을 거두고 알려 준다.
 * 끊긴 동안 누른 명령을 모아 두었다가 나중에 보내지 않는다(이어진 뒤에 엉뚱한 때 두 번 적용되지 않게).
 */
export async function sendWithin<T>(send: (signal: AbortSignal) => PromiseLike<T>, ms = 8000): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => { reject(new NoAnswerError('no answer')); controller.abort(); }, ms); });
  try { return await Promise.race([send(controller.signal), late]); }
  finally { clearTimeout(timer); }
}
