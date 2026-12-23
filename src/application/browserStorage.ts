type StorageKind = 'local' | 'session';
let generation=0;
export function deviceStorageGeneration(){return generation;}
const sessionFallback = new Map<string, string | null>();
const privateKeys = ['physical_supabase_auth', 'physical_student_name', 'physical_student_number', 'physical_student_role', 'physical_last_room', 'physical_last_group', 'physical_last_group_name', 'physical_player_profile', 'dambang_tamagotchi_v1', 'dambang_daily_streak_v1'];
export const isPrivateDeviceKey = (key: string) => privateKeys.includes(key) || /^(physical_best_|physical_badges$|physical_total_plays$|physical_played_games$|dambang_)/.test(key);
const knownPrivateKeys = new Set(privateKeys.concat(['physical_badges', 'physical_total_plays']));
function clearPrivate(storage: Storage) {
  knownPrivateKeys.forEach(key => storage.removeItem(key));
  for (let i = storage.length - 1; i >= 0; i--) { const key = storage.key(i); if (key && isPrivateDeviceKey(key)) storage.removeItem(key); }
}
let fallbackExpires = Date.now() + 8 * 60 * 60 * 1000;
function privacyKind(key: string, kind: StorageKind): StorageKind {
  if (!isPrivateDeviceKey(key)) return /^(physical_sync_action_|physical_guided_receipt_)/.test(key) ? 'session' : kind;
  knownPrivateKeys.add(key);
  if (fallbackExpires <= Date.now()) { generation++; for (const k of sessionFallback.keys()) if (isPrivateDeviceKey(k.slice(k.indexOf(':') + 1))) sessionFallback.delete(k); fallbackExpires = Date.now() + 8 * 60 * 60 * 1000; }
  try {
    // Do not migrate old names or histories on shared school devices.
    window.localStorage.removeItem(key);
    const expiry = Number(window.sessionStorage.getItem('physical_private_expires') ?? 0);
    if (!expiry || expiry <= Date.now()) {
      if(expiry)generation++;
      clearPrivate(window.sessionStorage);
      for (const k of sessionFallback.keys()) if (isPrivateDeviceKey(k.slice(k.indexOf(':') + 1))) sessionFallback.delete(k);
      window.sessionStorage.setItem('physical_private_expires', String(Date.now() + 8 * 60 * 60 * 1000));
    }
  } catch { /* Storage fallback is only in memory. */ }
  return 'session';
}

export function purgeLegacyPersonalData() {
  try { clearPrivate(window.localStorage); ['teacher_master_pin', 'teacher_session_auth'].forEach(key => window.localStorage.removeItem(key)); window.sessionStorage.removeItem('teacher_session_auth'); } catch { /* Denied storage contains no accessible local state. */ }
}

/** 저장이 막힌 때 그 자리에 저장돼 있던 값. 그 뒤 다른 탭이 새로 저장했는지 알아보는 데 쓴다. */
const fallbackBase = new Map<string, string | null>();
function hold(key: string, kind: StorageKind, value: string | null) {
  sessionFallback.set(`${kind}:${key}`, value); fallbackBase.delete(key);
  if (kind === 'local') try { fallbackBase.set(key, window.localStorage.getItem(key)); } catch { /* 저장소를 아예 못 읽으면 이 탭의 값만 쓴다 */ }
}
/** 그사이 다른 탭이 같은 자리에 저장했으면, 저장된 기록이 먼저다(이 탭의 저장 못 한 값으로 덮어쓰지 않는다). */
function dropOutdated(key: string) {
  if (!fallbackBase.has(key)) return;
  try { if (window.localStorage.getItem(key) !== fallbackBase.get(key)) { sessionFallback.delete(`local:${key}`); fallbackBase.delete(key); } } catch { /* 다음에 다시 본다 */ }
}

// Private browsing and embedded browsers can deny storage even when the API exists.
export function readStorage(key: string, kind: StorageKind = 'local'): string | null {
  kind = privacyKind(key, kind);
  const fallbackKey = `${kind}:${key}`;
  if (kind === 'local') dropOutdated(key);
  if (sessionFallback.has(fallbackKey)) return sessionFallback.get(fallbackKey) ?? null;
  try {
    return (kind === 'session' ? window.sessionStorage : window.localStorage).getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string, kind: StorageKind = 'local'): boolean {
  kind = privacyKind(key, kind);
  try {
    (kind === 'session' ? window.sessionStorage : window.localStorage).setItem(key, value);
    sessionFallback.delete(`${kind}:${key}`); if (kind === 'local') fallbackBase.delete(key);
    return true;
  } catch {
    hold(key, kind, value);
    return false;
  }
}

/** 저장이 막혀 이 탭에만 있는 값인지(창을 닫으면 사라진다). 화면은 이때 '저장했어요' 대신 SaveFailed를 보여 준다. */
export function isUnsaved(key: string): boolean { dropOutdated(key); return typeof sessionFallback.get(`local:${key}`) === 'string'; }
/** 이 탭에만 있는 값을 다시 저장해 본다. */
export function retryUnsaved(key: string): boolean { const value = isUnsaved(key) ? sessionFallback.get(`local:${key}`) : null; return typeof value !== 'string' || writeStorage(key, value); }

/** 저장 자리와 그 원문(null이면 비어 있음). */
export type RawItem = readonly [key: string, raw: string | null];
/**
 * 이 기기의 여러 자리를 한꺼번에 바꾼다(null은 지우기). 하나라도 막히면 모두 바꾸기 전으로 돌려놓고 false.
 * 줄어드는 자리부터 쓴다. 다 쓰면 들어갈 양이 중간에 넘치지 않고, 돌려놓을 때도 원래 들어 있던 양이라 늘 들어간다.
 */
export function swapStorage(next: readonly RawItem[]): boolean {
  let before: RawItem[] = [];
  // 돌려놓을 때(back)는 이미 원래 값인 자리를 건드리지 않고, 한 자리가 또 막혀도 나머지는 끝까지 돌려놓는다.
  const put = (items: readonly RawItem[], back = false) => {
    const now = new Map(items.map(([key]) => [key, window.localStorage.getItem(key)] as const));
    const growth = ([key, raw]: RawItem) => (raw?.length ?? -key.length) - (now.get(key)?.length ?? -key.length);
    for (const [key, raw] of [...items].sort((a, b) => growth(a) - growth(b))) {
      if (back && now.get(key) === raw) continue;
      try { if (raw === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, raw); } catch (error) { if (!back) throw error; }
    }
  };
  try { before = next.map(([key]) => [key, window.localStorage.getItem(key)]); put(next); }
  catch { try { put(before, true); } catch { /* 저장소를 아예 못 쓰면 바뀐 것도 없다 */ } return false; }
  for (const [key] of next) { sessionFallback.delete(`local:${key}`); fallbackBase.delete(key); }
  return true;
}

export function removeStorage(key: string, kind: StorageKind = 'local'): void {
  kind = privacyKind(key, kind);
  try {
    (kind === 'session' ? window.sessionStorage : window.localStorage).removeItem(key);
    sessionFallback.delete(`${kind}:${key}`); if (kind === 'local') fallbackBase.delete(key);
  } catch {
    hold(key, kind, null);
  }
}

export function clearDeviceInformation() {
  generation++;
  sessionFallback.clear(); fallbackBase.clear();
  for (const kind of ['localStorage', 'sessionStorage'] as const) {
    try { const storage = window[kind];
    for (let index = storage.length - 1; index >= 0; index--) {
      const key = storage.key(index);
      if (key && /^(physical_|teacher_|pin_battle_|dambang_)/.test(key)) storage.removeItem(key);
    }
    } catch { /* Clear the other storage even when one is denied. */ }
  }
  window.dispatchEvent?.(new Event('physical-device-cleared'));
}

export function readJsonStorage(key: string, kind: StorageKind = 'local'): unknown {
  try {
    const raw = readStorage(key, kind);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function nonnegativeNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.min(value, Number.MAX_SAFE_INTEGER)
    : fallback;
}

export function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
