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
          {/* 두 번호를 어디서 보는지 칸마다 바로 아래에 적는다(한 덩어리 설명을 읽고 다시 찾지 않게). */}
          <label htmlFor="board-pin" className="font-bold">수업 PIN</label>
          <p id="board-pin-where" className="text-base break-keep -mt-3" data-board-where="pin">수업방 화면 ‘모둠별 입장 비밀번호 · QR’ 아래 ‘교사 전용 복구 정보’를 펼치면 보여요.</p>
          <input
            id="board-pin"
            aria-describedby="board-pin-where"
            type="text"
            placeholder="숫자"
            inputMode="numeric"
            maxLength={8}
            value={pinCode}
            onChange={e => setPinCode(e.target.value.replace(/\D/g, ''))}
            className="bg-black/30 border border-white/20 px-4 py-4 rounded-xl text-center text-2xl tracking-[0.2em] focus:outline-none focus:border-cyan-400 w-full uppercase"
          />
          <label className="font-bold">TV 점수판 전용 코드<input type="password" autoComplete="off" aria-describedby="board-code-where" value={boardCode} maxLength={16} onChange={e=>setBoardCode(e.target.value)} className="w-full bg-black/30 border p-3 rounded-xl"/></label>
          <p id="board-code-where" className="text-base break-keep -mt-3" data-board-where="code">수업방 화면 ‘모둠별 입장 비밀번호 · QR’ 바로 아래에 있어요.</p>
          {error && <p className="text-red-400 text-base font-bold text-center">{error}</p>}
          <button disabled={loading} type="submit" className="ui-btn ui-btn--primary ui-btn--lg sui-block">
            {loading ? '확인 중...' : 'TV 점수판 열기'}
          </button>
        </form>
      </div>
    </FlowShell>
  );
};
