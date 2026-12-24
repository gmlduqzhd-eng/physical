import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useModalDialog } from '../../application/useModalDialog';
import { localDateKey } from '../../application/browserStorage';
import { buildClassReportCsv } from '../../application/classReport';
import { anyoneScored, rankGroups } from '../../domain/ranking';
import {
  DRAFT_NOTICE,
  LEVEL_LABEL,
  NO_RECORD_TEXT,
  draftHeading,
  draftListText,
  draftOrBlank,
  emptyDraftText,
  generateNeisGroupComments,
  generateClassGeneralComment,
  withDraftNotice,
  type GradeGroupKey,
  type DomainKey,
  type AchievementLevel
} from '../../application/neisGenerator';
import { gradeLabel } from '../../domain/glossary';
import type { GameRoom, MissionButton, RoomGroup } from '../../domain/types';
import { 
  Printer, 
  Copy, 
  Check, 
  X, 
  Award, 
  Users, 
  Trophy, 
  BookOpen, 
  FileSpreadsheet, 
  Image as ImageIcon, 
  Sparkles, 
  SlidersHorizontal,
  Edit3,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import './ClassReportModal.css';

interface DraftState {
  grade: GradeGroupKey;
  domain: DomainKey;
  levels: Record<string, AchievementLevel>;
  edits: Record<string, string>;
  names: Record<string, string>;
  /** 글을 고치고 있는 모둠. */
  editing: string | null;
}
// 수업이 끝나 TV가 결과 화면으로 바뀌면 이 창이 새로 만들어진다. 고친 글이 사라지지 않게 창 밖에 둔다.
// 학생 이름이 들어갈 수 있어 저장소에는 남기지 않는다(새로 고치면 지워진다).
let keptDraft: DraftState = { grade: '3~4학년군', domain: 'all', levels: {}, edits: {}, names: {}, editing: null };
const without = <T,>(record: Record<string, T>, id: string) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));
const LEVEL_CHOICES: [AchievementLevel | null, string][] = [[null, '고르기 전'], ['high', LEVEL_LABEL.high], ['mid', LEVEL_LABEL.mid], ['low', LEVEL_LABEL.low]];
const DOMAIN_CHOICES: [DomainKey, string][] = [['all', '종합'], ['exercise', '🏃 운동·체력'], ['sports', '⚽ 스포츠·도전'], ['expression', '💃 표현']];

interface ClassReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameRoom: GameRoom | null;
  scores: RoomGroup[];
  /** 이 방에서 이어서 한 활동들. 여러 개일 때 모둠이 마친 활동만 문장에 적는다. */
  missions?: readonly MissionButton[] | null;
}

export const ClassReportModal: React.FC<ClassReportModalProps> = ({
  isOpen,
  onClose,
  gameRoom,
  scores,
  missions,
}) => {
  const [copiedGeneral, setCopiedGeneral] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedGroupId, setCopiedGroupId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'report' | 'neis'>('neis');
  const [actionError, setActionError] = useState('');

  // 문장 초안에서 선생님이 고르고 적은 것
  const [draft, setDraft] = useState(keptDraft);
  useEffect(() => { keptDraft = draft; }, [draft]);
  const patchDraft = (change: (before: DraftState) => Partial<DraftState>) => setDraft(before => ({ ...before, ...change(before) }));

  const dialogRef = useModalDialog(isOpen, onClose);
  const activeRef = useRef(isOpen);
  activeRef.current = isOpen;
  const copyAttemptRef = useRef(0);
  const copyTimers = useRef<{ general?: ReturnType<typeof setTimeout>; group?: ReturnType<typeof setTimeout>; all?: ReturnType<typeof setTimeout> }>({});
  const downloadUrls = useRef(new Set<string>());
  const downloadTimers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    activeRef.current = isOpen;
    const feedbackTimers = copyTimers.current;
    const pendingDownloads = downloadTimers.current;
    const pendingUrls = downloadUrls.current;
    return () => {
      activeRef.current = false;
      copyAttemptRef.current += 1;
      Object.values(feedbackTimers).forEach(clearTimeout);
      pendingDownloads.forEach(clearTimeout);
      pendingUrls.forEach(url => URL.revokeObjectURL(url));
      pendingDownloads.clear();
      pendingUrls.clear();
    };
  }, [isOpen]);

  const normalizedScores = useMemo(() => {
    return scores.map(group => ({
      ...group,
      score: Number.isFinite(group.score) ? group.score : 0,
      completed_missions: Array.isArray(group.completed_missions)
        ? [...new Set(group.completed_missions.filter(id => typeof id === 'string'))]
        : [],
    }));
  }, [scores]);

  // TV·학생 폰과 같은 등수 계산을 쓴다. 같은 점수는 같은 등수다.
  const ranked = useMemo(() => rankGroups(normalizedScores), [normalizedScores]);
  const sortedScores = useMemo(() => ranked.map(item => item.group), [ranked]);

  const totalScore = normalizedScores.reduce((acc, s) => acc + s.score, 0);
  const avgScore = scores.length > 0 ? Math.round(totalScore / scores.length) : 0;
  const defusedCount = scores.filter(s => s.is_defused).length;
  const top1 = sortedScores[0];
  const top2 = sortedScores[1];
  const top3 = sortedScores[2];
  const scored = anyoneScored(sortedScores);
  const placeMedal = (index: number) => scored ? ['🥇', '🥈', '🥉'][(ranked[index]?.rank ?? index + 1) - 1] : '👏';
  // 세 칸에 다 못 싣는 같은 등수 모둠. 빠뜨리지 않고 아래 한 줄로 함께 적는다.
  const alsoTied = scored && ranked[2] ? ranked.slice(3).filter(item => item.rank === ranked[2].rank) : [];
  const alsoTiedText = alsoTied.length ? `공동 ${ranked[2].rank}위 · ${alsoTied.map(item => item.group.group_name).join(', ')}도 함께예요` : '';
  const placeName = (index: number) => scored ? `${ranked[index]?.rank ?? index + 1}위` : '함께했어요';

  const generalNeis = useMemo(() => generateClassGeneralComment(gameRoom, normalizedScores, missions), [gameRoom, normalizedScores, missions]);
  const neisCommentList = useMemo(() => generateNeisGroupComments(normalizedScores, gameRoom, {
    gradeGroup: draft.grade,
    domain: draft.domain,
    missions,
    levels: draft.levels,
    names: draft.names,
    edits: draft.edits,
  }), [normalizedScores, gameRoom, missions, draft]);

  if (!isOpen) return null;

  const scheduleCopyReset = (kind: 'general' | 'group' | 'all') => {
    clearTimeout(copyTimers.current[kind]);
    copyTimers.current[kind] = setTimeout(() => {
      if (kind === 'general') setCopiedGeneral(false);
      else if (kind === 'all') setCopiedAll(false);
      else setCopiedGroupId(null);
    }, 2000);
  };

  const copyToClipboard = async (text: string, onSuccess: () => void) => {
    const attempt = ++copyAttemptRef.current;
    setActionError('');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        (dialogRef.current ?? document.body).appendChild(textArea);
        try {
          textArea.focus();
          textArea.select();
          if (!document.execCommand('copy')) throw new Error('Copy was declined.');
        } finally {
          textArea.remove();
          previousFocus?.focus();
        }
      }
      if (activeRef.current && attempt === copyAttemptRef.current) onSuccess();
    } catch {
      if (activeRef.current && attempt === copyAttemptRef.current) {
        setActionError('복사할 수 없습니다. 텍스트를 마우스로 직접 드래그하여 복사해 주세요.');
      }
    }
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    downloadUrls.current.add(url);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      const timer = setTimeout(() => {
        URL.revokeObjectURL(url);
        downloadUrls.current.delete(url);
        downloadTimers.current.delete(timer);
      }, 1000);
      downloadTimers.current.add(timer);
    }
  };

  const reportFilename = (prefix: string, extension: string) => {
    const name = Array.from(gameRoom?.name || '체육수업').map(char =>
      char.charCodeAt(0) < 32 || /[<>:"/\\|?*]/.test(char) ? '_' : char
    ).join('').slice(0, 60);
    return `${prefix}_${name}_${localDateKey()}.${extension}`;
  };

  // CSV 다운로드 (화면에서 선생님이 적은 이름, 고른 수준, 고친 문장을 그대로 담는다)
  const handleDownloadCSV = () => {
    setActionError('');
    try {
      const csvData = buildClassReportCsv(sortedScores, {
        gradeGroup: draft.grade,
        domain: draft.domain,
        gameRoom,
        finalizedComments: neisCommentList,
      });
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      downloadBlob(blob, reportFilename('생활기록부_문장초안', 'csv'));
    } catch {
      setActionError('CSV를 저장할 수 없습니다. 브라우저의 다운로드 설정을 확인해 주세요.');
    }
  };

  // 명예의 전당 포토카드 Canvas 생성 및 이미지 다운로드
  const handleDownloadPhotoCard = () => {
    setActionError('');
    if (!top1) {
      setActionError('포토카드를 만들 모둠 기록이 없습니다.');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setActionError('이 브라우저에서는 포토카드를 만들 수 없습니다.');
        return;
      }
      const fittedText = (text: string, x: number, y: number, maxWidth: number, size: number) => {
        const line = text.replace(/\s+/g, ' ').slice(0, 80);
        while (size > 18) {
          ctx.font = `bold ${size}px sans-serif`;
          if (ctx.measureText(line).width <= maxWidth) break;
          size -= 2;
        }
        ctx.fillText(line, x, y, maxWidth);
      };
      const roundedRect = (x: number, y: number, width: number, height: number, radius: number) => {
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, width, height, radius);
        else ctx.rect(x, y, width, height);
      };

      // Resolve the active palette when exporting so saved cards match the current screen.
      const theme = getComputedStyle(document.documentElement);
      const themeColor = (name: string, fallback: string) => theme.getPropertyValue(name).trim() || fallback;
      const palette = {
        bg: themeColor('--forest-bg', '#faf8f2'),
        paper: themeColor('--forest-paper', '#fffefa'),
        ink: themeColor('--forest-ink', '#303d35'),
        muted: themeColor('--forest-muted', '#626b60'),
        line: themeColor('--forest-line', '#ced1c3'),
        accent: themeColor('--forest-accent', '#566d4d'),
        tint: themeColor('--forest-tint', '#edf1e4'),
      };
      const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1080);
      bgGrad.addColorStop(0, palette.bg);
      bgGrad.addColorStop(0.5, palette.paper);
      bgGrad.addColorStop(1, palette.bg);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1080, 1080);

      ctx.fillStyle = palette.tint;
      ctx.beginPath();
      ctx.arc(900, 200, 300, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏆 땀방울 원정대 스마트 체육 수업 결과', 540, 130);

      ctx.fillStyle = palette.ink;
      ctx.font = 'bold 64px sans-serif';
      fittedText(gameRoom?.name || '신체활동 미션 챌린지', 540, 220, 900, 64);

      ctx.fillStyle = palette.muted;
      ctx.font = '28px sans-serif';
      ctx.fillText(new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }), 540, 280);

      // 1등 박스
      ctx.fillStyle = palette.tint;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      roundedRect(140, 340, 800, 340, 32);
      ctx.fill();
      ctx.stroke();

      ctx.font = '72px sans-serif';
      ctx.fillText(placeMedal(0), 540, 440);

      ctx.fillStyle = palette.ink;
      ctx.font = 'bold 52px sans-serif';
      fittedText(`${placeName(0)} : ${top1.group_name}`, 540, 520, 740, 52);

      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 44px monospace';
      ctx.fillText(`${top1?.score?.toLocaleString() || 0} PTS`, 540, 590);

      // 2위
      ctx.fillStyle = palette.paper;
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      roundedRect(140, 720, 380, 180, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.ink;
      ctx.font = 'bold 34px sans-serif';
      fittedText(`${placeMedal(1)} ${placeName(1)}: ${top2?.group_name || '-'}`, 330, 800, 340, 34);
      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 32px monospace';
      ctx.fillText(`${top2?.score?.toLocaleString() || 0} pts`, 330, 855);

      // 3위
      ctx.fillStyle = palette.paper;
      ctx.beginPath();
      roundedRect(560, 720, 380, 180, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.ink;
      ctx.font = 'bold 34px sans-serif';
      fittedText(`${placeMedal(2)} ${placeName(2)}: ${top3?.group_name || '-'}`, 750, 800, 340, 34);
      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 32px monospace';
      ctx.fillText(`${top3?.score?.toLocaleString() || 0} pts`, 750, 855);
      if (alsoTiedText) {
        ctx.fillStyle = palette.ink;
        fittedText(alsoTiedText, 540, 945, 800, 28);
      }

      ctx.fillStyle = palette.muted;
      ctx.font = '24px sans-serif';
      ctx.fillText('땀방울 원정대 • 2022 개정 초등 체육과 인터랙티브 스마트 체육', 540, 990);

      canvas.toBlob(blob => {
        if (!activeRef.current) return;
        if (!blob) {
          setActionError('포토카드 이미지를 만들 수 없습니다. 다시 시도해 주세요.');
          return;
        }
        try {
          downloadBlob(blob, reportFilename('명예의전당_포토카드', 'png'));
        } catch {
          setActionError('포토카드를 저장할 수 없습니다. 브라우저의 다운로드 설정을 확인해 주세요.');
        }
      }, 'image/png');
    } catch {
      setActionError('포토카드를 만들 수 없습니다. 다시 시도해 주세요.');
    }
  };

  const generalText = generalNeis.lines.length ? generalNeis.lines.map(line => `• ${line}`).join('\n') : `[빈칸] ${NO_RECORD_TEXT}`;
  const handleCopyAllNeis = () => {
    void copyToClipboard(withDraftNotice(`[${generalNeis.title}]\n${generalText}\n\n[모둠별 문장 초안]\n${draftListText(neisCommentList)}`), () => {
      setCopiedAll(true);
      scheduleCopyReset('all');
    });
  };

  // 고친 글은 저절로 지우지 않는다. 지울 때는 한 번 더 묻는다.
  const restoreDraft = (groupId: string) => {
    if (!window.confirm('직접 고친 글이 지워져요. 처음 초안으로 되돌릴까요?')) return;
    patchDraft(before => ({ edits: without(before.edits, groupId), editing: null }));
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      id="class-report-print"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="수업 리포트와 생활기록부 문장 초안"
      tabIndex={-1}
      className="fixed inset-0 z-[10010] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="bg-white text-slate-900 w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] animate-in fade-in zoom-in-95 duration-200 border border-slate-700/30">
        
        {/* 상단 툴바 */}
        <div className="relative print:hidden bg-slate-900 text-white px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-gradient-to-tr from-[var(--ui-action,var(--forest-accent,#566d4d))] to-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl shadow-inner">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight">생활기록부 문장 초안</h2>
              </div>
              <p className="text-sm text-slate-400 mt-0.5">
                {gameRoom?.name || '체육 수업'} • 모둠 기록으로 만들어요
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleDownloadCSV}
              title="모둠 기록과 문장 초안을 표로 저장"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl text-sm font-bold transition-all shadow-sm active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>CSV 저장</span>
            </button>
            <button
              onClick={handleDownloadPhotoCard}
              title="명예의 전당 포토카드 이미지 저장"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl text-sm font-bold transition-all shadow-sm active:scale-95"
            >
              <ImageIcon className="w-4 h-4" />
              <span>포토카드</span>
            </button>
            <button
              onClick={handlePrint}
              title="인쇄 및 PDF 저장"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--ui-action,var(--forest-accent,#566d4d))] hover:bg-[var(--ui-action-press,#3f5238)] text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl text-sm font-bold transition-all shadow-sm active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>인쇄 / PDF</span>
            </button>
            <button
              onClick={onClose}
              aria-label="리포트 닫기"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 탭 네비게이션 */}
        <div className="print:hidden bg-slate-100 border-b border-slate-200 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('neis')}
              className={`px-4 py-2 rounded-xl text-sm sm:text-sm font-black transition-all flex items-center gap-2 ${
                activeTab === 'neis'
                  ? 'bg-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] shadow-md shadow-indigo-600/20'
                  : 'text-slate-600 hover:text-slate-900 bg-white/70 hover:bg-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>📝 생활기록부 문장 초안</span>
            </button>
            <button
              onClick={() => setActiveTab('report')}
              className={`px-4 py-2 rounded-xl text-sm sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'report'
                  ? 'bg-[var(--ui-action,var(--forest-accent,#566d4d))] text-[color:var(--ui-on-action,var(--forest-on,#fff))] shadow-md shadow-cyan-600/20'
                  : 'text-slate-600 hover:text-slate-900 bg-white/70 hover:bg-white'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>📊 종합 수업 보고서</span>
            </button>
          </div>

          {activeTab === 'neis' && (
            <button
              onClick={handleCopyAllNeis}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[var(--ui-action,var(--forest-accent,#566d4d))] to-[var(--ui-action,var(--forest-accent,#566d4d))] hover:from-indigo-500 hover:to-cyan-500 text-[color:var(--ui-on-action,var(--forest-on,#fff))] rounded-xl text-sm font-bold transition-all shadow-sm active:scale-95"
            >
              {copiedAll ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copiedAll ? '모두 복사했어요' : '📋 초안 모두 복사'}</span>
            </button>
          )}
        </div>

        {actionError && (
          <p role="alert" className="print:hidden mx-6 my-3 p-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl">
            {actionError}
          </p>
        )}

        {/* 탭 1: 생활기록부 문장 초안 */}
        {activeTab === 'neis' && (
          <div className="record-draft p-4 sm:p-8 overflow-y-auto select-text">
            {/* 인쇄해도 첫 줄에 남는 알림 */}
            <div className="record-draft-notice">
              <AlertCircle aria-hidden="true" />
              <div>
                <strong>{DRAFT_NOTICE}</strong>
                <p className="print:hidden">점수와 등수로는 한 학생의 수준을 알 수 없어요. 성취수준은 선생님이 직접 골라 주세요.</p>
                <p className="hidden print:block">{gameRoom?.name || '체육 수업'} · {new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            </div>

            {/* 학년군·영역: 수준을 고른 모둠의 문장에만 쓰인다 */}
            <section className="record-draft-panel print:hidden" aria-label="학년군과 영역">
              <div className="record-draft-settings">
                <div role="group" aria-label="학년군">
                  <h3><SlidersHorizontal aria-hidden="true" />학년군</h3>
                  <div className="record-draft-chips">
                    {(['1~2학년', '3~4학년군', '5~6학년군'] as GradeGroupKey[]).map(grade => (
                      <button key={grade} type="button" aria-pressed={draft.grade === grade} onClick={() => patchDraft(() => ({ grade }))}>{gradeLabel(grade)}</button>
                    ))}
                  </div>
                </div>
                <div role="group" aria-label="영역">
                  <h3>영역</h3>
                  <div className="record-draft-chips">
                    {DOMAIN_CHOICES.map(([domain, label]) => (
                      <button key={domain} type="button" aria-pressed={draft.domain === domain} onClick={() => patchDraft(() => ({ domain }))}>{label}</button>
                    ))}
                  </div>
                </div>
              </div>
              <p>아래에서 성취수준을 고르면 이 학년군과 영역에 맞는 문장이 더해져요. NEIS에는 한글 500자(1,500바이트)까지 적을 수 있어요.</p>
            </section>

            {/* 우리 반 활동 기록 */}
            <section className="record-draft-panel" aria-labelledby="record-draft-class">
              <div className="record-draft-head">
                <h3 id="record-draft-class"><BookOpen aria-hidden="true" />{generalNeis.title}</h3>
                <button
                  type="button"
                  className="record-draft-button print:hidden"
                  disabled={!generalNeis.lines.length}
                  onClick={() => copyToClipboard(withDraftNotice(generalText), () => {
                    setCopiedGeneral(true);
                    scheduleCopyReset('general');
                  })}
                >
                  {copiedGeneral ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                  <span>{copiedGeneral ? '복사했어요' : '반 기록 복사'}</span>
                </button>
              </div>
              {generalNeis.lines.length
                ? <ul>{generalNeis.lines.map(line => <li key={line}>{line}</li>)}</ul>
                : <p className="record-draft-empty">{NO_RECORD_TEXT}</p>}
            </section>

            {/* 모둠별 문장 초안 */}
            <div className="record-draft-head">
              <h3>모둠별 문장 초안 ({neisCommentList.length}개 모둠)</h3>
              <p className="print:hidden">고르기 전에는 기록에 있는 일만 적혀요.</p>
            </div>
            {neisCommentList.length === 0 && <p className="record-draft-empty">아직 모둠이 없어요.</p>}
            {neisCommentList.map(item => {
              const id = item.groupId;
              const isEditing = draft.editing === id;
              const isEdited = draft.edits[id] !== undefined;
              const facts = [item.score > 0 && `${item.score.toLocaleString()}점`, item.missionsCount > 0 && `미션 ${item.missionsCount}개 완료`, item.isDefused && '마지막 미션까지 마침'].filter(Boolean);
              return (
                <section key={id} className="record-draft-panel record-draft-group" data-draft-group={item.groupName} aria-label={`${item.groupName} 문장 초안`}>
                  <div className="record-draft-head print:hidden">
                    <div className="record-draft-who">
                      <h4>{item.groupName}</h4>
                      <input
                        type="text"
                        placeholder="학생 이름"
                        aria-label={`${item.groupName} 학생 이름 (안 적어도 돼요)`}
                        title="이름을 적으면 초안이 '○○○ 학생은'으로 시작해요"
                        value={draft.names[id] || ''}
                        onChange={event => { const name = event.target.value; patchDraft(before => ({ names: { ...before.names, [id]: name } })); }}
                      />
                      <span>{item.hasRecord ? facts.join(' · ') : '활동 기록 없음'}</span>
                    </div>
                    <div className="record-draft-chips" role="group" aria-label={`${item.groupName} 성취수준`}>
                      <span aria-hidden="true">성취수준</span>
                      {LEVEL_CHOICES.map(([level, label]) => (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={item.level === level}
                          onClick={() => patchDraft(before => ({ levels: level ? { ...before.levels, [id]: level } : without(before.levels, id) }))}
                        >{label}</button>
                      ))}
                    </div>
                  </div>
                  <h4 className="hidden print:block">{draftHeading(item)}</h4>

                  {item.standardCodes.length > 0 && <p className="record-draft-standard print:hidden">참고 성취기준 {item.standardCodes.join(', ')} {item.standardTitle} · 실제 활동과 맞는지 확인해 주세요.</p>}

                  {isEditing
                    ? <textarea
                        className="print:hidden"
                        aria-label={`${item.groupName} 문장`}
                        placeholder="관찰한 내용을 적어 주세요."
                        rows={4}
                        value={draft.edits[id] ?? item.comment}
                        onChange={event => { const text = event.target.value; patchDraft(before => ({ edits: { ...before.edits, [id]: text } })); }}
                      />
                    : <p className={`print:hidden ${item.comment ? 'record-draft-text' : 'record-draft-empty'}`}>{item.comment || emptyDraftText(item)}</p>}
                  {/* 고치는 중에도 글 전체가 인쇄되게 인쇄용 글을 따로 둔다 */}
                  <p className="hidden print:block record-draft-text">{draftOrBlank(item)}</p>

                  {isEdited && <p className="record-draft-edited print:hidden">
                    <span>직접 고친 글이에요. 수준·학년군·영역·이름을 바꿔도 그대로 있어요.</span>
                    <button type="button" className="record-draft-button" onClick={() => restoreDraft(id)}><RefreshCw aria-hidden="true" />처음 초안으로</button>
                  </p>}

                  <div className="record-draft-foot print:hidden">
                    <span>{item.comment ? `${item.charCount}자 · ${item.byteCount.toLocaleString()} / 1,500바이트` : ''}</span>
                    <button type="button" className="record-draft-button" onClick={() => patchDraft(() => ({ editing: isEditing ? null : id }))}>
                      {isEditing ? <Check aria-hidden="true" /> : <Edit3 aria-hidden="true" />}
                      <span>{isEditing ? '다 적었어요' : item.comment ? '직접 고치기' : '직접 적기'}</span>
                    </button>
                    <button
                      type="button"
                      className="record-draft-button record-draft-button--main"
                      disabled={!item.comment}
                      onClick={() => copyToClipboard(withDraftNotice(item.comment), () => {
                        setCopiedGroupId(id);
                        scheduleCopyReset('group');
                      })}
                    >
                      {copiedGroupId === id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                      <span>{copiedGroupId === id ? '복사했어요' : '이 초안 복사'}</span>
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* 탭 2: 종합 수업 보고서 */}
        {activeTab === 'report' && (
          <div className="p-4 sm:p-8 overflow-y-auto space-y-6 print:p-0 print:space-y-4 font-sans text-sm">
            {/* 타이틀 */}
            <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
              <div>
                <span className="text-sm font-black text-[color:var(--ui-action,var(--forest-accent,#566d4d))] tracking-wider uppercase">
                  2022 개정 초등 체육과 스마트 수업 결과 보고서
                </span>
                <h1 className="text-2xl font-black text-slate-900 mt-1">
                  {gameRoom?.name || '체육 미션 원정대 수업'}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  작성일시: {new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <div className="text-right">
                <span className="px-3 py-1 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-sm font-bold font-mono">
                  PIN: {gameRoom?.pin_code || '----'}
                </span>
              </div>
            </div>

            {/* 핵심 지표 */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-sm text-slate-500 font-bold block mb-1">참여 모둠</span>
                <span className="text-2xl font-black text-slate-900 font-mono">{scores.length}</span>
                <span className="text-sm text-slate-400 block">개 모둠</span>
              </div>
              <div className="p-3 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] rounded-2xl border border-[var(--ui-line,var(--forest-line,#d8d6cc))]">
                <span className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-bold block mb-1">총 획득 점수</span>
                <span className="text-2xl font-black text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-mono">{totalScore.toLocaleString()}</span>
                <span className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] block">pts</span>
              </div>
              <div className="p-3 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] rounded-2xl border border-[var(--ui-line,var(--forest-line,#d8d6cc))]">
                <span className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-bold block mb-1">모둠 평균 점수</span>
                <span className="text-2xl font-black text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-mono">{avgScore.toLocaleString()}</span>
                <span className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] block">pts</span>
              </div>
              <div className="p-3 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] rounded-2xl border border-[var(--ui-line,var(--forest-line,#d8d6cc))]">
                <span className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-bold block mb-1">최종 완수율</span>
                <span className="text-2xl font-black text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-mono">{defusedCount}</span>
                <span className="text-sm text-[color:var(--ui-action,var(--forest-accent,#566d4d))] block">개 조 ({scores.length > 0 ? Math.round((defusedCount/scores.length)*100) : 0}%)</span>
              </div>
            </div>

            {/* 명예의 전당 */}
            <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl border border-amber-200">
              <h3 className="text-sm font-black text-amber-900 uppercase flex items-center gap-1.5 mb-3">
                <Award className="w-4 h-4 text-amber-600" />
                오늘의 명예의 전당 (Top 3)
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white/80 p-3 rounded-xl border border-amber-200 text-center">
                  <span className="text-xl">{placeMedal(0)}<span className="sr-only">{placeName(0)}</span></span>
                  <span className="block font-black text-sm text-slate-800 mt-1">{top1?.group_name || '-'}</span>
                  <span className="text-sm font-black font-mono text-amber-600">{top1?.score?.toLocaleString() || 0}점</span>
                </div>
                <div className="bg-white/80 p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-xl">{placeMedal(1)}<span className="sr-only">{placeName(1)}</span></span>
                  <span className="block font-black text-sm text-slate-800 mt-1">{top2?.group_name || '-'}</span>
                  <span className="text-sm font-black font-mono text-slate-600">{top2?.score?.toLocaleString() || 0}점</span>
                </div>
                <div className="bg-white/80 p-3 rounded-xl border border-amber-100 text-center">
                  <span className="text-xl">{placeMedal(2)}<span className="sr-only">{placeName(2)}</span></span>
                  <span className="block font-black text-sm text-slate-800 mt-1">{top3?.group_name || '-'}</span>
                  <span className="text-sm font-black font-mono text-amber-700">{top3?.score?.toLocaleString() || 0}점</span>
                </div>
              </div>
              {alsoTiedText && <p className="mt-2 text-sm font-bold text-slate-800 text-center">{alsoTiedText}</p>}
            </div>

            {/* 모둠별 세부 성취 결과 */}
            <div>
              <h3 className="text-sm font-black text-slate-700 uppercase flex items-center gap-1.5 mb-2">
                <Users className="w-4 h-4 text-[color:var(--ui-action,var(--forest-accent,#566d4d))]" />
                모둠별 활동 기록
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left border-collapse border border-slate-200 rounded-xl overflow-hidden text-sm">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">순위</th>
                      <th className="py-2.5 px-3">모둠명</th>
                      <th className="py-2.5 px-3 text-right">최종 점수</th>
                      <th className="py-2.5 px-3 text-center">완료 미션</th>
                      <th className="py-2.5 px-3 text-center">해체 여부</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedScores.map((s, idx) => (
                      <tr key={s.id} className={idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                        <td className="py-2 px-3 font-bold text-slate-500 font-mono">{scored ? `${ranked[idx].rank}위` : '-'}</td>
                        <td className="py-2 px-3 font-bold text-slate-800">{s.group_name}</td>
                        <td className="py-2 px-3 font-black text-[color:var(--ui-action,var(--forest-accent,#566d4d))] font-mono text-right">{s.score.toLocaleString()}</td>
                        <td className="py-2 px-3 text-center text-slate-600">{s.completed_missions?.length || 0}개</td>
                        <td className="py-2 px-3 text-center font-bold">
                          {s.is_defused ? (
                            <span className="px-2 py-0.5 bg-[var(--ui-tint,var(--forest-tint,#e9efe3))] text-[color:var(--ui-action,var(--forest-accent,#566d4d))] rounded-full text-sm">완료</span>
                          ) : (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full text-sm">미완성</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <style>{`
          @media print {
            body { overflow: visible !important; }
            body * { visibility: hidden; }
            #class-report-print, #class-report-print * { visibility: visible; }
            #class-report-print .print\\:hidden { display: none !important; }
            /* 뒤 화면 높이에 갇히면 첫 줄(초안 알림)과 마지막 모둠이 잘린다. 뒤 화면을 빼고 창을 여러 쪽으로 흘려보낸다. */
            :is(.sui-scope, .teacher-admin) { overflow: visible !important; padding: 0 !important; min-height: 0 !important; background: white !important; }
            :is(.sui-scope, .teacher-admin) > *:not(#class-report-print) { display: none !important; }
            #class-report-print { position: static !important; display: block !important; overflow: visible !important; padding: 0 !important; background: white !important; }
            #class-report-print div[class*="backdrop-blur"] { backdrop-filter: none !important; background: white !important; }
            #class-report-print div[class*="max-w-"] { max-width: 100% !important; box-shadow: none !important; }
            #class-report-print div[class*="overflow-"] { overflow: visible !important; }
            #class-report-print div[class*="max-h-"] { max-height: none !important; }
          }
        `}</style>
      </div>
    </div>
  );
};
