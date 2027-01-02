/**
 * "인터넷 없이 쓰기 준비": 이 배포의 모든 화면 묶음을 서비스워커 저장소에 받아 둔다.
 * 체육관처럼 와이파이가 없는 곳에서도, 이 기기에서 한 번도 열지 않은 화면까지 열리게 하려는 것.
 * 한 번 준비하면 새 버전이 나와도 서비스워커가 설치될 때 전체를 다시 받아 둔다(public/sw.js).
 */
export type OfflineStatus = 'unsupported' | 'ready' | 'partial';
export type OfflineProgress = { done: number; total: number };

const ALL_LIST_URL = '/sw-all.json';
const PLAYS_LIST_URL = '/sw-plays.json';
const PRECACHE_LIST_URL = '/sw-precache.json';
const OFFLINE_ALL_URL = '/__sw-offline-all';
const OFFLINE_PLAYS_URL = '/__sw-offline-plays';

const supported = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof caches !== 'undefined';

/** 목록의 파일이 모두 저장소에 있는지. */
async function keptAll(files: readonly unknown[]): Promise<boolean> {
  for (const file of files) if (typeof file === 'string' && !(await caches.match(file))) return false;
  return true;
}

/** 받아 둘 목록의 모든 파일이 이미 저장소에 있으면 'ready'. */
export async function offlineStatus(): Promise<OfflineStatus> {
  if (!supported()) return 'unsupported';
  try {
    if (!navigator.serviceWorker.controller) return 'partial';
    if (!(await caches.match(OFFLINE_ALL_URL))) return 'partial';
    const response = await fetch(ALL_LIST_URL, { cache: 'no-cache' });
    if (!response.ok) return 'ready'; // 인터넷이 없으면 표시를 믿는다
    const files = (await response.json()) as unknown;
    if (!Array.isArray(files)) return 'partial';
    return await keptAll(files) ? 'ready' : 'partial';
  } catch {
    // 인터넷이 끊겨 목록을 못 받으면 준비했다는 표시만 본다.
    try { return (await caches.match(OFFLINE_ALL_URL)) ? 'ready' : 'partial'; } catch { return 'partial'; }
  }
}

/** 모든 화면을 받아 둔다. 끝나면 실패한 파일 수를 돌려준다(0이면 모두 받음). */
export const prepareOffline = (onProgress: (progress: OfflineProgress) => void) => ask('cache-all', onProgress);

async function ask(type: 'cache-all' | 'cache-plays', onProgress: (progress: OfflineProgress) => void = () => {}): Promise<{ failed: number; total: number }> {
  if (!supported()) return { failed: 1, total: 0 };
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>(resolve => setTimeout(() => resolve(null), 8000)),
  ]);
  const worker = registration?.active;
  if (!worker) return { failed: 1, total: 0 };
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const stop = () => { channel.port1.close(); resolve({ failed: 1, total: 0 }); };
    // 예전 버전의 서비스워커는 '활동만 받기'를 몰라 대답하지 않는다. 시작한다는 말이 없으면 오래 기다리지 않는다.
    let timer = setTimeout(stop, type === 'cache-plays' ? 6000 : 180_000);
    channel.port1.onmessage = event => {
      clearTimeout(timer); timer = setTimeout(stop, 180_000);
      const data = event.data as { type?: string; done?: number; total?: number; failed?: number };
      if (data?.type === `${type}-progress`) onProgress({ done: data.done ?? 0, total: data.total ?? 0 });
      if (data?.type === `${type}-done`) { clearTimeout(timer); channel.port1.close(); resolve({ failed: data.failed ?? 1, total: data.total ?? 0 }); }
    };
    worker.postMessage({ type }, [channel.port2]);
  });
}

/**
 * 활동 화면 미리 받기. 오늘 수업이나 활동 목록을 열면 뒤에서 저절로 받아(압축하면 약 300KB),
 * 수업 중에 와이파이가 끊겨도 아직 열지 않은 활동을 시작할 수 있게 한다. 학생이 들어오는 화면에서는 받지 않는다.
 */
const ACTIVITY_LISTS = /^\/(?:today|week|hub(?:\/low|\/courses)?|solo)\/?$/;
export const wantsActivities = (path: string) => ACTIVITY_LISTS.test(path);

/** 데이터를 아끼는 중이거나 아주 느린 연결이면 저절로 받지 않는다. */
function savingData(): boolean {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!link?.saveData || /2g$/.test(link?.effectiveType ?? '');
}

/** 새 버전이 설치되는 중이면 그 서비스워커가 맡을 때까지 기다린다. 옛 것에게 부탁하면 받은 파일이 바뀌는 사이에 어긋난다. */
async function settledWorker(): Promise<boolean> {
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return false;
  for (let i = 0; i < 120 && (registration.installing || registration.waiting); i++) await new Promise(resolve => setTimeout(resolve, 500));
  return !registration.installing && !registration.waiting && !!registration.active;
}

const listed = async (url: string): Promise<unknown[] | null> => {
  const response = await fetch(url, { cache: 'no-cache' });
  const files = response.ok ? await response.json() as unknown : null;
  return Array.isArray(files) ? files : null;
};

async function keepActivityFiles(): Promise<boolean> {
  if (navigator.onLine === false || savingData()) {
    // 인터넷이 없거나 아끼는 중이면 받지 않고, 지난번에 받아 둔 파일이 그대로 있는지만 본다.
    const mark = await caches.match(OFFLINE_PLAYS_URL);
    return !!mark && keptAll(await mark.json() as unknown[]);
  }
  if (!await settledWorker() || (await ask('cache-plays')).failed !== 0) return false;
  // 활동 파일만이 아니라 놀이 화면 틀까지 실제로 있는지 보고 나서야 된다고 말한다.
  const lists = await Promise.all([PLAYS_LIST_URL, PRECACHE_LIST_URL].map(listed));
  return lists.every(files => files !== null) && keptAll(lists.flat());
}

let activities: Promise<boolean> | null = null;
/** 활동 화면을 받아 둔다. 모두 받았으면(벌써 있으면 그대로) true. 한 번 여는 동안 한 번만 하고, 못 받았으면 다시 해 볼 수 있다. */
export function prepareActivities(): Promise<boolean> {
  if (!supported()) return Promise.resolve(false);
  if (!activities) {
    const run: Promise<boolean> = keepActivityFiles().catch(() => false).then(ready => { if (!ready && activities === run) activities = null; return ready; });
    activities = run;
  }
  return activities;
}

let watching = false;
const RETRY_MS = [15_000, 30_000, 60_000];
/** 화면이 다 뜬 뒤에 받기 시작하고, 못 받았으면 몇 번 더 해 본다. 새 버전으로 바뀌면 그 버전의 활동을 다시 확인한다. 돌려주는 함수로 그만둔다. */
export function keepActivities(onReady: (ready: boolean) => void = () => {}): () => void {
  if (!supported()) return () => {};
  if (!watching) { watching = true; navigator.serviceWorker.addEventListener('controllerchange', () => { activities = null; }); }
  let alive = true, tries = 0, timer = 0;
  const go = () => void prepareActivities().then(ready => {
    if (!alive) return;
    onReady(ready);
    window.clearTimeout(timer);
    if (!ready && tries < RETRY_MS.length) timer = window.setTimeout(go, RETRY_MS[tries++]);
  });
  const changed = () => { tries = 0; window.clearTimeout(timer); timer = window.setTimeout(go, 2500); };
  timer = window.setTimeout(go, 2500);
  navigator.serviceWorker.addEventListener('controllerchange', changed);
  return () => { alive = false; window.clearTimeout(timer); navigator.serviceWorker.removeEventListener('controllerchange', changed); };
}
