/** 보냈는데 답을 못 받았을 때 하는 말. 서버에는 닿았을 수 있으므로 '보내지 못했다'고 하지 않는다. */
export const NO_ANSWER = '아직 답이 오지 않았어요. 화면이 바뀌지 않으면 다시 눌러 주세요.';

/** 시간 안에 답이 오지 않았거나 답이 오다가 끊겼다는 오류. 서버에 닿았는지는 알 수 없다. 글이 그대로 화면에 나와도 되게 우리말로 둔다. */
export class NoAnswerError extends Error { constructor() { super(NO_ANSWER); } }

/**
 * 수업 명령 하나를 정해진 시간 안에 한 번만 보낸다. 시간이 지나면 요청을 거두고 알려 준다.
 * 끊긴 동안 누른 명령을 모아 두었다가 나중에 보내지 않는다(이어진 뒤에 엉뚱한 때 두 번 적용되지 않게).
 */
export async function sendWithin<T>(send: (signal: AbortSignal) => PromiseLike<T>, ms = 8000): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => { reject(new NoAnswerError()); controller.abort(); }, ms); });
  try { return await Promise.race([send(controller.signal), late]); }
  finally { clearTimeout(timer); }
}

/** 보낸 값이 다시 읽은 줄에 그대로 들어 있는지. 답만 끊기고 명령은 닿았는지 알아보는 데 쓴다(시각은 적는 모양이 달라 때로 견준다). */
export const alreadyApplied = (sent: Record<string, unknown>, row: object): boolean => Object.entries(sent).every(([key, value]) => {
  const now = (row as Record<string, unknown>)[key] ?? null;
  return now === (value ?? null) || (typeof value === 'string' && typeof now === 'string' && Date.parse(value) === Date.parse(now));
});
