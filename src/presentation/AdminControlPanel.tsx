import { ClassroomScoreReview } from './components/ClassroomScoreReview';
import {LocalQRCode} from './components/LocalQRCode';
import { RecoverClassroom } from './components/admin/RecoverClassroom';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../data/supabase';
import { useGameLogic } from '../application/useGameLogic';
import { createClassroom, classroomError, openClassroomBoard } from '../data/classroomRepository';
import { timeOffset } from '../application/timeSync';
import type { GameRoom, MissionTemplate } from '../domain/types';
import { ShieldAlert, Play, Pause, RotateCcw, Waves, Bug, Plus, Key, Clock, Home, Volume2, Smartphone, Sparkles, CircleHelp } from 'lucide-react';
import { HeaderToolbar } from './components/HeaderToolbar';
import { BackLabel } from './components/BackLabel';
import { TemplateBuilder } from './TemplateBuilder';
import { useGameTimer } from '../application/useGameTimer';
import { useWakeLock } from '../application/useWakeLock';
import { extendedTimeModifier } from '../domain/roomTime';
import { QRCodePanel } from './components/admin/QRCodePanel';
import { QuickStart } from './components/admin/QuickStart';
import { GameIcons as LucideIcons } from './icons';
import { ClassReportModal } from './components/ClassReportModal';
import { buildComprehensiveReportText } from '../application/classReport';
import { draftComments } from '../application/reportDraft';
import {SCREEN} from '../domain/glossary';

const QUIZ_LIST = [
  { question: "다음 중 달리기 전 가장 알맞은 준비운동은?", options: ["가만히 누워있기", "가볍게 걷기와 스트레칭", "전력 질주하기", "물 1리터 원샷하기"], answer: 1, reward: 300 },
  { question: "농구공을 튀기면서 이동하는 기술의 이름은?", options: ["패스", "슈팅", "드리블", "블로킹"], answer: 2, reward: 300 },
  { question: "플랭크 운동은 주로 우리 몸의 어느 부위를 단련할까요?", options: ["코어(복부/허리)", "종아리", "손목", "목"], answer: 0, reward: 300 },
  { question: "다음 중 유산소 운동이 아닌 것은?", options: ["자전거 타기", "수영", "역도(무거운 바벨 들기)", "오래 달리기"], answer: 2, reward: 300 }
];

export const AdminControlPanel = () => {
  const [activeTab, setActiveTab] = useState<'rooms' | 'templates' | 'create_template' | 'treasures'>('rooms');
  const navigate = useNavigate();
  // AI proposals remain separate from classroom mutations until a teacher manually applies them.
  
  // Data
  const [templates, setTemplates] = useState<MissionTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<MissionTemplate | null>(null);
  const [rooms, setRooms] = useState<GameRoom[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('room'));
  
  // Selected Room Data
  const { scores: roomGroups, gameRoom: currentRoom, template: currentTemplate, error: roomError, refresh: refreshRoom } = useGameLogic(selectedRoomId || undefined);
  const [announcementText, setAnnouncementText] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const isWhistling = currentRoom?.announcement === 'WHISTLE';

  const { mins, secs, isDanger, timeLeft } = useGameTimer(currentRoom);
  useWakeLock(activeTab === 'rooms' && !!selectedRoomId); // 수업방 하나를 진행하는 동안만 켜 둔다

  const fetchTemplates = async () => {
    const { data } = await supabase.from('mission_templates').select('*').order('created_at', { ascending: false });
    if (data) setTemplates(data);
  };

  const fetchRooms = async () => {
    const { data } = await supabase.from('game_rooms').select('*').order('created_at', { ascending: false });
    if (data) setRooms(data);
    setRoomsLoaded(true);
  };

  useEffect(() => { void fetchTemplates(); void fetchRooms(); }, []);

  const createRoom = async (templateId: string) => {
    const name = prompt('새로운 방의 이름을 입력하세요', '오늘의 원정대');
    if (!name?.trim()) return;
    try {
      const room = await createClassroom(name, templateId, Array.from({ length: 8 }, (_, index) => (index + 1) + '모둠'));
      await fetchRooms(); setSelectedRoomId(room.id);
    } catch (cause) { alert(classroomError(cause, '방 생성에 실패했습니다.')); }
  };

  const updateRoom = async (updates: Record<string, unknown>) => {
    if (!currentRoom) return false;
    if (updates.active_minigame && typeof updates.active_minigame === 'object') {
      updates.active_minigame = { ...updates.active_minigame, run_id: crypto.randomUUID() };
    }
    const result = await supabase.from('game_rooms').update(updates).eq('id', currentRoom.id).select('id');
    if (result.error || !result.data?.length) { alert('수업 제어에 실패했습니다. 인터넷 연결과 방 상태를 확인해주세요.'); return false; }
    refreshRoom(); return true;
  };

  // --- Room Control Actions ---
  const handleToggleWhistle = async () => {
    if (!currentRoom) return;
    if (isWhistling) {
      await updateRoom({ announcement: null });
    } else {
      await updateRoom({ announcement: 'WHISTLE' });
    }
  };

  const handleStatusChange = async (status: 'playing' | 'paused') => {
    if (!currentRoom) return;
    const updates: Record<string, unknown> = { status };
    if (status === 'playing' && !currentRoom.started_at) updates.started_at = new Date(Date.now() + timeOffset).toISOString();
    if (status === 'paused') { updates.started_at = null; updates.global_time_modifier = timeLeft - 300; }
    await updateRoom(updates);
  };

  const handleTimeModifier = async (amount: number) => {
    if (!currentRoom) return;
    await updateRoom({ global_time_modifier: extendedTimeModifier(currentRoom, amount, Date.now() + timeOffset) });
  };

  const triggerTsunami = async () => {
    if (!currentRoom) return;
    const newStatus = currentRoom.status === 'tsunami' ? 'playing' : 'tsunami';
    await updateRoom({ status: newStatus });
  };

  const sendAnnouncement = async () => {
    if (!currentRoom || !announcementText.trim()) return;
    await updateRoom({ announcement: announcementText.trim() });
  };

  const clearAnnouncement = async () => {
    if (!currentRoom) return;
    setAnnouncementText('');
    await updateRoom({ announcement: null });
  };

  const roomGroupsRef = useRef(roomGroups);
  useEffect(() => {
    roomGroupsRef.current = roomGroups;
  }, [roomGroups]);

  const currentRoomRef = useRef(currentRoom);
  useEffect(() => { currentRoomRef.current = currentRoom; }, [currentRoom]);
  const controlledRoomId = currentRoom?.id;
  useEffect(() => {
    if (!controlledRoomId) return;
    const controllerId = crypto.randomUUID();
    let active = true;
    let working = false;
    const interval = window.setInterval(async () => {
      const room = currentRoomRef.current;
      if (!active || working || !room) return;
      working = true;
      try {
        const lease=await supabase.rpc('claim_classroom_controller',{room_uuid:controlledRoomId,holder_uuid:controllerId});
        if(lease.error || !lease.data) return;
        const isDefenseTimerActive = room.started_at
          ? new Date(room.started_at).getTime() + (1800 + (room.global_time_modifier || 0)) * 1000 > Date.now()
          : true;
        if (room.status === 'defense' && isDefenseTimerActive) await Promise.all(roomGroupsRef.current.map(group => supabase.rpc('increment_classroom_score', { row_id: group.id, amount: -5 })));
        
        // 미니게임 타이머 및 폭탄 자동 정리
        const minigame = room.active_minigame;
        if (minigame) {
          const now = Date.now();
          if (minigame.type === 'bomb' && minigame.explodesAt && now >= minigame.explodesAt) {
            const claimed = await supabase.from('game_rooms').update({ active_minigame: null }).eq('id', controlledRoomId).eq('active_minigame', JSON.stringify(minigame)).select('id');
            if (!claimed.error && claimed.data?.length) {
              const awarded = await supabase.rpc('increment_classroom_score', { row_id: minigame.holderId, amount: -minigame.penalty });
              if (!awarded.error) alert('💥 폭탄이 터졌습니다! 페널티: -' + minigame.penalty + '점');
            }
          } else if (minigame.end_time && now >= minigame.end_time + 3000) {
            await supabase.from('game_rooms').update({ active_minigame: null }).eq('id', controlledRoomId);
          } else if (minigame.target_time && now >= minigame.target_time + 4000) {
            await supabase.from('game_rooms').update({ active_minigame: null }).eq('id', controlledRoomId);
          } else if (minigame.expires_at && now >= minigame.expires_at) {
            await supabase.from('game_rooms').update({ active_minigame: null }).eq('id', controlledRoomId);
          }
        }
      } catch { console.error('수업 이벤트 동기화 실패'); }
      finally { working = false; }
    }, 2000);
    return () => { active = false; clearInterval(interval); };
  }, [controlledRoomId]);

  const sendMinigame = async () => {
    if (!currentRoom) return;
    const randomQuiz = QUIZ_LIST[Math.floor(Math.random() * QUIZ_LIST.length)];
    if (!await updateRoom({ active_minigame: { type: 'quiz', ...randomQuiz, expires_at: Date.now() + 45000 } })) return;
    alert('돌발 퀴즈가 발송되었습니다!');
  };

  const clearMinigame = async () => {
    if (!currentRoom) return;
    await updateRoom({ active_minigame: null });
  };

  const toggleHack = async (groupId: string, isHacked: boolean) => {
    await supabase.from('room_groups').update({ is_hacked: !isHacked }).eq('id', groupId);
    refreshRoom();
  };

  const handleReset = async () => {
    if(!currentRoom) return;
    if(window.confirm('정말 이 방의 데이터를 초기화하시겠습니까?')) {
      await supabase.from('game_rooms').update({ 
        status: 'waiting', 
        global_time_modifier: 0, 
        started_at: null, 
        active_minigame: null, 
        announcement: null,
        boss_hp: null,
        boss_max_hp: null,
        flash_sale: false
      }).eq('id', currentRoom.id);
      await supabase.rpc('reset_group_scores', { room_uuid: currentRoom.id });
      refreshRoom();
    }
  };

  const handleEndGame = async () => {
    if(!currentRoom) return;
    if(window.confirm('정말 게임을 종료하고 결과 발표 화면을 띄우시겠습니까? 모든 참가자의 조작이 멈추고 시상식 화면으로 넘어갑니다.')) {
      await updateRoom({ status: 'finished' });
    }
  };

  // #5 수업 리포트와 생활기록부 문장 초안을 글 파일로 저장. 문장 초안 창에서 고른 수준·이름·고친 글을 그대로 담는다.
  const generateReport = () => {
    if (!currentRoom || roomGroups.length === 0) {
      alert('저장할 모둠 점수나 수업 데이터가 없습니다.');
      return;
    }
    const missions = currentTemplate?.buttons;
    const reportText = buildComprehensiveReportText(currentRoom, roomGroups, undefined, undefined, missions, draftComments(roomGroups, missions));
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `수업리포트_문장초안_${dateStr}_${currentRoom.name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // #8 모둠 대전 미니게임 발동
  const triggerTeamBattle = async () => {
    if (!currentRoom) return;
    const battleDuration = 600; // 신체 놀이 준비·연습을 위한 여유 시간
    const endTime = Date.now() + battleDuration * 1000;
    if (!await updateRoom({
      active_minigame: { type: 'fitness', end_time: endTime, duration: battleDuration, expires_at: endTime + 4000 }
    })) return;
    alert(`🧭 모둠 신체 놀이가 시작되었습니다!\n기기를 거치하고 연습부터 진행하세요. 최대 10분 동안 열어 둡니다.`);
  };

  const handleCleanupRooms = async () => {
    if (!window.confirm('정말 24시간이 지난 오래된 방들을 모두 삭제하시겠습니까? (이 작업은 되돌릴 수 없습니다)')) return;
    
    try {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { error } = await supabase.from('game_rooms').delete().lt('created_at', yesterday);
      if (error) throw error;
      
      alert('오래된 방 정리가 완료되었습니다.');
      fetchRooms();
      if (selectedRoomId) {
        const stillExists = rooms.find(r => r.id === selectedRoomId && new Date(r.created_at || '').getTime() > new Date(yesterday).getTime());
        if (!stillExists) setSelectedRoomId(null);
      }
    } catch (err) {
      console.error(err);
      alert('방 정리 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="teacher-admin min-h-[100dvh] bg-slate-50 text-slate-900 p-6 md:p-10 font-sans pb-20">
      <div className="max-w-4xl mx-auto space-y-6 relative">
        <HeaderToolbar><button className="icon-toolbar-action" type="button" title="처음으로" onClick={() => navigate('/')}><Home aria-hidden="true"/><BackLabel name="처음으로"/></button><button className="icon-toolbar-action" type="button" title="이용 안내" onClick={() => navigate('/manual')}><CircleHelp aria-hidden="true"/><span>이용 안내</span></button></HeaderToolbar>
        <RecoverClassroom onRecovered={id=>{void fetchRooms();setSelectedRoomId(id);}}/><button className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl px-5 py-3 font-bold" onClick={() => navigate('/teacher-ai')}>✦ 수업 준비실 · 활동 추천 / 난이도 / 지도안</button>
        {selectedRoomId && roomError && <div role="alert" className="p-4 bg-rose-50 text-rose-700 rounded-xl">{roomError} <button onClick={refreshRoom} className="font-bold underline">다시 시도</button></div>}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10 mb-8">
          <h1 className="text-3xl font-black flex items-center gap-3 text-[color:var(--ui-action,var(--forest-accent,#566d4d))]">
            <ShieldAlert className="w-10 h-10 text-[color:var(--ui-action,var(--forest-accent,#566d4d))]" /> 땀방울 원정대 - 교사 제어 패널
          </h1>
        </div>

        {activeTab !== 'create_template' && (
          <div className="flex gap-4 border-b border-slate-300 pb-2 mb-6 overflow-x-auto">
            <button onClick={() => setActiveTab('rooms')} className={`shrink-0 font-bold px-4 py-2 ${activeTab === 'rooms' ? 'text-[color:var(--ui-action,var(--forest-accent,#566d4d))] border-b-2 border-[var(--ui-action,var(--forest-accent,#566d4d))]' : 'text-slate-500 hover:text-slate-700'}`}>방 관리 (Rooms)</button>
            <button onClick={() => setActiveTab('templates')} className={`shrink-0 font-bold px-4 py-2 ${activeTab === 'templates' ? 'text-[color:var(--ui-action,var(--forest-accent,#566d4d))] border-b-2 border-[var(--ui-action,var(--forest-accent,#566d4d))]' : 'text-slate-500 hover:text-slate-700'}`}>템플릿 관리</button>
            <button onClick={() => setActiveTab('treasures')} className={`shrink-0 font-bold px-4 py-2 ${activeTab === 'treasures' ? 'text-[color:var(--ui-action,var(--forest-accent,#566d4d))] border-b-2 border-[var(--ui-action,var(--forest-accent,#566d4d))]' : 'text-slate-500 hover:text-slate-700'}`}>보물 QR 생성</button>
          </div>
        )}

        {activeTab === 'create_template' && (
          <TemplateBuilder 
            initialTemplate={editingTemplate}
            onBack={() => {
              setEditingTemplate(null);
              setActiveTab('templates');
            }} 
            onSuccess={() => {
              fetchTemplates();
              setEditingTemplate(null);
              setActiveTab('templates');
            }} 
          />
        )}

        {activeTab === 'templates' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-slate-600">등록된 템플릿 목록입니다. 이 템플릿들을 기반으로 새로운 방을 만들 수 있습니다.</p>
              <button onClick={() => { setEditingTemplate(null); setActiveTab('create_template'); }} className="px-4 py-2 bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-lg font-bold flex items-center gap-2">
                <Plus className="w-4 h-4"/> 새 템플릿 만들기
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates.map(t => (
                <div key={t.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">{t.name}</h3>
                      <p className="text-sm text-slate-500 mt-1">버튼 개수: {t.buttons.length}개</p>
                    </div>
                    <button 
                      onClick={() => { setEditingTemplate(t); setActiveTab('create_template'); }} 
                      className="text-sm bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-lg border border-slate-300 transition-colors"
                    >
                      수정
                    </button>
                  </div>
                  <button onClick={() => createRoom(t.id)} className="w-full py-2 bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-lg font-bold flex items-center justify-center gap-2">
                    <Plus className="w-4 h-4"/> 이 템플릿으로 새 방 파기
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'treasures' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <p className="text-slate-600">
                인쇄용 보물 QR 코드를 생성합니다. 화면에 띄우거나 인쇄하여 학생들에게 찾게 하세요.
              </p>
              <button onClick={() => window.print()} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold flex items-center gap-2">
                <LucideIcons.Printer className="w-4 h-4"/> 이 화면 인쇄하기
              </button>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6 print:grid-cols-3">
              {[
                { id: 'TREASURE_SCORE_500', name: '보물상자 (500점)', color: 'text-yellow-600' },
                { id: 'TREASURE_SCORE_1000', name: '대박 보물 (1000점)', color: 'text-orange-600' },
                { id: 'TREASURE_ITEM_DOUBLE', name: '점수 2배 물약', color: 'text-[color:var(--ui-action,var(--forest-accent,#566d4d))]' },
                { id: 'TREASURE_ITEM_COOLDOWN', name: '쿨다운 감소', color: 'text-[color:var(--ui-action,var(--forest-accent,#566d4d))]' },
                { id: 'TREASURE_ITEM_BONUS', name: '보너스 요정', color: 'text-pink-600' },
                { id: 'TREASURE_BOMB_DEFUSE', name: '해킹 복구 킷', color: 'text-[color:var(--ui-action,var(--forest-accent,#566d4d))]' },
              ].map(treasure => (
                <div key={treasure.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center text-center">
                  <h3 className={`font-black text-lg mb-2 ${treasure.color}`}>{treasure.name}</h3>
                  <LocalQRCode value={treasure.id} alt={treasure.name} className="w-32 h-32 mb-2"/>
                  <p className="text-sm text-slate-400 break-all">{treasure.id}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'rooms' && !selectedRoomId && (
          <div className="space-y-4">
            <QuickStart templates={templates} onRoomCreated={(id) => setSelectedRoomId(id)} onRefresh={fetchRooms} />
            <h2 className="text-xl font-bold">진행 중인 방 목록</h2>
            {!roomsLoaded ? <p role="status" aria-live="polite" className="text-slate-600">방 목록을 불러오는 중…</p> : !rooms.length && <p className="text-slate-600">아직 만든 방이 없어요. 위에서 새 방을 만들어 보세요.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rooms.map(r => (
                <div key={r.id} className="bg-white shadow-sm p-5 rounded-xl border border-slate-200 hover:border-cyan-500 transition-colors">
                  {/* 키보드로도 고를 수 있게 방 정보 전체를 단추로 둔다. */}
                  <button type="button" onClick={() => setSelectedRoomId(r.id)} className="block w-full text-left rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-action,var(--forest-accent,#566d4d))]" aria-label={`${r.name} 방 열기`}>
                    <h3 className="font-bold text-xl mb-1 flex items-center gap-2 text-slate-900"><Key className="w-5 h-5 text-yellow-500" aria-hidden="true"/> {r.name}</h3>
                    <p className="text-slate-700 font-bold">모둠 비밀번호는 방을 열면 보여요</p>
                    <p className="text-sm text-slate-500 mt-2">상태: {r.status}</p>
                  </button>
                  <div className="flex gap-2 mt-3">
                    <button type="button" onClick={() => { void openClassroomBoard(r.id); }} className="min-h-[44px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-sm font-bold border border-slate-200 flex items-center gap-1">
                      <LucideIcons.Monitor className="w-4 h-4" /> TV 점수판
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-8 flex justify-end border-t border-slate-200 pt-6">
                <button 
                  onClick={handleCleanupRooms}
                  className="px-4 py-2 bg-slate-100 text-slate-500 hover:bg-red-50 hover:text-red-500 rounded-lg text-sm font-bold border border-slate-200 transition-colors flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" /> 오래된 방 데이터 정리 (24시간 경과)
                </button>
              </div>
          </div>
        )}

        {selectedRoomId&&currentRoom&&<ClassroomScoreReview roomId={currentRoom.id} finished={currentRoom.status==='finished'}/>}
        {activeTab === 'rooms' && selectedRoomId && currentRoom && (
          <div className="space-y-6">
            <button onClick={() => setSelectedRoomId(null)} className="text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-bold hover:underline mb-4 inline-block">&larr; 방 목록으로 돌아가기</button>
            
            <div className="bg-white shadow-sm p-4 rounded-xl flex flex-wrap justify-between items-center gap-3 border border-slate-200">
              <div>
                <h2 className="text-2xl font-black text-slate-900">{currentRoom.name}</h2>
                <p className="text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-bold mt-1">{SCREEN.join}: 아래 모둠 비밀번호 또는 QR</p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => setShowReportModal(true)} className="px-4 py-2 bg-gradient-to-r from-[var(--ui-action,var(--forest-accent,#566d4d))] to-[var(--ui-action,var(--forest-accent,#566d4d))] hover:from-indigo-500 hover:to-indigo-600 text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-lg font-bold text-sm flex items-center gap-2 shadow-sm transition-all active:scale-95">
                  <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" /> 📝 생활기록부 문장 초안과 리포트
                </button>
                <button onClick={() => window.open(`/remote/${currentRoom.id}`, '_blank')} className="px-4 py-2 bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-lg font-bold text-sm flex items-center gap-2 shadow-sm transition-colors">
                  <Smartphone className="w-4 h-4" /> 📱 모바일 리모컨
                </button>
                <button onClick={() => void openClassroomBoard(currentRoom.id)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold text-sm flex items-center gap-2 shadow-sm transition-colors">
                  <LucideIcons.Monitor className="w-4 h-4" /> 🖥️ TV 점수판 열기
                </button>
              </div>
            </div>

            {/* 🚨 핵심: 원터치 호루라기/휘슬 버튼 */}
            <div className="bg-white shadow-sm p-4 rounded-xl border border-slate-200">
              <button
                onClick={handleToggleWhistle}
                className={`w-full py-4 px-6 rounded-2xl font-black text-lg flex items-center justify-center gap-3 transition-all shadow-md border-2 active:scale-[0.99] ${
                  isWhistling
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300 animate-pulse shadow-amber-500/30'
                    : 'bg-red-600 hover:bg-red-500 text-white border-red-400 shadow-red-600/30'
                }`}
              >
                <Volume2 className="w-6 h-6 animate-bounce" />
                <span>{isWhistling ? '🚨 호루라기 울림 중! (클릭하여 집중 해제 및 게임 재개)' : '🚨 원터치 호루라기! (전체 학생 화면 즉시 정지 & 집중)'}</span>
              </button>
            </div>

            {/* 모둠별 QR코드 생성 패널 */}
            <QRCodePanel currentRoom={currentRoom} roomGroups={roomGroups} />

            {/* #5 수업 리포트·생활기록부 문장 초안 & #8 모둠 대전 버튼 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button onClick={() => setShowReportModal(true)} className="py-3 px-4 bg-gradient-to-r from-[var(--ui-action,var(--forest-accent,#566d4d))] to-[var(--ui-action,var(--forest-accent,#566d4d))] hover:from-indigo-500 hover:to-indigo-600 text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95">
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                <span>📝 생활기록부 문장 초안 열기</span>
              </button>
              <button onClick={generateReport} className="py-3 px-4 bg-gradient-to-r from-[var(--ui-action,var(--forest-accent,#566d4d))] to-[var(--ui-action,var(--forest-accent,#566d4d))] hover:from-emerald-500 hover:to-teal-500 text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl font-bold flex items-center justify-center gap-2 shadow-md transition-all">
                📋 리포트 텍스트 다운로드
              </button>
              <button onClick={triggerTeamBattle} disabled={currentRoom.status !== 'playing'} className="py-3 px-4 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                🧭 모둠 신체 놀이 열기
              </button>
            </div>

            <div className="bg-white shadow-sm p-4 rounded-xl border border-slate-200">
              <h2 className="text-lg font-bold text-slate-700 mb-2">실시간 라이브 공지 발송</h2>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={announcementText}
                  onChange={e => setAnnouncementText(e.target.value)}
                  placeholder="학생들 기기 상단에 띄울 공지사항을 입력하세요..."
                  className="flex-1 border border-slate-300 rounded-lg px-4 py-2 focus:outline-none focus:border-[var(--ui-action,var(--forest-accent,#566d4d))]"
                  onKeyDown={e => e.key === 'Enter' && sendAnnouncement()}
                />
                <button 
                  onClick={sendAnnouncement}
                  className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] px-6 py-2 rounded-lg font-bold transition-colors"
                >
                  공지 띄우기
                </button>
                <button 
                  onClick={clearAnnouncement}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-4 py-2 rounded-lg font-bold border border-slate-200 transition-colors"
                >
                  공지 내리기
                </button>
              </div>
              {currentRoom.announcement && (
                <div className="mt-3 p-3 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] border border-[var(--ui-line,var(--forest-line,#d8d6cc))] rounded-lg flex items-center justify-between">
                  <p className="text-sm text-[color:var(--ui-ink,var(--forest-ink,#303d35))] font-bold">
                    📢 현재 공지 중: <span className="font-normal">{currentRoom.announcement}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Phase 1 Minigames Panel */}
            <div className="bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] shadow-sm p-4 rounded-xl border border-[var(--ui-line,var(--forest-line,#d8d6cc))] mb-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold text-[color:var(--ui-ink,var(--forest-ink,#303d35))] flex items-center gap-2">
                  <LucideIcons.Gamepad2 className="w-5 h-5" /> 단체 숏폼 미니게임 (Phase 1)
                </h2>
                {currentRoom.active_minigame && ['red_green','one_leg','exp-tablet-31'].includes(currentRoom.active_minigame.type) && (
                  <span className="px-3 py-1 bg-emerald-200 text-[color:var(--ui-ink,var(--forest-ink,#303d35))] text-sm font-bold rounded-full animate-pulse">
                    미니게임 진행 중!
                  </span>
                )}
              </div>
              <p className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] mb-4">준비·연습부터 진행하는 신체 놀이를 열어요. 기기는 거치하고, 종료는 직접 확인해요.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'red_green', expires_at: Date.now() + 600000 } })}
                  className="bg-orange-600 hover:bg-orange-500 text-white px-4 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1"
                >
                  <LucideIcons.Flame className="w-5 h-5" /> 신호등 걷고 멈추기
                </button>
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'one_leg', expires_at: Date.now() + 600000 } })}
                  className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] px-4 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1"
                >
                  <LucideIcons.Footprints className="w-5 h-5" /> 한 발 등대 서기
                </button>
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'exp-tablet-31', expires_at: Date.now() + 600000 } })}
                  className="bg-red-600 hover:bg-red-500 text-white px-4 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1"
                >
                  <LucideIcons.Grab className="w-5 h-5" /> 천으로 함께 공 운반
                </button>
              </div>
              <div className="flex justify-end mt-2">
                <button 
                  onClick={clearMinigame}
                  className="bg-white hover:bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] px-4 py-2 rounded-lg font-bold border border-[var(--ui-line,var(--forest-line,#d8d6cc))] transition-colors text-sm"
                >
                  미니게임 강제 종료
                </button>
              </div>
            </div>

            {/* Phase 2 Minigames Panel */}
            <div className="bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] shadow-sm p-4 rounded-xl border border-[var(--ui-line,var(--forest-line,#d8d6cc))] mb-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold text-[color:var(--ui-ink,var(--forest-ink,#303d35))] flex items-center gap-2">
                  <LucideIcons.Brain className="w-5 h-5" /> 집중력 및 감각 미니게임 (Phase 2)
                </h2>
                {currentRoom.active_minigame && ['shake', 'number_grid', 'memory', 'stopwatch'].includes(currentRoom.active_minigame.type) && (
                  <span className="px-3 py-1 bg-cyan-200 text-[color:var(--ui-ink,var(--forest-ink,#303d35))] text-sm font-bold rounded-full animate-pulse">
                    미니게임 진행 중!
                  </span>
                )}
              </div>
              <p className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] mb-4">기억·시간 감각과 실제 이동을 연결하는 신체 놀이예요. 준비와 연습을 마친 뒤 진행해요.</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'fitness', expires_at: Date.now() + 600000 } })}
                  className="bg-yellow-600 hover:bg-yellow-500 text-white px-3 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1 text-sm"
                >
                  <LucideIcons.BatteryCharging className="w-5 h-5" /> 세 동작 골라 코스 만들기
                </button>
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'zigzag', expires_at: Date.now() + 600000 } })}
                  className="bg-red-600 hover:bg-red-500 text-white px-3 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1 text-sm"
                >
                  <LucideIcons.ShieldAlert className="w-5 h-5" /> 막힌 길 피해 가기
                </button>
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'memory', expires_at: Date.now() + 600000 } })}
                  className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] px-3 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1 text-sm"
                >
                  <LucideIcons.Brain className="w-5 h-5" /> 모양 순서 기억해 걷기
                </button>
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'stopwatch', expires_at: Date.now() + 600000 } })}
                  className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] px-3 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1 text-sm"
                >
                  <LucideIcons.Timer className="w-5 h-5" /> 시간 느끼며 걷기
                </button>
              </div>
              <div className="flex justify-end mt-2">
                <button 
                  onClick={clearMinigame}
                  className="bg-white hover:bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] px-4 py-2 rounded-lg font-bold border border-[var(--ui-line,var(--forest-line,#d8d6cc))] transition-colors text-sm"
                >
                  미니게임 강제 종료
                </button>
              </div>
            </div>

            {/* Phase 3 Minigames Panel */}
            <div className="bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] shadow-sm p-4 rounded-xl border border-[var(--ui-line,var(--forest-line,#d8d6cc))] mb-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold text-[color:var(--ui-ink,var(--forest-ink,#303d35))] flex items-center gap-2">
                  <LucideIcons.Sparkles className="w-5 h-5" /> 마무리 신체 놀이 (Phase 3)
                </h2>
                {currentRoom.active_minigame && ['fate_card','whack_a_mole','scream','target','red_green','campfire-breath','breath-pacer-478'].includes(currentRoom.active_minigame.type) && (
                  <span className="px-3 py-1 bg-purple-200 text-[color:var(--ui-ink,var(--forest-ink,#303d35))] text-sm font-bold rounded-full animate-pulse">
                    미니게임 진행 중!
                  </span>
                )}
              </div>
              <p className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] mb-4">도구와 몸으로 참여하고 실제 수행 뒤 결과를 직접 확인하는 미션이에요.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'target', expires_at: Date.now() + 600000 } })}
                  className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white px-4 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1 text-sm"
                >
                  <LucideIcons.Dices className="w-5 h-5" /> 표적 보급 미션
                </button>
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'plank', expires_at: Date.now() + 600000 } })}
                  className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] px-4 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1 text-sm"
                >
                  <LucideIcons.Shield className="w-5 h-5" /> 벽 짚고 버티기
                </button>
                <button 
                  onClick={async () => await updateRoom({ active_minigame: { type: 'breath-pacer-478', expires_at: Date.now() + 600000 } })}
                  className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] px-4 py-3 rounded-xl font-black transition-colors shadow-sm flex flex-col items-center gap-1 text-sm"
                >
                  <LucideIcons.Wind className="w-5 h-5" /> 편한 숨 쉼터
                </button>
              </div>
              <div className="flex justify-end mt-2">
                <button 
                  onClick={clearMinigame}
                  className="bg-white hover:bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] px-4 py-2 rounded-lg font-bold border border-[var(--ui-line,var(--forest-line,#d8d6cc))] transition-colors text-sm"
                >
                  미니게임 강제 종료
                </button>
              </div>
            </div>

            <div className="bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] shadow-sm p-4 rounded-xl border border-[var(--ui-line,var(--forest-line,#d8d6cc))] mb-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold text-[color:var(--ui-ink,var(--forest-ink,#303d35))] flex items-center gap-2">
                  <LucideIcons.Gamepad2 className="w-5 h-5" /> 돌발 팝업 게임 (퀴즈) 발송
                </h2>
                {currentRoom.active_minigame && (currentRoom.active_minigame.type === 'quiz' || (!currentRoom.active_minigame.type && currentRoom.active_minigame.question)) && (
                  <span className="px-3 py-1 bg-indigo-200 text-[color:var(--ui-ink,var(--forest-ink,#303d35))] text-sm font-bold rounded-full animate-pulse">
                    퀴즈 진행 중!
                  </span>
                )}
              </div>
              <p className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] mb-4">버튼을 누르면 학생들 화면을 덮는 객관식 퀴즈 팝업이 나타납니다. (정답 모둠 300점 획득)</p>
              <div className="flex gap-2">
                <button 
                  onClick={sendMinigame}
                  className="bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] px-6 py-3 rounded-xl font-black transition-colors shadow-sm flex items-center gap-2"
                >
                  <LucideIcons.Send className="w-5 h-5" /> 랜덤 체육 퀴즈 발송
                </button>
                <button 
                  onClick={clearMinigame}
                  className="bg-white hover:bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] px-4 py-3 rounded-xl font-bold border border-[var(--ui-line,var(--forest-line,#d8d6cc))] transition-colors"
                >
                  강제 종료 / 내리기
                </button>
              </div>
            </div>

            <div className="bg-red-50 shadow-sm p-4 rounded-xl border border-red-200 mt-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold text-red-900 flex items-center gap-2">
                  <LucideIcons.Bomb className="w-5 h-5" /> 스마트폰 릴레이 폭탄 돌리기
                </h2>
                {currentRoom.active_minigame?.type === 'bomb' && (
                  <span className="px-3 py-1 bg-red-200 text-red-800 text-sm font-bold rounded-full animate-pulse">
                    폭탄 돌아가는 중!
                  </span>
                )}
              </div>
              <p className="text-sm text-red-700 mb-4">임의의 한 조에게 폭탄이 떨어집니다! 미션을 완료해서 다른 조로 폭탄을 넘겨야 합니다. 터지면 점수가 깎입니다.</p>
              <div className="flex gap-2">
                <button 
                  onClick={async () => {
                    if (roomGroups.length < 2) return alert('폭탄 돌리기를 하려면 최소 2개 조 이상이 필요합니다!');
                    const randomGroup = roomGroups[Math.floor(Math.random() * roomGroups.length)];
                    const bombData = {
                      type: 'bomb',
                      holderId: randomGroup.id,
                      explodesAt: Date.now() + 60000,
                      penalty: 500
                    };
                    await updateRoom({ active_minigame: bombData });
                  }}
                  className="bg-red-600 hover:bg-red-500 text-white px-6 py-3 rounded-xl font-black transition-colors shadow-sm flex items-center gap-2"
                >
                  <LucideIcons.Bomb className="w-5 h-5" /> 60초 타이머 폭탄 투하
                </button>
                <button 
                  onClick={clearMinigame}
                  className="bg-white hover:bg-red-100 text-red-600 px-4 py-3 rounded-xl font-bold border border-red-200 transition-colors"
                >
                  강제 해체
                </button>
              </div>
            </div>
            <div className="bg-orange-50 shadow-sm p-4 rounded-xl border border-orange-200 mt-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold text-orange-900 flex items-center gap-2">
                  <LucideIcons.Swords className="w-5 h-5" /> 보스 레이드 (학급 전체 협동)
                </h2>
                {currentRoom.status === 'boss_raid' && (
                  <span className="px-3 py-1 bg-orange-200 text-orange-800 text-sm font-bold rounded-full animate-pulse">
                    레이드 진행 중! (HP: {currentRoom.boss_hp}/{currentRoom.boss_max_hp})
                  </span>
                )}
              </div>
              <p className="text-sm text-orange-700 mb-4">레이드를 시작하면 학생들이 미션을 수행할 때마다 보스 체력이 깎입니다. 0이 되면 전원에게 보상이 지급됩니다.</p>
              <div className="flex gap-2">
                <button 
                  onClick={async () => {
                    const hpStr = window.prompt('보스의 체력을 입력하세요 (예: 10000)', '10000');
                    const hp = parseInt(hpStr || '0', 10);
                    if (hp > 0) {
                      await updateRoom({ status: 'boss_raid', boss_hp: hp, boss_max_hp: hp });
                    }
                  }}
                  className="bg-orange-600 hover:bg-orange-500 text-white px-6 py-3 rounded-xl font-black transition-colors shadow-sm flex items-center gap-2"
                >
                  <LucideIcons.Swords className="w-5 h-5" /> 레이드 시작
                </button>
                <button 
                  onClick={async () => {
                    await updateRoom({ status: 'playing', boss_hp: null, boss_max_hp: null });
                  }}
                  className="bg-white hover:bg-orange-100 text-orange-600 px-4 py-3 rounded-xl font-bold border border-orange-200 transition-colors"
                >
                  종료
                </button>
              </div>
            </div>

            <div className="bg-yellow-50 shadow-sm p-4 rounded-xl border border-yellow-200 mt-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold text-yellow-900 flex items-center gap-2">
                  <LucideIcons.Tags className="w-5 h-5" /> 상점 플래시 세일 (50% 할인)
                </h2>
                {currentRoom.flash_sale && (
                  <span className="px-3 py-1 bg-yellow-200 text-yellow-800 text-sm font-bold rounded-full animate-pulse">
                    세일 진행 중!
                  </span>
                )}
              </div>
              <p className="text-sm text-yellow-700 mb-4">상점의 모든 아이템 가격이 50% 할인되며, 학생들에게 알림이 갑니다.</p>
              <div className="flex gap-2">
                <button 
                  onClick={async () => {
                    await updateRoom({ flash_sale: !currentRoom.flash_sale });
                  }}
                  className={`px-6 py-3 rounded-xl font-black transition-colors shadow-sm flex items-center gap-2 ${currentRoom.flash_sale ? 'bg-yellow-600 hover:bg-yellow-500 text-white' : 'bg-white border border-yellow-300 text-yellow-700 hover:bg-yellow-100'}`}
                >
                  <LucideIcons.Zap className="w-5 h-5" /> {currentRoom.flash_sale ? '플래시 세일 종료' : '플래시 세일 시작'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 통제 영역 */}
              <div className="bg-white/90 p-6 rounded-2xl border border-slate-200 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-bold text-slate-700">방 상태 통제</h2>
                    <div className={`flex items-center gap-2 font-mono text-xl font-bold px-3 py-1.5 rounded-lg border shadow-sm ${isDanger ? 'bg-red-50 text-red-600 border-red-200 animate-pulse' : 'bg-white text-slate-900 border-slate-200'}`}>
                      <Clock className="w-5 h-5" /> {mins}:{secs}
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex-1 flex flex-col gap-2">
                      <button onClick={triggerTsunami} className={`flex-1 py-3 px-2 flex flex-col items-center justify-center gap-1 rounded-xl font-bold transition-all ${currentRoom.status === 'tsunami' ? 'bg-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] shadow-[0_0_20px_rgba(37,99,235,0.4)] animate-pulse' : 'bg-slate-100 border border-slate-300 text-slate-600 hover:bg-slate-200'}`}>
                        <Waves className="w-6 h-6 mb-1" />
                        <span className="text-sm">{currentRoom.status === 'tsunami' ? '모두 멈춤 해제' : '모두 멈춤'}</span>
                        {currentRoom.status !== 'tsunami' && <span className="text-sm font-normal opacity-70 mt-0.5 text-center leading-tight">학생 기기 조작 잠금<br/>(집중/통제용)</span>}
                      </button>
                      <button onClick={async () => {
                        if (currentRoom.status === 'boss_raid') {
                          await updateRoom({ status: 'playing', boss_hp: null, boss_max_hp: null });
                        } else {
                          await updateRoom({ status: 'boss_raid', boss_hp: 10000, boss_max_hp: 10000 });
                        }
                      }} className={`flex-1 py-3 px-2 flex flex-col items-center justify-center gap-1 rounded-xl font-bold transition-all ${currentRoom.status === 'boss_raid' ? 'bg-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] shadow-[0_0_20px_rgba(147,51,234,0.4)] animate-pulse' : 'bg-slate-100 border border-slate-300 text-slate-600 hover:bg-slate-200'}`}>
                        <LucideIcons.Swords className="w-6 h-6 mb-1" />
                        <span className="text-sm">{currentRoom.status === 'boss_raid' ? '보스 레이드 종료' : '보스 레이드 시작!'}</span>
                        {currentRoom.status !== 'boss_raid' && <span className="text-sm font-normal opacity-70 mt-0.5 text-center leading-tight">반 전체가 협동하여<br/>거대 보스 처치</span>}
                      </button>
                      <button onClick={async () => {
                        if (currentRoom.status === 'mafia') {
                          await updateRoom({ status: 'playing' });
                          await supabase.from('room_groups').update({ spy_device_id: null }).eq('room_id', currentRoom.id);
                        } else {
                          await updateRoom({ status: 'mafia' });
                        }
                      }} className={`flex-1 py-3 px-2 flex flex-col items-center justify-center gap-1 rounded-xl font-bold transition-all ${currentRoom.status === 'mafia' ? 'bg-red-900 text-red-100 shadow-[0_0_20px_rgba(153,27,27,0.4)] animate-pulse' : 'bg-slate-100 border border-slate-300 text-slate-600 hover:bg-slate-200'}`}>
                        <LucideIcons.UserX className="w-6 h-6 mb-1" />
                        <span className="text-sm">{currentRoom.status === 'mafia' ? '마피아 게임 종료' : '스파이/마피아 발동'}</span>
                        {currentRoom.status !== 'mafia' && <span className="text-sm font-normal opacity-70 mt-0.5 text-center leading-tight">조별 1명씩 남몰래<br/>점수를 깎는 스파이 지정</span>}
                      </button>
                    </div>
                    
                    <div className="flex-1 flex flex-col gap-2">
                      <button onClick={async () => {
                        const newStatus = currentRoom.status === 'time_attack' ? 'playing' : 'time_attack';
                        await updateRoom({ status: newStatus });
                      }} className={`flex-1 py-3 px-2 flex flex-col items-center justify-center gap-1 rounded-xl font-bold transition-all ${currentRoom.status === 'time_attack' ? 'bg-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] shadow-[0_0_20px_rgba(16,185,129,0.4)] animate-pulse' : 'bg-slate-100 border border-slate-300 text-slate-600 hover:bg-slate-200'}`}>
                        <Clock className="w-6 h-6 mb-1" />
                        <span className="text-sm">{currentRoom.status === 'time_attack' ? '타임어택 종료' : '타임어택 모드'}</span>
                        {currentRoom.status !== 'time_attack' && <span className="text-sm font-normal opacity-70 mt-0.5 text-center leading-tight">제한시간 내<br/>최고 점수 도달 경쟁</span>}
                      </button>
                      <button onClick={async () => {
                        const newStatus = currentRoom.status === 'defense' ? 'playing' : 'defense';
                        await updateRoom({ status: newStatus });
                      }} className={`flex-1 py-3 px-2 flex flex-col items-center justify-center gap-1 rounded-xl font-bold transition-all ${currentRoom.status === 'defense' ? 'bg-orange-600 text-white shadow-[0_0_20px_rgba(234,88,12,0.4)] animate-pulse' : 'bg-slate-100 border border-slate-300 text-slate-600 hover:bg-slate-200'}`}>
                        <ShieldAlert className="w-6 h-6 mb-1" />
                        <span className="text-sm">{currentRoom.status === 'defense' ? '방어전 종료' : '진지 방어전 시작'}</span>
                        {currentRoom.status !== 'defense' && <span className="text-sm font-normal opacity-70 mt-0.5 text-center leading-tight">1초마다 조 점수가<br/>자동으로 깎임 (생존)</span>}
                      </button>
                    </div>
                    <div className="flex-1 flex flex-col justify-center gap-2">
                      <button onClick={() => handleStatusChange('playing')} className={`py-3 flex items-center justify-center gap-2 rounded-xl font-bold transition-all ${currentRoom.status === 'playing' ? 'bg-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                        <Play className="w-5 h-5" /> 타이머 시작
                      </button>
                      <button onClick={() => handleStatusChange('paused')} className={`py-3 flex items-center justify-center gap-2 rounded-xl font-bold transition-all ${currentRoom.status === 'paused' ? 'bg-yellow-500 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                        <Pause className="w-5 h-5" /> 일시 정지
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <p className="text-sm text-slate-500 font-bold mb-2">타이머 시간 조절 (현재 시간에 추가/차감)</p>
                  <div className="grid grid-cols-5 gap-2 w-full">
                    <button onClick={() => handleTimeModifier(-60)} className="py-2.5 bg-red-50 text-red-600 rounded-lg font-bold border border-red-200 text-sm hover:bg-red-100 transition-colors">-1분</button>
                    <button onClick={() => handleTimeModifier(-30)} className="py-2.5 bg-red-50 text-red-600 rounded-lg font-bold border border-red-200 text-sm hover:bg-red-100 transition-colors">-30초</button>
                    <button onClick={() => handleTimeModifier(30)} className="py-2.5 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] rounded-lg font-bold border border-[var(--ui-line,var(--forest-line,#d8d6cc))] text-sm hover:bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] transition-colors">+30초</button>
                    <button onClick={() => handleTimeModifier(60)} className="py-2.5 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] rounded-lg font-bold border border-[var(--ui-line,var(--forest-line,#d8d6cc))] text-sm hover:bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] transition-colors">+1분</button>
                    <button onClick={() => handleTimeModifier(300)} className="py-2.5 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] rounded-lg font-bold border border-[var(--ui-line,var(--forest-line,#d8d6cc))] text-sm hover:bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] transition-colors">+5분</button>
                  </div>
                </div>
              </div>

              {/* 모둠 통제 보드 */}
              <div className="bg-white/90 p-6 rounded-2xl border border-slate-200 shadow-xl">
                <h2 className="text-lg font-bold text-slate-700 mb-4">접속한 모둠 ({roomGroups.length}팀)</h2>
                <div className="grid grid-cols-2 gap-4">
                  {roomGroups.map(s => (
                    <div key={s.id} className={`p-4 rounded-xl border flex flex-col items-center gap-2 ${s.is_hacked ? 'bg-red-50 border-red-300 animate-pulse' : 'bg-slate-50 border-slate-300'}`}>
                      <div className="flex justify-between w-full items-center">
                        <span className="font-bold text-slate-900">{s.group_name}</span>
                      </div>
                      <div className="text-2xl font-mono font-black text-[color:var(--ui-action,var(--forest-accent,#566d4d))]">{s.score}</div>
                      <div className="flex gap-2 w-full mt-2">
                        <button onClick={() => toggleHack(s.id, !!s.is_hacked)} className={`flex-1 py-1.5 rounded text-sm font-bold flex items-center justify-center gap-1 ${s.is_hacked ? 'bg-red-500 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'}`}>
                          <Bug className="w-4 h-4" /> {s.is_hacked ? '해킹 해제' : '해킹 침투'}
                        </button>
                      </div>
                    </div>
                  ))}
                  {roomGroups.length === 0 && <p className="text-slate-500 col-span-2">아직 접속한 모둠이 없습니다.</p>}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button onClick={handleEndGame} className="px-6 py-4 bg-yellow-500 hover:bg-yellow-400 text-yellow-900 font-black text-lg rounded-xl w-full flex justify-center items-center gap-2 transition-colors shadow-lg border border-yellow-400 animate-pulse">
                <LucideIcons.Trophy className="w-6 h-6" /> 게임 강제 종료 및 최종 결과 발표 띄우기!
              </button>
              
              <button onClick={handleReset} className="px-6 py-4 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold rounded-xl w-full flex justify-center items-center gap-2 transition-colors">
                <RotateCcw className="w-5 h-5" /> 이 방의 모든 데이터 초기화
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 수업 리포트와 생활기록부 문장 초안 */}
      <ClassReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        gameRoom={currentRoom}
        scores={roomGroups}
        missions={currentTemplate?.buttons}
      />
    </div>
  );
};
