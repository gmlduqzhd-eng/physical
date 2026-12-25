import { readStorage, removeStorage, writeStorage } from './browserStorage';
import { forgetLastEntry, lastEntryFor, rememberLastEntry, type LastStudentEntry } from './lastStudentEntry';
import { rememberStudentIdentity } from './studentIdentity';
import { sendWithin } from './sendWithin';

/**
 * 같은 휴대폰에서 QR을 다시 찍어 새 탭이 열렸을 때, 아직 열려 있는 앞 탭의 수업을 새 탭으로 옮긴다.
 * 학생이 새 탭에서 '7번으로 이어가기'를 누른 뒤에만, 같은 브라우저의 탭끼리(BroadcastChannel) 메모리로만 건넨다.
 * 보내지 못한 점수와 이 학생의 활동 기록도 함께 옮긴다. 연결 정보는 저장소나 주소에 적지 않는다. 앞 탭이 답하지 않으면(멈춘 탭, 옛 브라우저) 보통 입장으로 넘어간다.
 *
 * 새 탭 ask → 앞 탭 offer(번호만) → 학생이 누름 → 새 탭 take → 앞 탭 give(연결) → 새 탭 got → 앞 탭은 놓는다.
 */
export interface Held extends LastStudentEntry { joinedAt: number }
type Items = [key: string, raw: string][];
/** records: 그 탭에 쌓인 이 학생의 활동 기록·배지. until: 앞 탭의 개인 정보가 지워질 때(옮겨도 8시간을 넘겨 두지 않는다). */
export interface Parcel { user: string; access: string; refresh: string; entry: Held; unsent: Items; records: Items; until: number }
export interface Offer { tab: string; ask: string; number: string; joinedAt: number }
type Message =
  | { type: 'ask'; ask: string; at: number; room: string; groupName: string }
  | ({ type: 'offer' } & Offer)
  | { type: 'take'; ask: string; at: number; tab: string }
  | { type: 'give'; ask: string; tab: string; parcel: Parcel | null }
  | { type: 'got'; user: string; tab: string; records: boolean };

/** 앞 탭의 답을 기다리는 시간. 넘으면 보통 입장만 남는다. */
export const ASK_MS = 1500;
const TAKE_MS = 5000;
/** 멈췄다가 깨어난 탭이 오래된 물음에 뒤늦게 답하지 않게 한다. */
const FRESH_MS = 3000;

export interface HandoverDeps {
  open: () => Pick<BroadcastChannel, 'postMessage' | 'onmessage'> | null;
  /** 이 탭이 지금 쥐고 있는 학생 입장(익명 학생 연결이 있을 때만). */
  held: () => Promise<{ user: string; entry: Held } | null>;
  pack: () => Promise<Parcel | null>;
  /** 이어받지 못했으면 false. records는 활동 기록까지 맡았는지(이 탭에 이미 다른 기록이 있으면 덮어쓰지 않는다). */
  adopt: (parcel: Parcel) => Promise<false | { records: boolean }>;
  /** recordsTaken: 이 탭의 활동 기록을 새 탭이 맡았으므로 여기서는 지운다. 아니면 남겨 두고 그렇다고 말한다. */
  letGo: (recordsTaken: boolean) => void;
}

export function createHandover(deps: HandoverDeps) {
  const tab = crypto.randomUUID();
  let channel: ReturnType<HandoverDeps['open']> | undefined;
  let hearing: { ask: string; add: (offer: Offer) => void } | null = null;
  let taking: { ask: string; tab: string; done: (parcel: Parcel | null) => void } | null = null;
  const offered = new Set<string>();
  const fresh = (at: number) => Math.abs(Date.now() - at) <= FRESH_MS;
  const post = (message: Message) => { try { channel?.postMessage(message); } catch { /* 닫힌 통로면 보통 입장으로 넘어간다 */ } };

  const hear = async (message: Message) => {
    if (message.type === 'ask') {
      if (!fresh(message.at)) return;
      const mine = await deps.held();
      if (!mine || mine.entry.room !== message.room || mine.entry.groupName !== message.groupName) return;
      offered.add(message.ask);
      post({ type: 'offer', ask: message.ask, tab, number: mine.entry.number, joinedAt: mine.entry.joinedAt });
    } else if (message.type === 'offer') {
      if (hearing?.ask === message.ask) hearing.add({ ask: message.ask, tab: message.tab, number: message.number, joinedAt: message.joinedAt });
    } else if (message.type === 'take') {
      // 내가 번호를 알려 준 물음에, 나를 골라 막 누른 때에만 한 번 건넨다.
      if (message.tab !== tab || !fresh(message.at) || !offered.delete(message.ask)) return;
      post({ type: 'give', ask: message.ask, tab, parcel: await deps.pack().catch(() => null) });
    } else if (message.type === 'give') {
      if (taking?.ask === message.ask && taking.tab === message.tab) taking.done(message.parcel);
    } else if (message.type === 'got') {
      // 같은 연결을 쥔 탭은 모두 놓는다(탭을 복제했거나, 멈췄다가 늦게 깨어난 탭도).
      // 활동 기록은 건넨 탭의 것만 옮겨졌다. 복제한 탭에서 따로 쌓인 기록은 지우지 않는다.
      if ((await deps.held())?.user === message.user) deps.letGo(message.records && message.tab === tab);
    }
  };
  /** 통로를 열어 다른 탭의 물음에 답할 수 있게 한다. 한 탭에 하나만 둔다(자기 말에 자기가 답하지 않게). */
  const listen = () => {
    if (channel === undefined) {
      channel = deps.open();
      if (channel) channel.onmessage = (event: MessageEvent) => { const message = event.data as Message | null; if (message && typeof message === 'object') void hear(message).catch(() => undefined); };
    }
    return channel !== null;
  };
  return {
    listen,
    /** 같은 수업·모둠에 들어가 있는 앞 탭을 찾는다. 찾을 때마다 onOffers로 알리고, 멈추는 함수를 돌려준다. */
    ask(room: string, groupName: string, onOffers: (offers: Offer[]) => void): () => void {
      if (!listen()) return () => undefined;
      const mine = { ask: crypto.randomUUID(), add: (offer: Offer) => {
        const rest = offers.filter(item => item.number !== offer.number || item.joinedAt > offer.joinedAt);
        if (!/^[1-9]\d?$/.test(offer.number) || rest.some(item => item.number === offer.number)) return;
        offers = [...rest, offer].sort((a, b) => b.joinedAt - a.joinedAt).slice(0, 3);
        onOffers(offers);
      } };
      let offers: Offer[] = [];
      hearing = mine;
      const stop = () => { clearTimeout(timer); if (hearing === mine) hearing = null; };
      const timer = setTimeout(stop, ASK_MS);
      post({ type: 'ask', ask: mine.ask, at: Date.now(), room, groupName });
      return stop;
    },
    /** 학생이 이어가기를 눌렀을 때만 부른다. 이어받았으면 그 입장을, 아니면 null을 준다. */
    async take(offer: Offer): Promise<Held | null> {
      if (!listen() || taking) return null;
      const parcel = await new Promise<Parcel | null>(resolve => {
        const timer = setTimeout(() => resolve(null), TAKE_MS);
        taking = { ask: offer.ask, tab: offer.tab, done: value => { clearTimeout(timer); resolve(value); } };
        post({ type: 'take', ask: offer.ask, at: Date.now(), tab: offer.tab });
      }).finally(() => { taking = null; });
      const adopted = parcel?.entry.number === offer.number && await deps.adopt(parcel).catch(() => false as const);
      if (!parcel || !adopted) return null;
      post({ type: 'got', user: parcel.user, tab: offer.tab, records: adopted.records });
      return parcel.entry;
    },
  };
}

const AUTH_KEY = 'physical_supabase_auth';
const JOINED_AT = 'physical_last_joined_at';
/** 아직 보내지 못한 점수와 완료 기록. 같은 번호표(action id)로 다시 보내므로 두 번 더해지지 않는다. */
const UNSENT = /^physical_(?:sync_action|guided_receipt)_/;
/** 이 학생이 이 탭에서 쌓은 활동 기록·최고 점수·배지·날마다 놀이. */
const RECORDS = /^(?:physical_(?:player_profile|badges|total_plays|played_games)$|physical_best_|dambang_)/;
const PRIVATE_UNTIL = 'physical_private_expires';
const itemsOf = (kind: RegExp): Items => { try { return Object.keys(sessionStorage).filter(key => kind.test(key)).map((key): [string, string] => [key, readStorage(key, 'session') ?? '']).filter(([, raw]) => raw); } catch { return []; } };
/** 하나라도 저장하지 못했으면 false(이 탭의 메모리에만 있다). */
const put = (kind: RegExp, items: Items) => items.filter(([key]) => kind.test(key)).map(([key, raw]) => writeStorage(key, raw, 'session')).every(Boolean);
const auth = async () => (await import('../data/supabase')).supabase.auth;
const heldEntry = (): Held | null => { const entry = lastEntryFor(); return entry && { ...entry, joinedAt: Number(readStorage(JOINED_AT, 'session')) }; };
const dropSession = () => removeStorage(AUTH_KEY, 'session');

export const studentHandover = createHandover({
  open: () => { try { return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('physical_student_handover'); } catch { return null; } },
  held: async () => {
    const entry = heldEntry();
    if (!entry) return null;
    const { data: { session } } = await (await auth()).getSession();
    return session?.user.is_anonymous === true ? { user: session.user.id, entry } : null;
  },
  pack: async () => {
    const client = await auth(), entry = heldEntry();
    let { data: { session } } = await client.getSession();
    if (!entry || session?.user.is_anonymous !== true) return null;
    // 두 탭이 함께 쥔 몇 초 사이에 열쇠가 바뀌어 한쪽이 끊기지 않게, 얼마 남지 않았으면 먼저 새로 받아 건넨다.
    if ((session.expires_at ?? 0) * 1000 - Date.now() < 10 * 60_000) session = (await client.refreshSession()).data.session;
    if (!session) return null;
    return { user: session.user.id, access: session.access_token, refresh: session.refresh_token, entry, unsent: itemsOf(UNSENT), records: itemsOf(RECORDS), until: Number(readStorage(PRIVATE_UNTIL, 'session')) };
  },
  adopt: async parcel => {
    const { entry } = parcel;
    const { error } = await sendWithin(async () => (await auth()).setSession({ access_token: parcel.access, refresh_token: parcel.refresh }));
    if (error) return false;
    // 그사이 선생님이 번호를 풀었으면 이어받지 않는다. 서버에 로그아웃을 보내면 앞 탭까지 끊기므로 이 탭 것만 지운다.
    const { getMyClassroomProfile } = await import('../data/classroomRepository');
    const profile = await sendWithin(() => getMyClassroomProfile(entry.room)).catch(() => null);
    if (!profile || profile.group_id !== entry.group || String(profile.student_number) !== entry.number) { dropSession(); return false; }
    rememberStudentIdentity({ number: Number(entry.number), nickname: profile.nickname ?? entry.nickname });
    rememberLastEntry({ room_id: entry.room, group_id: entry.group, group_name: entry.groupName }, entry.joinedAt);
    put(UNSENT, parcel.unsent);
    if (parcel.until > Date.now() && parcel.until < Number(readStorage(PRIVATE_UNTIL, 'session'))) writeStorage(PRIVATE_UNTIL, String(parcel.until), 'session');
    return { records: !itemsOf(RECORDS).length && put(RECORDS, parcel.records) };
  },
  letGo: recordsTaken => {
    const unsent = itemsOf(UNSENT).map(([key]) => key), records = itemsOf(RECORDS).map(([key]) => key);
    dropSession(); forgetLastEntry();
    ['physical_student_number', 'physical_student_name', 'physical_student_role', ...unsent, ...(recordsTaken ? records : [])].forEach(key => removeStorage(key, 'session'));
    // 보낼 점수는 새 탭이 맡았으므로 '나가면 사라져요' 물음이 화면 이동을 막지 않게 비운다.
    unsent.forEach(key => window.dispatchEvent(new CustomEvent('physical-score-queue-change', { detail: { removedId: key.replace('physical_sync_action_', '') } })));
    // 새로 여는 까닭: 앞 탭의 놀이·소리·다시 읽기·자동 연결이 모두 멈춘다.
    window.setTimeout(() => window.location.replace(records.length && !recordsTaken ? '/join?moved=1&records=here' : '/join?moved=1'), 60);
  },
});
