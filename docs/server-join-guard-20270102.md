# 입장 번호와 AI 지키기

선생님이 직접 한 번만 하는 일이에요. 10분쯤 걸려요. 하지 않아도 앱은 전과 똑같이 쓸 수 있어요.

**이 파일은 수업방, 점수, 학생 정보를 지우지 않아요.** 다른 선생님께 미리 알릴 일도 없어요.

순서는 **미리 보기 → 붙여넣기 → 확인하기**예요.

## 먼저: 서버에 넣을 파일이 두 개 있어요

| 순서 | 파일 | 안내 | 지워지는 것 |
| --- | --- | --- | --- |
| 1 | `20270102090000_join_guard_and_ai_share.sql` | 지금 이 글 | 없어요 |
| 2 | `20261225090000_guided_room_guard_and_auto_close.sql` | [수업방 서버에 새 규칙 넣기](server-room-guard-20261225.md) | 종료를 잊은 옛 방이 종료되고, 7일 뒤 결과가 지워져요 |

서로 얽혀 있지 않아서 **하나만 넣어도 되고, 거꾸로 넣어도 돼요.**
2번은 다른 선생님께 먼저 알리고 며칠 기다려야 해요. 그래서 1번을 지금 넣고, 2번은 날을 잡아 그쪽 안내대로 하는 것이 편해요.

## 1. 무엇이 바뀌나요

1. **입장 번호를 마구 넣어 보는 일 줄이기.** 지금은 기기마다 15분에 12번까지만 틀릴 수 있어요. 그런데 기기를 새것처럼 꾸미면 처음부터 다시 넣을 수 있었어요. 이제 같은 인터넷에서 **서로 다른 틀린 번호가 15분에 40개** 나오면 잠시 쉬어요.
   - 반 전체가 지난 시간 번호를 잘못 눌러도 한 개로 세요.
   - 쉬는 동안에도 **QR로 들어오기**는 돼요. 이미 들어온 학생도 그대로 써요. (한 기기에서 혼자 12번 틀린 학생은 지금처럼 QR도 15분 쉬어요.)
   - **장난에 약한 점이 하나 있어요.** 한 학생이 창을 여러 개 열어 틀린 번호를 40개 넣으면, 같은 인터넷을 쓰는 학교 전체가 네 자리 번호로 15분쯤 못 들어와요. 그때는 QR을 보여 주거나 ‘6. 바로 풀기’를 하면 돼요.
2. **명단에 안 보이는 옛 입장 길 닫기.** 예전 앱이 쓰던 길로 들어오면 번호와 별명이 없어서 선생님 명단에 나오지 않았어요. 지금 앱은 이 길을 쓰지 않아서 닫아요.
3. **AI를 나눠 쓰기.** 하루 100번을 한 사람이 다 써 버릴 수 있었어요. 이제 한 계정은 **하루 30번**까지예요. 전체 100번은 그대로예요. 이 규칙은 새 앱과 수업 준비실까지 배포된 뒤부터 걸려요.
4. **번호를 혼자 다 차지하지 못하게 하기.** 네 자리 번호는 앱 전체에 10,000개뿐이에요. 한 계정이 600개를 넘게 쓰면 그 계정의 **가장 오래된 방부터 번호만** 거둬요. 방과 점수, QR은 그대로예요. 수업이 끝날 때마다 ‘수업 종료’를 누르면 닿지 않아요. 종료하지 않은 방이 100개쯤 쌓이면 닿을 수 있어요.

**다 막아 주는 것은 아니에요.** 번호 맞히기가 아주 느려질 뿐이에요. 수업 중 명단에 모르는 번호가 보이면 ‘번호가 막힌 학생 풀어 주기’에서 그 번호를 풀어 주세요. 그 기기는 바로 나가져요. 하지만 번호를 아는 동안은 다시 들어올 수 있어요. 계속 들어오면 그 수업을 종료하고 새 수업방을 만들어 주세요.

**넣는 때:** 새 앱을 먼저 배포하고 이 파일을 넣는 것이 좋아요. 그래야 잠시 쉴 때 학생 화면에 ‘QR을 찍어요’라는 까닭이 바로 나와요. 거꾸로 해도 앱은 멈추지 않아요.

## 2. 미리 보기

읽기만 하는 글이에요. 아무것도 바꾸지 않아요.

1. Supabase에 들어가 이 앱의 프로젝트를 열어요.
2. 왼쪽 메뉴에서 **SQL Editor**를 눌러요.
3. 빈 칸에 아래 글을 모두 붙여넣고 **Run**을 눌러요.

<!-- 미리 보기 -->
```sql
SELECT "살펴볼 것", "수" FROM (
  SELECT 1 AS n, '지금 쓰이는 네 자리 번호 (모두 10,000개)' AS "살펴볼 것", (SELECT count(*) FROM physical_internal.classroom_short_pins) AS "수"
  UNION ALL SELECT 2, '한 계정이 가장 많이 가진 번호', coalesce((SELECT max(t.held) FROM (
    SELECT count(*) AS held FROM physical_internal.classroom_short_pins p JOIN public.room_groups g ON g.id = p.group_id
    JOIN public.game_rooms r ON r.id = g.room_id WHERE r.status <> 'finished' GROUP BY r.teacher_id) t), 0)
  UNION ALL SELECT 3, '지금 들어와 있지만 명단에 안 보이는 기기', (SELECT count(*) FROM physical_internal.classroom_members m
    JOIN public.game_rooms r ON r.id = m.room_id WHERE m.expires_at > now() AND m.student_number IS NULL AND r.status <> 'finished')
  UNION ALL SELECT 4, '오늘 쓴 AI 횟수', coalesce((SELECT CASE WHEN c.budget_day = (now() AT TIME ZONE 'Asia/Seoul')::date THEN c.used ELSE 0 END FROM physical_studio_limits.config c), 0)
) t ORDER BY n;
```

- 둘째 줄이 600보다 크면, 그 계정이 다음에 새 방을 만들 때 가장 오래된 방의 번호부터 거둬져요. 방은 남고 QR로 들어올 수 있어요.
- 셋째 줄이 0이 아니어도 괜찮아요. 그 기기는 늦어도 4시간 안에 저절로 나가요.

## 3. 붙여넣기

**수업이 없는 시간**에 해 주세요.

1. 저장소에서 이 파일을 열어요: `supabase/migrations/20270102090000_join_guard_and_ai_share.sql`
2. 첫 줄부터 마지막 줄까지 **모두** 복사해요.
3. SQL Editor에서 새 창을 열고 붙여넣어요. 맨 아래가 `AS "틀린 번호 정리 예약";`으로 끝나는지 꼭 봐요.
4. **Run**을 눌러요.
5. ‘지우는 명령이 들어 있다’는 영어 확인 창이 뜰 수 있어요. 시간이 지난 틀린 번호 기록을 지우는 글이 들어 있어서 그래요. Run이라고 적힌 단추를 한 번 더 누르면 돼요.

파일 안에 비밀번호나 열쇠는 없어요.

## 4. 이렇게 나오면 잘된 거예요

아래쪽에 표 한 줄이 나와요.

| 결과 | 한 계정의 하루 AI | 틀린 번호 정리 예약 |
| --- | --- | --- |
| 적용했어요 | 30번 | 있어요 |

- **‘적용했어요’ 표가 안 보이면** 끝부분이 빠진 거예요. 파일 전체를 다시 복사해 한 번 더 실행해 주세요. 여러 번 실행해도 괜찮아요.

**빨간 글이 나오면** 서버는 하나도 바뀌지 않은 거예요.

| 글의 내용 | 할 일 |
| --- | --- |
| lock timeout이라는 영어 글 | 지금 쓰는 사람이 있는 거예요. 수업이 없는 시간에 다시 실행해요 |
| 처음부터 끝까지 모두 붙여넣고 | 파일 전체를 다시 복사해 실행해요 |
| 저장소의 기록과 내용이 달라요 / 있어야 할 것이 없어요 | 억지로 하지 말고 그 글을 그대로 복사해 개발 담당에게 보여 줘요 |
| 그 밖의 영어 글 | 파일 전체를 다시 복사해 한 번 더 해 보고, 또 나오면 그 글을 개발 담당에게 보여 줘요 |

## 5. 확인하기

**먼저 휴대폰으로 해 봐요.**

1. 앱에서 수업방을 하나 만들고, 다른 기기로 네 자리 번호를 넣어 들어가요. 명단에 그 번호가 보이면 돼요.
2. 또 다른 기기(또는 새 비밀 창)에서 **틀린 번호**를 한 번 넣어요. ‘모둠 비밀번호가 맞지 않거나…’가 나오면 돼요.
3. 바로 이어서 아래 글을 SQL Editor에 붙여넣고 Run을 눌러요. 이것도 읽기만 해요.

<!-- 확인 -->
```sql
SELECT "확인할 것", "결과" FROM (
  SELECT 1 AS n, '새 규칙이 들어갔나요' AS "확인할 것",
    CASE WHEN (SELECT count(*) FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
      WHERE (s.nspname = 'physical_internal' AND p.proname = 'join_classroom_short_pin_profile' AND p.prosrc LIKE '%network_limited%')
        OR (s.nspname = 'physical_internal' AND p.proname = 'assign_classroom_short_pin' AND p.prosrc LIKE '%OFFSET 599%')
        OR (s.nspname = 'physical_studio_limits' AND p.proname = 'request' AND p.prosrc LIKE '%person_daily_limit%')) = 3
      THEN '네' ELSE '아니요. ‘3. 붙여넣기’를 다시 해 주세요.' END AS "결과"
  UNION ALL SELECT 2, '옛 입장 길이 닫혔나요',
    CASE WHEN has_function_privilege('authenticated', 'public.join_classroom_with_short_pin(text)', 'EXECUTE')
      OR has_function_privilege('authenticated', 'public.join_secure_classroom(uuid,text,text)', 'EXECUTE')
      THEN '아니요. 개발 담당에게 알려 주세요.' ELSE '네' END
  UNION ALL SELECT 3, '틀린 번호가 적혔나요 (15분 안에 넣은 것)',
    (SELECT count(*) FROM physical_internal.classroom_wrong_pins w WHERE w.until_at > now())::text || '개'
  UNION ALL SELECT 4, '오늘 AI를 쓴 계정 수',
    (SELECT count(*) FROM physical_studio_limits.counters c WHERE c.key LIKE 'person:%' AND c.expires_at > now())::text || '명'
) t ORDER BY n;
```

- 위의 두 줄이 ‘네’이고, 셋째 줄이 **1개보다 적지 않으면** 잘된 거예요.
- 틀린 번호를 방금 넣었는데 셋째 줄이 **0개**면 서버가 인터넷을 알아보지 못한 거예요. 앱은 전처럼 잘 되지만 새 제한이 걸리지 않아요. 개발 담당에게 알려 주세요.
- 넷째 줄은 AI를 써 본 뒤에 올라가요. 앱을 새로 배포하기 전에는 0명으로 남아요.
- 끝났으면 개발 담당에게 “입장 번호 서버 적용했어요”라고 알려 주세요.

**한 사람 몫을 바꾸고 싶으면** 아래 글의 숫자만 고쳐 Run을 눌러요.

<!-- 몫 바꾸기 -->
```sql
UPDATE physical_studio_limits.config SET person_daily_limit = 30 WHERE id;
```

## 6. 바로 풀기

학생들 화면에 ‘이 인터넷에서 틀린 비밀번호가 너무 많이 들어왔어요’(옛 화면에서는 ‘입장할 수 없습니다’)가 나오는데 QR을 쓰기 어려우면, 아래 글을 붙여넣고 Run을 눌러요. 지우는 것은 틀린 번호 기록뿐이에요.

<!-- 바로 풀기 -->
```sql
DELETE FROM physical_internal.classroom_wrong_pins;
```

## 7. 되돌리기

문제가 생기면 이 파일을 같은 방법으로 모두 붙여넣고 Run을 눌러요:
`supabase/rollback/20270102090000_join_guard_and_ai_share.sql`

이 파일도 **첫 줄부터 마지막 줄까지 모두** 붙여넣어야 해요. ‘예전으로 돌아왔어요’가 나오면 끝이에요. 네 가지 규칙이 모두 전과 같아져요. 수업방과 점수는 그대로예요. 이미 번호가 거둬진 옛 방의 번호는 돌아오지 않지만 QR로 들어올 수 있어요.
되돌렸으면 개발 담당에게도 알려 주세요.

## 8. 적어 두는 것

- 틀린 번호가 들어오면 **그 번호**와, **인터넷 주소를 알아볼 수 없게 바꾼 값**을 적어요. 주소 자체는 적지 않아요. 15분이 지나면 쓰지 않고, 매시 47분에 지워요.
- 맞는 번호를 넣은 곳의 인터넷 주소는 바꾼 값으로도 적지 않아요. 기기마다 틀린 횟수를 세는 칸은 지금도 있던 것이고 그대로예요.
- AI는 **계정을 알아볼 수 없게 바꾼 값**과 그날 쓴 횟수만 적어요. 한국 시각 자정이 지나면 쓰지 않고, 매시 47분에 지워요.
- 개인정보 안내에는 적용 전에도 뒤에도 맞는 말로 적어 두었어요.
