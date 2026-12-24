import { nextTextScale, setTextScale, toggleTvMode, useDisplayPrefs, type TextScale } from '../../application/displayPrefs';
import { useTheme } from '../../application/ThemeContext';
import { setFxPrefs, useFxPrefs } from '../../application/fxPrefs';
import { sfxCoin, unlockAudio } from '../../application/soundEffects';
import { getVoicePrefs, setVoiceOn, setVoicePrefs, useVoicePrefs } from '../../application/voicePrefs';
import './DisplayButtons.css';

const SCALE_LABEL: Record<TextScale, string> = { normal: '보통', large: '크게', xlarge: '더 크게' };

/** 교실 TV 모드 켜기·끄기. 진행 화면 어디에나 둘 수 있다. */
export function TvModeButton({ className = '' }: { className?: string }) {
  const { tvMode } = useDisplayPrefs();
  return <button type="button" className={`display-btn ${className}`.trim()} aria-pressed={tvMode} onClick={toggleTvMode}>
    <span aria-hidden="true">📺</span> TV 모드 {tvMode ? '끄기' : '켜기'}
  </button>;
}

/** 글씨 크기: 보통 → 크게 → 더 크게. */
export function TextScaleButton({ className = '' }: { className?: string }) {
  const { textScale } = useDisplayPrefs();
  return <button type="button" className={`display-btn ${className}`.trim()} aria-label={`글씨 크기: ${SCALE_LABEL[textScale]}. 눌러서 바꿔요`} onClick={() => setTextScale(nextTextScale(textScale))}>
    <span aria-hidden="true">가</span> 글씨 {SCALE_LABEL[textScale]}
  </button>;
}

/** 음성 안내 켜기·끄기. 모든 활동(대표 게임·반 전체 진행·다른 활동의 음성 코칭)에 한 번에 적용된다. */
export function VoiceGuideButton({ className = '' }: { className?: string }) {
  const { on } = useVoicePrefs();
  return <button type="button" className={`display-btn ${className}`.trim()} aria-pressed={on} onClick={() => setVoiceOn(!on)}>
    <span aria-hidden="true">{on ? '🔊' : '🔇'}</span> 음성 안내 {on ? '끄기' : '켜기'}
  </button>;
}

/** 되풀이되는 신호를 처음 한 번만 읽을지, 모두 읽을지. */
export function ReadAllButton({ className = '' }: { className?: string }) {
  const { talk } = useVoicePrefs(), all = talk === 'all';
  return <button type="button" className={`display-btn ${className}`.trim()} aria-pressed={all} title={all ? '같은 신호가 다시 나와도 매번 읽어요' : '같은 신호는 처음 한 번만 읽고 그다음부터 손뼉 소리를 내요'} onClick={() => setVoicePrefs({ ...getVoicePrefs(), talk: all ? 'less' : 'all' })}>
    <span aria-hidden="true">💬</span> 신호 모두 읽기 {all ? '끄기' : '켜기'}
  </button>;
}

/** 효과음: 켜기 → 작게 → 끄기. 바꾸면 그 크기로 한 번 들려준다. */
export function FxButton({ className = '' }: { className?: string }) {
  const { on, level } = useFxPrefs();
  const now = !on ? '꺼짐' : level === 'soft' ? '작게' : '보통';
  const next = () => {
    setFxPrefs(!on ? { on: true, level: 'normal' } : level === 'normal' ? { level: 'soft' } : { on: false });
    unlockAudio(); sfxCoin();
  };
  return <button type="button" className={`display-btn ${className}`.trim()} aria-label={`효과음: ${now}. 눌러서 바꿔요`} onClick={next}>
    <span aria-hidden="true">{on ? '🔔' : '🔕'}</span> 효과음 {now}
  </button>;
}

/** 밝은 화면 ↔ 어두운 화면. */
export function ThemeButton({ className = '' }: { className?: string }) {
  const { isDark, toggleTheme } = useTheme();
  return <button type="button" className={`display-btn ${className}`.trim()} aria-pressed={isDark} onClick={toggleTheme}>
    <span aria-hidden="true">{isDark ? '☀️' : '🌙'}</span> {isDark ? '밝은 화면으로' : '어두운 화면으로'}
  </button>;
}
