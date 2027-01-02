# 수업방 서버에 새 규칙 넣기

선생님이 직접 한 번만 하는 일이에요. 급하지 않아요. 하지 않아도 앱은 전과 똑같이 쓸 수 있어요.

> **꼭 먼저 읽어 주세요. 수업 결과가 지워지는 일이에요.**
>
> - 적용하면 ‘수업 종료’를 누르지 않고 잊은 방이 **한꺼번에 종료**되고, **그 7일 뒤에 점수와 결과가 모두 지워져요.** 지워지면 되살릴 수 없어요.
> - 내 방만이 아니에요. **이 앱을 쓰는 모든 선생님의 방**에 똑같이 적용돼요. 다른 선생님의 결과는 대신 저장할 수 없어요.
> - 되돌리기를 해도 이미 종료된 방은 다시 열리지 않아요. **며칠 전에 ‘3. 저장하고 알리기’를 먼저** 해 주세요.

순서는 **미리 보기 → 저장하고 알리기 → 붙여넣기 → 확인하기**예요. 붙여넣기는 10분쯤 걸려요.

지우는 일이 없는 다른 파일이 하나 더 있어요. [입장 번호와 AI 지키기](server-join-guard-20270102.md)예요. 둘 중 어느 것을 먼저 넣어도 돼요. 알릴 일이 없는 그쪽을 먼저 넣는 것이 편해요.

## 1. 무엇이 바뀌나요

1. **종료를 잊은 방 닫기.** ‘수업 종료’를 누르지 않은 방은 몇 달이 지나도 입장 번호가 살아 있었어요. 이제 매시 17분에 서버가 살펴보고 저절로 종료해요. 종료된 방의 결과는 전처럼 7일 뒤에 지워져요.
   - 시작한 방: 아무도 쓰지 않은 지 **24시간**이 지나면
   - 준비만 해 둔 방: 마지막으로 만진 지 **14일**이 지나면
   - 학생이나 전광판이 들어와 있는 방, 선생님이 앱을 쓰고 있는 동안의 방은 닫지 않아요.
2. **점수 아이템 막기.** 지금 수업에서 만드는 수업방에는 점수 아이템 화면이 없어요. 그런데 컴퓨터를 잘 아는 학생이 숨은 기능을 불러 다른 모둠 점수를 빼앗거나 999,999점을 넣을 수 있었어요. 이제 서버가 거절해요. 선생님이 점수를 고치는 일은 그대로예요.
3. **한 번 최대 점수 지키기.** ‘게임 점수 확인’을 꺼 둔 방에서도 선생님이 정한 최대 점수까지만 들어가요. 넘게 보내면 최대 점수만큼만 더해요. 한 학생이 1분에 20번, 10분에 10,000점보다 많이 보내면 버리지 않고 잠시 뒤에 받아요. 보통 놀이로는 닿지 않는 수예요.

## 2. 미리 보기

읽기만 하는 글이에요. 아무것도 바꾸지 않고, 수업방 이름도 보여 주지 않아요.

1. Supabase에 들어가 이 앱의 프로젝트를 열어요.
2. 왼쪽 메뉴에서 **SQL Editor**를 눌러요.
3. 빈 칸에 아래 글을 모두 붙여넣고 **Run**을 눌러요.

<!-- 미리 보기 -->
```sql
WITH room AS (
  SELECT r.id, r.teacher_id, r.status, r.created_at, r.started_at,
    (SELECT max(t.at) FROM (
      SELECT r.created_at AS at UNION ALL SELECT r.started_at
      UNION ALL SELECT least(m.expires_at, now()) FROM physical_internal.classroom_members m WHERE m.room_id = r.id
      UNION ALL SELECT least(v.expires_at, now()) FROM physical_internal.classroom_viewers v WHERE v.room_id = r.id
      UNION ALL SELECT g.updated_at FROM public.room_groups g WHERE g.room_id = r.id
      UNION ALL SELECT s.created_at FROM physical_internal.score_actions s JOIN public.room_groups g ON g.id = s.group_id WHERE g.room_id = r.id
      UNION ALL SELECT q.created_at FROM physical_internal.student_score_requests q WHERE q.room_id = r.id
      UNION ALL SELECT b.created_at FROM physical_internal.boss_damage_actions b WHERE b.room_id = r.id
    ) t WHERE t.at <= now()) AS last_used,
    EXISTS (SELECT 1 FROM physical_internal.classroom_members m WHERE m.room_id = r.id AND m.expires_at > now())
    OR EXISTS (SELECT 1 FROM physical_internal.classroom_viewers v WHERE v.room_id = r.id AND v.expires_at > now()) AS in_use
  FROM public.game_rooms r
), sorted AS (
  SELECT room.*, CASE
    WHEN teacher_id IS NULL THEN '5. 주인이 없는 옛날 방 → 그대로 둬요'
    WHEN status = 'finished' THEN '4. 이미 종료한 방 → 전처럼 종료 7일 뒤에 지워져요'
    WHEN in_use THEN '3. 지금 쓰거나 최근에 쓴 방 → 그대로 둬요'
    WHEN status = 'waiting' AND last_used < now() - interval '14 days' THEN '2. 준비만 하고 14일 넘게 둔 방 → 첫 정리 때 종료돼요'
    WHEN status <> 'waiting' AND started_at IS NULL AND last_used < now() - interval '24 hours' THEN '1-2. 멈춰 둔 방 → 적용하고 하루 뒤 종료돼요'
    WHEN status <> 'waiting' AND last_used < now() - interval '24 hours' THEN '1-1. 시작하고 종료를 잊은 방 → 첫 정리 때 종료돼요'
    ELSE '3. 지금 쓰거나 최근에 쓴 방 → 그대로 둬요' END AS kind
  FROM room
)
SELECT kind AS "어떤 방", count(*) AS "방 수", count(DISTINCT teacher_id) AS "만든 계정 수",
  count(*) FILTER (WHERE created_at > now() - interval '30 days') AS "만든 지 30일 안",
  count(*) FILTER (WHERE created_at <= now() - interval '30 days' AND created_at > now() - interval '90 days') AS "30~90일",
  count(*) FILTER (WHERE created_at <= now() - interval '90 days') AS "90일 넘음"
FROM sorted GROUP BY kind ORDER BY kind;
```

`1-1`, `1-2`, `2`로 시작하는 줄이 **저절로 종료되고, 그 7일 뒤에 지워질 방**이에요. 이 줄이 하나도 없으면 새로 지워질 방은 없어요.
이 수에는 **다른 선생님의 방도 들어 있어요.** ‘만든 계정 수’는 그 방들을 만든 계정이 몇 개인지예요.

## 3. 저장하고 알리기 (며칠 전에)

**내 결과 저장하기**

1. 앱 첫 화면에서 **수업 시작**을 누르고, ‘오늘 수업’ 화면의 **📱 모둠 폰으로 하기** → 맨 아래 **수업방 관리 · 다른 방법** → **내 수업 정리**를 눌러요. (주소로는 `/teacher/manage`, 화면 제목은 ‘관리자 운영실’이나 ‘내 수업 정리’)
2. 남길 수업마다 **결과 내려받기**를 눌러요. 글 파일로 저장돼요. 수업을 종료하지 않아도 돼요.
3. 받은 파일을 열어 모둠 점수가 있는지 확인해요.

옆에 있는 **이 수업 즉시 삭제**는 저장이 아니라 지우는 단추예요.
관리자 계정에는 ‘결과 내려받기’가 없는 방도 보여요. 다른 선생님 방이거나, **예전에 공유 코드로 만든 방**이에요.
예전에 공유 코드로 만든 내 방이라면, 먼저 **모둠 폰 수업** 화면 맨 아래 ‘수업방 관리 · 다른 방법’의 ‘새 탭·다른 기기에서 내 수업방 복구’에서 8자리 수업 PIN과 교사 복구키로 가져온 뒤 저장해 주세요. 복구키가 없으면 저장할 수 없어요.

**다른 선생님께 알리기.** 아래 글을 날짜만 고쳐서 보내 주세요.

> 땀방울 원정대에서 ‘수업 종료’를 누르지 않은 옛 수업방이 ○월 ○일에 모두 종료되고, 그 7일 뒤에 점수와 결과가 지워져요. 남길 결과가 있으면 앱 첫 화면에서 ‘수업 시작’을 누르고 ‘모둠 폰으로 하기’ → 맨 아래 ‘수업방 관리 · 다른 방법’ → ‘내 수업 정리’에서 ‘결과 내려받기’를 눌러 저장해 주세요. 예전에 공유 코드로 만든 방은 같은 칸의 ‘새 탭·다른 기기에서 내 수업방 복구’에서 먼저 가져와야 보여요.

종료된 뒤에도 지워지기 전 7일 동안은 같은 단추로 저장할 수 있어요.
지워진 수업은 새 수업방을 만들 때 나오는 ‘지난 설정으로’에서도 사라져요.

## 4. 붙여넣기

**수업이 없는 시간**에 해 주세요.

1. 저장소에서 이 파일을 열어요: `supabase/migrations/20261225090000_guided_room_guard_and_auto_close.sql`
2. 첫 줄부터 마지막 줄까지 **모두** 복사해요.
3. SQL Editor에서 새 창을 열고 붙여넣어요. 맨 아래가 `AS "매시간 정리 예약";`으로 끝나는지 꼭 봐요. 끝부분이 빠지면 빨간 글 없이 일부만 들어갈 수 있어요.
4. **Run**을 눌러요.
5. ‘지우는 명령이 들어 있다’는 영어 확인 창이 뜰 수 있어요. 7일 지난 방을 지우던 원래 기능이 이 파일에 함께 들어 있어서 그래요. Run이라고 적힌 단추를 한 번 더 누르면 돼요.

파일 안에 비밀번호나 열쇠는 없어요. 다른 파일은 붙여넣지 않아도 돼요.

## 5. 이렇게 나오면 잘된 거예요

아래쪽에 표 한 줄이 나와요.

| 결과 | 안내형 수업방 | 다음 정리 때 저절로 종료될 방 | 매시간 정리 예약 |
| --- | --- | --- | --- |
| 적용했어요 | (방 수) | (방 수) | 있어요 |

- **‘적용했어요’ 표가 안 보이면** 끝부분이 빠진 거예요. 파일 전체를 다시 복사해 한 번 더 실행해 주세요. 여러 번 실행해도 괜찮아요.
- ‘안내형 수업방’은 **모둠 폰 수업** 화면의 **수업방 만들기**로 만든 방이에요.
- ‘저절로 종료될 방’은 미리 보기의 `1-1`과 `2`를 더한 수와 비슷해요. 선생님이 앱에 들어와 있는 동안에는 그 선생님 방을 미루므로 더 작을 수 있어요.

**빨간 글이 나오면** 서버는 하나도 바뀌지 않은 거예요.

| 글의 내용 | 할 일 |
| --- | --- |
| 지금 수업방을 쓰는 사람이 있는 것 같아요 | 수업이 없는 시간에 다시 실행해요 |
| 처음부터 끝까지 모두 붙여넣고 | 파일 전체를 다시 복사해 실행해요 |
| 저장소의 기록과 내용이 달라요 / 있어야 할 것이 없어요 | 억지로 하지 말고 그 글을 그대로 복사해 개발 담당에게 보여 줘요 |
| 그 밖의 영어 글 | 파일 전체를 다시 복사해 한 번 더 해 보고, 또 나오면 그 글을 개발 담당에게 보여 줘요 |

## 6. 확인하기

바로 한 번, 그리고 **한 시간쯤 뒤에** 한 번 더 붙여넣고 Run을 눌러요. 이것도 읽기만 해요.

<!-- 확인 -->
```sql
SELECT "확인할 것", "결과" FROM (
  SELECT 1 AS n, '새 규칙이 들어갔나요' AS "확인할 것",
    CASE WHEN (SELECT count(*) FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
      WHERE s.nspname = 'physical_internal' AND (
        (p.proname IN ('classroom_effect','secure_attack_group','secure_purchase_classroom_buff','secure_increment_classroom_score','submit_classroom_score','secure_create_guided_classroom') AND p.prosrc LIKE '%guided_lesson%')
        OR (p.proname = 'cleanup_classrooms' AND p.prosrc LIKE '%classroom_idle%')
        OR (p.proname = 'managed_classrooms' AND p.prosrc LIKE '%autoCloseAt%'))) = 8
      THEN '네' ELSE '아니요. ‘4. 붙여넣기’를 다시 해 주세요.' END AS "결과"
  UNION ALL SELECT 2, '매시간 정리 예약이 켜져 있나요',
    CASE WHEN (SELECT count(*) FROM cron.job j WHERE j.jobname = 'physical-classroom-retention' AND j.schedule = '17 * * * *' AND j.command LIKE '%cleanup_classrooms(false)%') = 1
      THEN '네' ELSE '아니요. 개발 담당에게 알려 주세요.' END
  UNION ALL SELECT 3, '마지막 정리는 언제였나요 (한국 시각)',
    coalesce((SELECT to_char(max(m.ran_at) AT TIME ZONE 'Asia/Seoul', 'MM월 DD일 HH24:MI') FROM physical_internal.maintenance_runs m), '아직 없어요')
  UNION ALL SELECT 4, '적용한 뒤 저절로 종료된 방', (SELECT coalesce(sum((to_jsonb(m)->>'closed_rooms')::int), 0)::text || '개' FROM physical_internal.maintenance_runs m)
  UNION ALL SELECT 5, '정리하지 못한 방', (SELECT coalesce(sum((to_jsonb(m)->>'failed_rooms')::int), 0)::text || '개' FROM physical_internal.maintenance_runs m WHERE m.ran_at > now() - interval '1 day')
) t ORDER BY n;
```

- 위의 두 줄이 모두 ‘네’면 잘된 거예요. 한 시간 뒤에는 ‘마지막 정리’ 시각이 새로 바뀌고, ‘저절로 종료된 방’ 수가 나와요.
- ‘정리하지 못한 방’이 0개가 아니면 개발 담당에게 알려 주세요. 다른 방은 문제없이 정리돼요.
- 빨간 글이 나오면 위의 글을 처음부터 끝까지 다시 복사해 보고, 또 나오면 그 글을 개발 담당에게 보여 주세요.
- 결과를 내려받던 앱 화면(`/teacher/manage`)에는 열린 방마다 ‘쓰지 않으면 ○월 ○일 ○시쯤 저절로 종료돼요’라는 글이 보여요.
- 끝났으면 개발 담당에게 “서버 적용했어요”라고 알려 주세요. 개인정보 안내에 24시간·14일을 정확히 적어요.

## 7. 되돌리기

문제가 생기면 이 파일을 같은 방법으로 모두 붙여넣고 Run을 눌러요:
`supabase/rollback/20261225090000_guided_room_guard_and_auto_close.sql`

‘예전으로 돌아왔어요’가 나오면 끝이에요. 점수 아이템, 최대 점수, 정리 규칙이 모두 전과 같아져요.
이미 종료된 방은 다시 열리지 않고, 결과는 종료된 때부터 7일 뒤에 지워져요. 나중에 ‘4. 붙여넣기’를 다시 하면 새 규칙이 또 들어가요.
되돌렸으면 개발 담당에게도 알려 주세요. 개인정보 안내의 문장도 함께 되돌려야 해요.

## 8. 예전 방은 어떻게 되나요

| 방 | 바뀌는 것 |
| --- | --- |
| **모둠 폰 수업** 화면에서 만든 방 | 세 가지 규칙이 모두 들어가요. 이미 만든 방도 같아요 |
| **교사 제어 패널(예전 화면)** 에서 만든 방 | 점수 아이템과 점수는 전과 똑같아요. 종료를 잊은 방 닫기만 들어가요 |
| 주인이 없는 아주 옛날 방 | 아무것도 바뀌지 않아요 |
| 이미 종료한 방 | 전처럼 종료하고 7일 뒤에 지워져요 |
| 원정 놀이와 교실 전광판 | 전과 같아요 |
| 저절로 종료된 방 | 입장 번호가 닫히고 학생 번호·별명이 지워져요. 결과는 7일 동안 볼 수 있어요 |

앱을 새로고침하지 않은 옛 화면도 그대로 쓸 수 있어요. 점수를 너무 자주 보낸 학생의 옛 화면에는 ‘선생님께 보내고 있어요…’라고 보이다가 잠시 뒤 저절로 들어가요.
