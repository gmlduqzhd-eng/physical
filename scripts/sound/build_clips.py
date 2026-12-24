"""앱 효과음 녹음 파일(src/assets/sfx/*.mp3)을 다시 만드는 도구.

재료 1: VCSL(Versilian Community Sample Library, CC0 1.0) https://github.com/sgossner/VCSL
재료 2: 국립국악원 국악기 디지털 음원의 단음 WAV(공공누리 제1유형) https://www.gugak.go.kr/digitaleum/front/monotone/list.do
쓰는 법: python -I scripts/sound/build_clips.py <VCSL 원본 폴더> <국립국악원 WAV 폴더> [출력 폴더]
하는 일: 앞의 조용한 부분을 잘라 내고, 길이를 맞춰 부드럽게 끝내고, 짧은 구간 크기를 고르게 맞춘 뒤 한쪽 채널 MP3로 저장한다.
필요: ffmpeg(libmp3lame), numpy
"""
import os
import subprocess
import sys

import numpy as np

SR = 44100
I = 'Idiophones/Struck Idiophones/'
W = 'Aerophones/Edge-blown Aerophones/Ball Whistle/'
D = 'Membranophones/Struck Membranophones/Frame Drum/'
# 이름: (원본, 최대 길이 초, 저음 자르기 Hz)
CLIPS = {
    'go-1': (W + 'Main_BallWhistle_Short-001.wav', 0.55, 400),
    'stop-1': (W + 'Main_BallWhistle_Long-001.wav', 1.15, 400),
    'wood-1': (I + 'Woodblock/wood_click_f_rr1.wav', 0.3, 120),
    'wood-2': (I + 'Woodblock/wood_click_f_rr2.wav', 0.3, 120),
    'wood-3': (I + 'Woodblock/wood_click_mp.wav', 0.3, 120),
    'tap-1': (I + 'Woodblock/wood_click_pp_rr1.wav', 0.16, 120),
    'tap-2': (I + 'Woodblock/wood_click_pp_rr2.wav', 0.16, 120),
    'tap-3': (I + 'Woodblock/wood_click_pp_rr3.wav', 0.16, 120),
    'clap-1': (I + 'Claps/Clap_rr2.wav', 0.4, 120),
    'clap-2': (I + 'Claps/Clap_rr4.wav', 0.4, 120),
    'clap-3': (I + 'Claps/Clap_rr6.wav', 0.4, 120),
    'freeze-1': (I + 'Slapstick/slapstick_rr1.wav', 0.45, 120),
    'golden-1': (I + 'Triangles/Triangle1_Roll_rr1_Mid.wav', 1.1, 300),
    'reverse-1': ('Aerophones/Free Aerophones/Siren/Main_SirenWhistle-002.wav', 1.0, 200),
    'speed-1': (I + 'Shaker, Small/Mid_Shaker_Roll_Fast_rr1.wav', 0.8, 300),
    'marimba-b4': (I + 'Marimba/Marimba_hit_Outrigger_B4_med_01.wav', 0.9, 80),
    'marimba-f5': (I + 'Marimba/Marimba_hit_Outrigger_F5_med_01.wav', 0.9, 80),
    'marimba-c6': (I + 'Marimba/Marimba_hit_Outrigger_C6_med_01.wav', 0.9, 80),
    'marimba-f3': (I + 'Marimba/Marimba_hit_Outrigger_F3_med_01.wav', 1.0, 60),
    'chime-1': (I + 'Hand Chimes/sus_E5_r01_main.wav', 1.1, 200),
    'drum-1': (D + 'HDrumL_Hit_v3_rr1_Sum.wav', 0.7, 50),
    'drum-2': (D + 'HDrumL_Hit_v3_rr2_Sum.wav', 0.7, 50),
    'hand-1': (D + 'HDrumS_HitMuted_v3_rr1_Sum.wav', 0.35, 80),
    'hand-2': (D + 'HDrumS_HitMuted_v3_rr2_Sum.wav', 0.35, 80),
    'shake-1': (I + 'Shaker, Small/Mid_ShakerDouble_Down_rr1.wav', 0.3, 300),
    'shake-2': (I + 'Shaker, Small/Mid_ShakerDouble_Up_rr1.wav', 0.3, 300),
}

# 국립국악원 단음. 이름: (원본, 최대 길이 초, 저음 자르기 Hz, 끝을 줄이는 시간 초)
# 징은 여운이 14초나 이어져, 앞 1.2초는 그대로 두고 그 뒤로 천천히 줄인다(이어지는 말이 묻히지 않게).
GUGAK = {
    'gather-1': ('Jing_1.wav', 3.2, 60, 2.0),
    'kkwaenggwari-1': ('Kkwaenggwari_1_1.wav', 0.7, 200, 0.3),
}


def read(path, highpass):
    # 소수로 바꾼 뒤에 거른다. 16비트 그대로 거르면 징처럼 큰 녹음은 넘친 곳이 잘려 찌그러진다.
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-af', f'aformat=sample_fmts=fltp,highpass=f={highpass}',
                          '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(out, np.float32).astype(float)


def trim(a, seconds, fade_seconds=None):
    peak = np.abs(a).max()
    start = max(0, int(np.argmax(np.abs(a) > peak * 0.02)) - int(0.002 * SR))
    a = a[start:start + int(seconds * SR)].copy()
    loud = np.nonzero(np.abs(a) > peak * 0.004)[0]
    a = a[:loud[-1] + 1]
    fade = min(len(a), int((fade_seconds or max(0.03, min(0.25, seconds * 0.3))) * SR))
    a[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    lead = min(len(a), int(0.001 * SR))
    a[:lead] *= np.linspace(0, 1, lead)
    return a


def level(a, target=0.12, ceiling=0.82):
    """귀에 들리는 크기를 50ms 구간의 가장 큰 RMS로 맞춘다(낮은 소리는 A가중치 비슷하게 덜어 잰다)."""
    n = int(0.05 * SR)
    b = np.append(a[0], a[1:] - 0.94 * a[:-1])  # 낮은 소리를 덜어 낸 값
    rms = np.sqrt(np.convolve(np.pad(b, (0, n)) ** 2, np.ones(n) / n, 'same').max())
    ref = np.sqrt(np.convolve(np.pad(a, (0, n)) ** 2, np.ones(n) / n, 'same').max())
    a = a * (target / (0.5 * rms * 2.2 + 0.5 * ref))
    return a * min(1, ceiling / np.abs(a).max())


def write(a, path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                    '-codec:a', 'libmp3lame', '-b:a', '80k', path], input=a.astype(np.float32).tobytes(), check=True)


def applause(src):
    """여럿이 치는 손뼉: 녹음된 손뼉을 씨앗을 정해 둔 어긋난 간격으로 겹친다."""
    rng = np.random.default_rng(7)
    kinds = [trim(read(os.path.join(src, I, 'Claps', f'Clap_rr{i}.wav'), 150), 0.4) for i in range(1, 7)]
    kinds += [trim(read(os.path.join(src, I, 'Claps', f'SoloClap_vl{i}.wav'), 150), 0.3) for i in (2, 3, 4)]
    kinds = [k / np.abs(k).max() for k in kinds]
    out = np.zeros(int(2.0 * SR))
    for person in range(11):
        t, gap = rng.uniform(0.0, 0.16), rng.uniform(0.19, 0.27)
        far = rng.uniform(0.25, 0.8)
        while t < 1.65:
            k = kinds[rng.integers(len(kinds))]
            rate = rng.uniform(0.9, 1.12)
            k = np.interp(np.arange(0, len(k) - 1, rate), np.arange(len(k)), k)
            at = int(t * SR)
            piece = k[:len(out) - at] * far * (1 if t < 0.9 else max(0, (1.75 - t) / 0.85))
            out[at:at + len(piece)] += piece
            t += gap * rng.uniform(0.88, 1.14)
    return out


def main():
    src, gugak = sys.argv[1], sys.argv[2]
    dst = sys.argv[3] if len(sys.argv) > 3 else 'src/assets/sfx'
    os.makedirs(dst, exist_ok=True)
    total = 0
    jobs = [(name, os.path.join(src, path), seconds, highpass, None) for name, (path, seconds, highpass) in CLIPS.items()]
    jobs += [(name, os.path.join(gugak, path), seconds, highpass, fade) for name, (path, seconds, highpass, fade) in GUGAK.items()]
    for name, path, seconds, highpass, fade in jobs:
        a = level(trim(read(path, highpass), seconds, fade))
        write(a, os.path.join(dst, name + '.mp3'))
        size = os.path.getsize(os.path.join(dst, name + '.mp3'))
        total += size
        print(f'{name:14} {len(a) / SR:5.2f}s {size:6d}B peak {np.abs(a).max():.2f}')
    a = level(trim(applause(src), 1.9), target=0.14)
    write(a, os.path.join(dst, 'cheer-1.mp3'))
    size = os.path.getsize(os.path.join(dst, 'cheer-1.mp3'))
    print(f'cheer-1        {len(a) / SR:5.2f}s {size:6d}B  합계 {total + size}B')


if __name__ == '__main__':
    main()
