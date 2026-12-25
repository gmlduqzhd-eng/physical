import React, { useState, useEffect, useRef } from 'react';
import './StudentUi.css';
import './TeacherRemote.css';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../data/supabase';
import { openClassroomBoard } from '../data/classroomRepository';
import { useGameLogic } from '../application/useGameLogic';
import { timeOffset } from '../application/timeSync';
import type { GameRoom } from '../domain/types';
import { useGameTimer } from '../application/useGameTimer';
import { extendedTimeModifier } from '../domain/roomTime';
import { anyoneScored, rankGroups } from '../domain/ranking';
import { sfxGo, sfxStop, sfxTap, hapticHeavy, hapticDouble } from '../application/soundEffects';
import { running } from './classroomSounds';
import { HeaderToolbar } from './components/HeaderToolbar';
import { BackLabel } from './components/BackLabel';
import { SCREEN } from '../domain/glossary';
import {
  Volume2, Play, Pause, Plus, Minus, Zap, Waves, ShieldAlert,
  Send, ExternalLink, ArrowLeft, RefreshCw, Trophy, Users, Sparkles
} from 'lucide-react';

const QUICK_ANNOUNCEMENTS = [
  '📢 선생님 앞으로 모이세요!',
  '🧘 전원 바닥에 착석!',
  '🏃 1번 콘 앞으로 집합!',
  '💧 수분 섭취 및 숨고르기!',
  '🧹 활동 마무리 및 장비 정리!',
  '🤝 상대 모둠과 하이파이브!',
];

const STATUS_LABEL: Record<GameRoom['status'], string> = {
  waiting: '시작 전', playing: '진행 중', paused: '잠시 멈춤', locked: '잠시 멈춤', tsunami: '모두 멈춤', finished: '수업 끝',
  boss_raid: '보스 레이드', mafia: '마피아 게임', time_attack: '타임어택', defense: '진지 방어전', zombie: '좀비 놀이',
};
const statusLabel = (status?: string) => STATUS_LABEL[status as GameRoom['status']] ?? '확인 중';

export const TeacherRemote: React.FC = () => {
  const { roomId: paramRoomId } = useParams<{ roomId?: string }>();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState<GameRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(paramRoomId || null);
  const { gameRoom: currentRoom, scores: roomGroups, error: roomError, refresh: refreshRoom } = useGameLogic(selectedRoomId || undefined);
  const [announcementInput, setAnnouncementInput] = useState('');
  const isWhistling = currentRoom?.announcement === 'WHISTLE';
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const { mins, secs, isDanger, timeLeft } = useGameTimer(currentRoom);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 피드백 토스트 알림
  const showFeedback = (msg: string) => {
    setActionFeedback(msg);
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setActionFeedback(null), 3000);
  };

  // 방 목록 가져오기
  const fetchRooms = React.useCallback(async () => {
    const { data, error } = await supabase
      .from('game_rooms')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10);
    if (error) { showFeedback('방 목록을 불러오지 못했습니다. 연결을 확인해주세요.'); return; }
    setRooms(data || []);
    if (data && data.length > 0) {
      if (!selectedRoomId) {
        setSelectedRoomId(data[0].id);
      }
    }
  }, [selectedRoomId]);

  useEffect(() => { void fetchRooms(); }, [fetchRooms]);
  useEffect(() => () => { if (feedbackTimer.current) clearTimeout(feedbackTimer.current); }, []);
  const updateRoom = async (updates: Record<string, unknown>) => {
    if (!currentRoom) return false;
    if (typeof updates.status === 'string' && ['playing', 'boss_raid', 'time_attack', 'defense', 'mafia', 'tsunami'].includes(updates.status) && !currentRoom.started_at) updates.started_at = new Date(Date.now() + timeOffset).toISOString();
    const { data, error } = await supabase.from('game_rooms').update(updates).eq('id', currentRoom.id).select('id');
    if (error || !data?.length) { showFeedback('수업 제어에 실패했습니다. 연결과 방 상태를 확인해주세요.'); return false; }
    refreshRoom(); return true;
  };

  // --- 1. 원터치 휘슬 (집중 모드) ---
  const handleToggleWhistle = async () => {
    if (!currentRoom) return;
    // 이 단추가 알리는 뜻 그대로: 멈추고 집중=긴 호루라기, 다시 시작=짧은 호루라기.
    // 시간이 끝났거나 수업이 멈춰 있으면 집중을 풀어도 시작이 아니다(TV 점수판과 같은 규칙).
    if (!isWhistling) sfxStop();
    else if (running({ status: currentRoom.status, whistle: false, left: timeLeft })) sfxGo();
    else sfxTap();
    hapticHeavy();

    if (!isWhistling) {
      if (!await updateRoom({ announcement: 'WHISTLE' })) return;
      showFeedback('📢 휘슬 발동! 학생 화면 집중 잠금');
    } else {
      if (!await updateRoom({ announcement: null })) return;
      showFeedback('✅ 집중 해제! 게임 화면 복귀');
    }
  };

  // --- 2. 타이머 및 상태 제어 ---
  const handleStatusChange = async (status: 'playing' | 'paused') => {
    if (!currentRoom) return;
    sfxTap();
    hapticDouble();
    const updates: Record<string, unknown> = { status };
    if (status === 'paused') { updates.started_at = null; updates.global_time_modifier = timeLeft - 300; }
    if (status === 'playing' && !currentRoom.started_at) {
      updates.started_at = new Date(Date.now() + timeOffset).toISOString();
    }
    if (!await updateRoom(updates)) return;
    showFeedback(status === 'playing' ? '▶️ 수업 시작 / 재개' : '⏸️ 수업 일시 정지');
  };

  const handleTimeModifier = async (amount: number) => {
    if (!currentRoom) return;
    sfxTap();
    const newMod = extendedTimeModifier(currentRoom, amount, Date.now() + timeOffset);
    if (!await updateRoom({ global_time_modifier: newMod })) return;
    showFeedback(amount > 0 ? `⏱️ +${amount}초 연장` : `⏱️ ${amount}초 단축`);
  };

  // --- 3. 긴급 이벤트 발동 ---
  const handleTriggerEvent = async (type: 'tsunami' | 'boss_raid' | 'buff' | 'underdog' | 'fever' | 'finish') => {
    if (!currentRoom) return;
    // 선생님 손안의 폰에서는 누른 느낌만 준다. 신호 소리는 TV 점수판이 낸다.
    sfxTap();
    hapticHeavy();

    if (type === 'tsunami') {
      const nextStatus = currentRoom.status === 'tsunami' ? 'playing' : 'tsunami';
      if (!await updateRoom({ status: nextStatus })) return;
      showFeedback(nextStatus === 'tsunami' ? '✋ 모두 멈춤: 학생 화면을 잠갔어요' : '▶ 모두 멈춤 해제');
    } else if (type === 'boss_raid') {
      const nextStatus = currentRoom.status === 'boss_raid' ? 'playing' : 'boss_raid';
      if (!await updateRoom({
        status: nextStatus,
        boss_hp: nextStatus === 'boss_raid' ? 10000 : null,
        boss_max_hp: nextStatus === 'boss_raid' ? 10000 : null,
      })) return;
      showFeedback(nextStatus === 'boss_raid' ? '👹 보스 레이드 소환!' : '👹 보스 레이드 종료');
    } else if (type === 'buff') {
      // 전 모둠 1분간 점수 2배
      const buffUntil = new Date(Date.now() + 60000).toISOString();
      const result = await supabase.from('room_groups').update({ item_buff_until: buffUntil }).eq('room_id', currentRoom.id);
      if (result.error) return showFeedback('버프 저장에 실패했습니다. 다시 시도해주세요.');
      showFeedback('⚡ 전원 1분간 점수 2배 버프 지급!');
    } else if (type === 'underdog') {
      // 하위 50% 모둠 역전 찬스 (점수 2배 버프)
      if (roomGroups.length >= 2) {
        const sorted = [...roomGroups].sort((a, b) => b.score - a.score);
        const halfIdx = Math.floor(sorted.length / 2);
        const underdogs = sorted.slice(halfIdx);
        const buffUntil = new Date(Date.now() + 90000).toISOString();
        for (const u of underdogs) {
          const result = await supabase.from('room_groups').update({ item_buff_until: buffUntil }).eq('id', u.id);
          if (result.error) return showFeedback('버프 저장에 실패했습니다. 다시 시도해주세요.');
        }
        if (!await updateRoom({ announcement: '🌟 언더독 역전 찬스 발동! 하위 모둠 1분 30초간 점수 2배!' })) return;
        showFeedback('🌟 언더독 역전 골든벨 발동!');
      } else {
        showFeedback('모둠이 2개 이상일 때 발동 가능합니다.');
      }
    } else if (type === 'fever') {
      // 학급 전체 초특급 피버 타임
      const buffUntil = new Date(Date.now() + 60000).toISOString();
      await supabase.from('room_groups').update({ item_buff_until: buffUntil }).eq('room_id', currentRoom.id);
      if (!await updateRoom({ announcement: '🔥 [FEVER TIME] 전원 1분간 점수 2배 + 쿨다운 삭제!' })) return;
      showFeedback('🔥 학급 전체 피버 타임 발동!');
    } else if (type === 'finish') {
      if (confirm('게임을 종료하고 전광판 시상대 결과를 발표하시겠습니까?')) {
        if (!await updateRoom({ status: 'finished' })) return;
        showFeedback('🏆 게임 종료 및 결과 발표!');
      }
    }
  };

  // --- 4. 공지사항 전송 ---
  const handleSendAnnouncement = async (text: string) => {
    if (!currentRoom || !text.trim()) return;
    sfxTap();
    if (!await updateRoom({ announcement: text.trim() })) return;
    setAnnouncementInput('');
    showFeedback(`📢 공지 전송: "${text.slice(0, 15)}..."`);
  };

  const handleClearAnnouncement = async () => {
    if (!currentRoom) return;
    sfxTap();
    if (!await updateRoom({ announcement: null })) return;
    showFeedback('공지사항을 지웠습니다.');
  };

  return (
    <div className="teacher-remote sui-scope min-h-[100dvh] bg-slate-950 text-white flex flex-col font-sans select-none pb-12">
      {selectedRoomId && roomError && <div role="alert" className="p-4 bg-rose-950 text-rose-200">{roomError} <button onClick={refreshRoom} className="underline font-bold">다시 시도</button></div>}
      {/* 액션 피드백 토스트 */}
      {actionFeedback && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] bg-cyan-500 text-slate-950 px-5 py-2.5 rounded-full font-black text-sm shadow-2xl animate-in fade-in slide-in-from-top-4 duration-200">
          {actionFeedback}
        </div>
      )}

      {/* 상단 미니 헤더 */}
      <header className="teacher-remote-header sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-sm px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-bold">
            📱 교사 스마트 리모컨
          </span>
        </div>
        <HeaderToolbar><button className="icon-toolbar-action" type="button" title={SCREEN.admin} onClick={() => navigate('/admin')}><ArrowLeft aria-hidden="true"/><BackLabel name={SCREEN.admin}/></button><button className="icon-toolbar-action" type="button" title="TV 점수판 새 창으로 열기" disabled={!currentRoom} onClick={() => { if(currentRoom) void openClassroomBoard(currentRoom.id); }}><ExternalLink aria-hidden="true"/><span>TV 점수판</span></button></HeaderToolbar>
      </header>

      {/* 학급 방 선택 */}
      <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center gap-2">
        <label htmlFor="room-select" className="text-sm font-bold text-slate-400 shrink-0">대상 학급:</label>
        <select
          id="room-select"
          aria-label="대상 학급 선택"
          value={selectedRoomId || ''}
          onChange={(e) => setSelectedRoomId(e.target.value)}
          className="flex-1 min-w-0 min-h-11 bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:border-cyan-500"
        >
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {statusLabel(r.status)} (수업 PIN: {r.pin_code})
            </option>
          ))}
        </select>
        <button
          onClick={() => fetchRooms()}
          className="shrink-0 min-w-11 min-h-11 flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300"
          title="새로고침"
          aria-label="새로고침"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <main className="flex-1 px-4 py-4 space-y-4 max-w-lg mx-auto w-full">
        {/* 현황 카드 (타이머 & 상태) */}
        <div className={`p-4 rounded-2xl border-2 transition-all shadow-lg ${isDanger ? 'bg-red-950/40 border-red-500/60' : 'bg-slate-900 border-slate-800'}`}>
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="min-w-0 break-words text-sm font-black text-slate-400 tracking-wider">
              {currentRoom?.name || '학급을 선택하세요'}
            </span>
            <span className={`shrink-0 px-2 py-0.5 rounded text-sm font-black ${
              currentRoom?.status === 'playing' ? 'bg-emerald-500/20 text-emerald-400' :
              currentRoom?.status === 'paused' ? 'bg-amber-500/20 text-amber-400' :
              currentRoom?.status === 'finished' ? 'bg-purple-500/20 text-purple-400' :
              'bg-red-500/20 text-red-400'
            }`}>
              {currentRoom ? statusLabel(currentRoom.status) : '수업방 없음'}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="font-mono font-black text-4xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-cyan-200 to-cyan-400">
              {mins}:{secs}
            </div>
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-400">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>{roomGroups.length}개 모둠 접속</span>
            </div>
          </div>
        </div>

        {/* 🚨 핵심 1: 원터치 휘슬 버튼 (대형 터치) */}
        <div className="relative">
          <button
            onClick={handleToggleWhistle}
            className={`w-full py-6 rounded-3xl font-black text-xl flex flex-col items-center justify-center gap-2 shadow-2xl transition-all active:scale-95 border-4 ${
              isWhistling
                ? 'bg-gradient-to-b from-amber-500 to-amber-600 text-slate-950 border-amber-300 animate-pulse shadow-amber-500/40'
                : 'bg-gradient-to-b from-red-600 to-rose-700 text-white border-red-400 shadow-red-600/40 hover:brightness-110'
            }`}
          >
            <div className="flex items-center gap-2">
              <Volume2 className="w-8 h-8 animate-bounce" />
              <span>{isWhistling ? '✅ 집중 해제 (게임 재개)' : '🚨 원터치 휘슬! (전원 집중)'}</span>
            </div>
            <span className="text-sm font-semibold opacity-90">
              {isWhistling ? '현재 학생 기기가 모두 잠금 상태입니다 (터치하여 해제)' : '체육관 전체 호루라기 소리와 함께 학생 화면 즉시 정지'}
            </span>
          </button>
        </div>

        {/* ⏱️ 핵심 2: 타이머 빠른 제어 */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-400 flex items-center gap-1.5 uppercase">
            <Play className="w-3.5 h-3.5 text-emerald-400" />
            수업 진행 및 시간 통제
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleStatusChange('playing')}
              className="py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-md"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>수업 시작 / 재개</span>
            </button>
            <button
              onClick={() => handleStatusChange('paused')}
              className="py-3 bg-amber-600 hover:bg-amber-500 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-md"
            >
              <Pause className="w-4 h-4 fill-white" />
              <span>일시 정지</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1">
            <button
              onClick={() => handleTimeModifier(-30)}
              className="py-2.5 min-h-11 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-sm flex items-center justify-center gap-1 active:scale-95"
            >
              <Minus className="w-3 h-3" /> 30초
            </button>
            <button
              onClick={() => handleTimeModifier(30)}
              className="py-2.5 min-h-11 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-xl font-bold text-sm flex items-center justify-center gap-1 active:scale-95"
            >
              <Plus className="w-3 h-3" /> 30초
            </button>
            <button
              onClick={() => handleTimeModifier(60)}
              className="py-2.5 min-h-11 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-xl font-bold text-sm flex items-center justify-center gap-1 active:scale-95"
            >
              <Plus className="w-3 h-3" /> 1분
            </button>
            <button
              onClick={() => handleTimeModifier(180)}
              className="py-2.5 min-h-11 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-xl font-bold text-sm flex items-center justify-center gap-1 active:scale-95"
            >
              <Plus className="w-3 h-3" /> 3분
            </button>
          </div>
        </div>

        {/* ⚡ 핵심 3: 즉각 이벤트 트리거 */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-400 flex items-center gap-1.5 uppercase">
            <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            수업 긴급 이벤트 발동
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleTriggerEvent('fever')}
              className="py-3 bg-gradient-to-r from-orange-500 to-red-600 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-md text-white font-black animate-pulse"
            >
              <Sparkles className="w-4 h-4 fill-white" />
              <span>전체 피버 타임 (1분)</span>
            </button>
            <button
              onClick={() => handleTriggerEvent('underdog')}
              className="py-3 bg-gradient-to-r from-amber-500 to-yellow-500 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-md text-slate-950 font-black"
            >
              <Trophy className="w-4 h-4 fill-slate-950" />
              <span>언더독 역전 찬스</span>
            </button>
            <button
              onClick={() => handleTriggerEvent('buff')}
              className="py-3 bg-gradient-to-r from-yellow-600 to-amber-600 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-md text-slate-950 font-black"
            >
              <Zap className="w-4 h-4 fill-slate-950" />
              <span>전원 2배 버프 (1분)</span>
            </button>
            <button
              onClick={() => handleTriggerEvent('tsunami')}
              className="py-3 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-md"
            >
              <Waves className="w-4 h-4" />
              <span>{currentRoom?.status === 'tsunami' ? '모두 멈춤 해제' : '모두 멈춤 (화면 잠금)'}</span>
            </button>
            <button
              onClick={() => handleTriggerEvent('boss_raid')}
              className="col-span-2 py-3 bg-gradient-to-r from-rose-700 to-red-600 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-md"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>보스 레이드 소환</span>
            </button>
          </div>

          <button
            onClick={() => handleTriggerEvent('finish')}
            className="w-full py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-purple-300 rounded-xl font-black text-sm flex items-center justify-center gap-2 active:scale-95"
          >
            <Trophy className="w-4 h-4 text-purple-400" />
            <span>수업 종료 및 전광판 시상대 발표</span>
          </button>
        </div>

        {/* 📢 핵심 4: 빠른 공지사항 전송 */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-400 flex items-center gap-1.5 uppercase">
              <Send className="w-3.5 h-3.5 text-cyan-400" />
              학생 전체 긴급 공지
            </h3>
            {currentRoom?.announcement && currentRoom.announcement !== 'WHISTLE' && (
              <button
                onClick={handleClearAnnouncement}
                className="min-h-11 px-2 text-sm text-red-400 hover:underline"
              >
                공지 삭제
              </button>
            )}
          </div>

          {/* 프리셋 칩 */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ANNOUNCEMENTS.map((q, idx) => (
              <button
                key={idx}
                onClick={() => handleSendAnnouncement(q)}
                className="px-2.5 py-1.5 min-h-11 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-semibold active:scale-95 border border-slate-700/60"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <input
              type="text"
              placeholder="직접 공지 내용 입력..."
              value={announcementInput}
              onChange={(e) => setAnnouncementInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendAnnouncement(announcementInput)}
              className="flex-1 min-w-0 min-h-11 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
            />
            <button
              onClick={() => handleSendAnnouncement(announcementInput)}
              className="px-4 py-2 min-h-11 bg-cyan-600 hover:bg-cyan-500 rounded-xl font-bold text-sm shrink-0 active:scale-95"
            >
              전송
            </button>
          </div>
        </div>

        {/* 실시간 모둠 순위 미리보기 */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <h3 className="text-sm font-black text-slate-400 mb-2 uppercase">
            실시간 모둠 순위 현황
          </h3>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {rankGroups(roomGroups).map(({ group: g, rank }) => (
              <div key={g.id} className="flex items-center justify-between px-3 py-2 bg-slate-800/60 rounded-xl text-sm">
                <div className="flex items-center gap-2">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center font-black text-sm ${
                    !anyoneScored(roomGroups) ? 'bg-slate-700 text-slate-400' :
                    rank === 1 ? 'bg-yellow-400 text-slate-950' :
                    rank === 2 ? 'bg-slate-300 text-slate-950' :
                    rank === 3 ? 'bg-amber-600 text-white' : 'bg-slate-700 text-slate-400'
                  }`}>
                    {anyoneScored(roomGroups) ? rank : '–'}
                  </span>
                  <span className="font-bold text-slate-200">{g.group_name}</span>
                </div>
                <span className="font-mono font-black text-cyan-400">{g.score}점</span>
              </div>
            ))}
            {roomGroups.length === 0 && (
              <p className="text-center text-sm text-slate-500 py-3">접속한 모둠이 없습니다.</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
