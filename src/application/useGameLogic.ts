import { koreanError } from '../domain/koreanError';
import { useState, useEffect, useCallback, useRef } from 'react';
import { classroomLoginSaved, supabase } from '../data/supabase';
import { cleanRoomGroups } from '../domain/roomGroups';
import type { RoomGroup, GameRoom, MissionTemplate } from '../domain/types';

// 실시간 연결이 살아 있으면 바뀐 내용이 바로 오므로, 다시 읽기는 가끔만 한다(학교 여러 곳이 동시에 써도 서버가 버티게).
// 연결이 끊기거나 아직 안 됐으면 15초마다 다시 읽는다.
export const CLASSROOM_POLL_MS = 15000;
export const CLASSROOM_POLL_LIVE_MS = 60000;
// 다시 읽기가 실패하면 네 번까지는 3초 뒤에, 그다음은 15초마다 다시 해 본다(금방 이어지게, 서버가 힘들 때는 몰리지 않게).
const RETRY_MS = 3000;
const QUICK_RETRIES = 4;
// 2초 안에 이어지면 아무 말도 하지 않는다. 답이 늦기만 할 때는 4초까지 기다렸다가 알린다.
const WARN_MS = 2000;
const SLOW_MS = 4000;
// 답이 오지 않는 연결에 끝없이 매달리지 않는다. 늦음(4초)도 이 한도(20초)도 읽기 한 번마다 새로 센다.
const READ_LIMIT_MS = 20000;
const READ_FAILED = '수업 정보를 불러오지 못했습니다. 인터넷 연결을 확인해주세요.';
interface Answer { error: { code?: string } | null; status?: number }
/** 로그인 없이 나갔거나 열쇠 시간이 지난 요청에 온 답. 이 수업에 들어와 있는지는 이 답으로 알 수 없다. */
const withoutLogin = (result: Answer) => Boolean(result.error) && result.status === 401;
/** 로그인은 맞는데 방을 볼 권한이 없다는 진짜 답(끊김·서버 오류와 다르다). */
const isDenied = (result: Answer) => Boolean(result.error) && !withoutLogin(result) && (result.error?.code === '42501' || result.status === 403);
class DeniedError extends Error {}

export const useGameLogic = (roomId?: string) => {
  const [scores, setScores] = useState<RoomGroup[]>([]);
  const [gameRoom, setGameRoom] = useState<GameRoom | null>(null);
  const [template, setTemplate] = useState<MissionTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // 방이 없어졌거나 참여 권한이 끝났다는 진짜 답. 받아 둔 수업이 있을 때 화면을 통째로 바꾸는 이유는 이것뿐이다.
  const [gone, setGone] = useState(false);
  // 받아 둔 화면을 보여 주면서 다시 잇는 중(2초 넘게 이어지지 않을 때만). 얇은 한 줄 안내에만 쓴다.
  const [reconnecting, setReconnecting] = useState(false);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);
  const refresh = useCallback(() => { void refreshRef.current?.(); }, []);

  useEffect(() => {
    let active = true;
    let fetching = false;
    let refreshPending = false;
    let refreshTimer: number | null = null;
    let cachedTemplate: MissionTemplate | null = null;
    let templateInvalidated = true;
    let channelLive = false;
    let loaded = false, failures = 0, denials = 0;
    let giveUpReading: (() => void) | null = null;
    // 읽는 동안 실시간으로 먼저 온 방 소식. 조금 전 모습을 읽어 온 답이 '멈춤'·시간을 잠깐 되돌려 놓지 않게 덮어 쓴다.
    let heard: Partial<GameRoom> = {};
    let warnTimer: number | null = null, warnAt = Infinity, warnText = READ_FAILED;
    /** ms 뒤에도 이어지지 않으면 한 줄 안내를 띄운다. 이미 더 이른 때로 잡혀 있으면 그대로 둔다. */
    const warnAfter = (ms: number) => {
      if (!active || !loaded || Date.now() + ms >= warnAt) return;
      if (warnTimer !== null) window.clearTimeout(warnTimer);
      warnAt = Date.now() + ms;
      warnTimer = window.setTimeout(() => {
        // 화면을 껐다 켠 직후처럼 한참 늦게 울린 때는, 다시 읽을 틈을 한 번 더 준다(안내가 번쩍이지 않게).
        const slept = Date.now() - warnAt > 1500;
        warnTimer = null;
        if (slept) { warnAt = Infinity; warnAfter(WARN_MS); }
        else if (active && loaded) { setReconnecting(true); setError(warnText); }
      }, ms);
    };
    const calm = () => {
      if (warnTimer !== null) window.clearTimeout(warnTimer);
      warnTimer = null; warnAt = Infinity; warnText = READ_FAILED; failures = 0; denials = 0;
      setReconnecting(false);
    };
    // 미션 묶음(템플릿)은 이 방이 쓰는 것 하나만 지켜본다. 예전에는 모든 반의 템플릿 변경을 받아 전부 다시 읽었다.
    let templateChannel: ReturnType<typeof supabase.channel> | null = null;
    let watchedTemplate: string | null = null;
    const watchTemplate = (templateId: string | null) => {
      if (!active || templateId === watchedTemplate) return;
      if (templateChannel) void supabase.removeChannel(templateChannel);
      templateChannel = null; watchedTemplate = templateId;
      if (!templateId) return;
      templateChannel = supabase.channel(`classroom-template:${templateId}:${Math.random().toString(36).slice(2)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mission_templates', filter: `id=eq.${templateId}` }, () => { templateInvalidated = true; scheduleRefresh(); })
        .subscribe();
    };
    setScores([]); setGameRoom(null); setTemplate(null); setGone(false); setReconnecting(false);
    setLoading(Boolean(roomId));
    setError(roomId ? null : '방 정보가 없습니다.');
    if (!roomId) return;
    // asked: 사람이 '다시 확인'을 눌렀거나 명령 뒤에 부른 읽기. 이때는 실패를 바로 알린다.
    const fetchData = async (asked = false) => {
      if (!active) return;
      if (fetching) { refreshPending = true; return; }
      fetching = true; refreshPending = false; heard = {};
      let failed = false;
      const tooLong = new Promise<never>((_, reject) => { giveUpReading = () => reject(new Error(READ_FAILED)); });
      tooLong.catch(() => undefined);
      const limit = window.setTimeout(() => giveUpReading?.(), READ_LIMIT_MS);
      warnAfter(SLOW_MS);
      try {
        const [groups, room] = await Promise.race([Promise.all([
          supabase.from('room_groups').select('*').eq('room_id', roomId).order('score', { ascending: false }),
          supabase.from('game_rooms').select('*').eq('id', roomId).maybeSingle(),
        ]), tooLong]);
        if (!active) return;
        // 저장된 로그인이 남아 있으면 끊긴 것으로 보고 마지막 화면을 둔다(새로 들어오게 하면 자기 번호에 막힌다). 로그인이 정말 없을 때만 나간다.
        const loggedOut = (withoutLogin(groups) || withoutLogin(room)) && !classroomLoginSaved();
        if (loggedOut || isDenied(groups) || isDenied(room)) throw new DeniedError('이 수업을 볼 수 없어요. 다시 들어와 주세요.');
        if (groups.error || room.error) throw new Error(READ_FAILED);
        if (!room.data) {
          // TV·공용 패드·리모컨은 방이 비면 화면을 바꾸므로, 없어진 방의 마지막 점수를 남겨 두지 않는다.
          loaded = false; calm(); setGone(true);
          setScores([]); setGameRoom(null); setTemplate(null);
          setError('수업 방이 종료되었거나 삭제되었습니다.');
          return;
        }
        watchTemplate(room.data.template_id ?? null);
        let nextTemplate: MissionTemplate | null = null;
        if (room.data.template_id) {
          if (templateInvalidated || cachedTemplate?.id !== room.data.template_id) {
            templateInvalidated = false;
            const result = await Promise.race([supabase.from('mission_templates').select('*').eq('id', room.data.template_id).maybeSingle(), tooLong]).catch((cause: unknown) => { templateInvalidated = true; throw cause; });
            if (result.error) { templateInvalidated = true; throw new Error('미션 정보를 불러오지 못했습니다. 다시 시도해주세요.'); }
            cachedTemplate = result.data;
          }
          nextTemplate = cachedTemplate;
        }
        if (!active) return;
        // 새 소식이 쉬지 않고 와도(보스 대결, 여러 모둠이 한꺼번에) 읽은 것은 그때마다 보여 준다. 답이 왔다는 것이 이어져 있다는 증거다.
        loaded = true; calm(); setGone(false);
        setScores(cleanRoomGroups(groups.data)); setGameRoom({ ...room.data, ...heard }); setTemplate(nextTemplate); setError(null);
      } catch (cause) {
        if (!active) return;
        failed = true; failures++;
        const text = koreanError(cause, '수업에 연결하지 못했어요. 인터넷을 확인해 주세요.');
        // 다시 이어지는 순간에는 로그인 확인이 늦어 '권한 없음'이 한 번 올 수 있다. 두 번 이어지면 진짜로 본다.
        denials = cause instanceof DeniedError ? denials + 1 : 0;
        if (loaded && denials > 1) { loaded = false; calm(); setGone(true); setError(text); }
        else {
          if (!loaded || asked) setError(text);
          warnText = denials ? READ_FAILED : text;
          warnAfter(WARN_MS);
        }
      } finally {
        window.clearTimeout(limit);
        giveUpReading = null; fetching = false;
        if (active) {
          setLoading(false);
          // 읽는 동안 새 소식이 왔거나 인터넷이 돌아왔으면 기다리지 않고 바로 다시 읽는다.
          if (refreshPending) void fetchData();
          else if (failed || pollFailures) restartPoll();
        }
      }
    };
    // One classroom event is received by every device. Batch bursts without
    // postponing indefinitely when scores keep arriving during an activity.
    const scheduleRefresh = () => {
      if (!active || refreshTimer !== null) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        void fetchData();
      }, 300);
    };
    // 다시 읽기는 놓친 알림을 메우는 안전망이다. 템플릿은 실시간 연결이 끊겼을 때만 다시 읽는다.
    let poll: number | null = null;
    let pollFailures = 0;
    const schedulePoll = () => {
      if (!active) return;
      pollFailures = failures;
      poll = window.setTimeout(() => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          if (!channelLive) templateInvalidated = true;
          void fetchData();
        }
        schedulePoll();
      }, failures && failures <= QUICK_RETRIES ? RETRY_MS : channelLive && !failures ? CLASSROOM_POLL_LIVE_MS : CLASSROOM_POLL_MS);
    };
    const restartPoll = () => { if (poll !== null) window.clearTimeout(poll); schedulePoll(); };
    refreshRef.current = () => fetchData(true);
    const subscription = supabase.channel(`classroom:${roomId}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_groups', filter: `room_id=eq.${roomId}` }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rooms', filter: `id=eq.${roomId}` }, payload => {
        // Pause/start commands should not wait for the batched score refresh.
        if (active && payload.eventType === 'UPDATE' && payload.new.id === roomId) {
          heard = { ...heard, ...payload.new };
          setGameRoom(previous => previous ? { ...previous, ...payload.new } : previous);
        }
        scheduleRefresh();
      })
      .subscribe(status => {
        // 연결 상태가 바뀌면 다시 읽는 간격도 바로 맞춘다(끊기면 15초, 살아 있으면 60초).
        const live = status === 'SUBSCRIBED';
        // 실시간만 끊긴 것은 오류가 아니다(15초마다 다시 읽는다). 막 끊겼을 때 한 번 읽어 서버도 끊겼는지만 확인한다.
        if (live !== channelLive) { channelLive = live; restartPoll(); if (!live) scheduleRefresh(); }
        if (live) void fetchData();
      });
    void fetchData();
    schedulePoll();
    const recover = () => { if (document.visibilityState === 'visible') { templateInvalidated = true; void fetchData(); } };
    // 인터넷이 돌아오면 끊긴 연결에 매달려 있던 읽기를 거두고 바로 다시 읽는다(지금 막 시작한 읽기는 거두지 않는다).
    const online = () => { const stuck = giveUpReading; recover(); stuck?.(); };
    const offline = () => warnAfter(WARN_MS);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', recover);

    return () => {
      active = false;
      refreshRef.current = null;
      giveUpReading?.();
      if (warnTimer !== null) window.clearTimeout(warnTimer);
      if (poll !== null) window.clearTimeout(poll);
      if (templateChannel) void supabase.removeChannel(templateChannel);
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', recover);
      void supabase.removeChannel(subscription);
    };
  }, [roomId]);

  return { scores, gameRoom, template, loading, error, gone, reconnecting, refresh };
};
