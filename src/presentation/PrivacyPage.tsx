import { endClassroomSession } from '../data/supabase';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { clearDeviceInformation } from '../application/browserStorage';
import { teacherVoiceForgotten } from '../application/teacherVoice';
import { ArrowLeft, CircleHelp } from 'lucide-react';
import { softDisabled } from './softDisabled';
import { roomRetentionNotice } from '../domain/roomAutoClose';
import { HeaderToolbar } from './components/HeaderToolbar';
import { BackLabel } from './components/BackLabel';
import { setStatsEnabled, statsEnabled } from '../application/activityStats';
import { SCREEN } from '../domain/glossary';
import './StudentUi.css';
/** 기기 정보를 지운 뒤의 안내. 녹음을 정말 지웠을 때만 다 지웠다고 말한다. */
const clearedMessage = (disconnected: boolean, voiceGone: boolean) => [
  voiceGone ? (disconnected ? '이 기기에 저장된 앱 정보를 지웠어요.' : '이 기기에 저장된 앱 정보와 교사 로그인 정보를 지웠어요.')
    : '‘우리 선생님 목소리’ 녹음은 아직 지우지 못했어요. 다른 앱 탭을 모두 닫고 이 단추를 한 번 더 눌러 주세요. 그래도 안 되면 브라우저 설정에서 이 사이트의 데이터를 지워 주세요. 나머지 앱 정보는 지웠어요.',
  disconnected && '서버에서 로그아웃됐는지는 확인하지 못했어요. 인터넷에 연결한 뒤 한 번 더 눌러 주세요.',
  voiceGone && '열려 있는 다른 앱 탭도 닫아 주세요.',
].filter(Boolean).join(' ');
export function PrivacyPage() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState(statsEnabled);
  return <main className="privacy-page sui min-h-screen p-6"><div className="max-w-2xl mx-auto space-y-5"><HeaderToolbar><Link className="icon-toolbar-action" to="/hub" title={SCREEN.hub}><ArrowLeft aria-hidden="true"/><BackLabel name={SCREEN.hub}/></Link><Link className="icon-toolbar-action" to="/manual" title="이용 안내"><CircleHelp aria-hidden="true"/><span>이용 안내</span></Link></HeaderToolbar><h1 className="text-3xl font-bold">개인정보와 기기 정보 관리</h1><p>교사 회원은 Google 계정으로 별도 승인 없이 가입합니다. Google이 제공한 이메일·기본 프로필과 인증 식별자는 Supabase 인증 서비스에 저장되며, 가입일·최근 로그인·이용 상태와 이메일 목록은 관리자만 확인할 수 있습니다. 앱에 Google 비밀번호를 입력하지 않으며 회원 정보와 프로필 사진은 AI에 전송하지 않습니다. 계정 자체의 삭제·정정은 관리자에게 요청하세요.</p><p>학생은 수업방 입장 때 번호(1~99)를 누릅니다. 별명은 따로 적지 않으면 ‘12번’처럼 번호로 보이고, 원할 때만 실명이 아닌 별명(2~12자)을 적습니다. 이 정보는 수업방·모둠의 입장 명단에 저장되며 해당 수업방을 소유한 교사만 확인할 수 있습니다. 발표 전체화면에는 인원수만 기본 표시하고 교사가 ‘명단 보기’를 누르거나 ‘번호가 막힌 학생 풀어 주기’를 펼칠 때 번호와 별명을 보여줍니다.</p><p>수업이 종료되면 서버의 학생 번호와 별명은 지우고, 입장 권한 행은 결과를 잠시 볼 수 있도록 남깁니다. 방을 삭제하면 입장 권한 행도 함께 삭제됩니다. {roomRetentionNotice()} 재사용 활동 템플릿과 인증 계정 자체는 별도로 관리합니다. 임시 인증 사용자는 별도의 서버 보관 정책에 따라 관리됩니다. 번호·별명과 개인 게임 기록은 이 탭의 세션 저장소에서 최대 8시간 유지하며, 다음 접근 시 만료 정보를 삭제합니다. 공용 기기에서는 수업 후 아래 버튼으로 직접 지우세요.</p><p>AI에는 개인 기록·별명·번호·얼굴·연락처를 보내지 않습니다. 모둠 결과는 이름 없는 범주로만 입력합니다. 별명과 기록이 연결되면 재식별될 수 있으므로 개인별 다음 도전은 기기에서만 규칙으로 분석합니다.</p><p>완료·회고 제출 확인과 점수 재전송 대기 정보도 이 탭에 최대 8시간 보관하며, 만료 후 다음 접근 때 삭제합니다. 이전 버전의 영구 저장 정보는 앱 접근 시 정리합니다. 탭을 닫으면 미전송 기록을 잃을 수 있으니 저장 완료 표시를 확인하세요. 내려받은 수업 초안은 기기 파일에 남습니다. 공용 기기에서 사용 후 직접 정리해 주세요. 아래 버튼은 서버의 진행 중인 수업 명단을 삭제하지 않습니다.</p><p>이 기기에는 "지난번에 한 활동"(최근에 연 활동의 이름표만, 최대 8개), 화면 보기 설정(TV 모드·글씨 크기), 활동 찾기의 "가진 준비물" 체크와 "해 봤어요" 표시(활동 이름표만), 선생님이 활동마다 적은 메모, 선생님이 직접 녹음한 '우리 선생님 목소리'를 저장합니다. 학생 정보는 들어가지 않고 서버로 보내지 않으며, 아래 '기기 정보 지우기'를 누르면 함께 지워집니다. 파일로 저장한 녹음은 기기에 남으니 공용 기기에서는 직접 지워 주세요. 선생님이 ‘기록 파일로 보관’을 누르면 반 기록과 함께 메모·즐겨찾기·가진 준비물·"해 봤어요" 표시·이번 주 계획·종목 메달·리그전 점수가 파일 한 개로 이 기기에 내려받아집니다. 메모가 들어 있으니 파일은 선생님만 보관하세요.</p><p>반 기록(반 이름, 반별 활동 반응·{SCREEN.journey} 도장·종목 연속 차시)은 이 기기에 있습니다. 로그인한 선생님이 ‘계정에 올리기’를 누르거나 ‘기록이 바뀌면 자동으로 올리기’를 켜 두면 그 선생님 계정에 한 벌 보관되고, 본인만 다시 가져오거나 지울 수 있습니다. 활동마다 적은 선생님 메모와 즐겨찾기·가진 준비물·"해 봤어요" 표시·이번 주 계획·종목 메달·리그전 점수는 계정에 올리지 않습니다. 학생 정보는 들어가지 않습니다.</p><div className="border p-4 rounded-xl space-y-2" data-stats-setting><p><strong>익명 횟수</strong> · 게임을 한 판 마치면 “어떤 활동을 한 판 했다”는 횟수만 서버에 더해요. 이때 보내는 것은 활동 번호 하나뿐이에요. 누가·어느 반·어느 기기인지, 점수나 반응은 보내지 않아요.</p><p data-stats-errors>화면이 멈추거나 안에서 문제가 나면 “어느 화면에서 어떤 종류의 문제가 났다”는 횟수만 서버에 더해요. 이름·적은 글·인터넷 주소·오류 내용은 보내지 않아요. 놀이가 멈췄을 때는 어떤 놀이인지도 화면 이름에 들어가요.</p><p>많이 쓰는 활동과 고칠 화면을 찾는 데만 써요. 끄면 두 가지 모두 보내지 않아요.</p><label className="flex items-center gap-3 min-h-[44px] font-bold"><input type="checkbox" className="w-6 h-6" checked={stats} onChange={e=>{setStatsEnabled(e.target.checked);setStats(e.target.checked);}} data-stats-toggle/>이 기기에서 익명 횟수 보내기</label></div><p role="note" className="border border-amber-400 p-4 rounded-xl">수업방은 교사 소유권·모둠 참여 권한·만료 시간을 DB에서 확인합니다. 임시 인증 토큰은 이 탭에만 보관합니다. 같은 휴대폰에서 QR을 다시 찍어 새 탭이 열렸을 때 학생이 ‘7번으로 이어가기’처럼 자기 번호 단추를 누르면, 토큰과 번호·별명, 활동 기록은 새 탭으로 옮겨지고 앞 탭에서는 지워집니다. 새 탭에 이미 다른 활동 기록이 있으면 앞 탭의 활동 기록은 옮기지 않고 앞 탭을 닫을 때 지워집니다. Supabase에는 이름·이메일 없는 임시 인증 식별자가 생성됩니다. 학생 개인정보를 수업방 이름·공지·모둠명·미션에 입력하지 마세요. 발표 화면에서 명단을 펼칠 때 주변 학생에게 보일 수 있습니다.</p><button className="ui-btn ui-btn--danger ui-btn--lg" {...softDisabled(busy, async () => { let disconnected:boolean;setBusy(true);setMessage('지우고 있어요. 잠깐만 기다려 주세요.');try { await endClassroomSession(); const response=await fetch('/api/teacher?action=logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); disconnected=!response.ok; } catch { disconnected=true; } finally { clearDeviceInformation(); } setMessage(clearedMessage(disconnected, await teacherVoiceForgotten()));setBusy(false); })}>기기 정보 지우기 및 로그아웃</button><p role="status">{message}</p></div></main>;
}
