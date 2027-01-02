-- 수업방 입장과 AI 사용을 지키는 규칙 네 가지: (1) 네 자리 번호를 마구 넣어 보는 일 줄이기, (2) 명단에 안 보이는 옛 입장 길 닫기,
-- (3) 한 사람이 하루치 AI를 다 쓰지 못하게 나누기, (4) 한 계정이 네 자리 번호를 다 차지하지 못하게 하기.
-- 수업방·점수·학생 정보는 지우지 않는다. 적용 순서와 확인 방법은 docs/server-join-guard-20270102.md에 있다.
-- 20261225090000 파일과는 어느 것을 먼저 넣어도 된다.
-- SQL Editor에서 처음부터 끝까지 한 번에 실행한다. 중간에 멈추면 아무것도 바뀌지 않는다. 다시 실행해도 된다.
-- psql로 실행할 때는 psql -X -1 -v ON_ERROR_STOP=1 -f <이 파일>을 쓴다.
SELECT set_config('lock_timeout','5s',true);

-- 0) 시작 확인: 서버에 있는 함수가 저장소의 기록과 같은 때만 바꾼다. 손으로 고친 것을 덮어쓰지 않는다.
DO $guard$
DECLARE item record; found_hash text; body text; missing text[]:='{}'; changed text[]:='{}'; ledger jsonb:='[]';
BEGIN
 -- 본문은 띄어쓰기·줄바꿈 차이를 지우고 견준다. 앞의 것이 바꾸기 전, 뒤의 것이 바꾼 뒤.
 FOR item IN SELECT * FROM (VALUES
  ('physical_internal.join_classroom_short_pin_profile(text,integer,text)','네 자리 번호로 들어가기',ARRAY['c259b5039e8b040ae92d802da1b4d5ef','c91371b5ee436b1182436796f1c14cde']),
  ('physical_internal.assign_classroom_short_pin()','네 자리 번호 나눠 주기',ARRAY['fbe19a74b439da963354905ad27a119e','ae2414fdbb3451687596bd7b5c499d2b']),
  ('physical_studio_limits.request(text,text,text,uuid)','AI 사용 세기',ARRAY['fd631dd2edc63b0b0f031c2f5e792e0a','331c9ce005a867ba5fecf0498de17eb5']),
  ('physical_internal.save_classroom_participant(uuid,uuid,integer,text)','명단에 적기',NULL),
  ('physical_internal.join_classroom_invite_profile(uuid,text,text,integer,text)','QR로 들어가기',NULL)
 ) AS known(signature,label,hashes) LOOP
  IF to_regprocedure(item.signature) IS NULL THEN missing:=missing||(item.label||'('||item.signature||')'); CONTINUE; END IF;
  SELECT p.prosrc INTO body FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
  found_hash:=md5(btrim(regexp_replace(body,'[[:space:]]+',' ','g')));
  IF item.hashes IS NOT NULL AND NOT found_hash=ANY(item.hashes) THEN changed:=changed||(item.label||'('||split_part(split_part(item.signature,'.',2),'(',1)||', 지금 '||left(found_hash,8)||')'); END IF;
  SELECT ledger||jsonb_build_array(jsonb_build_array(p.oid::regprocedure::text,p.proowner,p.proacl::text,p.prosecdef,p.proconfig)) INTO ledger FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
 END LOOP;
 -- 앱이 부르는 바깥 함수가 안쪽 함수를 그대로 부르는지도 본다.
 FOR item IN SELECT * FROM (VALUES
  ('public.join_classroom_short_pin_profile(text,integer,text)','physical_internal.join_classroom_short_pin_profile('),
  ('public.join_classroom_invite_profile(uuid,text,text,integer,text)','physical_internal.join_classroom_invite_profile('),
  ('public.studio_limit_request(text,text,text,uuid)','physical_studio_limits.request(')
 ) AS wrapper(signature,inner_call) LOOP
  IF to_regprocedure(item.signature) IS NULL THEN missing:=missing||item.signature; CONTINUE; END IF;
  SELECT p.prosrc INTO body FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
  IF position(item.inner_call IN body)=0 THEN changed:=changed||item.signature; END IF;
 END LOOP;
 FOR item IN SELECT * FROM (VALUES
  ('public','game_rooms',ARRAY['id','teacher_id','status','created_at']),
  ('public','room_groups',ARRAY['id','room_id','group_name']),
  ('physical_internal','classroom_members',ARRAY['room_id','user_id','group_id','expires_at']),
  ('physical_internal','classroom_join_attempts',ARRAY['user_id','attempts','until_at']),
  ('physical_internal','classroom_short_pins',ARRAY['group_id','pin']),
  ('physical_studio_limits','config',ARRAY['id','secret_hash','daily_limit','budget_day','used']),
  ('physical_studio_limits','counters',ARRAY['key','count','expires_at']),
  ('physical_studio_limits','leases',ARRAY['id','token','expires_at'])
 ) AS shape(sch,tbl,cols) LOOP
  SELECT missing||coalesce(array_agg(item.sch||'.'||item.tbl||'.'||c),'{}') INTO missing FROM unnest(item.cols) c
   WHERE NOT EXISTS(SELECT 1 FROM information_schema.columns i WHERE i.table_schema=item.sch AND i.table_name=item.tbl AND i.column_name=c);
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid=to_regclass('public.room_groups') AND t.tgenabled='O' AND t.tgname='classroom_short_pin_on_group_insert')
 THEN missing:=missing||'네 자리 번호 트리거'::text; END IF;
 IF to_regprocedure('extensions.hmac(text,text,text)') IS NULL OR to_regprocedure('extensions.hmac(bytea,bytea,text)') IS NULL OR to_regprocedure('extensions.gen_random_bytes(integer)') IS NULL
 THEN missing:=missing||'암호 도구(pgcrypto)'::text; END IF;
 IF cardinality(missing)>0 OR cardinality(changed)>0 THEN
  RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요.%', concat(
   CASE WHEN cardinality(missing)>0 THEN ' 있어야 할 것이 없어요: '||array_to_string(missing,', ')||'.' END,
   CASE WHEN cardinality(changed)>0 THEN ' 저장소의 기록과 내용이 달라요: '||array_to_string(changed,', ')||'.' END,
   ' 억지로 실행하지 말고, 이 글을 그대로 복사해 개발 담당에게 보여 주세요.');
 END IF;
 PERFORM set_config('physical.join_guard_acl',ledger::text,true);
END $guard$;
DO $together$ BEGIN
 -- 위의 확인이 따로 실행됐으면(일부만 골라 실행한 때) 여기서 멈춘다.
 IF coalesce(current_setting('physical.join_guard_acl',true),'')='' THEN
  RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 파일 내용을 처음부터 끝까지 모두 붙여넣고 한 번에 실행해 주세요.';
 END IF;
END $together$;

-- 1) 네 자리 번호를 마구 넣어 보는 일 줄이기.
--    지금까지는 기기마다 15분에 12번만 셌다. 임시 계정을 새로 만들면 처음부터 다시 넣을 수 있었다.
--    이제 같은 인터넷에서 나온 '서로 다른 틀린 번호'도 센다. 반 전체가 같은 옛 번호를 눌러도 하나로 센다.
--    인터넷 주소는 적지 않고, 이 서버만 아는 값과 섞어 되돌릴 수 없게 바꾼 것만 적는다. 맞는 번호로 들어온 기기는 적지 않는다.
CREATE TABLE IF NOT EXISTS physical_internal.join_guard_key (
 id boolean PRIMARY KEY DEFAULT true CHECK(id),
 salt bytea NOT NULL DEFAULT extensions.gen_random_bytes(32)
);
INSERT INTO physical_internal.join_guard_key(id) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS physical_internal.classroom_wrong_pins (
 network_hash text NOT NULL CHECK(network_hash ~ '^[a-f0-9]{64}$'),
 pin text NOT NULL CHECK(pin ~ '^[0-9]{4}$'),
 until_at timestamptz NOT NULL,
 PRIMARY KEY(network_hash,pin)
);
CREATE INDEX IF NOT EXISTS classroom_wrong_pins_until_idx ON physical_internal.classroom_wrong_pins(until_at);
ALTER TABLE physical_internal.join_guard_key ENABLE ROW LEVEL SECURITY;
ALTER TABLE physical_internal.classroom_wrong_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON physical_internal.join_guard_key,physical_internal.classroom_wrong_pins FROM PUBLIC,anon,authenticated;

-- 요청이 온 인터넷을 가리키는 값. 알 수 없으면 NULL이고, 그때는 예전처럼 기기마다만 센다.
CREATE OR REPLACE FUNCTION physical_internal.request_network()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE headers jsonb; address inet; place text;
BEGIN
 BEGIN
  headers:=nullif(current_setting('request.headers',true),'')::jsonb;
  -- cf-connecting-ip는 앞단이 직접 적어 보내는 쪽에서 꾸밀 수 없다. x-forwarded-for는 꾸밀 수 있어 쓰지 않는다
  -- (남의 학교 주소를 적어 그 학교를 쉬게 만들 수 있다).
  address:=nullif(btrim(headers->>'cf-connecting-ip'),'')::inet;
 EXCEPTION WHEN data_exception THEN RETURN NULL;
 END;
 IF address IS NULL THEN RETURN NULL; END IF;
 -- IPv6는 한 집·한 학교가 주소를 아주 많이 쓰므로 앞 64자리로 묶는다.
 place:=CASE WHEN family(address)=6 AND NOT address<<='::ffff:0:0/96'::inet THEN network(set_masklen(address,64))::text ELSE host(address) END;
 RETURN (SELECT encode(extensions.hmac(convert_to(place,'UTF8'),k.salt,'sha256'),'hex') FROM physical_internal.join_guard_key k WHERE k.id);
END; $$;
REVOKE ALL ON FUNCTION physical_internal.request_network() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION physical_internal.join_classroom_short_pin_profile(
  entry_pin text, student_number integer, nickname text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE target record; attempts integer; result jsonb; network text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF entry_pin IS NULL OR entry_pin !~ '^[0-9]{4}$' THEN RETURN pg_catalog.jsonb_build_object('error','invalid_pin'); END IF;
  -- 이미 들어와 있는 학생이 자기 모둠 번호로 다시 들어오는 길은 어떤 제한에도 걸리지 않는다.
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
  -- 같은 인터넷에서 15분 동안 서로 다른 틀린 번호가 40개 나왔으면 잠시 쉰다. QR로 들어오는 길은 그대로 열려 있다.
  network := physical_internal.request_network();
  IF network IS NOT NULL AND (SELECT pg_catalog.count(*) FROM physical_internal.classroom_wrong_pins w
    WHERE w.network_hash=network AND w.until_at>now())>=40 THEN
    RETURN pg_catalog.jsonb_build_object('error','network_limited');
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
  IF NOT FOUND THEN
    IF network IS NOT NULL THEN
      INSERT INTO physical_internal.classroom_wrong_pins(network_hash,pin,until_at)
        VALUES(network,entry_pin,now()+interval '15 minutes')
        ON CONFLICT(network_hash,pin) DO UPDATE SET until_at=EXCLUDED.until_at
          WHERE classroom_wrong_pins.until_at<=now();
    END IF;
    RETURN pg_catalog.jsonb_build_object('error','invalid_pin');
  END IF;
  UPDATE physical_internal.classroom_join_attempts a SET attempts=a.attempts-1 WHERE a.user_id=auth.uid();
  result := physical_internal.save_classroom_participant(target.room_id,target.group_id,student_number,nickname);
  RETURN result || CASE WHEN result ? 'error' THEN '{}'::jsonb
    ELSE pg_catalog.jsonb_build_object('group_name',target.group_name) END;
END;
$body$;

-- 2) 명단에 안 보이는 옛 입장 길 닫기. 번호와 별명 없이 들어와서 선생님 명단에 나오지 않던 길이다.
--    지금 앱은 쓰지 않는다. 함수는 남기고 실행 권한만 거둔다.
REVOKE ALL ON FUNCTION public.join_classroom_with_short_pin(text),physical_internal.join_classroom_with_short_pin(text),
 public.join_secure_classroom(uuid,text,text),physical_internal.join_secure_classroom(uuid,text,text) FROM PUBLIC,anon,authenticated;

-- 3) 한 사람이 하루치 AI를 다 쓰지 못하게 나누기. 전체 하루 한도는 그대로 두고 한 계정이 쓸 수 있는 몫을 더한다.
ALTER TABLE physical_studio_limits.config ADD COLUMN IF NOT EXISTS person_daily_limit integer NOT NULL DEFAULT 30 CHECK(person_daily_limit BETWEEN 1 AND 10000);
CREATE OR REPLACE FUNCTION physical_studio_limits.request(server_secret text, request_kind text, actor_hash text, lease_token uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  moment timestamptz := clock_timestamp();
  today date := (moment AT TIME ZONE 'Asia/Seoul')::date;
  setting physical_studio_limits.config%ROWTYPE;
  wait_until timestamptz;
  counter_key text;
  midnight timestamptz;
  shared_actor boolean;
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
  midnight := (today+1)::timestamp AT TIME ZONE 'Asia/Seoul';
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
    RETURN jsonb_build_object('allowed',false,'retrySeconds',greatest(1,ceil(extract(epoch FROM midnight-moment))::integer),'reason','daily');
  END IF;
  -- 예전 앱 서버는 모든 선생님을 같은 값으로 보낸다. 그 값에는 한 사람 몫을 적용하지 않는다(모두가 한 몫을 나눠 쓰게 되므로).
  shared_actor := actor_hash = encode(extensions.hmac('generation',server_secret,'sha256'),'hex');
  IF NOT shared_actor THEN
    counter_key := 'person:' || actor_hash;
    IF EXISTS(SELECT 1 FROM physical_studio_limits.counters WHERE key=counter_key AND count>=setting.person_daily_limit) THEN
      RETURN jsonb_build_object('allowed',false,'retrySeconds',greatest(1,ceil(extract(epoch FROM midnight-moment))::integer),'reason','personal');
    END IF;
    INSERT INTO physical_studio_limits.counters AS c(key,count,expires_at) VALUES(counter_key,1,midnight)
      ON CONFLICT(key) DO UPDATE SET count=c.count+1;
  END IF;
  INSERT INTO physical_studio_limits.counters AS c(key,count,expires_at) VALUES('generate:global',1,moment+interval '1 minute')
    ON CONFLICT(key) DO UPDATE SET count=c.count+1;
  UPDATE physical_studio_limits.config SET used=used+1 WHERE id;
  INSERT INTO physical_studio_limits.leases(id,token,expires_at) VALUES(true,lease_token,moment+interval '130 seconds');
  RETURN jsonb_build_object('allowed',true,'retrySeconds',0,'reason','accepted');
END;
$$;

-- 4) 한 계정이 네 자리 번호를 다 차지하지 못하게 하기. 번호는 앱 전체에 10,000개뿐이라, 한 계정이 방을 끝없이 만들면
--    다른 선생님이 방을 못 만든다. 새 방은 막지 않고, 그 계정의 가장 오래된 방부터 번호만 거둔다(방·점수·QR은 그대로).
CREATE OR REPLACE FUNCTION physical_internal.assign_classroom_short_pin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $body$
DECLARE candidate text; i integer; owner uuid;
BEGIN
  -- Retire codes from finished rooms, then serialize allocation across classrooms.
  PERFORM pg_catalog.pg_advisory_xact_lock(82171021);
  DELETE FROM physical_internal.classroom_short_pins p
  USING public.room_groups g, public.game_rooms r
  WHERE p.group_id = g.id AND g.room_id = r.id AND r.status = 'finished';
  -- 방 하나에는 모둠 12개까지만 만든다. 앱을 거치지 않고 한 방에 끝없이 넣는 일만 막는다.
  IF (SELECT pg_catalog.count(*) FROM public.room_groups g WHERE g.room_id=NEW.room_id)>30 THEN
    RAISE EXCEPTION 'Too many groups in one classroom' USING ERRCODE='22023';
  END IF;
  SELECT r.teacher_id INTO owner FROM public.game_rooms r WHERE r.id=NEW.room_id;
  IF owner IS NOT NULL THEN
    DELETE FROM physical_internal.classroom_short_pins p WHERE p.group_id IN (
      SELECT held.group_id FROM physical_internal.classroom_short_pins held
      JOIN public.room_groups g ON g.id=held.group_id
      JOIN public.game_rooms r ON r.id=g.room_id
      WHERE r.teacher_id=owner
      ORDER BY (r.id=NEW.room_id) DESC,r.created_at DESC NULLS LAST,g.id OFFSET 599);
  END IF;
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

-- 5) 틀린 번호 기록은 15분, 한 계정의 AI 횟수는 그날 자정이 지나면 쓰지 않는다. 매시 47분에 지운다.
DO $clean$ BEGIN
 IF to_regclass('cron.job') IS NOT NULL THEN
  PERFORM cron.schedule('physical-join-guard-cleanup','47 * * * *','DELETE FROM physical_internal.classroom_wrong_pins WHERE until_at<=now(); DELETE FROM physical_studio_limits.counters WHERE key LIKE ''person:%'' AND expires_at<=now();');
 END IF;
END $clean$;

-- 6) 마지막 확인: 바꾼 함수의 주인과 실행 권한이 처음과 같은지, 닫을 것이 닫혔는지 본다. 다르면 전부 되돌린다.
DO $finish$
DECLARE entry jsonb; jobs integer:=0;
BEGIN
 FOR entry IN SELECT value FROM jsonb_array_elements(coalesce(nullif(current_setting('physical.join_guard_acl',true),''),'[]')::jsonb) LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure(entry->>0) AND jsonb_build_array(p.oid::regprocedure::text,p.proowner,p.proacl::text,p.prosecdef,p.proconfig)=entry)
  THEN RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 실행 권한이 달라졌어요: %',entry->>0; END IF;
 END LOOP;
 IF coalesce(current_setting('physical.join_guard_acl',true),'')=''
  OR has_table_privilege('authenticated','physical_internal.classroom_wrong_pins','SELECT') OR has_table_privilege('authenticated','physical_internal.join_guard_key','SELECT')
  OR has_function_privilege('authenticated','physical_internal.request_network()','EXECUTE')
  OR has_function_privilege('authenticated','public.join_classroom_with_short_pin(text)','EXECUTE') OR has_function_privilege('authenticated','public.join_secure_classroom(uuid,text,text)','EXECUTE')
 THEN RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 파일 내용을 처음부터 끝까지 모두 붙여넣고 한 번에 실행해 주세요.'; END IF;
 IF to_regclass('cron.job') IS NOT NULL THEN EXECUTE 'SELECT count(*) FROM cron.job WHERE jobname=''physical-join-guard-cleanup''' INTO jobs; END IF;
 PERFORM set_config('physical.join_guard_jobs',jobs::text,true);
END $finish$;
NOTIFY pgrst, 'reload schema';
SELECT '적용했어요' AS "결과",
 coalesce((SELECT person_daily_limit||'번' FROM physical_studio_limits.config WHERE id),'AI 설정이 아직 없어요') AS "한 계정의 하루 AI",
 CASE WHEN current_setting('physical.join_guard_jobs')='1' THEN '있어요' ELSE '없어요. 개발 담당에게 알려 주세요.' END AS "틀린 번호 정리 예약";
