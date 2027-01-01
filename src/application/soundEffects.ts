// 효과음과 놀이 음악.
//
// 자연스럽게 들리게 하는 규칙
// - 실제 녹음(호루라기·나무·손뼉·마림바·북…)을 먼저 쓴다(soundClips.ts가 넣어 준다). 같은 소리도 여러 번 친 녹음을 번갈아 쓴다.
// - 녹음을 아직 못 받았거나 풀지 못하면 둥근 파형(sine·triangle)으로 만든 소리로 대신한다. 각진 파형은 쓰지 않는다.
// - 소리마다 뜻이 하나다: 짧은 호루라기=시작(sfxGo), 긴 호루라기=끝(sfxStop), 나무=준비·초읽기, 손뼉=동작 바꾸기(sfxChange),
//   마림바=잘했어요·점수, 꽹과리와 여럿 손뼉=축하(sfxCheer), 징=모이기(sfxGather). 깜짝 이벤트 넷은 소리도 넷이다(sfxSurprise).
//   한 음 '삐'=한 번 마침, 올라가는 두 음=빨라져요(sfxTimed: 체력 측정 연습처럼 정해진 때에 나는 신호).
// - 신호 소리가 끝난 뒤에 말이 나오게, 소리가 언제 끝나는지 알려 준다(msUntilSignalEnds).
// - 아주 옅은 울림을 섞고, 맨 끝에 압축기를 둬서 소리가 겹쳐도 찢어지지 않는다. 같은 효과음이 70ms 안에 다시 오면 한 번만 낸다.
// - 음성 안내가 나오는 동안 놀이 음악(과 효과음 조금)을 줄인다(duckForSpeech).
// 이 파일은 다른 파일을 불러오지 않는다. 소리 기능이 없는 브라우저(오래된 기기·테스트 환경)에서도 예외 없이 조용히 넘어간다.

let audioCtx: AudioContext | null = null;
let bgmInterval: ReturnType<typeof setInterval> | null = null;
let bgmGain: GainNode | null = null;

function getCtx() {
  try {
    const audioWindow = window as Window & { webkitAudioContext?: typeof AudioContext };
    const AudioContextConstructor = window.AudioContext || audioWindow.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AudioContextConstructor();
    // iOS는 전화·알림 뒤에 'interrupted'가 되고, 다른 브라우저는 'suspended'가 된다. 둘 다 다시 깨운다.
    const state = audioCtx.state as AudioContextState | 'interrupted';
    if (state === 'suspended' || state === 'interrupted') {
      void audioCtx.resume?.()?.catch?.(() => {});
    }
    return audioCtx;
  } catch { return null; }
}

/** 멈춰 있던 오디오가 이만큼 넘게 멈춰 있었으면, 그동안 부른 소리는 내지 않는다(깨어날 때 한꺼번에 터지지 않게). */
export const SUSPENDED_DROP_MS = 2000;
let suspendedSince: number | null = null;
/** 지금 소리를 예약해도 되는지: 돌고 있으면 늘 된다. 멈춘 지 오래면 버린다(첫 손짓으로 깨우는 짧은 순간은 허용). */
function playable(ctx: AudioContext, now = Date.now()): boolean {
  if (ctx.state === 'running' || ctx.state === undefined) { suspendedSince = null; return true; }
  if (suspendedSince === null) suspendedSince = now;
  return now - suspendedSince < SUSPENDED_DROP_MS;
}
/** 테스트용: 멈춤 기록을 지운다. */
export function resetAudioSuspension() { suspendedSince = null; }

/** 손동작 안에서 소리를 깨운다. 출력 길도 미리 만들어 둔다(압축기가 자리 잡기 전이면 첫 소리가 작게 난다). */
export function unlockAudio() {
  const ctx = getCtx();
  if (!ctx) return;
  void ctx.resume?.()?.catch?.(() => {});
  suspendedSince = null; // 방금 깨웠으니, 오래 멈춰 있었더라도 이어지는 소리는 낸다
  bus(ctx);
}

// === 효과음 켜기·크기 ===

export type FxLevel = 'normal' | 'soft';
export interface FxPrefs { on: boolean; level: FxLevel }
export const FX_LEVEL_GAIN: Readonly<Record<FxLevel, number>> = { normal: 1, soft: 0.45 };
let fxPrefs: FxPrefs = { on: true, level: 'normal' };
/** 효과음 설정(fxPrefs.ts)이 바뀔 때 부른다. */
export function setFxPrefs(next: FxPrefs) {
  fxPrefs = { ...next };
  if (audioCtx && audioCtx.state !== 'closed') glideTo(buses.get(audioCtx)?.fxLevel?.gain, fxGain(), audioCtx, 0.05);
}
/** 효과음이 켜져 있는지. 꺼 두었으면 손뼉 대신 말로 알려야 한다. */
export const fxAudible = () => fxPrefs.on;
const fxGain = () => FX_LEVEL_GAIN[fxPrefs.level] * (speaking ? DUCK_FX : 1);

// === 공용 출력(울림·압축·줄이기) ===

interface Bus { fx: AudioNode; fxLevel: GainNode | null; bgm: AudioNode; bgmLevel: GainNode | null; out: AudioNode }
const buses = new WeakMap<object, Bus>();
/** 울림 길의 세기. 실제로 섞이는 양은 마른 소리보다 18dB쯤 작다(작은 교실 느낌, 체육관에서 흐려지지 않게). */
export const REVERB_WET = 0.55;
/** 음성 안내 중 배경음악·효과음 크기(원래 크기에 곱한다). */
export const DUCK_BGM = 0.35;
export const DUCK_FX = 0.8;

/** 작은 교실의 울림: 벽에서 먼저 돌아오는 소리 몇 개 + 높은 소리부터 사라지는 꼬리. */
function makeImpulse(ctx: AudioContext, seconds = 0.5) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  const early = [[0.007, 0.8], [0.013, 0.62], [0.019, 0.5], [0.029, 0.4], [0.041, 0.28]] as const;
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      low += (Math.random() * 2 - 1 - low) * (0.6 * (1 - t) + 0.06);
      data[i] = low * 0.35 * Math.pow(1 - t, 4);
    }
    for (const [at, level] of early) {
      const k = Math.floor((at + ch * 0.0017) * ctx.sampleRate);
      if (k < length) data[k] += level * (ch ? -1 : 1);
    }
  }
  return impulse;
}

/** 효과음과 배경음악이 지나가는 길: 효과음 → (그대로 + 옅은 울림) → 압축기 → 스피커. 없는 기능은 건너뛴다. */
function bus(ctx: AudioContext): Bus {
  const known = buses.get(ctx);
  if (known) return known;
  let out: AudioNode = ctx.destination;
  try {
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6;
      comp.attack.value = 0.004; comp.release.value = 0.18;
      comp.connect(ctx.destination);
      out = comp;
    }
  } catch { out = ctx.destination; }
  let fx: AudioNode = out, fxLevel: GainNode | null = null, bgm: AudioNode = out, bgmLevel: GainNode | null = null;
  try {
    fxLevel = ctx.createGain(); fxLevel.gain.value = fxGain(); fxLevel.connect(out); fx = fxLevel;
    if (typeof ctx.createConvolver === 'function' && typeof ctx.createBuffer === 'function') {
      const verb = ctx.createConvolver(); verb.buffer = makeImpulse(ctx);
      const wet = ctx.createGain(); wet.gain.value = REVERB_WET;
      fxLevel.connect(verb); verb.connect(wet); wet.connect(out);
    }
    bgmLevel = ctx.createGain(); bgmLevel.gain.value = 1; bgmLevel.connect(out); bgm = bgmLevel;
  } catch { /* 기본 출력으로 */ }
  const made = { fx, fxLevel, bgm, bgmLevel, out };
  buses.set(ctx, made);
  return made;
}

function glideTo(param: AudioParam | undefined, value: number, ctx: AudioContext, seconds = 0.12) {
  if (!param) return;
  try {
    if (typeof param.setTargetAtTime === 'function') param.setTargetAtTime(value, ctx.currentTime, seconds / 3);
    else param.value = value;
  } catch { /* 무시 */ }
}

let speaking = false;
let duckWatchdog: ReturnType<typeof setTimeout> | null = null;
/** 말이 끝났다는 알림이 오지 않아도 이 시간 뒤에는 배경음악을 되돌린다(기본값). */
export const DUCK_WATCHDOG_MS = 12000;
/**
 * 음성 안내가 시작·끝날 때 부른다: 말하는 동안 배경음악과 효과음을 줄인다.
 * maxMs: 말이 끝났다는 알림(onend)이 끝내 오지 않을 때 대비해 이 시간 뒤 저절로 되돌린다.
 */
export function duckForSpeech(active: boolean, maxMs = DUCK_WATCHDOG_MS) {
  if (duckWatchdog) { clearTimeout(duckWatchdog); duckWatchdog = null; }
  if (active) duckWatchdog = setTimeout(() => { duckWatchdog = null; if (speaking) duckForSpeech(false); }, Math.max(1000, maxMs));
  speaking = active;
  const ctx = audioCtx;
  if (!ctx || ctx.state === 'closed') return;
  const b = buses.get(ctx);
  if (!b) return;
  glideTo(b.bgmLevel?.gain, active ? DUCK_BGM : 1, ctx, active ? 0.12 : 0.45);
  glideTo(b.fxLevel?.gain, fxGain(), ctx, active ? 0.08 : 0.3);
}
export const isSpeechDucking = () => speaking;

// === 소리 재료 ===

/** 칠 때마다 조금씩 다르게(테스트에서 바꿀 수 있게). */
let random: () => number = () => Math.random();
export function setSoundRandom(fn: (() => number) | null) { random = fn ?? (() => Math.random()); }
const vary = (value: number, spread: number) => value * (1 + (random() * 2 - 1) * spread);

/** 같은 효과음은 이 시간 안에 한 번만 낸다. */
export const SFX_REPEAT_GAP_MS = 70;
const lastPlayed = new Map<string, number>();
let lastAnySfx = -Infinity;
let signalUntil = -Infinity;
/** 말이 뒤로 물러나야 하는 신호 소리(호루라기·성공·축하…)가 끝날 때까지 남은 시간(ms). 누르기·초읽기 같은 짧은 소리는 넣지 않는다. */
export const msUntilSignalEnds = () => Math.max(0, signalUntil - Date.now());
function holdSpeech(seconds: number) { if (!audioCtx || !playable(audioCtx)) return; signalUntil = Math.max(signalUntil, Date.now() + seconds * 1000); }
function allow(key: string) {
  if (!fxPrefs.on) return false;
  const now = Date.now();
  const last = lastPlayed.get(key);
  if (last !== undefined && now - last < SFX_REPEAT_GAP_MS) return false;
  lastPlayed.set(key, now);
  lastAnySfx = now;
  return true;
}
/** 마지막 효과음이 난 뒤 지난 시간(음성 앞 알림음이 다른 소리와 겹치지 않게). */
export const msSinceLastSfx = () => Date.now() - lastAnySfx;

/** 녹음 이름(src/assets/sfx의 파일 이름)으로 풀어 둔 소리를 찾아 주는 함수. soundClips.ts가 넣어 준다. */
let findClip: ((name: string) => AudioBuffer | null) | null = null;
export function setSoundClips(find: ((name: string) => AudioBuffer | null) | null) { findClip = find; }
const lastTake = new Map<string, string>();
interface ClipOptions { volume?: number; delay?: number; rate?: number; /** 높이·크기를 흔들지 않는다(가락·박자). */ steady?: boolean; out?: AudioNode; at?: number }
/** 녹음 하나를 낸다. 여러 이름을 주면 바로 앞에 쓰지 않은 것을 고른다. 녹음이 없으면 false(부른 쪽이 만든 소리로 대신한다). */
function clip(names: string | readonly string[], opts: ClipOptions = {}): boolean {
  if (!findClip) return false;
  const ctx = getCtx();
  if (!ctx) return false;
  if (!playable(ctx)) return true;
  try {
    const list = typeof names === 'string' ? [names] : names, key = list.join();
    const fresh = list.length > 1 ? list.filter(n => n !== lastTake.get(key)) : list;
    const name = fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
    const buffer = findClip(name);
    if (!buffer) return false;
    lastTake.set(key, name);
    const { volume = 1, delay = 0, rate = 1, steady = false, out, at } = opts;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = steady ? rate : vary(rate, 0.015);
    gain.gain.value = steady ? volume : vary(volume, 0.08);
    source.connect(gain); gain.connect(out ?? bus(ctx).fx);
    source.start(at ?? ctx.currentTime + delay);
    source.onended = () => { try { source.disconnect(); gain.disconnect(); } catch { /* 무시 */ } };
    return true;
  } catch { return false; }
}
/** 마림바 한 음(MIDI 번호). 가까운 높이의 녹음을 조금 옮겨 친다. */
const MARIMBA: readonly (readonly [string, number])[] = [['marimba-f3', 53], ['marimba-b4', 71], ['marimba-f5', 77], ['marimba-c6', 84]];
function marimba(midi: number, opts: ClipOptions = {}): boolean {
  const [name, root] = MARIMBA.reduce((a, b) => Math.abs(b[1] - midi) < Math.abs(a[1] - midi) ? b : a);
  return clip(name, { ...opts, steady: true, rate: Math.pow(2, (midi - root) / 12) });
}

/** 말소리 녹음(우리 선생님 목소리)을 낸다. 멈추는 함수를 돌려준다. 낼 수 없으면 null. */
export function playVoiceBuffer(buffer: AudioBuffer, volume: number, onEnd: () => void): (() => void) | null {
  const ctx = getCtx();
  if (!ctx || !playable(ctx)) return null;
  try {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer; gain.gain.value = volume;
    source.connect(gain); gain.connect(bus(ctx).out);
    source.onended = () => { try { source.disconnect(); gain.disconnect(); } catch { /* 무시 */ } onEnd(); };
    source.start(ctx.currentTime + 0.01);
    return () => { try { source.onended = null; source.stop(); source.disconnect(); gain.disconnect(); } catch { /* 무시 */ } };
  } catch { return null; }
}
/** 녹음 파일을 소리로 푼다(사용자 동작 전에도 된다). */
export async function decodeSound(bytes: ArrayBuffer): Promise<AudioBuffer | null> {
  try {
    const w = window as Window & { webkitOfflineAudioContext?: typeof OfflineAudioContext };
    const Offline = window.OfflineAudioContext || w.webkitOfflineAudioContext;
    if (!Offline) return null;
    const ctx = new Offline(1, 1, 44100);
    // 오래된 사파리는 약속(Promise) 대신 콜백만 부른다.
    return await new Promise<AudioBuffer | null>(done => { const p = ctx.decodeAudioData(bytes, done, () => done(null)); p?.then?.(done, () => done(null)); });
  } catch { return null; }
}

interface ToneOptions {
  type?: OscillatorType;
  /** 0~1 사이 크기 */ volume?: number;
  delay?: number;
  attack?: number;
  /** 위(배음)로 얹을 둥근 소리의 높이 비율과 크기: 맑은 종소리처럼 들리게. */ overtone?: { ratio: number; level: number } | null;
  /** 끝으로 갈수록 높이가 이만큼(비율) 바뀐다. */ bend?: number;
  /** 높이·길이 흔들기를 끈다(박자처럼 정확해야 할 때). */ steady?: boolean;
  pan?: number;
  /** 이어 줄 곳(기본은 효과음 출력). */ out?: AudioNode;
}

/** 둥근 소리 하나: 짧게 커졌다 지수로 사라진다. */
function tone(freq: number, duration: number, opts: ToneOptions = {}) {
  const ctx = getCtx();
  if (!ctx || !playable(ctx)) return;
  try {
    const { type = 'sine', volume = 0.15, delay = 0, attack = 0.008, overtone = { ratio: 2, level: 0.18 }, bend = 0, steady = false, pan, out } = opts;
    const f = steady ? freq : vary(freq, 0.025);
    const d = Math.max(0.03, steady ? duration : vary(duration, 0.05));
    const t0 = ctx.currentTime + delay;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(volume, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    let tail: AudioNode = env;
    if (pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner(); p.pan.value = pan; env.connect(p); tail = p;
    }
    tail.connect(out ?? bus(ctx).fx);
    const voices: OscillatorNode[] = [];
    const add = (frequency: number, kind: OscillatorType, level: number) => {
      const osc = ctx.createOscillator();
      osc.type = kind;
      osc.frequency.setValueAtTime(frequency, t0);
      if (bend) osc.frequency.exponentialRampToValueAtTime(Math.max(20, frequency * (1 + bend)), t0 + d);
      let node: AudioNode = osc;
      if (level < 1) { const g = ctx.createGain(); g.gain.value = level; osc.connect(g); node = g; }
      node.connect(env);
      osc.start(t0); osc.stop(t0 + d + 0.02);
      voices.push(osc);
    };
    add(f, type, 1);
    if (overtone) add(f * overtone.ratio, 'sine', overtone.level);
    voices[0].onended = () => { for (const v of voices) { try { v.disconnect(); } catch { /* 무시 */ } } try { env.disconnect(); tail.disconnect(); } catch { /* 무시 */ } };
  } catch { /* 소리 실패는 게임을 멈추지 않는다 */ }
}

interface NoiseOptions { volume?: number; delay?: number; filter?: BiquadFilterType; from?: number; to?: number; q?: number; /** 바람처럼 부풀었다 사라진다(기본은 때리는 소리처럼 바로 사라짐). */ swell?: boolean; /** 이어 줄 곳(기본은 효과음 출력). */ out?: AudioNode }
/** 걸러 낸 잡음: 나무 블록 째깍·바람 휙 같은 소리. */
function noise(duration: number, opts: NoiseOptions = {}) {
  const ctx = getCtx();
  if (!ctx || !playable(ctx)) return;
  try {
    const { volume = 0.12, delay = 0, filter = 'bandpass', from = 1800, to, q = 1.2, swell = false, out } = opts;
    const d = Math.max(0.02, vary(duration, 0.05));
    const t0 = ctx.currentTime + delay;
    const size = Math.max(1, Math.floor(ctx.sampleRate * d));
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(volume, t0 + (swell ? d * 0.45 : 0.004));
    if (swell) env.gain.linearRampToValueAtTime(0.0001, t0 + d);
    else env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    let node: AudioNode = source;
    if (typeof ctx.createBiquadFilter === 'function') {
      const bq = ctx.createBiquadFilter();
      bq.type = filter; bq.Q.value = q;
      bq.frequency.setValueAtTime(vary(from, 0.03), t0);
      if (to) bq.frequency.exponentialRampToValueAtTime(to, t0 + d);
      source.connect(bq); node = bq;
    }
    node.connect(env);
    env.connect(out ?? bus(ctx).fx);
    source.start(t0); source.stop(t0 + d + 0.02);
    source.onended = () => { try { source.disconnect(); node.disconnect(); env.disconnect(); } catch { /* 무시 */ } };
  } catch { /* 무시 */ }
}

// 음 높이(Hz)
const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, D5 = 587.33;

// === 효과음 ===

/** 단추 누르기: 손가락으로 나무를 톡. */
export function sfxTap() {
  if (!allow('tap')) return;
  if (clip(['tap-1', 'tap-2', 'tap-3'], { volume: 0.3 })) return;
  tone(880, 0.07, { volume: 0.06, overtone: { ratio: 2.5, level: 0.12 } });
}

/** 작은 딸깍: 고르기·박자 세기 전. */
export function sfxClick() {
  if (!allow('click')) return;
  if (clip(['tap-1', 'tap-2', 'tap-3'], { volume: 0.22, rate: 1.25 })) return;
  tone(1400, 0.035, { volume: 0.05, overtone: null, attack: 0.002 });
}

/** 여러 음을 한 번에 조금만 흔든다: 음끼리는 늘 맞는다. */
const tuned = () => vary(1, 0.004);

/** 성공: 도-미-솔-도로 올라가는 마림바. */
export function sfxSuccess() {
  if (!allow('success')) return;
  holdSpeech(0.75);
  if (marimba(72, { volume: 0.48 })) { marimba(76, { volume: 0.48, delay: 0.1 }); marimba(79, { volume: 0.52, delay: 0.2 }); marimba(84, { volume: 0.62, delay: 0.31 }); return; }
  const k = tuned();
  tone(C5 * k, 0.22, { type: 'triangle', volume: 0.11, steady: true });
  tone(E5 * k, 0.22, { type: 'triangle', volume: 0.11, delay: 0.09, steady: true });
  tone(G5 * k, 0.26, { type: 'triangle', volume: 0.11, delay: 0.18, steady: true });
  tone(C6 * k, 0.5, { volume: 0.12, delay: 0.28, steady: true, overtone: { ratio: 2, level: 0.25 } });
}

/** 아쉬움: 낮고 부드러운 두 음. */
export function sfxFail() {
  if (!allow('fail')) return;
  holdSpeech(0.5);
  if (marimba(57, { volume: 0.48 })) { marimba(53, { volume: 0.48, delay: 0.19 }); return; }
  tone(330, 0.2, { type: 'triangle', volume: 0.1, overtone: null, bend: -0.04 });
  tone(262, 0.34, { type: 'triangle', volume: 0.1, delay: 0.16, overtone: null, bend: -0.08 });
}

function woodblock(level = 1, lift = 0) {
  if (clip(['wood-1', 'wood-2', 'wood-3'], { volume: 1.1 * level, rate: 1 + lift })) return;
  noise(0.05, { volume: 0.7 * level, filter: 'bandpass', from: 1700 * (1 + lift), q: 6 });
  tone(1250 * (1 + lift), 0.09, { type: 'triangle', volume: 0.4 * level, overtone: null, attack: 0.003 });
}

/** 준비: 나무를 한 번 똑. 1초마다 부르면 '똑, 똑, 똑'이 된다. */
export function sfxCountdown() {
  if (!allow('countdown')) return;
  woodblock(1);
}

/** 뽑기·고르기 결과: 마림바 한 음. */
export function sfxPop() {
  if (!allow('pop')) return;
  if (marimba(77, { volume: 0.5 })) return;
  tone(620, 0.14, { volume: 0.2, overtone: null, bend: 0.6, attack: 0.004 });
}

/** 점수: 마림바로 짧게 솔-도. 실제로 점수를 얻었을 때만 쓴다. */
export function sfxCoin() {
  if (!allow('coin')) return;
  if (marimba(79, { volume: 0.36 })) { marimba(84, { volume: 0.42, delay: 0.09 }); return; }
  tone(988, 0.1, { volume: 0.09, overtone: { ratio: 3, level: 0.12 }, steady: true });
  tone(1319, 0.28, { volume: 0.1, delay: 0.08, overtone: { ratio: 3, level: 0.12 }, steady: true });
}

/** 동작 바꾸기: 손뼉 한 번. */
export function sfxChange() {
  if (!allow('change')) return;
  if (clip(['clap-1', 'clap-2', 'clap-3'], { volume: 1.7 })) return;
  noise(0.09, { volume: 0.9, filter: 'bandpass', from: 1500, q: 0.9 });
}

/** 시작: 짧은 호루라기 한 번. 말은 그 뒤에 나온다. */
export function sfxGo() {
  if (!allow('go')) return;
  holdSpeech(0.55);
  if (!clip('go-1', { volume: 1, steady: true })) whistleTone(0.4);
}

/** 끝·멈춤: 긴 호루라기. 시작과 헷갈리지 않게 길이가 두 배 넘게 다르다. */
export function sfxStop() {
  if (!allow('stop')) return;
  holdSpeech(1.15);
  if (!clip('stop-1', { volume: 0.7, steady: true })) whistleTone(1.05);
}

/** 모이기·모든 활동 끝: 징. */
export function sfxGather() {
  if (!allow('gather')) return;
  holdSpeech(1.3);
  if (clip('gather-1', { volume: 0.7, steady: true })) return;
  tone(196, 1.6, { type: 'triangle', volume: 0.16, attack: 0.02, bend: -0.03, overtone: { ratio: 2.4, level: 0.3 } });
}

/** 축하 장단: 꽹과리를 갱, 갱, 갱 세 번. [치는 때(초), 크기, 빠르기] — 날카로운 소리라 손뼉보다 작게 섞고, 칠 때마다 조금 다르게 친다. */
const KKWAENGGWARI: readonly (readonly [number, number, number])[] = [[0, 0.62, 1], [0.2, 0.5, 1.012], [0.4, 0.72, 0.994]];
/** 축하: 꽹과리 세 번과 여럿이 치는 손뼉. */
export function sfxCheer() {
  if (!allow('cheer')) return;
  holdSpeech(1.4);
  for (const [delay, volume, rate] of KKWAENGGWARI) clip('kkwaenggwari-1', { volume, delay, rate, steady: true });
  if (clip('cheer-1', { volume: 0.85 })) return;
  for (let i = 0; i < 9; i++) noise(0.07, { volume: 0.5, filter: 'bandpass', from: 1300 + (i % 3) * 300, q: 0.9, delay: i * 0.13 + (i % 2) * 0.03 });
}

/** 결과 발표: 마림바 가락과 손뼉. delay는 끝 호루라기 뒤에 이어 낼 때 쓴다(초). */
export function sfxFanfare(delay = 0) {
  if (!allow('fanfare')) return;
  holdSpeech(delay + 1.5);
  if (marimba(79, { volume: 0.7, delay })) {
    marimba(79, { volume: 0.55, delay: delay + 0.15 });
    for (const [note, at] of [[72, 0.3], [76, 0.3], [79, 0.3], [84, 0.32]] as const) marimba(note, { volume: 0.62, delay: delay + at });
    clip('cheer-1', { volume: 0.7, delay: delay + 0.3 });
    return;
  }
  const k = tuned();
  const chord = (notes: number[], at: number, length: number, volume: number) => notes.forEach((n, i) => tone(n * k, length, { type: 'triangle', volume, delay: delay + at + i * 0.012, steady: true, overtone: { ratio: 2, level: 0.15 } }));
  chord([G5 / 2, D5, G5], 0, 0.18, 0.07);
  chord([G5 / 2, D5, G5], 0.16, 0.18, 0.07);
  chord([C5, E5, G5, C6], 0.32, 0.9, 0.08);
}

export type SurpriseSound = 'golden' | 'reverse' | 'freeze' | 'speed';
/** 깜짝 이벤트: 황금=트라이앵글, 거꾸로=오르내리는 피리, 얼음=딱!, 빨리빨리=흔드는 소리. 듣기만 해도 무엇인지 알 수 있게 모두 다르다. */
export function sfxSurprise(kind: SurpriseSound) {
  if (!allow(`surprise-${kind}`)) return;
  holdSpeech(kind === 'freeze' ? 0.2 : 0.6);
  switch (kind) {
    case 'golden': if (!clip('golden-1', { volume: 1.1 })) { tone(1976, 0.5, { volume: 0.07 }); tone(2637, 0.6, { volume: 0.06, delay: 0.08 }); } break;
    case 'reverse': if (!clip('reverse-1', { volume: 0.7 })) { tone(520, 0.25, { volume: 0.12, bend: 0.7, overtone: null }); tone(880, 0.3, { volume: 0.12, bend: -0.45, overtone: null, delay: 0.26 }); } break;
    case 'freeze': if (!clip('freeze-1', { volume: 3 })) woodblock(1.6, -0.2); break;
    case 'speed': if (!clip('speed-1', { volume: 1.2 })) for (let i = 0; i < 5; i++) noise(0.04, { volume: 0.14, filter: 'highpass', from: 3200, delay: i * 0.08 }); break;
  }
}

/** 음성 안내 바로 앞의 아주 짧은 종소리. 다른 소리가 막 났으면 내지 않는다. */
export function sfxEarcon() {
  if (msSinceLastSfx() < 600 || msUntilSignalEnds() > 0) return;
  if (!allow('earcon')) return;
  if (clip('chime-1', { volume: 0.32 })) return;
  tone(1318.5, 0.18, { volume: 0.05, overtone: { ratio: 2, level: 0.1 }, attack: 0.006 });
}

/** 녹음이 없을 때 쓰는 호루라기: 고르지 않게 떨리고 숨소리가 섞인다. */
function whistleTone(length: number, delay = 0, out?: AudioNode) {
  try {
    const ctx = getCtx();
    if (!ctx || !playable(ctx)) return;
    const now = ctx.currentTime + delay;
    const osc1 = ctx.createOscillator(), osc2 = ctx.createOscillator(), gain = ctx.createGain();
    osc1.type = 'sine'; osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(2150, now); osc2.frequency.setValueAtTime(2420, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.025);
    // 구슬이 도는 떨림: 간격과 깊이를 매번 다르게 한다(기계처럼 고르지 않게).
    for (let t = 0.03; t < length - 0.08;) {
      const step = vary(0.031, 0.25);
      osc1.frequency.linearRampToValueAtTime(vary(2360, 0.02), now + t); osc2.frequency.linearRampToValueAtTime(vary(2640, 0.02), now + t);
      gain.gain.linearRampToValueAtTime(vary(0.05, 0.4), now + t);
      t += step;
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    let tail: AudioNode = gain;
    if (typeof ctx.createBiquadFilter === 'function') {
      const soft = ctx.createBiquadFilter();
      soft.type = 'lowpass'; soft.frequency.value = 3400; soft.Q.value = 0.6;
      gain.connect(soft); tail = soft;
    }
    osc1.connect(gain); osc2.connect(gain); tail.connect(out ?? bus(ctx).fx);
    noise(length, { volume: 0.05, filter: 'bandpass', from: 2600, q: 1.5, swell: true, delay, out });
    osc1.start(now); osc2.start(now); osc1.stop(now + length); osc2.stop(now + length);
    osc1.onended = () => { for (const n of [osc1, osc2, gain, tail]) { try { n.disconnect(); } catch { /* 무시 */ } } };
  } catch { /* 소리 실패는 게임을 멈추지 않는다 */ }
}

// === 정해진 때에 내는 신호 ===

/** tick=초읽기, start=출발, lap=한 번 마침(삐), faster=빨라져요(올라가는 두 음), step·beat=발 박자, belly·knee=배와 무릎을 두드리는 소리, end=끝. */
export type TimedSignal = 'tick' | 'start' | 'lap' | 'faster' | 'step' | 'beat' | 'belly' | 'knee' | 'end';

/** 끝까지 같은 크기로 나는 맑은 '삐'. 사라지는 종소리보다 넓은 체육관에서 잘 들린다. */
function beep(ctx: AudioContext, freq: number, at: number, length: number, out: AudioNode) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(0.24, at + 0.012);
  env.gain.setValueAtTime(0.24, at + length - 0.05);
  env.gain.linearRampToValueAtTime(0.0001, at + length);
  env.connect(out);
  for (const [ratio, level] of [[1, 1], [2, 0.3]] as const) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(freq * ratio, at); gain.gain.value = level;
    osc.connect(gain); gain.connect(env);
    osc.start(at); osc.stop(at + length + 0.02);
    osc.onended = () => { try { osc.disconnect(); gain.disconnect(); env.disconnect(); } catch { /* 무시 */ } };
  }
}

/**
 * 신호를 오디오 시계에 미리 걸어 둔다: 화면이 바쁘거나 탭이 가려져 타이머가 늦어도 제때 난다.
 * delayMs 뒤에 나고, 돌려준 함수를 부르면 아직 나지 않은 소리를 거둔다. 낼 수 없으면(효과음 끔 등) null.
 */
export function sfxTimed(kind: TimedSignal, delayMs = 0): (() => void) | null {
  if (!fxPrefs.on) return null;
  const ctx = getCtx();
  if (!ctx || !playable(ctx)) return null;
  try {
    const delay = Math.max(0, delayMs) / 1000, at = ctx.currentTime + delay;
    const out = ctx.createGain();
    out.gain.value = 1; out.connect(bus(ctx).fx);
    const hold = (seconds: number) => { holdSpeech(delay + seconds); lastAnySfx = Date.now() + Math.max(0, delayMs); };
    switch (kind) {
      case 'tick': if (!clip(['wood-1', 'wood-2', 'wood-3'], { volume: 1.1, delay, out })) tone(1250, 0.09, { type: 'triangle', volume: 0.4, overtone: null, attack: 0.003, delay, out }); break;
      case 'start': hold(0.55); if (!clip('go-1', { volume: 1, steady: true, delay, out })) whistleTone(0.4, delay, out); break;
      case 'lap': hold(0.35); beep(ctx, 988, at, 0.35, out); break;
      case 'faster': hold(0.62); beep(ctx, 988, at, 0.18, out); beep(ctx, 1480, at + 0.24, 0.38, out); break;
      case 'step': case 'beat': { const first = kind === 'step'; if (!clip(first ? ['drum-1', 'drum-2'] : ['hand-1', 'hand-2'], { volume: first ? 0.95 : 0.7, steady: true, delay, out })) tone(first ? 262 : 392, 0.18, { type: 'triangle', volume: first ? 0.4 : 0.24, steady: true, overtone: { ratio: 2.3, level: 0.2 }, attack: 0.003, delay, out }); break; }
      case 'belly': tone(150, 0.2, { type: 'sine', volume: 0.5, steady: true, bend: -0.3, overtone: { ratio: 2.1, level: 0.3 }, attack: 0.004, delay, out }); noise(0.05, { volume: 0.1, filter: 'lowpass', from: 700, q: 0.7, delay, out }); break;
      case 'knee': noise(0.07, { volume: 0.34, filter: 'bandpass', from: 950, q: 0.9, delay, out }); tone(310, 0.07, { type: 'sine', volume: 0.16, steady: true, overtone: null, attack: 0.003, delay, out }); break;
      case 'end': hold(1.15); if (!clip('stop-1', { volume: 0.7, steady: true, delay, out })) whistleTone(1.05, delay, out); break;
    }
    return () => { try { out.gain.value = 0; out.disconnect(); } catch { /* 무시 */ } signalUntil = Math.min(signalUntil, Date.now()); };
  } catch { return null; }
}

/** 소리 시계에 미리 건 소리 묶음: 돌려준 함수를 부르면 남은 소리를 거둔다. 낼 수 없으면 null. */
function bundle(play: (out: AudioNode) => void): (() => void) | null {
  if (!fxPrefs.on) return null;
  const ctx = getCtx();
  if (!ctx || !playable(ctx)) return null;
  try {
    const out = ctx.createGain();
    out.gain.value = 1; out.connect(bus(ctx).fx);
    play(out);
    return () => { try { glideTo(out.gain, 0, ctx, 0.08); window.setTimeout(() => { try { out.disconnect(); } catch { /* 무시 */ } }, 200); } catch { /* 무시 */ } };
  } catch { return null; }
}
/** 가락 한 음(MIDI 번호). */
export const sfxNote = (midi: number, delayMs = 0): (() => void) | null => bundle(out => {
  const delay = Math.max(0, delayMs) / 1000;
  if (!marimba(midi, { volume: 0.8, delay, out })) tone(440 * Math.pow(2, (midi - 69) / 12), 0.5, { type: 'triangle', volume: 0.22, steady: true, delay, out });
});
/** 소리 탐험가의 둘레 소리를 seconds 동안 낸다. 잡음과 짧은 울림을 겹쳐 그때그때 다르게 만든다. */
export function sfxScape(kind: 'rain' | 'snow' | 'sea' | 'wind' | 'thunder' | 'horse' | 'clock' | 'drip', seconds: number): (() => void) | null {
  const each = (gap: number, fn: (at: number, i: number) => void) => { for (let t = 0, i = 0; t < seconds - 0.1; t += gap, i++) fn(t, i); };
  return bundle(out => {
    switch (kind) {
      case 'rain':
        each(0.9, at => { noise(1.9, { volume: 0.07, filter: 'highpass', from: 2400, q: 0.5, swell: true, delay: at, out }); noise(1.9, { volume: 0.04, filter: 'bandpass', from: 900, q: 0.5, swell: true, delay: at, out }); });
        each(0.11, at => noise(0.025, { volume: 0.04 + random() * 0.09, filter: 'bandpass', from: 2200 + random() * 3200, q: 2, delay: at + random() * 0.09, out }));
        break;
      case 'snow':
        each(0.72, at => { for (let i = 0; i < 5; i++) noise(0.05 + random() * 0.03, { volume: 0.44 - i * 0.05, filter: 'bandpass', from: 1500 + random() * 900 + i * 190, q: 2.6, delay: at + i * 0.045, out }); noise(0.14, { volume: 0.34, filter: 'lowpass', from: 420, q: 0.7, delay: at, out }); });
        break;
      case 'sea':
        each(2.5, at => { noise(3.4, { volume: 0.24, filter: 'lowpass', from: 420, to: 1500, q: 0.5, swell: true, delay: at, out }); noise(2.2, { volume: 0.06, filter: 'highpass', from: 3200, q: 0.5, swell: true, delay: at + 1, out }); });
        break;
      case 'wind':
        each(1.5, (at, i) => noise(2.7, { volume: 0.42, filter: 'bandpass', from: i % 2 ? 820 : 330, to: i % 2 ? 360 : 940, q: 3.2, swell: true, delay: at, out }));
        each(2.3, at => noise(1.9, { volume: 0.12, filter: 'bandpass', from: 1300, to: 800, q: 5, swell: true, delay: at + 0.5, out }));
        break;
      case 'thunder':
        each(2.9, at => { noise(0.3, { volume: 0.28, filter: 'bandpass', from: 1300, to: 420, q: 0.5, delay: at, out }); noise(2.5, { volume: 0.5, filter: 'lowpass', from: 620, to: 130, q: 0.6, delay: at + 0.06, out }); noise(1.6, { volume: 0.3, filter: 'lowpass', from: 260, q: 0.7, swell: true, delay: at + 0.7, out }); });
        break;
      case 'horse':
        each(0.62, at => [0, 0.15, 0.31].forEach((d, i) => { if (!clip(['wood-1', 'wood-2', 'wood-3'], { volume: i === 2 ? 1 : 0.7, rate: i === 2 ? 0.62 : 0.74, delay: at + d, out })) tone(i === 2 ? 420 : 540, 0.07, { type: 'triangle', volume: 0.3, overtone: null, attack: 0.003, delay: at + d, out }); }));
        break;
      case 'clock':
        each(0.5, (at, i) => { if (!clip('wood-1', { volume: 0.75, steady: true, rate: i % 2 ? 1.2 : 1.55, delay: at, out })) tone(i % 2 ? 900 : 1250, 0.05, { type: 'triangle', volume: 0.3, steady: true, overtone: null, attack: 0.002, delay: at, out }); });
        break;
      case 'drip':
        each(0.85, at => { const d = at + random() * 0.25, f = 850 + random() * 500; tone(f, 0.11, { volume: 0.3, bend: 0.75, overtone: null, attack: 0.003, delay: d, out }); tone(f * 1.5, 0.08, { volume: 0.1, bend: 0.5, overtone: null, delay: d + 0.13, out }); });
        break;
    }
  });
}

// === 햅틱(진동) 피드백 ===

/** 짧은 탭 진동 (50ms) — 카운트 증가, 터치 액션 등 */
export function hapticTap() {
  try { navigator?.vibrate?.(50); } catch { /* unsupported */ }
}

/** 무거운 진동 (100ms) — 게임 종료, 중요 이벤트 */
export function hapticHeavy() {
  try { navigator?.vibrate?.(100); } catch { /* unsupported */ }
}

/** 커스텀 패턴 진동 — [vibrate, pause, vibrate, ...] */
export function hapticPattern(pattern: number[]) {
  try { navigator?.vibrate?.(pattern); } catch { /* unsupported */ }
}

/** 더블 탭 진동 — 배지 획득, 레벨업 등 */
export function hapticDouble() {
  try { navigator?.vibrate?.([40, 60, 40]); } catch { /* unsupported */ }
}

// === 타이머 경고음 ===

/** 마지막 10초 초읽기. 나무 소리이고, 마지막 3초는 조금 더 크고 높다. soft: 음성이 숫자를 읽을 때는 작게 깐다. */
export function sfxTimerTick(remainSec: number, soft = false) {
  hapticTap();
  if (!allow(`tick${remainSec}`)) return;
  const left = Math.max(0, remainSec), near = left <= 3;
  woodblock((near ? 1.15 : 0.8) * (soft ? 0.4 : 1), near ? (4 - left) * 0.035 : 0);
}

// === 놀이 음악(북·나무·마림바) ===
//
// 녹음된 악기로 그 자리에서 이어 친다. 네 마디마다 가락을 새로 고르고 가끔 비워서, 짧은 토막이 되풀이되는 느낌이 나지 않는다.
// 녹음을 아직 못 받았으면 받을 때까지 조용하다(기계음으로 대신하지 않는다).

const BGM_STEP = 60 / 100 / 4; // 1분에 100박, 16분음표
const BGM_BAR = 16;
/** 한 마디(16칸)의 북·손북·흔들이. 숫자는 세기. */
const GROOVES = [
  { drum: [9, 0, 0, 0, 0, 0, 5, 0, 0, 0, 7, 0, 0, 0, 0, 0], hand: [0, 0, 0, 0, 7, 0, 0, 2, 0, 3, 0, 0, 7, 0, 0, 3], shake: [4, 0, 2, 0, 4, 0, 2, 0, 4, 0, 2, 0, 4, 0, 2, 1] },
  { drum: [9, 0, 0, 0, 0, 0, 0, 0, 7, 0, 5, 0, 0, 0, 0, 0], hand: [0, 0, 3, 0, 7, 0, 0, 0, 0, 2, 0, 3, 7, 0, 2, 0], shake: [3, 0, 2, 1, 4, 0, 2, 0, 3, 0, 2, 1, 4, 0, 2, 0] },
] as const;
const FILL = { drum: [9, 0, 0, 0, 0, 0, 5, 0, 7, 0, 0, 5, 0, 0, 8, 0], hand: [0, 0, 0, 0, 7, 0, 3, 0, 4, 4, 0, 5, 5, 0, 6, 7], shake: [4, 0, 2, 0, 4, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] } as const;
/** 두 마디 가락(칸, 음). 다장조 다섯 음이라 어떤 순서로 이어도 어울린다. */
const PHRASES: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 72], [4, 76], [6, 79], [10, 76], [16, 74], [20, 72], [24, 69]],
  [[2, 79], [4, 81], [8, 79], [12, 76], [18, 74], [20, 76], [24, 72]],
  [[0, 76], [3, 76], [6, 74], [8, 72], [16, 74], [19, 76], [22, 79], [24, 79]],
  [[4, 84], [6, 81], [8, 79], [14, 76], [16, 79], [22, 74], [24, 72]],
  [],
];
const BASS = [48, 48, 45, 53, 48, 45, 53, 55];
const bgmHolds = new Set<string>();
/** 멈춤·얼음·설명 중에는 음악을 멈춘다. 까닭(key)마다 따로 켜고 끈다. */
export function holdBgm(key: string, on: boolean) { if (on) bgmHolds.add(key); else bgmHolds.delete(key); }

export function startBgm(volume = 0.175) {
  stopBgm();
  const ctx = getCtx();
  if (!ctx) return;
  const out = bus(ctx).bgm;
  const loopGain = ctx.createGain();
  bgmGain = loopGain;
  loopGain.gain.value = 0.06 * (Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.175) / 0.175;
  loopGain.connect(out);

  let step = 0, next = 0, phrase = 0;
  const hit = (names: string | readonly string[], strength: number, at: number, volume: number) => { if (strength) clip(names, { at, out: loopGain, volume: volume * vary(strength / 9, 0.12) }); };
  // 0.1초마다 앞으로 0.3초 동안 칠 소리를 오디오 시계에 맞춰 예약한다(화면이 바빠도 박자가 흔들리지 않는다).
  bgmInterval = setInterval(() => {
    // A queued beat may run after stop/replay; it belongs only to this loop.
    if (bgmGain !== loopGain) return;
    if (!playable(ctx) || bgmHolds.size > 0 || !findClip?.('drum-1')) { next = 0; return; }
    try {
      const now = ctx.currentTime;
      // 처음이거나 멈췄다 이어질 때는 마디 처음부터 시작한다.
      if (next < now) { next = now + 0.06; step = Math.ceil(step / BGM_BAR) * BGM_BAR; }
      while (next < now + 0.3) {
        const bar = Math.floor(step / BGM_BAR), i = step % BGM_BAR;
        const groove = bar % 8 === 7 ? FILL : GROOVES[Math.floor(bar / 2) % GROOVES.length];
        hit(['drum-1', 'drum-2'], groove.drum[i], next, 3.2);
        hit(['hand-1', 'hand-2'], groove.hand[i], next, 1.8);
        hit(i % 4 === 0 ? 'shake-1' : 'shake-2', groove.shake[i], next, 1.5);
        if (i === 0 || i === 10) marimba(BASS[bar % BASS.length], { at: next, out: loopGain, volume: i ? 1.8 : 2.8 });
        // 앞의 네 마디는 북만. 그 뒤로 두 마디마다 가락을 고른다(바로 앞과 다른 것, 가끔은 쉼).
        if (step % (BGM_BAR * 2) === 0) phrase = bar < 4 ? PHRASES.length - 1 : (phrase + 1 + Math.floor(random() * (PHRASES.length - 1))) % PHRASES.length;
        for (const [at, note] of PHRASES[phrase]) if (at === step % (BGM_BAR * 2)) marimba(note, { at: next, out: loopGain, volume: vary(2.4, 0.15) });
        next += BGM_STEP; step++;
      }
    } catch { /* 무시 */ }
  }, 100);
}

export function stopBgm() {
  if (bgmInterval) {
    clearInterval(bgmInterval);
    bgmInterval = null;
  }
  if (bgmGain) {
    bgmGain.disconnect();
    bgmGain = null;
  }
}

export function isBgmPlaying() {
  return bgmInterval !== null;
}

/** 박자 소리 한 번: 첫 박은 북, 나머지는 손북(박자는 흔들지 않는다). */
export function sfxBeat(accent = false) {
  if (!fxPrefs.on) return;
  if (accent ? clip(['drum-1', 'drum-2'], { volume: 0.85, steady: true }) : clip(['hand-1', 'hand-2'], { volume: 0.75, steady: true })) return;
  tone(accent ? 262 : 392, 0.18, { type: 'triangle', volume: accent ? 0.4 : 0.24, steady: true, overtone: { ratio: 2.3, level: 0.2 }, attack: 0.003 });
}

/** 표현 활동의 소리 색깔. 물방울·북·바람·비·천둥·햇살을 서로 다르게 들리게 한다. */
export function sfxSoundColor(kind: 'drop' | 'drum' | 'wind' | 'rain' | 'thunder' | 'sun') {
  if (!fxPrefs.on) return;
  switch (kind) {
    case 'drop': tone(1180, 0.09, { volume: 0.14, bend: 0.5, overtone: null }); tone(1650, 0.07, { volume: 0.07, delay: vary(0.12, 0.2), bend: 0.4, overtone: null }); break;
    // 작은 스피커에서도 들리게 북의 가죽 치는 소리(300~1500Hz)를 함께 낸다.
    case 'drum': if (!clip(['drum-1', 'drum-2'], { volume: 1 })) { tone(110, 0.38, { volume: 0.32, bend: -0.35, overtone: { ratio: 2.3, level: 0.35 }, attack: 0.003 }); noise(0.08, { volume: 0.14, filter: 'bandpass', from: 700, q: 0.7 }); } break;
    case 'wind': noise(1.5, { volume: 0.1, filter: 'bandpass', from: 380, to: 900, q: 1.3, swell: true }); noise(1.2, { volume: 0.05, filter: 'bandpass', from: 1100, to: 600, q: 1.6, swell: true, delay: 0.3 }); break;
    case 'rain': for (let i = 0; i < 14; i++) noise(0.03, { volume: vary(0.05, 0.5), filter: 'highpass', from: vary(3200, 0.3), q: 0.8, delay: i * 0.06 + random() * 0.05 }); break;
    case 'thunder': noise(0.25, { volume: 0.16, filter: 'bandpass', from: 1100, to: 500, q: 0.6 }); noise(1.8, { volume: 0.26, filter: 'lowpass', from: 700, to: 160, q: 0.6, swell: true, delay: 0.08 }); tone(62, 1.1, { volume: 0.14, bend: -0.2, overtone: { ratio: 2.7, level: 0.3 } }); break;
    case 'sun': if (marimba(72, { volume: 0.4 })) { marimba(76, { volume: 0.4, delay: 0.14 }); marimba(79, { volume: 0.4, delay: 0.28 }); clip('chime-1', { volume: 0.3, delay: 0.42 }); } else { tone(C5, 0.7, { volume: 0.08, steady: true }); tone(E5, 0.7, { volume: 0.07, delay: 0.06, steady: true }); tone(G5, 0.8, { volume: 0.06, delay: 0.12, steady: true }); } break;
  }
}
