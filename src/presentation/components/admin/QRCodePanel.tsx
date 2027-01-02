import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { supabase } from '../../../data/supabase';
import type { GameRoom, RoomGroup } from '../../../domain/types';
import { joinAddress } from '../../../application/joinAddress';
import { useModalDialog } from '../../../application/useModalDialog';
import { ROSTER_LOADING, useClassroomRoster } from '../../../application/useClassroomRoster';
import { SCREEN } from '../../../domain/glossary';
import './QRCodePanel.css';
import { koreanError } from '../../../domain/koreanError';

interface Props {
  currentRoom: GameRoom; roomGroups: RoomGroup[]; appUrl?: string;
  /** 수업방을 막 만든 뒤처럼, 열리자마자 학생 입장 화면을 크게 띄운다(전체화면 권한 없이 화면을 덮는다). */
  autoPresent?: boolean;
  /** 크게 보여 주는 화면 안에 '수업 시작' 단추를 함께 둔다. */
  onStart?: () => void; startLabel?: string; startDisabled?: boolean;
  /** 크게 보여 주는 화면이 바깥 안내를 덮을 때, 그 안에 함께 보여 줄 짧은 안내(명령을 보내지 못함, 다시 잇는 중). */
  notice?: string;
}
interface JoinCard { group_name:string; code:string; short_pin:string; image:string }
// 수업방마다 '만들자마자 크게 띄우기'는 한 번만 한다(연결이 잠깐 끊겨 화면이 다시 그려져도 닫은 화면이 또 뜨지 않게).
const autoPresentedRooms=new Set<string>();

export const QRCodePanel = ({currentRoom,roomGroups,appUrl,autoPresent=false,onStart,startLabel='수업 시작',startDisabled=false,notice=''}:Props) => {
  const [deviceCodes,setDeviceCodes]=useState<{board_code:string;recovery_code:string}|null>(null);
  const [cards,setCards]=useState<JoinCard[]>([]);
  const {roster,loading:rosterLoading,error:rosterError,done:released,releasing,release:releaseNumber}=useClassroomRoster(currentRoom.id);
  const [error,setError]=useState('');
  const [isFullscreen,setIsFullscreen]=useState(false);
  // 전체화면 권한이 없거나(자동으로 열 때) 거절돼도 화면을 덮어 크게 보여 준다.
  const [isOverlay,setIsOverlay]=useState(()=>autoPresent&&!autoPresentedRooms.has(currentRoom.id));
  useEffect(()=>{if(autoPresent)autoPresentedRooms.add(currentRoom.id);},[autoPresent,currentRoom.id]);
  const presenting=isFullscreen||isOverlay;
  const [showRoster,setShowRoster]=useState(false);
  const presentationRef=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    let active=true;
    setCards([]);setDeviceCodes(null);setError('');setShowRoster(false);
    void (async()=>{
      const [invites,codes]=await Promise.all([
        supabase.rpc('get_classroom_invites',{room_uuid:currentRoom.id}),
        supabase.rpc('get_classroom_device_codes',{room_uuid:currentRoom.id}),
      ]);
      if(codes.error) throw new Error('교사 기기 코드 발급 실패');
      if(invites.error || !Array.isArray(invites.data)) throw new Error('모둠 참여 정보를 불러오지 못했습니다. 교사 권한을 확인하세요.');
      const items=await Promise.all((invites.data as Omit<JoinCard,'image'>[]).map(async item=>{
        const url=new URL('/join',appUrl||window.location.origin);
        url.searchParams.set('room',currentRoom.id);
        url.searchParams.set('group',item.group_name);
        url.hash=new URLSearchParams({code:item.code}).toString();
        return {...item,image:await QRCode.toDataURL(url.toString(),{width:480,margin:2})};
      }));
      if(active){setDeviceCodes(codes.data);setCards(items);}
    })().catch(cause=>{if(active)setError(koreanError(cause,'QR을 만들지 못했어요. 인터넷을 확인하고 다시 열어 주세요.'));});
    return()=>{active=false;};
  },[currentRoom.id,appUrl]);

  useEffect(()=>{
    const update=()=>setIsFullscreen(document.fullscreenElement===presentationRef.current);
    document.addEventListener('fullscreenchange',update);
    return()=>document.removeEventListener('fullscreenchange',update);
  },[]);

  const enterFullscreen=async()=>{
    setShowRoster(false);
    try {await presentationRef.current?.requestFullscreen();setIsOverlay(false);}
    catch {setIsOverlay(true);}
  };
  const leaveFullscreen=async()=>{
    setIsOverlay(false);
    if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
  };
  // 덮은 화면: 초점 가두기 · Esc 닫기 · 뒤 화면 스크롤 잠금 · 닫으면 원래 자리로 초점 복귀.
  const dialogRef=useModalDialog(isOverlay,()=>setIsOverlay(false));
  const setPresentation=useCallback((node:HTMLDivElement|null)=>{presentationRef.current=node;dialogRef.current=node;},[dialogRef]);
  const hasCards=cards.length>0;
  useEffect(()=>{
    if(!isOverlay||!hasCards)return;
    // 화면 이동 직후 본문으로 옮겨 가는 초점보다 늦게, 크게 띄운 화면의 '수업 시작' 단추로 초점을 옮긴다.
    const focusTimer=window.setTimeout(()=>presentationRef.current?.querySelector<HTMLButtonElement>('.classroom-presentation-start:not(:disabled)')?.focus({preventScroll:true}),120);
    return()=>window.clearTimeout(focusTimer);
  },[isOverlay,hasCards]);
  const address=joinAddress(appUrl||window.location.origin);
  const size=cards.length<=1?'one':cards.length===2?'few':cards.length<=4?'some':cards.length<=6?'many':'lots';

  return <section className="classroom-qr-panel bg-[var(--ui-tint,var(--forest-tint,#e8f0fd))] border border-[var(--ui-line,var(--forest-line,#dee5ef))] rounded-xl p-4">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-3 print:hidden">
      <div><h2 className="font-bold text-lg">모둠 비밀번호 · QR</h2><p className="text-sm">학생에게 자기 모둠의 비밀번호(숫자 4개) 또는 QR을 보여 주세요.</p></div>
      <div className="classroom-qr-toolbar flex gap-2"><button type="button" onClick={()=>void enterFullscreen()} className="border rounded-lg p-3 bg-white font-bold">크게 보여 주기</button><button type="button" onClick={()=>window.print()} className="border rounded-lg p-3 bg-white">인쇄하기</button></div>
    </div>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    <div ref={setPresentation} tabIndex={isOverlay?-1:undefined} className={`classroom-presentation${presenting?' is-presenting':''}${isOverlay?' is-overlay':''}`} data-size={size} aria-label={`${SCREEN.join} 발표 화면`} role={isOverlay?'dialog':undefined} aria-modal={isOverlay||undefined}>
      <header className="classroom-presentation-head">
        <div><p className="text-sm font-bold">땀방울 원정대 · {SCREEN.join}</p><h2>{currentRoom.name}</h2><p className="classroom-presentation-guide">휴대폰으로 우리 모둠 QR을 찍어요.</p><p className="classroom-presentation-guide is-sub">또는 주소에 들어가 비밀번호를 눌러요: <strong className="classroom-join-address">{address}</strong></p></div>
        <div className="classroom-presentation-actions"><strong className="classroom-total-count" aria-live="polite">입장 완료 {roster.length}명</strong>{onStart&&<button type="button" className="primary classroom-presentation-start" disabled={startDisabled} onClick={onStart}>▶ {startLabel}</button>}<button type="button" onClick={()=>setShowRoster(value=>!value)} aria-expanded={showRoster}>{showRoster?'명단 접기':'명단 보기'}</button>{presenting&&<button type="button" onClick={()=>void leaveFullscreen()}>크게 보기 닫기</button>}</div>
      </header>
      {presenting&&notice&&<p role="status" className="classroom-presentation-notice">{notice}</p>}
      {rosterError&&<p role="alert" className="text-red-700 p-3">{rosterError}</p>}
      {released&&<p role="status" className="p-3 font-bold">{released}</p>}
      <div className="classroom-qr-grid">{cards.map(card=>{
        const groupId=roomGroups.find(group=>group.group_name===card.group_name)?.id;
        const members=roster.filter(member=>member.group_id===groupId);
        return <article key={card.group_name} className="classroom-qr-card">
          <h3>{card.group_name}</h3>
          <strong className="classroom-group-count">입장 {members.length}명</strong>
          <p className="classroom-group-pin" aria-label={card.group_name+(card.short_pin?' 비밀번호 '+card.short_pin:' QR로 들어와요')}>{card.short_pin||'QR로 들어와요'}</p>
          <img src={card.image} alt={card.group_name+' 입장 QR'}/>
          {showRoster&&<div className="classroom-roster" aria-label={card.group_name+' 입장 명단'}>{members.length ? <ul>{members.map(member=><li key={member.student_number}><span>{member.student_number}번 {member.nickname}</span><button type="button" disabled={releasing} onClick={()=>void releaseNumber(member.student_number)}>번호 해제</button></li>)}</ul> : <p>{!rosterLoading?'아직 입장한 학생이 없어요.':rosterError?'':ROSTER_LOADING}</p>}</div>}
        </article>;
      })}</div>
    </div>
    {deviceCodes&&<div className="mt-4 text-sm print:hidden"><p>TV 점수판 전용 코드 (읽기만 허용): <code>{deviceCodes.board_code}</code></p><details className="mt-3 rounded-xl bg-white border p-3"><summary className="font-bold cursor-pointer">교사 전용 복구 정보 · 학생에게 공유 금지</summary><p>수업 PIN: <code>{currentRoom.pin_code}</code></p><p>복구키는 기기를 바꾸기 전에 따로 보관하세요.</p><code>{deviceCodes.recovery_code}</code></details></div>}
  </section>;
};
