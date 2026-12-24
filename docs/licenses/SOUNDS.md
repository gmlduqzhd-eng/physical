# 소리 파일의 출처와 이용 조건

앱에 들어 있는 소리 파일을 모두 적는다. 파일을 더하거나 바꾸면 이 표도 함께 고친다(`scripts/sound-core.test.ts`가 빠진 파일을 찾는다).

## 효과음 녹음 1: VCSL (`src/assets/sfx/`)

- 출처: [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL), Versilian Studios
- 이용 조건: CC0 1.0 (저작권 포기). 출처를 적을 의무는 없지만 고마운 마음으로 적는다.
- 가져온 판: 커밋 `c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e`, 이용 조건 확인일 2026-12-23
- 고친 것: 앞뒤를 자르고, 끝을 부드럽게 줄이고, 크기를 맞춰 한쪽 채널 MP3로 바꿨다. 다시 만들기: `scripts/sound/build_clips.py`

| 파일 | 쓰는 곳 | 원본 |
| --- | --- | --- |
| `go-1.mp3` | 시작 신호 | Aerophones/Edge-blown Aerophones/Ball Whistle/Main_BallWhistle_Short-001.wav |
| `stop-1.mp3` | 끝·멈춤 신호 | Aerophones/Edge-blown Aerophones/Ball Whistle/Main_BallWhistle_Long-001.wav |
| `wood-1.mp3` | 준비·초읽기 | Idiophones/Struck Idiophones/Woodblock/wood_click_f_rr1.wav |
| `wood-2.mp3` | 준비·초읽기 | Idiophones/Struck Idiophones/Woodblock/wood_click_f_rr2.wav |
| `wood-3.mp3` | 준비·초읽기 | Idiophones/Struck Idiophones/Woodblock/wood_click_mp.wav |
| `tap-1.mp3` | 단추 누르기 | Idiophones/Struck Idiophones/Woodblock/wood_click_pp_rr1.wav |
| `tap-2.mp3` | 단추 누르기 | Idiophones/Struck Idiophones/Woodblock/wood_click_pp_rr2.wav |
| `tap-3.mp3` | 단추 누르기 | Idiophones/Struck Idiophones/Woodblock/wood_click_pp_rr3.wav |
| `clap-1.mp3` | 동작 바꾸기 | Idiophones/Struck Idiophones/Claps/Clap_rr2.wav |
| `clap-2.mp3` | 동작 바꾸기 | Idiophones/Struck Idiophones/Claps/Clap_rr4.wav |
| `clap-3.mp3` | 동작 바꾸기 | Idiophones/Struck Idiophones/Claps/Clap_rr6.wav |
| `freeze-1.mp3` | 깜짝 이벤트(얼음) | Idiophones/Struck Idiophones/Slapstick/slapstick_rr1.wav |
| `golden-1.mp3` | 깜짝 이벤트(황금) | Idiophones/Struck Idiophones/Triangles/Triangle1_Roll_rr1_Mid.wav |
| `reverse-1.mp3` | 깜짝 이벤트(거꾸로) | Aerophones/Free Aerophones/Siren/Main_SirenWhistle-002.wav |
| `speed-1.mp3` | 깜짝 이벤트(빨리빨리) | Idiophones/Struck Idiophones/Shaker, Small/Mid_Shaker_Roll_Fast_rr1.wav |
| `marimba-b4.mp3` | 성공·점수·놀이 음악 | Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_B4_med_01.wav |
| `marimba-f5.mp3` | 성공·점수·놀이 음악 | Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_F5_med_01.wav |
| `marimba-c6.mp3` | 성공·점수·놀이 음악 | Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_C6_med_01.wav |
| `marimba-f3.mp3` | 성공·점수·놀이 음악 | Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_F3_med_01.wav |
| `chime-1.mp3` | 말하기 앞 알림 | Idiophones/Struck Idiophones/Hand Chimes/sus_E5_r01_main.wav |
| `drum-1.mp3` | 박자·놀이 음악 | Membranophones/Struck Membranophones/Frame Drum/HDrumL_Hit_v3_rr1_Sum.wav |
| `drum-2.mp3` | 박자·놀이 음악 | Membranophones/Struck Membranophones/Frame Drum/HDrumL_Hit_v3_rr2_Sum.wav |
| `hand-1.mp3` | 박자·놀이 음악 | Membranophones/Struck Membranophones/Frame Drum/HDrumS_HitMuted_v3_rr1_Sum.wav |
| `hand-2.mp3` | 박자·놀이 음악 | Membranophones/Struck Membranophones/Frame Drum/HDrumS_HitMuted_v3_rr2_Sum.wav |
| `shake-1.mp3` | 놀이 음악 | Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav |
| `shake-2.mp3` | 놀이 음악 | Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Up_rr1.wav |
| `cheer-1.mp3` | 축하·결과 발표 | Idiophones/Struck Idiophones/Claps 의 손뼉 9가지를 겹쳐 만듦 |

## 효과음 녹음 2: 국립국악원 (`src/assets/sfx/`)

- 출처: 국립국악원, [국악기 디지털 음원 > 단음](https://www.gugak.go.kr/digitaleum/front/monotone/list.do) (국립국악원 누리집 https://www.gugak.go.kr)
- 이용 조건: 공공누리 제1유형(출처표시). 음원 받는 화면에 그렇게 적혀 있다. [국립국악원 저작권정책](https://www.gugak.go.kr/site/homepage/menu/viewMenu?menuid=001007002)에 따르면 제1유형은 출처만 적으면 자유롭게 쓸 수 있고, **출처(발행 연도, 국립국악원 이름과 누리집 주소, 표시된 경우 작성자 이름)는 반드시 적어야 한다.** 확인일 2026-12-24
- 발행 연도·작성자: 음원 받는 화면에 적혀 있지 않아 적지 못했다. 나중에 적히면 출처에 함께 적는다.
- 앱에 적은 곳: 소리 미리듣기(`/checks?tab=sound`)의 ‘소리의 출처’. 이 소리를 쓰는 동안에는 지우지 않는다.
- 고친 것: 앞뒤를 자르고, 끝을 부드럽게 줄이고, 크기를 맞춰 한쪽 채널 MP3로 바꿨다. 다시 만들기: `scripts/sound/build_clips.py`(원본 WAV는 크기가 커서 저장소에 넣지 않았다. 위 누리집에서 받는다)

| 파일 | 쓰는 곳 | 원본 |
| --- | --- | --- |
| `gather-1.mp3` | 모이기 | 타악기 > 징 > 타격음 강, Jing_1.wav |
| `kkwaenggwari-1.mp3` | 축하 | 타악기 > 꽹과리 > 갱 강, Kkwaenggwari_1_1.wav |

## 음악

| 파일 | 쓰는 곳 | 출처 |
| --- | --- | --- |
| `src/assets/expedition-theme.mp3` | 메뉴 배경음악 | 사용자가 준비한 곡(파일 정보에 Suno로 만들었다고 적혀 있음). 이용 조건은 만든 계정의 요금제에 따른다 |

놀이 중 음악은 파일이 아니라 위 녹음을 앱이 그 자리에서 이어 치는 것이다(`soundEffects.ts`의 `startBgm`, 가락과 장단은 새로 지음).

## 우리 선생님 목소리

선생님이 직접 녹음한 말은 그 기기에만 저장되고 이 저장소나 서버에 올라가지 않는다.
