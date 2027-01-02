-- 되돌리기: 20270102090000_join_guard_and_ai_share.sql을 적용하기 전의 함수 세 개와 옛 입장 권한으로 돌아간다.
-- 처음부터 끝까지 한 번에 실행한다. 수업방·점수·학생 정보는 건드리지 않는다. 다시 적용하고 싶으면 그 파일을 또 실행하면 된다.
SELECT set_config('lock_timeout','5s',true);
DO $guard$
DECLARE item record; found_hash text; changed text[]:='{}'; kept integer:=0;
BEGIN
 FOR item IN SELECT * FROM (VALUES
  ('physical_internal.join_classroom_short_pin_profile(text,integer,text)','c259b5039e8b040ae92d802da1b4d5ef','c91371b5ee436b1182436796f1c14cde'),
  ('physical_internal.assign_classroom_short_pin()','fbe19a74b439da963354905ad27a119e','ae2414fdbb3451687596bd7b5c499d2b'),
  ('physical_studio_limits.request(text,text,text,uuid)','fd631dd2edc63b0b0f031c2f5e792e0a','331c9ce005a867ba5fecf0498de17eb5')
 ) AS known(signature,before_hash,after_hash) LOOP
  SELECT md5(btrim(regexp_replace(p.prosrc,'[[:space:]]+',' ','g'))) INTO found_hash FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
  IF found_hash IS NULL OR found_hash NOT IN (item.before_hash,item.after_hash) THEN changed:=changed||(item.signature||' 지금 '||coalesce(left(found_hash,8),'없음')); END IF;
  IF found_hash=item.after_hash THEN kept:=kept+1; END IF;
 END LOOP;
 IF cardinality(changed)>0 THEN RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 저장소의 기록과 내용이 달라요: %. 이 글을 그대로 복사해 개발 담당에게 보여 주세요.',array_to_string(changed,', '); END IF;
 -- 표가 없어도 새 함수가 하나라도 남아 있으면 되돌린다(일부만 되돌려진 서버를 고칠 수 있게).
 IF kept=0 AND to_regclass('physical_internal.classroom_wrong_pins') IS NULL THEN RAISE EXCEPTION '되돌릴 것이 없어요. 새 규칙이 아직 들어가지 않았어요.'; END IF;
 PERFORM set_config('physical.join_guard_back','on',true);
END $guard$;
DO $together$ BEGIN
 IF coalesce(current_setting('physical.join_guard_back',true),'')<>'on' THEN
  RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 파일 내용을 처음부터 끝까지 모두 붙여넣고 한 번에 실행해 주세요.';
 END IF;
END $together$;

CREATE OR REPLACE FUNCTION physical_internal.join_classroom_short_pin_profile(
  entry_pin text, student_number integer, nickname text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE target record; attempts integer; result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT r.id AS room_id,g.id AS group_id,g.group_name INTO target
    FROM physical_internal.classroom_members m
    JOIN public.room_groups g ON g.id=m.group_id AND g.room_id=m.room_id
    JOIN public.game_rooms r ON r.id=m.room_id
    JOIN physical_internal.classroom_short_pins p ON p.group_id=g.id
    WHERE m.user_id=auth.uid() AND m.expires_at>now() AND p.pin=entry_pin
      AND r.teacher_id IS NOT NULL AND r.status<>'finished';
  IF FOUND THEN
    result := physical_internal.save_classroom_participant(target.room_id,target.group_id,student_number,nickname);
    RETURN result || CASE WHEN result ? 'error' THEN '{}'::jsonb
      ELSE pg_catalog.jsonb_build_object('group_name',target.group_name) END;
  END IF;
  INSERT INTO physical_internal.classroom_join_attempts(user_id,attempts,until_at)
    VALUES(auth.uid(),1,now()+interval '15 minutes')
    ON CONFLICT(user_id) DO UPDATE SET
      attempts=CASE WHEN classroom_join_attempts.until_at<now() THEN 1 ELSE classroom_join_attempts.attempts+1 END,
      until_at=CASE WHEN classroom_join_attempts.until_at<now() THEN now()+interval '15 minutes' ELSE classroom_join_attempts.until_at END
    RETURNING classroom_join_attempts.attempts INTO attempts;
  IF attempts>12 THEN RETURN pg_catalog.jsonb_build_object('error','rate_limited'); END IF;
  SELECT r.id AS room_id,g.id AS group_id,g.group_name INTO target
    FROM physical_internal.classroom_short_pins p
    JOIN public.room_groups g ON g.id=p.group_id
    JOIN public.game_rooms r ON r.id=g.room_id
    WHERE p.pin=entry_pin AND r.teacher_id IS NOT NULL AND r.status<>'finished';
  IF NOT FOUND THEN RETURN pg_catalog.jsonb_build_object('error','invalid_pin'); END IF;
  UPDATE physical_internal.classroom_join_attempts a SET attempts=a.attempts-1 WHERE a.user_id=auth.uid();
  result := physical_internal.save_classroom_participant(target.room_id,target.group_id,student_number,nickname);
  RETURN result || CASE WHEN result ? 'error' THEN '{}'::jsonb
    ELSE pg_catalog.jsonb_build_object('group_name',target.group_name) END;
END;
$body$;

CREATE OR REPLACE FUNCTION physical_internal.assign_classroom_short_pin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $body$
DECLARE candidate text; i integer;
BEGIN
  -- Retire codes from finished rooms, then serialize allocation across classrooms.
  PERFORM pg_catalog.pg_advisory_xact_lock(82171021);
  DELETE FROM physical_internal.classroom_short_pins p
  USING public.room_groups g, public.game_rooms r
  WHERE p.group_id = g.id AND g.room_id = r.id AND r.status = 'finished';
  FOR i IN 1..100 LOOP
    candidate := pg_catalog.lpad((pg_catalog.floor(pg_catalog.random() * 10000))::integer::text, 4, '0');
    IF NOT EXISTS (SELECT 1 FROM physical_internal.classroom_short_pins WHERE pin = candidate) THEN
      INSERT INTO physical_internal.classroom_short_pins(group_id,pin) VALUES (NEW.id,candidate);
      RETURN NEW;
    END IF;
  END LOOP;
  RAISE EXCEPTION 'No four-digit classroom PIN available' USING ERRCODE = '54000';
END;
$body$;

CREATE OR REPLACE FUNCTION physical_studio_limits.request(server_secret text, request_kind text, actor_hash text, lease_token uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  moment timestamptz := clock_timestamp();
  today date := (moment AT TIME ZONE 'Asia/Seoul')::date;
  setting physical_studio_limits.config%ROWTYPE;
  wait_until timestamptz;
  counter_key text;
BEGIN
  SELECT * INTO setting FROM physical_studio_limits.config WHERE id;
  IF server_secret IS NULL OR length(server_secret) NOT BETWEEN 32 AND 256 OR setting.id IS NULL
    OR setting.secret_hash <> encode(extensions.digest(server_secret,'sha256'),'hex') THEN
    RAISE EXCEPTION 'Limiter authorization required' USING ERRCODE='42501';
  END IF;
  IF request_kind IS NULL OR request_kind NOT IN ('login','generate','release')
    OR actor_hash IS NULL OR actor_hash !~ '^[a-f0-9]{64}$' OR lease_token IS NULL THEN
    RAISE EXCEPTION 'Invalid limiter request' USING ERRCODE='22023';
  END IF;
  -- A single transaction lock makes every instance share admission and counters.
  PERFORM pg_catalog.pg_advisory_xact_lock(280532, 1);
  moment := clock_timestamp();
  today := (moment AT TIME ZONE 'Asia/Seoul')::date;
  DELETE FROM physical_studio_limits.counters WHERE expires_at <= moment;
  DELETE FROM physical_studio_limits.leases WHERE expires_at <= moment;
  IF request_kind='release' THEN
    DELETE FROM physical_studio_limits.leases WHERE token=lease_token;
    RETURN jsonb_build_object('allowed',true,'retrySeconds',0,'reason','released');
  END IF;
  IF request_kind='login' THEN
    counter_key := 'login:' || actor_hash;
    INSERT INTO physical_studio_limits.counters AS c(key,count,expires_at)
      VALUES(counter_key,1,moment+interval '15 minutes')
      ON CONFLICT(key) DO UPDATE SET count=least(c.count+1,9);
    SELECT expires_at INTO wait_until FROM physical_studio_limits.counters WHERE key=counter_key AND count>8;
    RETURN jsonb_build_object('allowed',wait_until IS NULL,'retrySeconds',CASE WHEN wait_until IS NULL THEN 0 ELSE greatest(1,ceil(extract(epoch FROM wait_until-moment))::integer) END,'reason','login');
  END IF;
  SELECT expires_at INTO wait_until FROM physical_studio_limits.leases WHERE id;
  IF wait_until IS NOT NULL THEN RETURN jsonb_build_object('allowed',false,'retrySeconds',greatest(1,ceil(extract(epoch FROM wait_until-moment))::integer),'reason','busy'); END IF;
  SELECT expires_at INTO wait_until FROM physical_studio_limits.counters WHERE key='generate:global' AND count>=3;
  IF wait_until IS NOT NULL THEN RETURN jsonb_build_object('allowed',false,'retrySeconds',greatest(1,ceil(extract(epoch FROM wait_until-moment))::integer),'reason','minute'); END IF;
  -- Refresh after lock acquisition so concurrent requests cannot overspend.
  SELECT * INTO setting FROM physical_studio_limits.config WHERE id FOR UPDATE;
  IF setting.budget_day<>today THEN
    UPDATE physical_studio_limits.config SET used=0,budget_day=today WHERE id;
    setting.used:=0;
  END IF;
  IF setting.used>=setting.daily_limit THEN
    RETURN jsonb_build_object('allowed',false,'retrySeconds',greatest(1,ceil(extract(epoch FROM ((today+1)::timestamp AT TIME ZONE 'Asia/Seoul')-moment))::integer),'reason','daily');
  END IF;
  INSERT INTO physical_studio_limits.counters AS c(key,count,expires_at) VALUES('generate:global',1,moment+interval '1 minute')
    ON CONFLICT(key) DO UPDATE SET count=c.count+1;
  UPDATE physical_studio_limits.config SET used=used+1 WHERE id;
  INSERT INTO physical_studio_limits.leases(id,token,expires_at) VALUES(true,lease_token,moment+interval '130 seconds');
  RETURN jsonb_build_object('allowed',true,'retrySeconds',0,'reason','accepted');
END;
$$;

-- 옛 입장 길을 다시 연다(적용하기 전과 같은 권한).
GRANT EXECUTE ON FUNCTION public.join_classroom_with_short_pin(text),physical_internal.join_classroom_with_short_pin(text),
 public.join_secure_classroom(uuid,text,text),physical_internal.join_secure_classroom(uuid,text,text) TO authenticated;
-- 새로 만든 것만 없앤다. 한 계정의 하루 몫을 적은 칸은 남긴다(예전 함수는 쓰지 않으므로 해가 없다).
DO $clean$ BEGIN
 IF to_regclass('cron.job') IS NOT NULL THEN
  PERFORM cron.unschedule(j.jobname) FROM cron.job j WHERE j.jobname='physical-join-guard-cleanup';
 END IF;
END $clean$;
DELETE FROM physical_studio_limits.counters WHERE key LIKE 'person:%';
DROP FUNCTION IF EXISTS physical_internal.request_network();
DROP TABLE IF EXISTS physical_internal.classroom_wrong_pins,physical_internal.join_guard_key;
-- 마지막 확인: 위쪽이 빠진 채 실행됐거나 함수가 예전으로 돌아오지 않았으면 여기서 멈추고 전부 그대로 둔다.
DO $finish$ BEGIN
 IF coalesce(current_setting('physical.join_guard_back',true),'')<>'on' OR EXISTS(SELECT 1 FROM (VALUES
  ('physical_internal.join_classroom_short_pin_profile(text,integer,text)','c259b5039e8b040ae92d802da1b4d5ef'),
  ('physical_internal.assign_classroom_short_pin()','fbe19a74b439da963354905ad27a119e'),
  ('physical_studio_limits.request(text,text,text,uuid)','fd631dd2edc63b0b0f031c2f5e792e0a')
 ) AS known(signature,before_hash) LEFT JOIN pg_proc p ON p.oid=to_regprocedure(known.signature)
  WHERE md5(btrim(regexp_replace(p.prosrc,'[[:space:]]+',' ','g'))) IS DISTINCT FROM known.before_hash) THEN
  RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 파일 내용을 처음부터 끝까지 모두 붙여넣고 한 번에 실행해 주세요.';
 END IF;
END $finish$;
NOTIFY pgrst, 'reload schema';
SELECT '예전으로 돌아왔어요' AS "결과";
