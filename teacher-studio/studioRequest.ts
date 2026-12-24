export class StudioRequestError extends Error {
  status: number;
  retrySeconds: number;
  constructor(status: number, message: string, retrySeconds = 0) {
    super(message);
    this.name = 'StudioRequestError';
    this.status = status;
    this.retrySeconds = retrySeconds;
  }
}

export function studioSessionExpired(error: unknown) {
  return error instanceof StudioRequestError && error.status === 401;
}

/** 서버의 생성 제한(90초)과 정리 시간을 더한 것보다 조금 길게 기다린다. */
const WAIT_MS = 105000;

/**
 * 수업 준비실 서버에 묻는다. 실패하면 언제나 한국어 문장이 든 오류를 던진다
 * (브라우저가 만든 영어 오류나 서버의 HTML 오류 화면이 선생님에게 그대로 보이지 않게).
 */
export async function requestStudio(action: string, body?: unknown, fetcher: typeof fetch = fetch, signal?: AbortSignal) {
  // AbortSignal.any가 없는 브라우저(2024년 이전 iPad 등)에서도 되게 직접 잇는다.
  const controller = new AbortController();
  const stop = () => controller.abort();
  let late = false;
  const timer = setTimeout(() => { late = true; stop(); }, WAIT_MS);
  if (signal?.aborted) stop(); else signal?.addEventListener('abort', stop, { once: true });
  try {
    let res: Response;
    try {
      res = await fetcher('/api/studio?action=' + action, body === undefined
        ? { signal: controller.signal }
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
    } catch (cause) {
      if (signal?.aborted) throw cause;
      throw new StudioRequestError(0, late ? '답이 너무 늦어요. 잠시 후 다시 눌러 주세요.' : '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.');
    }
    let data;
    try { data = await res.json(); } catch (cause) {
      if (signal?.aborted) throw cause;
      throw new StudioRequestError(late ? 0 : res.status, late ? '답이 너무 늦어요. 잠시 후 다시 눌러 주세요.' : '수업 준비실 서버가 제대로 답하지 않았어요. 잠시 후 다시 눌러 주세요.');
    }
    if (!res.ok) throw new StudioRequestError(res.status, typeof data?.error === 'string' ? data.error : '연결하지 못했어요. 잠시 후 다시 눌러 주세요.', Math.min(86400, Math.max(0, Number(res.headers.get('Retry-After')) || 0)));
    return data;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}
