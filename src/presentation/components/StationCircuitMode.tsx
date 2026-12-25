import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle, Printer, Trophy, Play } from 'lucide-react';
import { readJsonStorage, writeStorage, localDateKey } from '../../application/browserStorage';
import { useModalDialog } from '../../application/useModalDialog';
import './StationCircuitMode.css';

interface StationCircuitModeProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchGame: (gameType: string) => void;
}

interface Station {
  id: string;
  name: string;
  targetGame: string;
  desc: string;
  mission: string;
  emoji: string;
  color: string;
}

// 구역마다 서로 다른 활동을 연다. 미션은 앱이 재는 기록이 아니라 친구·선생님이 보고 확인할 수 있는 약속이다.
const STATIONS: Station[] = [
  {
    id: 'A',
    name: '스테이션 A : 신호 반응 구역',
    targetGame: 'red_green',
    desc: '신호등 걷고 멈추기: 초록은 걷기, 노랑은 작은 걸음, 빨강은 멈춤!',
    mission: '신호를 잘못 본 걸음 없이 한 판 끝내기',
    emoji: '🚦',
    color: 'from-amber-500 to-orange-600'
  },
  {
    id: 'B',
    name: '스테이션 B : 버티는 힘 구역',
    targetGame: 'plank',
    desc: '벽 짚고 버티기: 벽이나 의자를 짚고 바른 자세로 짧게 힘주기!',
    mission: '힘주기와 쉬기를 번갈아 끝까지 해내기',
    emoji: '🧱',
    color: 'from-blue-600 to-indigo-700'
  },
  {
    id: 'C',
    name: '스테이션 C : 전신 연결 구역',
    targetGame: 'phone-play-053',
    desc: '두 동작 한 세트: 제자리걸음 두 번과 양팔 벌리기를 한 묶음으로!',
    mission: '빠뜨린 동작 없이 완성한 묶음만 세기',
    emoji: '🏭',
    color: 'from-emerald-500 to-teal-700'
  },
  {
    id: 'D',
    name: '스테이션 D : 균형 구역',
    targetGame: 'one_leg',
    desc: '한 발 등대 서기: 발끝을 대거나 한 발을 살짝 들고 팔 방향 바꾸기!',
    mission: '흔들리면 발끝을 대고 다시 시작하며 끝까지 지키기',
    emoji: '🦩',
    color: 'from-purple-500 to-pink-600'
  }
];

/** 종이에만 나오는 구역 표지: A4 한 장을 네 조각으로 잘라 붙인다. 대화창과 뒤 화면은 이 표지가 있는 동안 인쇄하지 않는다. */
const StationSheet = () => {
  useEffect(() => {
    document.documentElement.classList.add('station-printing');
    return () => document.documentElement.classList.remove('station-printing');
  }, []);
  return createPortal(
    <section className="station-sheet">
      <h1>네 구역 순환 안내문</h1>
      <p>점선을 따라 잘라 체육관 네 모서리에 붙여요. 모둠마다 3~5분씩 하고 시계 방향으로 옮겨요.</p>
      <div>
        {STATIONS.map(s => (
          <article key={s.id}>
            <strong>{s.emoji} {s.id}</strong>
            <h2>{s.name.replace(/^.* : /, '')}</h2>
            <p>{s.desc}</p>
            <p><b>🎯 목표</b> {s.mission}</p>
          </article>
        ))}
      </div>
    </section>,
    document.body
  );
};

export const StationCircuitMode: React.FC<StationCircuitModeProps> = ({ isOpen, onClose, onLaunchGame }) => {
  const storageKey = `physical_station_stamps_${localDateKey()}`;
  const [completedStations, setCompletedStations] = useState<string[]>(() => {
    const saved = readJsonStorage(storageKey);
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string' && STATIONS.some(station => station.id === id)) : [];
  });
  const [printMode, setPrintMode] = useState(false);
  const dialogRef = useModalDialog(isOpen, onClose);

  if (!isOpen) return null;

  const toggleComplete = (id: string) => {
    const next = completedStations.includes(id) ? completedStations.filter(station => station !== id) : [...completedStations, id];
    writeStorage(storageKey, JSON.stringify(next));
    setCompletedStations(next);
  };

  const isAllDone = STATIONS.every(s => completedStations.includes(s.id));

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="체육관 서킷 트레이닝 스테이션" tabIndex={-1} className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl max-w-lg w-full p-6 text-white shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full bg-slate-800/60"
        >
          <X className="w-5 h-5" />
        </button>

        {/* 상단 타이틀 */}
        <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-3xl">🏟️</span>
            <div>
              <h2 className="text-xl font-black">체육관 서킷 트레이닝 스테이션</h2>
              <p className="text-xs text-slate-400">4개 구역을 순환하며 모든 스탬프를 모으세요!</p>
            </div>
          </div>
          <button
            onClick={() => setPrintMode(!printMode)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold rounded-xl flex items-center gap-1 border border-slate-700"
          >
            <Printer className="w-3.5 h-3.5" />
            {printMode ? '스탬프판 보기' : '인쇄용 안내'}
          </button>
        </div>

        {printMode ? (
          /* 교사용 인쇄/게시 안내 */
          <div className="bg-slate-800/90 rounded-2xl p-5 border border-slate-700 text-sm space-y-4">
            <h3 className="font-bold text-emerald-400 text-base">📌 체육관 벽면 부착 가이드</h3>
            <button onClick={() => window.print()} className="px-4 py-2 bg-emerald-600 rounded-xl font-bold print:hidden">안내문 인쇄</button>
            <StationSheet />
            <p className="text-sm text-slate-300 leading-relaxed">
              인쇄하면 A4 한 장에 네 구역(A, B, C, D) 표지가 나와요. 점선을 따라 잘라 체육관 네 모서리에 붙여요.
              모둠마다 3~5분씩 하고 시계 방향으로 옮겨요.
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {STATIONS.map(s => (
                <div key={s.id} className="p-3 bg-slate-900 rounded-xl border border-slate-700">
                  <p className="font-bold text-amber-300">구역 {s.id}</p>
                  <p className="font-extrabold mt-1">{s.name}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{s.mission}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* 학생용 스탬프 랠리 뷰 */
          <div className="space-y-3">
            {/* 상단 완주 현황 */}
            <div className="bg-slate-800/80 rounded-2xl p-4 flex items-center justify-between border border-slate-700">
              <span className="text-xs font-bold text-slate-300">현재 스탬프 달성도</span>
              <span className="text-sm font-black text-emerald-400">
                {completedStations.length} / {STATIONS.length} 구역 완료
              </span>
            </div>

            {/* 스테이션 카드 리스트 */}
            {STATIONS.map(station => {
              const done = completedStations.includes(station.id);
              return (
                <div
                  key={station.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    done
                      ? 'bg-emerald-950/30 border-emerald-500/50'
                      : 'bg-slate-800/60 border-slate-700/60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{station.emoji}</span>
                      <div>
                        <h4 className="text-sm font-extrabold flex items-center gap-1.5">
                          {station.name}
                          {done && <CheckCircle className="w-4 h-4 text-emerald-400" />}
                        </h4>
                        <p className="text-xs text-slate-400">{station.desc}</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-950/50 p-2.5 rounded-xl text-xs font-bold text-amber-300 mb-3 border border-slate-800">
                    🎯 목표: {station.mission}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        onLaunchGame(station.targetGame);
                        onClose();
                      }}
                      className="flex-1 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1 shadow-md"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" /> 미션 게임 실행
                    </button>
                    <button
                      onClick={() => toggleComplete(station.id)}
                      className={`px-3 py-2 text-xs font-bold rounded-xl border transition-all ${
                        done
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-300'
                      }`}
                    >
                      {done ? '완료됨 ✓' : '도장 찍기'}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* 올 클리어 축하 배너 */}
            {isAllDone && (
              <div className="p-4 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-2xl text-slate-950 font-black text-center shadow-xl animate-bounce">
                <Trophy className="w-8 h-8 mx-auto mb-1" />
                <p className="text-base">축하합니다! 전 구역 서킷 트레이닝 완주!</p>
                <p className="text-xs opacity-80">선생님께 화면을 보여주고 칭찬 스티커를 받으세요!</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
