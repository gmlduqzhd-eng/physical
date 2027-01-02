# 땀방울 원정대

초등 체육 수업을 TV 한 대(또는 모둠 휴대폰)로 진행하는 웹 앱이다.
저장소는 `gmlduqzhd-eng/physical`, 운영 주소는 <https://physical-pi.vercel.app>.
React + TypeScript + Vite로 만들고 Vercel에 배포한다(빌드 설정은 `vercel.json`). 서버는 Supabase다.

## 주요 화면

| 주소 | 무엇 |
|---|---|
| `/` | 첫 화면: 수업 시작 · 학생 들어가기 · 활동 찾기, 날마다 바뀌는 그림 카드 네 장, 앱이 맡는 일(도구), 이런 날엔 단추 |
| `/today` | 오늘 수업 40분(준비운동 → 본게임 → 정리운동 → 돌아보기). 진행 중 비가 오면 체육관·교실용으로 바꾸기 |
| `/week` | 여러 차시 계획(반 반응을 보고 짜기)과 종목 연속 차시(배드민턴·보자기 배구·티볼 3차시) |
| `/games` | 활동 찾기. 검색하면 활동 목록 밖의 도구·안전 수업·연속 차시 바로가기도 나온다 |
| `/tools` | 수업 도구 11가지: 모둠 이어 넘기, 역할 교대, 8박 동작 만들기, 카운트다운, 레이스 시계, 리그 대진표 등 |
| `/sports`, `/safety` | 종목 교실(28종목 한 차시 6단계), 안전 교실(다중밀집·응급, 수영장 가기 전) |
| `/class-progress`, `/journey` | 우리 반 기록: 반응, 반응 이유, 활동 발자국(저절로 차는 30칸), 학기 정리 한 장 / 수업 도장 지도(선생님이 찍는 도장) |
| `/teacher/...`, `/lobby`, `/join` | 수업방 만들기(로그인 필요)와 학생 입장 |
| `/manual`, `/manual/student` | 이용 안내: 선생님용(처음 세 단계, 목차·접는 칸)과 학생용. 예전 `/guide`·`/about`·`/demo`·`/try`는 여기로 이어진다 |

## 기록이 저장되는 곳

- 반 목록, 반별 반응·도장 지도·연속 차시 진행, 주간 계획은 **이 기기의 브라우저**(localStorage)에 저장한다. 학생 이름은 받지 않는다.
- 반 관리 칸에서 **기록 파일로 보관·가져오기**를 할 수 있다(`src/domain/classBackup.ts`).
- 선생님이 로그인해 있으면 기록이 바뀔 때 **계정에 자동으로 한 벌** 올린다. 다른 기기에서 그 뒤에 올린 기록은 덮어쓰지 않고 묻는다(`src/application/cloudAutoSync.ts`).
- 수업 도구의 진행 상태는 그 탭에만(sessionStorage) 둔다.
- 서비스워커(`public/sw.js`)가 수업에 쓰는 화면을 미리 받아 두어 인터넷이 끊겨도 열린다. '인터넷 없이 쓰기 준비'를 누르면 모든 화면을 받는다.

## 개발과 검사

```bash
npm ci
npm run dev        # 개발 서버
npm run build      # 타입 검사 + 빌드
npm run lint
```

단위 검사(브라우저 없이):

```bash
npm run test:game-review   # 도메인·화면 규칙 검사(scripts/*.test.ts)
npm test                   # 실행 중 되돌아가면 안 되는 것(runtime-regressions)
npm run test:ui
```

브라우저 검사는 빌드한 뒤 미리보기 서버(4173)를 띄우고 돌린다:

```bash
npx vite preview --host 127.0.0.1 --port 4173 --strictPort &
npm run test:catalog:ci      # 등록된 모든 활동을 휴대폰 크기로 열어 본다(절반만: 뒤에 -- --shard=1/2)
npm run test:signature:e2e   # 대표 게임
npm run test:mobile:ci       # 주요 화면 × 화면 크기의 가로 넘침·누르는 크기
npm run test:records:e2e     # 반 관리·보관·주간 계획·학기 정리
npm run test:lesson-ideas    # 수업 도구·비 오는 날·연속 차시·검색·이용 안내·오프라인
```

수업방 흐름과 계정 기능은 가짜 Supabase 응답으로 검사한다(실제 데이터베이스에 닿지 않는다):

```bash
npm run test:journeys:local  # 가짜 주소로 빌드 → 4174에서 수업방 흐름 + 계정 보관 검사
```

같은 검사가 `.github/workflows/checks.yml`에서 PR마다, 그리고 main에 합친 뒤에 돈다(verify, catalog 두 묶음, screens). 검사를 고칠 때는 건너뛰지 말고 원인을 고친다.

**main에 합치면 검사가 끝나기 전에 바로 배포된다.** 배포는 빌드만 하고 검사 실패로 막히지 않으므로, PR의 검사가 모두 통과한 것을 본 뒤에 합친다. 배포 순서와 글꼴 다시 만들기는 [현재 운영 안내](docs/operations-guide.md)에 있다.

## 화면을 고칠 때 지킬 것

- 색은 `src/presentation/ui.css`의 토큰(`--ui-*`)만 쓴다. 화면 파일에 `#hex`를 새로 적으면 검사가 막는다.
- 글씨는 14px 이상, 누르는 곳은 44px 이상.
- TV(1920×1080, TV 모드)에서 학생이 볼 내용이 한 화면에 들어오는지, 휴대폰(390px)에서 가로로 넘치지 않는지 본다.
- 학생 이름·개인 기록은 받지 않는다. 카메라·마이크 소리는 저장하지 않는다.

## 서버(Supabase)를 바꿀 때

- 변경은 `supabase/migrations/`에 새 파일로 만든다. 기존 migration을 다시 실행하거나 고치지 않는다.
- 운영 DB에는 관리자가 SQL Editor에서 직접 적용한다. 적용 전에 내용을 검토하고, 적용 뒤 확인 쿼리로 검증한다. 아직 넣지 않았을 수 있는 것은 [입장 번호와 AI 지키기](docs/server-join-guard-20270102.md)와 [수업방 서버에 새 규칙 넣기](docs/server-room-guard-20261225.md)이고, 되돌리는 SQL은 `supabase/rollback/`에 둔다.
- 비밀 값(키·토큰)은 저장소나 대화에 적지 않는다.
- `supabase_schema.sql`은 파괴적 구형 설치를 막는다. 빈 DB에는 `supabase/install_empty.psql`을 쓴다.

## 그 밖의 폴더

- `video/`: 소개 영상 제작 도구(장면 명세, 화면 녹화, 합성). 만든 영상은 저장소에 넣지 않는다.
- `docs/`: 설계와 서버 작업 기록.

## 작업 기록

### 2026-11-15 협동 놀이 개선

대표 경험 3개, 공용 화면 수업, 분산 단서 비밀지도, 역할·도움·끝장면,
공개 수업 구성 공유를 구현했다. 새 지도 규칙은 새 원정에서만 사용하며
기존 수업 기록·교사/학생/TV 권한은 유지한다.
구현 범위, 격리 검증 결과와 아직 수행하지 않은 운영 적용·배포는
[협동 게임 경험 개선 기록](docs/PLAY_REDESIGN_20261115.md)을 참고한다.

### 2026-11-13 서버 보완 작업

기준 HEAD는 `96aa15b058fe8b0e6939ddf7c0cdc29b2ac498fe`이고 작업 브랜치는
`codex/server-hardening-20261113`이다. 기존 미커밋 폴더와 분리해 작성했다.
최초 격리 검증 이후 명시 승인을 받아 2026-11-13 신규 마이그레이션 3개를
운영 DB에 적용하고 실제 교사·학생·TV 동작을 확인한 뒤 배포했다.
운영 초기화와 비밀 교체는 수행하지 않았다.

- [신규 설치·기존 DB 업그레이드 절차](docs/SERVER_HARDENING_RUNBOOK.md)
- [권한 매트릭스](docs/SERVER_HARDENING_PERMISSION_MATRIX.md)
- [실제 검증 결과와 미실행 항목](docs/SERVER_HARDENING_VERIFICATION.md)
- [백업·운영 적용·실동작 확인 기록](docs/SERVER_HARDENING_PRODUCTION_20261113.md)
- [남은 Security Advisor 경고 점검과 후속 보완](docs/SECURITY_ADVISOR_REVIEW_20261113.md)
- [공유 번역 RPC의 비공개 구현 분리와 호환성 검증](docs/TRANSLATION_RPC_ISOLATION_20261113.md)

`supabase_schema.sql`은 파괴적 구형 설치를 차단한다. 빈 Supabase DB에는
`supabase/install_empty.psql`을, 기존 DB에는 검토한 신규 migration만 사용한다.
기존 migration 파일을 다시 실행해 운영을 복구하거나 과거 작업 폴더를 통째로
배포하지 않는다. 자세한 순서와 검증 명령은 위 문서를 따른다.
