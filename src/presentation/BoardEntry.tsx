import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { findRoomByPin, classroomError, joinClassroomBoard } from '../data/classroomRepository';
import { Monitor } from 'lucide-react';
import { FlowShell } from './FlowShell';
import './StudentUi.css';

export const BoardEntry = () => {
  const [boardCode,setBoardCode]=useState('');
  const [pinCode, setPinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!pinCode.trim()) {
      setError('핀 번호를 입력해주세요.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const room = await findRoomByPin(pinCode);
      await joinClassroomBoard(room.id,boardCode);
      navigate(`/board/${room.id}`);
    } catch (cause) { setError(classroomError(cause, '방 확인에 실패했습니다.')); }
    finally { setLoading(false); }
  };

  return (
    <FlowShell utilities className="board-entry sui-scope" backLabel="처음으로">

      <div className="bg-white/10 backdrop-blur-md p-8 rounded-3xl border border-white/20 w-full max-w-sm mx-auto my-8 flex flex-col items-center">
        <Monitor className="w-20 h-20 text-cyan-400 mb-4" />
        <h1 className="text-2xl font-black mb-2 text-center">TV 점수판</h1>
        <p className="text-slate-300 text-base mb-6 text-center break-keep">
          교실 TV에 모둠 점수판을 띄워요. 아래 두 번호를 적어요.
        </p>
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          {/* 두 번호를 어디서 보는지 칸마다 이름 바로 아래에 적고, 이름·안내·입력 칸을 한 덩어리로 묶는다(안내가 다음 칸에 붙어 보이지 않게). */}
          <div className="board-field flex flex-col gap-1">
            <label htmlFor="board-pin" className="font-bold">수업 PIN</label>
            <span id="board-pin-where" className="block text-base break-keep" data-board-where="pin">수업방 화면 ‘모둠별 입장 비밀번호 · QR’ 아래 ‘교사 전용 복구 정보’를 펼치면 보여요.</span>
            <input
              id="board-pin"
              aria-describedby="board-pin-where"
              type="text"
              placeholder="숫자"
              inputMode="numeric"
              maxLength={8}
              value={pinCode}
              onChange={e => setPinCode(e.target.value.replace(/\D/g, ''))}
              className="bg-black/30 border border-white/20 px-4 py-4 rounded-xl text-center text-2xl tracking-[0.2em] focus:outline-none focus:border-cyan-400 w-full uppercase mt-1"
            />
          </div>
          <div className="board-field flex flex-col gap-1">
            <label htmlFor="board-code" className="font-bold">TV 점수판 전용 코드</label>
            <span id="board-code-where" className="block text-base break-keep" data-board-where="code">수업방 화면 ‘모둠별 입장 비밀번호 · QR’ 바로 아래에 있어요.</span>
            <input id="board-code" type="password" autoComplete="off" aria-describedby="board-code-where" value={boardCode} maxLength={16} onChange={e=>setBoardCode(e.target.value)} className="w-full bg-black/30 border p-3 rounded-xl mt-1"/>
          </div>
          {error && <p className="text-red-400 text-base font-bold text-center">{error}</p>}
          <button disabled={loading} type="submit" className="ui-btn ui-btn--primary ui-btn--lg sui-block">
            {loading ? '확인 중...' : 'TV 점수판 열기'}
          </button>
        </form>
      </div>
    </FlowShell>
  );
};
